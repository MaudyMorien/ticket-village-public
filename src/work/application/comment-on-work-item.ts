import type { IssueKey } from '../../shared-kernel/issue-key.js';

/** Port: where a comment on a work item is placed, in your own name. Throws with what went wrong. */
export interface WorkItemCommenter {
    /** Answers with the id of the new comment. */
    comment(key: IssueKey, text: string): Promise<string>;
    /** Rewrites one of your own comments; throws for someone else's. */
    editComment(key: IssueKey, id: string, text: string): Promise<void>;
}

export const COMMENT_MAX = 20_000;

const COMMENT_ID = /^\d+$/;

/**
 * A helper places a comment you agreed to, through the village and your own Jira token, so Jira shows it as
 * yours and not as written through an app (ADR 0053). It can rewrite one of your comments the same way (ADR 0057).
 */
export class CommentOnWorkItem {
    private readonly commenter: WorkItemCommenter;

    constructor(commenter: WorkItemCommenter) {
        this.commenter = commenter;
    }

    /** Refuses an empty or too long comment before Jira sees it. Answers with the id of the comment. */
    async execute(key: IssueKey, text: string): Promise<string> {
        return this.commenter.comment(key, bodyOf(text));
    }

    /** Same checks as a new comment; the id has to look like one of Jira's. */
    async edit(key: IssueKey, id: string, text: string): Promise<void> {
        if (!COMMENT_ID.test(id)) throw new RangeError('Not a comment id.');
        await this.commenter.editComment(key, id, bodyOf(text));
    }
}

function bodyOf(text: string): string {
    const body = text.replace(/\r\n/g, '\n').trim();
    if (!body) throw new RangeError('A comment needs some text.');
    if (body.length > COMMENT_MAX) throw new RangeError(`A comment has at most ${COMMENT_MAX} characters.`);
    return body;
}
