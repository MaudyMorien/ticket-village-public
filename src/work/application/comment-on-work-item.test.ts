import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type IssueKey, parseIssueKey } from '../../shared-kernel/issue-key.js';
import { COMMENT_MAX, CommentOnWorkItem } from './comment-on-work-item.js';

const KEY = parseIssueKey('CAM-1') as IssueKey;

describe('CommentOnWorkItem', () => {
    const placed: [string, string][] = [];
    const edited: [string, string, string][] = [];
    const comment = new CommentOnWorkItem({
        comment: async (key, text) => {
            placed.push([key, text]);
            return '82004';
        },
        editComment: async (key, id, text) => void edited.push([key, id, text]),
    });

    it('places the trimmed text with plain newlines and answers with the id', async () => {
        assert.equal(await comment.execute(KEY, '  Eerste regel\r\n\r\n- punt  \n'), '82004');
        assert.deepEqual(placed.at(-1), ['CAM-1', 'Eerste regel\n\n- punt']);
    });

    it('refuses an empty or too long comment', async () => {
        await assert.rejects(comment.execute(KEY, ' \n '), RangeError);
        await assert.rejects(comment.execute(KEY, 'x'.repeat(COMMENT_MAX + 1)), RangeError);
    });

    it('rewrites a comment with the same checks', async () => {
        await comment.edit(KEY, '82004', ' Nieuw\r\n');
        assert.deepEqual(edited.at(-1), ['CAM-1', '82004', 'Nieuw']);
        await assert.rejects(comment.edit(KEY, '82004', ' '), RangeError);
    });

    it('refuses an id that is not a number', async () => {
        await assert.rejects(comment.edit(KEY, '../issue', 'tekst'), RangeError);
        assert.equal(edited.length, 1);
    });
});
