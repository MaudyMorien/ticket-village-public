import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Bundles, FinishedBundle } from '../domain/bundle.js';
import { BundleIssues } from './bundle-issues.js';

describe('BundleIssues.finish', () => {
    it('takes the bundle away and keeps it first among the finished ones, once by name', () => {
        let bundles: Bundles = { SprayPay: ['CAM-1', 'CAM-2'], Other: ['CAM-3'] };
        let finished: FinishedBundle[] = [{ name: 'SprayPay', keys: ['CAM-9'], finishedAt: '2026-01-01T00:00:00.000Z' }];
        const issues = new BundleIssues(
            { all: () => bundles, save: b => void (bundles = b), finished: () => finished, saveFinished: f => void (finished = f) },
            { now: () => Date.parse('2026-12-21T10:00:00Z') },
        );
        assert.equal(issues.finish('spraypay'), true);
        assert.deepEqual(bundles, { Other: ['CAM-3'] });
        assert.deepEqual(finished, [{ name: 'SprayPay', keys: ['CAM-1', 'CAM-2'], finishedAt: '2026-12-21T10:00:00.000Z' }]);
        assert.equal(issues.finish('Nothing'), false);
    });
});
