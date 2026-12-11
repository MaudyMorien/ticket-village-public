import type { Clock } from '../../shared-kernel/clock.js';
import { ofEnvironment, type StoppedContainer, type UnusedImage } from '../domain/docker.js';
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

/** Docker, as far as the sweeper needs it (ADR 0061). Never starts docker, never forces. */
export interface DockerJunk {
    available(): Promise<boolean>;
    containers(): Promise<StoppedContainer[]>;
    images(): Promise<UnusedImage[]>;
    buildCache(): Promise<number>;
    removeContainer(id: string): Promise<void>;
    removeImage(id: string): Promise<void>;
    clearBuildCache(): Promise<void>;
}

/** What docker leaves behind; null when docker does not run. */
export interface DockerLeftovers {
    containers: StoppedContainer[];
    images: UnusedImage[];
    buildCache: number;
}

/** What you ticked: worktrees by folder, containers and images by id, and the build cache. */
export interface SweepOrder {
    paths: string[];
    containers: string[];
    images: string[];
    buildCache: boolean;
}

export interface SweeperSettings {
    /** The folders whose repositories the sweeper looks at; several in one repository count once. */
    folders(): string[];
    /** The folders helpers work in now. */
    busy(): string[];
    /** The docker environments of the generator: their containers stay. */
    environments(): string[];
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
    docker: DockerLeftovers | null;
    /** Worktrees that stay: work in progress, uncommitted work, a helper in them or a lock. */
    kept: number;
    error: string | null;
    /** Busy removing: how many of how many are done. */
    sweeping: { total: number; done: number } | null;
    /** What the last sweep did, and when it finished. */
    last: (SweepResult & { at: number }) | null;
}

/** What a sweep did, by worktree folder, container or image name, or `build cache`. */
export interface SweepResult {
    removed: string[];
    failed: { path: string; error: string }[];
}

/** How many worktrees git looks at side by side, and how many `du`s run at once: enough to overlap, not to flood the disk. */
const WORKTREES_AT_ONCE = 4;
const SIZES_AT_ONCE = 2;

/** `work` over the items, at most `limit` at a time; the answers in the items' order. */
async function inTurns<T, R>(items: T[], limit: number, work: (item: T) => Promise<R>): Promise<R[]> {
    const answers = new Array<R>(items.length);
    let next = 0;
    const worker = async (): Promise<void> => {
        while (next < items.length) {
            const i = next++;
            answers[i] = await work(items[i]);
        }
    };
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
    return answers;
}

const nameOf = (path: string): string => path.replace(/\/+$/, '').split('/').pop() || path;

/**
 * The sweeper on the square (ADR 0060): finds the git worktrees whose work is done, measures them, and
 * removes the ones you tick after looking at each once more. It never touches a branch or a worktree with
 * changes, and it only looks when asked and the last look is old. It also finds what docker leaves behind:
 * stopped containers outside the generator's environments, unused images and the build cache (ADR 0061).
 */
export class Sweeper {
    private readonly git: WorktreeGit;
    private readonly docker: DockerJunk;
    private readonly settings: SweeperSettings;
    private readonly clock: Clock;
    private loose: LooseWorktree[] = [];
    private leftovers: DockerLeftovers | null = null;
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

    constructor(git: WorktreeGit, docker: DockerJunk, settings: SweeperSettings, clock: Clock) {
        this.git = git;
        this.docker = docker;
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
            docker: this.leftovers && {
                containers: [...this.leftovers.containers],
                images: [...this.leftovers.images],
                buildCache: this.leftovers.buildCache,
            },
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
        // Docker first: it answers in seconds, the worktrees take longer.
        this.leftovers = await this.lookAtDocker();
        try {
            const roots = [...new Set((await Promise.all(this.settings.folders().map(f => this.git.root(f)))).filter(r => r !== null))];
            // Every repository at once, and in each the pull requests while the worktrees are looked at.
            const found = await Promise.all(roots.map(root => this.lookAt(root)));
            const loose = found.flatMap(f => f.loose);
            const kept = found.reduce((n, f) => n + f.kept, 0);
            this.loose = loose.filter(w => !this.gone.has(w.path));
            this.kept = kept;
            this.error = null;
            this.scannedAt = this.clock.now();
            // The sizes come one at a time after the list, so the list shows up first.
            await inTurns(
                this.loose.filter(w => w.bytes === null),
                SIZES_AT_ONCE,
                async w => {
                    w.bytes = await this.git.size(w.path);
                    if (w.bytes !== null) this.sizes.set(`${w.path}@${w.head}`, w.bytes);
                },
            );
        } catch (err) {
            this.error = (err as Error).message;
            this.scannedAt = this.clock.now();
        }
    }

    private async lookAtDocker(): Promise<DockerLeftovers | null> {
        try {
            if (!(await this.docker.available())) return null;
            const environments = this.settings.environments();
            const [containers, images, buildCache] = await Promise.all([
                this.docker.containers(),
                this.docker.images(),
                this.docker.buildCache(),
            ]);
            return { containers: containers.filter(c => !ofEnvironment(c, environments)), images, buildCache };
        } catch {
            return null;
        }
    }

