import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { Stage } from '../domain/stage-policy.js';

/**
 * The stages a work item may be moved to by hand (ADR 0046). Review is left out: opening a pull request moves
 * it there. Done is left out: that comes with the release.
 */
export const MOVABLE_STAGES = ['progress', 'acc', 'staging'] as const satisfies readonly Stage[];
export type MovableStage = (typeof MOVABLE_STAGES)[number];

/** Port: moves a work item to another lane of the board. Throws with what went wrong. */
export interface WorkItemMover {
    moveTo(key: IssueKey, stage: MovableStage): Promise<void>;
}

/** You move one of your work items to its next stage. */
export class MoveWorkItem {
    private readonly mover: WorkItemMover;

    constructor(mover: WorkItemMover) {
        this.mover = mover;
    }

    execute(key: IssueKey, stage: MovableStage): Promise<void> {
        return this.mover.moveTo(key, stage);
    }
}
