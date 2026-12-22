// The timesheet (ADR 0076): a proposal per day of where your hours went, from what the village saw you do.
// It is only a proposal: you change it and book it yourself.

export const STEP = 15;
const DAY_MS = 86_400_000;

/** When a fixed post comes back. */
export type PostDay = 'workday' | 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'sprint-day' | 'friday-before-sprint';

/** A meeting or other work that comes back on a known day, such as the daily on its own issue. */
export interface FixedPost {
    key: string;
    minutes: number;
    on: PostDay;
    /** Not on the first day of a sprint, such as a daily that the planning replaces. */
    notOnSprintDay?: boolean;
    description: string;
}

export interface TimesheetRules {
    /** The hours of a working day: a day is filled up to these. */
    hoursPerDay: number;
    /** The issue that reviewing other people's pull requests is booked on; null to book them on their issue. */
    reviewKey: string | null;
    /** The issue for questions looked into from the laboratory, without an issue of their own (ADR 0077). */
    adhocKey: string | null;
    /** The issue that time off is booked on, such as a leave issue; null when you book it elsewhere. */
    leaveKey: string | null;
    posts: FixedPost[];
}

export const NO_RULES: TimesheetRules = { hoursPerDay: 8, reviewKey: null, adhocKey: null, leaveKey: null, posts: [] };

/** The sprints: the first day of one, and how many days a sprint lasts. */
export interface SprintRhythm {
    /** YYYY-MM-DD. */
    start: string;
    days: number;
}

/** A line of a day: booked already, or proposed. */
export interface Line {
    key: string;
    minutes: number;
    description: string;
    source: 'booked' | 'post' | 'work' | 'leave';
}

/** A burst of work in a helper session, from its first to its last message with no long pause between. */
export interface Burst {
    key: string | null;
    start: number;
    end: number;
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

/** The day of the week of a YYYY-MM-DD date. */
export const weekdayOf = (date: string): (typeof WEEKDAYS)[number] => WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()]!;

export const isWorkday = (date: string): boolean => !['saturday', 'sunday'].includes(weekdayOf(date));

/** A date moved by whole days. */
export function addDays(date: string, days: number): string {
    return new Date(Date.parse(`${date}T12:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** The Monday of the week a date is in. */
export function mondayOf(date: string): string {
    const back = (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
    return addDays(date, -back);
}

/** Whether a sprint starts on the date, counting whole sprints back and forth from the known one. */
export function isSprintDay(date: string, rhythm: SprintRhythm | null): boolean {
    if (!rhythm || rhythm.days < 1) return false;
    const diff = Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${rhythm.start}T12:00:00Z`)) / DAY_MS);
    return ((diff % rhythm.days) + rhythm.days) % rhythm.days === 0;
}

/** The fixed posts of a day. */
export function postsOn(date: string, rules: TimesheetRules, rhythm: SprintRhythm | null): FixedPost[] {
    if (!isWorkday(date)) return [];
    const sprintDay = isSprintDay(date, rhythm);
    return rules.posts.filter(post => {
        if (post.notOnSprintDay && sprintDay) return false;
        if (post.on === 'workday') return true;
        if (post.on === 'sprint-day') return sprintDay;
        if (post.on === 'friday-before-sprint') return weekdayOf(date) === 'friday' && isSprintDay(addDays(date, 3), rhythm);
        return weekdayOf(date) === post.on;
    });
}

/**
 * Whether a prompt is about someone else's repositories only: it links GitHub repositories and none of them
 * belongs to one of your work owners. Without work owners, nothing is.
 */
export function linksOnlyElsewhere(prompt: string, workOwners: string[]): boolean {
    if (workOwners.length === 0) return false;
    const owners = [...prompt.matchAll(/github\.com\/([\w.-]+)\/[\w.-]+/gi)].map(m => m[1]!.toLowerCase());
    const work = new Set(workOwners.map(o => o.toLowerCase()));
    return owners.length > 0 && !owners.some(o => work.has(o));
}

/**
 * The bursts in a session's message times: messages less than `gap` apart belong together; a burst counts
 * for at least five minutes, so one quick answer is not nothing.
 */
export function burstsOf(times: number[], key: string | null, gap = 10 * 60_000): Burst[] {
    const sorted = [...times].sort((a, b) => a - b);
    const bursts: Burst[] = [];
    for (const t of sorted) {
        const last = bursts.at(-1);
        if (last && t - last.end <= gap) last.end = t;
        else bursts.push({ key, start: t, end: t });
    }
    return bursts.map(b => ({ ...b, end: Math.max(b.end, b.start + 5 * 60_000) }));
}

/**
 * Splits minutes over keys by their weight, in steps of a quarter, with the largest remainders getting the
 * steps left over. A key that gets less than a step is left out.
 */
export function share(minutes: number, weights: Map<string, number>): Map<string, number> {
    const total = [...weights.values()].reduce((a, b) => a + b, 0);
    const steps = Math.floor(minutes / STEP);
    if (total <= 0 || steps <= 0) return new Map();
    const exact = [...weights.entries()].map(([key, w]) => ({ key, x: (steps * w) / total }));
    const given = new Map(exact.map(({ key, x }) => [key, Math.floor(x)]));
    let left = steps - [...given.values()].reduce((a, b) => a + b, 0);
    for (const { key } of [...exact].sort((a, b) => (b.x % 1) - (a.x % 1) || b.x - a.x)) {
        if (left <= 0) break;
        given.set(key, (given.get(key) ?? 0) + 1);
        left--;
    }
    return new Map([...given.entries()].filter(([, s]) => s > 0).map(([key, s]) => [key, s * STEP]));
}

/** What you say about a day yourself: how long you worked, and how much of the day you were off. */
export interface DayHours {
    /** Minutes the day lasted, time off included; the rules' hours per day when not given. */
    total?: number;
    /** Minutes off, booked on the leave issue. */
    off?: number;
}

/**
 * The proposal for a day. Time off first, then the fixed posts, unless that issue was booked already that day;
 * the rest of the day, after what is booked, over the issues you worked on by the time your helpers spent on
 * them. A longer day gives the issues more and lets small ones in; a day off entirely has no posts. A day
 * without work, bookings or time off gets nothing: you were probably off.
 */
export function proposeDay(
    date: string,
    work: Map<string, number>,
    booked: Line[],
    rules: TimesheetRules,
    rhythm: SprintRhythm | null,
    day: DayHours = {},
): Line[] {
    const off = Math.max(0, Math.round((day.off ?? 0) / STEP) * STEP);
    if (!isWorkday(date) && !off && day.total === undefined) return [];
    if (!work.size && !booked.length && !off) return [];
    const total = day.total ?? rules.hoursPerDay * 60;
    const leave: Line[] = off && rules.leaveKey ? [{ key: rules.leaveKey, minutes: off, description: 'Time off', source: 'leave' }] : [];
    const bookedKeys = new Set(booked.map(line => line.key));
    const working = total - off > 0 && isWorkday(date);
    const posts: Line[] = (working ? postsOn(date, rules, rhythm) : [])
        .filter(post => !bookedKeys.has(post.key))
        .map(post => ({ key: post.key, minutes: post.minutes, description: post.description, source: 'post' }));
    const used = [...booked, ...leave, ...posts].reduce((sum, line) => sum + line.minutes, 0);
    const rest = total - used;
    const lines = [...share(rest, work).entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([key, minutes]): Line => ({ key, minutes, description: `Working on issue ${key}`, source: 'work' }));
    return [...leave, ...posts, ...lines];
}
