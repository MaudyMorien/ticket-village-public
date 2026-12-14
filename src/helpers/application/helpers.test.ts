import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { ProjectId } from '../../shared-kernel/project-id.js';
import type { HelperSession } from '../domain/helper-session.js';
import { ContinueHelper, EndHelper, LinkHelper, SendTask, StartHelper } from './helpers.js';
import type { DesktopApp } from './ports.js';
import { FakeProjects, FakeRuntime, FakeStore, startNow } from './testing/fakes.js';

const KEY = 'CAM-1' as IssueKey;
const VILLAGE = 'ticket-village' as ProjectId;
const projects = new FakeProjects({ 'ticket-village': 'Ticket Village' });
const clock = { now: () => 1_000_000 };
const size = { cols: 100, rows: 30 };
const session = (fields: Partial<HelperSession>): HelperSession =>
    ({ id: 's', state: 'idle', key: KEY, keySource: 'prompt', project: null, terminalId: null, cwd: '/repo', ...fields }) as HelperSession;

describe('SendTask', () => {
    let store: FakeStore;
    let runtime: FakeRuntime;
    let opened: string[];
    let send: SendTask;
    const request = {
        key: KEY,
        project: null,
        title: null,
        prompt: 'Schrijf testcases voor CAM-1',
        worktree: false,
        size,
        forceNew: false,
    };

    beforeEach(() => {
        store = new FakeStore();
        runtime = new FakeRuntime();
        opened = [];
        const desktop: DesktopApp = {
            open: async id => {
                opened.push(id);
                return { focused: true };
            },
        };
        const settings = { cwd: '/default' };
        send = new SendTask(
            store,
            runtime,
            desktop,
            new StartHelper(startNow(runtime), settings, projects, clock),
            new ContinueHelper(store, startNow(runtime), settings, projects),
        );
    });

    it('types into the running terminal and starts nothing new', async () => {
        runtime.terminals.push({ id: 't0', key: KEY, project: null, title: 'CAM-1', alive: true, createdAt: 0 });
        const result = await send.execute(request);
        assert.equal(result.outcome, 'typed');
        assert.deepEqual(runtime.typed, [['t0', 'Schrijf testcases voor CAM-1']]);
        assert.equal(runtime.started.length, 0);
    });

    it('brings the desktop app to the front for a helper that runs there', async () => {
        store.live.push(session({ id: 'app-1' }));
        assert.deepEqual(await send.execute(request), { outcome: 'app', sessionId: 'app-1', focused: true, error: null });
        assert.deepEqual(opened, ['app-1']);
    });

    it('still says where the helper is when the app cannot be opened', async () => {
        store.live.push(session({ id: 'app-1' }));
        const failing = new SendTask(
            store,
            runtime,
            {
                open: async () => {
                    throw new Error('requires signing in');
                },
            },
            new StartHelper(startNow(runtime), { cwd: '/' }, projects, clock),
            new ContinueHelper(store, startNow(runtime), { cwd: '/' }, projects),
        );
        assert.deepEqual(await failing.execute(request), {
            outcome: 'app',
            sessionId: 'app-1',
            focused: false,
            error: 'requires signing in',
        });
    });

    it('resumes the last helper in its own folder, with the task', async () => {
        store.old.push(session({ id: 'old-1', state: 'ended', cwd: '/worktree' }));
        const result = await send.execute(request);
        assert.equal(result.outcome, 'resumed');
        assert.deepEqual(runtime.started[0], {
            key: KEY,
            project: null,
            title: 'CAM-1 ↺',
            cwd: '/worktree',
            prompt: 'Schrijf testcases voor CAM-1',
            resume: 'old-1',
            worktree: null,
            size,
        });
    });

    it('starts a new helper in its own worktree when asked', async () => {
        store.old.push(session({ id: 'old-1', state: 'ended' }));
        const result = await send.execute({ ...request, forceNew: true, worktree: true });
        assert.equal(result.outcome, 'started');
        assert.equal(runtime.started[0]?.resume, null);
        assert.equal(runtime.started[0]?.cwd, '/default');
        assert.equal(runtime.started[0]?.worktree, `village-cam-1-${(1_000_000).toString(36)}`);
        assert.equal(runtime.started[0]?.title, 'CAM-1 ⎇');
    });

    it('sends a task for a private project to its helper, or starts one in its folder', async () => {
        store.live.push(session({ id: 'issue-helper' }), session({ id: 'project-helper', key: null, project: VILLAGE }));
        const forProject = { ...request, key: null, project: VILLAGE, prompt: 'Maak de legenda groter' };
        assert.deepEqual(await send.execute(forProject), { outcome: 'app', sessionId: 'project-helper', focused: true, error: null });
        store.live = [];
        const started = await send.execute(forProject);
        assert.equal(started.outcome, 'started');
        assert.deepEqual(
            [runtime.started[0]?.project, runtime.started[0]?.key, runtime.started[0]?.cwd, runtime.started[0]?.title],
            [VILLAGE, null, '/projects/ticket-village', 'Ticket Village'],
        );
    });
});

