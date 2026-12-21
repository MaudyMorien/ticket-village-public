import { findIssueKey, type IssueKey } from '../../shared-kernel/issue-key.js';
import { type BoardStatus, type Stage, StagePolicy } from '../domain/stage-policy.js';
import {
    type Comment,
    type Epic,
    mayDeploy,
    stakeholderName,
    type WorkItem,
    type WorkItemType,
    workItemType,
} from '../domain/work-item.js';
import type { WorkItemCommenter } from '../application/comment-on-work-item.js';
import type { NewWorkItem, WorkItemCreator } from '../application/create-work-item.js';
import type { MovableStage, WorkItemMover } from '../application/move-work-item.js';
import type { Sprint, SprintPeriod, WorkItemSource } from '../application/work-item-source.js';
import type { StatusMove } from '../domain/status-move.js';
import type { WorkItemDescriber } from '../application/describe-work-item.js';
import { type AdfNode as AdfReadNode, textOfAdf } from './adf-text.js';

export interface JiraSettings {
    site: string;
    email: string;
    token: string;
    jql: string;
    /** Project keys to limit the query to; empty for all. */
    projects: string[];
    /** The field that holds an issue's sprints; customfield_10020 on Jira Cloud. */
    sprintField?: string;
    /** The field that says who tests an issue, such as a "Stakeholders" field; none when empty. */
    stakeholderField?: string;
    /** Labels whose work items the village groups apart from the sprint (ADR 0073). */
    labelGroups?: string[];
}

type Fetch = typeof globalThis.fetch;

const FIELDS = [
    'summary',
    'status',
    'issuetype',
    'assignee',
    'parent',
    'updated',
    'statuscategorychangedate',
    'comment',
    'labels',
    'issuelinks',
];
const DEFAULT_SPRINT_FIELD = 'customfield_10020';
const PAGE_SIZE = 100;
// A sprint of a few hundred issues is a handful of pages; this keeps a runaway query in check.
const MAX_ISSUES = 500;

// The parts of Jira's REST responses we read.
interface JiraStatus {
    name?: string;
    statusCategory?: { key?: string };
}
interface JiraIssueType {
    name?: string;
    hierarchyLevel?: number;
}
export interface JiraIssue {
    key: string;
    fields: {
        summary: string;
        status?: JiraStatus;
        issuetype?: JiraIssueType;
        assignee?: { accountId: string; displayName?: string } | null;
        parent?: { key: string; fields?: { summary?: string; issuetype?: JiraIssueType } };
        updated: string;
        statuscategorychangedate?: string | null;
        comment?: { comments?: JiraComment[] };
        labels?: string[];
        issuelinks?: JiraLink[];
        /** The sprint field and any other field asked for. */
        [field: string]: unknown;
    };
}

/**
 * A link to another issue. Read from this issue: the other one is `outwardIssue` when this issue does the
 * outward thing to it ("blocks"), and `inwardIssue` when this issue gets the inward one ("is blocked by").
 */
export interface JiraLink {
    type?: { name?: string; inward?: string; outward?: string };
    inwardIssue?: { key: string; fields?: { status?: JiraStatus } };
    outwardIssue?: { key: string; fields?: { status?: JiraStatus } };
}

/** A sprint as Jira Cloud's sprint field holds it. */
interface JiraSprint {
    id?: number;
    name?: string;
    state?: string;
    startDate?: string;
    endDate?: string;
}
/** A node of the Atlassian Document Format that comment bodies are written in. */
export interface AdfNode {
    type?: string;
    text?: string;
    attrs?: { id?: string; text?: string; shortName?: string; url?: string; level?: number };
    content?: AdfNode[];
    marks?: { type: string; attrs?: { href: string } }[];
}
interface JiraComment {
    id: string;
    author?: { accountId: string; displayName?: string };
    created: string;
    body?: AdfNode;
}
interface JiraHistory {
    created: string;
    items?: { field?: string; fromString?: string | null; toString?: string | null }[];
}
interface JiraSearchPage {
    issues?: (JiraIssue & { changelog?: { histories?: JiraHistory[] } })[];
    isLast?: boolean;
    nextPageToken?: string;
}
interface JiraMyself {
    accountId: string;
    displayName: string;
}

