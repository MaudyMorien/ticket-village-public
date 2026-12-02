// The time of day in the village: plain functions, so they can be tested without a browser.

const DAY_STARTS = 8;
const DAY_ENDS = 18;
const TWILIGHT = 0.5; // hours, half before and half after

/**
 * How dark it is by the clock, from 0 to 1: day from 08:00 to 18:00, like the sun over the map,
 * with half an hour of twilight around both.
 */
export function nightByClock(now: Date): number {
    const h = now.getHours() + now.getMinutes() / 60;
    const fade = (edge: number): number => Math.min(1, Math.max(0, (h - (edge - TWILIGHT / 2)) / TWILIGHT));
    return 1 - fade(DAY_STARTS) + fade(DAY_ENDS);
}

/** The season the village shows. */
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export const SEASONS: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];

/** When the season of a date began: midnight on the first of March, June, September or December. */
export function seasonStart(date: Date): Date {
    const m = date.getMonth();
    return new Date(date.getFullYear(), m < 2 ? -1 : m - ((m - 2) % 3), 1);
}

/** The season of a date, as in the northern half of the world: winter is December to February. */
export function seasonOf(date: Date): Season {
    const m = date.getMonth();
    if (m >= 2 && m <= 4) return 'spring';
    if (m >= 5 && m <= 7) return 'summer';
    if (m >= 8 && m <= 10) return 'autumn';
    return 'winter';
}
