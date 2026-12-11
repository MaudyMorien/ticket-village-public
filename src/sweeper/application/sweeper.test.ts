import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { WorktreeEntry, WorktreeFacts } from '../domain/worktree.js';
import type { StoppedContainer, UnusedImage } from '../domain/docker.js';
import { type DockerJunk, Sweeper, type WorktreeGit } from './sweeper.js';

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

class FakeDocker implements DockerJunk {
    up = true;
    log: string[] = [];
    stopped: StoppedContainer[] = [
        { id: 'c1', name: 'husol-app', image: 'php', status: 'Exited (0) 7 months ago', workingDir: '/p/husol', bytes: 5 },
        { id: 'c2', name: 'cat-mail', image: 'mailpit', status: 'Exited (0) 1 day ago', workingDir: '/p/cat', bytes: 5 },
    ];
    unused: UnusedImage[] = [{ id: 'i1', name: 'php:8.1', created: '1 year ago', bytes: 1e9 }];
    available = async (): Promise<boolean> => this.up;
    containers = async (): Promise<StoppedContainer[]> => this.stopped;
    images = async (): Promise<UnusedImage[]> => this.unused;
    buildCache = async (): Promise<number> => 4e9;
    removeContainer = async (id: string): Promise<void> => {
        this.log.push(`rm ${id}`);
    };
    removeImage = async (id: string): Promise<void> => {
        this.log.push(`rmi ${id}`);
        if (id === 'i1') throw new Error('image is being used');
    };
    clearBuildCache = async (): Promise<void> => {
        this.log.push('builder prune');
    };
}

const setup = (git = new FakeGit(), docker = new FakeDocker()) => {
    let now = 0;
    const sweeper = new Sweeper(
        git,
        docker,
        {
            folders: () => ['/p/cat', '/p/cat/sub', '/elsewhere'],
            busy: () => ['/p/cat/.worktrees/busy/src'],
            environments: () => ['/p/cat'],
            staleAfter: 1000,
        },
        { now: () => now },
    );
    return { git, docker, sweeper, later: (ms: number) => (now += ms) };
};

const only = (paths: string[]) => ({ paths, containers: [], images: [], buildCache: false });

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

    it('looks at a few worktrees side by side, and asks for the pull requests meanwhile', async () => {
        const git = new FakeGit();
        git.entries = Array.from({ length: 10 }, (_, i) => wt(`w${i}`));
        let busy = 0;
        let most = 0;
        const plainDirty = git.dirty;
        git.dirty = async path => {
            most = Math.max(most, ++busy);
            await new Promise(resolve => setImmediate(resolve));
            busy--;
            return plainDirty(path);
        };
        let prsWhileLooking = false;
        git.prs = async () => {
            await new Promise(resolve => setImmediate(resolve));
            prsWhileLooking = busy > 0;
            return git.pulls;
        };
        const { sweeper } = setup(git);
        sweeper.status();
        await sweeper.settled();
        assert.equal(most, 4);
        assert.equal(prsWhileLooking, true);
        assert.equal(sweeper.status().kept, 10);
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
        assert.equal(sweeper.sweep(only(['/p/cat/.worktrees/done', '/p/cat/.worktrees/loose', '/p/cat/.worktrees/open'])), true);
        assert.deepEqual(sweeper.status().sweeping, { total: 3, done: 0 });
        assert.equal(sweeper.sweep(only(['/p/cat/.worktrees/squashed'])), false, 'one sweep at a time');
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

    it("offers docker's leftovers, but not the containers of the generator's environments", async () => {
        const { sweeper } = setup();
        await sweeper.scan();
        const docker = sweeper.status().docker;
        assert.deepEqual(
            docker?.containers.map(c => c.name),
            ['husol-app'],
        );
        assert.deepEqual(
            docker?.images.map(i => i.name),
            ['php:8.1'],
        );
        assert.equal(docker?.buildCache, 4e9);
    });

    it('has no docker part when docker does not run', async () => {
        const docker = new FakeDocker();
        docker.up = false;
        const { sweeper } = setup(undefined, docker);
        await sweeper.scan();
        assert.equal(sweeper.status().docker, null);
    });

    it('removes containers before images, keeps what docker refuses, and clears the build cache', async () => {
        const { docker, sweeper } = setup();
        await sweeper.scan();
        sweeper.sweep({ paths: [], containers: ['c1', 'c2'], images: ['i1'], buildCache: true });
        await sweeper.settled();
        assert.deepEqual(docker.log, ['rm c1', 'rmi i1', 'builder prune']);
        const last = sweeper.status().last;
        assert.deepEqual(last?.removed, ['husol-app', 'build cache']);
        assert.deepEqual(
            last?.failed.map(f => f.path),
            ['c2', 'php:8.1'],
        );
    });
});
