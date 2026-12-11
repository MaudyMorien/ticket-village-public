import type { Clock } from '../../shared-kernel/clock.js';
import { inside, type SweepReason, sweepReason, type WorktreeEntry, type WorktreeFacts } from '../domain/worktree.js';

/** Git and GitHub, as far as the sweeper needs them. */
export interface WorktreeGit {
    /** The main checkout of the repository a folder is in; null when it is not in one. */
    root(folder: string): Promise<string | null>;
    /** The worktrees of the repository, without its main checkout. */
    list(root: string): Promise<WorktreeEntry[]>;
    /** Uncommitted or untracked files in the worktree; true when git cannot tell. */
    dirty(path: string): Promise<boolean>;
    /** The commit is in the main branch on origin. */
    merged(root: string, head: string): Promise<boolean>;
    /** The last pull request of every branch of the repository; empty when GitHub cannot tell. */
    prs(root: string): Promise<Map<string, NonNullable<WorktreeFacts['pr']>>>;
    /** How big the folder is in bytes; null when that cannot be measured. */
    size(path: string): Promise<number | null>;
    /** `git worktree remove` without force: git refuses a worktree with changes once more. */
    remove(root: string, path: string): Promise<void>;
    /** `git worktree prune`. */
    prune(root: string): Promise<void>;
}

export interface SweeperSettings {
    /** The folders whose repositories the sweeper looks at; several in one repository count once. */
    folders(): string[];
    /** The folders helpers work in now. */
    busy(): string[];
    /** A new look when the last one is older than this. */
    staleAfter: number;
}

/** A worktree that can go. */
export interface LooseWorktree {
    path: string;
    /** The repository, by the name of its main checkout's folder. */
    repo: string;
    root: string;
    head: string;
    branch: string | null;
    reason: SweepReason;
    pr: number | null;
    bytes: number | null;
}

export interface SweepStatus {
    scanning: boolean;
    scannedAt: number | null;
    worktrees: LooseWorktree[];
    /** Worktrees that stay: work in progress, uncommitted work, a helper in them or a lock. */
    kept: number;
    error: string | null;
    /** Busy removing: how many of how many are done. */
    sweeping: { total: number; done: number } | null;
    /** What the last sweep did, and when it finished. */
    last: (SweepResult & { at: number }) | null;
}

export interface SweepResult {
    removed: string[];
    failed: { path: string; error: string }[];
}

const nameOf = (path: string): string => path.replace(/\/+$/, '').split('/').pop() || path;

/**
 * The sweeper on the square (ADR 0060): finds the git worktrees whose work is done, measures them, and
 * removes the ones you tick after looking at each once more. It never touches a branch or a worktree with
 * changes, and it only looks when asked and the last look is old.
 */
export class Sweeper {
    private readonly git: WorktreeGit;
    private readonly settings: SweeperSettings;
    private readonly clock: Clock;
    private loose: LooseWorktree[] = [];
    private kept = 0;
    private error: string | null = null;
    private scannedAt: number | null = null;
    private running: Promise<void> | null = null;
    /** Sizes measured before, by folder and commit: `du` on a big worktree takes a while. */
    private readonly sizes = new Map<string, number>();
    /** Removed while a look was going on: that look must not bring them back. */
    private readonly gone = new Set<string>();
    private sweeping: { total: number; done: number } | null = null;
    private work: Promise<void> | null = null;
    private last: SweepStatus['last'] = null;

    constructor(git: WorktreeGit, settings: SweeperSettings, clock: Clock) {
        this.git = git;
        this.settings = settings;
        this.clock = clock;
    }

    /** What the sweeper knows; starts a new look in the background when the last one is old. */
    status(): SweepStatus {
        if (!this.running && (this.scannedAt === null || this.clock.now() - this.scannedAt > this.settings.staleAfter)) void this.scan();
        return {
            scanning: this.running !== null,
            scannedAt: this.scannedAt,
            worktrees: this.loose.map(w => ({ ...w })),
            kept: this.kept,
            error: this.error,
            sweeping: this.sweeping ? { ...this.sweeping } : null,
            last: this.last,
        };
    }

    /** Looks at every worktree again; one look at a time. */
    scan(): Promise<void> {
        this.running ??= this.look().finally(() => (this.running = null));
        return this.running;
    }

    /** Resolves when the look and the sweep going on now are done, sizes included. */
    async settled(): Promise<void> {
        while (this.running || this.work) await (this.work ?? this.running);
    }

