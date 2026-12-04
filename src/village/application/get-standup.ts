import type { Standup } from '../../../contract/index.js';
import type { HelperSession } from '../../helpers/domain/helper-session.js';
import type { Project } from '../../projects/domain/project.js';
import type { PullRequestsResult } from '../../review/application/list-pull-requests.js';
import type { Clock } from '../../shared-kernel/clock.js';
import type { MovesResult } from '../../work/application/list-my-status-moves.js';
import type { SprintResult } from '../../work/application/list-sprint-work-items.js';
import type { TesterAskStore } from '../../work/application/tester-asks.js';
import { buildStandup, previousWorkdayStart } from './standup.js';

/** The use cases of the other contexts the stand-up is made of. */
export interface StandupSources {
    sprint: { execute(): Promise<SprintResult> };
    moves: { execute(since: Date): Promise<MovesResult> };
    pullRequests: { execute(): Promise<PullRequestsResult> };
    helpers: { execute(): { running: HelperSession[]; history: HelperSession[] } };
    projects: { execute(): Project[] };
    /** Which testers you asked; without it every issue in Testing is one to ask. */
    testerAsks?: Pick<TesterAskStore, 'all'>;
}

const TTL = 60 * 1000;

/**
 * The stand-up for the clock tower: since the start of the previous workday. Work only: what happens
 * in your private projects stays out. Kept for a minute, like the village.
 */
export class GetStandup {
    private readonly sources: StandupSources;
    private readonly clock: Clock;
    private cached: { standup: Standup; at: number } | null = null;

    constructor(sources: StandupSources, clock: Clock) {
        this.sources = sources;
        this.clock = clock;
    }

    async execute({ fresh = false } = {}): Promise<Standup> {
        if (!fresh && this.cached && this.clock.now() - this.cached.at < TTL) return this.cached.standup;
        const since = previousWorkdayStart(new Date(this.clock.now()));
        const [sprint, moves, github] = await Promise.all([
            this.sources.sprint.execute(),
            this.sources.moves.execute(since),
            this.sources.pullRequests.execute(),
        ]);
        const { running, history } = this.sources.helpers.execute();
        const privateRepos = new Set(this.sources.projects.execute().flatMap(p => (p.repo ? [p.repo.toLowerCase()] : [])));
        const standup = buildStandup({
            since,
            site: sprint.ok ? sprint.sprint.site : null,
            myAccountId: sprint.ok ? sprint.sprint.me.accountId : null,
            sprint: sprint.ok ? sprint.sprint.items : [],
            moves: moves.ok ? moves.moves : [],
            pullRequests: github.pullRequests.filter(pr => !privateRepos.has(pr.repo.toLowerCase())),
            helpers: [...running, ...history].filter(session => !session.project),
            testerAsks: this.sources.testerAsks?.all() ?? {},
            now: new Date(this.clock.now()),
            errors: [
                ...(sprint.ok ? [] : [`Jira: ${sprint.error}`]),
                ...(moves.ok || !sprint.ok ? [] : [`Jira history: ${moves.error}`]),
                ...(github.ok ? [] : [`GitHub: ${github.error}`]),
            ],
        });
        this.cached = { standup, at: this.clock.now() };
        return standup;
    }
}
