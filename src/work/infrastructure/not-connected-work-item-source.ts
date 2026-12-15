import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { WorkItemCommenter } from '../application/comment-on-work-item.js';
import type { WorkItemDescriber } from '../application/describe-work-item.js';
import type { WorkItemCreator } from '../application/create-work-item.js';
import type { WorkItemMover } from '../application/move-work-item.js';
import type { Sprint, WorkItemSource } from '../application/work-item-source.js';
import type { StatusMove } from '../domain/status-move.js';

const NOT_CONNECTED = 'Jira is not connected yet. Fill in JIRA_SITE, JIRA_EMAIL and JIRA_TOKEN in .env and restart.';

/** Stands in for Jira until its settings are filled in, so the page can say what is missing. */
export class NotConnectedWorkItemSource implements WorkItemSource, WorkItemCreator, WorkItemMover, WorkItemCommenter, WorkItemDescriber {
    readonly site = null;

    async readSprint(): Promise<Sprint> {
        throw new Error(NOT_CONNECTED);
    }

    async readMovesSince(): Promise<StatusMove[]> {
        throw new Error(NOT_CONNECTED);
    }

    async create(): Promise<IssueKey> {
        throw new Error(NOT_CONNECTED);
    }

    async moveTo(): Promise<void> {
        throw new Error(NOT_CONNECTED);
    }

    async comment(): Promise<string> {
        throw new Error(NOT_CONNECTED);
    }

    async editComment(): Promise<void> {
        throw new Error(NOT_CONNECTED);
    }

    async describe(): Promise<string> {
        throw new Error(NOT_CONNECTED);
    }
}