describe('StartHelper', () => {
    it('refuses a helper without a prompt', () => {
        const start = new StartHelper(startNow(new FakeRuntime()), { cwd: '/' }, projects, clock);
        assert.throws(() => start.execute({ key: KEY, project: null, title: null, prompt: '  ', worktree: false, size }), {
            reason: 'invalid',
        });
    });
    it('refuses a project that is not in projects.json', () => {
        const start = new StartHelper(startNow(new FakeRuntime()), { cwd: '/' }, projects, clock);
        assert.throws(() => start.execute({ key: null, project: 'gone' as ProjectId, title: null, prompt: 'x', worktree: false, size }), {
            reason: 'invalid',
        });
    });
    it('names the tab after the pull request when there is no key', () => {
        const runtime = new FakeRuntime();
        new StartHelper(startNow(runtime), { cwd: '/' }, projects, clock).execute({
            key: null,
            project: null,
            title: '#2668',
            prompt: 'Review it',
            worktree: false,
            size,
        });
        assert.equal(runtime.started[0]?.title, '#2668');
    });
    it("marks a bundle's foreman in his first message and names the tab after the bundle", () => {
        const runtime = new FakeRuntime();
        new StartHelper(startNow(runtime), { cwd: '/' }, projects, clock).execute({
            key: KEY,
            project: null,
            title: null,
            prompt: 'Read CAM-1',
            worktree: false,
            size,
            bundle: 'SprayPay',
        });
        assert.deepEqual(
            [runtime.started[0]?.title, runtime.started[0]?.prompt, runtime.started[0]?.key],
            ['Bundle SprayPay', '[bundle: SprayPay] Read CAM-1', null],
        );
    });
});

describe('ContinueHelper', () => {
    it('only continues a helper that ended', () => {
        const store = new FakeStore();
        store.live.push(session({ id: 'busy' }));
        assert.throws(() => new ContinueHelper(store, startNow(new FakeRuntime()), { cwd: '/' }, projects).execute('busy', null, size), {
            reason: 'notFound',
        });
    });
});

describe('EndHelper', () => {
    it('closes the terminal and ends the session in it', () => {
        const store = new FakeStore();
        const runtime = new FakeRuntime();
        store.live.push(session({ id: 's1', terminalId: 't1' }), session({ id: 's2', terminalId: 't2' }));
        new EndHelper(store, runtime, clock).close('t1');
        assert.deepEqual(runtime.closed, ['t1']);
        assert.deepEqual(
            store.live.map(s => s.id),
            ['s2'],
        );
        assert.equal(store.old[0]?.endedAt, 1_000_000);
    });
});

describe('LinkHelper', () => {
    it('refuses a session the village does not know', () => {
        assert.throws(() => new LinkHelper(new FakeStore(), projects).execute('nope', { key: KEY, project: null }), { reason: 'notFound' });
    });
    it('moves a helper to a private project, and only to one that exists', () => {
        const store = new FakeStore();
        store.live.push(session({ id: 's1' }));
        const link = new LinkHelper(store, projects);
        link.execute('s1', { key: KEY, project: VILLAGE });
        assert.deepEqual(store.linkOf('s1'), { key: null, project: VILLAGE });
        assert.throws(() => link.execute('s1', { key: null, project: 'gone' as ProjectId }), { reason: 'invalid' });
    });
});
