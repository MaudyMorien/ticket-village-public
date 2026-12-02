import type { IssueKey } from '../../shared-kernel/issue-key.js';

/** A feature environment on acceptance: one app deployed for one issue. */
export interface Deploy {
    /** The app as you named it in ACC_APPS, such as CAT. */
    app: string;
    key: IssueKey;
    /** When it was last deployed, in ms. */
    deployedAt: number;
    /** Where the environment answers, from ACC_APPS; null when unknown. */
    url: string | null;
}

/**
 * How an environment answered: `broken` on a server error (5xx), `slow` when it did not answer in
 * time (a cold start after a deploy often takes a while), `up` on anything else, such as a redirect
 * to the login page. `unknown` until it was checked.
 */
export type EnvHealth = 'up' | 'broken' | 'slow' | 'unknown';

/** The health for an HTTP status, or for no answer at all (null). */
export const healthOf = (status: number | null): EnvHealth => (status === null ? 'slow' : status >= 500 ? 'broken' : 'up');

/** How acceptance itself is doing. Null when it could not be read. */
export interface AccWeather {
    /** Message consumers running. Plain information: they are off by default and most issues do not need them. */
    consumers: number | null;
    redis: { used: number; max: number } | null;
}

export interface AccSnapshot {
    deploys: Deploy[];
    weather: AccWeather;
}

const STORM_AT = 0.9;

/** Storm: Redis is (nearly) full; with `noeviction` every write then fails. */
export const isStormy = (weather: AccWeather): boolean =>
    !!weather.redis && weather.redis.max > 0 && weather.redis.used / weather.redis.max >= STORM_AT;
