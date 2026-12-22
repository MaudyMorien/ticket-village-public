import type { Clock } from '../../shared-kernel/clock.js';
import { findIssueKey, parseIssueKey } from '../../shared-kernel/issue-key.js';
import {
    addDays,
    type Burst,
    type DayHours,
    burstsOf,
    isSprintDay,
    isWorkday,
    linksOnlyElsewhere,
    type Line,
    proposeDay,
    type SprintRhythm,
    type TimesheetRules,
} from '../domain/timesheet.js';

/** A worklog in the time tracker. */
export interface Worklog {
    date: string;
    key: string;
    minutes: number;
    description: string;
}

/** Port: the time tracker, such as Tempo. */
export interface WorklogTracker {
    readonly configured: boolean;
    /** Your worklogs from one date to another, both included. */
    worklogs(from: string, to: string): Promise<Worklog[]>;
    /** The keys of these that are issues the tracker can book on. */
    existing(keys: string[]): Promise<Set<string>>;
    /** Books lines on a day, one after another from the given time (HH:MM). */
    book(date: string, from: string, lines: { key: string; minutes: number; description: string }[]): Promise<void>;
}

/** A helper session's messages in a period, as Claude Code wrote them down. */
export interface SessionActivity {
    id: string;
    /** The folder Claude Code ran in. */
    folder: string;
    times: number[];
    firstPrompt: string;
}

/** Port: the transcripts of Claude Code. */
export interface ActivitySource {
    sessions(from: number, to: number): SessionActivity[];
}

/** What the village knows about a session: where it belonged. */
export interface KnownSession {
    key: string | null;
    project: string | null;
    bundle?: string | null;
    labelGroup?: string | null;
    library?: boolean;
    lab?: boolean;
    mentions?: string[];
    pr?: { repo: string; num: number } | null;
}

/** Port: the pull requests you reviewed for others and your own, by the issue keys in their titles. */
export interface ReviewSource {
    keys(from: string, to: string): Promise<{ reviewed: Set<string>; mine: Set<string> }>;
}

export interface TimesheetSources {
    tracker: WorklogTracker;
    activity: ActivitySource;
    reviews: ReviewSource;
    session(id: string): KnownSession | null;
    /** The issue keys of a bundle, in the order you put them in. */
    bundle(name: string): string[];
    /** Whether a folder is one of your private projects: its work is not booked. */
    isPrivate(folder: string): boolean;
    /** The GitHub owners you work for; a session about other owners' repositories only is not booked. */
    workOwners: string[];
    /** The active sprint, to know the sprint days by. */
    sprint(): Promise<SprintRhythm | null>;
    rules(): TimesheetRules;
}

export interface TimesheetDay {
    date: string;
    workday: boolean;
    sprintDay: boolean;
    booked: Line[];
    proposed: Line[];
    /** Helper time that belongs to no issue, such as a question at the library, in minutes. */
    unplaced: number;
}

export interface Timesheet {
    from: string;
    hoursPerDay: number;
    /** The issue time off goes on, when there is one. */
    leaveKey: string | null;
    configured: boolean;
    days: TimesheetDay[];
    errors: string[];
}

