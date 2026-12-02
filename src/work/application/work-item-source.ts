import type { StatusMove } from '../domain/status-move.js';
import type { Person, WorkItem } from '../domain/work-item.js';

/** The open sprint as seen by the person the village belongs to. */
export interface Sprint {
    /** Where the work items live, to link to them. */
    site: string;
    me: Person;
    items: WorkItem[];
}

/** Port: where the work items come from. Throws when it cannot read them. */
export interface WorkItemSource {
    /** Known even when reading fails, so the page can still link to the board. */
    readonly site: string | null;
    readSprint(): Promise<Sprint>;
    /** Status changes since a moment on your work items, and on items you moved, oldest first. */
    readMovesSince(since: Date): Promise<StatusMove[]>;
}
