import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type FixedPost, NO_RULES, type PostDay, type TimesheetRules } from '../domain/timesheet.js';

const DAYS: PostDay[] = ['workday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'sprint-day', 'friday-before-sprint'];

/** timesheet.json in the project, or your own timesheet.local.json when it exists; read on every use (ADR 0076). */
export class JsonTimesheetRules {
    private readonly root: string;

    constructor(root: string) {
        this.root = root;
    }

    read(): TimesheetRules {
        const local = join(this.root, 'timesheet.local.json');
        const file = existsSync(local) ? local : join(this.root, 'timesheet.json');
        try {
            return parseRules(JSON.parse(readFileSync(file, 'utf8')) as unknown);
        } catch {
            return NO_RULES;
        }
    }
}

export function parseRules(data: unknown): TimesheetRules {
    if (!data || typeof data !== 'object') return NO_RULES;
    const raw = data as { hoursPerDay?: unknown; reviewKey?: unknown; adhocKey?: unknown; leaveKey?: unknown; posts?: unknown };
    const hours = typeof raw.hoursPerDay === 'number' && raw.hoursPerDay > 0 && raw.hoursPerDay <= 12 ? raw.hoursPerDay : 8;
    const posts = Array.isArray(raw.posts)
        ? raw.posts.flatMap((p: Partial<FixedPost>): FixedPost[] =>
              p && typeof p.key === 'string' && typeof p.minutes === 'number' && p.minutes > 0 && DAYS.includes(p.on as PostDay)
                  ? [
                        {
                            key: p.key.toUpperCase(),
                            minutes: p.minutes,
                            on: p.on as PostDay,
                            notOnSprintDay: p.notOnSprintDay === true,
                            description: typeof p.description === 'string' ? p.description : p.key,
                        },
                    ]
                  : [],
          )
        : [];
    return {
        hoursPerDay: hours,
        reviewKey: typeof raw.reviewKey === 'string' && raw.reviewKey ? raw.reviewKey.toUpperCase() : null,
        adhocKey: typeof raw.adhocKey === 'string' && raw.adhocKey ? raw.adhocKey.toUpperCase() : null,
        leaveKey: typeof raw.leaveKey === 'string' && raw.leaveKey ? raw.leaveKey.toUpperCase() : null,
        posts,
    };
}
