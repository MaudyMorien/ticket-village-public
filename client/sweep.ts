// What the sweeper on the square offers, as rows to tick (ADR 0060, 0061): kept apart from the page so it can be tested.
import type { SweepRequest, SweeperStatus } from '../contract/index.js';

export type SweepGroup = 'worktrees' | 'containers' | 'images' | 'cache';

/** One thing the sweeper can take away. `key` is unique over all groups: `w:`, `c:` or `i:` and its folder or id. */
export interface SweepRow {
    key: string;
    group: SweepGroup;
    title: string;
    detail: string;
    /** Null until measured. */
    bytes: number | null;
}

const WHY: Record<SweeperStatus['worktrees'][number]['reason'], string> = {
    merged: 'in the main branch',
    'pr-merged': 'pull request merged',
    'pr-closed': 'pull request closed',
};

/** Every row, worktrees first, then stopped containers, unused images and the build cache. */
export function sweepRows(status: SweeperStatus): SweepRow[] {
    const rows: SweepRow[] = status.worktrees.map(w => ({
        key: `w:${w.path}`,
        group: 'worktrees',
        title: `${w.repo} · ${w.path.split('/').pop() ?? w.path}`,
        detail: `${w.branch ?? 'no branch'}, ${WHY[w.reason]}${w.pr ? ` (#${w.pr})` : ''}`,
        bytes: w.bytes,
    }));
    const docker = status.docker;
    if (!docker) return rows;
    for (const c of docker.containers)
        rows.push({
            key: `c:${c.id}`,
            group: 'containers',
            title: c.name,
            detail: `${c.image}, ${c.status.toLowerCase()}`,
            bytes: c.bytes,
        });
    for (const i of docker.images)
        rows.push({ key: `i:${i.id}`, group: 'images', title: i.name, detail: `made ${i.created}`, bytes: i.bytes });
    if (docker.buildCache > 0)
        rows.push({
            key: 'b:cache',
            group: 'cache',
            title: 'Build cache',
            detail: 'everything docker kept from builds',
            bytes: docker.buildCache,
        });
    return rows;
}

/** How much the sweeper could take away, in bytes. */
export const sweepBytes = (rows: readonly SweepRow[]): number => rows.reduce((sum, row) => sum + (row.bytes ?? 0), 0);

/** The request for the ticked rows. */
export function sweepOrder(ticked: Iterable<string>): SweepRequest {
    const keys = [...ticked];
    const of = (prefix: string): string[] => keys.filter(k => k.startsWith(prefix)).map(k => k.slice(prefix.length));
    return { paths: of('w:'), containers: of('c:'), images: of('i:'), buildCache: keys.includes('b:cache') };
}