/** Reads the open sprint from Jira Cloud's REST API (v3). */
export class JiraWorkItemSource implements WorkItemSource, WorkItemCreator, WorkItemMover, WorkItemCommenter, WorkItemDescriber {
    readonly site: string;
    private readonly settings: JiraSettings;
    private readonly policy: StagePolicy;
    private readonly fetch: Fetch;
    /** Who you are in Jira: asked once, it does not change while the village runs. */
    private myself: Promise<JiraMyself> | null = null;

    constructor(settings: JiraSettings, policy: StagePolicy, fetch: Fetch = globalThis.fetch) {
        this.settings = settings;
        this.policy = policy;
        this.fetch = fetch;
        this.site = `https://${settings.site.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
    }

    async readSprint(): Promise<Sprint> {
        const me = await this.me();
        const labels = this.settings.labelGroups ?? [];
        const [issues, ...labelled] = await Promise.all([
            this.search(inProjects(this.settings.jql, this.settings.projects)),
            ...labels.map(label =>
                this.search(inProjects(`labels = "${label.replace(/"/g, '')}" ORDER BY key ASC`, this.settings.projects)),
            ),
        ]);
        const items = (found: JiraIssue[]) => found.flatMap(issue => toWorkItem(issue, this.policy, this.settings.stakeholderField) ?? []);
        return {
            site: this.site,
            me: { accountId: me.accountId, name: me.displayName },
            items: items(issues ?? []),
            period: activeSprintOf(issues ?? [], this.sprintField),
            ...(labels.length ? { labelGroups: labels.map((label, i) => ({ label, items: items(labelled[i] ?? []) })) } : {}),
        };
    }

    /** Asked once; asked again after a failure. */
    private me(): Promise<JiraMyself> {
        this.myself ??= this.call<JiraMyself>('/rest/api/3/myself').catch((err: unknown) => {
            this.myself = null;
            throw err;
        });
        return this.myself;
    }

    private get sprintField(): string {
        return this.settings.sprintField || DEFAULT_SPRINT_FIELD;
    }

    async readMovesSince(since: Date): Promise<StatusMove[]> {
        const after = jqlDate(since);
        // Yours, and the ones you moved yourself: at handover to testing an issue often gets another assignee.
        const jql = inProjects(
            `(assignee = currentUser() OR status CHANGED BY currentUser() AFTER "${after}") AND updated >= "${after}" ORDER BY updated DESC`,
            this.settings.projects,
        );
        const page = await this.call<JiraSearchPage>('/rest/api/3/search/jql', {
            jql,
            fields: ['summary'],
            expand: 'changelog',
            maxResults: PAGE_SIZE,
        });
        return (page.issues ?? []).flatMap(issue => movesOf(issue, since)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    }

    /**
     * Makes a work item in the first project, without an assignee and in the open sprint, so it shows up for
     * grabs (ADR 0045). The issue type is looked up by what the village calls it.
     */
    async create(item: NewWorkItem): Promise<IssueKey> {
        const project = this.settings.projects[0];
        if (!project) throw new Error('Set JIRA_PROJECTS in .env to say where new issues go.');
        const meta = await this.call<{ issueTypes?: JiraCreateType[]; values?: JiraCreateType[] }>(
            `/rest/api/3/issue/createmeta/${encodeURIComponent(project)}/issuetypes`,
        );
        const type = issueTypeFor(meta.issueTypes ?? meta.values ?? [], item.type);
        if (!type) throw new Error(`Project ${project} has no issue type for a ${item.type}.`);
        const open = await this.call<JiraSearchPage>('/rest/api/3/search/jql', {
            jql: inProjects('sprint in openSprints()', this.settings.projects),
            fields: [this.sprintField],
            maxResults: 50,
        });
        const sprint = activeSprintIn(open.issues ?? [], this.sprintField);
        const created = await this.call<{ key: string }>('/rest/api/3/issue', {
            fields: {
                project: { key: project },
                issuetype: { id: type.id },
                summary: item.title,
                ...(item.description ? { description: adfOf(item.description) } : {}),
                ...(sprint?.id !== undefined ? { [this.sprintField]: sprint.id } : {}),
            },
        });
        const key = findIssueKey(created.key);
        if (!key) throw new Error(`Jira made ${created.key}, which is not an issue key.`);
        return key;
    }

    /**
     * Takes the transition the workflow offers that lands in the stage, one without a screen to fill in first
     * (ADR 0046). Fails with the statuses it could reach when none does.
     */
    async moveTo(key: IssueKey, stage: MovableStage): Promise<void> {
        const path = `/rest/api/3/issue/${encodeURIComponent(key)}/transitions`;
        const { transitions = [] } = await this.call<{ transitions?: JiraTransition[] }>(path);
        const transition = transitionTo(transitions, stage, this.policy);
        if (!transition) {
            const reachable = transitions.map(t => t.to?.name ?? t.name).join(', ') || 'nothing';
            throw new Error(`Jira offers no way for ${key} to ${STAGE_NAMES[stage]}; it can go to ${reachable}.`);
        }
        await this.call(path, { transition: { id: transition.id } }, true);
    }

    /** The description of a work item as plain text (ADR 0069). */
    async describe(key: IssueKey): Promise<string> {
        const issue = await this.call<{ fields?: { description?: AdfReadNode | null } }>(
            `/rest/api/3/issue/${encodeURIComponent(key)}?fields=description`,
        );
        return textOfAdf(issue.fields?.description);
    }

    /** Places a comment in the name of the token's owner (ADR 0053) and answers with its id. */
    async comment(key: IssueKey, text: string): Promise<string> {
        const placed = await this.call<{ id: string }>(`/rest/api/3/issue/${encodeURIComponent(key)}/comment`, {
            body: adfOfMarkdown(text),
        });
        return placed.id;
    }

    /** Rewrites one of your own comments; someone else's is refused even when Jira would allow it (ADR 0057). */
    async editComment(key: IssueKey, id: string, text: string): Promise<void> {
        const path = `/rest/api/3/issue/${encodeURIComponent(key)}/comment/${encodeURIComponent(id)}`;
        const [me, current] = await Promise.all([this.me(), this.call<{ author?: { accountId: string } }>(path)]);
        if (current.author?.accountId !== me.accountId) throw new Error(`Comment ${id} on ${key} is not yours.`);
        await this.call(path, { body: adfOfMarkdown(text) }, false, 'PUT');
    }

    private async call<T>(path: string, body?: unknown, noAnswer = false, method?: 'PUT'): Promise<T> {
        const { email, token } = this.settings;
        const res = await this.fetch(this.site + path, {
            method: method ?? (body ? 'POST' : 'GET'),
            headers: {
                Authorization: 'Basic ' + Buffer.from(`${email}:${token}`).toString('base64'),
                Accept: 'application/json',
                'Content-Type': 'application/json',
            },
            body: body ? JSON.stringify(body) : undefined,
            signal: AbortSignal.timeout(15000),
        });
        if (!res.ok) {
            const text = (await res.text()).trim();
            // An outage answers with an HTML error page: only its status says something.
            throw new Error(`Jira answered ${res.status} on ${path}${text.startsWith('<') ? '.' : `: ${text.slice(0, 160)}`}`);
        }
        return (noAnswer ? undefined : await res.json()) as T;
    }

    /** Follows nextPageToken until the last page. */
    private async search(jql: string): Promise<JiraIssue[]> {
        const found: JiraIssue[] = [];
        let nextPageToken: string | undefined;
        do {
            const page = await this.call<JiraSearchPage>('/rest/api/3/search/jql', {
                jql,
                fields: [...FIELDS, this.sprintField, ...(this.settings.stakeholderField ? [this.settings.stakeholderField] : [])],
                maxResults: PAGE_SIZE,
                ...(nextPageToken ? { nextPageToken } : {}),
            });
            found.push(...(page.issues ?? []));
            nextPageToken = page.isLast === false ? page.nextPageToken : undefined;
        } while (nextPageToken && found.length < MAX_ISSUES);
        return found;
    }
}

