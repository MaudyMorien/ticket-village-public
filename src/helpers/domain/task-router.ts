import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { ProjectId } from '../../shared-kernel/project-id.js';
import { type PullRequestRef, samePullRequest } from '../../shared-kernel/pull-request-ref.js';
import { type HelperSession, sameBundle } from './helper-session.js';

/** Where a helper works: a private project, or else a work item; and the pull request it is about. */
export interface Home {
    key: IssueKey | null;
    project: ProjectId | null;
    pr?: PullRequestRef | null;
    /** The bundle it is the foreman of (ADR 0066). */
    bundle?: string | null;
    /** The label group it is the foreman of (ADR 0073). */
    labelGroup?: string | null;
}

/** A helper running in one of the village's terminals. */
export interface VillageTerminal extends Home {
    id: string;
    alive: boolean;
}

/**
 * True when a session or terminal works at this home. A helper on the same pull request always does;
 * otherwise a project wins over a key, so a helper is at one place only.
 */
export function worksAt(home: Home, place: Home): boolean {
    // A bundle's foreman works for the bundle only (ADR 0066).
    if (home.bundle || place.bundle) return sameBundle(home.bundle, place.bundle);
    // So does the foreman of a label group (ADR 0073).
    if (home.labelGroup || place.labelGroup) return sameBundle(home.labelGroup, place.labelGroup);
    if (samePullRequest(home.pr, place.pr)) return true;
    if (home.project) return place.project === home.project;
    return !!home.key && !place.project && place.key === home.key;
}

/** Where a task goes. */
export type Route =
    | { kind: 'type'; terminalId: string }
    | { kind: 'app'; sessionId: string }
    | { kind: 'resume'; session: HelperSession }
    | { kind: 'start' };

export interface RoutingSituation {
    home: Home;
    /** "Start a new helper instead". */
    forceNew: boolean;
    terminals: VillageTerminal[];
    running: HelperSession[];
    /** Ended sessions, newest first. */
    history: HelperSession[];
}

/**
 * Whether a session surely belongs where it is linked: you named the issue or a pull request in its first
 * message, you linked it by hand, or it works in a private project's folder. A key that only comes from the branch
 * is a guess: in a shared checkout every session there gets the branch's issue, whatever it works on.
 */
export const surelyLinked = (
    session: Pick<HelperSession, 'keySource' | 'project' | 'pr' | 'bundle' | 'library' | 'lab' | 'labelGroup'>,
): boolean =>
    !!session.project ||
    !!session.pr ||
    !!session.bundle ||
    !!session.labelGroup ||
    !!session.library ||
    !!session.lab ||
    session.keySource === 'prompt' ||
    session.keySource === 'manual';

/**
 * A task goes to the helper that already knows the work item or project, in this order:
 * 1. a helper in a village terminal gets the instruction typed in;
 * 2. a helper running in the Claude desktop app gets it pasted by you;
 * 3. the last ended helper is resumed with it;
 * 4. otherwise, or when you ask for it, a new helper starts.
 * Helpers that surely belong there go first; only when there is none, the ones that merely sit on the
 * issue's branch are tried, in the same order.
 */
export function routeTask({ home, forceNew, terminals, running, history }: RoutingSituation): Route {
    if ((!home.key && !home.project && !home.pr && !home.bundle && !home.labelGroup) || forceNew) {
        return { kind: 'start' };
    }
    const live = terminals.filter(terminal => terminal.alive);
    const liveIds = new Set(live.map(terminal => terminal.id));
    for (const sure of [true, false]) {
        const fits = (session: HelperSession): boolean => worksAt(home, session) && surelyLinked(session) === sure;
        // A terminal belongs to where its helper is linked; before the helper reported in, to where it was started for.
        const inTerminal = live.find(terminal => {
            const session = running.find(s => s.terminalId === terminal.id);
            return session ? fits(session) : sure && worksAt(home, terminal);
        });
        if (inTerminal) {
            return { kind: 'type', terminalId: inTerminal.id };
        }
        // Of several helpers at the same place, the one at work or waiting for you, and of those the latest.
        const inApp = running
            .filter(session => fits(session) && !(session.terminalId && liveIds.has(session.terminalId)))
            .sort((a, b) => Number(b.state !== 'idle') - Number(a.state !== 'idle') || b.updatedAt - a.updatedAt)[0];
        if (inApp) {
            return { kind: 'app', sessionId: inApp.id };
        }
        const last = history.find(fits);
        if (last) {
            return { kind: 'resume', session: last };
        }
    }
    return { kind: 'start' };
}
