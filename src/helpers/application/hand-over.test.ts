import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { HelperSession } from '../domain/helper-session.js';
import { HANDOVER_GIVES_UP, HANDOVER_PROMPT, HandOver } from './hand-over.js';
import { HelperRequestError } from './ports.js';
import { FakeRuntime, FakeStore, startNow } from './testing/fakes.js';

const session = (fields: Partial<HelperSession> = {}): HelperSession => ({
    id: 's1',
    state: 'idle',
    key: 'CAM-1' as IssueKey,
    keySource: 'prompt',
    project: null,
    terminalId: 't1',
    cwd: '/repo/.worktrees/cam-1',
    branch: 'feature/CAM-1',
    firstPrompt: 'Pak CAM-1 op',
    lastPrompt: '',
    lastMessage: 'Done with the first half.',
    waitingReason: '',
    context: 800_000,
    updatedAt: 10,
    ...fields,
});

function setup(auto = false) {
    let now = 100;
    const store = new FakeStore();
    const runtime = new FakeRuntime();
    runtime.terminals.push({ id: 't1', key: 'CAM-1' as IssueKey, project: null, title: 'CAM-1', alive: true, createdAt: 0 });
    const ended: string[] = [];
    const handOver = new HandOver(
        store,
        runtime,
        startNow(runtime),
        id => ended.push(id),
        { cwd: '/home', contextWindow: 1_000_000, auto },
        { now: () => now },
    );
    return { store, runtime, ended, handOver, later: (ms: number) => (now += ms), now: () => now };
}

describe('HandOver', () => {
    it('asks for a handover and starts a fresh helper in the same folder once it is written', async () => {
        const { store, runtime, ended, handOver, now } = setup();
        store.save(session());
        await handOver.request('s1');
        assert.deepEqual(runtime.typed, [['t1', HANDOVER_PROMPT]]);
        assert.deepEqual(handOver.writing(), ['s1']);

        // Still writing: nothing starts.
        store.save(session({ state: 'working', updatedAt: now() + 1 }));
        handOver.tick();
        assert.equal(runtime.started.length, 0);

        store.save(session({ state: 'idle', updatedAt: now() + 2, lastMessage: 'Handover: tests are left.' }));
        handOver.tick();
        assert.equal(runtime.started.length, 1);
        const fresh = runtime.started[0]!;
        assert.equal(fresh.key, 'CAM-1');
        assert.equal(fresh.cwd, '/repo/.worktrees/cam-1');
        assert.match(fresh.prompt ?? '', /^Pak CAM-1 op\n\n.*\n\nHandover: tests are left\./s);
        assert.deepEqual(ended, ['t1']);
        assert.deepEqual(handOver.writing(), []);
    });

    it('only hands over helpers in village terminals, with an issue or project', async () => {
        const { store, handOver } = setup();
        store.save(session({ id: 'app', terminalId: null }));
        store.save(session({ id: 'loose', key: null }));
        await assert.rejects(handOver.request('app'), HelperRequestError);
        await assert.rejects(handOver.request('loose'), HelperRequestError);
        await assert.rejects(handOver.request('gone'), HelperRequestError);
    });

    it('gives up on a helper that does not finish its handover', async () => {
        const { store, runtime, handOver, later } = setup();
        store.save(session());
        await handOver.request('s1');
        later(HANDOVER_GIVES_UP + 1);
        handOver.tick();
        assert.deepEqual(handOver.writing(), []);
        assert.equal(runtime.started.length, 0);
    });

    it('by itself asks a helper with a heavy backpack once it finished its turn, and only once', () => {
        const { store, runtime, handOver } = setup(true);
        store.save(session({ id: 'busy', state: 'working' }));
        store.save(session({ id: 'asks', state: 'waiting' }));
        store.save(session({ id: 'light', context: 300_000 }));
        store.save(session({ id: 'heavy', context: 500_000 }));
        handOver.tick();
        handOver.tick();
        assert.deepEqual(runtime.typed, [['t1', HANDOVER_PROMPT]]);
        assert.deepEqual(handOver.writing(), ['heavy']);
    });

    it('does nothing by itself without auto', () => {
        const { store, runtime, handOver } = setup(false);
        store.save(session());
        handOver.tick();
        assert.deepEqual(runtime.typed, []);
    });
});
