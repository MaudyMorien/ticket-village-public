import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Decoration } from '../../../contract/index.js';
import type { DecorationStore } from '../application/decoration-store.js';

/**
 * Your issues that went to done, in `state/done-issues.json`. Written only when there is a new one.
 * (The older `decorations.json` held merged pull requests, from before done issues earned the decorations.)
 */
export class FileDecorationStore implements DecorationStore {
    private readonly file: string;

    constructor(stateDir: string) {
        this.file = join(stateDir, 'done-issues.json');
    }

    remember(done: Decoration[]): Decoration[] {
        const known = this.read();
        const ids = new Set(known.map(d => d.key));
        const fresh = done.filter(d => !ids.has(d.key) && ids.add(d.key));
        const all = [...known, ...fresh].sort((a, b) => Date.parse(a.doneAt) - Date.parse(b.doneAt));
        if (fresh.length) this.write(all);
        return all;
    }

    private read(): Decoration[] {
        try {
            const list = JSON.parse(readFileSync(this.file, 'utf8')) as unknown;
            return Array.isArray(list)
                ? (list as Decoration[]).filter(d => typeof d?.key === 'string' && typeof d.doneAt === 'string')
                : [];
        } catch {
            return [];
        }
    }

    private write(all: Decoration[]): void {
        mkdirSync(dirname(this.file), { recursive: true });
        const tmp = `${this.file}.${process.pid}.tmp`;
        writeFileSync(tmp, JSON.stringify(all, null, 1));
        renameSync(tmp, this.file);
    }
}
