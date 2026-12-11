import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { WorktreeEntry, WorktreeFacts } from '../domain/worktree.js';
import { Sweeper, type WorktreeGit } from './sweeper.js';

const wt = (name: string, branch: string | null = `feature/${name}`): WorktreeEntry => ({
    path: `/p/cat/.worktrees/${name}`,
    head: `${name}-head`,
    branch,
    locked: false,
    prunable: false,
});

class FakeGit implements WorktreeGit {
    entries = [wt('done'), wt('squashed'), wt('open'), wt('dirty'), wt('busy'), wt('loose', null)];
    mergedHeads = new Set(['done-head', 'dirty-head', 'busy-head', 'loose-head']);
    dirtyPaths = new Set(['/p/cat/.worktrees/dirty']);
    pulls = new Map<string, NonNullable<WorktreeFacts['pr']>>([
        ['feature/squashed', { number: 12, state: 'MERGED' }],
        ['feature/open', { number: 13, state: 'OPEN' }],
    ]);
    log: string[] = [];
    root = async (folder: string): Promise<string | null> => (folder.startsWith('/p/cat') ? '/p/cat' : null);
    list = async (): Promise<WorktreeEntry[]> => this.entries;
    dirty = async (path: string): Promise<boolean> => this.dirtyPaths.has(path);
    merged = async (_root: string, head: string): Promise<boolean> => this.mergedHeads.has(head);
    prs = async (): Promise<Map<string, NonNullable<WorktreeFacts['pr']>>> => this.pulls;
    size = async (path: string): Promise<number | null> => {
        this.log.push(`du ${path}`);
        return 1000;
    };
    remove = async (root: string, path: string): Promise<void> => {
        this.log.push(`remove ${path}`);
        this.entries = this.entries.filter(e => e.path !== path);
    };
    prune = async (root: string): Promise<void> => {
        this.log.push(`prune ${root}`);
    };
}

const setup = (git = new FakeGit()) => {
    let now = 0;
    const sweeper = new Sweeper(
        git,
        { folders: () => ['/p/cat', '/p/cat/sub', '/elsewhere'], busy: () => ['/p/cat/.worktrees/busy/src'], staleAfter: 1000 },
        { now: () => now },
    );
    return { git, sweeper, later: (ms: number) => (now += ms) };
};

describe('Sweeper', () => {
    it('offers the worktrees whose work is done, with their size, and keeps the rest', async () => {
        const { sweeper } = setup();
        assert.equal(sweeper.status().scanning, true);
        await sweeper.settled();
        const status = sweeper.status();
        assert.deepEqual(
            status.worktrees.map(w => [w.path.split('/').pop(), w.repo, w.reason, w.pr, w.bytes]),
            [
                ['done', 'cat', 'merged', null, 1000],
                ['squashed', 'cat', 'pr-merged', 12, 1000],
                ['loose', 'cat', 'merged', null, 1000],
            ],
        );
        assert.equal(status.kept, 3, 'open, dirty and the one a helper works in');
    });

    it('looks again only when the last look is old, and measures a worktree once', async () => {
        const { git, sweeper, later } = setup();
        sweeper.status();
        await sweeper.settled();
        sweeper.status();
        assert.equal(sweeper.status().scanning, false);
        later(2000);
        assert.equal(sweeper.status().scanning, true);
        await sweeper.settled();
        assert.equal(git.log.filter(l => l.startsWith('du')).length, 3);
    });

    it('removes what you ticked, after looking once more, and prunes', async () => {
        const { git, sweeper } = setup();
        await sweeper.scan();
        git.dirtyPaths.add('/p/cat/.worktrees/loose');
        assert.equal(sweeper.sweep(['/p/cat/.worktrees/done', '/p/cat/.worktrees/loose', '/p/cat/.worktrees/open']), true);
        assert.deepEqual(sweeper.status().sweeping, { total: 3, done: 0 });
        assert.equal(sweeper.sweep(['/p/cat/.worktrees/squashed']), false, 'one sweep at a time');
        await sweeper.settled();
        const result = sweeper.status().last;
        assert.equal(sweeper.status().sweeping, null);
        assert.deepEqual(result?.removed, ['/p/cat/.worktrees/done']);
        assert.deepEqual(
            result?.failed.map(f => f.path.split('/').pop()),
            ['loose', 'open'],
        );
        assert.deepEqual(
            git.log.filter(l => !l.startsWith('du')),
            ['remove /p/cat/.worktrees/done', 'prune /p/cat'],
        );
        assert.equal(
            sweeper.status().worktrees.some(w => w.path.endsWith('/done')),
            false,
        );
    });
});
