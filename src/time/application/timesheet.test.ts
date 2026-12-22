import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BookDay, GetTimesheet, type KnownSession, type SessionActivity, type Worklog, type WorklogTracker } from './timesheet.js';

const at = (time: string) => new Date(`2026-12-14T${time}:00`).getTime();
const session = (id: string, firstPrompt = 'Review this'): SessionActivity => ({
    id,
    folder: '/work/shop',
    times: [at('09:00'), at('09:30'), at('10:00')],
    firstPrompt,
});

const tracker = (booked: Worklog[] = [], made: unknown[] = []): WorklogTracker => ({
    configured: true,
    worklogs: async () => booked,
    existing: async keys => new Set(keys.filter(k => k !== 'REVERT-151')),
    book: async (date, from, lines) => void made.push({ date, from, lines }),
});

describe('GetTimesheet', () => {
    it("books reviews of others' pull requests on the review issue, and leaves private projects and other owners out", async () => {
        const known: Record<string, KnownSession> = {
            a: { key: 'CAM-9956', project: null },
            b: { key: 'CAM-9867', project: null },
            c: { key: null, project: 'oracle' },
            d: { key: 'REVERT-151', project: null },
        };
        const sheet = await new GetTimesheet(
            {
                tracker: tracker(),
                activity: {
                    sessions: () => [
                        session('a'),
                        session('b'),
                        session('c'),
                        session('d'),
                        session('e'),
                        session('f', 'Review https://github.com/someone/hobby/pull/1'),
                    ],
                },
                reviews: { keys: async () => ({ reviewed: new Set(['CAM-9956']), mine: new Set(['CAM-9867']) }) },
                session: id => known[id] ?? null,
                bundle: () => [],
                isPrivate: () => false,
                workOwners: ['acme'],
                sprint: async () => ({ start: '2026-12-21', days: 14 }),
                rules: () => ({ hoursPerDay: 8, reviewKey: 'CAM-1020', adhocKey: null, leaveKey: null, posts: [] }),
            },
            { now: () => at('18:00') },
        ).execute('2026-12-14', 1);
        const day = sheet.days[0]!;
        assert.deepEqual(
            day.proposed.map(l => [l.key, l.minutes]),
            [
                ['CAM-1020', 315],
                ['CAM-9867', 165],
            ],
        );
        assert.equal(day.unplaced, 15);
    });

    it('books a question from the laboratory on the ad hoc issue', async () => {
        const sheet = await new GetTimesheet(
            {
                tracker: tracker(),
                activity: { sessions: () => [session('q', '[lab] Why does the cron job stop?')] },
                reviews: { keys: async () => ({ reviewed: new Set<string>(), mine: new Set<string>() }) },
                session: () => null,
                bundle: () => [],
                isPrivate: () => false,
                workOwners: [],
                sprint: async () => null,
                rules: () => ({ hoursPerDay: 8, reviewKey: 'CAM-1020', adhocKey: 'CAM-1099', leaveKey: null, posts: [] }),
            },
            { now: () => at('18:00') },
        ).execute('2026-12-14', 1);
        assert.deepEqual(
            sheet.days[0]!.proposed.map(l => l.key),
            ['CAM-1099'],
        );
    });
});

describe('BookDay', () => {
    it('books after what is booked that day, in quarters only', async () => {
        const made: { from: string }[] = [];
        const book = new BookDay(tracker([{ date: '2026-12-14', key: 'CAM-1', minutes: 45, description: '' }], made));
        await book.execute('2026-12-14', [{ key: 'cam-9', minutes: 60, description: 'x' }]);
        assert.equal(made[0]?.from, '09:45');
        await assert.rejects(book.execute('2026-12-14', [{ key: 'CAM-9', minutes: 20, description: '' }]), RangeError);
    });
});
