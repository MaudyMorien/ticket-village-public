import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PullRequest } from '../domain/pull-request.js';
import { GITHUB_REST, ListPullRequests } from './list-pull-requests.js';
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
    myReview: null,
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

    it('drops a PR you reviewed when you are asked to review it again', async () => {
        const again = { ...pr('o/a'), number: 7, relation: 'reviewRequested' as const };
        const reviewed = { ...pr('o/a'), number: 7, relation: 'reviewedByMe' as const };
        const other = { ...pr('o/a'), number: 8, relation: 'reviewedByMe' as const };
        const source: PullRequestSource = { listForRepo: async () => [again, reviewed, other] };
        const result = await new ListPullRequests(source, { repos: ['o/a'], mergedDays: 14 }, clock).execute();
        assert.deepEqual(
            result.pullRequests.map(p => [p.number, p.relation]),
            [
                [7, 'reviewRequested'],
                [8, 'reviewedByMe'],
            ],
        );
    });

    it('leaves out the pull requests of ignored authors, such as dependabot', async () => {
        const bot = {
            ...pr('o/a'),
            number: 9,
            relation: 'reviewRequested' as const,
            author: { login: 'app/dependabot', name: 'dependabot' },
        };
        const renovate = { ...bot, number: 10, author: { login: 'renovate[bot]', name: 'renovate' } };
        const colleague = { ...bot, number: 11, author: { login: 'colleague', name: 'Colleague' } };
        const source: PullRequestSource = { listForRepo: async () => [bot, renovate, colleague, pr('o/a')] };
        const settings = { repos: ['o/a'], mergedDays: 14, ignoreAuthors: ['dependabot', 'Renovate'] };
        const result = await new ListPullRequests(source, settings, clock).execute();
        assert.deepEqual(
            result.pullRequests.map(p => p.number),
            [11, 1],
        );
    });

    it('says what to fill in without repositories', async () => {
        const source: PullRequestSource = { listForRepo: async () => [] };
        const result = await new ListPullRequests(source, { repos: [], mergedDays: 14 }, clock).execute();
        assert.equal(result.ok, false);
        assert.match(result.error ?? '', /GITHUB_REPOS/);
        assert.equal(result.configured, false);
    });

    it('reads all repositories in one go when the source can, and one by one when that fails', async () => {
        const log: string[] = [];
        const source: PullRequestSource = {
            listForRepo: async repo => {
                log.push(`one ${repo}`);
                return [pr(repo)];
            },
            listForRepos: async repos => {
                log.push(`all ${repos.join(' ')}`);
                return repos.map(pr);
            },
        };
        const together = await new ListPullRequests(source, { repos: ['o/a', 'o/b'], mergedDays: 14 }, clock).execute();
        assert.deepEqual(log, ['all o/a o/b']);
        assert.equal(together.pullRequests.length, 2);

        log.length = 0;
        source.listForRepos = async () => {
            log.push('all fails');
            throw new Error('Something went wrong');
        };
        const apart = await new ListPullRequests(source, { repos: ['o/a', 'o/b'], mergedDays: 14 }, clock).execute();
        assert.deepEqual(log, ['all fails', 'one o/a', 'one o/b']);
        assert.equal(apart.ok, true);
        assert.equal(apart.pullRequests.length, 2);
    });

    it('rests a while when no repository can be read, and keeps what it read before', async () => {
        let now = Date.parse('2026-12-01T12:00:00Z');
        let down = false;
        let calls = 0;
        const source: PullRequestSource = {
            listForRepo: async repo => {
                calls++;
                if (down) throw new Error('gh: could not connect');
                return [pr(repo)];
            },
            listForRepos: async repos => {
                calls++;
                if (down) throw new Error('gh: could not connect');
                return repos.map(pr);
            },
        };
        const list = new ListPullRequests(source, { repos: ['o/a', 'o/b'], mergedDays: 14 }, { now: () => now });
        await list.execute();

        down = true;
        calls = 0;
        const failed = await list.execute();
        assert.equal(calls, 3);
        assert.equal(failed.ok, false);
        assert.match(failed.error ?? '', /trying again in 5 minutes/);
        assert.equal(failed.pullRequests.length, 2);

        calls = 0;
        now += GITHUB_REST - 1;
        const resting = await list.execute();
        assert.equal(calls, 0);
        assert.equal(resting.pullRequests.length, 2);

        down = false;
        now += 1;
        const back = await list.execute();
        assert.equal(calls, 1);
        assert.equal(back.ok, true);
    });
});