    private async look(): Promise<void> {
        this.gone.clear();
        try {
            const roots = [...new Set((await Promise.all(this.settings.folders().map(f => this.git.root(f)))).filter(r => r !== null))];
            const loose: LooseWorktree[] = [];
            let kept = 0;
            for (const root of roots) {
                const entries = await this.git.list(root);
                if (!entries.length) continue;
                const prs = await this.git.prs(root);
                for (const entry of entries) {
                    const reason = sweepReason(entry, await this.facts(root, entry, prs));
                    if (!reason) {
                        if (!entry.prunable) kept++;
                        continue;
                    }
                    const pr = entry.branch ? (prs.get(entry.branch)?.number ?? null) : null;
                    const bytes = this.sizes.get(`${entry.path}@${entry.head}`) ?? null;
                    loose.push({ path: entry.path, repo: nameOf(root), root, head: entry.head, branch: entry.branch, reason, pr, bytes });
                }
            }
            this.loose = loose.filter(w => !this.gone.has(w.path));
            this.kept = kept;
            this.error = null;
            this.scannedAt = this.clock.now();
            // The sizes come one at a time after the list, so the list shows up first.
            for (const w of this.loose) {
                if (w.bytes !== null) continue;
                w.bytes = await this.git.size(w.path);
                if (w.bytes !== null) this.sizes.set(`${w.path}@${w.head}`, w.bytes);
            }
        } catch (err) {
            this.error = (err as Error).message;
            this.scannedAt = this.clock.now();
        }
    }

    private async facts(root: string, entry: WorktreeEntry, prs: Map<string, NonNullable<WorktreeFacts['pr']>>): Promise<WorktreeFacts> {
        const busy = this.settings.busy().some(folder => inside(folder, entry.path));
        if (busy || entry.locked || entry.prunable) return { dirty: false, merged: false, pr: null, busy };
        return {
            dirty: await this.git.dirty(entry.path),
            merged: await this.git.merged(root, entry.head),
            pr: entry.branch ? (prs.get(entry.branch) ?? null) : null,
            busy,
        };
    }

    /**
     * Starts removing the worktrees you ticked, in the background, one at a time; false while it is still
     * busy with the last ones. Each goes only when it still can: looked at once more right before. Paths the
     * sweeper did not offer are refused. Afterwards it looks again.
     */
    sweep(paths: string[]): boolean {
        if (this.sweeping) return false;
        const todo = [...new Set(paths)];
        this.sweeping = { total: todo.length, done: 0 };
        this.work = this.clear(todo).finally(() => {
            this.sweeping = null;
            this.work = null;
        });
        return true;
    }

    private async clear(paths: string[]): Promise<void> {
        const result: SweepResult = { removed: [], failed: [] };
        const pruned = new Set<string>();
        for (const path of paths) {
            const offered = this.loose.find(w => w.path === path);
            try {
                if (!offered) throw new Error('The sweeper does not offer this worktree.');
                const entry = (await this.git.list(offered.root)).find(e => e.path === path);
                if (!entry) throw new Error('It is gone already.');
                const prs = new Map(
                    offered.pr && entry.branch ? [[entry.branch, { number: offered.pr, state: prState(offered.reason) }]] : [],
                );
                if (!sweepReason(entry, await this.facts(offered.root, entry, prs)))
                    throw new Error('It changed since the sweeper looked: it stays.');
                await this.git.remove(offered.root, path);
                result.removed.push(path);
                this.gone.add(path);
                this.loose = this.loose.filter(w => w.path !== path);
                pruned.add(offered.root);
            } catch (err) {
                result.failed.push({ path, error: (err as Error).message });
            }
            if (this.sweeping) this.sweeping.done++;
        }
        for (const root of pruned) await this.git.prune(root).catch(() => undefined);
        this.last = { ...result, at: this.clock.now() };
        // A look going on started before the sweep: look once more after it.
        if (result.removed.length) void (this.running ?? Promise.resolve()).then(() => this.scan());
    }
}

/** The pull request state behind a reason, to check a worktree again without asking GitHub again. */
const prState = (reason: SweepReason): 'MERGED' | 'CLOSED' | 'OPEN' =>
    reason === 'pr-merged' ? 'MERGED' : reason === 'pr-closed' ? 'CLOSED' : 'OPEN';
