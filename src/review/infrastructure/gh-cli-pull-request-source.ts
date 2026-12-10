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
        fields: 'number,title,headRefName,url,author,updatedAt,createdAt,isDraft',
    },
    reviewedByMe: {
        // Open pull requests you reviewed; one you are asked to review again also comes back as reviewRequested.
        filter: ['--search', 'reviewed-by:@me', '--state', 'open'],
        limit: 30,
        fields: 'number,title,headRefName,url,author,updatedAt,createdAt,isDraft,latestReviews',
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
const REVIEW_RELATIONS = new Set<Relation>(['reviewRequested', 'reviewedByMe']);

export class GhCliPullRequestSource implements PullRequestSource {
    private readonly run: GhRunner;
    private login: Promise<string> | null = null;

    constructor(run: GhRunner = runGh) {
        this.run = run;
    }

    /** Your GitHub login, asked once: to find your own review among the latest reviews. */
    private me(): Promise<string> {
        this.login ??= this.run(['api', 'user', '--jq', '.login']).then(
            out => out.trim(),
            err => {
                this.login = null;
                throw err;
            },
        );
        return this.login;
    }

    async listForRepo(repo: string, mergedSince: Date): Promise<PullRequest[]> {
        const since = mergedSince.toISOString().slice(0, 10);
        const me = await this.me();
        const lists = await Promise.all(
            (Object.keys(QUERIES) as Relation[]).map(async relation => {
                const { filter, limit, fields } = QUERIES[relation];
                const extra = relation === 'recentlyMerged' ? ['--search', `merged:>=${since}`] : [];
                const out = await this.run(['pr', 'list', '--repo', repo, ...filter, ...extra, '--limit', String(limit), '--json', fields]);
                const prs = JSON.parse(out || '[]') as GhPullRequest[];
                // A team review request can include you on your own pull request: that one is a pet, not a shelter animal.
                const others = REVIEW_RELATIONS.has(relation) ? prs.filter(pr => !me || pr.author?.login !== me) : prs;
                return others.map(pr => toPullRequest(repo, pr, relation, me));
            }),
        );
        const all = lists.flat();
        const waiting = all.filter(pr => pr.relation === 'reviewRequested');
        if (!waiting.length) return all;
        const asked = await this.askedAt(repo, me);
        return all.map(pr => (pr.relation === 'reviewRequested' ? { ...pr, requestedAt: asked.get(pr.number) ?? null } : pr));
    }

    /**
     * When your review was last asked on each open pull request waiting for you: a request to you by name, or
     * else to a team (ADR 0055). `gh pr list` does not say; the timeline does. Empty when it cannot be read.
     */
    private async askedAt(repo: string, me: string): Promise<Map<number, string>> {
        try {
            const out = await this.run([
                'api',
                'graphql',
                '-f',
                `q=repo:${repo} is:pr is:open review-requested:@me`,
                '-f',
                `query=${ASKED_QUERY}`,
            ]);
            return askedTimes(JSON.parse(out || '{}') as AskedAnswer, me);
        } catch {
            return new Map();
        }
    }
}

const ASKED_QUERY =
    'query($q:String!){search(query:$q,type:ISSUE,first:50){nodes{... on PullRequest{number timelineItems(itemTypes:[REVIEW_REQUESTED_EVENT],last:20){nodes{... on ReviewRequestedEvent{createdAt requestedReviewer{__typename ... on User{login}}}}}}}}}';

export interface AskedAnswer {
    data?: {
        search?: {
            nodes?: {
                number?: number;
                timelineItems?: { nodes?: { createdAt?: string; requestedReviewer?: { __typename?: string; login?: string } | null }[] };
            }[];
        };
    };
}

/** Per pull request the last time you were asked by name, or else the last time a team was. */
export function askedTimes(answer: AskedAnswer, me: string): Map<number, string> {
    const times = new Map<number, string>();
    for (const pr of answer.data?.search?.nodes ?? []) {
        if (pr.number === undefined) continue;
        const events = pr.timelineItems?.nodes ?? [];
        const last = (pick: (e: (typeof events)[number]) => boolean): string | undefined =>
            events.filter(e => e.createdAt && pick(e)).at(-1)?.createdAt;
        const at =
            last(e => e.requestedReviewer?.__typename === 'User' && e.requestedReviewer.login === me) ??
            last(e => e.requestedReviewer?.__typename === 'Team');
        if (at) times.set(pr.number, at);
    }
    return times;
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

export function toPullRequest(repo: string, pr: GhPullRequest, relation: Relation, me = ''): PullRequest {
    const login = pr.author?.login;
    const others = relation === 'reviewRequested' || relation === 'reviewedByMe';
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
        author: others && login ? { login, name: pr.author?.name || login } : null,
        relation,
        health: healthOf(relation, signalsOf(pr)),
        reviewers: relation === 'mine' ? reviewersOf(pr) : [],
        myReview: relation === 'reviewedByMe' ? myReviewOf(pr, me) : null,
    };
}

/** Your own latest review of someone else's pull request. */
export function myReviewOf(pr: GhPullRequest, me: string): PullRequest['myReview'] {
    const mine = (pr.latestReviews ?? []).find(r => r.author?.login === me);
    const state = REVIEW_STATES[mine?.state ?? ''];
    return mine && state ? { state, at: mine.submittedAt ?? null } : null;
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
