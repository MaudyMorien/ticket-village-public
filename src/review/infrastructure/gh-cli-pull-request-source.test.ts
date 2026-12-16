import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    askedTimes,
    GhCliPullRequestSource,
    type GhPullRequest,
    myReviewOf,
    pullRequestsOf,
    reviewersOf,
    signalsOf,
    toPullRequest,
    type TogetherAnswer,
} from './gh-cli-pull-request-source.js';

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
    it('waits for the review again once everyone who asked for changes is asked again', () => {
        const review = (login: string, state: string) => ({ author: { login }, state, authorAssociation: 'MEMBER' });
        const asked = (login: string) => ({ __typename: 'User', login });
        const changes: GhPullRequest = {
            ...mine,
            author: { login: 'me', name: '' },
            reviewDecision: 'CHANGES_REQUESTED',
            latestReviews: [review('sam', 'CHANGES_REQUESTED'), review('alex', 'CHANGES_REQUESTED'), review('dana', 'APPROVED')],
            reviewRequests: [asked('sam')],
        };
        assert.equal(signalsOf(changes).decision, 'changesRequested', 'alex was not asked again');
        assert.equal(signalsOf({ ...changes, reviewRequests: [asked('sam'), asked('alex')] }).decision, null);
        assert.equal(signalsOf({ ...changes, latestReviews: [], reviewRequests: [] }).decision, 'changesRequested');
        // GitHub drops the review of someone asked again from the latest reviews.
        assert.equal(
            signalsOf({ ...changes, latestReviews: [review('dana', 'APPROVED')], reviewRequests: [asked('alex')] }).decision,
            null,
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
            myReview: null,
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
    it('asks gh for the four lists and merges them', async () => {
        const calls: string[][] = [];
        const reviewed = {
            ...toReview,
            number: 2710,
            latestReviews: [{ author: { login: 'me' }, state: 'APPROVED', submittedAt: '2026-12-01T09:00:00Z' }],
        };
        const run = async (args: string[]) => {
            calls.push(args);
            if (args[1] === 'graphql') {
                return JSON.stringify({
                    data: {
                        search: {
                            nodes: [
                                {
                                    number: 2700,
                                    timelineItems: {
                                        nodes: [
                                            { createdAt: '2026-12-02T08:00:00Z', requestedReviewer: { __typename: 'User', login: 'me' } },
                                        ],
                                    },
                                },
                            ],
                        },
                    },
                });
            }
            if (args[0] === 'api') return 'me\n';
            if (args.includes('user-review-requested:@me')) return JSON.stringify([toReview, { ...mine, author: { login: 'me' } }]);
            if (args.includes('reviewed-by:@me')) return JSON.stringify([reviewed]);
            if (args.includes('merged')) return JSON.stringify([{ ...mine, number: 2600 }]);
            return JSON.stringify([mine]);
        };
        const prs = await new GhCliPullRequestSource(run).listForRepo('o/admin', new Date('2026-11-17T12:00:00Z'));
        assert.deepEqual(
            prs.map(pr => [pr.number, pr.relation, pr.health]),
            [
                [2668, 'mine', 'approved'],
                [2700, 'reviewRequested', 'waiting'],
                [2710, 'reviewedByMe', 'waiting'],
                [2600, 'recentlyMerged', 'merged'],
            ],
        );
        assert.deepEqual(prs.find(pr => pr.number === 2710)?.myReview, { state: 'approved', at: '2026-12-01T09:00:00Z' });
        const lists = calls.filter(args => args[0] !== 'api');
        assert.equal(calls.length - lists.length, 2);
        assert.equal(prs.find(pr => pr.number === 2700)?.requestedAt, '2026-12-02T08:00:00Z');
        assert.equal(prs.find(pr => pr.number === 2710)?.requestedAt, undefined);
        assert.ok(lists.every(args => args.slice(0, 4).join(' ') === 'pr list --repo o/admin'));
        assert.ok(calls.some(args => args.includes('merged:>=2026-11-17')));
    });

    it('fails with what gh said', async () => {
        const run = async () => {
            throw new Error('gh: To get started with GitHub CLI, please run: gh auth login');
        };
        await assert.rejects(new GhCliPullRequestSource(run).listForRepo('o/admin', new Date()), /gh auth login/);
    });
});

describe('myReviewOf', () => {
    const reviewed = (reviews: GhPullRequest['latestReviews']): GhPullRequest => ({ ...toReview, latestReviews: reviews });

    it('finds your own latest review among the others', () => {
        const pr = reviewed([
            { author: { login: 'someone' }, state: 'APPROVED', submittedAt: '2026-12-01T08:00:00Z' },
            { author: { login: 'me' }, state: 'CHANGES_REQUESTED', submittedAt: '2026-12-01T09:00:00Z' },
        ]);
        assert.deepEqual(myReviewOf(pr, 'me'), { state: 'changesRequested', at: '2026-12-01T09:00:00Z' });
    });
    it('gives null when you did not review, or the state is unknown', () => {
        assert.equal(myReviewOf(reviewed([{ author: { login: 'someone' }, state: 'APPROVED' }]), 'me'), null);
        assert.equal(myReviewOf(reviewed([{ author: { login: 'me' }, state: 'DISMISSED' }]), 'me'), null);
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

describe('askedTimes', () => {
    const event = (createdAt: string, __typename: string, login?: string) => ({ createdAt, requestedReviewer: { __typename, login } });

    it('takes the last request to you by name, else the last to a team, and skips pull requests without one', () => {
        const times = askedTimes(
            {
                data: {
                    search: {
                        nodes: [
                            {
                                number: 1,
                                timelineItems: {
                                    nodes: [
                                        event('2026-12-01T08:00:00Z', 'User', 'me'),
                                        event('2026-12-03T08:00:00Z', 'Team'),
                                        event('2026-12-05T08:00:00Z', 'User', 'me'),
                                    ],
                                },
                            },
                            {
                                number: 2,
                                timelineItems: {
                                    nodes: [event('2026-12-02T08:00:00Z', 'Team'), event('2026-12-04T08:00:00Z', 'User', 'someone')],
                                },
                            },
                            { number: 3, timelineItems: { nodes: [] } },
                        ],
                    },
                },
            },
            'me',
        );
        assert.deepEqual(
            [...times],
            [
                [1, '2026-12-05T08:00:00Z'],
                [2, '2026-12-02T08:00:00Z'],
            ],
        );
    });
});

describe('pullRequestsOf', () => {
    const base = { title: 'CAM-1 A change', headRefName: 'feature/CAM-1', url: 'u', isDraft: false, updatedAt: 'x', createdAt: 'y' };
    const answer: TogetherAnswer = {
        data: {
            mine: {
                nodes: [
                    {
                        ...base,
                        number: 1,
                        repository: { nameWithOwner: 'Org/Cat' },
                        author: { login: 'me' },
                        reviewDecision: 'APPROVED',
                        mergeable: 'MERGEABLE',
                        commits: {
                            nodes: [
                                {
                                    commit: {
                                        statusCheckRollup: { contexts: { nodes: [{ conclusion: 'FAILURE' }, { state: 'SUCCESS' }] } },
                                    },
                                },
                            ],
                        },
                        reviewRequests: {
                            nodes: [{ requestedReviewer: { __typename: 'User', login: 'ann', name: 'Ann' } }, { requestedReviewer: null }],
                        },
                        latestReviews: {
                            nodes: [
                                { author: { login: 'bob', name: 'Bob' }, authorAssociation: 'MEMBER', state: 'APPROVED', submittedAt: 'z' },
                            ],
                        },
                    },
                    { ...base, number: 9, repository: { nameWithOwner: 'other/repo' } },
                ],
            },
            asked: {
                nodes: [
                    {
                        ...base,
                        number: 2,
                        repository: { nameWithOwner: 'org/cat' },
                        author: { login: 'ann' },
                        timelineItems: {
                            nodes: [{ createdAt: '2026-12-01T10:00:00Z', requestedReviewer: { __typename: 'User', login: 'me' } }],
                        },
                    },
                    { ...base, number: 3, repository: { nameWithOwner: 'org/cat' }, author: { login: 'me' } },
                ],
            },
            reviewed: { nodes: [] },
            merged: { nodes: [{ ...base, number: 4, repository: { nameWithOwner: 'org/cat' }, mergedAt: '2026-12-02' }] },
        },
    };

    it('reads the four lists of every repository, in the spelling of the settings', () => {
        const prs = pullRequestsOf(answer, ['org/cat'], 'me');
        assert.deepEqual(
            prs.map(p => [p.repo, p.number, p.relation]),
            [
                ['org/cat', 1, 'mine'],
                ['org/cat', 2, 'reviewRequested'],
                ['org/cat', 4, 'recentlyMerged'],
            ],
        );
        const [mine, asked] = prs;
        assert.equal(mine?.health, 'ciFailing');
        assert.equal(mine?.issueKey, 'CAM-1');
        assert.deepEqual(
            mine?.reviewers.map(r => [r.login, r.name, r.state]),
            [
                ['ann', 'Ann', 'requested'],
                ['bob', 'Bob', 'approved'],
            ],
        );
        assert.equal(asked?.requestedAt, '2026-12-01T10:00:00Z');
    });

    it('fails when GitHub gave errors and no data', () => {
        assert.throws(() => pullRequestsOf({ errors: [{ message: 'Bad credentials' }] }, ['org/cat'], 'me'), /Bad credentials/);
    });
});
