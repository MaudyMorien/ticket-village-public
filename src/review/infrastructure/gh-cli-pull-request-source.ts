import { execFile } from 'node:child_process';
import type { PullRequestSource } from '../application/pull-request-source.js';
import { type CheckOutcome, healthOf, type ReviewSignals } from '../domain/health-policy.js';
import { issueKeyOf, type PullRequest, type Relation, type Reviewer } from '../domain/pull-request.js';

/** Runs `gh` with these arguments and gives back its standard output. */
export type GhRunner = (args: string[]) => Promise<string>;

// The parts of `gh pr list --json ...` we read.
export interface GhPullRequest {
    number: number;
    title: string;
    headRefName?: string;
    url: string;
    reviewDecision?: string;
    mergeable?: string;
    statusCheckRollup?: { conclusion?: string; state?: string }[];
    updatedAt?: string;
    createdAt?: string;
    mergedAt?: string;
    isDraft?: boolean;
    author?: { login?: string; name?: string };
    reviewRequests?: { __typename?: string; login?: string; name?: string }[];
    latestReviews?: {
        author?: { login?: string; name?: string };
        authorAssociation?: string;
        state?: string;
        submittedAt?: string;
    }[];
}

const FAILED = ['FAILURE', 'ERROR', 'TIMED_OUT', 'CANCELLED', 'ACTION_REQUIRED', 'STARTUP_FAILURE'];
const PASSED = ['SUCCESS', 'NEUTRAL', 'SKIPPED'];

const QUERIES: Record<Relation, { filter: string[]; limit: number; fields: string }> = {
    mine: {
        filter: ['--author', '@me', '--state', 'open'],
        limit: 50,
        fields: 'number,title,headRefName,url,reviewDecision,mergeable,statusCheckRollup,updatedAt,createdAt,isDraft,author,reviewRequests,latestReviews',
    },
    reviewRequested: {
        filter: ['--search', 'review-requested:@me', '--state', 'open'],
        limit: 30,
        fields: 'number,title,headRefName,url,author,updatedAt,isDraft',
    },
    recentlyMerged: {
        // The date is added per call.
        filter: ['--author', '@me', '--state', 'merged'],
        limit: 30,
        fields: 'number,title,headRefName,url,updatedAt,mergedAt',
    },
};

/** The gh CLI, with the login you already have. */
export const runGh: GhRunner = args =>
    new Promise((resolve, reject) => {
        execFile('gh', args, { timeout: 20000, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => {
            if (err) {
                reject(new Error((stderr || err.message).trim().split('\n')[0]));
                return;
            }
            resolve(stdout);
        });
    });

/** Reads pull requests through the `gh` CLI, so it needs no token of its own. */
export class GhCliPullRequestSource implements PullRequestSource {
    private readonly run: GhRunner;

    constructor(run: GhRunner = runGh) {
        this.run = run;
    }

    async listForRepo(repo: string, mergedSince: Date): Promise<PullRequest[]> {
        const since = mergedSince.toISOString().slice(0, 10);
        const lists = await Promise.all(
            (Object.keys(QUERIES) as Relation[]).map(async relation => {
                const { filter, limit, fields } = QUERIES[relation];
                const extra = relation === 'recentlyMerged' ? ['--search', `merged:>=${since}`] : [];
                const out = await this.run(['pr', 'list', '--repo', repo, ...filter, ...extra, '--limit', String(limit), '--json', fields]);
                return (JSON.parse(out || '[]') as GhPullRequest[]).map(pr => toPullRequest(repo, pr, relation));
            }),
        );
        return lists.flat();
    }
}

function checkOutcome(check: { conclusion?: string; state?: string }): CheckOutcome {
    const result = check.conclusion || check.state || '';
    if (FAILED.includes(result)) return 'failed';
    if (PASSED.includes(result)) return 'passed';
    return 'pending';
}

/** What gh says about a pull request, in the words of the health policy. */
export function signalsOf(pr: GhPullRequest): ReviewSignals {
    return {
        checks: (pr.statusCheckRollup ?? []).map(checkOutcome),
        conflicting: pr.mergeable === 'CONFLICTING',
        decision: pr.reviewDecision === 'APPROVED' ? 'approved' : pr.reviewDecision === 'CHANGES_REQUESTED' ? 'changesRequested' : null,
    };
}

export function toPullRequest(repo: string, pr: GhPullRequest, relation: Relation): PullRequest {
    const login = pr.author?.login;
    return {
        repo,
        number: pr.number,
        title: pr.title,
        url: pr.url,
        issueKey: issueKeyOf(pr.headRefName, pr.title),
        draft: Boolean(pr.isDraft),
        updatedAt: pr.updatedAt ?? null,
        createdAt: pr.createdAt ?? null,
        mergedAt: pr.mergedAt ?? null,
        author: relation === 'reviewRequested' && login ? { login, name: pr.author?.name || login } : null,
        relation,
        health: healthOf(relation, signalsOf(pr)),
        reviewers: relation === 'mine' ? reviewersOf(pr) : [],
    };
}

const REVIEW_STATES: Record<string, Reviewer['state']> = {
    APPROVED: 'approved',
    CHANGES_REQUESTED: 'changesRequested',
    COMMENTED: 'commented',
};

/**
 * Who reviews a pull request of yours: people asked (teams left out) and the last review of each
 * person, not yours. Someone asked again counts as asked, whatever they said before. A review by someone
 * without a role in the repository is left out: that is a bot, such as Claude's code review.
 */
export function reviewersOf(pr: GhPullRequest): Reviewer[] {
    const me = pr.author?.login;
    const asked: Reviewer[] = (pr.reviewRequests ?? []).flatMap(r =>
        r.__typename !== 'Team' && r.login ? [{ login: r.login, name: r.name || r.login, state: 'requested' as const, at: null }] : [],
    );
    const askedLogins = new Set(asked.map(r => r.login));
    const reviewed: Reviewer[] = (pr.latestReviews ?? []).flatMap(r => {
        const login = r.author?.login;
        const state = REVIEW_STATES[r.state ?? ''];
        if (!login || !state || login === me || askedLogins.has(login) || r.authorAssociation === 'NONE') return [];
        return [{ login, name: r.author?.name || login, state, at: r.submittedAt ?? null }];
    });
    return [...asked, ...reviewed];
}
