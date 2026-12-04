import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PART_OF_DAY_HOUR, type Sky, skyAt, skyByClock, seasonOf, seasonStart } from './clock.js';

const at = (h: number, m = 0): Sky => skyByClock(new Date(2026, 11, 1, h, m));

describe('skyByClock', () => {
    it('is plain day between ten and four, and night from half past six to seven', () => {
        assert.deepEqual([at(10).dark, at(12).dark, at(16).dark], [0, 0, 0]);
        assert.equal(at(12).glow[3], 0);
        assert.deepEqual([at(19).dark, at(23).dark, at(3).dark, at(6, 30).dark], [1, 1, 1, 1]);
        assert.equal(at(23).glow[3], 0);
    });
    it('rises rosy in the morning, lighter by the minute', () => {
        assert.ok(at(7, 30).dark > at(8).dark && at(8).dark > at(8, 30).dark);
        assert.ok(at(8).glow[3] > 0.1);
        assert.ok(at(8).glow[0] > at(8).glow[2]);
    });
    it('sets golden, then orange and purple, darker by the minute', () => {
        assert.ok(at(16, 30).dark < at(17, 30).dark && at(17, 30).dark < at(18, 15).dark);
        const [r, g] = at(16, 45).glow;
        assert.ok(r > 200 && g > 150);
        assert.ok(at(17, 30).glow[3] >= 0.2);
        assert.ok(at(18).glow[2] > at(18).glow[1]);
    });
    it('only fades its colour, never turns it grey', () => {
        const [r, g, b] = at(18, 20).glow;
        assert.deepEqual([r, g, b], [150, 80, 150]);
    });
    it('gives the same sky for a part of the day you pick', () => {
        assert.equal(skyAt(PART_OF_DAY_HOUR.day).dark, 0);
        assert.equal(skyAt(PART_OF_DAY_HOUR.night).dark, 1);
        assert.ok(skyAt(PART_OF_DAY_HOUR.dusk).glow[3] > 0.1);
        assert.ok(skyAt(PART_OF_DAY_HOUR.dawn).glow[3] > 0.1);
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
