import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { TesterAskStore } from '../application/tester-asks.js';

/** The issues you asked a tester for, in `state/testers-asked.json`: `{ "CAM-1": "2026-12-04T10:00:00Z" }`. */
export class FileTesterAskStore implements TesterAskStore {
    private readonly file: string;

    constructor(stateDir: string) {
        this.file = join(stateDir, 'testers-asked.json');
    }

    all(): Record<string, string> {
        try {
            const data = JSON.parse(readFileSync(this.file, 'utf8')) as unknown;
            if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
            return Object.fromEntries(Object.entries(data).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
        } catch {
            return {};
        }
    }

    set(key: IssueKey, at: string | null): void {
        const all = this.all();
        if (at) all[key] = at;
        else delete all[key];
        this.write(all);
    }

    keepOnly(keys: ReadonlySet<string>): void {
        const all = this.all();
        const kept = Object.fromEntries(Object.entries(all).filter(([key]) => keys.has(key)));
        if (Object.keys(kept).length !== Object.keys(all).length) this.write(kept);
    }

    private write(all: Record<string, string>): void {
        mkdirSync(dirname(this.file), { recursive: true });
        const tmp = `${this.file}.${process.pid}.tmp`;
        writeFileSync(tmp, JSON.stringify(all, null, 1));
        renameSync(tmp, this.file);
    }
}
