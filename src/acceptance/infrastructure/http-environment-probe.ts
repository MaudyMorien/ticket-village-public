import type { EnvironmentProbe } from '../application/check-environments.js';

type Fetch = typeof globalThis.fetch;
const TIMEOUT = 20000;

/** Asks for an environment's front page without following redirects; only the status counts, not the page. */
export class HttpEnvironmentProbe implements EnvironmentProbe {
    private readonly fetch: Fetch;

    constructor(fetch: Fetch = globalThis.fetch) {
        this.fetch = fetch;
    }

    async status(url: string): Promise<number | null> {
        try {
            const res = await this.fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT) });
            await res.body?.cancel();
            return res.status;
        } catch {
            return null;
        }
    }
}
