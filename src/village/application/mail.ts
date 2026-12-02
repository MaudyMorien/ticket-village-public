// The mailbox: which Jira comments wait for you. Jira does not know what you read, so the village
// takes the comments by others after your own last comment; the page remembers which ones you opened.
import type { Letter } from '../../../contract/index.js';
import type { Comment } from '../../work/domain/work-item.js';

const MAX_LETTERS = 5;
/** Older comments were most likely dealt with outside Jira; they would only keep the flag up. */
export const MAIL_DAYS = 14;
const MAX_TEXT = 400;

/**
 * The letters for a house: other people's comments since you last commented, of the last two weeks.
 * On someone else's house only those that mention you, so the mailbox only shows there when you are asked for.
 */
export function lettersFor(comments: Comment[], myAccountId: string, yours: boolean, now: number): Letter[] {
    const since = now - MAIL_DAYS * 24 * 3600 * 1000;
    const lastOwn = comments.reduce((last, comment, index) => (comment.author?.accountId === myAccountId ? index : last), -1);
    return comments
        .slice(lastOwn + 1)
        .filter(comment => comment.author?.accountId !== myAccountId && Date.parse(comment.createdAt) >= since)
        .map(comment => ({
            id: comment.id,
            author: comment.author?.name || 'Someone',
            at: comment.createdAt,
            text: comment.text.length > MAX_TEXT ? `${comment.text.slice(0, MAX_TEXT)}…` : comment.text,
            mentionsYou: comment.mentions.includes(myAccountId),
        }))
        .filter(letter => yours || letter.mentionsYou)
        .slice(-MAX_LETTERS);
}
