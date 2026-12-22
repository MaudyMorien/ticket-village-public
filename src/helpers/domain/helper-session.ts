import { findIssueKey, findIssueKeys, type IssueKey } from '../../shared-kernel/issue-key.js';
import type { ProjectId } from '../../shared-kernel/project-id.js';
import { findPullRequest, type PullRequestRef } from '../../shared-kernel/pull-request-ref.js';

export type HelperState = 'idle' | 'working' | 'waiting' | 'ended';

/** Where a helper's issue key came from. `manual`: you chose the key or project in the village; it wins over everything. */
export type KeySource = 'prompt' | 'branch' | 'manual' | null;

/** A Claude Code session working on a work item or a private project. Shown as a helper walking to the house. */
export interface HelperSession {
    id: string;
    state: HelperState;
    key: IssueKey | null;
    keySource: KeySource;
    /** The private project it works on; when set, the helper lives there, whatever the key says. */
    project: ProjectId | null;
    /** The pull request it works on, from a link in its first message: the helper then stands by that animal. */
    pr?: PullRequestRef | null;
    /** The bundle it is the foreman of, from `[bundle: name]` in its first message (ADR 0066). */
    bundle?: string | null;
    /** The label group it is the foreman of, from `[label: name]` in its first message (ADR 0073). */
    labelGroup?: string | null;
    /** A session about a topic, started from the library: `[library]` in its first message (ADR 0071). */
    library?: boolean;
    /** A question looked into from the laboratory, without an issue: `[lab]` in its first message (ADR 0077). */
    lab?: boolean;
    /** The issues a library session's first message names, to find it again from their houses (ADR 0072). */
    mentions?: IssueKey[];
    /** Set when the village started this session in one of its terminals. */
    terminalId: string | null;
    /** Claude Code's process; when it is gone, so is the session, even without an end event. */
    pid?: number | null;
    cwd: string;
    branch: string;
    firstPrompt: string;
    lastPrompt: string;
    lastMessage: string;
    waitingReason: string;
    /** Tokens in its context at its last answer: what it carries along (ADR 0030). */
    context?: number | null;
    updatedAt: number;
    endedAt?: number;
}

/** The Claude Code events the hook reports. */
export type HookEvent = 'SessionStart' | 'UserPromptSubmit' | 'PostToolUse' | 'Notification' | 'Stop' | 'SessionEnd';

/** What happened, with what the hook could gather for it. */
export interface Happening {
    event: HookEvent | string;
    cwd: string;
    branch: string;
    prompt: string;
    /** The notification text, for Notification. */
    message: string;
    /** Claude's last message, for Stop and Notification. */
    lastMessage: string;
    /** Tokens in its context, for Stop and Notification; null when not read. */
    context?: number | null;
    terminalId: string | null;
    pid?: number | null;
    /** The private project whose folder the session runs in. */
    project: ProjectId | null;
    now: number;
}

const STATE: Partial<Record<string, HelperState>> = {
    SessionStart: 'idle',
    UserPromptSubmit: 'working',
    PostToolUse: 'working',
};
const TEXT = 160;

const BUNDLE = /\[bundle: ([^\]\n]{1,40})\]/;

/** The mark that makes a helper the foreman of a bundle (ADR 0066), put before its first message. */
export const bundleMark = (name: string): string => `[bundle: ${name}]`;

/** The bundle named in a message with `bundleMark`, or null. */
export function findBundle(text: string | null | undefined): string | null {
    return (text ?? '').match(BUNDLE)?.[1]?.trim() || null;
}

const LABEL_GROUP = /\[label: ([^\]\n]{1,40})\]/;

/** The mark that makes a helper the foreman of a label group (ADR 0073), put before its first message. */
export const labelMark = (label: string): string => `[label: ${label}]`;

/** The label group named in a message with `labelMark`, or null. */
export function findLabelGroup(text: string | null | undefined): string | null {
    return (text ?? '').match(LABEL_GROUP)?.[1]?.trim() || null;
}

/** The mark of a session about a topic, started from the library (ADR 0071), put before its first message. */
export const LIBRARY_MARK = '[library]';

/** The mark of a question looked into from the laboratory (ADR 0077), put before its first message. */
export const LAB_MARK = '[lab]';

/** Whether a message carries `LAB_MARK`. */
export const findLab = (text: string | null | undefined): boolean => (text ?? '').includes(LAB_MARK);

/** Whether a message carries `LIBRARY_MARK`. */
export const findLibrary = (text: string | null | undefined): boolean => (text ?? '').includes(LIBRARY_MARK);

/** Whether two bundle names are the same bundle: names match whatever their case. */
export const sameBundle = (a: string | null | undefined, b: string | null | undefined): boolean =>
    !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** Claude Code's reminder after a minute of quiet: it says nothing new, the helper waits only if it already did. */
const IDLE_REMINDER = /waiting for your input/i;

/** Whether Claude ends its turn with a question: only then does it wait for you. */
export function asksSomething(message: string): boolean {
    const paragraphs = message
        .split(/\n\s*\n/)
        .map(p => p.trim())
        .filter(Boolean);
    return /\?/.test(paragraphs.at(-1) ?? '');
}

