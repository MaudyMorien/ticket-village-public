// The sweeper: git worktrees that helpers left behind, and whether they can go (ADR 0060).

/** A worktree as `git worktree list --porcelain` gives it, without the repository's main checkout. */
export interface WorktreeEntry {
    path: string;
    head: string;
    /** The branch without `refs/heads/`; null when its HEAD is detached. */
    branch: string | null;
    /** Locked with `git worktree lock`: someone wants it kept. */
    locked: boolean;
    /** Its folder is gone; `git worktree prune` forgets it. */
    prunable: boolean;
}

/** Why a worktree can go: everything in it is in the main branch, or its pull request is done. */
export type SweepReason = 'merged' | 'pr-merged' | 'pr-closed';

/** What the sweeper knows of a worktree, to decide. */
export interface WorktreeFacts {
    /** Uncommitted or untracked files in it. */
    dirty: boolean;
    /** Its HEAD is in `origin/develop`, `origin/main` or `origin/master`. */
    merged: boolean;
    /** The last pull request of its branch, if any. */
    pr: { number: number; state: 'OPEN' | 'MERGED' | 'CLOSED' } | null;
    /** A helper works in it now. */
    busy: boolean;
}

/** The parts of `git worktree list --porcelain`, without the main checkout (the first one). */
export function parseWorktrees(porcelain: string): WorktreeEntry[] {
    const blocks = porcelain
        .split(/\n\s*\n/)
        .map(block => block.split('\n').filter(Boolean))
        .filter(lines => lines.length);
    return blocks.slice(1).flatMap(lines => {
        const field = (name: string): string | null => {
            const line = lines.find(l => l === name || l.startsWith(`${name} `));
            return line === undefined ? null : line.slice(name.length + 1);
        };
        const path = field('worktree');
        if (!path || field('bare') !== null) return [];
        const branch = field('branch');
        return [
            {
                path,
                head: field('HEAD') ?? '',
                branch: branch ? branch.replace(/^refs\/heads\//, '') : null,
                locked: field('locked') !== null,
                prunable: field('prunable') !== null,
            },
        ];
    });
}

/** Why the worktree can go, or null when it stays: uncommitted work, a helper in it, a lock, or work not done yet. */
export function sweepReason(entry: WorktreeEntry, facts: WorktreeFacts): SweepReason | null {
    if (entry.locked || entry.prunable || facts.dirty || facts.busy) return null;
    if (facts.merged) return 'merged';
    if (facts.pr?.state === 'MERGED') return 'pr-merged';
    if (facts.pr?.state === 'CLOSED') return 'pr-closed';
    return null;
}

/** True when a folder is the worktree or inside it. */
export const inside = (folder: string, worktree: string): boolean => {
    const dir = folder.replace(/\/+$/, '');
    const root = worktree.replace(/\/+$/, '');
    return dir === root || dir.startsWith(`${root}/`);
};
