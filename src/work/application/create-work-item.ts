import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { WorkItemType } from '../domain/work-item.js';

/** A work item to put up for grabs: no assignee, in the open sprint (ADR 0045). */
export interface NewWorkItem {
    type: WorkItemType;
    title: string;
    /** Plain text; blank lines separate paragraphs. May be empty. */
    description: string;
}

/** Port: where new work items are made. Throws with what went wrong. */
export interface WorkItemCreator {
    create(item: NewWorkItem): Promise<IssueKey>;
}

export const TITLE_MAX = 255;
export const DESCRIPTION_MAX = 20_000;

/** The mayor puts a new work item up for grabs. */
export class CreateWorkItem {
    private readonly creator: WorkItemCreator;

    constructor(creator: WorkItemCreator) {
        this.creator = creator;
    }

    /** Trims what was typed and refuses an empty or too long title before Jira sees it. */
    async execute(item: NewWorkItem): Promise<IssueKey> {
        const title = item.title.replace(/\s+/g, ' ').trim();
        const description = item.description.replace(/\r\n/g, '\n').trim();
        if (!title) throw new RangeError('A new issue needs a title.');
        if (title.length > TITLE_MAX) throw new RangeError(`A title has at most ${TITLE_MAX} characters.`);
        if (description.length > DESCRIPTION_MAX) throw new RangeError(`A description has at most ${DESCRIPTION_MAX} characters.`);
        return this.creator.create({ type: item.type, title, description });
    }
}
