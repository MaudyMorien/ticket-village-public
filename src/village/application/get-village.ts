import { placeOf } from '../domain/pr-place.js';
import type {
    AccIsland,
    Decoration,
    FarmAnimal,
    Issue,
    LabelGroupView,
    Mood,
    Pet,
    Project as ProjectView,
    ProjectLive,
    ProjectServer,
    PullRequest as PullRequestView,
    World,
} from '../../../contract/index.js';
import type { EnvCheck } from '../../acceptance/application/check-environments.js';
import type { VpnState } from '../../acceptance/domain/vpn.js';
import type { AccResult } from '../../acceptance/application/read-acceptance.js';
import { isStormy } from '../../acceptance/domain/acceptance.js';
import type { Project, ProjectSite } from '../../projects/domain/project.js';
import type { PullRequestsResult } from '../../review/application/list-pull-requests.js';
import type { Health } from '../../review/domain/health-policy.js';
import type { PullRequest } from '../../review/domain/pull-request.js';
import type { Clock } from '../../shared-kernel/clock.js';
import type { SprintResult } from '../../work/application/list-sprint-work-items.js';
import type { Sprint } from '../../work/application/work-item-source.js';
import type { WorkItem } from '../../work/domain/work-item.js';
import { type SiteCheck, type SiteTarget, UNCHECKED } from '../../hosting/application/check-sites.js';
import { CERT_WARN_DAYS } from '../../hosting/domain/site.js';
import { type ServerCheck, UNCHECKED_SERVER } from '../../hosting/application/check-servers.js';
import { IDLE_DAYS, IDLE_LIMIT, memoryCounts } from '../../hosting/domain/server.js';
import type { DecorationStore } from './decoration-store.js';
import type { TesterAskStore } from '../../work/application/tester-asks.js';
import { hungerOf } from '../../review/domain/hunger.js';
import { overgrowth, timeToPoke } from '../../work/domain/overgrowth.js';
import { lettersFor } from './mail.js';

/** The use cases of the other contexts the village is made of. */
export interface VillageSources {
    sprint: { execute(): Promise<SprintResult> };
    pullRequests: { execute(): Promise<PullRequestsResult> };
    projects: { execute(): Project[] };
    /** Missing when acceptance is not set up. */
    acceptance?: { execute(options?: { fresh?: boolean }): Promise<AccResult> };
    /** Whether the VPN to acceptance is on. */
    vpn?: { execute(): Promise<VpnState | null> };
    /** How the environments answer; checked in the background, so it never waits. */
    environments?: { latest(urls: string[]): Record<string, EnvCheck> };
    /** Where your merged pull requests are remembered; without one, only the recent ones show. */
    decorations?: DecorationStore;
    /** Which of your issues in Testing you asked a tester for (ADR 0036). */
    testerAsks?: TesterAskStore;
    /** The order of each label group, once a helper set it (ADR 0073). */
    labelOrders?: { all(): Record<string, string[]> };
    /** How your private projects' live sites are doing; checked in the background, so it never waits. */
    sites?: { latest(targets: SiteTarget[]): Record<string, SiteCheck> };
    /** Your servers in the cloud; missing when no cloud is set up. Read in the background. */
    servers?: { latest(ids: string[]): Record<string, ServerCheck> };
}

export interface VillageSettings {
    repos: RepoAnimals[];
    /** When the stand-up is, as HH:MM. */
    standupTime: string | null;
}

/** The animals a repository's pull requests are drawn as: a pet when yours, a farm animal when someone else's. */
export interface RepoAnimals {
    repo: string;
    pet: Pet;
    farm: FarmAnimal;
}

const MOOD: Record<Health, Mood> = {
    waiting: 'hungry',
    ciFailing: 'sick',
    conflict: 'restless',
    changesRequested: 'chatty',
    approved: 'asleep',
    merged: 'merged',
};
const DAY = 24 * 3600 * 1000;
const TTL = 60 * 1000;

/**
 * The village read model: everything the page draws (besides the helpers, which it polls on its own),
 * from the Work, Review and Projects contexts, in the words of the village. Jira and GitHub are slow and rate
 * limited, so the result is kept for a minute and requests in between share one fetch.
 */
export class GetVillage {
    private readonly sources: VillageSources;
    private readonly settings: VillageSettings;
    private readonly clock: Clock;
    private cached: { world: World; at: number } | null = null;
    private pending: Promise<World> | null = null;
    /** The last sprint Jira gave, kept to draw the village from while Jira does not answer (ADR 0054). */
    private lastSprint: { sprint: Sprint; at: number } | null = null;
    /** The VPN at the last look; null before the first or when it could not be told. */
    private vpnWasUp: boolean | null = null;

