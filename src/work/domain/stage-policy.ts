/** A lane on the sprint board. `acc` is the Testing lane. Drawn as the build stage of the house. */
export type Stage = 'todo' | 'progress' | 'review' | 'acc' | 'staging' | 'done';

/** A status on the board: its name and the category Jira puts it in. */
export interface BoardStatus {
    name: string;
    category: 'new' | 'indeterminate' | 'done' | null;
}

/** Words that, found in a status name, put a work item in that lane. Lower case. */
export interface StageWords {
    review: string[];
    acc: string[];
    staging: string[];
    done: string[];
}

/**
 * Decides the lane of a work item from its status. Jira's category settles To do and Done; for the
 * statuses in between the names decide, because every board names its lanes differently.
 */
export class StagePolicy {
    private readonly words: StageWords;

    constructor(words: StageWords) {
        this.words = words;
    }

    stageOf(status: BoardStatus): Stage {
        if (status.category === 'new') {
            return 'todo';
        }
        if (status.category === 'done') {
            return 'done';
        }
        const name = status.name.toLowerCase();
        const matches = (words: string[]): boolean => words.some(word => name.includes(word));
        if (matches(this.words.done)) {
            return 'done';
        }
        // Finished work that waits for a release.
        if (matches(this.words.staging)) {
            return 'staging';
        }
        if (matches(this.words.review)) {
            return 'review';
        }
        if (matches(this.words.acc)) {
            return 'acc';
        }
        return 'progress';
    }
}
