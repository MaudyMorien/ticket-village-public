import type { Bundle } from '../../../contract/index.js';
import type { IssueKey } from '../../shared-kernel/issue-key.js';
import { type Bundles, withIssue } from '../domain/bundle.js';

/** Port: where your bundles are kept. */
export interface BundleStore {
    all(): Bundles;
    save(bundles: Bundles): void;
}

/** Your bundles of issues (ADR 0064): list them, put an issue in one or take it out. */
export class BundleIssues {
    private readonly store: BundleStore;

    constructor(store: BundleStore) {
        this.store = store;
    }

    list(): Bundle[] {
        return Object.entries(this.store.all())
            .map(([name, keys]) => ({ name, keys }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }

    put(name: string, key: IssueKey, inside: boolean): Bundle[] {
        this.store.save(withIssue(this.store.all(), name, key, inside));
        return this.list();
    }
}
