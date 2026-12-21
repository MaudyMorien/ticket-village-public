import type { Bundle, FinishedBundle } from '../../../contract/index.js';
import type { Clock } from '../../shared-kernel/clock.js';
import type { IssueKey } from '../../shared-kernel/issue-key.js';
import { type Bundles, type FinishedBundle as Finished, MAX_FINISHED, withIssue } from '../domain/bundle.js';

/** Port: where your bundles are kept, and the ones you finished. */
export interface BundleStore {
    all(): Bundles;
    save(bundles: Bundles): void;
    finished(): Finished[];
    saveFinished(finished: Finished[]): void;
}

/** Your bundles of issues (ADR 0064): list them, put an issue in one or take it out, finish one (ADR 0074). */
export class BundleIssues {
    private readonly store: BundleStore;
    private readonly clock: Clock;

    constructor(store: BundleStore, clock: Clock) {
        this.store = store;
        this.clock = clock;
    }

    list(): Bundle[] {
        return Object.entries(this.store.all())
            .map(([name, keys]) => ({ name, keys }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }

    /** The finished bundles, the last one first. */
    finished(): FinishedBundle[] {
        return this.store.finished();
    }

    put(name: string, key: IssueKey, inside: boolean): Bundle[] {
        this.store.save(withIssue(this.store.all(), name, key, inside));
        return this.list();
    }

    /** Takes a bundle away and keeps it as finished; false when there is no bundle by that name. */
    finish(name: string): boolean {
        const bundles = this.store.all();
        const known = Object.keys(bundles).find(n => n.toLowerCase() === name.toLowerCase());
        if (!known) return false;
        const done: Finished = { name: known, keys: bundles[known] ?? [], finishedAt: new Date(this.clock.now()).toISOString() };
        const rest = { ...bundles };
        delete rest[known];
        this.store.saveFinished([done, ...this.store.finished().filter(f => f.name !== known)].slice(0, MAX_FINISHED));
        this.store.save(rest);
        return true;
    }
}
