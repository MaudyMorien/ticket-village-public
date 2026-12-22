import type { Worklog, WorklogTracker } from '../application/timesheet.js';

type Fetch = typeof globalThis.fetch;

export interface TempoSettings {
    /** Your own Tempo API token; empty when Tempo is not set up. */
    token: string;
    jira: { site: string; email: string; token: string };
}

interface TempoWorklog {
    issue: { id: number };
    timeSpentSeconds: number;
    startDate: string;
    description?: string;
}

interface TempoPage {
    results?: TempoWorklog[];
    metadata?: { next?: string };
}

const TEMPO = 'https://api.tempo.io/4';

/**
 * Your worklogs in Tempo (ADR 0076), read and booked with your own token. Tempo knows issues by their id,
 * Jira by their key: Jira translates between the two.
 */
export class TempoTracker implements WorklogTracker {
    private readonly settings: TempoSettings;
    private readonly fetch: Fetch;
    private accountId: string | null = null;

    constructor(settings: TempoSettings, fetchImpl: Fetch = globalThis.fetch) {
        this.settings = settings;
        this.fetch = fetchImpl;
    }

    get configured(): boolean {
        return Boolean(this.settings.token && this.settings.jira.site && this.settings.jira.token);
    }

    async worklogs(from: string, to: string): Promise<Worklog[]> {
        const me = await this.me();
        const found: TempoWorklog[] = [];
        let url: string | undefined = `${TEMPO}/worklogs/user/${encodeURIComponent(me)}?from=${from}&to=${to}&limit=1000`;
        while (url && found.length < 5000) {
            const page: TempoPage = await this.tempo<TempoPage>(url);
            found.push(...(page.results ?? []));
            url = page.metadata?.next;
        }
        const keys = await this.keysOf([...new Set(found.map(w => String(w.issue.id)))]);
        return found.map(w => ({
            date: w.startDate,
            key: keys.get(String(w.issue.id)) ?? `#${w.issue.id}`,
            minutes: Math.round(w.timeSpentSeconds / 60),
            description: w.description ?? '',
        }));
    }

    async existing(keys: string[]): Promise<Set<string>> {
        return new Set((await this.idsOf(keys)).keys());
    }

    async book(date: string, from: string, lines: { key: string; minutes: number; description: string }[]): Promise<void> {
        const me = await this.me();
        const ids = await this.idsOf(lines.map(line => line.key));
        let [h, m] = from.split(':').map(Number) as [number, number];
        for (const line of lines) {
            const issueId = ids.get(line.key);
            if (!issueId) throw new Error(`Jira does not know ${line.key}.`);
            await this.tempo(`${TEMPO}/worklogs`, {
                authorAccountId: me,
                issueId: Number(issueId),
                startDate: date,
                startTime: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`,
                timeSpentSeconds: line.minutes * 60,
                description: line.description || `Working on issue ${line.key}`,
            });
            m += line.minutes;
            h = Math.min(23, h + Math.floor(m / 60));
            m %= 60;
        }
    }

    private async me(): Promise<string> {
        this.accountId ??= (await this.jira<{ accountId: string }>('/rest/api/3/myself')).accountId;
        return this.accountId;
    }

    private async keysOf(ids: string[]): Promise<Map<string, string>> {
        return this.lookup(ids.length ? `id in (${ids.join(',')})` : null, issue => [issue.id, issue.key]);
    }

    /** The ids of the keys that are issues; bulk fetch leaves an unknown key out instead of failing on it. */
    private async idsOf(keys: string[]): Promise<Map<string, string>> {
        const unique = [...new Set(keys)];
        if (!unique.length) return new Map();
        const page = await this.jira<{ issues?: { id: string; key: string }[] }>('/rest/api/3/issue/bulkfetch', {
            issueIdsOrKeys: unique,
            fields: ['summary'],
        });
        return new Map((page.issues ?? []).map(issue => [issue.key, issue.id]));
    }

    private async lookup(jql: string | null, pair: (issue: { id: string; key: string }) => [string, string]): Promise<Map<string, string>> {
        if (!jql) return new Map();
        const page = await this.jira<{ issues?: { id: string; key: string }[] }>('/rest/api/3/search/jql', {
            jql,
            fields: ['summary'],
            maxResults: 500,
        });
        return new Map((page.issues ?? []).map(pair));
    }

    private async tempo<T>(url: string, body?: unknown): Promise<T> {
        const res = await this.fetch(url, {
            method: body ? 'POST' : 'GET',
            headers: { Authorization: `Bearer ${this.settings.token}`, Accept: 'application/json', 'Content-Type': 'application/json' },
            ...(body ? { body: JSON.stringify(body) } : {}),
        });
        if (!res.ok) throw new Error(`Tempo answered ${res.status}: ${(await res.text()).slice(0, 160)}`);
        return (await res.json()) as T;
    }

    private async jira<T>(path: string, body?: unknown): Promise<T> {
        const { site, email, token } = this.settings.jira;
        const base = `https://${site.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
        const res = await this.fetch(base + path, {
            method: body ? 'POST' : 'GET',
            headers: {
                Authorization: `Basic ${Buffer.from(`${email}:${token}`).toString('base64')}`,
                Accept: 'application/json',
                'Content-Type': 'application/json',
            },
            ...(body ? { body: JSON.stringify(body) } : {}),
        });
        if (!res.ok) throw new Error(`Jira answered ${res.status} on ${path}`);
        return (await res.json()) as T;
    }
}
