import type { IssueKey } from '../../shared-kernel/issue-key.js';

/** Port: where a comment on a work item is placed, in your own name. Throws with what went wrong. */
export interface WorkItemCommenter {
    comment(key: IssueKey, text: string): Promise<void>;
}

export const COMMENT_MAX = 20_000;

/**
 * A helper places a comment you agreed to, through the village and your own Jira token, so Jira shows it as
 * yours and not as written through an app (ADR 0053).
 */
export class CommentOnWorkItem {
    private readonly commenter: WorkItemCommenter;

    constructor(commenter: WorkItemCommenter) {
        this.commenter = commenter;
    }

    /** Refuses an empty or too long comment before Jira sees it. */
    async execute(key: IssueKey, text: string): Promise<void> {
        const body = text.replace(/\r\n/g, '\n').trim();
        if (!body) throw new RangeError('A comment needs some text.');
        if (body.length > COMMENT_MAX) throw new RangeError(`A comment has at most ${COMMENT_MAX} characters.`);
        await this.commenter.comment(key, body);
    }
}
