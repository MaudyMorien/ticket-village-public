import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { nightByClock, seasonOf, seasonStart } from './clock.js';

const at = (h: number, m = 0): number => nightByClock(new Date(2026, 11, 1, h, m));

describe('nightByClock', () => {
    it('is day between eight and six, and night outside', () => {
        assert.equal(at(12), 0);
        assert.equal(at(8, 15), 0);
        assert.equal(at(17, 45), 0);
        assert.equal(at(22), 1);
        assert.equal(at(6), 1);
    });
    it('dawns and dusks over half an hour', () => {
        assert.equal(at(8), 0.5);
        assert.equal(at(18), 0.5);
        assert.ok(at(7, 50) > 0.5 && at(7, 50) < 1);
        assert.ok(at(18, 10) > 0.5 && at(18, 10) < 1);
    });
});

describe('seasonOf', () => {
    it('follows the months of the northern half of the world', () => {
        const in_ = (month: number): string => seasonOf(new Date(2026, month, 15));
        assert.deepEqual([0, 2, 5, 8, 11].map(in_), ['winter', 'spring', 'summer', 'autumn', 'winter']);
    });
});

describe('seasonStart', () => {
    it('is the first of the month the season began, also across the new year', () => {
        const start = (y: number, m: number, d: number): string => {
            const s = seasonStart(new Date(y, m, d, 15));
            return `${s.getFullYear()}-${s.getMonth() + 1}-${s.getDate()} ${s.getHours()}`;
        };
        assert.equal(start(2027, 0, 15), '2026-12-1 0');
        assert.equal(start(2027, 1, 28), '2026-12-1 0');
        assert.equal(start(2026, 11, 1), '2026-12-1 0');
        assert.equal(start(2026, 2, 1), '2026-3-1 0');
        assert.equal(start(2026, 7, 31), '2026-6-1 0');
        assert.equal(start(2026, 10, 30), '2026-9-1 0');
    });
});
