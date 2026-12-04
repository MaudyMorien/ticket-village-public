import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { overgrowth, timeToPoke, workdaysBetween } from './overgrowth.js';

// Friday 4 December 2026, in the afternoon.
const friday = new Date(2026, 11, 4, 15, 0);
const ago = (y: number, m: number, d: number): string => new Date(y, m, d, 10, 0).toISOString();

describe('workdaysBetween', () => {
    it('counts the weekdays in between, not the weekend', () => {
        assert.equal(workdaysBetween(new Date(2026, 11, 4, 9), friday), 0);
        assert.equal(workdaysBetween(new Date(2026, 11, 3, 9), friday), 1);
        // Friday the week before to this Friday: five workdays, the weekend not counted.
        assert.equal(workdaysBetween(new Date(2026, 10, 27, 9), friday), 5);
        // From Saturday to Monday: nothing to do in between.
        assert.equal(workdaysBetween(new Date(2026, 11, 5, 9), new Date(2026, 11, 7, 9)), 0);
        assert.equal(workdaysBetween(friday, new Date(2026, 11, 1)), 0);
    });
});

describe('timeToPoke', () => {
    it('suggests a poke three workdays after the ask, the weekend not counted', () => {
        assert.equal(timeToPoke(ago(2026, 11, 2), friday), false);
        assert.equal(timeToPoke(ago(2026, 11, 1), friday), true);
        // Asked on Thursday: by Monday only two workdays went by.
        assert.equal(timeToPoke(ago(2026, 11, 3), new Date(2026, 11, 7, 15)), false);
        assert.equal(timeToPoke('not a date', friday), false);
    });
});

describe('overgrowth', () => {
    it('grows grass after three quiet workdays, nettles after five and ivy after ten', () => {
        assert.equal(overgrowth('progress', ago(2026, 11, 2), friday), 0);
        assert.equal(overgrowth('progress', ago(2026, 11, 1), friday), 1);
        assert.equal(overgrowth('review', ago(2026, 10, 27), friday), 2);
        assert.equal(overgrowth('acc', ago(2026, 10, 20), friday), 3);
        assert.equal(overgrowth('todo', ago(2026, 10, 20), friday), 3);
    });
    it('keeps staging and done tidy, and an unreadable date too', () => {
        assert.equal(overgrowth('staging', ago(2026, 9, 1), friday), 0);
        assert.equal(overgrowth('done', ago(2026, 9, 1), friday), 0);
        assert.equal(overgrowth('progress', 'not a date', friday), 0);
    });
});
