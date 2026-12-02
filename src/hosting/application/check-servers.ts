import type { Clock } from '../../shared-kernel/clock.js';
import { IDLE_DAYS, type IdleVerdict, idleVerdictOf, percentile, type PowerAction, type ServerInfo } from '../domain/server.js';

/** Port: the cloud the servers run in. Read only. */
export interface CloudServers {
    /** Null when the cloud is not set up. */
    info(id: string): Promise<ServerInfo>;
    /** CPU and memory use in percent, one value per few minutes, from `from` to now. */
    usage(id: string, compartmentId: string, from: Date, to: Date): Promise<{ cpu: number[]; memory: number[] }>;
    /** Restarts the server gracefully, or starts it. The only thing the village changes in the cloud. */
    power(id: string, action: PowerAction): Promise<void>;
}

export interface ServerCheck {
    info: ServerInfo | null;
    cpuP95: number | null;
    memoryP95: number | null;
    idle: IdleVerdict;
    /** Why the server could not be read. */
    error: string | null;
    /** When it was checked, in ms; 0 when it was not checked yet. */
    at: number;
}

const FRESH_FOR = 30 * 60 * 1000;
const DAY = 24 * 3600 * 1000;

export const UNCHECKED_SERVER: ServerCheck = { info: null, cpuP95: null, memoryP95: null, idle: 'unknown', error: null, at: 0 };

/**
 * How your servers in the cloud are doing, and whether the cloud may reclaim one for being idle (ADR 0026).
 * Use over a week changes slowly, so a server is read at most every half hour, in the background.
 */
export class CheckServers {
    private readonly cloud: CloudServers;
    private readonly clock: Clock;
    private readonly known = new Map<string, ServerCheck>();
    private readonly checking = new Set<string>();

    constructor(cloud: CloudServers, clock: Clock) {
        this.cloud = cloud;
        this.clock = clock;
    }

    latest(ids: string[]): Record<string, ServerCheck> {
        const stale = ids.filter(id => {
            if (this.checking.has(id)) return false;
            const known = this.known.get(id);
            return !known || this.clock.now() - known.at > FRESH_FOR;
        });
        if (stale.length) void this.check(stale);
        return Object.fromEntries(ids.map(id => [id, this.known.get(id) ?? UNCHECKED_SERVER]));
    }

    /** Forgets what is known of a server, so the next look reads it again: after a restart. */
    forget(id: string): void {
        this.known.delete(id);
    }

    /** Reads the servers one after the other. Resolves when all are done; never throws. */
    async check(ids: string[]): Promise<void> {
        ids.forEach(id => this.checking.add(id));
        for (const id of ids) {
            try {
                this.known.set(id, await this.checkOne(id));
            } finally {
                this.checking.delete(id);
            }
        }
    }

    private async checkOne(id: string): Promise<ServerCheck> {
        const now = this.clock.now();
        try {
            const info = await this.cloud.info(id);
            const used = await this.cloud.usage(id, info.compartmentId, new Date(now - IDLE_DAYS * DAY), new Date(now));
            const usage = { cpuP95: round(percentile(used.cpu, 0.95)), memoryP95: round(percentile(used.memory, 0.95)) };
            return { info, ...usage, idle: idleVerdictOf(usage, info.shape), error: null, at: now };
        } catch (err) {
            return { ...UNCHECKED_SERVER, error: err instanceof Error ? err.message : String(err), at: now };
        }
    }
}

const round = (n: number | null): number | null => (n === null ? null : Math.round(n * 10) / 10);
