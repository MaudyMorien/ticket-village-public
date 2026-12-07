// The mayor's board (ADR 0044): everything the village shows here and there, gathered in one list. What is up to
// you, and what waits for someone else, each with what the mayor can do about it. A plain function, so it can be
// tested without a page.
import type { MoveIssueRequest, QueuedHelperInfo, Session } from '../contract/index.js';
import type { Animal, House, Layout, Place, Tower } from './layout.js';
import { liveProblems } from './live.js';
import { APPROVALS_FOR_TESTING, nextStep } from './next-stage.js';

/** What the mayor can do about a line: send a helper with a task, open its terminal or page, or note the tester. */
export type BoardAction =
    | { kind: 'pr'; task: 'sick' | 'restless' | 'chatty' | 'review'; repo: string; num: number }
    | { kind: 'issue'; task: string; key: string }
    | { kind: 'terminal'; id: string }
    | { kind: 'open'; url: string }
    | { kind: 'tester'; key: string }
    | { kind: 'stage'; key: string; to: MoveIssueRequest['to'] };

/** One line on the board: what it is about, where it is, what a click on it shows, and what can be done. */
export interface BoardItem {
    text: string;
    /** The issue key or project the line is about, shown beside it. */
    where: string;
    /** What a click shows on the map; null when it is nowhere on it. */
    target: House | Place | Animal | Tower | null;
    action?: BoardAction;
}

export interface Board {
    /** Up to you: a helper waiting, a pull request to fix, merge or review, a letter, a tester to ask. */
    mine: BoardItem[];
    /** Waiting for someone else: reviewers, testers, helpers at work, the deploy label. */
    others: BoardItem[];
}

/** A helper as far as the board needs it. */
export interface BoardHelper {
    id: string;
    session: Pick<Session, 'state'>;
    home: Place | null;
}

export interface BoardInput {
    lay: Layout;
    helpers: BoardHelper[];
    queued: QueuedHelperInfo[];
    /** Letters at a house you did not open yet. */
    unread: (house: House) => number;
    /** The stand-up bell rings, with the time of the stand-up. */
    standup: string | null;
}

const prName = (pr: Animal): string => `${pr.short}#${pr.num}`;
const placeName = (place: Place | null): string => (!place ? '' : place.kind === 'issue' ? place.key : place.name);
const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
const QUIET: Record<1 | 2 | 3, string> = { 1: '3', 2: '5', 3: '10' };
const FIX: Partial<Record<Animal['mood'], string>> = {
    sick: 'CI fails on',
    restless: 'Merge conflict on',
    chatty: 'Changes asked on',
};

