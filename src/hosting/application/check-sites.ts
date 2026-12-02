import type { Clock } from '../../shared-kernel/clock.js';
import {
    certDaysLeft,
    type DeployRun,
    type DeployStatus,
    deployStatusOf,
    type DnsVerdict,
    dnsVerdictOf,
    type SiteAnswer,
    type SiteHealth,
    siteHealthOf,
} from '../domain/site.js';

/** Port: asks a site for its front page, and looks at its certificate. */
export interface SiteProbe {
    answer(url: string): Promise<SiteAnswer>;
}

/** Port: the addresses a name resolves to; [] when it does not exist, null when the lookup failed. */
export interface NameResolver {
    addresses(host: string): Promise<string[] | null>;
}

/** Port: the runs of a deploy workflow, newest first, and how many commits a branch is ahead of a commit. */
export interface DeployRuns {
    runs(repo: string, workflow: string): Promise<DeployRun[]>;
    behind(repo: string, sha: string, branch: string): Promise<number | null>;
}

/** A live site to watch: its address, and optionally the server's address and the workflow that deploys it. */
export interface SiteTarget {
    url: string;
    /** The address the name should point at. */
    ip: string | null;
    /** `owner/repo`, needed for the deploy workflow. */
    repo: string | null;
    /** The deploy workflow's file name, such as `deploy.yml`. */
    workflow: string | null;
}

export interface SiteCheck {
    health: SiteHealth;
    status: number | null;
    ms: number | null;
    certDays: number | null;
    certError: string | null;
    dns: DnsVerdict;
    addresses: string[];
    /** Null when no deploy workflow is set, or it could not be read. */
    deploy: DeployStatus | null;
    /** Why the deploy workflow could not be read, such as a workflow that is not on the default branch yet. */
    deployError: string | null;
    /** When it was checked, in ms; 0 when it was not checked yet. */
    at: number;
}

const FRESH_FOR = 3 * 60 * 1000;

export const UNCHECKED: SiteCheck = {
    health: 'unknown',
    status: null,
    ms: null,
    certDays: null,
    certError: null,
    dns: 'unknown',
    addresses: [],
    deploy: null,
    deployError: null,
    at: 0,
};

/**
 * Whether your live sites answer, whether their name and certificate are in order, and how their deploys
 * stand. Like the acceptance checks, the village never waits: `latest` gives what is known and checks the
 * stale ones in the background.
 */
export class CheckSites {
    private readonly probe: SiteProbe;
    private readonly names: NameResolver;
    private readonly deploys: DeployRuns;
    private readonly clock: Clock;
    private readonly known = new Map<string, SiteCheck>();
    private readonly checking = new Set<string>();

    constructor(probe: SiteProbe, names: NameResolver, deploys: DeployRuns, clock: Clock) {
        this.probe = probe;
        this.names = names;
        this.deploys = deploys;
        this.clock = clock;
    }

    latest(targets: SiteTarget[]): Record<string, SiteCheck> {
        const stale = targets.filter(target => {
            if (this.checking.has(target.url)) return false;
            const known = this.known.get(target.url);
            return !known || this.clock.now() - known.at > FRESH_FOR;
        });
        if (stale.length) void this.check(stale);
        return Object.fromEntries(targets.map(target => [target.url, this.known.get(target.url) ?? UNCHECKED]));
    }

    /** Checks the targets one after the other. Resolves when all are done; never throws. */
    async check(targets: SiteTarget[]): Promise<void> {
        targets.forEach(target => this.checking.add(target.url));
        for (const target of targets) {
            try {
                this.known.set(target.url, await this.checkOne(target));
            } finally {
                this.checking.delete(target.url);
            }
        }
    }

    private async checkOne(target: SiteTarget): Promise<SiteCheck> {
        const host = hostOf(target.url);
        const [answer, addresses, deploy] = await Promise.all([
            this.probe.answer(target.url).catch((): SiteAnswer => ({ status: null, ms: null, certValidTo: null, certError: null })),
            host ? this.names.addresses(host).catch(() => null) : Promise.resolve(null),
            this.deploy(target).then(
                (status): { status: DeployStatus | null; error: string | null } => ({ status, error: null }),
                (err: unknown) => ({ status: null, error: err instanceof Error ? err.message : String(err) }),
            ),
        ]);
        const now = this.clock.now();
        return {
            health: siteHealthOf(answer),
            status: answer.status,
            ms: answer.ms,
            certDays: certDaysLeft(answer.certValidTo, now),
            certError: answer.certError,
            dns: dnsVerdictOf(addresses, target.ip),
            addresses: addresses ?? [],
            deploy: deploy.status,
            deployError: deploy.error,
            at: now,
        };
    }

    private async deploy(target: SiteTarget): Promise<DeployStatus | null> {
        if (!target.repo || !target.workflow) return null;
        const runs = await this.deploys.runs(target.repo, target.workflow);
        const live = runs.find(run => run.state === 'success');
        const behind = live ? await this.deploys.behind(target.repo, live.sha, live.branch).catch(() => null) : null;
        return deployStatusOf(runs, behind);
    }
}

function hostOf(url: string): string | null {
    try {
        return new URL(url).hostname || null;
    } catch {
        return null;
    }
}
