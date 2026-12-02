import type { Clock } from '../../shared-kernel/clock.js';
import type { AccSnapshot } from '../domain/acceptance.js';

/** Port: where acceptance is read. Throws when it cannot be reached. */
export interface AcceptanceHost {
    read(): Promise<AccSnapshot>;
}

export type AccResult = { ok: true; snapshot: AccSnapshot } | { ok: false; error: string };

const TTL = 2 * 60 * 1000;

/** What runs on acceptance. Kept for two minutes, so the host is not asked on every page load. Never throws. */
export class ReadAcceptance {
    private readonly host: AcceptanceHost;
    private readonly clock: Clock;
    private cached: { result: AccResult; at: number } | null = null;

    constructor(host: AcceptanceHost, clock: Clock) {
        this.host = host;
        this.clock = clock;
    }

    async execute({ fresh = false } = {}): Promise<AccResult> {
        if (!fresh && this.cached && this.clock.now() - this.cached.at < TTL) return this.cached.result;
        let result: AccResult;
        try {
            result = { ok: true, snapshot: await this.host.read() };
        } catch (err) {
            result = { ok: false, error: err instanceof Error ? err.message : String(err) };
        }
        this.cached = { result, at: this.clock.now() };
        return result;
    }
}
