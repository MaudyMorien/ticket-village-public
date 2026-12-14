import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Issue } from '../contract/index.js';
import { bundleForeman, bundleRows, bundleSummary } from './bundles.js';

const issue = (key: string, status: Issue['status'], statusName: string): Issue =>
    ({ key, title: key, type: 'story', status, statusName, owner: 'me', ownerName: 'You', epic: null, updated: '', mail: [] }) as Issue;

describe('bundles', () => {
    it('lists the furthest first, and the ones outside the sprint last', () => {
        const rows = bundleRows({ name: 'SprayPay', keys: ['CAM-9', 'CAM-10', 'CAM-2', 'CAM-1'] }, [
            issue('CAM-10', 'acc', 'Testen'),
            issue('CAM-1', 'staging', 'Staging'),
            issue('CAM-2', 'acc', 'Testen'),
        ]);
        assert.deepEqual(
            rows.map(r => r.key),
            ['CAM-1', 'CAM-2', 'CAM-10', 'CAM-9'],
        );
        assert.equal(bundleSummary(rows), '1 in Staging, 2 in Testen, 1 not in the sprint');
    });

    it('finds the foreman at work for a bundle, or else the last one that ended', () => {
        const s = (id: string, bundle: string | null, updatedAt = 0) => ({
            id,
            bundle,
            state: 'working' as const,
            terminalId: null,
            updatedAt,
        });
        assert.equal(bundleForeman('spraypay', [s('a', null), s('b', 'SprayPay', 1), s('c', 'SprayPay', 2)], []).working?.id, 'c');
        assert.deepEqual(bundleForeman('SprayPay', [], [s('old', 'Other'), s('last', 'SprayPay')]), {
            working: null,
            last: s('last', 'SprayPay'),
        });
    });
});
