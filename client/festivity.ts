// The sprint's end is celebrated on the village square, and the morning after the new sprint starts it is tidied up.
import type { SprintInfo } from '../contract/index.js';

export type Festivity =
    /** The last workday of the sprint from three in the afternoon: bunting, lanterns and fireworks over the square. */
    | { kind: 'party' }
    /** The first hours of the new sprint: confetti on the cobbles, less and less of it, and someone sweeping. */
    | { kind: 'cleanup'; swept: number }
    | null;

/** From this hour on the sprint's last workday the square celebrates: the end of the working day. */
export const PARTY_FROM = 15;
/** Until this hour of the new sprint's first day the square is being swept. */
export const CLEANUP_UNTIL = 15;

const sameDay = (a: Date, b: Date): boolean =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const weekend = (d: Date): boolean => d.getDay() === 0 || d.getDay() === 6;

/**
 * The last workday of a sprint: the day of its end, or the workday before when it ends in the morning (a sprint
 * that ends Monday at ten was finished on Friday).
 */
export function lastSprintDay(end: Date): Date {
    const day = new Date(end.getTime() - 12 * 3600 * 1000);
    while (weekend(day)) day.setDate(day.getDate() - 1);
    return new Date(day.getFullYear(), day.getMonth(), day.getDate());
}

/** What the square does now: a party on the sprint's last workday from three, the clean-up on the first day of the next one. */
export function festivity(sprint: SprintInfo | null, now: Date): Festivity {
    if (!sprint) return null;
    if (sprint.end) {
        const end = new Date(sprint.end);
        if (!Number.isNaN(end.getTime()) && now < end && now.getHours() >= PARTY_FROM && sameDay(lastSprintDay(end), now))
            return { kind: 'party' };
    }
    const start = new Date(sprint.start);
    if (Number.isNaN(start.getTime()) || weekend(now) || !sameDay(start, now) || now < start) return null;
    const until = new Date(now.getFullYear(), now.getMonth(), now.getDate(), CLEANUP_UNTIL);
    if (now >= until || start >= until) return null;
    return { kind: 'cleanup', swept: (now.getTime() - start.getTime()) / (until.getTime() - start.getTime()) };
}
