import type { IssueKey } from '../../shared-kernel/issue-key.js';

/** Port: where the description of a work item is read, as plain text. Throws with what went wrong. */
export interface WorkItemDescriber {
    /** Empty when the work item has no description. */
    describe(key: IssueKey): Promise<string>;
}

export const DESCRIPTION_MAX = 20_000;

/** Reads what a work item is about when you open its house, so you can see whether to pick it up (ADR 0069). */
export class DescribeWorkItem {
    private readonly describer: WorkItemDescriber;

    constructor(describer: WorkItemDescriber) {
        this.describer = describer;
    }

    /** A very long description is cut, with a mark that it was. */
    async execute(key: IssueKey): Promise<string> {
        const text = (await this.describer.describe(key)).trim();
        return text.length > DESCRIPTION_MAX ? `${text.slice(0, DESCRIPTION_MAX).trimEnd()}\n\n(cut, read the rest in Jira)` : text;
    }
}
