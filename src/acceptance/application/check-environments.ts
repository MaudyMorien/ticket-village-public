import type { Clock } from '../../shared-kernel/clock.js';
import { type EnvHealth, healthOf } from '../domain/acceptance.js';

/** Port: asks an environment for its front page. The HTTP status, or null when it did not answer in time. */
export interface EnvironmentProbe {
    status(url: string): Promise<number | null>;
}

export interface EnvCheck {
    health: EnvHealth;
    status: number | null;
    /** When it was checked, in ms. */
    at: number;
}

const FRESH_FOR = 2 * 60 * 1000;
const AT_ONCE = 4;

/**
 * Whether your environments on acceptance answer. A check can take seconds (a cold start), so the
 * village never waits for it: `latest` gives what is known and checks the stale ones in the background.
 */
export class CheckEnvironments {
    private readonly probe: EnvironmentProbe;
    private readonly clock: Clock;
    private readonly known = new Map<string, EnvCheck>();
    private readonly checking = new Set<string>();

    constructor(probe: EnvironmentProbe, clock: Clock) {
        this.probe = probe;
        this.clock = clock;
    }

    latest(urls: string[]): Record<string, EnvCheck> {
        const stale = urls.filter(url => {
            if (this.checking.has(url)) return false;
            const known = this.known.get(url);
            return !known || this.clock.now() - known.at > FRESH_FOR;
        });
        if (stale.length) void this.check(stale);
        return Object.fromEntries(urls.map(url => [url, this.known.get(url) ?? { health: 'unknown', status: null, at: 0 }]));
    }

    /** Checks a few at a time, so acceptance is not flooded. Resolves when all are done. */
    async check(urls: string[]): Promise<void> {
        urls.forEach(url => this.checking.add(url));
        const queue = [...urls];
        const worker = async (): Promise<void> => {
            for (let url = queue.shift(); url; url = queue.shift()) {
                const status = await this.probe.status(url).catch(() => null);
                this.known.set(url, { health: healthOf(status), status, at: this.clock.now() });
                this.checking.delete(url);
            }
        };
        await Promise.all(Array.from({ length: Math.min(AT_ONCE, urls.length) }, worker));
    }
}
