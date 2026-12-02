/** How a live site answers: up, slow (answers, but late), broken (a server error or a bad certificate), down (no answer). */
export type SiteHealth = 'up' | 'slow' | 'broken' | 'down' | 'unknown';

/** Slower than this, a site counts as slow. */
export const SLOW_AFTER = 5000;
/** Fewer days than this left on the certificate, and the village warns. */
export const CERT_WARN_DAYS = 14;

const DAY = 24 * 3600 * 1000;

/** What a site said when it was asked for its front page. */
export interface SiteAnswer {
    /** The HTTP status, or null when it did not answer. */
    status: number | null;
    /** How long the answer took, in ms; null without an answer. */
    ms: number | null;
    /** When the certificate runs out (ISO), or null for plain HTTP or no answer. */
    certValidTo: string | null;
    /** Why a browser would not trust the certificate, or null when it would. */
    certError: string | null;
}

export function siteHealthOf(answer: SiteAnswer): SiteHealth {
    if (answer.status === null) return 'down';
    if (answer.status >= 500 || answer.certError) return 'broken';
    if (answer.ms !== null && answer.ms > SLOW_AFTER) return 'slow';
    return 'up';
}

/** Whole days left on the certificate; negative when it ran out; null when there is none. */
export function certDaysLeft(validTo: string | null, now: number): number | null {
    const end = validTo ? Date.parse(validTo) : NaN;
    return Number.isNaN(end) ? null : Math.floor((end - now) / DAY);
}

/**
 * Whether the site's name points at the server: `ok`, `elsewhere` (another address than the one you gave),
 * `missing` (the name does not resolve) or `unknown` (the lookup failed, or there is nothing to compare).
 */
export type DnsVerdict = 'ok' | 'elsewhere' | 'missing' | 'unknown';

export function dnsVerdictOf(addresses: string[] | null, expected: string | null): DnsVerdict {
    if (addresses === null) return 'unknown';
    if (!addresses.length) return 'missing';
    if (expected && !addresses.includes(expected)) return 'elsewhere';
    return 'ok';
}

/** A run of the deploy workflow. */
export interface DeployRun {
    state: 'success' | 'failure' | 'running' | 'cancelled';
    sha: string;
    branch: string;
    /** When it started (ISO). */
    at: string;
    url: string;
}

/** Where deploying stands: the latest run (maybe running or failed), and the one that put the live version there. */
export interface DeployStatus {
    latest: DeployRun | null;
    live: DeployRun | null;
    /** Commits on the branch since the live version; null when unknown. */
    behind: number | null;
}

/** The latest run, and the latest successful run: the version that is live. Runs come newest first. */
export function deployStatusOf(runs: DeployRun[], behind: number | null): DeployStatus {
    return { latest: runs[0] ?? null, live: runs.find(run => run.state === 'success') ?? null, behind };
}
