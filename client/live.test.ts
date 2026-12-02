import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ProjectLive } from '../contract/index.js';
import { DEPLOY_FLAG_FOR, liveProblems, liveSigns } from './live.js';

const NOW = Date.parse('2026-12-02T12:00:00Z');
const run = (state: 'success' | 'failure' | 'running', minutesAgo: number) => ({
    state,
    sha: 'abc',
    branch: 'main',
    at: new Date(NOW - minutesAgo * 60_000).toISOString(),
    url: '',
});
const live = (over: Partial<ProjectLive> = {}): ProjectLive => ({
    url: 'https://oracle.example/',
    health: 'up',
    status: 200,
    ms: 100,
    certDays: 60,
    certError: null,
    certWarnDays: 14,
    dns: 'ok',
    addresses: ['1.2.3.4'],
    ip: '1.2.3.4',
    deploy: null,
    deployError: null,
    checkedAt: NOW,
    server: null,
    ...over,
});

describe('liveSigns', () => {
    it('shows nothing for a healthy site', () => {
        assert.deepEqual(liveSigns(live(), NOW), {
            smoke: false,
            snail: false,
            lock: null,
            fallenSign: false,
            crates: 0,
            flag: null,
            cobweb: false,
        });
    });

    it('smokes when down or broken, and shows a snail when slow', () => {
        assert.equal(liveSigns(live({ health: 'down' }), NOW).smoke, true);
        assert.equal(liveSigns(live({ health: 'broken' }), NOW).smoke, true);
        assert.equal(liveSigns(live({ health: 'slow' }), NOW).snail, true);
    });

    it('warns about the certificate before it runs out, and the name when it points elsewhere', () => {
        assert.equal(liveSigns(live({ certDays: 13 }), NOW).lock, 'warn');
        assert.equal(liveSigns(live({ certDays: -1 }), NOW).lock, 'bad');
        assert.equal(liveSigns(live({ certError: 'CERT_HAS_EXPIRED' }), NOW).lock, 'bad');
        assert.equal(liveSigns(live({ dns: 'elsewhere' }), NOW).fallenSign, true);
        assert.equal(liveSigns(live({ dns: 'unknown' }), NOW).fallenSign, false);
    });

    it('stacks crates for commits not live yet, and flies a flag for a deploy', () => {
        const deploy = { latest: run('success', 10), live: run('success', 10), behind: 2 };
        assert.equal(liveSigns(live({ deploy }), NOW).crates, 2);
        assert.equal(liveSigns(live({ deploy }), NOW).flag, 'live');
        const old = run('success', DEPLOY_FLAG_FOR / 60_000 + 1);
        assert.equal(liveSigns(live({ deploy: { latest: old, live: old, behind: 0 } }), NOW).flag, null);
        assert.equal(liveSigns(live({ deploy: { ...deploy, latest: run('failure', 5) } }), NOW).flag, 'failed');
        assert.equal(liveSigns(live({ deploy: { ...deploy, latest: run('running', 1) } }), NOW).flag, 'running');
    });
});

const server = (over: Partial<NonNullable<ProjectLive['server']>> = {}): NonNullable<ProjectLive['server']> => ({
    name: 'oracle',
    state: 'RUNNING',
    shape: 'VM.Standard.E2.1.Micro',
    cpuP95: 30,
    memoryP95: null,
    memoryCounts: false,
    idle: 'busy',
    limit: 20,
    days: 7,
    error: null,
    checkedAt: NOW,
    ...over,
});

describe('the server', () => {
    it('gets cobwebs and a warning when Oracle may reclaim it for being idle', () => {
        assert.equal(liveSigns(live({ server: server({ idle: 'idle', cpuP95: 3 }) }), NOW).cobweb, true);
        assert.equal(liveSigns(live({ server: server() }), NOW).cobweb, false);
        assert.deepEqual(liveProblems(live({ server: server({ idle: 'idle', cpuP95: 3 }) })), ['server idle, Oracle may reclaim it']);
    });

    it('says when it is stopped', () => {
        assert.deepEqual(liveProblems(live({ server: server({ state: 'STOPPED', idle: 'idle' }) })), ['server stopped']);
    });
});

describe('liveProblems', () => {
    it('says nothing when all is well or not known yet', () => {
        assert.deepEqual(liveProblems(live()), []);
        assert.deepEqual(liveProblems(live({ health: 'unknown', certDays: null, dns: 'unknown' })), []);
    });

    it('names what is wrong', () => {
        assert.deepEqual(liveProblems(live({ health: 'broken', status: 502, certDays: 3, dns: 'missing' })), [
            'server error 502',
            'certificate runs out in 3 days',
            'name does not resolve',
        ]);
        assert.deepEqual(liveProblems(live({ health: 'broken', certError: 'CERT_HAS_EXPIRED', certDays: -2 })), [
            'certificate not trusted',
        ]);
        assert.deepEqual(liveProblems(live({ deploy: { latest: run('failure', 5), live: null, behind: null } })), ['deploy failed']);
    });
});
