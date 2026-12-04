// The stand-up in the words of the team: plain functions, so the rules are easy to test.
import type { Standup, StandupItem } from '../../../contract/index.js';
import type { HelperSession } from '../../helpers/domain/helper-session.js';
import type { Health } from '../../review/domain/health-policy.js';
import type { PullRequest } from '../../review/domain/pull-request.js';
import type { StatusMove } from '../../work/domain/status-move.js';
import { overgrowth, timeToPoke, workdaysBetween } from '../../work/domain/overgrowth.js';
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
    /** When you asked a tester, by issue key, for your issues in Testing (ADR 0036). */
    testerAsks: Record<string, string>;
    now: Date;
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
const REVIEWED: Record<'approved' | 'changesRequested' | 'commented', string> = {
    approved: 'approved',
    changesRequested: 'asked for changes on',
    commented: 'commented on',
};
const MY_REVIEW: Record<'approved' | 'changesRequested' | 'commented', string> = {
    approved: 'approved',
    changesRequested: 'changes asked',
    commented: 'commented',
};
/** Names as people say them: "Anna", "Anna and Bob", "Anna, Bob and Cas". */
const names = (list: string[]): string =>
    list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : (list[0] ?? '');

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
    for (const pr of pullRequests) {
        const review = pr.myReview;
        if (pr.relation !== 'mine' && review && review.state !== 'requested' && after(review.at, since))
            yesterday.push({ text: `Reviewed ${prName(pr)} (${MY_REVIEW[review.state]})`, url: pr.url });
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
    const mine = sprint.filter(item => item.assignee?.accountId === facts.myAccountId);
    for (const item of mine) {
        if (item.stage !== 'acc') continue;
        const tester = item.stakeholder ?? 'the tester';
        const asked = facts.testerAsks[item.key];
        if (!asked) today.push({ text: `Ask ${tester} to test ${item.key} ${item.title}`, url: issueUrl(item.key) });
        else if (timeToPoke(asked, facts.now))
            today.push({ text: `Check whether ${tester} tested ${item.key} ${item.title}`, url: issueUrl(item.key) });
    }
    for (const item of mine) {
        if (!overgrowth(item.stage, item.updatedAt, facts.now)) continue;
        const days = workdaysBetween(new Date(item.updatedAt), facts.now);
        today.push({ text: `Pick up ${item.key} ${item.title}: no change in ${days} workdays`, url: issueUrl(item.key) });
    }

    // In the paper: what others did that concerns you. Reviews of your pull requests, and comments on your
    // issues or that mention you. It is for you, so it stays out of the text for the team chat (ADR 0037).
    const news: StandupItem[] = [];
    for (const pr of pullRequests) {
        if (pr.relation !== 'mine') continue;
        for (const reviewer of pr.reviewers) {
            if (reviewer.state !== 'requested' && after(reviewer.at, since))
                news.push({ text: `${reviewer.name || reviewer.login} ${REVIEWED[reviewer.state]} ${prName(pr)}`, url: pr.url });
        }
    }
    for (const item of sprint) {
        const yours = item.assignee?.accountId === facts.myAccountId;
        const fresh = item.comments.filter(comment => comment.author?.accountId !== facts.myAccountId && after(comment.createdAt, since));
        const mentioning = fresh.filter(comment => !!facts.myAccountId && comment.mentions.includes(facts.myAccountId));
        const told = yours ? fresh : mentioning;
        if (!told.length) continue;
        const who = names([...new Set(told.map(comment => comment.author?.name || 'Someone'))]);
        const what = mentioning.length ? 'mentioned you on' : 'commented on';
        news.push({ text: `${who} ${what} ${item.key} ${item.title}`, url: issueUrl(item.key) });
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
        news,
        yesterday,
        today,
        blockers,
        errors: facts.errors,
        text: [section('Yesterday', yesterday), section('Today', today), section('Blockers', blockers)].join('\n\n'),
    };
}
