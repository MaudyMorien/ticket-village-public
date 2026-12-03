import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { ProjectId } from '../../shared-kernel/project-id.js';
import { FakeProjects, FakeStore } from './testing/fakes.js';
import { type HookReport, RecordHookEvent } from './record-hook-event.js';

const report = (fields: Partial<HookReport>): HookReport => ({
    sessionId: 's1',
    event: 'UserPromptSubmit',
    cwd: '/repo',
    prompt: '',
    message: '',
    transcriptPath: '/t.jsonl',
    terminalId: null,
    ...fields,
});

function setup(branch = 'feature/CAM-9670') {
    const store = new FakeStore();
    const asked = { branch: 0, transcript: 0 };
    const record = new RecordHookEvent(
        store,
        {
            branchOf: () => {
                asked.branch++;
                return branch;
            },
        },
        {
            lastAssistantText: () => {
                asked.transcript++;
                return 'Klaar.';
            },
            contextUsed: () => 420_000,
        },
        new FakeProjects({ 'ticket-village': 'Ticket Village' }),
        { now: () => 42 },
    );
    return { store, asked, record };
}

describe('RecordHookEvent', () => {
    it('records a new session with the key from your first message', () => {
        const { store, record } = setup();
        record.execute(report({ prompt: 'Pak CAM-1 op' }));
        assert.equal(store.find('s1')?.key, 'CAM-1');
        assert.equal(store.find('s1')?.state, 'working');
        assert.equal(store.find('s1')?.updatedAt, 42);
    });

    it('only reads git and the transcript when the event needs them', () => {
        const { asked, record } = setup();
        record.execute(report({ event: 'SessionStart' }));
        record.execute(report({ event: 'PostToolUse' }));
        assert.deepEqual(asked, { branch: 1, transcript: 0 });
        record.execute(report({ event: 'Stop' }));
        assert.deepEqual(asked, { branch: 1, transcript: 1 });
    });

    it('keeps how full its memory was at its last answer', () => {
        const { store, record } = setup();
        record.execute(report({ event: 'PostToolUse' }));
        assert.equal(store.find('s1')?.context, null);
        record.execute(report({ event: 'Stop' }));
        assert.equal(store.find('s1')?.context, 420_000);
        record.execute(report({ event: 'UserPromptSubmit', prompt: 'Verder' }));
        assert.equal(store.find('s1')?.context, 420_000);
    });

    it('looks at the branch again when the session moved to another folder', () => {
        const store = new FakeStore();
        const branches: Record<string, string> = { '/repo': 'feature/CAM-9800', '/repo/.worktrees/cam-9133': 'feature/CAM-9133' };
        const record = new RecordHookEvent(
            store,
            { branchOf: cwd => branches[cwd] ?? '' },
            { lastAssistantText: () => '', contextUsed: () => null },
            new FakeProjects({}),
            { now: () => 42 },
        );
        record.execute(report({ event: 'SessionStart' }));
        assert.equal(store.find('s1')?.key, 'CAM-9800');
        record.execute(report({ event: 'Stop', cwd: '/repo/.worktrees/cam-9133' }));
        assert.equal(store.find('s1')?.key, 'CAM-9133');
    });

    it('keeps a link you made by hand over the branch', () => {
        const { store, record } = setup();
        record.execute(report({ event: 'SessionStart' }));
        assert.equal(store.find('s1')?.key, 'CAM-9670');
        store.link('s1', { key: null, project: null });
        record.execute(report({ prompt: 'ga verder' }));
        assert.equal(store.find('s1')?.key, null);
        assert.equal(store.find('s1')?.keySource, 'manual');
    });

    it('carries over what an ended session knew when it is resumed', () => {
        const { store, record } = setup('develop');
        record.execute(report({ prompt: 'Pak CAM-1 op' }));
        record.execute(report({ event: 'SessionEnd' }));
        assert.equal(store.running().length, 0);
        assert.equal(store.history()[0]?.endedAt, 42);
        record.execute(report({ event: 'SessionStart' }));
        assert.equal(store.find('s1')?.key, 'CAM-1' as IssueKey);
        assert.equal(store.find('s1')?.firstPrompt, 'Pak CAM-1 op');
    });

    it('puts a session in the private project whose folder it runs in, and keeps one you chose', () => {
        const { store, record } = setup('main');
        record.execute(report({ cwd: '/projects/ticket-village/client' }));
        assert.equal(store.find('s1')?.project, 'ticket-village');
        record.execute(report({ sessionId: 's2', cwd: '/elsewhere' }));
        assert.equal(store.find('s2')?.project, null);
        store.link('s2', { key: null, project: 'ticket-village' as ProjectId });
        record.execute(report({ sessionId: 's2', cwd: '/elsewhere', prompt: 'ga verder' }));
        assert.equal(store.find('s2')?.project, 'ticket-village');
    });

    it('keeps an ended project session so it can be continued', () => {
        const { store, record } = setup('main');
        record.execute(report({ cwd: '/projects/ticket-village' }));
        record.execute(report({ event: 'SessionEnd' }));
        assert.equal(store.history()[0]?.project, 'ticket-village');
    });
});
