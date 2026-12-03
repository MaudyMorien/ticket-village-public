import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { StagePolicy } from '../domain/stage-policy.js';
import {
    activeSprintOf,
    inProjects,
    type JiraIssue,
    JiraWorkItemSource,
    jqlDate,
    mentionsIn,
    movesOf,
    plainText,
    toWorkItem,
} from './jira-work-item-source.js';

const policy = new StagePolicy({ review: ['beoordel'], acc: ['test'], staging: ['staging'], done: [] });
const settings = {
    site: 'example.atlassian.net/',
    email: 'me@example.com',
    token: 'secret',
    jql: 'sprint in openSprints()',
    projects: ['CAM'],
};

// Shaped like a real search result, trimmed to the fields we ask for.
const story: JiraIssue = {
    key: 'CAM-9670',
    fields: {
        summary: 'Server-side verificatie van SprayPay-betaalstatus',
        status: { name: 'Beoordelen', statusCategory: { key: 'indeterminate' } },
        issuetype: { name: 'Story', hierarchyLevel: 0 },
        assignee: { accountId: 'a1', displayName: 'Me' },
        parent: { key: 'CAM-9600', fields: { summary: 'Betalen', issuetype: { name: 'Epic', hierarchyLevel: 1 } } },
        updated: '2026-11-30T10:00:00.000+0100',
    },
};
const subtaskOfStory: JiraIssue = {
    key: 'CAM-9671',
    fields: {
        summary: 'Unassigned bug under a story',
        status: { name: 'Nog doen', statusCategory: { key: 'new' } },
        issuetype: { name: 'Bug' },
        assignee: null,
        parent: { key: 'CAM-9670', fields: { summary: 'A story', issuetype: { name: 'Story', hierarchyLevel: 0 } } },
        updated: '2026-11-30T10:00:00.000+0100',
    },
};

describe('toWorkItem', () => {
    it('translates a story in review with its epic', () => {
        assert.deepEqual(toWorkItem(story, policy), {
            key: 'CAM-9670',
            title: 'Server-side verificatie van SprayPay-betaalstatus',
            type: 'story',
            stage: 'review',
            statusName: 'Beoordelen',
            assignee: { accountId: 'a1', name: 'Me' },
            epic: { key: 'CAM-9600', name: 'Betalen' },
            updatedAt: '2026-11-30T10:00:00.000+0100',
            comments: [],
        });
    });
    it('only takes an epic as the epic, not any parent', () => {
        const item = toWorkItem(subtaskOfStory, policy);
        assert.equal(item?.epic, null);
        assert.equal(item?.assignee, null);
        assert.equal(item?.stage, 'todo');
        assert.equal(item?.type, 'bug');
    });
    it('keeps when the status moved to another category, for the done decorations', () => {
        const done = toWorkItem(
            {
                ...story,
                fields: {
                    ...story.fields,
                    status: { name: 'Gereed', statusCategory: { key: 'done' } },
                    statuscategorychangedate: '2026-11-29T15:00:00.000+0100',
                },
            },
            policy,
        );
        assert.equal(done?.stage, 'done');
        assert.equal(done?.categoryChangedAt, '2026-11-29T15:00:00.000+0100');
    });
    it('reads the deploy label as: its pull request may be merged', () => {
        assert.equal(toWorkItem({ ...story, fields: { ...story.fields, labels: ['Deploy'] } }, policy)?.mayDeploy, true);
        assert.equal(toWorkItem(story, policy)?.mayDeploy, undefined);
    });
});

describe('activeSprintOf', () => {
    const field = 'customfield_10020';
    const withSprints = (key: string, sprints: unknown): JiraIssue => ({
        key,
        fields: { summary: key, updated: '2026-12-01T09:00:00Z', [field]: sprints },
    });
    const current = { id: 2, name: 'Sprint 48', state: 'active', startDate: '2026-11-25T08:00:00Z', endDate: '2026-12-09T08:00:00Z' };

    it('picks the active sprint most issues are in', () => {
        const other = { id: 3, name: 'Other team', state: 'active', startDate: '2026-11-30T08:00:00Z' };
        const old = { id: 1, name: 'Sprint 47', state: 'closed', startDate: '2026-11-11T08:00:00Z' };
        const issues = [withSprints('A-1', [old, current]), withSprints('A-2', [current]), withSprints('A-3', [other])];
        assert.deepEqual(activeSprintOf(issues, field), { name: 'Sprint 48', start: '2026-11-25T08:00:00Z', end: '2026-12-09T08:00:00Z' });
    });

    it('gives null without an active sprint with a start date', () => {
        assert.equal(activeSprintOf([withSprints('A-1', null), withSprints('A-2', [{ ...current, startDate: undefined }])], field), null);
        assert.equal(activeSprintOf([withSprints('A-1', [current])], 'customfield_1'), null);
    });
});

describe('inProjects', () => {
    it('limits a query to projects and keeps ORDER BY at the end', () => {
        assert.equal(
            inProjects('sprint in openSprints() ORDER BY updated DESC', ['CAM']),
            'project in (CAM) AND (sprint in openSprints()) ORDER BY updated DESC',
        );
    });
    it('leaves the query alone without projects', () => {
        assert.equal(inProjects('sprint in openSprints()', []), 'sprint in openSprints()');
    });
});

