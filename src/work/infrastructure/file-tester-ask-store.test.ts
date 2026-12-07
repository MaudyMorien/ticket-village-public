import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { parseIssueKey } from '../../shared-kernel/issue-key.js';
import { FileTesterAskStore } from './file-tester-ask-store.js';

const key = (k: string) => parseIssueKey(k)!;

describe('FileTesterAskStore', () => {
    it('remembers an ask, forgets it when taken back, and forgets the issues seen outside Testing', () => {
        const store = new FileTesterAskStore(mkdtempSync(join(tmpdir(), 'asks-')));
        assert.deepEqual(store.all(), {});
        store.set(key('CAM-1'), '2026-12-04T10:00:00.000Z');
        store.set(key('CAM-2'), '2026-12-04T11:00:00.000Z');
        store.set(key('CAM-1'), null);
        assert.deepEqual(store.all(), { 'CAM-2': '2026-12-04T11:00:00.000Z' });
        store.forget(new Set(['CAM-3']));
        assert.deepEqual(store.all(), { 'CAM-2': '2026-12-04T11:00:00.000Z' });
        store.forget(new Set(['CAM-2']));
        assert.deepEqual(store.all(), {});
    });
});
