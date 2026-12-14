import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bundleName, withIssue } from './bundle.js';

describe('bundles', () => {
    it('tidies a name and refuses an empty or long one', () => {
        assert.equal(bundleName('  Spray   Pay '), 'Spray Pay');
        assert.equal(bundleName('   '), null);
        assert.equal(bundleName('x'.repeat(41)), null);
        assert.equal(bundleName(7), null);
    });

    it('puts an issue in once, finds the bundle whatever its case, and drops it when empty', () => {
        let bundles = withIssue({}, 'SprayPay', 'CAM-1', true);
        bundles = withIssue(bundles, 'spraypay', 'CAM-2', true);
        bundles = withIssue(bundles, 'SprayPay', 'CAM-1', true);
        assert.deepEqual(bundles, { SprayPay: ['CAM-2', 'CAM-1'] });
        bundles = withIssue(bundles, 'SprayPay', 'CAM-2', false);
        bundles = withIssue(bundles, 'SprayPay', 'CAM-1', false);
        assert.deepEqual(bundles, {});
    });
});
