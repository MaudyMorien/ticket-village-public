import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PullRequest } from '../domain/pull-request.js';
import { ListPullRequests } from './list-pull-requests.js';
import type { PullRequestSource } from './pull-request-source.js';

const clock = { now: () => Date.parse('2026-12-01T12:00:00Z') };
const pr = (repo: string): PullRequest => ({
    repo,
    number: 1,
    title: 'A change',
    url: `https://github.com/${repo}/pull/1`,
    issueKey: null,
    draft: false,
    updatedAt: null,
    createdAt: null,
    mergedAt: null,
    author: null,
    relation: 'mine',
    health: 'waiting',
    reviewers: [],
});

describe('ListPullRequests', () => {
    it('asks every repository for what was merged in the last days', async () => {
        const asked: [string, string][] = [];
        const source: PullRequestSource = {
            listForRepo: async (repo, since) => {
                asked.push([repo, since.toISOString().slice(0, 10)]);
                return [pr(repo)];
            },
        };
        const result = await new ListPullRequests(source, { repos: ['o/a', 'o/b'], mergedDays: 14 }, clock).execute();
        assert.deepEqual(asked, [
            ['o/a', '2026-11-17'],
            ['o/b', '2026-11-17'],
        ]);
        assert.equal(result.ok, true);
        assert.equal(result.pullRequests.length, 2);
    });

    it('keeps the repositories that worked when one fails', async () => {
        const source: PullRequestSource = {
            listForRepo: async repo => {
                if (repo === 'o/b') throw new Error('Could not resolve to a Repository');
                return [pr(repo)];
            },
        };
        const result = await new ListPullRequests(source, { repos: ['o/a', 'o/b'], mergedDays: 14 }, clock).execute();
        assert.equal(result.ok, false);
        assert.equal(result.error, 'o/b: Could not resolve to a Repository');
        assert.deepEqual(
            result.pullRequests.map(p => p.repo),
            ['o/a'],
        );
    });

    it('says what to fill in without repositories', async () => {
        const source: PullRequestSource = { listForRepo: async () => [] };
        const result = await new ListPullRequests(source, { repos: [], mergedDays: 14 }, clock).execute();
        assert.equal(result.ok, false);
        assert.match(result.error ?? '', /GITHUB_REPOS/);
        assert.equal(result.configured, false);
    });
});
