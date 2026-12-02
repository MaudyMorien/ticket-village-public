import assert from 'node:assert/strict';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import type { Decoration } from '../../../contract/index.js';
import { FileDecorationStore } from './file-decoration-store.js';

const done = (num: number, doneAt: string): Decoration => ({
    key: `CAM-${num}`,
    title: `Issue ${num}`,
    url: `https://example.atlassian.net/browse/CAM-${num}`,
    doneAt,
});

describe('FileDecorationStore', () => {
    it('keeps every done issue it saw, oldest first, also when it drops out of the sprint', () => {
        const dir = mkdtempSync(join(tmpdir(), 'village-decorations-'));
        const store = new FileDecorationStore(dir);
        assert.deepEqual(store.remember([]), []);
        assert.ok(!existsSync(join(dir, 'done-issues.json')));
        store.remember([done(2, '2026-11-20T10:00:00Z'), done(1, '2026-11-10T10:00:00Z')]);
        const all = new FileDecorationStore(dir).remember([done(3, '2026-12-01T10:00:00Z'), done(2, '2026-11-25T10:00:00Z')]);
        assert.deepEqual(
            all.map(d => d.key),
            ['CAM-1', 'CAM-2', 'CAM-3'],
        );
        // The first time it went to done counts.
        assert.equal(all[1]?.doneAt, '2026-11-20T10:00:00Z');
    });
});