/** The local date (YYYY-MM-DD) of a moment. */
const localDate = (ms: number): string => {
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const localStart = (date: string): number => new Date(`${date}T00:00:00`).getTime();

/** A week of your hours (ADR 0076): what is booked, and a proposal for the rest from your helpers' work. */
export class GetTimesheet {
    private readonly sources: TimesheetSources;
    private readonly clock: Clock;

    constructor(sources: TimesheetSources, clock: Clock) {
        this.sources = sources;
        this.clock = clock;
    }

    async execute(from: string, days = 7, said: Record<string, DayHours> = {}): Promise<Timesheet> {
        const to = addDays(from, days - 1);
        const rules = this.sources.rules();
        const errors: string[] = [];
        const [booked, reviews, rhythm] = await Promise.all([
            this.sources.tracker.configured
                ? this.sources.tracker.worklogs(from, to).catch((err: Error) => (errors.push(`Tempo: ${err.message}`), []))
                : Promise.resolve([] as Worklog[]),
            this.sources.reviews.keys(from, to).catch((err: Error) => {
                errors.push(`GitHub: ${err.message}`);
                return { reviewed: new Set<string>(), mine: new Set<string>() };
            }),
            this.sources.sprint().catch(() => null),
        ]);
        const found = this.bursts(localStart(from), localStart(addDays(to, 1)), rules, reviews);
        // A key from a branch name can be no issue at all, such as REVERT-151: its time is unplaced.
        const keys = [...new Set(found.flatMap(b => (b.key ? [b.key] : [])))];
        const real = this.sources.tracker.configured ? await this.sources.tracker.existing(keys).catch(() => new Set(keys)) : new Set(keys);
        const bursts = found.map(b => (b.key && !real.has(b.key) ? { ...b, key: null } : b));
        const today = localDate(this.clock.now());
        return {
            from,
            hoursPerDay: rules.hoursPerDay,
            leaveKey: rules.leaveKey,
            configured: this.sources.tracker.configured,
            errors,
            days: Array.from({ length: days }, (_, i) => addDays(from, i))
                .filter(date => date <= today)
                .map(date => {
                    const own = bursts.filter(b => localDate(b.start) === date);
                    const work = new Map<string, number>();
                    let unplaced = 0;
                    for (const b of own) {
                        const minutes = (b.end - b.start) / 60_000;
                        if (b.key) work.set(b.key, (work.get(b.key) ?? 0) + minutes);
                        else unplaced += minutes;
                    }
                    const lines: Line[] = booked
                        .filter(w => w.date === date)
                        .map(w => ({ key: w.key, minutes: w.minutes, description: w.description, source: 'booked' }));
                    return {
                        date,
                        workday: isWorkday(date),
                        sprintDay: isSprintDay(date, rhythm),
                        booked: lines,
                        proposed: proposeDay(date, work, lines, rules, rhythm, said[date]),
                        unplaced: Math.round(unplaced),
                    };
                }),
        };
    }

    /** The bursts of work in the period, each with the issue it is booked on (null when none). */
    private bursts(from: number, to: number, rules: TimesheetRules, reviews: { reviewed: Set<string>; mine: Set<string> }): Burst[] {
        return this.sources.activity.sessions(from, to).flatMap(activity => {
            if (this.sources.isPrivate(activity.folder)) return [];
            if (linksOnlyElsewhere(activity.firstPrompt, this.sources.workOwners)) return [];
            const known = this.sources.session(activity.id);
            if (known?.project) return [];
            return burstsOf(activity.times, this.keyOf(known, activity.firstPrompt, rules, reviews));
        });
    }

    /**
     * The issue a session's time is booked on. Reviewing someone else's pull request goes to the review issue;
     * a bundle's foreman to the bundle's first issue; a session the village did not link, in a work folder, was
     * a review in practice. A label group's foreman and a library question belong to no issue of their own.
     */
    private keyOf(
        known: KnownSession | null,
        firstPrompt: string,
        rules: TimesheetRules,
        reviews: { reviewed: Set<string>; mine: Set<string> },
    ): string | null {
        const review = rules.reviewKey;
        const bundle = known?.bundle ?? firstPrompt.match(/\[bundle: ([^\]\n]+)\]/)?.[1]?.trim();
        if (bundle) return this.sources.bundle(bundle)[0] ?? null;
        if (known?.labelGroup || /\[label: [^\]\n]+\]/.test(firstPrompt)) return null;
        if (known?.lab || firstPrompt.includes('[lab]')) return rules.adhocKey;
        if (known?.library || firstPrompt.includes('[library]')) return known?.mentions?.[0] ?? null;
        const key = known?.key ?? null;
        if (key) return review && reviews.reviewed.has(key) && !reviews.mine.has(key) ? review : key;
        if (known?.pr) return review;
        return review ?? findIssueKey(firstPrompt) ?? null;
    }
}

/** Books the lines of a day you agreed with, after what is booked that day already. */
export class BookDay {
    private readonly tracker: WorklogTracker;

    constructor(tracker: WorklogTracker) {
        this.tracker = tracker;
    }

    async execute(date: string, lines: { key: string; minutes: number; description: string }[]): Promise<void> {
        if (!this.tracker.configured) throw new RangeError('Tempo is not set up: put TEMPO_TOKEN in .env.');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new RangeError('Not a date.');
        const valid = lines.filter(line => line.minutes > 0);
        if (!valid.length) throw new RangeError('Nothing to book.');
        for (const line of valid) {
            if (!parseIssueKey(line.key)) throw new RangeError(`Not an issue key: ${line.key}`);
            if (line.minutes % 15 !== 0 || line.minutes > 12 * 60) throw new RangeError('Book in quarters of an hour.');
        }
        const already = (await this.tracker.worklogs(date, date)).reduce((sum, w) => sum + w.minutes, 0);
        const start = 9 * 60 + already;
        const from = `${String(Math.floor(start / 60) % 24).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}`;
        await this.tracker.book(
            date,
            from,
            valid.map(line => ({ key: parseIssueKey(line.key)!, minutes: line.minutes, description: line.description.slice(0, 200) })),
        );
    }
}
