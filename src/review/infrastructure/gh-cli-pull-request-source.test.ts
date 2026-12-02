import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GhCliPullRequestSource, type GhPullRequest, reviewersOf, signalsOf, toPullRequest } from './gh-cli-pull-request-source.js';

// Shaped like `gh pr list --json ...` output, trimmed.
const mine: GhPullRequest = {
    number: 2668,
    title: 'CAM-9670 Verify the SprayPay payment status server-side',
    headRefName: 'feature/CAM-9670',
    url: 'https://github.com/o/admin/pull/2668',
    reviewDecision: 'APPROVED',
    mergeable: 'MERGEABLE',
    statusCheckRollup: [{ conclusion: 'SUCCESS' }, { state: 'PENDING' }],
    updatedAt: '2026-11-30T10:00:00Z',
    isDraft: false,
};
const toReview: GhPullRequest = {
    number: 2700,
    title: 'Something else',
    headRefName: 'feature/CAM-9800',
    url: 'https://github.com/o/admin/pull/2700',
    author: { login: 'colleague', name: '' },
    updatedAt: '2026-11-29T10:00:00Z',
    isDraft: true,
};

describe('signalsOf', () => {
    it('reads checks, conflicts and the review decision', () => {
        assert.deepEqual(
            signalsOf({ ...mine, mergeable: 'CONFLICTING', statusCheckRollup: [{ conclusion: 'TIMED_OUT' }, { conclusion: 'SKIPPED' }] }),
            {
                checks: ['failed', 'passed'],
                conflicting: true,
                decision: 'approved',
            },
        );
    });
});

describe('toPullRequest', () => {
    it('translates your own pull request with its health', () => {
        assert.deepEqual(toPullRequest('o/admin', mine, 'mine'), {
            repo: 'o/admin',
            number: 2668,
            title: 'CAM-9670 Verify the SprayPay payment status server-side',
            url: 'https://github.com/o/admin/pull/2668',
            issueKey: 'CAM-9670',
            draft: false,
            updatedAt: '2026-11-30T10:00:00Z',
            createdAt: null,
            mergedAt: null,
            author: null,
            relation: 'mine',
            health: 'approved',
            reviewers: [],
        });
    });
    it('keeps who asked for your review, with the login as name when there is none', () => {
        const pr = toPullRequest('o/admin', toReview, 'reviewRequested');
        assert.deepEqual(pr.author, { login: 'colleague', name: 'colleague' });
        assert.equal(pr.health, 'waiting');
        assert.equal(pr.draft, true);
    });
});

describe('GhCliPullRequestSource', () => {
    it('asks gh for the three lists and merges them', async () => {
        const calls: string[][] = [];
        const run = async (args: string[]) => {
            calls.push(args);
            if (args.includes('review-requested:@me')) return JSON.stringify([toReview]);
            if (args.includes('merged')) return JSON.stringify([{ ...mine, number: 2600 }]);
            return JSON.stringify([mine]);
        };
        const prs = await new GhCliPullRequestSource(run).listForRepo('o/admin', new Date('2026-11-17T12:00:00Z'));
        assert.deepEqual(
            prs.map(pr => [pr.number, pr.relation, pr.health]),
            [
                [2668, 'mine', 'approved'],
                [2700, 'reviewRequested', 'waiting'],
                [2600, 'recentlyMerged', 'merged'],
            ],
        );
        assert.ok(calls.every(args => args.slice(0, 4).join(' ') === 'pr list --repo o/admin'));
        assert.ok(calls.some(args => args.includes('merged:>=2026-11-17')));
    });

    it('fails with what gh said', async () => {
        const run = async () => {
            throw new Error('gh: To get started with GitHub CLI, please run: gh auth login');
        };
        await assert.rejects(new GhCliPullRequestSource(run).listForRepo('o/admin', new Date()), /gh auth login/);
    });
});

describe('reviewersOf', () => {
    it("gives the people asked and the last review of everyone else, not your own nor a bot's", () => {
        assert.deepEqual(
            reviewersOf({
                number: 1,
                title: 'x',
                url: 'u',
                author: { login: 'me' },
                reviewRequests: [
                    { __typename: 'User', login: 'alex', name: 'Alex' },
                    { __typename: 'Team', name: 'backend' },
                ],
                latestReviews: [
                    { author: { login: 'sam', name: 'Sam' }, state: 'APPROVED', submittedAt: '2026-12-01T10:00:00Z' },
                    { author: { login: 'alex' }, state: 'COMMENTED', submittedAt: '2026-11-20T10:00:00Z' },
                    { author: { login: 'me' }, state: 'COMMENTED', submittedAt: '2026-12-01T11:00:00Z' },
                    { author: { login: 'old' }, state: 'DISMISSED', submittedAt: '2026-11-01T11:00:00Z' },
                    { author: { login: 'claude' }, authorAssociation: 'NONE', state: 'COMMENTED', submittedAt: '2026-12-01T12:00:00Z' },
                ],
            }),
            [
                { login: 'alex', name: 'Alex', state: 'requested', at: null },
                { login: 'sam', name: 'Sam', state: 'approved', at: '2026-12-01T10:00:00Z' },
            ],
        );
    });
});
