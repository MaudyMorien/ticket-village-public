import { resolve4 } from 'node:dns/promises';
import type { NameResolver } from '../application/check-sites.js';

const GONE = new Set(['ENOTFOUND', 'ENODATA', 'NXDOMAIN']);

/** Looks up a name's IPv4 addresses through this computer's resolver. */
export class DnsNameResolver implements NameResolver {
    async addresses(host: string): Promise<string[] | null> {
        try {
            return (await resolve4(host)).sort();
        } catch (err) {
            return GONE.has((err as NodeJS.ErrnoException).code ?? '') ? [] : null;
        }
    }
}
