import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Issue, Project, PullRequest, World } from '../contract/index.js';
import { layoutWorld } from './layout.js';
import { boardOf } from './overview.js';

const issue = (key: string, over: Partial<Issue> = {}): Issue => ({
    key,
    title: `Title of ${key}`,
    type: 'story',
    status: 'progress',
    statusName: 'In Progress',
    owner: 'me',
    ownerName: null,
    epic: null,
    updated: '2026-12-01T09:00:00.000Z',
    mail: [],
    ...over,
});

const pr = (num: number, over: Partial<PullRequest> = {}): PullRequest => ({
    repo: 'acme/ticket-village',
    short: 'ticket-village',
    pet: 'dog',
    farm: 'sheep',
    num,
    title: `PR ${num}`,
    url: `https://github.com/acme/ticket-village/pull/${num}`,
    key: null,
    draft: false,
    idleDays: 0,
    author: 'me',
    place: 'house',
    mood: 'hungry',
    mergedAt: null,
    myReview: null,
    project: null,
    reviewers: [],
    ...over,
});

const world = (issues: Issue[], prs: PullRequest[] = [], projects: Project[] = []): World => ({
    generatedAt: 0,
    standupTime: null,
    acc: null,
    sprint: null,
    decorations: [],
    jira: { ok: true, error: null, configured: true, site: null, me: null },
    github: { ok: true, error: null, configured: true },
    issues,
    prs,
    projects,
});

describe('boardOf', () => {
    const lay = layoutWorld(
        world(
            [
                issue('CAM-1', { status: 'review', deploy: true }),
                issue('CAM-2', { status: 'acc', testerAskedAt: null, stakeholder: 'Andy' }),
                issue('CAM-3', { status: 'acc', testerAskedAt: '2026-12-01T10:00:00Z', stakeholder: 'Sara' }),
                issue('CAM-4', { status: 'acc', testerAskedAt: '2026-11-20T10:00:00Z', pokeTester: true }),
                issue('CAM-5', { overgrown: 2 }),
                issue('CAM-6', { owner: 'acc-1', ownerName: 'Sam' }),
            ],
            [
                pr(1, { key: 'CAM-1', mood: 'asleep' }),
                pr(2, { key: 'CAM-5', mood: 'sick' }),
                pr(3, {
                    key: 'CAM-5',
                    mood: 'hungry',
                    idleDays: 2,
                    reviewers: [{ login: 'anna', name: 'Anna', state: 'requested', at: null }],
                }),
                pr(4, { key: 'CAM-3', mood: 'asleep' }),
                pr(5, { key: 'CAM-6', author: 'gh:sam', authorName: 'Sam', place: 'shelter', mood: 'hungry' }),
                pr(6, { key: 'CAM-5', mood: 'hungry', draft: true }),
            ],
        ),
    );
    const board = boardOf({ lay, helpers: [], queued: [], unread: house => (house.key === 'CAM-5' ? 2 : 0), standup: null });

    it('lists what is up to you, the most pressing first', () => {
        assert.deepEqual(
            board.mine.map(item => `${item.where}: ${item.text}`),
            [
                'CAM-5: CI fails on ticket-village#2 PR 2',
                'CAM-1: Merge: Title of CAM-1',
                'CAM-6: Review ticket-village#5 PR 5 by Sam',
                'CAM-5: 2 letters on Title of CAM-5',
                'CAM-2: Ask Andy to test',
                'CAM-4: Poke the tester: still testing',
                'CAM-5: No change in 5+ workdays: Title of CAM-5',
            ],
        );
    });

    it('lists what waits for someone else, without drafts', () => {
        assert.deepEqual(
            board.others.map(item => `${item.where}: ${item.text}`),
            [
                'CAM-5: ticket-village#3 waits for a review from Anna, untouched for 2 days',
                'CAM-3: ticket-village#4 approved, waiting for the deploy label',
                'CAM-3: Sara is testing',
            ],
        );
    });

    it('points every line at something on the map', () => {
        assert.ok([...board.mine, ...board.others].every(item => item.target !== null));
    });

    it('says what the mayor can do about each line', () => {
        assert.deepEqual(
            board.mine.map(item => item.action?.kind ?? '-'),
            ['pr', 'open', 'pr', '-', 'tester', 'tester', 'issue'],
        );
        assert.deepEqual(board.mine[0]?.action, { kind: 'pr', task: 'sick', repo: 'acme/ticket-village', num: 2 });
        assert.deepEqual(board.mine[2]?.action, { kind: 'pr', task: 'review', repo: 'acme/ticket-village', num: 5 });
        assert.deepEqual(board.mine[6]?.action, { kind: 'issue', task: 'pickup', key: 'CAM-5' });
    });

    it('says when a house of yours may go to Testing, and only then (ADR 0046)', () => {
        const approved = (login: string) => ({ login, name: login, state: 'approved' as const, at: '2026-12-07T09:00:00Z' });
        const two = layoutWorld(
            world(
                [issue('CAM-7', { status: 'review' }), issue('CAM-8', { status: 'review' })],
                [
                    pr(7, { key: 'CAM-7', mood: 'asleep', reviewers: [approved('a'), approved('b')] }),
                    pr(8, { key: 'CAM-8', mood: 'asleep', reviewers: [approved('a')] }),
                ],
            ),
        );
        const lines = boardOf({ lay: two, helpers: [], queued: [], unread: () => 0, standup: null }).mine.filter(
            item => item.action?.kind === 'stage',
        );
        assert.deepEqual(
            lines.map(item => [item.where, item.action]),
            [['CAM-7', { kind: 'stage', key: 'CAM-7', to: 'acc' }]],
        );
    });
});