/**
 * The active sprint most of the issues are in, from the sprint field; null when no issue has an active sprint
 * with a start date (another tracker setup, or a board without sprints).
 */
export function activeSprintOf(issues: JiraIssue[], field: string): SprintPeriod | null {
    const best = activeSprintIn(issues, field);
    return best?.startDate ? { name: best.name ?? 'Sprint', start: best.startDate, end: best.endDate ?? null } : null;
}

/** The active sprint with a start date that most of the issues are in. */
function activeSprintIn(issues: JiraIssue[], field: string): JiraSprint | null {
    const counted = new Map<string, { sprint: JiraSprint; n: number }>();
    for (const issue of issues) {
        const value = issue.fields[field];
        for (const sprint of Array.isArray(value) ? (value as JiraSprint[]) : []) {
            if (sprint?.state !== 'active' || !sprint.startDate) continue;
            const id = String(sprint.id ?? sprint.name);
            const seen = counted.get(id);
            counted.set(id, { sprint, n: (seen?.n ?? 0) + 1 });
        }
    }
    return [...counted.values()].sort((a, b) => b.n - a.n)[0]?.sprint ?? null;
}

/** A step the workflow offers from an issue's status. */
export interface JiraTransition {
    id: string;
    name: string;
    hasScreen?: boolean;
    to?: JiraStatus;
}

