// The next stage a house of yours may be moved to by hand, and what still stands in the way (ADR 0046).
// Plain logic, so it can be tested without the page.
import type { Issue, MoveIssueRequest, PullRequest } from '../contract/index.js';

/** Approvals every open pull request needs before the work goes to Testing. */
export const APPROVALS_FOR_TESTING = 2;

export interface NextStep {
    to: MoveIssueRequest['to'];
    /** The button, such as "Move to Testing". */
    label: string;
    /** Why it cannot be done yet; null when it can. */
    blocked: string | null;
}

/**
 * To do goes to In progress. In progress has no button: opening a pull request moves it to Review.
 * Review goes to Testing once every open pull request has enough approvals. Testing goes to Staging
 * once you asked the tester; that the testing is done cannot be seen. Done comes with the release.
 */
export function nextStep(
    issue: Pick<Issue, 'owner' | 'status' | 'testerAskedAt'>,
    prs: Pick<PullRequest, 'mood' | 'reviewers'>[],
): NextStep | null {
    if (issue.owner !== 'me') return null;
    if (issue.status === 'todo') return { to: 'progress', label: 'Move to In progress', blocked: null };
    if (issue.status === 'review') {
        const open = prs.filter(pr => pr.mood !== 'merged');
        const least = Math.min(...open.map(pr => pr.reviewers.filter(r => r.state === 'approved').length));
        const blocked = !prs.length
            ? 'No pull request of it is in the village yet.'
            : open.length && least < APPROVALS_FOR_TESTING
              ? `Needs ${APPROVALS_FOR_TESTING} approvals, ${least} so far.`
              : null;
        return { to: 'acc', label: 'Move to Testing', blocked };
    }
    if (issue.status === 'acc') {
        return { to: 'staging', label: 'Move to Staging', blocked: issue.testerAskedAt ? null : 'Ask the tester first.' };
    }
    return null;
}
