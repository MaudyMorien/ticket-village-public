import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { Stage } from './stage-policy.js';

export type WorkItemType = 'story' | 'bug' | 'spike';

export interface Person {
    accountId: string;
    name: string;
}

export interface Epic {
    key: IssueKey;
    name: string;
}

/** A comment on a work item, as plain text. */
export interface Comment {
    id: string;
    author: Person | null;
    /** ISO date. */
    createdAt: string;
    text: string;
    /** The account ids of the people it mentions. */
    mentions: string[];
}

/** A Jira issue in the sprint. Drawn as a house. */
export interface WorkItem {
    key: IssueKey;
    title: string;
    type: WorkItemType;
    stage: Stage;
    /** The status as Jira calls it, for the label on the house. */
    statusName: string;
    /** The resident: who the work item is assigned to. */
    assignee: Person | null;
    epic: Epic | null;
    updatedAt: string;
    /** When its status last moved to another category (to do, in progress, done), when Jira says. */
    categoryChangedAt?: string;
    /** Oldest first. */
    comments: Comment[];
}

/** Bugs and spikes get their own kind of house; everything else is a story. */
export function workItemType(issueTypeName = ''): WorkItemType {
    const name = issueTypeName.toLowerCase();
    if (name.includes('bug')) {
        return 'bug';
    }
    if (name.includes('spike') || name.includes('research') || name.includes('onderzoek')) {
        return 'spike';
    }
    return 'story';
}
