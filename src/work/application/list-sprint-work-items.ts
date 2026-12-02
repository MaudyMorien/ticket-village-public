import type { Sprint, WorkItemSource } from './work-item-source.js';

export type SprintResult = { ok: true; sprint: Sprint } | { ok: false; error: string; site: string | null };

/** The work items of the open sprint. Never throws: a source that fails comes back as `ok: false`. */
export class ListSprintWorkItems {
    private readonly source: WorkItemSource;

    constructor(source: WorkItemSource) {
        this.source = source;
    }

    async execute(): Promise<SprintResult> {
        try {
            return { ok: true, sprint: await this.source.readSprint() };
        } catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : String(err), site: this.source.site };
        }
    }
}
