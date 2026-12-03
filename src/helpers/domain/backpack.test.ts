import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { memoryOf } from './backpack.js';

describe('memoryOf', () => {
    it('fills the backpack in steps of a quarter of the window', () => {
        const window = 1_000_000;
        assert.deepEqual(
            [100_000, 250_000, 499_999, 500_000, 750_000, 1_200_000].map(used => memoryOf(used, window)?.backpack),
            ['none', 'light', 'light', 'heavy', 'full', 'full'],
        );
    });

    it('knows nothing before the first answer', () => {
        assert.equal(memoryOf(null, 1_000_000), null);
        assert.equal(memoryOf(0, 1_000_000), null);
    });
});
