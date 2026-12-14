// Bundles (ADR 0064): the issues you put together, as a list with where each one stands. A plain module, so it
// can be tested without a page.
import type { Bundle, Issue, Session, Stage } from '../contract/index.js';

export interface BundleRow {
    key: string;
    /** Null when the issue is not in the sprint the village shows. */
    issue: Pick<Issue, 'title' | 'status' | 'statusName' | 'ownerName' | 'blockedBy'> | null;
}

const ORDER: Stage[] = ['todo', 'progress', 'review', 'acc', 'staging', 'done'];

/** The issues of a bundle, furthest along first; the ones outside the sprint last. */
export function bundleRows(bundle: Bundle, issues: Issue[]): BundleRow[] {
    const byKey = new Map(issues.map(issue => [issue.key, issue]));
    const rank = (row: BundleRow): number => (row.issue ? ORDER.length - ORDER.indexOf(row.issue.status) : ORDER.length + 1);
    return bundle.keys
        .map(key => ({ key, issue: byKey.get(key) ?? null }))
        .sort((a, b) => rank(a) - rank(b) || a.key.localeCompare(b.key, undefined, { numeric: true }));
}

/** "2 in Testen, 2 in Staging, 1 not in the sprint": how far the bundle is, by Jira status. */
export function bundleSummary(rows: BundleRow[]): string {
    const counts = new Map<string, number>();
    for (const row of rows) {
        const where = row.issue ? `in ${row.issue.statusName}` : 'not in the sprint';
        counts.set(where, (counts.get(where) ?? 0) + 1);
    }
    return [...counts].map(([where, n]) => `${n} ${where}`).join(', ');
}

/** A bundle's foreman (ADR 0066): the helper at work for it, or else the last one that ended. */
export function bundleForeman(
    name: string,
    running: Pick<Session, 'id' | 'bundle' | 'state' | 'terminalId' | 'updatedAt'>[],
    history: Pick<Session, 'id' | 'bundle'>[],
): { working: (typeof running)[number] | null; last: (typeof history)[number] | null } {
    const his = (s: { bundle?: string | null }): boolean => !!s.bundle && s.bundle.toLowerCase() === name.toLowerCase();
    const working = running.filter(his).sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null;
    return { working, last: working ? null : (history.find(his) ?? null) };
}