/**
 * The state after an event. A finished turn waits for you only when it ends with a question; a notification
 * does when it asks for something (a permission), not when it is the reminder that nothing happened.
 */
function stateAfter(event: string, previous: HelperState | undefined, happening: Happening): HelperState {
    if (event === 'Stop') return asksSomething(happening.lastMessage) ? 'waiting' : 'idle';
    if (event === 'Notification') return IDLE_REMINDER.test(happening.message) ? (previous ?? 'idle') : 'waiting';
    return STATE[event] ?? previous ?? 'idle';
}

/**
 * Which issue a session belongs to. A link you made in the village always wins. Otherwise the key from
 * your first message wins ("Pak CAM-1234 op"): in a shared checkout the branch can belong to another
 * issue. A session about a pull request belongs to that pull request, not to the branch it happens to
 * sit on. Without either, the branch name decides and may still change.
 */
export function linkIssue(
    previous: Pick<HelperSession, 'key' | 'keySource' | 'firstPrompt'> | null,
    prompt: string,
    branch: string,
    pr: PullRequestRef | null = null,
    bundle: string | null = null,
    library = false,
): Pick<HelperSession, 'key' | 'keySource'> {
    const key = previous?.key ?? null;
    const keySource = previous?.keySource ?? null;
    if (keySource === 'manual') {
        return { key, keySource };
    }
    // The foreman of a bundle names its issues, but belongs to none of them; a session from the library stays there.
    if (bundle || library) {
        return { key: null, keySource: null };
    }
    const promptKey = findIssueKey(prompt);
    if (promptKey && !previous?.firstPrompt) {
        return { key: promptKey, keySource: 'prompt' };
    }
    if (keySource === 'prompt') {
        return { key, keySource };
    }
    if (pr) {
        return { key: null, keySource: null };
    }
    const branchKey = findIssueKey(branch);
    if (branchKey) {
        return { key: branchKey, keySource: 'branch' };
    }
    if (!key && promptKey) {
        return { key: promptKey, keySource: 'prompt' };
    }
    return { key, keySource };
}

/** The session after one hook event: the helper state machine. */
export function nextSession(id: string, previous: Partial<HelperSession>, happening: Happening): HelperSession {
    const { event } = happening;
    // From the first message; a session recorded before pull requests were read gets it from there too.
    const first = previous.firstPrompt || happening.prompt;
    // From the first message every time: the session's start, before any message, already says no.
    const atLibrary = previous.keySource !== 'manual' && findLibrary(first);
    const atLab = previous.keySource !== 'manual' && findLab(first);
    // A session from the library or the laboratory stands there, whatever pull request it mentions.
    const pr = atLibrary || atLab ? null : (previous.pr ?? findPullRequest(first));
    const marked = findBundle(first);
    const labelled = previous.keySource !== 'manual' ? findLabelGroup(first) : null;
    const link = linkIssue(
        { key: previous.key ?? null, keySource: previous.keySource ?? null, firstPrompt: previous.firstPrompt ?? '' },
        happening.prompt,
        happening.branch,
        pr,
        marked,
        atLibrary || atLab || !!labelled,
    );
    // A link you made by hand takes the helper away from its bundle.
    const bundle = link.keySource === 'manual' ? null : marked;
    // A project you chose stays; otherwise the folder the session runs in decides.
    const project = link.keySource === 'manual' ? (previous.project ?? null) : happening.project;
    const asksForYou = event === 'Stop' || event === 'Notification';
    const state = stateAfter(event, previous.state, happening);
    return {
        id,
        state,
        ...link,
        project,
        pr,
        bundle,
        library: link.keySource === 'manual' ? false : atLibrary,
        lab: link.keySource === 'manual' ? false : atLab,
        labelGroup: link.keySource === 'manual' ? null : labelled,
        // From the whole first message: the one kept is cut short.
        ...(atLibrary
            ? {
                  mentions: previous.firstPrompt
                      ? (previous.mentions ?? findIssueKeys(previous.firstPrompt))
                      : findIssueKeys(happening.prompt),
              }
            : {}),
        terminalId: happening.terminalId ?? previous.terminalId ?? null,
        pid: happening.pid ?? previous.pid ?? null,
        cwd: happening.cwd,
        branch: happening.branch,
        firstPrompt: previous.firstPrompt || happening.prompt.slice(0, TEXT),
        lastPrompt: happening.prompt ? happening.prompt.slice(0, TEXT) : (previous.lastPrompt ?? ''),
        lastMessage: asksForYou
            ? happening.lastMessage || previous.lastMessage || ''
            : event === 'UserPromptSubmit'
              ? ''
              : (previous.lastMessage ?? ''),
        context: happening.context ?? previous.context ?? null,
        waitingReason:
            state !== 'waiting'
                ? ''
                : event === 'Notification'
                  ? happening.message.slice(0, TEXT)
                  : event === 'Stop'
                    ? 'Finished its turn with a question for you.'
                    : (previous.waitingReason ?? ''),
        updatedAt: happening.now,
    };
}

/** A session that ended, kept so the village can offer to continue it. */
export const ended = (session: HelperSession, at: number): HelperSession => ({
    ...session,
    state: 'ended',
    endedAt: session.endedAt || at,
});
