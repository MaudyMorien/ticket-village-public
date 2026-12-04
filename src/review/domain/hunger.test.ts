import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hungerOf } from './hunger.js';

const at = (d: number, h = 12): Date => new Date(2026, 11, d, h);

describe('hungerOf', () => {
    // 2026-12-01 is a Tuesday.
    it('keeps the bowl full on the day itself', () => {
        assert.equal(hungerOf(at(1, 9).toISOString(), at(1, 17)), 0);
    });
    it('empties it by the workdays, not counting the weekend', () => {
        assert.equal(hungerOf(at(1).toISOString(), at(2)), 1);
        assert.equal(hungerOf(at(1).toISOString(), at(4)), 2);
        assert.equal(hungerOf(at(4).toISOString(), at(7)), 1);
        assert.equal(hungerOf(at(1).toISOString(), at(8)), 3);
    });
    it('keeps it full when it is not known when the pull request last changed', () => {
        assert.equal(hungerOf(null, at(8)), 0);
        assert.equal(hungerOf('not a date', at(8)), 0);
    });
});
