// The time of day in the village: plain functions, so they can be tested without a browser.

/** The light over the village: how dark it is, and the colour the sky lays over the map, as [r, g, b, alpha]. */
export interface Sky {
    dark: number;
    glow: readonly [number, number, number, number];
}

type Key = readonly [hour: number, dark: number, r: number, g: number, b: number, a: number];

/**
 * The workday sky, kept at fixed times rather than the real sun so it rhymes with the workday: night until
 * 07:00, a rosy sunrise that clears by 10:00, plain day, a golden then orange and purple sunset from 16:00,
 * and night again from 18:30. Between two keys the light blends evenly.
 */
const KEYS: readonly Key[] = [
    [0, 1, 0, 0, 0, 0],
    [6.75, 1, 0, 0, 0, 0],
    [7.5, 0.8, 232, 120, 160, 0.1],
    [8.5, 0.35, 255, 160, 120, 0.16],
    [10, 0, 255, 200, 150, 0],
    [16, 0, 255, 200, 110, 0],
    [16.75, 0.05, 255, 190, 90, 0.14],
    [17.5, 0.4, 240, 110, 70, 0.2],
    [18, 0.75, 150, 80, 150, 0.14],
    [18.5, 1, 0, 0, 0, 0],
    [24, 1, 0, 0, 0, 0],
];

/** Typical moments of each part of the day, for when you pick one rather than follow the clock. */
export const PART_OF_DAY_HOUR = { dawn: 8.25, day: 12, dusk: 17.25, night: 0 } as const;

export function skyAt(hour: number): Sky {
    const h = ((hour % 24) + 24) % 24;
    const i = KEYS.findIndex(k => k[0] > h);
    const b = KEYS[i] ?? KEYS[KEYS.length - 1]!;
    const a = KEYS[i - 1] ?? b;
    const f = b[0] === a[0] ? 0 : (h - a[0]) / (b[0] - a[0]);
    const mix = (n: number): number => a[n]! + (b[n]! - a[n]!) * f;
    // A key without colour borrows the colour of its neighbour, so the glow only fades rather than turning grey.
    const rgb = (n: number): number => (a[5] === 0 ? b[n]! : b[5] === 0 ? a[n]! : mix(n));
    return { dark: mix(1), glow: [Math.round(rgb(2)), Math.round(rgb(3)), Math.round(rgb(4)), mix(5)] };
}

export function skyByClock(now: Date): Sky {
    return skyAt(now.getHours() + now.getMinutes() / 60);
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
