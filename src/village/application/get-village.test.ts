import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Decoration } from '../../../contract/index.js';
import type { AccResult } from '../../acceptance/application/read-acceptance.js';
import type { Project } from '../../projects/domain/project.js';
import type { PullRequestsResult } from '../../review/application/list-pull-requests.js';
import type { PullRequest } from '../../review/domain/pull-request.js';
import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { ProjectId } from '../../shared-kernel/project-id.js';
import type { SprintResult } from '../../work/application/list-sprint-work-items.js';
import type { WorkItem } from '../../work/domain/work-item.js';
import type { ServerCheck } from '../../hosting/application/check-servers.js';
import { type SiteCheck, type SiteTarget, UNCHECKED } from '../../hosting/application/check-sites.js';
import { GetVillage, minutesAgo, type VillageSources } from './get-village.js';

const NOW = Date.parse('2026-12-01T12:00:00Z');
const item = (key: string, accountId: string | null): WorkItem => ({
    key: key as IssueKey,
    title: key,
    type: 'story',
    stage: 'review',
    statusName: 'Beoordelen',
    assignee: accountId ? { accountId, name: accountId === 'a1' ? 'Me' : 'Colleague' } : null,
    epic: null,
    updatedAt: '2026-11-30',
    comments: [],
});
const pr = (fields: Partial<PullRequest>): PullRequest => ({
    repo: 'o/admin',
    number: 1,
    title: 'A change',
    url: 'https://github.com/o/admin/pull/1',
    issueKey: 'CAM-1' as IssueKey,
    draft: false,
    updatedAt: '2026-11-28T12:00:00Z',
    createdAt: null,
    mergedAt: null,
    author: null,
    relation: 'mine',
    health: 'ciFailing',
    reviewers: [],
    myReview: null,
    ...fields,
});
const sprint: SprintResult = {
    ok: true,
    sprint: {
        site: 'https://example.atlassian.net',
        me: { accountId: 'a1', name: 'Me' },
        items: [item('CAM-1', 'a1'), item('CAM-2', 'b2'), item('CAM-3', null)],
        period: null,
    },
};
const prs: PullRequestsResult = {
    ok: true,
    configured: true,
    error: null,
    pullRequests: [
        pr({}),
        pr({ number: 2, relation: 'reviewRequested', health: 'waiting', author: { login: 'colleague', name: 'Colleague' } }),
    ],
};

const oracle: Project = {
    id: 'mtg-oracle' as ProjectId,
    name: 'MTG-Oracle',
    path: '/projects/MTG-Oracle',
    repo: 'friend/MTG-Oracle',
    building: 'workshop',
    pet: 'cat',
    with: ['Robin'],
    site: null,
};

function village(
    clockAt = { now: NOW },
    sprintResult = sprint,
    projects: Project[] = [],
    prResult = prs,
    acc: AccResult | null = null,
    sites?: VillageSources['sites'],
    servers?: VillageSources['servers'],
) {
    const calls = { sprint: 0 };
    const getVillage = new GetVillage(
        {
            sprint: {
                execute: async () => {
                    calls.sprint++;
                    return sprintResult;
                },
            },
            pullRequests: { execute: async () => prResult },
            projects: { execute: () => projects },
            ...(sites ? { sites } : {}),
            ...(servers ? { servers } : {}),
            ...(acc
                ? {
                      acceptance: { execute: async () => acc },
                      vpn: { execute: async () => ({ up: true, via: 'utun5' }) },
                      environments: {
                          latest: (urls: string[]) =>
                              Object.fromEntries(urls.map(url => [url, { health: 'broken' as const, status: 500, at: 1 }])),
                      },
                  }
                : {}),
        },
        {
            repos: [{ repo: 'o/admin', pet: 'rabbit', farm: 'pig' }],
            standupTime: '09:30',
        },
        { now: () => clockAt.now },
    );
    return { getVillage, calls, clockAt };
}

