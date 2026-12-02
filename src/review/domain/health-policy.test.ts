import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { healthOf, NO_SIGNALS } from './health-policy.js';

describe('healthOf your own pull request', () => {
    const health = (signals: Partial<typeof NO_SIGNALS>) => healthOf('mine', { ...NO_SIGNALS, ...signals });

    it('is failing CI when a check failed, even when approved', () => {
        assert.equal(health({ decision: 'approved', checks: ['passed', 'failed'] }), 'ciFailing');
    });
    it('is a conflict before anything the reviewers said', () => {
        assert.equal(health({ conflicting: true, decision: 'changesRequested' }), 'conflict');
    });
    it('follows the review decision', () => {
        assert.equal(health({ decision: 'changesRequested' }), 'changesRequested');
        assert.equal(health({ decision: 'approved', checks: ['passed', 'pending'] }), 'approved');
    });
    it('waits for review otherwise', () => {
        assert.equal(health({}), 'waiting');
    });
});

describe('healthOf other pull requests', () => {
    it('is merged once merged', () => {
        assert.equal(healthOf('recentlyMerged', { ...NO_SIGNALS, checks: ['failed'] }), 'merged');
    });
    it('waits for you when you are asked to review', () => {
        assert.equal(healthOf('reviewRequested', { ...NO_SIGNALS, conflicting: true }), 'waiting');
    });
});
