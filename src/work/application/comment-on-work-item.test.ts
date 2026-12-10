import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type IssueKey, parseIssueKey } from '../../shared-kernel/issue-key.js';
import { COMMENT_MAX, CommentOnWorkItem } from './comment-on-work-item.js';

const KEY = parseIssueKey('CAM-1') as IssueKey;

describe('CommentOnWorkItem', () => {
    const placed: [string, string][] = [];
    const comment = new CommentOnWorkItem({ comment: async (key, text) => void placed.push([key, text]) });

    it('places the trimmed text with plain newlines', async () => {
        await comment.execute(KEY, '  Eerste regel\r\n\r\n- punt  \n');
        assert.deepEqual(placed.at(-1), ['CAM-1', 'Eerste regel\n\n- punt']);
    });

    it('refuses an empty or too long comment', async () => {
        await assert.rejects(comment.execute(KEY, ' \n '), RangeError);
        await assert.rejects(comment.execute(KEY, 'x'.repeat(COMMENT_MAX + 1)), RangeError);
    });
});
