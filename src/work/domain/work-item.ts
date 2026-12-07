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
    /** It has the deploy label: its pull request may be merged (ADR 0033). */
    mayDeploy?: boolean;
    /** Who tests it, from the stakeholder field when one is set (JIRA_STAKEHOLDER_FIELD). */
    stakeholder?: string;
    /** Open issues that block it, from Jira's "blocks" links (ADR 0051). */
    blockedBy?: IssueKey[];
    /** Issues it blocks. */
    blocks?: IssueKey[];
    /** Issues it relates to. */
    relates?: IssueKey[];
}

/** The Jira label that says a work item's pull request may be merged. */
export const DEPLOY_LABEL = 'deploy';

/** Whether the labels say the pull request may be merged: the deploy label, in any case. */
export function mayDeploy(labels: readonly string[] = []): boolean {
    return labels.some(label => label.trim().toLowerCase() === DEPLOY_LABEL);
}

/**
 * The name in a stakeholder field: plain text, a user, an option, or a list of those. Null when it is empty
 * or holds something else.
 */
export function stakeholderName(value: unknown): string | null {
    const one = (v: unknown): string => {
        if (typeof v === 'string') return v.trim();
        if (v && typeof v === 'object') {
            const o = v as { displayName?: unknown; value?: unknown; name?: unknown };
            for (const name of [o.displayName, o.value, o.name]) if (typeof name === 'string' && name.trim()) return name.trim();
        }
        return '';
    };
    const names = (Array.isArray(value) ? value.map(one) : [one(value)]).filter(Boolean);
    return names.length ? names.join(', ') : null;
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