const STAGE_NAMES: Record<Stage, string> = {
    todo: 'To do',
    progress: 'In progress',
    review: 'Review',
    acc: 'Testing',
    staging: 'Staging',
    done: 'Done',
};

/** The transition into a stage, by what the stage policy makes of its target status; one without a screen. */
export function transitionTo(transitions: JiraTransition[], stage: Stage, policy: StagePolicy): JiraTransition | null {
    return transitions.find(t => !t.hasScreen && policy.stageOf(boardStatus(t.to)) === stage) ?? null;
}

/** An issue type the project offers on its create screen. */
export interface JiraCreateType {
    id: string;
    name: string;
    subtask?: boolean;
}

/**
 * The issue type for a kind of work item: one the village reads back as that kind, not an epic or a subtask,
 * and the one named after it first (a "Story" before a "Taak", which also reads as a story).
 */
export function issueTypeFor(types: JiraCreateType[], kind: WorkItemType): JiraCreateType | null {
    const fitting = types.filter(t => !t.subtask && !/epic/i.test(t.name) && workItemType(t.name) === kind);
    return fitting.find(t => t.name.toLowerCase().includes(kind)) ?? fitting[0] ?? null;
}

/** Plain text as an Atlassian Document: a paragraph per block, a line break per single newline. */
export function adfOf(text: string): AdfNode & { version: 1 } {
    return {
        type: 'doc',
        version: 1,
        content: text
            .split(/\n{2,}/)
            .filter(block => block.trim())
            .map(block => ({
                type: 'paragraph',
                content: block
                    .split('\n')
                    .flatMap((line, i): AdfNode[] => [
                        ...(i ? [{ type: 'hardBreak' }] : []),
                        ...(line ? [{ type: 'text', text: line }] : []),
                    ]),
            })),
    };
}

/**
 * A comment as an Atlassian Document, from the bit of markdown a helper writes: `#` headings, `-` or `*`
 * bullets, `1.` numbered items, and paragraphs between them (a single newline is a line break). Inside a line,
 * `**bold**`, `` `code` ``, `[text](url)` and bare web addresses as links (ADR 0053, ADR 0057).
 */
