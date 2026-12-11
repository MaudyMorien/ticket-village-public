import type { PullRequest } from '../domain/pull-request.js';

/** Port: where pull requests come from. Throws when it cannot read a repository. */
export interface PullRequestSource {
    /**
     * Your open pull requests, the ones waiting for your review, open ones you already reviewed, and yours
     * merged since `mergedSince`.
     */
    listForRepo(repo: string, mergedSince: Date): Promise<PullRequest[]>;
    /**
     * The same for all repositories in one go, when the source can (ADR 0062). Throws when it cannot; the
     * caller then reads them one by one.
     */
    listForRepos?(repos: string[], mergedSince: Date): Promise<PullRequest[]>;
}
