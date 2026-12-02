import type { Clock } from '../../shared-kernel/clock.js';
import type { PullRequest } from '../domain/pull-request.js';
import type { PullRequestSource } from './pull-request-source.js';

export interface ListPullRequestsSettings {
    repos: string[];
    /** How far back merged pull requests stay in the yard. */
    mergedDays: number;
}

export interface PullRequestsResult {
    /** False when any repository could not be read; the others still come back. */
    ok: boolean;
    error: string | null;
    /** False when no repositories are set up. */
    configured: boolean;
    pullRequests: PullRequest[];
}

const DAY = 24 * 3600 * 1000;

/** Pull requests across the configured repositories. Never throws. */
export class ListPullRequests {
    private readonly source: PullRequestSource;
    private readonly settings: ListPullRequestsSettings;
    private readonly clock: Clock;

    constructor(source: PullRequestSource, settings: ListPullRequestsSettings, clock: Clock) {
        this.source = source;
        this.settings = settings;
        this.clock = clock;
    }

    async execute(): Promise<PullRequestsResult> {
        const { repos, mergedDays } = this.settings;
        if (!repos.length) {
            return { ok: false, error: 'No repositories configured. Fill in GITHUB_REPOS in .env.', configured: false, pullRequests: [] };
        }
        const since = new Date(this.clock.now() - mergedDays * DAY);
        const results = await Promise.allSettled(repos.map(repo => this.source.listForRepo(repo, since)));
        const errors: string[] = [];
        const pullRequests: PullRequest[] = [];
        results.forEach((result, i) => {
            if (result.status === 'fulfilled') {
                pullRequests.push(...result.value);
            } else {
                const reason: unknown = result.reason;
                errors.push(`${repos[i]}: ${reason instanceof Error ? reason.message : String(reason)}`);
            }
        });
        // Asked to review again: it waits for you, whatever you said before.
        const asked = new Set(pullRequests.filter(pr => pr.relation === 'reviewRequested').map(pr => `${pr.repo}#${pr.number}`));
        const unique = pullRequests.filter(pr => pr.relation !== 'reviewedByMe' || !asked.has(`${pr.repo}#${pr.number}`));
        return { ok: errors.length === 0, error: errors.join(' · ') || null, configured: true, pullRequests: unique };
    }
}
