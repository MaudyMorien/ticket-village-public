import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { healthOf, isStormy } from './acceptance.js';

describe('acceptance weather', () => {
    it('storms when Redis is nine tenths full', () => {
        assert.equal(isStormy({ consumers: 1, redis: { used: 95, max: 100 } }), true);
        assert.equal(isStormy({ consumers: 1, redis: { used: 65, max: 100 } }), false);
        assert.equal(isStormy({ consumers: 1, redis: { used: 95, max: 0 } }), false);
    });
    it('takes a server error as broken, no answer as slow and the rest as up', () => {
        assert.equal(healthOf(500), 'broken');
        assert.equal(healthOf(503), 'broken');
        assert.equal(healthOf(null), 'slow');
        assert.equal(healthOf(302), 'up');
        assert.equal(healthOf(404), 'up');
    });
});
