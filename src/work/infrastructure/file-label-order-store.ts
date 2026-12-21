import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { findIssueKeys, type IssueKey } from '../../shared-kernel/issue-key.js';
import type { LabelOrderStore } from '../application/order-label-group.js';

/** The order of each label group in `state/label-orders.json`: `{ "security": ["CAM-2", "CAM-1"] }` (ADR 0073). */
export class FileLabelOrderStore implements LabelOrderStore {
    private readonly file: string;

    constructor(stateDir: string) {
        this.file = join(stateDir, 'label-orders.json');
    }

    all(): Record<string, IssueKey[]> {
        try {
            const data = JSON.parse(readFileSync(this.file, 'utf8')) as unknown;
            if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
            const orders: Record<string, IssueKey[]> = {};
            for (const [label, keys] of Object.entries(data)) {
                const valid = Array.isArray(keys) ? findIssueKeys(keys.filter(k => typeof k === 'string').join(' ')) : [];
                if (valid.length) orders[label] = valid;
            }
            return orders;
        } catch {
            return {};
        }
    }

    save(orders: Record<string, IssueKey[]>): void {
        mkdirSync(dirname(this.file), { recursive: true });
        const tmp = `${this.file}.${process.pid}.tmp`;
        writeFileSync(tmp, JSON.stringify(orders, null, 1));
        renameSync(tmp, this.file);
    }
}
