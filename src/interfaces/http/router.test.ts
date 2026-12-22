import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import type { SessionsResponse, Standup, World } from '../../../contract/index.js';
import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { NewWorkItem } from '../../work/application/create-work-item.js';
import { DesktopAppError, HelperRequestError, type RuntimeTerminal, type TerminalConsole } from '../../helpers/application/ports.js';
import { helperRoutes, type HelperUseCases } from './helper-routes.js';
import { hostingRoutes } from './hosting-routes.js';
import { libraryRoutes } from './library-routes.js';
import { originGuard } from './http.js';
import { router } from './router.js';
import { staticFiles } from './static-files.js';
import { terminalRoutes, type TerminalUseCases } from './terminal-routes.js';
import { villageRoutes } from './village-routes.js';
import { bundleRoutes } from './bundle-routes.js';
import { BundleIssues } from '../../work/application/bundle-issues.js';
import type { Bundles, FinishedBundle } from '../../work/domain/bundle.js';

const ORIGIN = 'http://village.test';
const book = {
    id: 'oracle/docs.md',
    shelf: 'MTG-Oracle',
    title: 'Docs',
    description: 'Docs too',
    kind: 'feedback' as const,
    updated: null,
};
const terminal: RuntimeTerminal = { id: 't1', key: null, project: null, title: 'Helper', alive: true, createdAt: 0 };
const sent: unknown[] = [];
const testers: [string, boolean][] = [];
const created: NewWorkItem[] = [];
const moved: [string, string][] = [];
const commented: [string, string][] = [];
const edited: [string, string, string][] = [];
const written: [string, string][] = [];

const helpers: HelperUseCases & TerminalUseCases = {
    listHelpers: { execute: () => ({ running: [], history: [] }) },
    linkHelper: {
        execute: id => {
            if (id !== 'known') throw new HelperRequestError('notFound', 'That session is not known to the village.');
        },
    },
    sendTask: {
        execute: async request => {
            sent.push(request);
            return { outcome: 'started', terminal };
        },
    },
    openInDesktopApp: {
        execute: async () => {
            throw new DesktopAppError('requires signing in', 'claude --desktop --resume s1');
        },
    },
    listTasks: { execute: async () => ({ issue: [], pr: {} }) },
    handOver: {
        request: async (id: string) => {
            handedOver.push(id);
        },
        writing: () => handedOver,
        auto: false,
    },
    startHelper: { execute: () => ({ kind: 'started', terminal }) },
    continueHelper: {
        execute: () => ({
            kind: 'queued',
            queued: { id: 'q1', key: null, project: null, title: 'CAM-1 ↺', queuedAt: 5, reason: 'memory' },
        }),
    },
    endHelper: { close: () => {} },
    queue: {
        list: () => [{ id: 'q1', key: null, project: null, title: 'CAM-1', queuedAt: 5, reason: 'busy' }],
        room: () => ({ working: 3, maxWorking: 3, memoryFree: 40, minMemoryFree: 15 }),
        cancel: id => id === 'q1',
    },
};
const terminals: TerminalConsole = {
    list: () => [terminal],
    has: id => id === 't1',
    watch: (_id, listener) => {
        listener.output(new TextEncoder().encode('hello'));
        listener.exit();
        return () => {};
    },
    write: (id, data) => written.push([id, data]),
    resize: () => {},
};

let server: Server;
let base = '';
const dir = mkdtempSync(join(tmpdir(), 'village-http-'));

