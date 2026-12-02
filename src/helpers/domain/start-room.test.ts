import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { countWorking, mayStart, STARTING_GRACE } from './start-room.js';

const room = { working: 0, maxWorking: 3, memoryFree: 50, minMemoryFree: 15 };

describe('mayStart', () => {
    it('lets a helper start while there is room', () => {
        assert.deepEqual(mayStart(room), { go: true });
    });

    it('waits when the most helpers are at work', () => {
        assert.deepEqual(mayStart({ ...room, working: 3 }), { go: false, reason: 'busy' });
    });

    it('waits when too little memory is free, and checks the helpers first', () => {
        assert.deepEqual(mayStart({ ...room, memoryFree: 10 }), { go: false, reason: 'memory' });
        assert.deepEqual(mayStart({ ...room, working: 3, memoryFree: 10 }), { go: false, reason: 'busy' });
    });

    it('has no limit at 0, and starts when the computer does not say how much memory is free', () => {
        assert.deepEqual(mayStart({ ...room, maxWorking: 0, working: 12 }), { go: true });
        assert.deepEqual(mayStart({ ...room, minMemoryFree: 0, memoryFree: 1 }), { go: true });
        assert.deepEqual(mayStart({ ...room, memoryFree: null }), { go: true });
    });
});

describe('countWorking', () => {
    const now = 1_000_000;
    const terminal = (id: string, createdAt: number, alive = true) => ({ id, key: null, project: null, alive, createdAt });

    it('counts working sessions anywhere, not idle or waiting ones', () => {
        const running = [
            { state: 'working' as const, terminalId: 't1' },
            { state: 'working' as const, terminalId: null },
            { state: 'idle' as const, terminalId: 't2' },
            { state: 'waiting' as const, terminalId: null },
        ];
        assert.equal(countWorking([terminal('t1', 0), terminal('t2', 0)], running, now), 2);
    });

    it('counts a terminal that just started and has not reported in, until the grace is over', () => {
        assert.equal(countWorking([terminal('t3', now - 1000)], [], now), 1);
        assert.equal(countWorking([terminal('t3', now - STARTING_GRACE)], [], now), 0);
        assert.equal(countWorking([terminal('t3', now - 1000, false)], [], now), 0);
    });
});
