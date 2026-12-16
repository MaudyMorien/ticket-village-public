// The one thing every context shares: the key that ties a work item, a pull request and a helper together.

/** A Jira issue key such as `CAM-1234`, always upper case. Only made by the functions below. */
export type IssueKey = string & { readonly __brand: 'IssueKey' };

const ANYWHERE = /\b([A-Z][A-Z0-9]+-\d+)\b/i;
const EXACT = /^[A-Z][A-Z0-9]+-\d+$/;

/** The first issue key in a text (a branch, a title, a message), or null. */
export function findIssueKey(text: string | null | undefined): IssueKey | null {
    const found = (text ?? '').match(ANYWHERE)?.[1];
    return found ? (found.toUpperCase() as IssueKey) : null;
}

const EVERY = /\b[A-Z][A-Z0-9]+-\d+\b/g;

/** Every issue key in a text written in capitals, as Jira writes them, each once, in order. */
export function findIssueKeys(text: string | null | undefined): IssueKey[] {
    return [...new Set((text ?? '').match(EVERY) ?? [])] as IssueKey[];
}

/** A text that is exactly one issue key, or null when it is anything else. */
export function parseIssueKey(text: string | null | undefined): IssueKey | null {
    const candidate = (text ?? '').trim().toUpperCase();
    return EXACT.test(candidate) ? (candidate as IssueKey) : null;
}
