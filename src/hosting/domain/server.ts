/**
 * Oracle Cloud reclaims an Always Free instance that was idle for seven days: the 95th percentile of its CPU
 * use, its network use and (on Ampere A1 shapes) its memory use all below 20%. The village measures CPU and
 * memory; network use of a small hobby site is far below that line anyway.
 */
export const IDLE_LIMIT = 20;
export const IDLE_DAYS = 7;

/** What the cloud says about the server. */
export interface ServerInfo {
    name: string;
    /** As the cloud says it: RUNNING, STOPPED, STARTING, ... */
    state: string;
    shape: string;
    compartmentId: string;
}

/** Use over the last days: the 95th percentile of CPU and memory in percent, null without data. */
export interface ServerUsage {
    cpuP95: number | null;
    memoryP95: number | null;
}

/** `idle`: it may be reclaimed; `busy`: it is safe; `unknown`: there is no data to tell. */
export type IdleVerdict = 'idle' | 'busy' | 'unknown';

/** Memory only counts on Ampere A1 shapes, such as VM.Standard.A1.Flex. */
export const memoryCounts = (shape: string): boolean => /\.A1\./i.test(shape);

export function idleVerdictOf(usage: ServerUsage, shape: string): IdleVerdict {
    if (usage.cpuP95 === null) return 'unknown';
    if (usage.cpuP95 >= IDLE_LIMIT) return 'busy';
    if (memoryCounts(shape) && usage.memoryP95 !== null && usage.memoryP95 >= IDLE_LIMIT) return 'busy';
    return 'idle';
}

/** The p-th percentile (0 to 1) of some values, by nearest rank; null without values. */
export function percentile(values: number[], p: number): number | null {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))] ?? null;
}

/**
 * What the village may do to a server (ADR 0027): restart it gracefully when it runs, start it when it is
 * stopped. Never stop it, and nothing while it is between states.
 */
export type PowerAction = 'restart' | 'start';

export function powerActionFor(state: string): PowerAction | null {
    if (state === 'RUNNING') return 'restart';
    if (state === 'STOPPED') return 'start';
    return null;
}
