import type { PullRequest } from '../domain/pull-request.js';

/** Port: where pull requests come from. Throws when it cannot read a repository. */
export interface PullRequestSource {
    /** Your open pull requests, the ones waiting for your review, and yours merged since `mergedSince`. */
    listForRepo(repo: string, mergedSince: Date): Promise<PullRequest[]>;
}
