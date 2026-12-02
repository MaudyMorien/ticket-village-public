import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GhDeployRuns, toDeployRun } from './gh-deploy-runs.js';

describe('GhDeployRuns', () => {
    it('reads the runs of the workflow, newest first, and how far the branch got', async () => {
        const calls: string[][] = [];
        const run = async (args: string[]) => {
            calls.push(args);
            if (args[0] === 'api') return '4\n';
            return JSON.stringify([
                { status: 'in_progress', conclusion: '', headSha: 'c', headBranch: 'main', createdAt: '2026-12-02T10:00:00Z', url: 'u3' },
                {
                    status: 'completed',
                    conclusion: 'success',
                    headSha: 'b',
                    headBranch: 'main',
                    createdAt: '2026-12-01T10:00:00Z',
                    url: 'u2',
                },
            ]);
        };
        const gh = new GhDeployRuns(run);
        const runs = await gh.runs('o/oracle', 'deploy.yml');
        assert.deepEqual(
            runs.map(r => [r.state, r.sha]),
            [
                ['running', 'c'],
                ['success', 'b'],
            ],
        );
        assert.equal(await gh.behind('o/oracle', 'b', 'main'), 4);
        assert.deepEqual(calls[0]?.slice(0, 6), ['run', 'list', '--repo', 'o/oracle', '--workflow', 'deploy.yml']);
        assert.equal(calls[1]?.[1], 'repos/o/oracle/compare/b...main');
    });

    it('turns conclusions into states and skips runs without a commit', () => {
        const at = '2026-12-01T10:00:00Z';
        assert.equal(toDeployRun({ status: 'completed', conclusion: 'failure', headSha: 'a', createdAt: at })[0]?.state, 'failure');
        assert.equal(toDeployRun({ status: 'completed', conclusion: 'cancelled', headSha: 'a', createdAt: at })[0]?.state, 'cancelled');
        assert.deepEqual(toDeployRun({ status: 'completed', conclusion: 'success', createdAt: at }), []);
    });
});
