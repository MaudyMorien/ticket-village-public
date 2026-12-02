import type { Sprint, WorkItemSource } from '../application/work-item-source.js';
import type { StatusMove } from '../domain/status-move.js';

const NOT_CONNECTED = 'Jira is not connected yet. Fill in JIRA_SITE, JIRA_EMAIL and JIRA_TOKEN in .env and restart.';

/** Stands in for Jira until its settings are filled in, so the page can say what is missing. */
export class NotConnectedWorkItemSource implements WorkItemSource {
    readonly site = null;

    async readSprint(): Promise<Sprint> {
        throw new Error(NOT_CONNECTED);
    }

    async readMovesSince(): Promise<StatusMove[]> {
        throw new Error(NOT_CONNECTED);
    }
}
