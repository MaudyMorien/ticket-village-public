import type { IssueKey } from '../../shared-kernel/issue-key.js';

/** A work item that moved on the board: the status names as Jira shows them. */
export interface StatusMove {
    key: IssueKey;
    title: string;
    from: string;
    to: string;
    /** When it moved, as an ISO date. */
    at: string;
}
