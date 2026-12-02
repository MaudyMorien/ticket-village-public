import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { HelperSession } from '../../helpers/domain/helper-session.js';
import type { PullRequest } from '../../review/domain/pull-request.js';
import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { ProjectId } from '../../shared-kernel/project-id.js';
import type { WorkItem } from '../../work/domain/work-item.js';
import { buildStandup, previousWorkdayStart, type StandupFacts } from './standup.js';

describe('previousWorkdayStart', () => {
    it('is yesterday at midnight on a weekday', () => {
        assert.deepEqual(previousWorkdayStart(new Date(2026, 11, 2, 9, 15)), new Date(2026, 11, 1));
    });
    it('is Friday on Monday and in the weekend', () => {
        assert.deepEqual(previousWorkdayStart(new Date(2026, 10, 30, 9, 15)), new Date(2026, 10, 27));
        assert.deepEqual(previousWorkdayStart(new Date(2026, 10, 29, 12, 0)), new Date(2026, 10, 27));
    });
});

const since = new Date('2026-11-30T00:00:00Z');
const item = (key: string, fields: Partial<WorkItem> = {}): WorkItem => ({
    key: key as IssueKey,
    title: `Title ${key}`,
    type: 'story',
    stage: 'progress',
    statusName: 'In Progress',
    assignee: { accountId: 'me', name: 'Me' },
    epic: null,
    updatedAt: '2026-11-30',
    comments: [],
    ...fields,
});
const pr = (number: number, fields: Partial<PullRequest> = {}): PullRequest => ({
    repo: 'acme/shop-admin',
    number,
    title: `PR ${number}`,
    url: `https://github.com/acme/shop-admin/pull/${number}`,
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
    ...fields,
});
const helper = (fields: Partial<HelperSession>): HelperSession =>
    ({ id: 'h', state: 'ended', key: null, keySource: null, project: null, updatedAt: 0, ...fields }) as HelperSession;
const facts = (fields: Partial<StandupFacts>): StandupFacts => ({
    since,
    site: 'https://example.atlassian.net',
    myAccountId: 'me',
    sprint: [],
    moves: [],
    pullRequests: [],
    helpers: [],
    errors: [],
    ...fields,
});
const at = (iso: string): number => Date.parse(iso);

describe('buildStandup', () => {
    it('tells what moved, what was merged and opened, and where a helper worked', () => {
        const standup = buildStandup(
            facts({
                sprint: [item('CAM-3')],
                moves: [
                    { key: 'CAM-1' as IssueKey, title: 'Retour', from: 'In Progress', to: 'Review', at: '2026-11-30T10:00:00Z' },
                    { key: 'CAM-1' as IssueKey, title: 'Retour', from: 'Review', to: 'Testing', at: '2026-11-30T15:00:00Z' },
                ],
                pullRequests: [
                    pr(1, { relation: 'recentlyMerged', mergedAt: '2026-11-30T11:00:00Z' }),
                    pr(2, { relation: 'recentlyMerged', mergedAt: '2026-11-20T11:00:00Z' }),
                    pr(3, { createdAt: '2026-11-30T12:00:00Z' }),
                ],
                helpers: [
                    helper({ key: 'CAM-3' as IssueKey, endedAt: at('2026-11-30T16:00:00Z') }),
                    helper({ key: 'CAM-1' as IssueKey, endedAt: at('2026-11-30T16:00:00Z') }),
                    helper({ key: 'CAM-4' as IssueKey, endedAt: at('2026-11-20T16:00:00Z') }),
                    helper({ key: 'CAM-5' as IssueKey, project: 'side' as ProjectId, endedAt: at('2026-11-30T16:00:00Z') }),
                ],
            }),
        );
        assert.deepEqual(
            standup.yesterday.map(i => i.text),
            [
                'CAM-1 Retour: In Progress → Review → Testing',
                'Merged shop-admin#1 PR 1',
                'Opened shop-admin#3 PR 3',
                'Worked on CAM-3 Title CAM-3 with a helper',
            ],
        );
        assert.equal(standup.yesterday[0]?.url, 'https://example.atlassian.net/browse/CAM-1');
    });

    it('lists your issues on the move and your reviews for today, and what blocks you', () => {
        const standup = buildStandup(
            facts({
                sprint: [
                    item('CAM-1', { stage: 'review', statusName: 'Review' }),
                    item('CAM-2'),
                    item('CAM-3', { stage: 'done' }),
                    item('CAM-4', { assignee: { accountId: 'other', name: 'Other' } }),
                ],
                pullRequests: [
                    pr(7, { relation: 'reviewRequested' }),
                    pr(8, { health: 'ciFailing' }),
                    pr(9, { health: 'conflict', draft: true }),
                    pr(10, { health: 'approved' }),
                ],
            }),
        );
        assert.deepEqual(
            standup.today.map(i => i.text),
            ['CAM-2 Title CAM-2 (In Progress)', 'CAM-1 Title CAM-1 (Review)', 'Review shop-admin#7 PR 7'],
        );
        assert.deepEqual(
            standup.blockers.map(i => i.text),
            ['shop-admin#8 PR 8: CI is failing'],
        );
    });

    it('writes it as text to paste, with "Nothing" for an empty part', () => {
        const standup = buildStandup(facts({ sprint: [item('CAM-2')] }));
        assert.equal(standup.text, 'Yesterday\n- Nothing\n\nToday\n- CAM-2 Title CAM-2 (In Progress)\n\nBlockers\n- Nothing');
    });
});