before(async () => {
    writeFileSync(join(dir, 'index.html'), '<h1>village</h1>');
    const guard = originGuard([ORIGIN]);
    const handle = router([
        villageRoutes(
            { execute: async ({ fresh }) => ({ generatedAt: fresh ? 2 : 1 }) as World },
            { execute: async () => ({ text: 'Yesterday' }) as Standup },
            { execute: (key, asked) => void testers.push([key, asked]) },
            guard,
            {
                execute: async item => {
                    if (!item.title.trim()) throw new RangeError('A new issue needs a title.');
                    if (item.title === 'down') throw new Error('Jira answered 500');
                    created.push(item);
                    return 'CAM-9900' as IssueKey;
                },
            },
            {
                execute: async (key, to) => {
                    if (key === 'CAM-404') throw new Error('Jira offers no way');
                    moved.push([key, to]);
                },
            },
            {
                execute: async (key, text) => {
                    if (!text.trim()) throw new RangeError('A comment needs some text.');
                    if (key === 'CAM-404') throw new Error('Jira answered 404');
                    commented.push([key, text]);
                    return '82004';
                },
                edit: async (key, id, text) => {
                    if (!/^\d+$/.test(id)) throw new RangeError('Not a comment id.');
                    if (id === '1') throw new Error('Comment 1 on CAM-7 is not yours.');
                    edited.push([key, id, text]);
                },
            },
        ),
        helperRoutes(helpers, guard),
        libraryRoutes({
            listShelves: {
                execute: () => [{ name: 'MTG-Oracle', books: [{ ...book, path: '/secret/docs.md' }] }],
            },
            readBook: { execute: id => (id === book.id ? { ...book, path: '/m/docs.md', text: 'Ship docs.' } : null) },
        }),
        terminalRoutes(helpers, terminals, guard),
        hostingRoutes(
            {
                execute: async project =>
                    project === 'mtg-oracle'
                        ? { ok: true, action: 'restart', name: 'Expensive Paper' }
                        : { ok: false, status: 404, error: 'That project has no server.' },
            },
            guard,
            line => logged.push(line),
        ),
        bundleRoutes(
            new BundleIssues(
                {
                    all: () => bundleStore,
                    save: bundles => void (bundleStore = bundles),
                    finished: () => finishedStore,
                    saveFinished: finished => void (finishedStore = finished),
                },
                { now: () => Date.parse('2026-12-21T10:00:00Z') },
            ),
            guard,
        ),
        staticFiles({ publicDir: dir, clientDir: join(dir, 'client') }),
    ]);
    server = createServer((req, res) => void handle(req, res));
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => {
    server.closeAllConnections();
    server.close();
    rmSync(dir, { recursive: true, force: true });
});

const post = (path: string, body: unknown, origin: string | null = ORIGIN, method = 'POST') =>
    fetch(base + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}) },
        body: JSON.stringify(body),
    });

let bundleStore: Bundles = {};
let finishedStore: FinishedBundle[] = [];
const handedOver: string[] = [];
const logged: string[] = [];

