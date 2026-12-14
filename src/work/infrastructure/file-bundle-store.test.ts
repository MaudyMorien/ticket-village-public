import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { FileBundleStore } from './file-bundle-store.js';

describe('FileBundleStore', () => {
    it('keeps bundles in a file, and reads nothing from a missing or broken one', () => {
        const dir = mkdtempSync(join(tmpdir(), 'bundles-'));
        try {
            const store = new FileBundleStore(join(dir, 'state'));
            assert.deepEqual(store.all(), {});
            store.save({ SprayPay: ['CAM-1', 'CAM-2'] });
            assert.deepEqual(new FileBundleStore(join(dir, 'state')).all(), { SprayPay: ['CAM-1', 'CAM-2'] });
            writeFileSync(join(dir, 'state', 'bundles.json'), '{"A": "CAM-1", "B": ["CAM-3", 4]}');
            assert.deepEqual(store.all(), { B: ['CAM-3'] });
            writeFileSync(join(dir, 'state', 'bundles.json'), 'not json');
            assert.deepEqual(store.all(), {});
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
});
