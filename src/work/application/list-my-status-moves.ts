import type { StatusMove } from '../domain/status-move.js';
import type { WorkItemSource } from './work-item-source.js';

export type MovesResult = { ok: true; moves: StatusMove[] } | { ok: false; error: string };

/** What moved on the board since a moment, for the stand-up. Never throws. */
export class ListMyStatusMoves {
    private readonly source: WorkItemSource;

    constructor(source: WorkItemSource) {
        this.source = source;
    }

    async execute(since: Date): Promise<MovesResult> {
        try {
            return { ok: true, moves: await this.source.readMovesSince(since) };
        } catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : String(err) };
        }
    }
}
