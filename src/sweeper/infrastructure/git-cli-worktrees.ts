import { execFile } from 'node:child_process';
import type { WorktreeGit } from '../application/sweeper.js';
import { parseWorktrees, type WorktreeEntry, type WorktreeFacts } from '../domain/worktree.js';

type Pr = NonNullable<WorktreeFacts['pr']>;

/** The branches a worktree's work counts as done in, on origin; the first that exists counts. */
const MAIN_BRANCHES = ['origin/develop', 'origin/main', 'origin/master'];

class Failed extends Error {
    constructor(
        message: string,
        readonly code: number | null,
    ) {
        super(message);
    }
}

function run(cmd: string, args: string[], timeout: number, cwd?: string): Promise<string> {
    return new Promise((resolve, reject) => {
        execFile(cmd, args, { cwd, timeout, maxBuffer: 8 * 1024 * 1024, killSignal: 'SIGKILL' }, (err, stdout, stderr) => {
            if (!err) resolve(stdout);
            else {
                const code = typeof err.code === 'number' ? err.code : null;
                reject(new Failed((stderr || err.message).trim().split('\n').slice(-2).join(' '), code));
            }
        });
    });
}

/** The last pull request of every branch, from `gh pr list --json number,state,headRefName`. */
export function prsByBranch(json: string): Map<string, Pr> {
    const prs = new Map<string, Pr>();
    const list = JSON.parse(json) as { number: number; state: string; headRefName: string }[];
    for (const pr of list) {
        if (pr.state !== 'OPEN' && pr.state !== 'MERGED' && pr.state !== 'CLOSED') continue;
        const known = prs.get(pr.headRefName);
        if (!known || known.number < pr.number) prs.set(pr.headRefName, { number: pr.number, state: pr.state });
    }
    return prs;
}

/**
 * Worktrees through the git and gh command lines. `merged` uses what was last fetched from origin, so a
 * worktree whose work went in since only shows up after a fetch, or through its pull request.
 */
export class GitCliWorktrees implements WorktreeGit {
    async root(folder: string): Promise<string | null> {
        try {
            const common = (await run('git', ['-C', folder, 'rev-parse', '--path-format=absolute', '--git-common-dir'], 5000)).trim();
            return common.endsWith('/.git') ? common.slice(0, -'/.git'.length) : null;
        } catch {
            return null;
        }
    }

    async list(root: string): Promise<WorktreeEntry[]> {
        return parseWorktrees(await run('git', ['-C', root, 'worktree', 'list', '--porcelain'], 10000));
    }

    async dirty(path: string): Promise<boolean> {
        try {
            return (await run('git', ['-C', path, 'status', '--porcelain'], 30000)).trim() !== '';
        } catch {
            return true;
        }
    }

    async merged(root: string, head: string): Promise<boolean> {
        for (const branch of MAIN_BRANCHES) {
            try {
                await run('git', ['-C', root, 'merge-base', '--is-ancestor', head, branch], 10000);
                return true;
            } catch (err) {
                // 1: not in it. Anything else, such as a branch that does not exist: try the next one.
                if (err instanceof Failed && err.code === 1) return false;
            }
        }
        return false;
    }

    async prs(root: string): Promise<Map<string, Pr>> {
        try {
            return prsByBranch(
                await run('gh', ['pr', 'list', '--state', 'all', '--limit', '500', '--json', 'number,state,headRefName'], 20000, root),
            );
        } catch {
            return new Map();
        }
    }

    async size(path: string): Promise<number | null> {
        try {
            const kb = Number((await run('du', ['-sk', path], 5 * 60_000)).split('\t')[0]);
            return Number.isFinite(kb) ? kb * 1024 : null;
        } catch {
            return null;
        }
    }

    async remove(root: string, path: string): Promise<void> {
        await run('git', ['-C', root, 'worktree', 'remove', path], 5 * 60_000);
    }

    async prune(root: string): Promise<void> {
        await run('git', ['-C', root, 'worktree', 'prune'], 10000);
    }
}
