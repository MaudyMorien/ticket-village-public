import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { ProjectId } from '../../shared-kernel/project-id.js';
import type { HelperSession } from './helper-session.js';
import { type RoutingSituation, routeTask } from './task-router.js';

const KEY = 'CAM-1' as IssueKey;
const OTHER = 'CAM-2' as IssueKey;
const VILLAGE = 'ticket-village' as ProjectId;
const session = (fields: Partial<HelperSession>): HelperSession =>
    ({ id: 's', state: 'idle', key: KEY, keySource: 'prompt', project: null, terminalId: null, ...fields }) as HelperSession;
const nobody: RoutingSituation = { home: { key: KEY, project: null }, forceNew: false, terminals: [], running: [], history: [] };

describe('routeTask', () => {
    it('sends a task about a pull request to the helper already on it, whatever its key', () => {
        const pr = { repo: 'acme/shop', num: 12 };
        const route = routeTask({
            ...nobody,
            home: { key: null, project: null, pr },
            terminals: [{ id: 't1', key: null, project: null, alive: true }],
            running: [session({ id: 's1', terminalId: 't1', key: null, keySource: null, pr: { repo: 'Acme/SHOP', num: 12 } })],
        });
        assert.deepEqual(route, { kind: 'type', terminalId: 't1' });
    });
    it('types into the village terminal of the helper at this work item', () => {
        const route = routeTask({
            ...nobody,
            terminals: [{ id: 't1', key: KEY, project: null, alive: true }],
            running: [session({ id: 's1', terminalId: 't1' })],
            history: [session({ id: 'old', state: 'ended' })],
        });
        assert.deepEqual(route, { kind: 'type', terminalId: 't1' });
    });
    it('uses the key the helper was moved to, not the one its terminal was started for', () => {
        const route = routeTask({
            ...nobody,
            terminals: [{ id: 't1', key: OTHER, project: null, alive: true }],
            running: [session({ id: 's1', terminalId: 't1', key: KEY, keySource: 'manual' })],
        });
        assert.deepEqual(route, { kind: 'type', terminalId: 't1' });
        assert.deepEqual(
            routeTask({
                ...nobody,
                home: { key: OTHER, project: null },
                terminals: [{ id: 't1', key: OTHER, project: null, alive: true }],
                running: [session({ id: 's1', terminalId: 't1' })],
            }),
            {
                kind: 'start',
            },
        );
    });
    it('types into a terminal whose helper has not reported in yet', () => {
        assert.deepEqual(routeTask({ ...nobody, terminals: [{ id: 't1', key: KEY, project: null, alive: true }] }), {
            kind: 'type',
            terminalId: 't1',
        });
    });
    it('sends you to the desktop app when the helper runs there', () => {
        const route = routeTask({
            ...nobody,
            running: [session({ id: 's1' })],
            terminals: [{ id: 't9', key: KEY, project: null, alive: false }],
        });
        assert.deepEqual(route, { kind: 'app', sessionId: 's1' });
    });
    it('resumes the newest ended helper', () => {
        const last = session({ id: 'new', state: 'ended' });
        const route = routeTask({
            ...nobody,
            history: [session({ id: 'other', key: OTHER, state: 'ended' }), last, session({ id: 'older', state: 'ended' })],
        });
        assert.deepEqual(route, { kind: 'resume', session: last });
    });
    it('starts a new helper when there is none, without a key, or when you ask for it', () => {
        assert.deepEqual(routeTask(nobody), { kind: 'start' });
        assert.deepEqual(routeTask({ ...nobody, home: { key: null, project: null }, running: [session({ key: null })] }), {
            kind: 'start',
        });
        assert.deepEqual(routeTask({ ...nobody, forceNew: true, terminals: [{ id: 't1', key: KEY, project: null, alive: true }] }), {
            kind: 'start',
        });
    });

    it('routes a task for a private project to the helper working there, whatever its key', () => {
        const atProject = session({ id: 'p1', key: OTHER, project: VILLAGE });
        const forProject: RoutingSituation = { ...nobody, home: { key: null, project: VILLAGE } };
        assert.deepEqual(routeTask({ ...forProject, running: [session({ id: 's1' }), atProject] }), { kind: 'app', sessionId: 'p1' });
        assert.deepEqual(routeTask({ ...forProject, terminals: [{ id: 't1', key: null, project: VILLAGE, alive: true }] }), {
            kind: 'type',
            terminalId: 't1',
        });
        assert.deepEqual(routeTask({ ...forProject, history: [session({ id: 'old', state: 'ended' })] }), { kind: 'start' });
    });
    it('does not send a task for a work item to a helper at a private project', () => {
        assert.deepEqual(routeTask({ ...nobody, running: [session({ id: 'p1', project: VILLAGE })] }), { kind: 'start' });
    });
    it('sends a task to the helper at work rather than a quiet one, and to the latest of those', () => {
        const route = routeTask({
            ...nobody,
            running: [
                session({ id: 'quiet', state: 'idle', updatedAt: 3 }),
                session({ id: 'old', state: 'waiting', updatedAt: 1 }),
                session({ id: 'new', state: 'waiting', updatedAt: 2 }),
            ],
        });
        assert.deepEqual(route, { kind: 'app', sessionId: 'new' });
    });
    it('resumes the helper you started for the issue rather than one that only sits on its branch', () => {
        // In a shared checkout on feature/CAM-1, every session there gets CAM-1 from the branch.
        const onBranch = session({ id: 'other-work', keySource: 'branch', state: 'idle', updatedAt: 9 });
        const yours = session({ id: 'pak-op', keySource: 'prompt', state: 'ended' });
        assert.deepEqual(routeTask({ ...nobody, running: [onBranch], history: [yours] }), { kind: 'resume', session: yours });
        assert.deepEqual(
            routeTask({
                ...nobody,
                terminals: [{ id: 'review', key: null, project: null, alive: true }],
                running: [session({ id: 'reviewer', keySource: 'branch', terminalId: 'review' })],
                history: [yours],
            }),
            { kind: 'resume', session: yours },
        );
    });
    it('still uses a helper on the branch when no helper surely belongs to the issue', () => {
        const onBranch = session({ id: 'branch-helper', keySource: 'branch', state: 'waiting' });
        assert.deepEqual(routeTask({ ...nobody, running: [onBranch] }), { kind: 'app', sessionId: 'branch-helper' });
    });
    it("sends a bundle's task to its foreman only, and starts one when there is none", () => {
        const foreman = session({ id: 's1', terminalId: 't1', key: null, keySource: null, bundle: 'SprayPay' });
        const situation = {
            ...nobody,
            home: { key: null, project: null, bundle: 'spraypay' },
            terminals: [
                { id: 't0', key: KEY, project: null, alive: true },
                { id: 't1', key: null, project: null, alive: true },
            ],
            running: [session({ id: 's0', terminalId: 't0' }), foreman],
        };
        assert.deepEqual(routeTask(situation), { kind: 'type', terminalId: 't1' });
        assert.deepEqual(routeTask({ ...situation, running: [session({ id: 's0', terminalId: 't0' })] }), { kind: 'start' });
        assert.deepEqual(
            routeTask({ ...nobody, running: [session({ id: 's1', terminalId: null, key: KEY, bundle: 'SprayPay', state: 'working' })] }),
            {
                kind: 'start',
            },
        );
    });
});

describe('routeTask and label groups', () => {
    it("gives a label group's task to the helper on that label, and starts one for another label", () => {
        const at = (labelGroup: string) => ({ key: null, project: null, labelGroup });
        const terminals = [{ id: 't1', key: null, project: null, alive: true }];
        const running = [session({ id: 's1', terminalId: 't1', key: null, keySource: null, labelGroup: 'security' })];
        assert.equal(routeTask({ ...nobody, home: at('Security'), terminals, running }).kind, 'type');
        assert.equal(routeTask({ ...nobody, home: at('privacy'), terminals, running }).kind, 'start');
    });
});
