import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { waveFrame } from './wave.js';

const NOW = 1_800_000_000_000;
const helper = (waitedMs: number, id = 'a') => ({ id, session: { updatedAt: NOW - waitedMs } });
/** How many of the 0.1 second steps in a minute it waves. */
const waving = (h: ReturnType<typeof helper>): number =>
    Array.from({ length: 600 }, (_, i) => waveFrame(h, i / 10, NOW)).filter(f => f !== undefined).length;

describe('waveFrame', () => {
    it('waves more often the longer a helper waits', () => {
        const fresh = waving(helper(10_000));
        const minutes = waving(helper(2 * 60_000));
        const long = waving(helper(10 * 60_000));
        assert.ok(fresh < minutes && minutes < long, `${fresh} < ${minutes} < ${long}`);
    });

    it('alternates between the two frames while it waves', () => {
        const frames = new Set(Array.from({ length: 80 }, (_, i) => waveFrame(helper(0), i / 10, NOW)));
        assert.deepEqual([...frames].sort(), [0, 1, undefined]);
    });
});
