import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { BundleStore } from '../application/bundle-issues.js';
import type { Bundles, FinishedBundle } from '../domain/bundle.js';

/**
 * Your bundles in `state/bundles.json`: `{ "SprayPay": ["CAM-1", "CAM-2"] }`; the finished ones in
 * `state/finished-bundles.json`, the last one first (ADR 0074).
 */
export class FileBundleStore implements BundleStore {
    private readonly file: string;
    private readonly finishedFile: string;

    constructor(stateDir: string) {
        this.file = join(stateDir, 'bundles.json');
        this.finishedFile = join(stateDir, 'finished-bundles.json');
    }

    finished(): FinishedBundle[] {
        try {
            const data = JSON.parse(readFileSync(this.finishedFile, 'utf8')) as unknown;
            if (!Array.isArray(data)) return [];
            return data.flatMap((f: Partial<FinishedBundle>) =>
                f && typeof f.name === 'string' && typeof f.finishedAt === 'string' && Array.isArray(f.keys)
                    ? [{ name: f.name, keys: f.keys.filter((k): k is string => typeof k === 'string'), finishedAt: f.finishedAt }]
                    : [],
            );
        } catch {
            return [];
        }
    }

    saveFinished(finished: FinishedBundle[]): void {
        this.write(this.finishedFile, finished);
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
        this.write(this.file, bundles);
    }

    private write(file: string, data: unknown): void {
        mkdirSync(dirname(file), { recursive: true });
        const tmp = `${file}.${process.pid}.tmp`;
        writeFileSync(tmp, JSON.stringify(data, null, 1));
        renameSync(tmp, file);
    }
}
