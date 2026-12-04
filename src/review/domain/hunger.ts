import { workdaysBetween } from '../../shared-kernel/workdays.js';

/** How empty the food bowl of a pull request waiting for review is: 0 full, 1 half, 2 empty, 3 empty with flies. */
export type Hunger = 0 | 1 | 2 | 3;

/** Workdays without anything happening on the pull request before the bowl is half empty, empty, and draws flies. */
export const HUNGRY_AFTER: readonly [number, number, number] = [1, 3, 5];

/** The bowl of a pull request that waits for a review, by the workdays since it last changed on GitHub. */
export function hungerOf(updatedAt: string | null, now: Date): Hunger {
    const since = updatedAt ? Date.parse(updatedAt) : Number.NaN;
    if (Number.isNaN(since)) return 0;
    const days = workdaysBetween(new Date(since), now);
    return days >= HUNGRY_AFTER[2] ? 3 : days >= HUNGRY_AFTER[1] ? 2 : days >= HUNGRY_AFTER[0] ? 1 : 0;
}
