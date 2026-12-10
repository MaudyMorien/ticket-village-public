import { findIssueKey, type IssueKey } from '../../shared-kernel/issue-key.js';
import type { Health } from './health-policy.js';

/** How a pull request relates to you: it decides where it lives in the village. */
export type Relation = 'mine' | 'reviewRequested' | 'reviewedByMe' | 'recentlyMerged';

export interface Author {
    login: string;
    name: string;
}

/** Someone asked to review a pull request of yours, or who did. */
export interface Reviewer extends Author {
    state: 'requested' | 'approved' | 'changesRequested' | 'commented';
    /** When the review was given; null for a request that waits. */
    at: string | null;
}

/** A GitHub pull request. Your own are pets, other people's waiting for you are farm animals. */
export interface PullRequest {
    /** `owner/name`. */
    repo: string;
    number: number;
    title: string;
    url: string;
    issueKey: IssueKey | null;
    draft: boolean;
    updatedAt: string | null;
    /** Known for your own open pull requests. */
    createdAt: string | null;
    /** Known for merged pull requests. */
    mergedAt: string | null;
    /** Only known for other people's pull requests; yours are yours. */
    author: Author | null;
    relation: Relation;
    health: Health;
    /** Known for your own open pull requests. */
    reviewers: Reviewer[];
    /** When your review was last asked, for someone else's pull request waiting for you (ADR 0055). */
    requestedAt?: string | null;
    /** Your own last review, for someone else's pull request you reviewed; null otherwise. */
    myReview: { state: Reviewer['state']; at: string | null } | null;
}

/** The issue key in the branch name, or else in the title. The branch wins: titles get edited. */
export const issueKeyOf = (branch: string | undefined, title: string | undefined): IssueKey | null =>
    findIssueKey(branch) ?? findIssueKey(title);