    constructor(sources: VillageSources, settings: VillageSettings, clock: Clock) {
        this.sources = sources;
        this.settings = settings;
        this.clock = clock;
    }

    async execute({ fresh = false } = {}): Promise<World> {
        if (!fresh && this.cached && this.clock.now() - this.cached.at < TTL) {
            return this.withAsks(this.cached.world);
        }
        this.pending ??= this.build()
            .then(world => {
                this.cached = { world, at: this.clock.now() };
                return world;
            })
            .finally(() => {
                this.pending = null;
            });
        return this.withAsks(await this.pending);
    }

    /**
     * The tester asks as they are now, also on a world from the cache or from a read that began before you
     * asked: an ask shows at once and stays shown (ADR 0036).
     */
    private withAsks(world: World): World {
        const store = this.sources.testerAsks;
        if (!store) return world;
        const asked = store.all();
        const now = new Date(this.clock.now());
        return {
            ...world,
            issues: world.issues.map(issue => {
                if (issue.testerAskedAt === undefined) return issue;
                const { pokeTester: _poke, ...rest } = issue;
                const at = asked[issue.key] ?? null;
                return { ...rest, testerAskedAt: at, ...(at && timeToPoke(at, now) ? { pokeTester: true } : {}) };
            }),
        };
    }

    private async build(): Promise<World> {
        // The VPN first: when it just came back, acceptance is read again instead of from a failed cache.
        const vpn = (await this.sources.vpn?.execute()) ?? null;
        const backOnline = vpn?.up === true && this.vpnWasUp === false;
        this.vpnWasUp = vpn ? vpn.up : null;
        const [read, github, acc] = await Promise.all([
            this.sources.sprint.execute(),
            this.sources.pullRequests.execute(),
            this.sources.acceptance?.execute({ fresh: backOnline }) ?? Promise.resolve(null),
        ]);
        const projects = this.sources.projects.execute();
        const sites =
            this.sources.sites?.latest(projects.flatMap(project => (project.site ? [siteTarget(project, project.site)] : []))) ?? {};
        const servers =
            this.sources.servers?.latest(projects.flatMap(project => (project.site?.server ? [project.site.server] : []))) ?? {};
        const now = this.clock.now();
        if (read.ok) this.lastSprint = { sprint: read.sprint, at: now };
        const kept = !read.ok ? this.lastSprint : null;
        const sprint: SprintResult = kept ? { ok: true, sprint: kept.sprint } : read;
        const period = sprint.ok ? sprint.sprint.period : null;
        const sprintStart = period ? Date.parse(period.start) : null;
        return {
            sprint: period,
            generatedAt: now,
            standupTime: this.settings.standupTime,
            jira: read.ok
                ? { ok: true, error: null, configured: true, site: read.sprint.site, me: read.sprint.me }
                : kept
                  ? {
                        ok: false,
                        error: `${read.error} Showing the village as Jira last gave it, ${minutesAgo(now - kept.at)}.`,
                        configured: true,
                        site: kept.sprint.site,
                        me: kept.sprint.me,
                        stale: true,
                    }
                  : { ok: false, error: read.error, configured: read.site !== null, site: read.site, me: null },
            github: { ok: github.ok, error: github.error, configured: github.configured },
            issues: sprint.ok ? this.houses(sprint.sprint.items, sprint.sprint.me.accountId, now) : [],
            prs: github.pullRequests.flatMap(pr => this.animal(pr, projects, now, sprintStart) ?? []),
            projects: projects.map(project => this.building(project, sites, servers)),
            decorations: sprint.ok ? this.decorations(sprint.sprint.items, sprint.sprint.me.accountId, sprint.sprint.site) : [],
            ...(sprint.ok && sprint.sprint.labelGroups ? { labelGroups: this.labelGroups(sprint.sprint, now) } : {}),
            acc:
                acc &&
                this.island(
                    acc,
                    sprint.ok ? sprint.sprint.items.filter(i => i.assignee?.accountId === sprint.sprint.me.accountId) : [],
                    vpn,
                ),
        };
    }

