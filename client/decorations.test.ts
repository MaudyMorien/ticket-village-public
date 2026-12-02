import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { crystalSize, crystalsOf, growingCrystal, toNextSize } from './decorations.js';

const done = (key: string, doneAt: string) => ({ key, title: key, url: 'u', doneAt });

describe('crystalsOf', () => {
    it('makes one crystal for every season gone by, oldest first, and none for the current one', () => {
        const crystals = crystalsOf(
            [
                done('CAM-1', '2026-07-10T10:00:00'),
                done('CAM-2', '2026-10-01T10:00:00'),
                done('CAM-3', '2026-11-20T10:00:00'),
                done('CAM-4', '2027-01-05T10:00:00'),
                done('CAM-5', '2027-03-02T10:00:00'),
            ],
            new Date('2027-03-15T12:00:00'),
        );
        assert.deepEqual(
            crystals.map(c => [c.name, c.count, c.issues.map(i => i.key).join()]),
            [
                ['Summer 2026', 1, 'CAM-1'],
                ['Autumn 2026', 2, 'CAM-2,CAM-3'],
                ['Winter 2026/27', 1, 'CAM-4'],
            ],
        );
    });
    it('grows one for the current season, and says how far the next size is', () => {
        const growing = growingCrystal(
            [done('CAM-4', '2027-01-05T10:00:00'), done('CAM-5', '2027-03-02T10:00:00')],
            new Date('2027-03-15T12:00:00'),
        );
        assert.deepEqual([growing.name, growing.count], ['Spring 2027', 1]);
        assert.deepEqual([0, 1, 14, 29, 74, 75, 120].map(toNextSize), [1, 14, 1, 1, 1, null, null]);
    });
    it('grows with the issues finished in its season', () => {
        assert.deepEqual([1, 14, 15, 29, 30, 49, 50, 74, 75, 200].map(crystalSize), [1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
    });
});
