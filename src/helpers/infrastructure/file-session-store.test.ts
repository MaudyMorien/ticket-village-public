import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { ProjectId } from '../../shared-kernel/project-id.js';
import type { HelperSession } from '../domain/helper-session.js';
import { FileSessionStore } from './file-session-store.js';

const dir = mkdtempSync(join(tmpdir(), 'village-store-'));
after(() => rmSync(dir, { recursive: true, force: true }));

let now = 1_000_000_000;
const clock = { now: () => now };
const session = (id: string, fields: Partial<HelperSession> = {}): HelperSession =>
    ({
        id,
        state: 'working',
        key: 'CAM-1' as IssueKey,
        keySource: 'prompt',
        project: null,
        terminalId: null,
        updatedAt: now,
        ...fields,
    }) as HelperSession;

describe('FileSessionStore', () => {
    const store = new FileSessionStore(dir, clock);

    it('keeps an ended session of a work item and drops one without', () => {
        store.save(session('a'));
        store.save(session('b', { key: null }));
        store.end('a', now);
        store.end('b', now);
        assert.deepEqual(
            store.history().map(s => s.id),
            ['a'],
        );
        assert.equal(store.find('b'), null);
        assert.equal(store.find('a')?.state, 'ended');
    });

    it("keeps an ended session from the library and of a bundle's foreman, which have no key", () => {
        store.save(session('lib', { key: null, library: true }));
        store.save(session('bun', { key: null, bundle: 'SprayPay' }));
        store.end('lib', now);
        store.end('bun', now);
        const kept = store.history().map(s => s.id);
        assert.ok(kept.includes('lib') && kept.includes('bun'));
    });

    it('keeps an ended session of a private project, and reads old files without a project', () => {
        store.save(session('p', { key: null, project: 'ticket-village' as ProjectId }));
        store.end('p', now);
        assert.equal(store.history().find(s => s.id === 'p')?.project, 'ticket-village');
        const { project: _none, ...old } = session('o');
        store.save(old as HelperSession);
        assert.equal(store.find('o')?.project, null);
        assert.equal(store.running().find(s => s.id === 'o')?.project, null);
    });

    it('ends a session whose Claude process is gone, and keeps one that still runs', () => {
        const withProcesses = new FileSessionStore(dir, clock, pid => pid === 1);
        withProcesses.save(session('alive', { pid: 1 }));
        withProcesses.save(session('dead', { pid: 2 }));
        const running = withProcesses.running().map(s => s.id);
        assert.ok(running.includes('alive'));
        assert.ok(!running.includes('dead'));
        assert.equal(withProcesses.history().find(s => s.id === 'dead')?.state, 'ended');
    });

    it('moves a session untouched for 12 hours to the history', () => {
        store.save(session('stale', { updatedAt: now - 13 * 3600 * 1000 }));
        assert.ok(!store.running().some(s => s.id === 'stale'));
        assert.ok(store.history().some(s => s.id === 'stale'));
    });

    it('keeps a link by hand apart from the session file', () => {
        store.save(session('c'));
        assert.equal(store.link('c', { key: null, project: null }), true);
        assert.deepEqual(store.linkOf('c'), { key: null, project: null });
        assert.equal(store.find('c')?.keySource, 'manual');
        assert.ok(existsSync(join(dir, 'links', 'c.json')));
        assert.equal(store.link('unknown', { key: null, project: null }), false);
    });

    it('forgets history after 30 days', () => {
        now += 31 * 24 * 3600 * 1000;
        assert.deepEqual(store.history(), []);
    });
});