describe('JiraWorkItemSource', () => {
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

    it('reads who you are and follows every search page', async () => {
        const calls: { url: string; body: { nextPageToken?: string; jql?: string } | null }[] = [];
        const fetch = (async (url: string, init?: RequestInit) => {
            const body = init?.body ? (JSON.parse(String(init.body)) as { nextPageToken?: string }) : null;
            calls.push({ url, body });
            if (url.endsWith('/myself')) return json({ accountId: 'a1', displayName: 'Me' });
            return body?.nextPageToken
                ? json({ issues: [subtaskOfStory], isLast: true })
                : json({ issues: [story], isLast: false, nextPageToken: 'p2' });
        }) as typeof globalThis.fetch;

        const sprint = await new JiraWorkItemSource(settings, policy, fetch).readSprint();

        assert.equal(sprint.site, 'https://example.atlassian.net');
        assert.deepEqual(sprint.me, { accountId: 'a1', name: 'Me' });
        assert.deepEqual(
            sprint.items.map(item => item.key),
            ['CAM-9670', 'CAM-9671'],
        );
        assert.equal(calls[1]?.body?.jql, 'project in (CAM) AND (sprint in openSprints())');
        assert.equal(calls.length, 3);
    });

    it('fails with what Jira said', async () => {
        const fetch = (async () => new Response('Unauthorized', { status: 401 })) as typeof globalThis.fetch;
        await assert.rejects(new JiraWorkItemSource(settings, policy, fetch).readSprint(), /Jira answered 401 on \/rest\/api\/3\/myself/);
    });
});

describe('status moves', () => {
    const since = new Date(2026, 10, 28, 0, 0);
    const issue = {
        ...story,
        changelog: {
            histories: [
                { created: '2026-11-30T12:11:26.354+0100', items: [{ field: 'status', fromString: 'Review', toString: 'Testing' }] },
                { created: '2026-11-29T09:00:00.000+0100', items: [{ field: 'assignee', fromString: 'Me', toString: 'Tester' }] },
                { created: '2026-11-25T12:42:06.244+0100', items: [{ field: 'status', fromString: 'In Progress', toString: 'Review' }] },
            ],
        },
    };

    it('takes the status changes since the moment from the changelog', () => {
        assert.deepEqual(movesOf(issue, since), [
            { key: 'CAM-9670', title: story.fields.summary, from: 'Review', to: 'Testing', at: '2026-11-30T12:11:26.354+0100' },
        ]);
    });

    it('writes dates the way JQL wants them', () => {
        assert.equal(jqlDate(new Date(2026, 0, 5, 9, 3)), '2026/01/05 09:03');
    });

    it('asks Jira for your issues and the ones you moved, with their changelog', async () => {
        let body: { jql?: string; expand?: string } = {};
        const fetch = (async (_url: string, init?: RequestInit) => {
            body = JSON.parse(String(init?.body)) as typeof body;
            return Response.json({ issues: [issue] });
        }) as typeof globalThis.fetch;
        const moves = await new JiraWorkItemSource(settings, policy, fetch).readMovesSince(since);
        assert.equal(moves.length, 1);
        assert.equal(body.expand, 'changelog');
        assert.match(
            body.jql ?? '',
            /^project in \(CAM\) AND \(\(assignee = currentUser\(\) OR status CHANGED BY currentUser\(\) AFTER "2026\/11\/28 00:00"\)/,
        );
    });
});

describe('comments', () => {
    const body = {
        type: 'doc',
        content: [
            {
                type: 'paragraph',
                content: [
                    { type: 'mention', attrs: { id: 'a1', text: '@Maudy' } },
                    { type: 'text', text: ' kun je hier naar kijken?' },
                    { type: 'hardBreak' },
                    { type: 'inlineCard', attrs: { url: 'https://example.test/x' } },
                ],
            },
            {
                type: 'paragraph',
                content: [
                    { type: 'text', text: 'Dank je ' },
                    { type: 'emoji', attrs: { shortName: ':smile:', text: '😄' } },
                ],
            },
        ],
    };

    it('turns a comment body into plain text', () => {
        assert.equal(plainText(body).trim(), '@Maudy kun je hier naar kijken?\nhttps://example.test/x\nDank je 😄');
    });

    it('finds who a comment mentions', () => {
        assert.deepEqual(mentionsIn(body), ['a1']);
    });

    it('reads the comments of a work item', () => {
        const item = toWorkItem(
            {
                ...story,
                fields: {
                    ...story.fields,
                    comment: {
                        comments: [{ id: '10', author: { accountId: 't1', displayName: 'Tester' }, created: '2026-12-01T09:00:00Z', body }],
                    },
                },
            },
            policy,
        );
        assert.deepEqual(item?.comments[0], {
            id: '10',
            author: { accountId: 't1', name: 'Tester' },
            createdAt: '2026-12-01T09:00:00Z',
            text: '@Maudy kun je hier naar kijken?\nhttps://example.test/x\nDank je 😄',
            mentions: ['a1'],
        });
    });
});
