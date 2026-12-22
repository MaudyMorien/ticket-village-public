import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { burstsOf, isSprintDay, type Line, linksOnlyElsewhere, postsOn, proposeDay, share, type TimesheetRules } from './timesheet.js';

const rules: TimesheetRules = {
    hoursPerDay: 8,
    reviewKey: 'CAM-1020',
    adhocKey: null,
    leaveKey: 'IN-1',
    posts: [
        { key: 'CAM-1', minutes: 15, on: 'workday', notOnSprintDay: true, description: 'Daily' },
        { key: 'CAM-2', minutes: 60, on: 'thursday', description: 'Refinement' },
        { key: 'CAM-4', minutes: 60, on: 'friday-before-sprint', description: 'Retro' },
        { key: 'CAM-5', minutes: 60, on: 'sprint-day', description: 'Planning' },
    ],
};
// Sprints of two weeks, one starting on Monday 21 December 2026.
const rhythm = { start: '2026-12-21', days: 14 };

describe('the timesheet rules', () => {
    it('knows the sprint days back and forth', () => {
        assert.ok(isSprintDay('2026-12-07', rhythm));
        assert.ok(isSprintDay('2027-01-04', rhythm));
        assert.ok(!isSprintDay('2026-12-14', rhythm));
    });
    it('puts the fixed posts on their days', () => {
        const keys = (date: string) => postsOn(date, rules, rhythm).map(p => p.key);
        assert.deepEqual(keys('2026-12-21'), ['CAM-5']);
        assert.deepEqual(keys('2026-12-14'), ['CAM-1']);
        assert.deepEqual(keys('2026-12-17'), ['CAM-1', 'CAM-2']);
        assert.deepEqual(keys('2026-12-18'), ['CAM-1', 'CAM-4']);
        assert.deepEqual(keys('2026-12-11'), ['CAM-1']);
        assert.deepEqual(keys('2026-12-19'), []);
    });
    it('splits minutes in quarters by weight, leaving out what gets less than one', () => {
        const parts = share(
            120,
            new Map([
                ['A', 70],
                ['B', 25],
                ['C', 2],
            ]),
        );
        assert.deepEqual(
            [...parts.entries()],
            [
                ['A', 90],
                ['B', 30],
            ],
        );
    });
    it('groups message times into bursts of at least five minutes', () => {
        const m = 60_000;
        const bursts = burstsOf([0, 3 * m, 9 * m, 40 * m], 'CAM-9');
        assert.deepEqual(
            bursts.map(b => [b.start / m, b.end / m]),
            [
                [0, 9],
                [40, 45],
            ],
        );
    });
});

describe('linksOnlyElsewhere', () => {
    it("is true only for a prompt that links nothing but other owners' repositories", () => {
        const other = 'Review https://github.com/someone/hobby/pull/1';
        assert.equal(linksOnlyElsewhere(other, ['acme']), true);
        assert.equal(linksOnlyElsewhere(other + ' and https://github.com/Acme/shop/pull/2', ['acme']), false);
        assert.equal(linksOnlyElsewhere('Fix CAM-1 in the shop', ['acme']), false);
        assert.equal(linksOnlyElsewhere(other, []), false);
    });
});

describe('proposeDay', () => {
    it('fills the day after the bookings and fixed posts, by the work done', () => {
        const booked: Line[] = [{ key: 'CAM-9810', minutes: 30, description: '', source: 'booked' }];
        const lines = proposeDay(
            '2026-12-17',
            new Map([
                ['CAM-1020', 60],
                ['CAM-9873', 60],
            ]),
            booked,
            rules,
            rhythm,
        );
        assert.deepEqual(
            lines.map(l => [l.key, l.minutes]),
            [
                ['CAM-1', 15],
                ['CAM-2', 60],
                ['CAM-1020', 195],
                ['CAM-9873', 180],
            ],
        );
    });
    it('skips a fixed post that is booked already, and a day without any work', () => {
        const booked: Line[] = [{ key: 'CAM-1', minutes: 15, description: 'Daily', source: 'booked' }];
        assert.ok(!proposeDay('2026-12-14', new Map([['CAM-9', 10]]), booked, rules, rhythm).some(l => l.key === 'CAM-1'));
        assert.deepEqual(proposeDay('2026-12-15', new Map(), [], rules, rhythm), []);
    });
});

describe('proposeDay with what you said about the day', () => {
    const work = new Map([
        ['CAM-9', 300],
        ['CAM-8', 100],
        ['CAM-7', 4],
    ]);
    it('puts time off on the leave issue and shrinks the rest', () => {
        const lines = proposeDay('2026-12-15', work, [], rules, rhythm, { off: 240 });
        assert.deepEqual(
            lines.map(l => [l.key, l.minutes]),
            [
                ['IN-1', 240],
                ['CAM-1', 15],
                ['CAM-9', 165],
                ['CAM-8', 60],
            ],
        );
    });
    it('gives a longer day to the issues, letting small ones in', () => {
        const lines = proposeDay('2026-12-15', work, [], rules, rhythm, { total: 16 * 60 });
        assert.ok(lines.some(l => l.key === 'CAM-7'));
        assert.equal(
            lines.reduce((sum, l) => sum + l.minutes, 0),
            16 * 60,
        );
    });
    it('has only the time off on a day off, also without work', () => {
        assert.deepEqual(
            proposeDay('2026-12-15', new Map(), [], rules, rhythm, { off: 480 }).map(l => [l.key, l.minutes]),
            [['IN-1', 480]],
        );
    });
});
