import type { Clock } from '../../shared-kernel/clock.js';
import type { PullRequest } from '../domain/pull-request.js';
import type { PullRequestSource } from './pull-request-source.js';

export interface ListPullRequestsSettings {
    repos: string[];
    /** How far back merged pull requests stay in the yard. */
    mergedDays: number;
    /** Logins whose pull requests are left out, such as dependabot; `app/` and `[bot]` may be left off. */
    ignoreAuthors?: string[];
}

/** A login as people write it: `app/dependabot` and `dependabot[bot]` are both `dependabot`. */
const bareLogin = (login: string): string =>
    login
        .trim()
        .toLowerCase()
        .replace(/^app\//, '')
        .replace(/\[bot\]$/, '');

export interface PullRequestsResult {
    /** False when any repository could not be read; the others still come back. */
    ok: boolean;
    error: string | null;
    /** False when no repositories are set up. */
    configured: boolean;
    pullRequests: PullRequest[];
}

const DAY = 24 * 3600 * 1000;
/** How long the village leaves GitHub alone after no repository could be read (ADR 0063). */
export const GITHUB_REST = 5 * 60 * 1000;

/** Pull requests across the configured repositories. Never throws. */
export class ListPullRequests {
    private readonly source: PullRequestSource;
    private readonly settings: ListPullRequestsSettings;
    private readonly clock: Clock;
    /** What GitHub said last time it answered; shown while it rests. */
    private lastRead: PullRequest[] = [];
    private resting: { until: number; error: string } | null = null;

    constructor(source: PullRequestSource, settings: ListPullRequestsSettings, clock: Clock) {
        this.source = source;
        this.settings = settings;
        this.clock = clock;
    }

    async execute(): Promise<PullRequestsResult> {
        const { repos, mergedDays } = this.settings;
        if (!repos.length) {
            return { ok: false, error: 'No repositories configured. Fill in GITHUB_REPOS in .env.', configured: false, pullRequests: [] };
        }
        const now = this.clock.now();
        if (this.resting && now < this.resting.until) {
            return { ok: false, error: this.resting.error, configured: true, pullRequests: this.lastRead };
        }
        this.resting = null;
        const since = new Date(now - mergedDays * DAY);
        const errors: string[] = [];
        const pullRequests: PullRequest[] = [];
        let together: PullRequest[] | null = null;
        if (this.source.listForRepos) together = await this.source.listForRepos(repos, since).catch(() => null);
        if (together) pullRequests.push(...together);
        else {
            // One by one, so a repository that cannot be read does not take the others with it.
            const results = await Promise.allSettled(repos.map(repo => this.source.listForRepo(repo, since)));
            results.forEach((result, i) => {
                if (result.status === 'fulfilled') {
                    pullRequests.push(...result.value);
                } else {
                    const reason: unknown = result.reason;
                    errors.push(`${repos[i]}: ${reason instanceof Error ? reason.message : String(reason)}`);
                }
            });
        }
        if (errors.length === repos.length) {
            // Nothing could be read: GitHub is down or you are signed out. Rest, and keep showing what was there.
            const error = `GitHub could not be read, trying again in ${GITHUB_REST / 60_000} minutes. ${errors.join(' · ')}`;
            this.resting = { until: now + GITHUB_REST, error };
            return { ok: false, error, configured: true, pullRequests: this.lastRead };
        }
        // Asked to review again: it waits for you, whatever you said before.
        const asked = new Set(pullRequests.filter(pr => pr.relation === 'reviewRequested').map(pr => `${pr.repo}#${pr.number}`));
        const ignored = new Set((this.settings.ignoreAuthors ?? []).map(bareLogin));
        const unique = pullRequests.filter(
            pr =>
                (pr.relation !== 'reviewedByMe' || !asked.has(`${pr.repo}#${pr.number}`)) &&
                !(pr.author && ignored.has(bareLogin(pr.author.login))),
        );
        this.lastRead = unique;
        return { ok: errors.length === 0, error: errors.join(' · ') || null, configured: true, pullRequests: unique };
    }
}