    /** The work items as houses; asks for issues seen outside Testing are forgotten on the way. */
    private houses(items: WorkItem[], myAccountId: string, now: number): Issue[] {
        const testing = new Set(items.filter(i => i.assignee?.accountId === myAccountId && i.stage === 'acc').map(i => i.key));
        this.sources.testerAsks?.forget(new Set(items.filter(i => i.stage !== 'acc').map(i => i.key)));
        const asked = this.sources.testerAsks?.all() ?? {};
        return items.map(item => this.house(item, myAccountId, now, testing.has(item.key) ? (asked[item.key] ?? null) : undefined));
    }

    /** The work items of each followed label, with their order (ADR 0073). */
    private labelGroups(sprint: Sprint, now: number): LabelGroupView[] {
        const orders = this.sources.labelOrders?.all() ?? {};
        return (sprint.labelGroups ?? []).map(group => ({
            label: group.label,
            issues: group.items.map(item => this.house(item, sprint.me.accountId, now)),
            order: orders[group.label] ?? [],
        }));
    }

    /** A work item as a house of yours or of a colleague. */
    private house(item: WorkItem, myAccountId: string, now: number, testerAskedAt?: string | null): Issue {
        const yours = item.assignee?.accountId === myAccountId;
        const weeds = overgrowth(item.stage, item.updatedAt, new Date(now));
        return {
            key: item.key,
            title: item.title,
            type: item.type,
            status: item.stage,
            statusName: item.statusName,
            owner: item.assignee ? (item.assignee.accountId === myAccountId ? 'me' : item.assignee.accountId) : null,
            ownerName: item.assignee?.name || null,
            epic: item.epic,
            updated: item.updatedAt,
            mail: lettersFor(item.comments, myAccountId, yours, now),
            ...(item.mayDeploy ? { deploy: true } : {}),
            ...(item.stakeholder ? { stakeholder: item.stakeholder } : {}),
            ...(testerAskedAt !== undefined && this.sources.testerAsks ? { testerAskedAt } : {}),
            ...(testerAskedAt && timeToPoke(testerAskedAt, new Date(now)) ? { pokeTester: true } : {}),
            ...(weeds ? { overgrown: weeds } : {}),
            ...(item.blockedBy ? { blockedBy: item.blockedBy } : {}),
            ...(item.blocks ? { blocks: item.blocks } : {}),
            ...(item.relates ? { relates: item.relates } : {}),
        };
    }

    /**
     * Your issues that went to done, remembered for good: each is a decoration around the square. Done issues
     * count, not merged pull requests, so research without a pull request earns one too.
     */
    private decorations(items: WorkItem[], myAccountId: string, site: string): Decoration[] {
        const done = items.flatMap(item =>
            item.stage === 'done' && item.assignee?.accountId === myAccountId
                ? [
                      {
                          key: item.key,
                          title: item.title,
                          url: `${site}/browse/${item.key}`,
                          doneAt: new Date(item.categoryChangedAt ?? item.updatedAt).toISOString(),
                      },
                  ]
                : [],
        );
        return this.sources.decorations ? this.sources.decorations.remember(done) : done.sort((a, b) => a.doneAt.localeCompare(b.doneAt));
    }

    /** The acc island: a booth for each of your issues with an environment on acceptance. */