export function adfOfMarkdown(text: string): AdfNode & { version: 1 } {
    const content: AdfNode[] = [];
    let paragraph: string[] = [];
    let list: { type: 'bulletList' | 'orderedList'; items: string[] } | null = null;
    const flush = (): void => {
        if (paragraph.length) {
            content.push({
                type: 'paragraph',
                content: paragraph.flatMap((line, i): AdfNode[] => [...(i ? [{ type: 'hardBreak' }] : []), ...inline(line)]),
            });
        }
        if (list) {
            content.push({
                type: list.type,
                content: list.items.map(item => ({ type: 'listItem', content: [{ type: 'paragraph', content: inline(item) }] })),
            });
        }
        paragraph = [];
        list = null;
    };
    for (const raw of text.split('\n')) {
        const line = raw.trimEnd();
        const heading = line.match(/^(#{1,6})\s+(.*)$/);
        const item = line.match(/^\s*(?:([-*])|\d+[.)])\s+(.*)$/);
        if (!line.trim()) flush();
        else if (heading) {
            flush();
            content.push({ type: 'heading', attrs: { level: heading[1]!.length }, content: inline(heading[2]!) });
        } else if (item) {
            const type = item[1] ? 'bulletList' : 'orderedList';
            if (paragraph.length || (list && list.type !== type)) flush();
            list ??= { type, items: [] };
            list.items.push(item[2]!);
        } else {
            if (list) flush();
            paragraph.push(line);
        }
    }
    flush();
    return { type: 'doc', version: 1, content };
}

const LINKED = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/;
const BARE_URL = /^https?:\/\/\S+$/;

/**
 * The text of one line with its `**bold**`, `` `code` `` and links marked. A bare address ends before trailing
 * punctuation, so the full stop after a link stays text.
 */
function inline(line: string): AdfNode[] {
    return line
        .split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<>()]*[^\s<>().,;:!?'"])/)
        .filter(Boolean)
        .map((part): AdfNode => {
            if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
                return { type: 'text', text: part.slice(2, -2), marks: [{ type: 'strong' }] };
            }
            if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
                return { type: 'text', text: part.slice(1, -1), marks: [{ type: 'code' }] };
            }
            const linked = part.match(LINKED);
            if (linked) return link(linked[1]!, linked[2]!);
            if (BARE_URL.test(part)) return link(part, part);
            return { type: 'text', text: part };
        });
}

function link(text: string, href: string): AdfNode {
    return { type: 'text', text, marks: [{ type: 'link', attrs: { href } }] };
}

/** Limits a JQL query to the given project keys, keeping its ORDER BY at the end. */
export function inProjects(jql: string, projects: string[]): string {
    if (!projects.length) {
        return jql;
    }
    const [, where = jql, order = ''] = jql.match(/^(.*?)(\s+ORDER\s+BY\s+.*)?$/is) ?? [];
    return `project in (${projects.join(',')}) AND (${where})${order}`;
}

const CATEGORIES: readonly BoardStatus['category'][] = ['new', 'indeterminate', 'done'];

function boardStatus(status: JiraStatus | undefined): BoardStatus {
    const category = status?.statusCategory?.key as BoardStatus['category'];
    return { name: status?.name ?? '', category: CATEGORIES.includes(category) ? category : null };
}

function epicOf(parent: JiraIssue['fields']['parent']): Epic | null {
    const key = parent ? findIssueKey(parent.key) : null;
    if (!parent || !key) {
        return null;
    }
    const type = parent.fields?.issuetype;
    const isEpic = type?.hierarchyLevel === 1 || /epic/i.test(type?.name ?? '');
    return isEpic ? { key, name: parent.fields?.summary || parent.key } : null;
}

/** Translates a Jira issue to a work item; null for the odd issue without a usable key. */
export function toWorkItem(issue: JiraIssue, policy: StagePolicy, stakeholderField?: string): WorkItem | null {
    const key: IssueKey | null = findIssueKey(issue.key);
    if (!key) {
        return null;
    }
    const f = issue.fields;
    const stakeholder = stakeholderField ? stakeholderName(f[stakeholderField]) : null;
    return {
        key,
        title: f.summary,
        type: workItemType(f.issuetype?.name),
        stage: policy.stageOf(boardStatus(f.status)),
        statusName: f.status?.name ?? '',
        assignee: f.assignee ? { accountId: f.assignee.accountId, name: f.assignee.displayName ?? '' } : null,
        epic: epicOf(f.parent),
        updatedAt: f.updated,
        ...(f.statuscategorychangedate ? { categoryChangedAt: f.statuscategorychangedate } : {}),
        comments: (f.comment?.comments ?? []).map(toComment),
        ...(mayDeploy(f.labels) ? { mayDeploy: true } : {}),
        ...(stakeholder ? { stakeholder } : {}),
        ...linksOf(f.issuelinks),
    };
}

