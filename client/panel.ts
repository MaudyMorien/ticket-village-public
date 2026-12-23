// HTML for the details modal. All text from Jira, GitHub and sessions goes through esc().
import type {
    BookInfo,
    Bundle,
    Issue,
    SessionState,
    BookResponse,
    DockerEnvironmentStatus,
    GeneratorStatus,
    SweeperStatus,
    LibraryResponse,
    Reviewer,
    AccApp,
    AccIsland,
    Building,
    IssueType,
    Letter,
    Mood,
    Session,
    Stage,
    Standup,
    TimesheetResponse,
    StandupItem,
    Tasks,
    TerminalInfo,
    World,
    HelperRoom,
    QueuedHelperInfo,
    ProjectLive,
    ProjectServer,
    DeployRunInfo,
} from '../contract/index.js';
import type { Animal, Barn, Booth, Flat, House, Museum, Ornament, People, ProjectHouse, Resident, Site } from './layout.js';
import { bundleForeman, bundleRows, bundleSummary } from './bundles.js';
import { type SweepGroup, sweepBytes, sweepRows } from './sweep.js';
import { movingOut } from './layout.js';
import { type NextStep, nextStep } from './next-stage.js';
import type { Board, BoardItem } from './overview.js';
import { type Crystal, CRYSTAL_STEPS, crystalSize, DECORATION_NAMES, MINERALS, toNextSize } from './decorations.js';
import { appColor, crystalImage, ENV_COLORS } from './sprites.js';
import { D } from './theme.js';
import { STAGE_COLOR } from './sprites.js';
import type { Helper } from './state.js';

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (value: unknown): string => String(value ?? '').replace(/[&<>"']/g, ch => ENTITIES[ch] ?? ch);

// The lanes of the sprint board, in order.
export const STAGES: [Stage, string][] = [
    ['todo', 'To do'],
    ['progress', 'In progress'],
    ['review', 'Review'],
    ['acc', 'Testing'],
    ['staging', 'Staging'],
    ['done', 'Done'],
];
export const TYPES: Record<IssueType, string> = { story: 'Story', bug: 'Bug', spike: 'Spike' };
export const MOODS: Record<Mood, { label: string; color: string }> = {
    hungry: { label: 'Waiting for review', color: '#d9962b' },
    sick: { label: 'CI is failing', color: '#c2412b' },
    restless: { label: 'Merge conflict', color: '#e08a1e' },
    chatty: { label: 'Changes requested', color: '#8a6fd1' },
    asleep: { label: 'Approved, ready to merge', color: '#4b9a46' },
    merged: { label: 'Merged', color: '#3d86c6' },
};

const pip = (color: string): string => `<span class="pip" style="--mc:${color}"></span>`;
const avatar = (person: Resident): string => `<span class="ava2" style="--c:${person.color}">${esc(person.ini)}</span>${esc(person.name)}`;
const link = (href: string | null, label: string, primary = false): string =>
    href ? `<a class="btn${primary ? ' primary' : ''}" href="${esc(href)}" target="_blank" rel="noopener">${label}</a>` : '';
const button = (act: string, label: string, primary = false, data = ''): string =>
    `<button class="btn${primary ? ' primary' : ''}" type="button" data-act="${act}"${data}>${label}</button>`;
const ago = (ms: number): string => {
    const minutes = Math.round((Date.now() - ms) / 60000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes} min ago`;
    if (minutes < 48 * 60) return `${Math.round(minutes / 60)} h ago`;
    return `${Math.round(minutes / (24 * 60))} days ago`;
};

export function prMoodLabel(pr: Pick<Animal, 'draft' | 'mood' | 'place' | 'myReview'>): string {
    if (pr.place === 'leaving') return 'You approved it: it leaves the shelter';
    if (pr.place === 'shelter' && pr.myReview)
        return pr.myReview.state === 'changesRequested'
            ? 'You asked for changes; it waits for its author'
            : 'You reviewed it; it waits for its author';
    if (pr.draft && pr.mood !== 'merged') return 'Draft';
    if (pr.place === 'house' && pr.mood === 'asleep') return 'Approved, ready to merge: in its kennel';
    return MOODS[pr.mood].label;
}

/** Where you can move a helper to: your issues and your private projects. */
export interface LinkChoices {
    issues: { key: string; title: string }[];
    projects: { id: string; name: string }[];
}
/** The value of a project in the "Belongs to" list; an issue's value is its key. */
export const PROJECT_VALUE = 'project:';

// Your issues and projects, plus the issue it is on now if that is someone else's.
function linkChoice(s: Session, choices: LinkChoices): string {
    const { issues, projects } = choices;
    const options = issues.some(i => i.key === s.key) || !s.key || s.project ? issues : [{ key: s.key, title: '' }, ...issues];
    const issueOptions = options
        .map(
            i =>
                `<option value="${esc(i.key)}"${!s.project && i.key === s.key ? ' selected' : ''}>${esc(i.key)} ${esc(i.title.slice(0, 50))}</option>`,
        )
        .join('');
    const projectOptions = projects
        .map(p => `<option value="${PROJECT_VALUE}${esc(p.id)}"${p.id === s.project ? ' selected' : ''}>${esc(p.name)}</option>`)
        .join('');
    return `<label class="field">Belongs to
        <select data-relink="${esc(s.id)}">
            <option value=""${s.key || s.project ? '' : ' selected'}>Nothing</option>
            ${projectOptions ? `<optgroup label="Private projects">${projectOptions}</optgroup>` : ''}
            ${issueOptions ? `<optgroup label="Your issues">${issueOptions}</optgroup>` : ''}
        </select>
    </label>`;
}

const NO_CHOICES: LinkChoices = { issues: [], projects: [] };

/**
 * A helper at work. When it runs in one of the village's terminals, the button opens that terminal,
 * whatever the terminal was started for; otherwise it brings the Claude app to the front.
 */
const tokens = (n: number): string => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(n % 1_000_000 ? 1 : 0)}M` : `${Math.round(n / 1000)}k`);

const PACK_WORDS = {
    none: 'travels light',
    light: 'carries a small backpack',
    heavy: 'carries a heavy backpack',
    full: 'carries a full backpack and sweats',
} as const;

/** How full a helper's memory is, and from a heavy backpack on a button for a fresh helper (ADR 0030). */
function memoryBox(helper: Helper): string {
    const s = helper.session;
    const m = s.memory;
    if (!m) return '';
    const pct = Math.min(100, Math.round((m.used / m.window) * 100));
    const tired = m.backpack === 'heavy' || m.backpack === 'full';
    const canStart = Boolean(s.key || s.project);
    return `<div class="memory pack-${m.backpack}">
        <p class="memory-line"><b>Memory ${pct}% full</b> <span class="muted">${tokens(m.used)} of ${tokens(m.window)} tokens: it ${PACK_WORDS[m.backpack]}</span></p>
        <span class="memory-bar" aria-hidden="true"><i style="width:${pct}%"></i></span>
        ${
            s.handingOver
                ? '<p class="hint">It writes a handover now; a fresh helper takes over when it is done, and this one ends.</p>'
                : tired
                  ? `<p class="hint">Every step reads all of it again, so each one gets slower and costs more of your limit. A fresh helper starts light: this one writes a handover for it, then ends.${
                        s.handsOverByItself && s.terminalId
                            ? ' From a heavy backpack on it does so by itself when it finishes its turn.'
                            : ''
                    }</p>
                   ${canStart ? `<div class="actions">${button('fresh-helper', 'Fresh helper', m.backpack === 'full', ` data-id="${esc(s.id)}"`)}</div>` : ''}`
                  : ''
        }
    </div>`;
}

function sessionBox(helper: Helper, liveTerminals: TerminalInfo[] = [], choices: LinkChoices = NO_CHOICES): string {
    const s = helper.session;
    const waiting = s.state === 'waiting';
    const own = s.terminalId ? liveTerminals.find(t => t.id === s.terminalId) : undefined;
    return `<div class="session ${waiting ? 'waiting' : 'working'}">
        <span class="pip-dot"></span>
        <div>
            <b>${waiting ? 'A helper is waiting for you' : 'A helper is at work'}</b>
            ${waiting && s.waitingReason && !s.waitingReason.startsWith('Finished') ? `<p>${esc(s.waitingReason)}</p>` : ''}
            ${waiting && s.lastMessage ? `<p class="section-title">The helper says</p><div class="say">${esc(s.lastMessage)}</div>` : ''}
            ${s.firstPrompt ? `<p class="muted">Find it in the app as the session that started with <q>${esc(s.firstPrompt)}</q></p>` : ''}
            <p class="muted mono">${esc(s.branch || s.cwd)} · ${ago(s.updatedAt)}</p>
            ${memoryBox(helper)}
            ${linkChoice(s, choices)}
            <div class="actions">${
                own
                    ? button('open-term', 'Open terminal', waiting, ` data-id="${esc(own.id)}"`)
                    : button('open-session', 'Switch to the Claude app', waiting, ` data-id="${esc(s.id)}"`)
            }</div>
        </div>
    </div>`;
}

// A PR task button: sends a helper with the prompt from tasks.json for this situation.
const prTask = (pr: Animal, taskId: Mood | 'review', tasks: Tasks | null, primary = true): string => {
    const task = tasks?.pr?.[taskId];
    return task
        ? button('pr-task', esc(task.label), primary, ` data-task="${taskId}" data-repo="${esc(pr.repo)}" data-num="${pr.num}"`)
        : '';
};

const REVIEW_WORDS: Record<Reviewer['state'], string> = {
    requested: 'asked, not reviewed yet',
    approved: 'approved',
    changesRequested: 'asked for changes',
    commented: 'commented',
};

/** Who reviews a pull request of yours, and what they made of it. */
const reviewerList = (pr: Animal): string =>
    pr.reviewers.length
        ? `<p class="muted">${pr.reviewers
              .map(r => `<b>${esc(r.name)}</b> ${REVIEW_WORDS[r.state]}${r.at ? ` ${ago(Date.parse(r.at))}` : ''}`)
              .join(' · ')}</p>`
        : '';

function prCard(pr: Animal, ctx: PanelContext): string {
    const color = pr.draft ? '#8e9886' : MOODS[pr.mood].color;
    return `<div class="box">
        <p class="section-title">Pull request</p>
        <div class="prhead">${pip(color)}<b>${esc(pr.short)} #${pr.num}</b><span class="muted">${esc(prMoodLabel(pr))}</span></div>
        <p class="prtitle">${esc(pr.title)}</p>
        ${reviewerList(pr)}
        ${pr.idleDays >= 3 && pr.mood !== 'asleep' ? `<p class="hint">Untouched for ${pr.idleDays} days.</p>` : ''}
        ${pr.hunger && pr.hunger >= 2 ? `<p class="hint">${pr.author === 'me' ? 'Its bowl is empty: time to poke the reviewers.' : 'Its bowl is empty: it has waited for your review for days.'}</p>` : ''}
        <div class="actions">
            ${pr.draft ? '' : prTask(pr, pr.mood, ctx.tasks)}
            ${link(pr.url, 'Open PR')}
            ${pr.mood === 'asleep' ? '<span class="hint">Merging stays with you.</span>' : ''}
        </div>
    </div>`;
}

export interface PanelContext {
    people: People;
    site: string | null;
    tasks: Tasks | null;
    worktree: boolean;
}

export interface IssueContext extends PanelContext {
    choices: LinkChoices;
    helpers: Helper[];
    terminals: TerminalInfo[];
    /** Ended helpers for this issue, latest first. */
    history: Session[];
    prs: Animal[];
    /** Ids of the letters that were new when you opened the house. */
    freshMail?: string[];
    /** All running village terminals, to find the one each helper runs in. */
    liveTerminals?: TerminalInfo[];
    /** Helpers for this house waiting in line to start. */
    queued?: QueuedHelperInfo[];
    /** Your bundles of issues (ADR 0064). */
    bundles?: Bundle[];
    /** What the issue is about, read from Jira when its house opens (ADR 0069). */
    description?: Description;
    /** Questions about the issue asked at the library, running first (ADR 0072). */
    libraryAsks?: Session[];
}

/** The description of an issue as read so far. */
export type Description = { state: 'loading' } | { state: 'read'; text: string } | { state: 'failed'; error: string };

function descriptionBox(description: Description | undefined): string {
    if (!description) return '';
    const body =
        description.state === 'loading'
            ? '<p class="muted">Reading it from Jira…</p>'
            : description.state === 'failed'
              ? `<p class="muted">Could not read it: ${esc(description.error)}</p>`
              : description.text
                ? `<div class="say description">${esc(description.text)}</div>`
                : '<p class="muted">No description in Jira.</p>';
    return `<div class="box"><p class="section-title">Description</p>${body}</div>`;
}

/** A time of day as HH:MM. */
export const hhmm = (d: Date): string => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Why a helper waits in line, in a sentence. */
export function lineReason(q: Pick<QueuedHelperInfo, 'reason'>, room: HelperRoom | null): string {
    if (q.reason === 'memory')
        return `only ${room?.memoryFree ?? '?'}% of memory is free (it waits until at least ${room?.minMemoryFree ?? '?'}% is)`;
    return `${room?.working ?? 'enough'} helpers are at work${room?.maxWorking ? `, the most at once is ${room.maxWorking}` : ''}`;
}

/** Helpers in line for a house, with a way out. */
const queueBox = (queued: QueuedHelperInfo[]): string =>
    queued.length
        ? `<div class="box">
                <p class="section-title">Waiting in line</p>
                ${queued
                    .map(
                        q =>
                            `<p>${esc(q.title)}, since ${hhmm(new Date(q.queuedAt))}: starts by itself when there is room. ${button('cancel-queued', 'Cancel', false, ` data-id="${esc(q.id)}"`)}</p>`,
                    )
                    .join('')}
            </div>`
        : '';

/** The mailbox: comments by others since your own last one, linked to the comment in Jira. */
function mailBox(it: House, site: string | null, fresh: string[]): string {
    if (!it.mail.length) return '';
    const letter = (l: Letter): string => {
        const url = site ? `${site}/browse/${encodeURIComponent(it.key)}?focusedCommentId=${encodeURIComponent(l.id)}` : null;
        const when = ago(Date.parse(l.at));
        return `<div class="letter${fresh.includes(l.id) ? ' new' : ''}">
            <p class="muted"><b>${esc(l.author)}</b> · ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${when}</a>` : when}${l.mentionsYou ? ' · mentions you' : ''}${fresh.includes(l.id) ? ' <span class="new-tag">new</span>' : ''}</p>
            <div class="say">${esc(l.text)}</div>
        </div>`;
    };
    return `<div class="box">
        <p class="section-title">Mail: waiting for your answer</p>
        ${it.mail.map(letter).join('')}
    </div>`;
}

export function issuePanel(it: House, ctx: IssueContext): string {
    const person = it.owner ? ctx.people[it.owner] : null;
    const index = Math.max(
        0,
        STAGES.findIndex(([key]) => key === it.status),
    );
    const jiraUrl = ctx.site ? `${ctx.site}/browse/${encodeURIComponent(it.key)}` : null;
    // Your house with no helper and no terminal: offer to continue the last one or send a new one.
    const queued = ctx.queued ?? [];
    const free = it.owner === 'me' && !ctx.helpers.length && !ctx.terminals.length && !queued.length;
    const busy = ctx.helpers.length > 0 || ctx.terminals.length > 0 || queued.length > 0;
    const last = (ctx.history || [])[0] || null;
    const tasks = (ctx.tasks?.issue || []).filter(task => !task.types || task.types.includes(it.type));
    return `
        <div class="p-head"><span>${esc(it.key)}</span><span class="type t-${it.type}">${TYPES[it.type]}</span></div>
        <div class="p-body">
            <h2>${esc(it.title)}</h2>
            ${deployBox(it, ctx.prs)}
            ${testerBox(it)}
            ${weedsBox(it)}
            ${descriptionBox(ctx.description)}
            <dl class="meta">
                <dt>Epic</dt><dd>${it.epic ? `${esc(it.epic.name)} <span class="muted">${esc(it.epic.key)}</span>` : '<span class="muted">none</span>'}</dd>
                <dt>Resident</dt><dd>${person ? avatar(person) : 'Nobody yet, plot for sale'}</dd>
                <dt>Jira status</dt><dd>${esc(it.statusName)}</dd>
                ${it.blockedBy?.length || it.blocks?.length || it.relates?.length ? `<dt>Links</dt><dd>${linksLine(it, it.status === 'done').replace(/^<br>/, '')}</dd>` : ''}
            </dl>
            <ol class="stages" aria-label="Build stage">
                ${STAGES.map(([_key, label], i) => `<li class="${i < index ? 'past' : i === index ? 'now' : ''}" style="--sc:${STAGE_COLOR[it.status]}"><span class="bar"></span>${label}</li>`).join('')}
            </ol>
            ${stepBox(nextStep(it, ctx.prs))}
            ${ctx.helpers.map(helper => sessionBox(helper, ctx.liveTerminals ?? ctx.terminals, ctx.choices)).join('')}
            ${queueBox(queued)}
            ${mailBox(it, ctx.site, ctx.freshMail ?? [])}
            ${libraryAsksBox(ctx.libraryAsks)}
            ${ctx.prs.map(pr => prCard(pr, ctx)).join('')}
            ${bundleBox(it.key, ctx.bundles ?? [])}
            ${free && last ? lastHelperBox(last) : ''}
            <div class="actions">
                ${ctx.terminals.length && !ctx.helpers.length ? button('open-term', 'Open terminal', true, ` data-id="${esc(ctx.terminals[0].id)}"`) : ''}
                ${free && last ? button('resume-helper', 'Continue last helper', true, ` data-id="${esc(last.id)}"`) : ''}
                ${link(jiraUrl, 'Open in Jira')}
                ${button('copy-key', 'Copy key')}
            </div>
            ${
                !it.owner && ctx.tasks?.grab
                    ? `<div class="box">
                <p class="section-title">Up for grabs</p>
                <p>Nobody has it yet. A helper puts it on your name, moves it to in progress and picks it up.</p>
                <div class="actions">${button('grab', esc(ctx.tasks.grab.label), true)}</div>
                <label class="check"><input type="checkbox" id="useWorktree"${ctx.worktree ? ' checked' : ''}> New helpers get their own worktree</label>
            </div>`
                    : ''
            }
            ${
                it.owner === 'me' && tasks.length
                    ? `<div class="box">
                <p class="section-title">${busy ? 'Ask the helper to' : last ? 'Continue the last helper and' : 'Send a helper to'}</p>
                <div class="actions">${tasks.map((task, i) => button('task', esc(task.label), i === 0 && free && !last, ` data-task="${esc(task.id)}"`)).join('')}</div>
                ${busy || last ? `<p class="hint">Goes to the helper that already knows ${esc(it.key)}. ${button('task', 'Start a new helper instead', false, ` data-task="${esc(tasks[0].id)}" data-new="1"`)}</p>` : ''}
                <label class="check"><input type="checkbox" id="useWorktree"${ctx.worktree ? ' checked' : ''}> New helpers get their own worktree</label>
                <p class="hint">Helpers run in a terminal on this page. Rather use the desktop app? ${button('copy-prompt', 'Copy the prompt')}</p>
            </div>`
                    : ''
            }
        </div>`;
}

/** Your bundles, ticked when the issue is in them, and a field to start a new one (ADR 0064). */
function bundleBox(key: string, bundles: Bundle[]): string {
    return `<div class="box">
        <p class="section-title">Bundles</p>
        ${
            bundles.length
                ? `<div class="bundle-picks">${bundles
                      .map(
                          b =>
                              `<label class="check"><input type="checkbox" data-bundle="${esc(b.name)}"${b.keys.includes(key) ? ' checked' : ''}> ${esc(b.name)} <span class="muted">${b.keys.length}</span></label>`,
                      )
                      .join('')}</div>`
                : '<p class="hint">Put issues that belong together in a bundle, such as the ones to test at once. Only here, never in Jira.</p>'
        }
        <div class="actions"><input class="prompt bundle-name" id="bundleName" maxlength="40" placeholder="New bundle" aria-label="Name of a new bundle">${button('bundle-new', 'Put in')}</div>
    </div>`;
}

/** The button to the next stage, or why it is not there yet (ADR 0046). */
const stepBox = (step: NextStep | null): string =>
    step
        ? `<div class="actions">${button('next-stage', step.label, !step.blocked, ` data-to="${step.to}"${step.blocked ? ' disabled' : ''}`)}${
              step.blocked ? `<span class="hint">${esc(step.blocked)}</span>` : ''
          }</div>`
        : '';

/** The laboratory (ADR 0047): a helper tests the issue you give it. */
/** A helper from the laboratory at work (ADR 0047). */
export interface LabTest {
    /** Its terminal. */
    id: string;
    key: string;
    /** A question looked into without an issue (ADR 0077), not a test. */
    research?: boolean;
    since: number;
    state: SessionState | null;
}

const LAB_STATE: Record<SessionState, string> = {
    working: 'testing',
    waiting: 'waits for you',
    idle: 'done: read the report',
    ended: 'ended',
};
const RESEARCH_STATE: Record<SessionState, string> = { ...LAB_STATE, working: 'looking into it', idle: 'done: read the answer' };

const labTestsBox = (tests: LabTest[]): string =>
    tests.length
        ? `<p class="section-title">Running <span class="muted">(${tests.length})</span></p>
            <ul class="list board">${tests
                .map(
                    test =>
                        `<li><span class="board-line"><b>${esc(test.key)}</b> ${test.state ? (test.research ? RESEARCH_STATE : LAB_STATE)[test.state] : 'starting'} <span class="muted">· ${ago(test.since)}</span></span>${button('open-term', 'Open terminal', test.state === 'waiting' || test.state === 'idle', ` data-id="${esc(test.id)}"`)}</li>`,
                )
                .join('')}</ul>`
        : '';

export function labPanel(ready: boolean, worktree: boolean, tests: LabTest[] = [], questions = false): string {
    const img = D.scientistImage();
    return `
        <div class="p-head"><span>Laboratory</span><span class="type t-tower">Testing</span></div>
        <div class="p-body">
            <div class="desk">
                ${img ? `<img class="desk-img" src="${img}" width="80" height="88" alt="The scientist at the bench">` : ''}
                <div class="desk-ask">
                    <p class="speech">Give me an issue and I'll have a helper read it, its comments and test cases, and test it.${questions ? " No issue? Then ask me a question and I'll look into it." : ''}</p>
                    ${
                        ready
                            ? `<input id="labIssue" class="text-field" type="text" placeholder="An issue link or key, like CAM-1234${questions ? ' (optional)' : ''}" aria-label="Issue">
                    <textarea id="labNote" class="prompt" rows="3" maxlength="5000" placeholder="${questions ? 'With an issue: anything to pay attention to? Without: your question' : 'Anything to pay attention to? (optional)'}" aria-label="Note"></textarea>
                    <div class="actions">${button('lab-start', questions ? 'Start' : 'Start testing', true)}</div>`
                            : '<p class="muted">Add a <code>lab</code> task to tasks.json (or tasks.local.json) to test from here.</p>'
                    }
                </div>
            </div>
            ${labTestsBox(tests)}
            ${ready ? `<label class="check"><input type="checkbox" id="useWorktree"${worktree ? ' checked' : ''}> New helpers get their own worktree</label>` : ''}
        </div>`;
}

/** The last ended helper, offered to continue. */
const lastHelperBox = (last: Session): string => `<div class="box">
                <p class="section-title">Last helper</p>
                <p>${last.firstPrompt ? `Started with <q>${esc(last.firstPrompt)}</q>, ` : ''}ended ${ago(last.endedAt ?? last.updatedAt)}.</p>
                ${last.lastMessage ? `<div class="say">${esc(last.lastMessage)}</div>` : ''}
            </div>`;

export const BUILDING_NAMES: Record<Building, string> = {
    windmill: 'Windmill',
    workshop: 'Workshop',
    treehouse: 'Treehouse',
    victorian: 'Victorian house',
    chapel: 'Gothic chapel',
};

const HEALTH_LABEL: Record<ProjectLive['health'], string> = {
    up: 'Up',
    slow: 'Slow',
    broken: 'Broken',
    down: 'Does not answer',
    unknown: 'Being checked…',
};
const DEPLOY_LABEL: Record<DeployRunInfo['state'], string> = {
    success: 'went live',
    failure: 'failed',
    running: 'is running',
    cancelled: 'was cancelled',
};

/** How a project's live site is doing: answer, certificate, name and deploys. */
function liveBox(live: ProjectLive): string {
    const host = (() => {
        try {
            return new URL(live.url).host;
        } catch {
            return live.url;
        }
    })();
    const answer =
        live.health === 'unknown'
            ? HEALTH_LABEL.unknown
            : `${HEALTH_LABEL[live.health]}${live.status !== null ? ` (${live.status}${live.ms !== null ? `, ${live.ms} ms` : ''})` : ''}`;
    const cert = live.certError
        ? `Not trusted: ${esc(live.certError)}`
        : live.certDays === null
          ? '<span class="muted">none</span>'
          : live.certDays < 0
            ? 'Expired'
            : `${live.certDays} day${live.certDays === 1 ? '' : 's'} left${live.certDays < live.certWarnDays ? ' (renew it!)' : ''}`;
    const dns =
        live.dns === 'ok'
            ? `Points at ${esc(live.addresses.join(', '))}`
            : live.dns === 'elsewhere'
              ? `Points at ${esc(live.addresses.join(', '))}, not at ${esc(live.ip ?? '')}`
              : live.dns === 'missing'
                ? 'The name does not resolve'
                : '<span class="muted">unknown</span>';
    const latest = live.deploy?.latest ?? null;
    const deploy = live.deployError
        ? `<span class="muted">${esc(live.deployError)}</span>`
        : !live.deploy
          ? null
          : !latest
            ? '<span class="muted">never deployed</span>'
            : `<a href="${esc(latest.url)}" target="_blank" rel="noopener">${esc(latest.sha.slice(0, 7))}</a> ${DEPLOY_LABEL[latest.state]} ${ago(Date.parse(latest.at))}`;
    const behind =
        live.deploy?.behind === null || live.deploy?.behind === undefined
            ? null
            : live.deploy.behind === 0
              ? 'Everything on the branch is live'
              : `${live.deploy.behind} commit${live.deploy.behind === 1 ? '' : 's'} on ${esc(live.deploy.live?.branch ?? 'main')} not live yet`;
    return `
            <div class="box">
                <p class="section-title">Live site</p>
                <dl class="meta">
                    <dt>Site</dt><dd><a href="${esc(live.url)}" target="_blank" rel="noopener">${esc(host)}</a></dd>
                    <dt>Answer</dt><dd>${answer}</dd>
                    <dt>Certificate</dt><dd>${cert}</dd>
                    <dt>Name</dt><dd>${dns}</dd>
                    ${deploy !== null ? `<dt>Deploy</dt><dd>${deploy}</dd>` : ''}
                    ${behind !== null ? `<dt>Waiting</dt><dd>${behind}</dd>` : ''}
                </dl>
                ${live.checkedAt ? `<p class="hint">Checked ${ago(live.checkedAt)}, every few minutes.</p>` : ''}
            </div>
            ${live.server ? serverBox(live.server) : ''}`;
}

/** The button that restarts a running server, or starts a stopped one; it asks once more before it does. */
function powerButton(server: ProjectServer): string {
    const label = server.state === 'RUNNING' ? 'Restart server' : server.state === 'STOPPED' ? 'Start server' : null;
    return label
        ? `<div class="actions">${button('server-power', label, false, ` data-name="${esc(server.name ?? 'the server')}" data-state="${esc(server.state ?? '')}"`)}</div>`
        : '';
}

/** The server in the cloud: its state, and how close it is to being reclaimed for being idle. */
function serverBox(server: ProjectServer): string {
    const pct = (n: number | null): string => (n === null ? '<span class="muted">no data</span>' : `${n}%`);
    const verdict =
        server.idle === 'idle'
            ? `Idle: below ${server.limit}% for ${server.days} days, so Oracle may reclaim it. Give it some work, or check the reclaim rules in Oracle's console.`
            : server.idle === 'busy'
              ? `Busy enough: Oracle reclaims an Always Free server only below ${server.limit}% for ${server.days} days.`
              : null;
    return `
            <div class="box">
                <p class="section-title">Server</p>
                ${
                    server.error
                        ? `<p class="muted">${esc(server.error)}</p>`
                        : `<dl class="meta">
                    <dt>State</dt><dd>${server.state ? esc(server.state.toLowerCase()) : '<span class="muted">being read…</span>'}</dd>
                    ${server.shape ? `<dt>Shape</dt><dd>${esc(server.shape)}</dd>` : ''}
                    <dt>CPU</dt><dd>${pct(server.cpuP95)} <span class="muted">(95th percentile, ${server.days} days)</span></dd>
                    ${server.memoryCounts ? `<dt>Memory</dt><dd>${pct(server.memoryP95)}</dd>` : ''}
                </dl>
                ${verdict ? `<p class="hint">${verdict}</p>` : ''}
                ${powerButton(server)}`
                }
            </div>`;
}

/** A private project: no issues and no stages, so you tell the helper what to do in your own words. */
export function projectPanel(project: ProjectHouse, ctx: IssueContext): string {
    const queued = ctx.queued ?? [];
    const busy = ctx.helpers.length > 0 || ctx.terminals.length > 0 || queued.length > 0;
    const last = busy ? null : (ctx.history[0] ?? null);
    const repoUrl = project.repo ? `https://github.com/${project.repo}` : null;
    return `
        <div class="p-head"><span>${esc(project.name)}</span><span class="type t-project">Private project</span></div>
        <div class="p-body">
            <dl class="meta">
                <dt>Building</dt><dd>${BUILDING_NAMES[project.building]}</dd>
                <dt>Repository</dt><dd>${project.repo ? esc(project.repo) : '<span class="muted">none</span>'}</dd>
                ${project.with.length ? `<dt>With</dt><dd>${esc(project.with.join(', '))}</dd>` : ''}
            </dl>
            ${project.live ? liveBox(project.live) : ''}
            ${ctx.helpers.map(helper => sessionBox(helper, ctx.liveTerminals ?? ctx.terminals, ctx.choices)).join('')}
            ${queueBox(queued)}
            ${ctx.prs.map(pr => prCard(pr, ctx)).join('')}
            ${last ? lastHelperBox(last) : ''}
            <div class="actions">
                ${ctx.terminals.length && !ctx.helpers.length ? button('open-term', 'Open terminal', true, ` data-id="${esc(ctx.terminals[0].id)}"`) : ''}
                ${last ? button('resume-helper', 'Continue last helper', !busy, ` data-id="${esc(last.id)}"`) : ''}
                ${link(project.live?.url ?? null, 'Open the site')}
                ${link(repoUrl, 'Open on GitHub')}
            </div>
            <div class="box">
                <p class="section-title">${busy ? 'Ask the helper to' : last ? 'Continue the last helper and' : 'Send a helper to'}</p>
                <textarea id="projectPrompt" class="prompt" rows="3" placeholder="What should the helper do in ${esc(project.name)}?"></textarea>
                <div class="actions">
                    ${button('project-task', 'Send', true)}
                    ${busy || last ? button('project-task', 'Start a new helper instead', false, ' data-new="1"') : ''}
                </div>
                <label class="check"><input type="checkbox" id="useWorktree"${ctx.worktree ? ' checked' : ''}> New helpers get their own worktree</label>
                <p class="hint">Helpers start in the project's folder and run in a terminal on this page.</p>
            </div>
        </div>`;
}

export interface PrContext extends PanelContext {
    /** The helpers working on this pull request. */
    helpers: Helper[];
    liveTerminals: TerminalInfo[];
    choices: LinkChoices;
}

export function prPanel(pr: Animal, ctx: PrContext): string {
    const author = ctx.people[pr.author];
    const color = pr.draft ? '#8e9886' : MOODS[pr.mood].color;
    const jiraUrl = ctx.site && pr.key ? `${ctx.site}/browse/${encodeURIComponent(pr.key)}` : null;
    return `
        <div class="p-head"><span>${pr.key ? `${esc(pr.key)} · ` : ''}${esc(pr.short)} #${pr.num}</span><span class="type t-pr">Pull request</span></div>
        <div class="p-body">
            <p class="prtitle big">${esc(pr.title)}</p>
            <dl class="meta">
                <dt>Repository</dt><dd>${esc(pr.repo)}</dd>
                <dt>Author</dt><dd>${author ? avatar(author) : ''}</dd>
                <dt>Issue</dt><dd>${pr.key ? esc(pr.key) : '<span class="muted">none found in the branch</span>'}</dd>
                <dt>Status</dt><dd>${pip(color)}${esc(prMoodLabel(pr))}</dd>
            </dl>
            ${reviewerList(pr)}
            <div class="actions">
                ${pr.place === 'shelter' ? prTask(pr, 'review', ctx.tasks) : ''}
                ${link(pr.url, 'Open PR', pr.place !== 'shelter')}
                ${pr.place === 'house' && !pr.draft ? prTask(pr, pr.mood, ctx.tasks, false) : ''}
                ${link(jiraUrl, 'Open in Jira')}
            </div>
            ${pr.place === 'shelter' ? '<p class="hint">A helper can prepare the review: it adopts the animal and holds it on a lead. When you approve, they leave the shelter together. Approving and commenting stays with you.</p>' : ''}
            ${ctx.helpers.map(helper => sessionBox(helper, ctx.liveTerminals, ctx.choices)).join('')}
        </div>`;
}

export function helperPanel(helper: Helper, choices: LinkChoices = NO_CHOICES, liveTerminals: TerminalInfo[] = []): string {
    const s = helper.session;
    return `
        <div class="p-head"><span>Helper</span><span class="type t-helper">${s.state === 'waiting' ? 'Waiting' : 'Working'}</span></div>
        <div class="p-body">
            ${
                helper.pr
                    ? `<p class="hint">This session works on pull request ${esc(helper.pr.short)} #${helper.pr.num}, from the link in its first message; it stands beside that animal. Choose an issue or project below to move it.</p>`
                    : '<p class="hint">This session is not linked to a house. Choose the issue or project it works on below, or start a session with the issue key in your first message.</p>'
            }
            ${sessionBox(helper, liveTerminals, choices)}
            ${s.lastPrompt && s.lastPrompt !== s.firstPrompt ? `<div><p class="section-title">Your last message</p><p class="prtitle">${esc(s.lastPrompt)}</p></div>` : ''}
        </div>`;
}

export function setupPanel(world: World | null): string {
    const problems: string[] = [];
    if (world && !world.jira.ok) problems.push(`<li><b>Jira</b> ${esc(world.jira.error)}</li>`);
    if (world && !world.github.ok) problems.push(`<li><b>GitHub</b> ${esc(world.github.error)}</li>`);
    return `
        <div class="p-head"><span>Welcome</span><span class="type t-helper">Setup</span></div>
        <div class="p-body">
            ${world ? '<p>The village is empty so far.</p>' : '<p>Loading the village…</p>'}
            ${problems.length ? `<ul class="list">${problems.join('')}</ul>` : ''}
            <p class="hint">See the README for the .env settings and the Claude Code hooks.</p>
        </div>`;
}

const standupSection = (title: string, items: StandupItem[]): string => `
    <p class="section-title">${title}</p>
    <ul class="list standup">${
        items.length
            ? items
                  .map(item =>
                      item.url
                          ? `<li><a href="${esc(item.url)}" target="_blank" rel="noopener">${esc(item.text)}</a></li>`
                          : `<li>${esc(item.text)}</li>`,
                  )
                  .join('')
            : '<li class="muted">Nothing</li>'
    }</ul>`;

const PR_ACTION: Record<'sick' | 'restless' | 'chatty' | 'review', string> = {
    sick: 'Fix CI',
    restless: 'Resolve conflict',
    chatty: 'Work the review',
    review: 'Prepare the review',
};

/** The button beside a line: what the mayor can do about it (ADR 0044). */
function boardAction(item: BoardItem, data: string): string {
    const a = item.action;
    if (!a) return '';
    if (a.kind === 'open') return link(a.url, 'Open PR');
    if (a.kind === 'stage') return button('mayor-act', 'Move to Testing', true, `${data} data-kind="stage"`);
    const label =
        a.kind === 'pr'
            ? PR_ACTION[a.task]
            : a.kind === 'issue'
              ? 'Pick it up'
              : a.kind === 'terminal'
                ? 'Open terminal'
                : item.text.startsWith('Poke')
                  ? 'Poked'
                  : 'Asked';
    return button('mayor-act', label, a.kind === 'pr' || a.kind === 'issue', data);
}

const boardSection = (title: string, list: 'mine' | 'others', items: BoardItem[], empty: string): string => `
    <p class="section-title">${title} <span class="muted">(${items.length})</span></p>
    <ul class="list board">${
        items.length
            ? items
                  .map((item, i) => {
                      const data = ` data-list="${list}" data-i="${i}"`;
                      return `<li><button class="board-line" type="button" data-act="board-go"${data}${item.target ? '' : ' disabled'}><b>${esc(item.where)}</b> ${esc(item.text)}</button>${boardAction(item, data)}</li>`;
                  })
                  .join('')
            : `<li class="muted">${empty}</li>`
    }</ul>`;

/** The mayor puts up a new issue: into the sprint without a resident, for grabs (ADR 0045). */
const newIssueBox = (draft: boolean): string => `<div class="box">
                <p class="section-title">Put up a new issue</p>
                <div class="new-issue">
                    <select id="newIssueType" aria-label="Type">
                        <option value="story">Story</option>
                        <option value="bug">Bug</option>
                        <option value="spike">Spike</option>
                    </select>
                    <input id="newIssueTitle" type="text" maxlength="255" placeholder="Title" aria-label="Title">
                </div>
                <textarea id="newIssueText" class="prompt" rows="4" maxlength="20000" placeholder="What is it about? (optional)" aria-label="Description"></textarea>
                <div class="actions">${draft ? button('draft-issue', 'Write it out with a helper', true) : ''}${button('new-issue', draft ? 'Put it up as it is' : 'Put it up for grabs', !draft)}</div>
                <p class="hint">${draft ? 'A helper looks in the code what it is about, writes it out with acceptance criteria and makes it once you agree. ' : ''}It goes into the sprint without a resident, so it stands in Up for grabs.</p>
            </div>`;

/** The mayor's house (ADR 0044): what is up to you and what waits for others, and what to do about it. */
export function boardPanel(board: Board | null, draft = false): string {
    return `
        <div class="p-head"><span>The mayor</span><span class="type t-tower">Mayor's house</span></div>
        <div class="p-body">
            ${
                board
                    ? `<p>${board.mine.length ? `Good day! ${board.mine.length === 1 ? 'One thing is' : `${board.mine.length} things are`} up to you. Pick one and I will send a helper, or click a line to see it.` : 'Good day! Nothing is up to you right now.'}</p>
            ${boardSection('Up to you', 'mine', board.mine, 'Nothing: all done for now.')}
            ${boardSection('Waiting for others', 'others', board.others, 'Nobody to wait for.')}`
                    : '<p>Loading the village…</p>'
            }
            ${newIssueBox(draft)}
        </div>`;
}

/** The clock tower: what to say in the stand-up, ready to copy. */
/** The clock tower's tabs: the stand-up and your hours (ADR 0076). */
export function towerTabs(tab: 'standup' | 'hours'): string {
    const one = (id: 'standup' | 'hours', label: string): string =>
        `<button class="tower-tab${tab === id ? ' on' : ''}" data-act="tower-tab" data-tab="${id}">${label}</button>`;
    return `<div class="tower-tabs">${one('standup', 'Stand-up')}${one('hours', 'Hours')}</div>`;
}

const hours = (minutes: number): string => String(Math.round((minutes / 60) * 100) / 100);

/**
 * A week of your hours (ADR 0076): per day what is booked in Tempo, and a proposal for the rest that you can
 * change before you book it.
 */
export function timesheetPanel(
    sheet: TimesheetResponse | null,
    error: string | null,
    from: string | null,
    site: string | null,
    said: Record<string, { worked?: number; off?: number }> = {},
): string {
    const week = from ? new Date(`${from}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : '';
    const nav = `<div class="actions">
                ${button('ts-week', '← Previous week', false, ' data-step="-7"')}
                ${button('ts-week', 'This week', false, ' data-step="0"')}
                ${button('ts-week', 'Next week →', false, ' data-step="7"')}
            </div>`;
    if (!sheet) {
        return `${nav}${error ? `<p class="hint">Could not read your hours: ${esc(error)}</p>` : '<p>Reading your hours…</p>'}`;
    }
    const issue = (key: string): string =>
        site && !key.startsWith('#')
            ? `<a href="${esc(`${site}/browse/${encodeURIComponent(key)}`)}" target="_blank" rel="noopener">${esc(key)}</a>`
            : esc(key);
    const days = sheet.days
        .filter(day => day.workday || day.booked.length)
        .map(day => {
            const booked = day.booked.reduce((sum, line) => sum + line.minutes, 0);
            const proposed = day.proposed.reduce((sum, line) => sum + line.minutes, 0);
            const target = sheet.hoursPerDay * 60;
            const state = booked >= target ? 'full' : booked > 0 ? 'part' : 'empty';
            const name = new Date(`${day.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
            const bookedRows = day.booked
                .map(
                    line =>
                        `<li class="muted">${issue(line.key)} · ${hours(line.minutes)}h${line.description ? ` · ${esc(line.description)}` : ''}</li>`,
                )
                .join('');
            const rows = [...day.proposed, { key: '', minutes: 0, description: '', source: 'work' as const }]
                .map((line, i) => {
                    const id = `ts-${day.date}-${i}`;
                    const tag =
                        line.source === 'post'
                            ? '<span class="muted"> fixed</span>'
                            : line.source === 'leave'
                              ? '<span class="muted"> off</span>'
                              : '';
                    return `<li class="ts-row">
                        <input id="${id}-key" class="ts-key" value="${esc(line.key)}" placeholder="CAM-…" aria-label="Issue">
                        <input id="${id}-hours" class="ts-hours" type="number" min="0" max="12" step="0.25" value="${line.minutes ? hours(line.minutes) : ''}" aria-label="Hours">
                        <input id="${id}-desc" class="ts-desc" value="${esc(line.description)}" placeholder="Description" aria-label="Description">${tag}
                    </li>`;
                })
                .join('');
            return `<div class="box ts-day ts-${state}">
                <p class="section-title">${esc(name)}${day.sprintDay ? ' · sprint day' : ''}</p>
                <p class="muted">Booked ${hours(booked)} of ${hours(target)}h${proposed ? `, ${hours(proposed)}h proposed` : ''}${day.unplaced >= 15 ? ` · ${day.unplaced} min of helper work belongs to no issue` : ''}.</p>
                ${bookedRows ? `<ul class="list">${bookedRows}</ul>` : ''}
                <div class="ts-said">
                    <label>Worked <input id="ts-${day.date}-worked" class="ts-hours" type="number" min="0" max="16" step="0.25" value="${said[day.date]?.worked === undefined ? '' : hours(said[day.date]!.worked!)}" placeholder="${hours(target - (said[day.date]?.off ?? 0))}">h</label>
                    ${sheet.leaveKey ? `<label>Off (${esc(sheet.leaveKey)}) <input id="ts-${day.date}-off" class="ts-hours" type="number" min="0" max="16" step="0.25" value="${said[day.date]?.off ? hours(said[day.date]!.off!) : ''}" placeholder="0">h</label>` : ''}
                    ${button('ts-recalc', 'Recalculate', false, ` data-date="${esc(day.date)}" data-rows="${day.proposed.length + 1}"`)}
                </div>
                ${
                    day.proposed.length || booked < target
                        ? `<ul class="list ts-lines">${rows}</ul>
                <div class="actions">${sheet.configured ? button('ts-book', 'Book in Tempo', true, ` data-date="${esc(day.date)}" data-rows="${day.proposed.length + 1}"`) : ''}</div>`
                        : ''
                }
            </div>`;
        })
        .join('');
    return `
            <p class="muted">The week of ${esc(week)}. The proposal fills each day up to ${hours(sheet.hoursPerDay * 60)}h: first the fixed posts, then the issues your helpers worked on, by their time. Change what is not right; nothing goes to Tempo until you book a day.</p>
            ${nav}
            ${sheet.configured ? '' : '<p class="hint">Put TEMPO_TOKEN in .env to see what is booked and to book from here.</p>'}
            ${sheet.errors.length ? `<p class="hint">${esc(sheet.errors.join(' · '))}</p>` : ''}
            ${days || '<p class="muted">No work days in this week yet.</p>'}`;
}

export function standupPanel(
    standup: Standup | null,
    error: string | null,
    time: string | null,
    tab: 'standup' | 'hours' = 'standup',
    hoursHtml = '',
): string {
    const since = standup ? new Date(standup.since).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
    if (tab === 'hours') {
        return `
        <div class="p-head"><span>Your hours</span><span class="type t-tower">Clock tower</span></div>
        <div class="p-body">${towerTabs(tab)}${hoursHtml}</div>`;
    }
    return `
        <div class="p-head"><span>Stand-up${time ? ` at ${esc(time)}` : ''}</span><span class="type t-tower">Clock tower</span></div>
        <div class="p-body">
            ${towerTabs(tab)}
            ${
                standup
                    ? `<p class="muted">Since ${esc(since)}.</p>
            ${standup.news.length ? standupSection('In the paper', standup.news) : ''}
            ${standupSection('Yesterday', standup.yesterday)}
            ${standupSection('Today', standup.today)}
            ${standupSection('Blockers', standup.blockers)}
            ${standup.errors.length ? `<p class="hint">Could not read everything: ${esc(standup.errors.join(' · '))}</p>` : ''}`
                    : error
                      ? `<p class="hint">Could not make the stand-up: ${esc(error)}</p>`
                      : '<p>Ringing the bell…</p>'
            }
            <div class="actions">
                ${standup ? button('copy-standup', 'Copy for the team chat', true) : ''}
                ${button('refresh-standup', 'Refresh')}
            </div>
            ${standup?.news.length ? '<p class="hint">What is in the paper is for you: it stays out of the copy for the team chat.</p>' : ''}
            ${time ? '' : '<p class="hint">Set STANDUP_TIME in .env (such as 09:30) and the bell rings a quarter before it.</p>'}
        </div>`;
}

const mb = (bytes: number): string => `${Math.round(bytes / 1024 / 1024)} MB`;

/** How an environment answered its last check, in words. */
function answer(app: AccApp): string {
    if (!app.url) return 'Not checked: no address for this app in ACC_APPS.';
    if (app.health === 'broken') return `Gives a server error (${app.status}).`;
    if (app.health === 'slow') return 'Did not answer within 20 seconds; often a cold start after a deploy.';
    if (app.health === 'up') return `Answers (${app.status}).`;
    return 'Checking…';
}

/** The barn (ADR 0034): what you merged this sprint, the newest first. */
export function barnPanel(barn: Barn, sprint: string | null): string {
    const day = (iso: string | null): string =>
        iso ? new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
    const rows = barn.merged
        .map(
            pr =>
                `<li>${pip('#4b9a46')}<b>${esc(pr.short)} #${pr.num}</b> ${esc(pr.title)}<br><span class="muted">merged ${esc(day(pr.mergedAt))}${
                    pr.key ? ` · ${esc(pr.key)}` : ''
                }${pr.house ? '' : ' · sleeps in the barn'}</span> ${link(pr.url, 'Open')}</li>`,
        )
        .join('');
    const n = barn.merged.length;
    return `
        <div class="p-head"><span>Barn</span><span class="type t-tower">Merged</span></div>
        <div class="p-body">
            <h2>${n ? `${n} pull request${n === 1 ? '' : 's'} merged${sprint ? ` in ${esc(sprint)}` : ' this sprint'}` : 'Nothing merged yet this sprint'}</h2>
            ${n ? `<dl class="meta"><dt>In the barn</dt><dd>${barn.inside}</dd><dt>At their house</dt><dd>${n - barn.inside}</dd><dt>Merged in total</dt><dd>${n}</dd></dl>` : ''}
            ${n ? `<ul class="list">${rows}</ul>` : '<p class="muted">Pull requests of yours merged this sprint show here; the ones without a house sleep in the barn.</p>'}
        </div>`;
}

/** The deploy label (ADR 0033): the pull request may be merged, with a way to it; or it is merged and on its way. */
function deployBox(it: House, prs: Animal[]): string {
    if (!it.deploy) return '';
    if (!movingOut(it, prs)) return '<div class="box deploy"><p><b>Deploy:</b> merged, the moving van has left.</p></div>';
    const open = prs.filter(pr => pr.mood !== 'merged');
    const links = open.map(pr => link(pr.url, `Open PR #${pr.num}`, true)).join('');
    return `<div class="box deploy"><p><b>Deploy:</b> the pull request may be merged; the moving van waits at the door.</p>${
        links ? `<div class="actions">${links}</div>` : '<p class="muted">No pull request of it is in the village.</p>'
    }</div>`;
}

/** Your issue in Testing: whether its tester was asked, with the button to say so (ADR 0036). */
function testerBox(it: House): string {
    if (it.testerAskedAt === undefined) return '';
    const who = it.stakeholder ? esc(it.stakeholder) : null;
    if (it.testerAskedAt && it.pokeTester)
        return `<div class="box tester ask"><p><b>Testing:</b> ${who ?? 'the tester'} was asked ${esc(ago(Date.parse(it.testerAskedAt)))} and it is still in Testing: time for a poke?</p>
            <div class="actions">${button('tester-asked', 'Poked', true, ' data-asked="1"')}${button('tester-asked', 'Not asked after all', false, ' data-asked="0"')}</div></div>`;
    if (it.testerAskedAt)
        return `<div class="box tester"><p><b>Testing:</b> ${who ?? 'the tester'} is testing, asked ${esc(ago(Date.parse(it.testerAskedAt)))}.</p>
            <div class="actions">${button('tester-asked', 'Not asked after all', false, ' data-asked="0"')}</div></div>`;
    return `<div class="box tester ask"><p><b>Testing:</b> ${who ? `${who} has` : 'nobody has'} not been asked to test yet.${
        who ? '' : ' <span class="muted">No stakeholder in Jira.</span>'
    }</p>
        <div class="actions">${button('tester-asked', who ? `${who} is testing` : 'The tester is testing', true, ' data-asked="1"')}</div></div>`;
}

/** Why there are weeds around the house (ADR 0036). */
function weedsBox(it: House): string {
    if (!it.overgrown) return '';
    const what = ['', 'Grass grows', 'Nettles grow', 'Ivy climbs the walls'][it.overgrown];
    const since = ['', '3', '5', '10'][it.overgrown];
    return `<p class="hint">${what}: nothing changed in Jira for ${since} workdays or more (updated ${esc(ago(Date.parse(it.updated)))}).</p>`;
}

/** An epic's flat (ADR 0032): its stories from the top floor down, who has each and where it stands. */
/** Which issues block it, which it blocks and which it relates to (ADR 0051); empty without links. */
export function linksLine(links: { blockedBy?: string[]; blocks?: string[]; relates?: string[] }, done = false): string {
    const parts = [
        ...(links.blockedBy?.length && !done ? [`<span class="blocked">blocked by ${esc(links.blockedBy.join(', '))}</span>`] : []),
        ...(links.blocks?.length ? [`blocks ${esc(links.blocks.join(', '))}`] : []),
        ...(links.relates?.length ? [`relates to ${esc(links.relates.join(', '))}`] : []),
    ];
    return parts.length ? `<br><span class="links">${parts.join(' · ')}</span>` : '';
}

/** The foreman's helpers and tasks for a flat (ADR 0050, 0065). */
export interface ForemanContext {
    /** The label of the order task, when there is one. */
    order: string | null;
    /** The label of the overview task, when there is one. */
    overview: string | null;
    helpers: Helper[];
    terminals: TerminalInfo[];
    liveTerminals: TerminalInfo[];
    /** The last ended helper for the epic, when none is at work. */
    last: Session | null;
}

const NO_FOREMAN: ForemanContext = { order: null, overview: null, helpers: [], terminals: [], liveTerminals: [], last: null };

/** The foreman's box: his session when there is one, and what you can ask him. */
function foremanBox(f: Flat, fm: ForemanContext): string {
    if (f.label) return labelForemanBox(f, fm);
    const open = f.done < f.total;
    if (!fm.overview && !(fm.order && open) && !fm.helpers.length) return '';
    const busy = fm.helpers.length > 0 || fm.terminals.length > 0;
    const last = busy ? null : fm.last;
    const buttons = [
        fm.terminals.length && !fm.helpers.length
            ? button('open-term', 'Open terminal', true, ` data-id="${esc(fm.terminals[0].id)}"`)
            : '',
        last ? button('resume-helper', 'Continue the last session', true, ` data-id="${esc(last.id)}"`) : '',
        fm.overview ? button('overview', esc(fm.overview), !busy && !last) : '',
        fm.order && open ? button('foreman', esc(fm.order), false, ` data-key="${esc(f.key)}"`) : '',
    ].join('');
    return `<div class="box">
                <p class="section-title">The foreman</p>
                <p>A session of its own about this epic: where each story stands, what it waits for and what can be tested together. Or ask him in which order to build the rest.${busy ? ' A question goes to the helper that is already here.' : ''}</p>
                ${fm.helpers.map(helper => sessionBox(helper, fm.liveTerminals)).join('')}
                ${last ? lastHelperBox(last) : ''}
                <div class="actions">${buttons}</div>
            </div>`;
}

/** The foreman of a label group (ADR 0073): groups per repository, an order and links. */
function labelForemanBox(f: Flat, fm: ForemanContext): string {
    const busy = fm.helpers.length > 0 || fm.terminals.length > 0;
    const last = busy ? null : fm.last;
    const buttons = [
        fm.terminals.length && !fm.helpers.length
            ? button('open-term', 'Open terminal', true, ` data-id="${esc(fm.terminals[0].id)}"`)
            : '',
        last ? button('resume-helper', 'Continue the last session', true, ` data-id="${esc(last.id)}"`) : '',
        fm.order ? button('foreman', esc(fm.order), !busy && !last) : '',
    ].join('');
    return `<div class="box">
                <p class="section-title">The foreman</p>
                <p>Asks Jira and the code what belongs together: groups per repository, an order and links. Adds the links in Jira only after your yes, and then sets the order of this flat.${busy ? ' A question goes to the helper that is already here.' : ''}</p>
                ${fm.helpers.map(helper => sessionBox(helper, fm.liveTerminals)).join('')}
                ${last ? lastHelperBox(last) : ''}
                <div class="actions">${buttons}</div>
            </div>`;
}

/** A label group's flat (ADR 0073): every issue with the label, in the order the foreman set. */
function labelFlatPanel(
    f: Flat,
    people: People,
    site: string | null,
    housed: Set<string>,
    foreman: ForemanContext,
    ordered: boolean,
): string {
    const stageName = (stage: Stage): string => STAGES.find(([key]) => key === stage)?.[1] ?? stage;
    const url = site && f.label ? `${site}/issues/?jql=${encodeURIComponent(`labels = "${f.label}" ORDER BY key ASC`)}` : null;
    const rows = (f.list ?? f.floors)
        .map(floor => {
            const person = floor.owner ? people[floor.owner] : undefined;
            const who = person ? avatar(person) : '<span class="muted">nobody yet</span>';
            const show = housed.has(floor.key) ? ` ${button('show-house', 'Show the house', false, ` data-key="${esc(floor.key)}"`)}` : '';
            const issueUrl = site ? `${site}/browse/${encodeURIComponent(floor.key)}` : null;
            const key = issueUrl
                ? `<a href="${esc(issueUrl)}" target="_blank" rel="noopener"><b>${esc(floor.key)}</b></a>`
                : `<b>${esc(floor.key)}</b>`;
            return `<li>${pip(STAGE_COLOR[floor.status])}${key} ${esc(floor.title)}<br><span class="muted">${esc(stageName(floor.status))}</span> · ${who}${show}${linksLine(floor, floor.status === 'done')}</li>`;
        })
        .join('');
    return `
        <div class="p-head"><span>${esc(f.label ?? f.name)}</span><span class="type t-tower">Label</span></div>
        <div class="p-body">
            <h2>Label ${esc(f.label ?? f.name)}</h2>
            <dl class="meta"><dt>Done</dt><dd>${f.done} of ${f.total} issues</dd></dl>
            <p class="section-title">${ordered ? 'In the order to take them' : 'No order yet, by key'}</p>
            <ol class="list">${rows}</ol>
            ${foremanBox(f, foreman)}
            <div class="actions">${link(url, 'Open in Jira')}</div>
        </div>`;
}

export function flatPanel(
    f: Flat,
    people: People,
    site: string | null,
    housed: Set<string>,
    foreman: ForemanContext = NO_FOREMAN,
    ordered = false,
): string {
    if (f.label) return labelFlatPanel(f, people, site, housed, foreman, ordered);
    const stageName = (stage: Stage): string => STAGES.find(([key]) => key === stage)?.[1] ?? stage;
    const url = site ? `${site}/browse/${encodeURIComponent(f.key)}` : null;
    const floors = [...f.floors]
        .reverse()
        .map(floor => {
            const person = floor.owner ? people[floor.owner] : undefined;
            const who = person ? avatar(person) : '<span class="muted">nobody yet</span>';
            const show = housed.has(floor.key) ? ` ${button('show-house', 'Show the house', false, ` data-key="${esc(floor.key)}"`)}` : '';
            return `<li>${pip(STAGE_COLOR[floor.status])}<b>${esc(floor.key)}</b> ${esc(floor.title)}<br><span class="muted">${esc(stageName(floor.status))}</span> · ${who}${show}${linksLine(floor, floor.status === 'done')}</li>`;
        })
        .join('');
    const more = f.hidden
        ? `<p class="muted">${f.hidden} more ${f.hidden === 1 ? 'story does' : 'stories do'} not fit on the floors.</p>`
        : '';
    return `
        <div class="p-head"><span>${esc(f.key)}</span><span class="type t-tower">Epic</span></div>
        <div class="p-body">
            <h2>${esc(f.name)}</h2>
            <dl class="meta"><dt>Done</dt><dd>${f.done} of ${f.total} stories</dd></dl>
            <p class="section-title">Floors, from the top</p>
            <ul class="list">${floors}</ul>
            ${more}
            ${foremanBox(f, foreman)}
            <div class="actions">${link(url, 'Open in Jira')}</div>
        </div>`;
}

/** A bundle's site hut (ADR 0067): its issues, and its site manager's session (ADR 0066). */
export function sitePanel(
    site: Site,
    issues: Issue[],
    housed: Set<string>,
    ctx: { task: string | null; running: Session[]; history: Session[] },
): string {
    const rows = bundleRows({ name: site.name, keys: site.keys }, issues);
    const { working, last } = bundleForeman(site.name, ctx.running, ctx.history);
    const list = rows
        .map(row => {
            const show = housed.has(row.key) ? ` ${button('show-house', 'Show the house', false, ` data-key="${esc(row.key)}"`)}` : '';
            return row.issue
                ? `<li>${pip(STAGE_COLOR[row.issue.status])}<b>${esc(row.key)}</b> ${esc(row.issue.title)}<br><span class="muted">${esc(row.issue.statusName)}${row.issue.ownerName ? ` · ${esc(row.issue.ownerName)}` : ''}</span>${show}${linksLine(row.issue)}</li>`
                : `<li><b>${esc(row.key)}</b> <span class="muted">not in the sprint</span></li>`;
        })
        .join('');
    if (site.finishedAt) {
        const when = new Date(site.finishedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
        return `
        <div class="p-head"><span>Bundle</span><span class="type t-tower">Memorial stone</span></div>
        <div class="p-body">
            <h2>${esc(site.name)}</h2>
            <p class="muted">Finished on ${esc(when)}, with ${site.keys.length} issue${site.keys.length === 1 ? '' : 's'}.</p>
            <ul class="list">${site.keys.map(key => `<li><b>${esc(key)}</b></li>`).join('')}</ul>
            ${last ? `<div class="box"><p class="section-title">The site manager</p><div class="actions">${button('site-resume', 'Continue the last session', false, ` data-id="${esc(last.id)}"`)}</div></div>` : ''}
        </div>`;
    }
    const buttons = [
        working?.terminalId ? button('open-term', 'Open terminal', true, ` data-id="${esc(working.terminalId)}"`) : '',
        last ? button('site-resume', 'Continue the last session', true, ` data-id="${esc(last.id)}"`) : '',
        !working && ctx.task ? button('site-foreman', esc(ctx.task), !last) : '',
    ].join('');
    const state = working
        ? `<p>The site manager ${working.state === 'waiting' ? '<b>waits for you</b>' : 'is at work'}${working.terminalId ? '' : ', in the Claude app'}.</p>`
        : '<p>A session of his own about this bundle: where each issue stands, what it waits for and whether they can be tested together.</p>';
    return `
        <div class="p-head"><span>Bundle</span><span class="type t-tower">Site hut</span></div>
        <div class="p-body">
            <h2>${esc(site.name)}</h2>
            <p class="muted">${esc(bundleSummary(rows))}</p>
            <ul class="list">${list}</ul>
            <div class="box">
                <p class="section-title">The site manager</p>
                ${state}
                ${buttons ? `<div class="actions">${buttons}</div>` : ''}
            </div>
            <div class="actions">${button('bundle-finish', 'Finish the bundle', false)}</div>
            <p class="muted">Finishing takes the hut away and leaves a memorial stone; the issues stay as they are in Jira.</p>
        </div>`;
}

/** A booth on the acc island: where the issue runs on acceptance, and how acceptance is doing. */
export function boothPanel(b: Booth, acc: AccIsland, apps: string[]): string {
    const stage = STAGES.find(([key]) => key === b.stage)?.[1] ?? b.stage;
    const weather = [
        acc.consumers === null
            ? 'Consumers: unknown'
            : acc.consumers === 0
              ? 'Consumers: none run (they are off unless you start them)'
              : `Consumers: ${acc.consumers} running`,
        acc.redis
            ? `Redis: ${mb(acc.redis.used)} of ${mb(acc.redis.max)}${acc.storm ? ', nearly full: writes start to fail (storm)' : ''}`
            : 'Redis: unknown',
    ];
    return `
        <div class="p-head"><span>${esc(b.key)}</span><span class="type t-acc">On acceptance</span></div>
        <div class="p-body">
            <h2>${esc(b.title)}</h2>
            <dl class="meta"><dt>Jira status</dt><dd>${esc(stage)}</dd></dl>
            <ul class="list">${b.apps
                .map(
                    app =>
                        `<li>${pip(appColor(apps, app.app))}<b>${esc(app.app)}</b> · deployed ${ago(app.deployedAt)}${
                            app.url ? ` · <a href="${esc(app.url)}" target="_blank" rel="noopener">${esc(app.url)}</a>` : ''
                        }<br><span class="${app.health === 'broken' ? 'err' : 'muted'}">${esc(answer(app))}</span></li>`,
                )
                .join('')}</ul>
            <div class="actions">${button('show-house', 'Show the house', false, ` data-key="${esc(b.key)}"`)}</div>
            <div class="box">
                <p class="section-title">Weather on acc</p>
                ${weather.map(line => `<p class="muted">${esc(line)}</p>`).join('')}
            </div>
        </div>`;
}

/** A decoration around the square: the done issue it stands for. */
export function decorationPanel(d: Ornament, total: number, place: number, season: string, stored: number): string {
    const done = new Date(d.doneAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    return `
        <div class="p-head"><span>${esc(d.key)}</span><span class="type t-tower">Decoration</span></div>
        <div class="p-body">
            <p class="prtitle big">${esc(d.title)}</p>
            <p class="muted">${DECORATION_NAMES[d.look]} for ${esc(d.key)}, done on ${esc(done)}: number ${place} of ${total} this ${season}.</p>
            ${stored ? `<p class="muted">${stored} from earlier seasons went into storage when the season changed.</p>` : ''}
            <div class="actions">${link(d.url, 'Open in Jira', true)}</div>
        </div>`;
}

/** A showcase in the museum hall: a glass case on a pedestal, the crystal inside and a plaque. */
function showcase(crystal: Crystal, growing: boolean): string {
    const img = crystalImage(crystal);
    const tip = `${crystal.name}: ${MINERALS[crystal.season].name}, ${crystal.count} issue${crystal.count === 1 ? '' : 's'} done${growing ? ' so far' : ''}`;
    return `<button class="case${growing ? ' growing' : ''}" type="button" data-act="open-crystal" data-start="${crystal.start}" title="${esc(tip)}">
            <span class="glass">${crystal.count && img ? `<img src="${img}" alt="" style="--gs:${crystalSize(crystal.count)}">` : ''}</span>
            <span class="pedestal"></span>
            <span class="plaque">${esc(crystal.name)}<small>${growing ? 'growing' : `${crystal.count} done`}</small></span>
        </button>`;
}

/** The crystal museum from the inside: a hall of showcases, the oldest crystal first and this season's growing one last. */
export function museumPanel(museum: Museum): string {
    const cases = [...museum.crystals.map(crystal => showcase(crystal, false)), showcase(museum.growing, true)].join('');
    return `
        <div class="p-head"><span>Crystal museum</span><span class="type t-tower">Museum</span></div>
        <div class="p-body">
            <p class="muted">Every season gone by is a crystal: rose quartz for spring, citrine for summer, imperial topaz for autumn and aquamarine for winter. It grows a size at ${CRYSTAL_STEPS.slice(1).join(', ')} issues done. Click one to see what made it grow.</p>
            <div class="hall">${cases}</div>
        </div>`;
}

/** One crystal up close: its mineral, its size and the issues that made it grow. */
export function crystalPanel(crystal: Crystal, growing: boolean): string {
    const mineral = MINERALS[crystal.season];
    const next = toNextSize(crystal.count);
    const issues = crystal.issues
        .slice()
        .reverse()
        .map(
            d => `<li><a href="${esc(d.url)}" target="_blank" rel="noopener"><b>${esc(d.key)}</b></a> ${esc(d.title)}
                <span class="muted">${esc(new Date(d.doneAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}</span></li>`,
        )
        .join('');
    const img = crystalImage(crystal);
    return `
        <div class="p-head"><span>${esc(crystal.name)}</span><span class="type t-tower">${esc(mineral.name)}</span></div>
        <div class="p-body">
            <div class="crystal-close">
                <span class="glass big">${crystal.count && img ? `<img src="${img}" alt="">` : ''}</span>
                <div>
                    <h2>${esc(mineral.name)}</h2>
                    <p><b>${crystal.count}</b> issue${crystal.count === 1 ? '' : 's'} done${growing ? ' so far this season' : ''}: size ${crystalSize(crystal.count)} of ${CRYSTAL_STEPS.length}.</p>
                    ${next !== null ? `<p class="muted">${growing ? `${next} more and it grows a size.` : `It stopped ${next} short of the next size.`}</p>` : '<p class="muted">The biggest a crystal grows.</p>'}
                </div>
            </div>
            ${issues ? `<ul class="crystal-issues">${issues}</ul>` : '<p class="hint">No issues done yet this season.</p>'}
            <div class="actions">${button('museum-back', 'Back to the hall')}</div>
        </div>`;
}

const KIND_COLORS: Record<BookInfo['kind'], string> = {
    user: '#7a5fb0',
    feedback: '#c0573e',
    project: '#3d86c6',
    reference: '#4b9a46',
    other: '#8e9886',
};
const spine = (kind: BookInfo['kind']): string => `<span class="spine" style="--bc:${KIND_COLORS[kind]}"></span>`;

const shade = (text: string): number => [...text].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);

/**
 * A book standing on its shelf: the title on its spine, in the colour of its kind. Every book has
 * its own height and thickness, so a shelf looks like a shelf.
 */
function bookSpine(book: BookInfo): string {
    const h = shade(book.id);
    const height = 96 + (h % 5) * 8;
    const width = 22 + ((h >> 3) % 3) * 4;
    const tip = book.description ? `${book.title}: ${book.description}` : book.title;
    return `<button class="spine-book" type="button" data-act="open-book" data-id="${esc(book.id)}" title="${esc(tip)}" style="--bc:${KIND_COLORS[book.kind]};height:${height}px;width:${width}px"><span>${esc(book.title)}</span></button>`;
}

/** The library: a shelf per project, a book per memory note. */
const ENV_WORDS: Record<DockerEnvironmentStatus['state'], string> = {
    up: 'running',
    partly: 'partly running',
    down: 'asleep',
    waiting: 'waiting for its turn',
    restarting: 'restarting…',
    failed: 'the restart failed',
};

/** The generator house: the docker environments of your projects, and the button that wakes them all up. */
export function generatorPanel(status: GeneratorStatus): string {
    const { busy } = status;
    const off = busy ? ' disabled' : '';
    const engine =
        status.engine === 'starting'
            ? '<p class="hint">Starting Docker…</p>'
            : status.engine === 'down'
              ? '<p class="hint">Docker is not running. Waking up the village starts it first.</p>'
              : '';
    const rows = status.environments
        .map(
            env => `<li class="env">
                ${pip(ENV_COLORS[env.state])}
                <div>
                    <b>${esc(env.name)}</b>
                    <span class="muted">${esc(ENV_WORDS[env.state])}${env.total && env.state !== 'waiting' && env.state !== 'restarting' ? `, ${env.running} of ${env.total} containers` : ''}</span>
                    ${env.error ? `<p class="err">${esc(env.error)}</p>` : ''}
                </div>
                ${button('restart-env', 'Restart', false, ` data-name="${esc(env.name)}"${off}`)}
            </li>`,
        )
        .join('');
    const first = status.environments[0]?.name;
    return `
        <div class="p-head"><span>Generator</span><span class="type t-tower">Docker</span></div>
        <div class="p-body">
            ${engine}
            <ul class="envs">${rows}</ul>
            <div class="actions">${button('wake-village', busy ? 'Waking up…' : 'Wake up the village', true, off)}</div>
            <p class="hint">Restarts every environment, one at a time${first ? `, ${esc(first)} first` : ''}. The order and the folders come from DOCKER_ENVS in .env.</p>
        </div>`;
}

/** A size on disk, for people: 7.1 GB, 420 MB. */
export const gigabytes = (bytes: number): string =>
    bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1e6))} MB`;

const SWEEP_GROUPS: { group: SweepGroup; name: string; hint: string }[] = [
    { group: 'worktrees', name: 'Worktrees', hint: 'Their work is done; branches stay.' },
    { group: 'containers', name: 'Stopped containers', hint: 'Not the ones of DOCKER_ENVS; volumes stay.' },
    { group: 'images', name: 'Unused images', hint: 'No container uses them; shared layers make the sizes an upper bound.' },
    { group: 'cache', name: 'Build cache', hint: 'Docker builds again from scratch next time.' },
];

/**
 * The sweeper's list (ADR 0060, 0061): worktrees whose work is done and what docker leaves behind, in groups,
 * none ticked until you tick them.
 */
export function sweeperPanel(status: SweeperStatus, ticked: ReadonlySet<string>): string {
    const rows = sweepRows(status);
    const groups = SWEEP_GROUPS.map(({ group, name, hint }) => {
        const mine = rows.filter(row => row.group === group);
        if (!mine.length) return '';
        const all = mine.every(row => ticked.has(row.key));
        const items = mine
            .map(
                row => `<li class="env">
                <input type="checkbox" data-sweep="${esc(row.key)}" aria-label="Sweep away ${esc(row.title)}"${ticked.has(row.key) ? ' checked' : ''}>
                <div>
                    <b>${esc(row.title)}</b>
                    <span class="muted">${esc(row.detail)}</span>
                </div>
                <span class="muted">${row.bytes === null ? '…' : gigabytes(row.bytes)}</span>
            </li>`,
            )
            .join('');
        const tick = mine.length > 1 ? button('sweep-tick-all', all ? 'Tick none' : 'Tick all', false, ` data-group="${group}"`) : '';
        return `<h4 class="sweep-group">${name} <span class="muted">${gigabytes(sweepBytes(mine))}</span> ${tick}</h4>
            <p class="hint">${hint}</p>
            <ul class="envs">${items}</ul>`;
    }).join('');
    const chosen = rows.filter(row => ticked.has(row.key));
    const bytes = sweepBytes(chosen);
    const busy = status.sweeping;
    const off = chosen.length && !busy ? '' : ' disabled';
    return `
        <div class="p-head"><span>Sweeper</span><span class="type t-tower">Clean up</span></div>
        <div class="p-body">
            <p class="hint">What helpers and docker left behind. A worktree with changes or a helper in it is not on the list.${status.kept ? ` ${status.kept} other worktree${status.kept === 1 ? '' : 's'} stay.` : ''}${status.docker ? '' : ' Docker does not run, so it is not looked at.'}</p>
            ${status.error ? `<p class="err">${esc(status.error)}</p>` : ''}
            ${groups}
            ${busy ? `<p class="hint">Sweeping: ${busy.done} of ${busy.total} done.</p>` : ''}
            <div class="actions">${button('sweep-away', chosen.length ? `Sweep away ${chosen.length}${bytes ? `, ${gigabytes(bytes)}` : ''}` : 'Sweep away', true, off)}</div>
            <p class="hint">Gone straight away, not to the Trash. Right before, the sweeper looks at each worktree once more, and docker refuses a container that runs or an image in use.${status.scanning ? ' Looking…' : ''}</p>
        </div>`;
}

/** Sessions about a topic, started from the library (ADR 0071). */
export interface LibraryTopics {
    label: string;
    /** At work, waiting or idle. */
    running: Session[];
    /** Ended, most recent first. */
    ended: Session[];
}

/**
 * Whether a session comes from the library, also one recorded before the village read its mark well
 * (ADR 0072); a link by hand takes it away.
 */
export const fromLibrary = (s: Session): boolean => !!s.library || (s.keySource !== 'manual' && s.firstPrompt.includes('[library]'));

/** The issues a library session names; for an older record, from its shortened first message. */
export const mentionsOf = (s: Session): string[] => s.mentions ?? [...new Set(s.firstPrompt.match(/\b[A-Z][A-Z0-9]+-\d+\b/g) ?? [])];

/** What a library session was asked, without its mark and the prompt around the question. */
export const topicOf = (session: Session): string =>
    session.firstPrompt
        .replace('[library]', '')
        .replace(/^\s*[^:\n]{0,30}:\s*/, '')
        .trim();

/** A library session as a line: the question, the issues it names, when, and a button to go on with it. */
function topicLine(s: Session): string {
    const when = s.state === 'ended' ? ago(s.endedAt ?? s.updatedAt) : s.state;
    const keys = mentionsOf(s)
        .map(key => `<span class="topic-key">${esc(key)}</span>`)
        .join(' ');
    const act =
        s.state === 'ended'
            ? button('topic-resume', 'Continue', false, ` data-id="${esc(s.id)}"`)
            : s.terminalId
              ? button('open-term', 'Open terminal', false, ` data-id="${esc(s.terminalId)}"`)
              : button('open-session', 'Open', false, ` data-id="${esc(s.id)}"`);
    return `<div class="topic-line"><p>${esc(topicOf(s) || 'A topic')}</p><p class="muted">${keys ? `${keys} · ` : ''}${when} ${act}</p></div>`;
}

/** The questions about an issue asked at the library, to go on with them from its house (ADR 0072). */
function libraryAsksBox(asks: Session[] | undefined): string {
    if (!asks?.length) return '';
    return `<div class="box"><p class="section-title">Asked about at the library</p>${asks.map(topicLine).join('')}</div>`;
}

function topicBox(topics: LibraryTopics): string {
    const img = D.librarianImage();
    return `<div class="box librarian">
        <p class="section-title">The librarian</p>
        <div class="desk">
            ${img ? `<img class="desk-img" src="${img}" width="80" height="88" alt="The librarian behind her desk">` : ''}
            <div class="desk-ask">
                <p class="speech">What would you like to know? I'll look it up on the shelves, read the issues and pull requests you name, and answer. Ask on as long as you like.</p>
                <textarea id="topicQuestion" rows="3" aria-label="Your question for the librarian" placeholder="CAM-9856 should be solved after CAM-9017: how often and with which options should that command run?"></textarea>
                <div class="actions">${button('topic-start', esc(topics.label), true)}</div>
            </div>
        </div>
        ${topics.running.map(topicLine).join('')}
        ${
            topics.ended.length
                ? `<details class="earlier"><summary>Earlier questions <span class="muted">${topics.ended.length}</span></summary>${topics.ended.map(topicLine).join('')}</details>`
                : ''
        }
    </div>`;
}

export function libraryPanel(
    shelves: LibraryResponse['shelves'] | null,
    error: string | null,
    helpers: { id: string; label: string }[] = [],
    askLabel: string | null = null,
    topics: LibraryTopics | null = null,
): string {
    const body = shelves
        ? shelves
              .map(
                  (shelf, i) => `<details class="shelf"${i === 0 ? ' open' : ''}>
            <summary><b>${esc(shelf.name)}</b> <span class="muted">${shelf.books.length} book${shelf.books.length === 1 ? '' : 's'}</span></summary>
            <div class="bookcase">${shelf.books
                .slice()
                .sort((a, b) => a.title.localeCompare(b.title))
                .map(bookSpine)
                .join('')}</div>
        </details>`,
              )
              .join('')
        : error
          ? `<p class="hint">Could not open the library: ${esc(error)}</p>`
          : '<p>Dusting off the shelves…</p>';
    return `
        <div class="p-head"><span>Library</span><span class="type t-book">Memory</span></div>
        <div class="p-body">
            <p class="muted">What Claude Code remembers, per project. The colour of a spine is its kind: ${(['feedback', 'project', 'reference', 'user'] as const).map(k => `${spine(k)}${k}`).join(' ')}.</p>
            ${topics ? topicBox(topics) : ''}
            ${
                askLabel
                    ? `<div class="box">
                <p class="section-title">Look it up</p>
                <p>Not sure what is in here? A helper reads the shelves itself and takes along what matters for the work it is on.</p>
                ${
                    helpers.length
                        ? `<label class="field">Helper <select id="libraryHelper">${helpers.map(h => `<option value="${esc(h.id)}">${esc(h.label)}</option>`).join('')}</select></label>
                <div class="actions">${button('ask-library', esc(askLabel), true)}</div>`
                        : '<p class="hint">No helper is at work at a house or project right now.</p>'
                }
            </div>`
                    : ''
            }
            ${body}
        </div>`;
}

/** A book from the library, to read or to hand to a helper at work. */
export function bookPanel(book: BookResponse, helpers: { id: string; label: string }[]): string {
    const updated = book.updated
        ? new Date(book.updated).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
        : null;
    return `
        <div class="p-head"><span>${esc(book.shelf)}</span><span class="type t-book">${esc(book.kind)}</span></div>
        <div class="p-body">
            <h2>${spine(book.kind)}${esc(book.title)}</h2>
            ${book.description ? `<p class="muted">${esc(book.description)}</p>` : ''}
            <div class="say book-text">${esc(book.text)}</div>
            <p class="muted mono">${esc(book.path)}${updated ? ` · ${esc(updated)}` : ''}</p>
            <div class="box">
                <p class="section-title">Give it to a helper</p>
                ${
                    helpers.length
                        ? `<label class="field">Helper <select id="bookHelper">${helpers.map(h => `<option value="${esc(h.id)}">${esc(h.label)}</option>`).join('')}</select></label>
                <div class="actions">${button('give-book', 'Give it', true)}</div>`
                        : '<p class="hint">No helper is at work at a house or project right now.</p>'
                }
            </div>
            <div class="actions">
                ${button('copy-book-path', 'Copy the path')}
                ${button('library-back', 'Back to the shelves')}
            </div>
        </div>`;
}
