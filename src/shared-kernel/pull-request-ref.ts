// A pull request by its repository and number: what ties a helper to the animal of that pull request.

export interface PullRequestRef {
    /** `owner/name`, as GitHub writes it. */
    repo: string;
    num: number;
}

// A link (github.com/owner/name/pull/12), or how Claude Code names one (owner/name PR #12, owner/name#12).
const LINK = /github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)/i;
const NAMED = /\b([\w.-]+\/[\w.-]+?)(?:\s+PR\s+#|#)(\d+)\b/i;

/** The first pull request a text points at, or null. */
export function findPullRequest(text: string | null | undefined): PullRequestRef | null {
    const found = (text ?? '').match(LINK) ?? (text ?? '').match(NAMED);
    return found?.[1] && found[2] ? { repo: found[1], num: Number(found[2]) } : null;
}

/** Whether two references point at the same pull request; GitHub names are not case sensitive. */
export const samePullRequest = (a: PullRequestRef | null | undefined, b: PullRequestRef | null | undefined): boolean =>
    !!a && !!b && a.num === b.num && a.repo.toLowerCase() === b.repo.toLowerCase();
