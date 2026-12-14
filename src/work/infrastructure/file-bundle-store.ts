import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { BundleStore } from '../application/bundle-issues.js';
import type { Bundles } from '../domain/bundle.js';

/** Your bundles in `state/bundles.json`: `{ "SprayPay": ["CAM-1", "CAM-2"] }`. */
export class FileBundleStore implements BundleStore {
    private readonly file: string;

    constructor(stateDir: string) {
        this.file = join(stateDir, 'bundles.json');
    }

    all(): Bundles {
        try {
            const data = JSON.parse(readFileSync(this.file, 'utf8')) as unknown;
            if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
            const bundles: Bundles = {};
            for (const [name, keys] of Object.entries(data)) {
                const valid = Array.isArray(keys) ? keys.filter((k): k is string => typeof k === 'string') : [];
                if (valid.length) bundles[name] = valid;
            }
            return bundles;
        } catch {
            return {};
        }
    }

    save(bundles: Bundles): void {
        mkdirSync(dirname(this.file), { recursive: true });
        const tmp = `${this.file}.${process.pid}.tmp`;
        writeFileSync(tmp, JSON.stringify(bundles, null, 1));
        renameSync(tmp, this.file);
    }
}
