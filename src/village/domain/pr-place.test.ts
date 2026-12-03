import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LEAVING_FOR, placeOf } from './pr-place.js';

const now = Date.parse('2026-12-02T12:00:00Z');
const sprintStart = Date.parse('2026-11-25T08:00:00Z');
const pr = (over: Partial<Parameters<typeof placeOf>[0]>): Parameters<typeof placeOf>[0] => ({
    relation: 'mine',
    myReview: null,
    mergedAt: null,
    ...over,
});

describe('placeOf', () => {
    it('keeps your open PR at its house', () => {
        assert.equal(placeOf(pr({}), sprintStart, now), 'house');
    });

    it('puts a review request in the shelter', () => {
        assert.equal(placeOf(pr({ relation: 'reviewRequested' }), sprintStart, now), 'shelter');
    });

    it('keeps a PR you reviewed without approving in the shelter', () => {
        const myReview = { state: 'changesRequested' as const, at: '2026-12-02T10:00:00Z' };
        assert.equal(placeOf(pr({ relation: 'reviewedByMe', myReview }), sprintStart, now), 'shelter');
        assert.equal(placeOf(pr({ relation: 'reviewedByMe' }), sprintStart, now), 'shelter');
    });

    it('lets a PR you approved leave for a day, then it is gone', () => {
        const approvedAt = (ms: number) => ({ state: 'approved' as const, at: new Date(now - ms).toISOString() });
        assert.equal(placeOf(pr({ relation: 'reviewedByMe', myReview: approvedAt(3600_000) }), sprintStart, now), 'leaving');
        assert.equal(placeOf(pr({ relation: 'reviewedByMe', myReview: approvedAt(LEAVING_FOR + 1) }), sprintStart, now), null);
        assert.equal(placeOf(pr({ relation: 'reviewedByMe', myReview: { state: 'approved', at: null } }), sprintStart, now), null);
    });

    it('keeps your PR merged this sprint at its house, and an older one nowhere', () => {
        assert.equal(placeOf(pr({ relation: 'recentlyMerged', mergedAt: '2026-11-26T09:00:00Z' }), sprintStart, now), 'house');
        assert.equal(placeOf(pr({ relation: 'recentlyMerged', mergedAt: '2026-11-20T09:00:00Z' }), sprintStart, now), null);
    });

    it('keeps every merged PR at its house when there is no sprint', () => {
        assert.equal(placeOf(pr({ relation: 'recentlyMerged', mergedAt: '2026-11-20T09:00:00Z' }), null, now), 'house');
    });
});