describe('HTTP interface', () => {
    it('asks a helper for its handover and lists it as handing over', async () => {
        assert.equal((await post('/api/sessions/s1/handover', {})).status, 202);
        assert.equal((await post('/api/sessions/s1/handover', {}, 'http://evil.test')).status, 403);
        const body = (await (await fetch(`${base}/api/sessions`)).json()) as { autoHandover: boolean };
        assert.deepEqual(handedOver, ['s1']);
        assert.equal(body.autoHandover, false);
    });

    it("restarts a project's server only for the village itself", async () => {
        const ok = await post('/api/projects/mtg-oracle/server/power', {});
        assert.equal(ok.status, 202);
        assert.deepEqual(await ok.json(), { action: 'restart', name: 'Expensive Paper' });
        assert.equal((await post('/api/projects/other/server/power', {})).status, 404);
        assert.equal((await post('/api/projects/mtg-oracle/server/power', {}, 'http://evil.test')).status, 403);
        assert.deepEqual(logged, [
            'Server of mtg-oracle: restarting Expensive Paper.',
            'Server of other: not restarted or started (404): That project has no server.',
        ]);
    });

    it('lets the village put up a new issue, and says what was wrong', async () => {
        const res = await post('/api/issues', { type: 'bug', title: 'Kassa', description: 'Stap 1' });
        assert.equal(res.status, 201);
        assert.deepEqual(await res.json(), { key: 'CAM-9900' });
        assert.deepEqual(created, [{ type: 'bug', title: 'Kassa', description: 'Stap 1' }]);
        assert.equal((await post('/api/issues', { type: 'epic', title: 'x' })).status, 400);
        assert.equal((await post('/api/issues', { type: 'story', title: ' ' })).status, 400);
        assert.equal((await post('/api/issues', { type: 'story', title: 'down' })).status, 502);
        assert.equal((await post('/api/issues', { type: 'story', title: 'x' }, 'http://evil.test')).status, 403);
        assert.equal(created.length, 1);
    });

    it('moves an issue to a stage that may be set by hand, only from the village', async () => {
        assert.equal((await post('/api/issues/cam-7/stage', { to: 'acc' })).status, 200);
        assert.equal((await post('/api/issues/CAM-7/stage', { to: 'review' })).status, 400);
        assert.equal((await post('/api/issues/CAM-7/stage', { to: 'done' })).status, 400);
        assert.equal((await post('/api/issues/CAM-404/stage', { to: 'staging' })).status, 502);
        assert.equal((await post('/api/issues/CAM-7/stage', { to: 'acc' }, 'http://evil.test')).status, 403);
        assert.deepEqual(moved, [['CAM-7', 'acc']]);
    });

    it('places a comment in your name, only with the village as Origin', async () => {
        const placed = await post('/api/issues/cam-7/comments', { text: '**TC1** werkt' });
        assert.equal(placed.status, 201);
        assert.deepEqual(await placed.json(), { ok: true, id: '82004' });
        assert.equal((await post('/api/issues/CAM-7/comments', { text: ' ' })).status, 400);
        assert.equal((await post('/api/issues/CAM-7/comments', { text: 3 })).status, 400);
        assert.equal((await post('/api/issues/CAM-404/comments', { text: 'x' })).status, 502);
        assert.equal((await post('/api/issues/CAM-7/comments', { text: 'x' }, null)).status, 403);
        assert.deepEqual(commented, [['CAM-7', '**TC1** werkt']]);
    });

    it('rewrites one of your comments, only with the village as Origin', async () => {
        const edit = (path: string, body: unknown, origin: string | null = ORIGIN) => post(path, body, origin);
        assert.equal((await edit('/api/issues/cam-7/comments/82004', { text: 'Bijgewerkt' })).status, 200);
        assert.equal((await edit('/api/issues/CAM-7/comments/abc', { text: 'x' })).status, 400);
        assert.equal((await edit('/api/issues/CAM-7/comments/82004', { text: 3 })).status, 400);
        assert.equal((await edit('/api/issues/CAM-7/comments/1', { text: 'x' })).status, 502);
        assert.equal((await edit('/api/issues/CAM-7/comments/82004', { text: 'x' }, null)).status, 403);
        assert.deepEqual(edited, [['CAM-7', '82004', 'Bijgewerkt']]);
    });

    it('marks the tester of an issue as asked, or not, only from the village', async () => {
        assert.equal((await post('/api/issues/cam-7/tester', { asked: true })).status, 200);
        assert.equal((await post('/api/issues/CAM-7/tester', {})).status, 200);
        assert.equal((await post('/api/issues/nope/tester', { asked: true })).status, 400);
        assert.equal((await post('/api/issues/CAM-7/tester', { asked: true }, 'http://evil.test')).status, 403);
        assert.deepEqual(testers, [
            ['CAM-7', true],
            ['CAM-7', false],
        ]);
    });

    it('serves the village, fresh on request', async () => {
        assert.equal(((await (await fetch(`${base}/api/world`)).json()) as World).generatedAt, 1);
        assert.equal(((await (await fetch(`${base}/api/world?fresh=1`)).json()) as World).generatedAt, 2);
    });

    it('sends a task with the key and size from the request', async () => {
        const res = await post('/api/tasks/send', { key: 'cam-1', prompt: 'Pak CAM-1 op', cols: 90 });
        assert.equal(res.status, 200);
        assert.deepEqual(await res.json(), { outcome: 'started', terminal });
        assert.deepEqual(sent.at(-1), {
            key: 'CAM-1',
            project: null,
            title: null,
            prompt: 'Pak CAM-1 op',
            forceNew: false,
            pr: null,
            worktree: false,
            purpose: null,
            bundle: null,
            library: false,
            lab: false,
            labelGroup: null,
            size: { cols: 90, rows: 32 },
        });
        // A test from the laboratory says so; anything else is no purpose.
        await post('/api/tasks/send', { key: 'CAM-1', prompt: 'Test CAM-1', forceNew: true, purpose: 'test' });
        assert.equal((sent.at(-1) as { purpose: string }).purpose, 'test');
        await post('/api/tasks/send', { key: 'CAM-1', prompt: 'x', purpose: 'rm -rf' });
        assert.equal((sent.at(-1) as { purpose: null }).purpose, null);
    });

    it('sends a task about a pull request and refuses one that is not', async () => {
        await post('/api/tasks/send', { key: null, pr: { repo: 'acme/shop', num: 12 }, prompt: 'Review it' });
        assert.deepEqual((sent.at(-1) as { pr: object }).pr, { repo: 'acme/shop', num: 12 });
        assert.equal((await post('/api/tasks/send', { pr: { repo: 'not a repo', num: 1 }, prompt: 'x' })).status, 400);
    });

    it('sends a task for a private project and refuses a project id that is not one', async () => {
        assert.equal((await post('/api/tasks/send', { key: null, project: 'mtg-oracle', prompt: 'x' })).status, 200);
        assert.deepEqual((sent.at(-1) as { project: string }).project, 'mtg-oracle');
        assert.equal((await post('/api/tasks/send', { project: '../MTG', prompt: 'x' })).status, 400);
    });

    it('lists the library without file paths and gives a book only by its id', async () => {
        const shelves = (await (await fetch(`${base}/api/library`)).json()) as { shelves: { books: object[] }[] };
        assert.deepEqual(shelves.shelves[0]?.books[0], book);
        const found = await fetch(`${base}/api/library/book?id=${encodeURIComponent(book.id)}`);
        assert.equal(((await found.json()) as { text: string }).text, 'Ship docs.');
        assert.equal((await fetch(`${base}/api/library/book?id=..%2F..%2Fetc%2Fpasswd`)).status, 404);
    });

    it('serves the stand-up', async () => {
        const res = await fetch(`${base}/api/standup`);
        assert.deepEqual(await res.json(), { text: 'Yesterday' });
    });

    it('refuses anything that does not come from the village page', async () => {
        assert.equal((await post('/api/tasks/send', { key: 'CAM-1', prompt: 'x' }, null)).status, 403);
        assert.equal((await post('/api/tasks/send', { key: 'CAM-1', prompt: 'x' }, 'https://evil.test')).status, 403);
        assert.equal((await post('/api/terminals/t1/input', { data: 'rm -rf /' }, null)).status, 403);
        assert.deepEqual(written, []);
    });

    it('refuses what is not an issue key, and answers 404 for what is unknown', async () => {
        assert.equal((await post('/api/tasks/send', { key: 'CAM-1; rm', prompt: 'x' })).status, 400);
        assert.equal((await post('/api/sessions/unknown/link', { key: null })).status, 404);
        assert.equal((await post('/api/sessions/known/link', { key: 'CAM-2' })).status, 200);
        assert.equal((await post('/api/terminals/gone/input', { data: 'x' })).status, 404);
    });

    it('hands back the command when the desktop app does not open', async () => {
        const res = await post('/api/open-session', { id: 's1' });
        assert.equal(res.status, 500);
        assert.deepEqual(await res.json(), { error: 'requires signing in', command: 'claude --desktop --resume s1' });
    });

    it('streams a terminal as server-sent events', async () => {
        const abort = new AbortController();
        const reader = (await fetch(`${base}/api/terminals/t1/stream`, { signal: abort.signal })).body?.getReader();
        let text = '';
        while (!text.includes('event: exit')) {
            const chunk = await reader?.read();
            if (!chunk || chunk.done) break;
            text += new TextDecoder().decode(chunk.value);
        }
        abort.abort();
        assert.match(text, /: connected/);
        assert.match(text, new RegExp(`data: ${Buffer.from('hello').toString('base64')}`));
        assert.match(text, /event: exit/);
    });

    it('lists the helpers in line with the room, and takes one out of the line', async () => {
        const sessions = (await (await fetch(`${base}/api/sessions`)).json()) as SessionsResponse;
        assert.deepEqual(
            sessions.queued?.map(q => q.id),
            ['q1'],
        );
        assert.deepEqual(sessions.room, { working: 3, maxWorking: 3, memoryFree: 40, minMemoryFree: 15 });
        assert.equal((await post('/api/queue/q1/cancel', {}, null)).status, 403);
        assert.equal((await post('/api/queue/q1/cancel', {})).status, 200);
        assert.equal((await post('/api/queue/q9/cancel', {})).status, 404);
    });

    it('starts a helper, or says it waits in line', async () => {
        assert.deepEqual(await (await post('/api/terminals', { key: 'CAM-1', prompt: 'x' })).json(), { terminal });
        const resumed = (await (await post('/api/terminals', { resume: 's1' })).json()) as { queued?: { reason: string } };
        assert.equal(resumed.queued?.reason, 'memory');
    });

    it('types into a terminal from the village', async () => {
        assert.equal((await post('/api/terminals/t1/input', { data: 'ja' })).status, 200);
        assert.deepEqual(written, [['t1', 'ja']]);
    });

    it('serves the page, but nothing outside its folders', async () => {
        assert.equal(await (await fetch(`${base}/`)).text(), '<h1>village</h1>');
        assert.equal((await fetch(`${base}/missing.css`)).status, 404);
        for (const path of ['/..%2F..%2Fetc%2Fpasswd', '/js/..%2F..%2F..%2Fetc%2Fpasswd']) {
            const res = await fetch(base + path);
            assert.equal(res.status, 404);
            assert.doesNotMatch(await res.text(), /root:/);
        }
        // A raw request: fetch would already resolve the dots itself.
        const raw = await new Promise<number>(resolve =>
            request(`${base}/../../etc/passwd`, { path: '/../../etc/passwd' }, res => {
                res.resume();
                resolve(res.statusCode ?? 0);
            }).end(),
        );
        assert.notEqual(raw, 200);
    });

    it('puts issues in a bundle and takes them out, only from the village', async () => {
        assert.equal((await post('/api/bundles', { name: ' SprayPay ', key: 'cam-1', in: true })).status, 200);
        const answer = await post('/api/bundles', { name: 'spraypay', key: 'CAM-2', in: true });
        assert.deepEqual(await answer.json(), { bundles: [{ name: 'SprayPay', keys: ['CAM-1', 'CAM-2'] }], finished: [] });
        assert.equal((await post('/api/bundles', { name: '', key: 'CAM-3', in: true })).status, 400);
        assert.equal((await post('/api/bundles', { name: 'A', key: 'nope', in: true })).status, 400);
        assert.equal((await post('/api/bundles', { name: 'A', key: 'CAM-3', in: true }, 'http://evil.test')).status, 403);
        await post('/api/bundles', { name: 'SprayPay', key: 'CAM-1', in: false });
        const listed = await fetch(`${base}/api/bundles`);
        assert.deepEqual(await listed.json(), { bundles: [{ name: 'SprayPay', keys: ['CAM-2'] }], finished: [] });
    });

    it('finishes a bundle, keeping it as finished, only from the village', async () => {
        await post('/api/bundles', { name: 'Done', key: 'CAM-7', in: true });
        assert.equal((await post('/api/bundles/finish', { name: 'done' }, 'http://evil.test')).status, 403);
        assert.equal((await post('/api/bundles/finish', { name: 'Nothing' })).status, 404);
        const answer = (await (await post('/api/bundles/finish', { name: 'done' })).json()) as {
            bundles: { name: string }[];
            finished: unknown;
        };
        assert.ok(!answer.bundles.some(b => b.name === 'Done'));
        assert.deepEqual(answer.finished, [{ name: 'Done', keys: ['CAM-7'], finishedAt: '2026-12-21T10:00:00.000Z' }]);
    });
});
