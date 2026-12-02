import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Sprint, WorkItemSource } from './work-item-source.js';
import { ListSprintWorkItems } from './list-sprint-work-items.js';

const sprint: Sprint = { site: 'https://example.atlassian.net', me: { accountId: 'a1', name: 'Me' }, items: [], period: null };

describe('ListSprintWorkItems', () => {
    it('returns the sprint from the source', async () => {
        const source: WorkItemSource = { site: sprint.site, readSprint: async () => sprint, readMovesSince: async () => [] };
        assert.deepEqual(await new ListSprintWorkItems(source).execute(), { ok: true, sprint });
    });
    it('turns a failing source into an error, keeping the site', async () => {
        const source: WorkItemSource = {
            site: sprint.site,
            readMovesSince: async () => [],
            readSprint: async () => {
                throw new Error('Jira answered 401');
            },
        };
        assert.deepEqual(await new ListSprintWorkItems(source).execute(), { ok: false, error: 'Jira answered 401', site: sprint.site });
    });
});