export function boardOf({ lay, helpers, queued, unread, standup }: BoardInput): Board {
    const mine: BoardItem[] = [];
    const others: BoardItem[] = [];
    const yours = lay.houses.filter(house => house.owner === 'me');
    const ownPrs = [...lay.housePrs, ...lay.farm].filter(pr => pr.author === 'me' && !pr.draft);
    const keyOf = (pr: Animal): string => pr.key ?? pr.short;

    // Up to you, the most pressing first.
    for (const helper of helpers)
        if (helper.session.state === 'waiting')
            mine.push({
                text: 'A helper waits for you',
                where: placeName(helper.home),
                target: helper.home,
                action: { kind: 'terminal', id: helper.id },
            });
    if (standup && lay.tower) mine.push({ text: `Stand-up at ${standup}`, where: 'Clock tower', target: lay.tower });
    for (const pr of ownPrs) {
        const fix = FIX[pr.mood];
        if (fix && (pr.mood === 'sick' || pr.mood === 'restless' || pr.mood === 'chatty'))
            mine.push({
                text: `${fix} ${prName(pr)} ${pr.title}`,
                where: keyOf(pr),
                target: pr,
                action: { kind: 'pr', task: pr.mood, repo: pr.repo, num: pr.num },
            });
    }
    for (const house of lay.moving) {
        if (house.owner !== 'me') continue;
        const open = lay.housePrs.find(pr => pr.key === house.key && pr.mood !== 'merged');
        mine.push({
            text: `Merge: ${house.title}`,
            where: house.key,
            target: house,
            ...(open ? { action: { kind: 'open', url: open.url } as const } : {}),
        });
    }
    // Approved enough to go to Testing (ADR 0046). Testing to Staging is left out: that you asked the tester
    // does not say the testing is done.
    for (const house of yours) {
        if (house.status !== 'review') continue;
        const step = nextStep(
            house,
            lay.housePrs.filter(pr => pr.key === house.key),
        );
        if (step && !step.blocked)
            mine.push({
                text: `${APPROVALS_FOR_TESTING} approvals: ${house.title} may go to Testing`,
                where: house.key,
                target: house,
                action: { kind: 'stage', key: house.key, to: step.to },
            });
    }
    for (const pr of lay.shelter)
        if (pr.place === 'shelter' && !pr.myReview && !pr.draft)
            mine.push({
                text: `Review ${prName(pr)} ${pr.title}${pr.authorName ? ` by ${pr.authorName}` : ''}`,
                where: keyOf(pr),
                target: pr,
                action: { kind: 'pr', task: 'review', repo: pr.repo, num: pr.num },
            });
    for (const house of lay.houses) {
        const n = unread(house);
        if (n) mine.push({ text: `${plural(n, 'letter', 'letters')} on ${house.title}`, where: house.key, target: house });
    }
    for (const house of yours) {
        const tester = house.stakeholder ?? 'the tester';
        const action = { kind: 'tester', key: house.key } as const;
        if (house.testerAskedAt === null) mine.push({ text: `Ask ${tester} to test`, where: house.key, target: house, action });
        else if (house.pokeTester) mine.push({ text: `Poke ${tester}: still testing`, where: house.key, target: house, action });
    }
    for (const house of yours)
        if (house.overgrown)
            mine.push({
                text: `No change in ${QUIET[house.overgrown]}+ workdays: ${house.title}`,
                where: house.key,
                target: house,
                action: { kind: 'issue', task: 'pickup', key: house.key },
            });
    for (const project of lay.projectHouses) {
        const problems = project.live ? liveProblems(project.live) : [];
        if (problems.length) mine.push({ text: problems.join(', '), where: project.name, target: project });
    }

    // Waiting for others.
    for (const pr of ownPrs) {
        if (pr.mood === 'hungry') {
            const asked = pr.reviewers.filter(r => r.state === 'requested').map(r => r.name || r.login);
            const days = pr.idleDays ? `, untouched for ${plural(pr.idleDays, 'day', 'days')}` : '';
            others.push({
                text: `${prName(pr)} waits for a review${asked.length ? ` from ${asked.join(', ')}` : ''}${days}`,
                where: keyOf(pr),
                target: pr,
                action: { kind: 'open', url: pr.url },
            });
        }
        // Approved, but the issue has no deploy label yet: it may not be merged.
        if (pr.mood === 'asleep' && pr.house && !lay.moving.some(house => house.key === pr.key))
            others.push({ text: `${prName(pr)} approved, waiting for the deploy label`, where: keyOf(pr), target: pr });
    }
    for (const house of yours)
        if (house.testerAskedAt && !house.pokeTester)
            others.push({ text: `${house.stakeholder ?? 'The tester'} is testing`, where: house.key, target: house });
    for (const helper of helpers)
        if (helper.session.state === 'working')
            others.push({
                text: 'A helper is at work',
                where: placeName(helper.home),
                target: helper.home,
                action: { kind: 'terminal', id: helper.id },
            });
    for (const q of queued) {
        const target = lay.houses.find(h => h.key === q.key) ?? lay.projectHouses.find(p => p.id === q.project) ?? null;
        others.push({ text: `A helper waits in line: ${q.title}`, where: q.key ?? placeName(target), target });
    }
    return { mine, others };
}
