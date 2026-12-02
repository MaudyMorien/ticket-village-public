import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { DeployRun, SiteAnswer } from '../domain/site.js';
import { CheckSites, type DeployRuns, type NameResolver, type SiteProbe, type SiteTarget } from './check-sites.js';

const NOW = Date.parse('2026-12-02T12:00:00Z');
const target: SiteTarget = { url: 'https://oracle.example/', ip: '1.2.3.4', repo: 'o/oracle', workflow: 'deploy.yml' };
const ok: SiteAnswer = { status: 200, ms: 100, certValidTo: '2027-01-01T00:00:00Z', certError: null };
const run = (state: DeployRun['state'], sha: string): DeployRun => ({ state, sha, branch: 'main', at: '2026-12-01T10:00:00Z', url: 'u' });

function sites(over: { probe?: SiteProbe; names?: NameResolver; deploys?: DeployRuns } = {}) {
    const calls = { probe: 0, behind: [] as string[] };
    const clock = { now: () => NOW };
    const probe: SiteProbe = over.probe ?? { answer: async () => (calls.probe++, ok) };
    const names: NameResolver = over.names ?? { addresses: async () => ['1.2.3.4'] };
    const deploys: DeployRuns = over.deploys ?? {
        runs: async () => [run('running', 'c'), run('success', 'b')],
        behind: async (_repo, sha) => (calls.behind.push(sha), 3),
    };
    return { check: new CheckSites(probe, names, deploys, clock), calls, clock };
}

describe('CheckSites', () => {
    it('answers at once with what it knows, and checks in the background', async () => {
        const { check, calls } = sites();
        assert.equal(check.latest([target])[target.url]?.health, 'unknown');
        for (let i = 0; i < 20 && check.latest([target])[target.url]?.at === 0; i++) await new Promise(r => setImmediate(r));
        const site = check.latest([target])[target.url];
        assert.equal(site?.health, 'up');
        assert.equal(site?.certDays, 29);
        assert.equal(site?.dns, 'ok');
        assert.equal(site?.deploy?.latest?.state, 'running');
        assert.equal(site?.deploy?.live?.sha, 'b');
        assert.equal(site?.deploy?.behind, 3);
        assert.deepEqual(calls.behind, ['b']);
    });

    it('does not ask again while what it knows is fresh', async () => {
        const { check, calls } = sites();
        await check.check([target]);
        check.latest([target]);
        assert.equal(calls.probe, 1);
    });

    it('keeps going when a part fails, and says why the deploys could not be read', async () => {
        const { check } = sites({
            probe: { answer: async () => Promise.reject(new Error('boom')) },
            names: { addresses: async () => [] },
            deploys: {
                runs: async () => Promise.reject(new Error('HTTP 404: workflow deploy.yml not found on the default branch')),
                behind: async () => null,
            },
        });
        await check.check([target]);
        const site = check.latest([target])[target.url];
        assert.equal(site?.health, 'down');
        assert.equal(site?.dns, 'missing');
        assert.equal(site?.deploy, null);
        assert.match(site?.deployError ?? '', /not found on the default branch/);
    });

    it('reads no deploys without a repository or workflow', async () => {
        const { check } = sites();
        await check.check([{ ...target, workflow: null }]);
        assert.equal(check.latest([{ ...target, workflow: null }])[target.url]?.deploy, null);
    });
});
