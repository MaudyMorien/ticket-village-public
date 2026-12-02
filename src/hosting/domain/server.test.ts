import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { idleVerdictOf, memoryCounts, percentile } from './server.js';

describe('percentile', () => {
    it('takes the nearest rank', () => {
        const values = Array.from({ length: 100 }, (_, i) => i + 1);
        assert.equal(percentile(values, 0.95), 95);
        assert.equal(percentile([3, 1, 2], 0.95), 3);
        assert.equal(percentile([], 0.95), null);
    });
});

describe('idleVerdictOf', () => {
    it('is idle when CPU stays below the line, and on A1 shapes memory too', () => {
        assert.equal(idleVerdictOf({ cpuP95: 4, memoryP95: 50 }, 'VM.Standard.E2.1.Micro'), 'idle');
        assert.equal(idleVerdictOf({ cpuP95: 4, memoryP95: 50 }, 'VM.Standard.A1.Flex'), 'busy');
        assert.equal(idleVerdictOf({ cpuP95: 4, memoryP95: 10 }, 'VM.Standard.A1.Flex'), 'idle');
        assert.equal(idleVerdictOf({ cpuP95: 25, memoryP95: null }, 'VM.Standard.E2.1.Micro'), 'busy');
        assert.equal(idleVerdictOf({ cpuP95: null, memoryP95: null }, 'VM.Standard.A1.Flex'), 'unknown');
    });

    it('knows which shapes count memory', () => {
        assert.equal(memoryCounts('VM.Standard.A1.Flex'), true);
        assert.equal(memoryCounts('VM.Standard.E2.1.Micro'), false);
    });
});
