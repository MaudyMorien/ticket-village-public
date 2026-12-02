import type { Clock } from '../../shared-kernel/clock.js';
import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { ProjectId } from '../../shared-kernel/project-id.js';
import { countWorking, mayStart, type StartRoom } from '../domain/start-room.js';
import type { HelperRuntime, MemoryGauge, RuntimeTerminal, SessionStore, StartInTerminal } from './ports.js';

export interface StartQueueSettings {
    /** The most helpers at work at once; 0 for no limit. */
    maxWorking: number;
    /** Below this many percent free memory, no helper starts; 0 to never look. */
    minMemoryFree: number;
}

/** A helper that waits for room to start. */
export interface QueuedHelper {
    id: string;
    key: IssueKey | null;
    project: ProjectId | null;
    title: string;
    queuedAt: number;
    /** Why it waits: too many helpers at work, or too little memory free. */
    reason: 'busy' | 'memory';
}

export type StartResult = { kind: 'started'; terminal: RuntimeTerminal } | { kind: 'queued'; queued: QueuedHelper };

/** Whatever starts helpers: the queue, or in tests the runtime itself. */
export interface HelperStarter {
    start(request: StartInTerminal): StartResult;
}

/**
 * Starts a helper when there is room, or else puts it in line (ADR 0023). The line is first come, first
 * served: once someone waits, a new helper waits behind it. `drain()` starts the first in line when there
 * is room again, one per call, so starts are spread out and memory can settle in between.
 *
 * The line lives in memory: a restart of the village forgets it.
 */
export class StartQueue implements HelperStarter {
    private readonly runtime: HelperRuntime;
    private readonly store: SessionStore;
    private readonly memory: MemoryGauge;
    private readonly settings: StartQueueSettings;
    private readonly clock: Clock;
    private line: (QueuedHelper & { request: StartInTerminal })[] = [];
    private next = 1;

    constructor(runtime: HelperRuntime, store: SessionStore, memory: MemoryGauge, settings: StartQueueSettings, clock: Clock) {
        this.runtime = runtime;
        this.store = store;
        this.memory = memory;
        this.settings = settings;
        this.clock = clock;
    }

    /** How busy the computer is, as the page shows it. */
    room(): StartRoom {
        return {
            working: countWorking(this.runtime.list(), this.store.running(), this.clock.now()),
            maxWorking: this.settings.maxWorking,
            memoryFree: this.memory.freePercent(),
            minMemoryFree: this.settings.minMemoryFree,
        };
    }

    start(request: StartInTerminal): StartResult {
        const verdict = mayStart(this.room());
        if (verdict.go && !this.line.length) return { kind: 'started', terminal: this.runtime.start(request) };
        const queued = {
            id: `q${this.next++}`,
            key: request.key,
            project: request.project,
            title: request.title,
            queuedAt: this.clock.now(),
            reason: verdict.go ? ('busy' as const) : verdict.reason,
        };
        this.line.push({ ...queued, request });
        return { kind: 'queued', queued };
    }

    /** Starts the first in line when there is room; the reason of the others is brought up to date. */
    drain(): RuntimeTerminal | null {
        const first = this.line[0];
        if (!first) return null;
        const verdict = mayStart(this.room());
        if (!verdict.go) {
            this.line = this.line.map(item => ({ ...item, reason: verdict.reason }));
            return null;
        }
        this.line.shift();
        return this.runtime.start(first.request);
    }

    list(): QueuedHelper[] {
        return this.line.map(({ request: _request, ...item }) => item);
    }

    /** Takes a helper out of the line; false when it is not in it (any more). */
    cancel(id: string): boolean {
        const before = this.line.length;
        this.line = this.line.filter(item => item.id !== id);
        return this.line.length < before;
    }
}
