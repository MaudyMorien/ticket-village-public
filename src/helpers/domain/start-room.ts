import type { HelperSession } from './helper-session.js';
import type { VillageTerminal } from './task-router.js';

/** How long a new terminal counts as a helper at work before its session reports in. */
export const STARTING_GRACE = 2 * 60_000;

/** Whether there is room for one more helper at work: how many are working, and how much memory is free. */
export interface StartRoom {
    /** Helpers at work now, in village terminals and in the desktop app. */
    working: number;
    /** The most helpers at work at once; 0 for no limit. */
    maxWorking: number;
    /** Free memory in percent, or null when this computer does not say. */
    memoryFree: number | null;
    /** Below this many percent free, no helper starts; 0 to never look. */
    minMemoryFree: number;
}

export type StartVerdict = { go: true } | { go: false; reason: 'busy' | 'memory' };

/** A new helper may start when fewer than the most helpers are at work and enough memory is free. */
export function mayStart(room: StartRoom): StartVerdict {
    if (room.maxWorking > 0 && room.working >= room.maxWorking) return { go: false, reason: 'busy' };
    if (room.minMemoryFree > 0 && room.memoryFree !== null && room.memoryFree < room.minMemoryFree) {
        return { go: false, reason: 'memory' };
    }
    return { go: true };
}

/**
 * Helpers at work: every running session that is working, wherever it runs, plus village terminals that
 * started a moment ago and whose session has not reported in yet. Idle and waiting helpers do not count:
 * they hardly use the computer.
 */
export function countWorking(
    terminals: (VillageTerminal & { createdAt: number })[],
    running: Pick<HelperSession, 'state' | 'terminalId'>[],
    now: number,
): number {
    const reported = new Set(running.map(session => session.terminalId).filter(Boolean));
    const starting = terminals.filter(t => t.alive && !reported.has(t.id) && now - t.createdAt < STARTING_GRACE).length;
    return running.filter(session => session.state === 'working').length + starting;
}
