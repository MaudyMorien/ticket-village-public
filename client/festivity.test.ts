import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { festivity, lastSprintDay } from './festivity.js';

const at = (y: number, m: number, d: number, h = 12, min = 0): Date => new Date(y, m - 1, d, h, min);
const sprint = (start: Date, end: Date | null) => ({ name: 'Sprint', start: start.toISOString(), end: end?.toISOString() ?? null });

describe('lastSprintDay', () => {
    it('is the Friday before a sprint that ends on Monday morning', () => {
        assert.deepEqual(lastSprintDay(at(2026, 12, 7, 10)), at(2026, 12, 4, 0));
    });
    it('is the day itself when the sprint ends in the afternoon', () => {
        assert.deepEqual(lastSprintDay(at(2026, 12, 4, 17)), at(2026, 12, 4, 0));
    });
});

describe('festivity', () => {
    const current = sprint(at(2026, 11, 23, 10), at(2026, 12, 7, 10));
    it('throws a party on the last workday of the sprint, from three in the afternoon', () => {
        assert.equal(festivity(current, at(2026, 12, 4, 14, 59)), null);
        assert.deepEqual(festivity(current, at(2026, 12, 4, 15)), { kind: 'party' });
        assert.deepEqual(festivity(current, at(2026, 12, 4, 23)), { kind: 'party' });
    });
    it('keeps quiet on other days and in the weekend after', () => {
        assert.equal(festivity(current, at(2026, 12, 3, 12)), null);
        assert.equal(festivity(current, at(2026, 12, 5, 12)), null);
        assert.equal(festivity(sprint(at(2026, 11, 23, 10), null), at(2026, 12, 4, 12)), null);
        assert.equal(festivity(null, at(2026, 12, 4, 12)), null);
    });
    it('sweeps the square from the start of the new sprint until three, less to do as the day goes on', () => {
        const next = sprint(at(2026, 12, 7, 10), at(2026, 12, 21, 10));
        assert.deepEqual(festivity(next, at(2026, 12, 7, 10)), { kind: 'cleanup', swept: 0 });
        assert.deepEqual(festivity(next, at(2026, 12, 7, 12, 30)), { kind: 'cleanup', swept: 0.5 });
        assert.equal(festivity(next, at(2026, 12, 7, 9)), null);
        assert.equal(festivity(next, at(2026, 12, 7, 15)), null);
        assert.equal(festivity(next, at(2026, 12, 8, 11)), null);
    });
});
