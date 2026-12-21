import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { IssueKey } from '../../shared-kernel/issue-key.js';
import { OrderLabelGroup } from './order-label-group.js';

const memory = () => {
    let orders: Record<string, IssueKey[]> = {};
    return { all: () => ({ ...orders }), save: (o: Record<string, IssueKey[]>) => (orders = o) };
};

describe('OrderLabelGroup', () => {
    it('keeps the order of a followed label, keys once and in capitals', () => {
        const store = memory();
        const order = new OrderLabelGroup(store, ['security']);
        assert.deepEqual(order.execute('Security', ['CAM-2', 'cam-1', 'CAM-2', 'nonsense']), ['CAM-2', 'CAM-1']);
        assert.deepEqual(store.all(), { security: ['CAM-2', 'CAM-1'] });
        order.execute('security', []);
        assert.deepEqual(store.all(), {});
    });
    it('refuses a label the village does not follow', () => {
        assert.throws(() => new OrderLabelGroup(memory(), ['security']).execute('privacy', ['CAM-1']), RangeError);
    });
});