/**
 * The blocks and relates-to links of an issue (ADR 0051). Blockers that are done no longer block, so only open
 * ones count; the issues it blocks and relates to are all kept.
 */
export function linksOf(links: JiraLink[] | undefined): Pick<WorkItem, 'blockedBy' | 'blocks' | 'relates'> {
    const blockedBy: IssueKey[] = [];
    const blocks: IssueKey[] = [];
    const relates: IssueKey[] = [];
    for (const link of links ?? []) {
        const kind = `${link.type?.name ?? ''} ${link.type?.outward ?? ''}`.toLowerCase();
        const other = link.outwardIssue ?? link.inwardIssue;
        const key = other ? findIssueKey(other.key) : null;
        if (!key) continue;
        if (kind.includes('block')) {
            if (link.outwardIssue) blocks.push(key);
            else if (boardStatus(link.inwardIssue?.fields?.status).category !== 'done') blockedBy.push(key);
        } else if (kind.includes('relat')) relates.push(key);
    }
    return {
        ...(blockedBy.length ? { blockedBy } : {}),
        ...(blocks.length ? { blocks } : {}),
        ...(relates.length ? { relates } : {}),
    };
}

function toComment(comment: JiraComment): Comment {
    return {
        id: comment.id,
        author: comment.author ? { accountId: comment.author.accountId, name: comment.author.displayName ?? '' } : null,
        createdAt: comment.created,
        text: plainText(comment.body).trim(),
        mentions: mentionsIn(comment.body),
    };
}

const BLOCKS = new Set(['paragraph', 'heading', 'listItem', 'blockquote', 'codeBlock', 'rule']);

/** A comment body as plain text: paragraphs on their own lines, mentions as @Name, links as their address. */
export function plainText(node: AdfNode | undefined): string {
    if (!node) return '';
    switch (node.type) {
        case 'text':
            return node.text ?? '';
        case 'hardBreak':
            return '\n';
        case 'mention':
            return node.attrs?.text ?? '@someone';
        case 'emoji':
            return node.attrs?.text ?? node.attrs?.shortName ?? '';
        case 'inlineCard':
            return node.attrs?.url ?? '';
    }
    const inner = (node.content ?? []).map(plainText).join('');
    return BLOCKS.has(node.type ?? '') ? `${inner}\n` : inner;
}

/** The account ids mentioned anywhere in a comment body. */
export function mentionsIn(node: AdfNode | undefined): string[] {
    if (!node) return [];
    const own = node.type === 'mention' && node.attrs?.id ? [node.attrs.id] : [];
    return [...own, ...(node.content ?? []).flatMap(mentionsIn)];
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** A moment as JQL wants it, in local time: "2026/11/28 00:00". */
export function jqlDate(at: Date): string {
    return `${at.getFullYear()}/${pad(at.getMonth() + 1)}/${pad(at.getDate())} ${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

/** The status changes in an issue's changelog since a moment. */
export function movesOf(issue: JiraIssue & { changelog?: { histories?: JiraHistory[] } }, since: Date): StatusMove[] {
    const key = findIssueKey(issue.key);
    if (!key) return [];
    return (issue.changelog?.histories ?? [])
        .filter(history => Date.parse(history.created) >= since.getTime())
        .flatMap(history =>
            (history.items ?? [])
                .filter(item => item.field === 'status')
                .map(item => ({
                    key,
                    title: issue.fields.summary,
                    from: item.fromString ?? '',
                    to: item.toString ?? '',
                    at: history.created,
                })),
        );
}
