// A private project's live site on the map: what to draw beside its building, and what is wrong in words.
import type { ProjectLive } from '../contract/index.js';

/** How long the flag of a successful deploy stays up. */
export const DEPLOY_FLAG_FOR = 60 * 60 * 1000;

/** What stands beside a project's building for its live site. */
export interface LiveSigns {
    /** The site gives a server error, a bad certificate or no answer: the building smokes. */
    smoke: boolean;
    /** The site answers, but slowly: a snail at the door. */
    snail: boolean;
    /** The certificate: `warn` when it runs out soon, `bad` when it ran out or is not trusted. */
    lock: 'warn' | 'bad' | null;
    /** The name does not point at the server: its signpost has fallen over. */
    fallenSign: boolean;
    /** Commits not live yet, as crates by the door (at most three are drawn). */
    crates: number;
    /** The flag on the pole: a deploy that just went well, one that failed, or one that is running. */
    flag: 'live' | 'failed' | 'running' | null;
    /** The server has been idle so long that the cloud may reclaim it: cobwebs on the building. */
    cobweb: boolean;
}

export function liveSigns(live: ProjectLive, now: number): LiveSigns {
    const latest = live.deploy?.latest ?? null;
    const flag =
        latest?.state === 'running'
            ? 'running'
            : latest?.state === 'failure'
              ? 'failed'
              : latest?.state === 'success' && now - Date.parse(latest.at) < DEPLOY_FLAG_FOR
                ? 'live'
                : null;
    return {
        smoke: live.health === 'broken' || live.health === 'down',
        snail: live.health === 'slow',
        lock:
            live.certError || (live.certDays !== null && live.certDays < 0)
                ? 'bad'
                : live.certDays !== null && live.certDays < live.certWarnDays
                  ? 'warn'
                  : null,
        fallenSign: live.dns === 'elsewhere' || live.dns === 'missing',
        crates: Math.max(0, live.deploy?.behind ?? 0),
        flag,
        cobweb: live.server?.idle === 'idle',
    };
}

const STOPPED = new Set(['STOPPED', 'STOPPING', 'TERMINATED', 'TERMINATING']);

/** What is wrong with a live site, as short phrases for the bar; empty when all is well (or not known yet). */
export function liveProblems(live: ProjectLive): string[] {
    const problems: string[] = [];
    if (live.health === 'down') problems.push('does not answer');
    if (live.health === 'broken') problems.push(live.certError ? 'certificate not trusted' : `server error ${live.status ?? ''}`.trim());
    if (!live.certError && live.certDays !== null && live.certDays < 0) problems.push('certificate expired');
    else if (live.certDays !== null && live.certDays >= 0 && live.certDays < live.certWarnDays)
        problems.push(`certificate runs out in ${live.certDays} day${live.certDays === 1 ? '' : 's'}`);
    if (live.dns === 'elsewhere') problems.push('name points elsewhere');
    if (live.dns === 'missing') problems.push('name does not resolve');
    if (live.deploy?.latest?.state === 'failure') problems.push('deploy failed');
    if (live.server?.state && STOPPED.has(live.server.state)) problems.push(`server ${live.server.state.toLowerCase()}`);
    else if (live.server?.idle === 'idle') problems.push('server idle, Oracle may reclaim it');
    return problems;
}