describe('GetVillage', () => {
    it('lets weeds grow on quiet houses, and asks who tests your issues in Testing (ADR 0036)', async () => {
        const asks: Record<string, string> = {
            'CAM-1': '2026-12-01T09:00:00.000Z',
            'CAM-5': '2026-11-25T09:00:00.000Z',
            'CAM-8': '2026-12-01T08:00:00.000Z',
            'CAM-9': '2026-11-01T09:00:00.000Z',
        };
        const items: WorkItem[] = [
            { ...item('CAM-1', 'a1'), stage: 'acc', stakeholder: 'Tess Ter' },
            { ...item('CAM-2', 'a1'), stage: 'acc', updatedAt: '2026-11-10T10:00:00Z' },
            { ...item('CAM-3', 'b2'), stage: 'acc' },
            { ...item('CAM-4', 'a1'), stage: 'staging', updatedAt: '2026-10-01T10:00:00Z' },
            { ...item('CAM-5', 'a1'), stage: 'acc' },
            { ...item('CAM-9', 'a1'), stage: 'staging' },
        ];
        const getVillage = new GetVillage(
            {
                sprint: { execute: async () => ({ ...sprint, sprint: { ...(sprint.ok ? sprint.sprint : ({} as never)), items } }) },
                pullRequests: { execute: async () => prs },
                projects: { execute: () => [] },
                testerAsks: {
                    all: () => ({ ...asks }),
                    set: () => {},
                    forget: keys => {
                        for (const key of Object.keys(asks)) if (keys.has(key)) delete asks[key];
                    },
                },
            },
            { repos: [], standupTime: null },
            { now: () => NOW },
        );
        const world = await getVillage.execute();
        const view = Object.fromEntries(
            world.issues.map(i => [i.key, [i.stakeholder ?? null, i.testerAskedAt, i.overgrown ?? 0, i.pokeTester ?? false]]),
        );
        assert.deepEqual(view, {
            'CAM-1': ['Tess Ter', '2026-12-01T09:00:00.000Z', 0, false],
            'CAM-2': [null, null, 3, false],
            'CAM-3': [null, undefined, 0, false],
            'CAM-4': [null, undefined, 0, false],
            // Asked on Wednesday a week ago: four workdays without news, time for a poke.
            'CAM-5': [null, '2026-11-25T09:00:00.000Z', 0, true],
            'CAM-9': [null, undefined, 0, false],
        });
        // CAM-9 left Testing: a next round needs a new ask. CAM-8 is missing from Jira's answer for a moment: kept.
        assert.deepEqual(Object.keys(asks), ['CAM-1', 'CAM-5', 'CAM-8']);
        // Asked after the village was read: shows at once, from the cache too.
        asks['CAM-2'] = '2026-12-02T09:00:00.000Z';
        const again = await getVillage.execute();
        assert.equal(again.issues.find(i => i.key === 'CAM-2')?.testerAskedAt, '2026-12-02T09:00:00.000Z');
        assert.equal(again.issues.find(i => i.key === 'CAM-3')?.testerAskedAt, undefined);
    });

    it('makes houses of work items: yours, a colleague’s or up for grabs', async () => {
        const world = await village().getVillage.execute();
        assert.deepEqual(
            world.issues.map(i => [i.key, i.owner, i.ownerName, i.status]),
            [
                ['CAM-1', 'me', 'Me', 'review'],
                ['CAM-2', 'b2', 'Colleague', 'review'],
                ['CAM-3', null, null, 'review'],
            ],
        );
        assert.deepEqual(world.jira, {
            ok: true,
            error: null,
            configured: true,
            site: 'https://example.atlassian.net',
            me: { accountId: 'a1', name: 'Me' },
        });
    });

    it('makes animals of pull requests, with the mood of their health and the place of their relation', async () => {
        const [mine, toReview] = (await village().getVillage.execute()).prs;
        assert.deepEqual(
            [mine?.pet, mine?.farm, mine?.mood, mine?.place, mine?.author, mine?.idleDays],
            ['rabbit', 'pig', 'sick', 'house', 'me', 3],
        );
        assert.deepEqual(
            [toReview?.mood, toReview?.place, toReview?.author, toReview?.authorName],
            ['hungry', 'shelter', 'gh:colleague', 'Colleague'],
        );
    });

    it('keeps merged PRs of this sprint at their house and lets approved ones leave the shelter', async () => {
        const start = new Date(NOW - 7 * 24 * 3600 * 1000).toISOString();
        const inSprint: SprintResult = { ok: true, sprint: { ...sprint.sprint, period: { name: 'Sprint 48', start, end: null } } };
        const ago = (days: number) => new Date(NOW - days * 24 * 3600 * 1000).toISOString();
        const approved = (days: number) => ({ state: 'approved' as const, at: ago(days) });
        const result: PullRequestsResult = {
            ...prs,
            pullRequests: [
                pr({ number: 1, relation: 'recentlyMerged', health: 'merged', mergedAt: ago(2) }),
                pr({ number: 2, relation: 'recentlyMerged', health: 'merged', mergedAt: ago(10) }),
                pr({ number: 3, relation: 'reviewedByMe', health: 'waiting', myReview: approved(0.5) }),
                pr({ number: 4, relation: 'reviewedByMe', health: 'waiting', myReview: approved(3) }),
                pr({ number: 5, relation: 'reviewedByMe', health: 'waiting', myReview: { state: 'commented', at: ago(3) } }),
            ],
        };
        const world = await village(undefined, inSprint, [], result).getVillage.execute();
        assert.deepEqual(world.sprint, { name: 'Sprint 48', start, end: null });
        assert.deepEqual(
            world.prs.map(p => [p.num, p.place, p.mood]),
            [
                [1, 'house', 'merged'],
                [3, 'leaving', 'asleep'],
                [5, 'shelter', 'chatty'],
            ],
        );
    });

    it('shows what went wrong with Jira, without houses', async () => {
        const world = await village(undefined, {
            ok: false,
            error: 'Jira answered 401',
            site: 'https://example.atlassian.net',
        }).getVillage.execute();
        assert.deepEqual(world.jira, {
            ok: false,
            error: 'Jira answered 401',
            configured: true,
            site: 'https://example.atlassian.net',
            me: null,
        });
        assert.deepEqual(world.issues, []);
        assert.equal(world.prs.length, 2);
    });

    it('keeps the houses Jira last gave while it does not answer, and says since when (ADR 0054)', async () => {
        const answer: { result: SprintResult } = { result: sprint };
        const clockAt = { now: NOW };
        const getVillage = new GetVillage(
            {
                sprint: { execute: async () => answer.result },
                pullRequests: { execute: async () => prs },
                projects: { execute: () => [] },
            },
            { repos: [], standupTime: null },
            { now: () => clockAt.now },
        );
        await getVillage.execute();
        answer.result = { ok: false, error: 'Jira answered 503 on /rest/api/3/myself.', site: 'https://example.atlassian.net' };
        clockAt.now += 12 * 60_000;
        const world = await getVillage.execute({ fresh: true });
        assert.deepEqual(world.jira, {
            ok: false,
            error: 'Jira answered 503 on /rest/api/3/myself. Showing the village as Jira last gave it, 12 minutes ago.',
            configured: true,
            site: 'https://example.atlassian.net',
            me: { accountId: 'a1', name: 'Me' },
            stale: true,
        });
        assert.deepEqual(
            world.issues.map(i => i.key),
            ['CAM-1', 'CAM-2', 'CAM-3'],
        );
        answer.result = sprint;
        assert.equal((await getVillage.execute({ fresh: true })).jira.ok, true);
    });

    it('says how long ago in words', () => {
        assert.equal(minutesAgo(30_000), 'just now');
        assert.equal(minutesAgo(60_000), '1 minute ago');
        assert.equal(minutesAgo(125 * 60_000), '2 hours ago');
    });

    it('tells a Jira that is not set up from a Jira that fails', async () => {
        const world = await village(undefined, { ok: false, error: 'Jira is not connected yet.', site: null }).getVillage.execute();
        assert.equal(world.jira.configured, false);
    });

    it('keeps the village for a minute, unless you ask for a fresh one', async () => {
        const { getVillage, calls, clockAt } = village({ now: NOW });
        await getVillage.execute();
        clockAt.now += 59_000;
        await getVillage.execute();
        assert.equal(calls.sprint, 1);
        await getVillage.execute({ fresh: true });
        assert.equal(calls.sprint, 2);
        clockAt.now += 61_000;
        await getVillage.execute();
        assert.equal(calls.sprint, 3);
    });

    it('lets requests at the same time share one fetch', async () => {
        const { getVillage, calls } = village();
        await Promise.all([getVillage.execute(), getVillage.execute({ fresh: true })]);
        assert.equal(calls.sprint, 1);
    });

    it('adds your private projects, without their folders', async () => {
        const withProjectPr = { ...prs, pullRequests: [...prs.pullRequests, pr({ repo: 'friend/mtg-oracle', number: 7, issueKey: null })] };
        const world = await village(undefined, sprint, [oracle], withProjectPr).getVillage.execute();
        assert.deepEqual(world.projects, [
            { id: 'mtg-oracle', name: 'MTG-Oracle', building: 'workshop', repo: 'friend/MTG-Oracle', with: ['Robin'], live: null },
        ]);
        assert.deepEqual(
            world.prs.map(p => [p.num, p.project, p.pet]),
            [
                [1, null, 'rabbit'],
                [2, null, 'rabbit'],
                [7, 'mtg-oracle', 'cat'],
            ],
        );
    });

    it("watches a private project's live site, with its deploy workflow and server address", async () => {
        const site = { url: 'https://oracle.example/', ip: '1.2.3.4', deployWorkflow: 'deploy.yml', server: null };
        const asked: SiteTarget[][] = [];
        const sites = {
            latest: (targets: SiteTarget[]): Record<string, SiteCheck> => {
                asked.push(targets);
                return { [site.url]: { ...UNCHECKED, health: 'up', status: 200, certDays: 40, dns: 'ok', addresses: ['1.2.3.4'], at: 5 } };
            },
        };
        const world = await village(
            undefined,
            sprint,
            [
                { ...oracle, site },
                { ...oracle, id: 'other' as ProjectId, site: null },
            ],
            prs,
            null,
            sites,
        ).getVillage.execute();
        assert.deepEqual(asked, [[{ url: site.url, ip: '1.2.3.4', repo: 'friend/MTG-Oracle', workflow: 'deploy.yml' }]]);
        assert.deepEqual(
            world.projects.map(p => [p.live?.health, p.live?.certDays, p.live?.ip, p.live?.checkedAt]),
            [
                ['up', 40, '1.2.3.4', 5],
                [undefined, undefined, undefined, undefined],
            ],
        );
    });

    it("reads a project's server when a cloud is set up, and says what to fill in when not", async () => {
        const site = { url: 'https://oracle.example/', ip: null, deployWorkflow: null, server: 'ocid1.instance.oc1.x' };
        const sites = { latest: (): Record<string, SiteCheck> => ({}) };
        const servers = {
            latest: (ids: string[]): Record<string, ServerCheck> =>
                Object.fromEntries(
                    ids.map(id => [
                        id,
                        {
                            info: { name: 'oracle', state: 'RUNNING', shape: 'VM.Standard.A1.Flex', compartmentId: 'c' },
                            cpuP95: 3,
                            memoryP95: 8,
                            idle: 'idle' as const,
                            error: null,
                            at: 7,
                        },
                    ]),
                ),
        };
        const withCloud = await village(undefined, sprint, [{ ...oracle, site }], prs, null, sites, servers).getVillage.execute();
        const server = withCloud.projects[0]?.live?.server;
        assert.deepEqual(
            [server?.state, server?.idle, server?.cpuP95, server?.memoryCounts, server?.limit, server?.days],
            ['RUNNING', 'idle', 3, true, 20, 7],
        );
        const withoutCloud = await village(undefined, sprint, [{ ...oracle, site }], prs, null, sites).getVillage.execute();
        assert.match(withoutCloud.projects[0]?.live?.server?.error ?? '', /OCI_/);
    });

    it('puts a booth on the acc island for each of your issues with an environment, with the weather', async () => {
        const acc: AccResult = {
            ok: true,
            snapshot: {
                deploys: [
                    { app: 'CAT', key: 'CAM-1' as IssueKey, deployedAt: 1000, url: 'http://cam-1.cat.acc.test/' },
                    { app: 'Website', key: 'CAM-1' as IssueKey, deployedAt: 3000, url: null },
                    { app: 'CAT', key: 'CAM-2' as IssueKey, deployedAt: 5000, url: 'http://cam-2.cat.acc.test/' },
                ],
                weather: { consumers: 0, redis: { used: 95, max: 100 } },
            },
        };
        const world = await village(undefined, sprint, [], prs, acc).getVillage.execute();
        assert.deepEqual(world.acc, {
            ok: true,
            error: null,
            booths: [
                {
                    key: 'CAM-1',
                    title: 'CAM-1',
                    stage: 'review',
                    apps: [
                        { app: 'CAT', url: 'http://cam-1.cat.acc.test/', deployedAt: 1000, health: 'broken', status: 500 },
                        { app: 'Website', url: null, deployedAt: 3000, health: 'unknown', status: null },
                    ],
                },
            ],
            storm: true,
            consumers: 0,
            redis: { used: 95, max: 100 },
            lastDeployAt: 3000,
            vpn: { up: true, via: 'utun5' },
        });
        assert.equal(world.standupTime, '09:30');
    });

    it('reads acceptance afresh when the VPN comes back, instead of from a failed cache', async () => {
        const states = [
            { up: false, via: null },
            { up: false, via: null },
            { up: true, via: 'utun5' },
        ];
        const fresh: boolean[] = [];
        const clock = { now: NOW };
        const getVillage = new GetVillage(
            {
                sprint: { execute: async () => sprint },
                pullRequests: { execute: async () => prs },
                projects: { execute: () => [] },
                acceptance: {
                    execute: async options => {
                        fresh.push(options?.fresh ?? false);
                        return { ok: false, error: 'ssh: timeout' };
                    },
                },
                vpn: { execute: async () => states.shift() ?? null },
                environments: { latest: () => ({}) },
            },
            { repos: [], standupTime: null },
            { now: () => clock.now },
        );
        for (let i = 0; i < 3; i++) {
            const world = await getVillage.execute({ fresh: true });
            assert.equal(world.acc?.vpn?.up, i === 2);
        }
        assert.deepEqual(fresh, [false, false, true]);
    });

    it('has no island without acceptance, and says so when it cannot be read', async () => {
        assert.equal((await village().getVillage.execute()).acc, null);
        const down = await village(undefined, sprint, [], prs, { ok: false, error: 'ssh: timeout' }).getVillage.execute();
        assert.equal(down.acc?.ok, false);
        assert.equal(down.acc?.error, 'ssh: timeout');
    });

    it('decorates with your issues that went to done, not with others or with merged pull requests, remembered by the store', async () => {
        const remembered: Decoration[] = [{ key: 'CAM-9', title: 'Old', url: 'u', doneAt: '2026-10-01T00:00:00.000Z' }];
        const withDone: SprintResult = {
            ok: true,
            sprint: {
                ...sprint.sprint,
                items: [
                    { ...item('CAM-4', 'a1'), stage: 'done', categoryChangedAt: '2026-11-30T10:00:00.000+0100' },
                    { ...item('CAM-5', 'b2'), stage: 'done' },
                    { ...item('CAM-6', 'a1'), stage: 'done', updatedAt: '2026-11-29T08:00:00Z' },
                    item('CAM-7', 'a1'),
                ],
            },
        };
        const withMerge = {
            ...prs,
            pullRequests: [...prs.pullRequests, pr({ number: 5, relation: 'recentlyMerged', mergedAt: '2026-11-30T10:00:00Z' })],
        };
        const getVillage = new GetVillage(
            {
                sprint: { execute: async () => withDone },
                pullRequests: { execute: async () => withMerge },
                projects: { execute: () => [] },
                decorations: { remember: done => [...remembered, ...done] },
            },
            { repos: [], standupTime: null },
            { now: () => NOW },
        );
        const world = await getVillage.execute();
        assert.deepEqual(
            world.decorations.map(d => [d.key, d.doneAt, d.url]),
            [
                ['CAM-9', '2026-10-01T00:00:00.000Z', 'u'],
                ['CAM-4', '2026-11-30T09:00:00.000Z', 'https://example.atlassian.net/browse/CAM-4'],
                ['CAM-6', '2026-11-29T08:00:00.000Z', 'https://example.atlassian.net/browse/CAM-6'],
            ],
        );
    });
});
