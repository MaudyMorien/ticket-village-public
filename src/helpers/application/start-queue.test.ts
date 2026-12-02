import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { HelperSession } from '../domain/helper-session.js';
import type { StartInTerminal } from './ports.js';
import { StartQueue } from './start-queue.js';
import { FakeRuntime, FakeStore } from './testing/fakes.js';

const request = (key: string): StartInTerminal => ({
    key: key as IssueKey,
    project: null,
    title: key,
    cwd: '/repo',
    prompt: `Pick up ${key}`,
    resume: null,
    worktree: null,
    size: { cols: 100, rows: 30 },
});
const working = (id: string, terminalId: string): HelperSession =>
    ({ id, state: 'working', key: null, keySource: null, project: null, terminalId, cwd: '/repo' }) as HelperSession;

describe('StartQueue', () => {
    let runtime: FakeRuntime;
    let store: FakeStore;
    let memory: number | null;
    let now: number;
    let queue: StartQueue;

    beforeEach(() => {
        runtime = new FakeRuntime();
        store = new FakeStore();
        memory = 50;
        // The fake runtime starts terminals at 0: within the grace, so they count as starting.
        now = 1000;
        queue = new StartQueue(runtime, store, { freePercent: () => memory }, { maxWorking: 2, minMemoryFree: 15 }, { now: () => now });
    });

    /** The terminals the fake runtime started report in as working helpers. */
    const reportIn = (): void => runtime.terminals.forEach((t, i) => store.save(working(`s${i}`, t.id)));

    it('starts helpers while there is room, and puts the next in line', () => {
        assert.equal(queue.start(request('CAM-1')).kind, 'started');
        assert.equal(queue.start(request('CAM-2')).kind, 'started');
        const third = queue.start(request('CAM-3'));
        assert.equal(third.kind, 'queued');
        assert.equal(third.kind === 'queued' && third.queued.reason, 'busy');
        assert.equal(runtime.started.length, 2);
        assert.deepEqual(
            queue.list().map(q => q.key),
            ['CAM-3'],
        );
    });

    it('waits for memory, whatever the number of helpers', () => {
        memory = 10;
        const result = queue.start(request('CAM-1'));
        assert.equal(result.kind === 'queued' && result.queued.reason, 'memory');
        assert.equal(runtime.started.length, 0);
    });

    it('starts the first in line when a helper finishes, one at a time', () => {
        queue.start(request('CAM-1'));
        queue.start(request('CAM-2'));
        reportIn();
        queue.start(request('CAM-3'));
        queue.start(request('CAM-4'));
        assert.equal(queue.drain(), null);
        store.live = store.live.map(s => (s.id === 's0' ? { ...s, state: 'idle' } : s));
        assert.equal(queue.drain()?.title, 'CAM-3');
        // CAM-3's terminal counts as starting, so CAM-4 waits for the next one to finish.
        assert.equal(queue.drain(), null);
        assert.deepEqual(
            queue.list().map(q => q.key),
            ['CAM-4'],
        );
    });

    it('keeps the line first come, first served', () => {
        memory = 10;
        queue.start(request('CAM-1'));
        memory = 50;
        // There is room again, but CAM-1 was first: CAM-2 waits behind it until the line moves.
        assert.equal(queue.start(request('CAM-2')).kind, 'queued');
        assert.equal(queue.drain()?.title, 'CAM-1');
    });

    it('brings the reason of who waits up to date', () => {
        queue.start(request('CAM-1'));
        queue.start(request('CAM-2'));
        reportIn();
        queue.start(request('CAM-3'));
        store.live = [];
        runtime.terminals = [];
        memory = 5;
        queue.drain();
        assert.equal(queue.list()[0]?.reason, 'memory');
    });

    it('takes a helper out of the line', () => {
        memory = 10;
        const result = queue.start(request('CAM-1'));
        assert.equal(result.kind, 'queued');
        assert.equal(queue.cancel(result.kind === 'queued' ? result.queued.id : ''), true);
        assert.equal(queue.cancel('q99'), false);
        assert.deepEqual(queue.list(), []);
    });

    it('says how busy the computer is', () => {
        queue.start(request('CAM-1'));
        assert.deepEqual(queue.room(), { working: 1, maxWorking: 2, memoryFree: 50, minMemoryFree: 15 });
    });
});
