import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { IssueKey } from '../../shared-kernel/issue-key.js';
import { CreateWorkItem, type NewWorkItem } from './create-work-item.js';

describe('CreateWorkItem', () => {
    const made: NewWorkItem[] = [];
    const create = new CreateWorkItem({ create: async item => (made.push(item), 'CAM-1' as IssueKey) });

    it('trims what was typed before it goes to the tracker', async () => {
        const key = await create.execute({ type: 'bug', title: '  Kassa  rekent\n dubbel ', description: '\r\nStap 1\r\nStap 2\r\n\r\n' });
        assert.equal(key, 'CAM-1');
        assert.deepEqual(made.at(-1), { type: 'bug', title: 'Kassa rekent dubbel', description: 'Stap 1\nStap 2' });
    });

    it('refuses an empty or too long title', async () => {
        await assert.rejects(create.execute({ type: 'story', title: '  ', description: '' }), RangeError);
        await assert.rejects(create.execute({ type: 'story', title: 'x'.repeat(256), description: '' }), RangeError);
    });
});
