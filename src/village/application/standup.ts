// The stand-up in the words of the team: plain functions, so the rules are easy to test.
import type { Standup, StandupItem } from '../../../contract/index.js';
import type { HelperSession } from '../../helpers/domain/helper-session.js';
import type { Health } from '../../review/domain/health-policy.js';
import type { PullRequest } from '../../review/domain/pull-request.js';
import type { StatusMove } from '../../work/domain/status-move.js';
import type { WorkItem } from '../../work/domain/work-item.js';

/** Local midnight at the start of the previous workday: Friday on Monday, Saturday and Sunday. */
export function previousWorkdayStart(now: Date): Date {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    do {
        day.setDate(day.getDate() - 1);
    } while (day.getDay() === 0 || day.getDay() === 6);
    return day;
}

export interface StandupFacts {
    since: Date;
    /** Your Jira site, to link to issues; null when Jira is not connected. */
    site: string | null;
    myAccountId: string | null;
    sprint: WorkItem[];
    moves: StatusMove[];
    /** Your pull requests and review requests, without those of private projects. */
    pullRequests: PullRequest[];
    /** Running and ended helpers, without those at private projects. */
    helpers: HelperSession[];
    errors: string[];
}

const ACTIVE = ['progress', 'review', 'acc'] as const;
const BLOCKING: Partial<Record<Health, string>> = {
    ciFailing: 'CI is failing',
    conflict: 'merge conflict',
    changesRequested: 'changes requested',
};

const short = (repo: string): string => repo.split('/')[1] ?? repo;
const prName = (pr: PullRequest): string => `${short(pr.repo)}#${pr.number} ${pr.title}`;
const after = (date: string | null | undefined, since: Date): boolean => !!date && Date.parse(date) >= since.getTime();

export function buildStandup(facts: StandupFacts): Standup {
    const { since, site, sprint, moves, pullRequests, helpers } = facts;
    const issueUrl = (key: string): string | null => (site ? `${site}/browse/${key}` : null);
    const titleOf = (key: string): string => sprint.find(item => item.key === key)?.title ?? '';

    // Yesterday: what moved on the board (one line per issue, with the whole way it went), your merged and
    // new pull requests, and the issues you worked on with a helper that did not move.
    const yesterday: StandupItem[] = [];
    const moved = new Map<string, StatusMove[]>();
    for (const move of moves) moved.set(move.key, [...(moved.get(move.key) ?? []), move]);
    for (const [key, list] of moved) {
        const way = [list[0]?.from ?? '', ...list.map(move => move.to)].filter(Boolean).join(' → ');
        yesterday.push({ text: `${key} ${list[0]?.title ?? titleOf(key)}: ${way}`, url: issueUrl(key) });
    }
    for (const pr of pullRequests) {
        if (pr.relation === 'recentlyMerged' && after(pr.mergedAt, since)) yesterday.push({ text: `Merged ${prName(pr)}`, url: pr.url });
    }
    for (const pr of pullRequests) {
        if (pr.relation === 'mine' && after(pr.createdAt, since)) yesterday.push({ text: `Opened ${prName(pr)}`, url: pr.url });
    }
    const withHelper = new Set<string>();
    for (const session of helpers) {
        const when = session.endedAt ?? session.updatedAt;
        if (session.key && !session.project && when >= since.getTime() && !moved.has(session.key)) withHelper.add(session.key);
    }
    for (const key of [...withHelper].sort()) {
        const title = titleOf(key);
        yesterday.push({ text: `Worked on ${key}${title ? ` ${title}` : ''} with a helper`, url: issueUrl(key) });
    }

    // Today: your issues that are on the move, and the reviews waiting for you.
    const today: StandupItem[] = [];
    for (const stage of ACTIVE) {
        for (const item of sprint) {
            if (item.stage === stage && item.assignee?.accountId === facts.myAccountId) {
                today.push({ text: `${item.key} ${item.title} (${item.statusName})`, url: issueUrl(item.key) });
            }
        }
    }
    for (const pr of pullRequests) {
        if (pr.relation === 'reviewRequested') today.push({ text: `Review ${prName(pr)}`, url: pr.url });
    }

    // Blockers: your pull requests that cannot go on.
    const blockers: StandupItem[] = pullRequests.flatMap(pr => {
        const reason = pr.relation === 'mine' && !pr.draft ? BLOCKING[pr.health] : undefined;
        return reason ? [{ text: `${prName(pr)}: ${reason}`, url: pr.url }] : [];
    });

    const section = (title: string, items: StandupItem[]): string =>
        [title, ...(items.length ? items.map(item => `- ${item.text}`) : ['- Nothing'])].join('\n');
    return {
        since: since.toISOString(),
        yesterday,
        today,
        blockers,
        errors: facts.errors,
        text: [section('Yesterday', yesterday), section('Today', today), section('Blockers', blockers)].join('\n\n'),
    };
}
