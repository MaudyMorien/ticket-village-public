import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { certDaysLeft, type DeployRun, deployStatusOf, dnsVerdictOf, SLOW_AFTER, siteHealthOf } from './site.js';

const answer = { status: 200, ms: 120, certValidTo: null, certError: null };

describe('siteHealthOf', () => {
    it('tells up, slow, broken and down apart', () => {
        assert.equal(siteHealthOf(answer), 'up');
        assert.equal(siteHealthOf({ ...answer, status: 401 }), 'up');
        assert.equal(siteHealthOf({ ...answer, ms: SLOW_AFTER + 1 }), 'slow');
        assert.equal(siteHealthOf({ ...answer, status: 502 }), 'broken');
        assert.equal(siteHealthOf({ ...answer, certError: 'CERT_HAS_EXPIRED' }), 'broken');
        assert.equal(siteHealthOf({ ...answer, status: null, ms: null }), 'down');
    });
});

describe('certDaysLeft', () => {
    const now = Date.parse('2026-12-02T12:00:00Z');
    it('counts whole days, negative once it ran out', () => {
        assert.equal(certDaysLeft('2026-12-16T13:00:00Z', now), 14);
        assert.equal(certDaysLeft('2026-11-30T12:00:00Z', now), -2);
        assert.equal(certDaysLeft(null, now), null);
    });
});

describe('dnsVerdictOf', () => {
    it('checks the name against the server address when one is given', () => {
        assert.equal(dnsVerdictOf(['1.2.3.4'], '1.2.3.4'), 'ok');
        assert.equal(dnsVerdictOf(['5.6.7.8'], '1.2.3.4'), 'elsewhere');
        assert.equal(dnsVerdictOf(['5.6.7.8'], null), 'ok');
        assert.equal(dnsVerdictOf([], '1.2.3.4'), 'missing');
        assert.equal(dnsVerdictOf(null, '1.2.3.4'), 'unknown');
    });
});

describe('deployStatusOf', () => {
    const run = (state: DeployRun['state'], sha: string): DeployRun => ({ state, sha, branch: 'main', at: '', url: '' });
    it('keeps the latest run and the last successful one as the live version', () => {
        const status = deployStatusOf([run('failure', 'c'), run('success', 'b'), run('success', 'a')], 2);
        assert.equal(status.latest?.sha, 'c');
        assert.equal(status.live?.sha, 'b');
        assert.equal(status.behind, 2);
        assert.deepEqual(deployStatusOf([], null), { latest: null, live: null, behind: null });
    });
});