    private island(acc: AccResult, mine: WorkItem[], vpn: VpnState | null): AccIsland {
        if (!acc.ok) {
            return { ok: false, error: acc.error, booths: [], storm: false, consumers: null, redis: null, lastDeployAt: null, vpn };
        }
        const { deploys, weather } = acc.snapshot;
        const keys = new Set(mine.map(item => item.key));
        const urls = deploys.flatMap(deploy => (keys.has(deploy.key) && deploy.url ? [deploy.url] : []));
        const checks = this.sources.environments?.latest(urls) ?? {};
        const booths = mine.flatMap(item => {
            const apps = deploys
                .filter(deploy => deploy.key === item.key)
                .map(deploy => {
                    const check = deploy.url ? checks[deploy.url] : undefined;
                    return {
                        app: deploy.app,
                        url: deploy.url,
                        deployedAt: deploy.deployedAt,
                        health: check?.health ?? 'unknown',
                        status: check?.status ?? null,
                    };
                });
            return apps.length ? [{ key: item.key, title: item.title, stage: item.stage, apps }] : [];
        });
        const last = Math.max(0, ...booths.flatMap(booth => booth.apps.map(app => app.deployedAt)));
        return {
            ok: true,
            error: null,
            booths: booths.sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true })),
            storm: isStormy(weather),
            consumers: weather.consumers,
            redis: weather.redis,
            lastDeployAt: last || null,
            vpn,
        };
    }

    /** A private project as a building in your private village. Its folder stays on the server. */
    private building(project: Project, sites: Record<string, SiteCheck>, servers: Record<string, ServerCheck>): ProjectView {
        const check = project.site ? sites[project.site.url] : undefined;
        const server = project.site?.server
            ? serverOf(this.sources.servers ? (servers[project.site.server] ?? UNCHECKED_SERVER) : null)
            : null;
        return {
            id: project.id,
            name: project.name,
            building: project.building,
            repo: project.repo,
            with: project.with,
            live: project.site
                ? {
                      url: project.site.url,
                      ip: project.site.ip,
                      certWarnDays: CERT_WARN_DAYS,
                      ...liveOf(check ?? UNCHECKED),
                      server,
                  }
                : null,
        };
    }

    /** A pull request as an animal of the kind its repository was given; in a private project's repository, it lives there. */
    private animal(pr: PullRequest, projects: Project[], now: number, sprintStart: number | null): PullRequestView | null {
        const place = placeOf(pr, sprintStart, now);
        if (!place) return null;
        // One you reviewed without approving waits for its author: it talks, not hungry for you. One you
        // approved leaves with a heart.
        const mood: Mood = pr.relation === 'reviewedByMe' ? (pr.myReview?.state === 'approved' ? 'asleep' : 'chatty') : MOOD[pr.health];
        const repo = this.settings.repos.find(r => r.repo === pr.repo);
        const project = projects.find(p => p.repo?.toLowerCase() === pr.repo.toLowerCase()) ?? null;
        return {
            repo: pr.repo,
            short: pr.repo.split('/')[1] ?? pr.repo,
            pet: project?.pet ?? repo?.pet ?? 'dog',
            farm: repo?.farm ?? 'sheep',
            num: pr.number,
            title: pr.title,
            url: pr.url,
            key: pr.issueKey,
            draft: pr.draft,
            idleDays: pr.updatedAt ? Math.floor((now - Date.parse(pr.updatedAt)) / DAY) : 0,
            ...(pr.author ? { author: `gh:${pr.author.login}`, authorName: pr.author.name } : { author: 'me' }),
            place,
            mood,
            ...(mood === 'hungry' && !pr.draft ? { hunger: hungerOf(pr.updatedAt, new Date(now)) } : {}),
            mergedAt: pr.mergedAt,
            openedAt: pr.createdAt,
            ...(pr.requestedAt ? { askedAt: pr.requestedAt } : {}),
            myReview: pr.myReview,
            project: project?.id ?? null,
            reviewers: pr.reviewers,
        };
    }
}

/** What the village watches of a project's site. */
function siteTarget(project: Project, site: ProjectSite): SiteTarget {
    return { url: site.url, ip: site.ip, repo: project.repo, workflow: site.deployWorkflow };
}

/** A server as the page sees it; without a cloud set up (null), it says what to fill in. */
function serverOf(check: ServerCheck | null): ProjectServer {
    const base = { limit: IDLE_LIMIT, days: IDLE_DAYS };
    if (!check)
        return {
            ...base,
            name: null,
            state: null,
            shape: null,
            cpuP95: null,
            memoryP95: null,
            memoryCounts: false,
            idle: 'unknown',
            error: 'Oracle Cloud is not set up: fill in OCI_* in .env.',
            checkedAt: 0,
        };
    return {
        ...base,
        name: check.info?.name ?? null,
        state: check.info?.state ?? null,
        shape: check.info?.shape ?? null,
        cpuP95: check.cpuP95,
        memoryP95: check.memoryP95,
        memoryCounts: check.info ? memoryCounts(check.info.shape) : false,
        idle: check.idle,
        error: check.error,
        checkedAt: check.at,
    };
}

function liveOf(check: SiteCheck): Omit<ProjectLive, 'url' | 'ip' | 'certWarnDays' | 'server'> {
    return {
        health: check.health,
        status: check.status,
        ms: check.ms,
        certDays: check.certDays,
        certError: check.certError,
        dns: check.dns,
        addresses: check.addresses,
        deploy: check.deploy,
        deployError: check.deployError,
        checkedAt: check.at,
    };
}

/** How long ago, for a person: "just now", "1 minute ago", "12 minutes ago", "2 hours ago". */
export function minutesAgo(ms: number): string {
    const minutes = Math.floor(ms / 60_000);
    if (minutes < 1) return 'just now';
    if (minutes < 120) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
    return `${Math.floor(minutes / 60)} hours ago`;
}
