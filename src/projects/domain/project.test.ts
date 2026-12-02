import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { contains, projectAt } from './project.js';

describe('project folders', () => {
    const village = { id: 'ticket-village', path: '/Users/me/Projects/ticket-village' };
    const nested = { id: 'nested', path: '/Users/me/Projects/ticket-village/tools/' };

    it('contains its own folder and everything inside it', () => {
        assert.ok(contains(village, '/Users/me/Projects/ticket-village'));
        assert.ok(contains(village, '/Users/me/Projects/ticket-village/.claude/worktrees/village-x'));
        assert.ok(!contains(village, '/Users/me/Projects/ticket-village-old'));
        assert.ok(!contains({ path: '' }, '/anything'));
    });

    it('gives a folder to the deepest project that contains it', () => {
        assert.equal(projectAt([village, nested], '/Users/me/Projects/ticket-village/tools/x')?.id, 'nested');
        assert.equal(projectAt([village, nested], '/Users/me/Projects/ticket-village/src')?.id, 'ticket-village');
        assert.equal(projectAt([village, nested], '/Users/me/Projects/shop-admin'), null);
    });
});
