import { workdaysBetween } from '../../shared-kernel/workdays.js';
import type { Stage } from './stage-policy.js';

export { workdaysBetween };

/** How overgrown a house is: 0 tidy, 1 grass, 2 nettles, 3 ivy up the wall (ADR 0036). */
export type Overgrowth = 0 | 1 | 2 | 3;

/** Workdays without a change in Jira before the grass, the nettles and the ivy come. */
export const OVERGROWN_AFTER: readonly [number, number, number] = [3, 5, 10];

/** Staging waits for the release and Done is done: no weeds there, whatever the date. */
const GROWS: ReadonlySet<Stage> = new Set<Stage>(['todo', 'progress', 'review', 'acc']);

/** Workdays after asking (or poking) a tester before the village suggests another poke. */
export const POKE_AFTER = 3;

/** Whether a tester you asked has been quiet long enough for a poke: three workdays since the ask or the last poke. */
export function timeToPoke(askedAt: string, now: Date): boolean {
    const since = Date.parse(askedAt);
    return !Number.isNaN(since) && workdaysBetween(new Date(since), now) >= POKE_AFTER;
}

/** How overgrown a work item is, by the workdays since it last changed in Jira. */
export function overgrowth(stage: Stage, updatedAt: string, now: Date): Overgrowth {
    const since = Date.parse(updatedAt);
    if (!GROWS.has(stage) || Number.isNaN(since)) return 0;
    const days = workdaysBetween(new Date(since), now);
    return days >= OVERGROWN_AFTER[2] ? 3 : days >= OVERGROWN_AFTER[1] ? 2 : days >= OVERGROWN_AFTER[0] ? 1 : 0;
}
