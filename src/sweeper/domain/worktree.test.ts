import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { inside, parseWorktrees, sweepReason, type WorktreeEntry, type WorktreeFacts } from './worktree.js';

const PORCELAIN = `worktree /p/cat
HEAD aaa
branch refs/heads/develop

worktree /p/cat/.worktrees/cam-1
HEAD bbb
branch refs/heads/feature/CAM-1

worktree /p/cat/.worktrees/pr-2
HEAD ccc
detached

worktree /p/cat/.worktrees/cam-3
HEAD ddd
branch refs/heads/feature/CAM-3
locked keep it

worktree /p/cat/.worktrees/gone
HEAD eee
detached
prunable gitdir file points to non-existent location
`;

const entry: WorktreeEntry = { path: '/p/w', head: 'x', branch: 'feature/CAM-1', locked: false, prunable: false };
const facts: WorktreeFacts = { dirty: false, merged: false, pr: null, busy: false };

describe('parseWorktrees', () => {
    it('reads every worktree but the main checkout', () => {
        assert.deepEqual(parseWorktrees(PORCELAIN), [
            { path: '/p/cat/.worktrees/cam-1', head: 'bbb', branch: 'feature/CAM-1', locked: false, prunable: false },
            { path: '/p/cat/.worktrees/pr-2', head: 'ccc', branch: null, locked: false, prunable: false },
            { path: '/p/cat/.worktrees/cam-3', head: 'ddd', branch: 'feature/CAM-3', locked: true, prunable: false },
            { path: '/p/cat/.worktrees/gone', head: 'eee', branch: null, locked: false, prunable: true },
        ]);
    });

    it('has nothing for a repository without worktrees', () => {
        assert.deepEqual(parseWorktrees('worktree /p/cat\nHEAD aaa\nbranch refs/heads/develop\n'), []);
    });
});

describe('sweepReason', () => {
    it('lets a worktree go whose work is in the main branch, or whose pull request is done', () => {
        assert.equal(sweepReason(entry, { ...facts, merged: true }), 'merged');
        assert.equal(sweepReason(entry, { ...facts, pr: { number: 7, state: 'MERGED' } }), 'pr-merged');
        assert.equal(sweepReason(entry, { ...facts, pr: { number: 7, state: 'CLOSED' } }), 'pr-closed');
    });

    it('keeps work in progress, uncommitted work, a helper at work and a lock', () => {
        assert.equal(sweepReason(entry, facts), null);
        assert.equal(sweepReason(entry, { ...facts, pr: { number: 7, state: 'OPEN' } }), null);
        assert.equal(sweepReason(entry, { ...facts, merged: true, dirty: true }), null);
        assert.equal(sweepReason(entry, { ...facts, merged: true, busy: true }), null);
        assert.equal(sweepReason({ ...entry, locked: true }, { ...facts, merged: true }), null);
    });
});

describe('inside', () => {
    it('is the worktree or a folder in it, not a folder that only starts the same', () => {
        assert.equal(inside('/p/w', '/p/w/'), true);
        assert.equal(inside('/p/w/src', '/p/w'), true);
        assert.equal(inside('/p/w2', '/p/w'), false);
    });
});
