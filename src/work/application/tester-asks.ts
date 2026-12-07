import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { Clock } from '../../shared-kernel/clock.js';

/** Port: which of your issues in Testing you asked someone to test, and when (ADR 0036). */
export interface TesterAskStore {
    /** When you asked, by issue key, as an ISO date. */
    all(): Record<string, string>;
    /** Remembers that you asked, or forgets it with null. */
    set(key: IssueKey, at: string | null): void;
    /**
     * Forgets these issues: they were seen outside Testing, and a next round needs a new ask. Only issues seen
     * elsewhere: Jira's search lags a little behind a change, so an issue missing for a moment keeps its ask.
     */
    forget(keys: ReadonlySet<string>): void;
}

/** You say the tester was asked, or take it back. */
export class AskTester {
    private readonly store: TesterAskStore;
    private readonly clock: Clock;

    constructor(store: TesterAskStore, clock: Clock) {
        this.store = store;
        this.clock = clock;
    }

    execute(key: IssueKey, asked: boolean): void {
        this.store.set(key, asked ? new Date(this.clock.now()).toISOString() : null);
    }
}