    private async lookAt(root: string): Promise<{ loose: LooseWorktree[]; kept: number }> {
        const entries = await this.git.list(root);
        if (!entries.length) return { loose: [], kept: 0 };
        const [prs, facts] = await Promise.all([this.git.prs(root), inTurns(entries, WORKTREES_AT_ONCE, entry => this.facts(root, entry))]);
        const loose: LooseWorktree[] = [];
        let kept = 0;
        entries.forEach((entry, i) => {
            const pr = entry.branch ? (prs.get(entry.branch) ?? null) : null;
            const reason = sweepReason(entry, { ...facts[i], pr: facts[i].busy ? null : pr });
            if (!reason) {
                if (!entry.prunable) kept++;
                return;
            }
            const bytes = this.sizes.get(`${entry.path}@${entry.head}`) ?? null;
            loose.push({
                path: entry.path,
                repo: nameOf(root),
                root,
                head: entry.head,
                branch: entry.branch,
                reason,
                pr: pr?.number ?? null,
                bytes,
            });
        });
        return { loose, kept };
    }

    /** What git knows of a worktree; its pull request is added by the caller. */
    private async facts(root: string, entry: WorktreeEntry): Promise<Omit<WorktreeFacts, 'pr'>> {
        const busy = this.settings.busy().some(folder => inside(folder, entry.path));
        if (busy || entry.locked || entry.prunable) return { dirty: false, merged: false, busy };
        const [dirty, merged] = await Promise.all([this.git.dirty(entry.path), this.git.merged(root, entry.head)]);
        return { dirty, merged, busy };
    }

    /**
     * Starts removing what you ticked, in the background, one at a time; false while it is still busy with
     * the last ones, or when nothing was ticked. Only what the sweeper offered goes. A worktree is looked at
     * once more right before; docker itself refuses a container that runs again or an image a container
     * uses (ADR 0061). Afterwards it looks again.
     */
    sweep(order: SweepOrder): boolean {
        if (this.sweeping) return false;
        const paths = [...new Set(order.paths)];
        const containers = [...new Set(order.containers)];
        const images = [...new Set(order.images)];
        const total = paths.length + containers.length + images.length + (order.buildCache ? 1 : 0);
        if (!total) return false;
        this.sweeping = { total, done: 0 };
        this.work = this.clear(paths, containers, images, order.buildCache).finally(() => {
            this.sweeping = null;
            this.work = null;
        });
        return true;
    }

    private async clear(paths: string[], containers: string[], images: string[], buildCache: boolean): Promise<void> {
        const result: SweepResult = { removed: [], failed: [] };
        const step = async (what: string, work: () => Promise<void>): Promise<void> => {
            try {
                await work();
                result.removed.push(what);
            } catch (err) {
                result.failed.push({ path: what, error: (err as Error).message });
            }
            if (this.sweeping) this.sweeping.done++;
        };
        // Containers before images: an image of a container you ticked can go once the container is gone.
        for (const id of containers) {
            const container = this.leftovers?.containers.find(c => c.id === id);
            await step(container?.name ?? id, async () => {
                if (!container) throw new Error('The sweeper does not offer this container.');
                await this.docker.removeContainer(id);
                if (this.leftovers) this.leftovers.containers = this.leftovers.containers.filter(c => c.id !== id);
            });
        }
        for (const id of images) {
            const image = this.leftovers?.images.find(i => i.id === id);
            await step(image?.name ?? id, async () => {
                if (!image) throw new Error('The sweeper does not offer this image.');
                await this.docker.removeImage(id);
                if (this.leftovers) this.leftovers.images = this.leftovers.images.filter(i => i.id !== id);
            });
        }
        if (buildCache)
            await step('build cache', async () => {
                await this.docker.clearBuildCache();
                if (this.leftovers) this.leftovers.buildCache = 0;
            });
        const pruned = new Set<string>();
        for (const path of paths) {
            const offered = this.loose.find(w => w.path === path);
            try {
                if (!offered) throw new Error('The sweeper does not offer this worktree.');
                const entry = (await this.git.list(offered.root)).find(e => e.path === path);
                if (!entry) throw new Error('It is gone already.');
                const pr = offered.pr && entry.branch ? { number: offered.pr, state: prState(offered.reason) } : null;
                const facts = await this.facts(offered.root, entry);
                if (!sweepReason(entry, { ...facts, pr: facts.busy ? null : pr }))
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
        if (result.removed.length || containers.length || images.length) void (this.running ?? Promise.resolve()).then(() => this.scan());
    }
}

/** The pull request state behind a reason, to check a worktree again without asking GitHub again. */
const prState = (reason: SweepReason): 'MERGED' | 'CLOSED' | 'OPEN' =>
    reason === 'pr-merged' ? 'MERGED' : reason === 'pr-closed' ? 'CLOSED' : 'OPEN';
