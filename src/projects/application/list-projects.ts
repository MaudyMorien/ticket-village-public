import type { Project } from '../domain/project.js';

/** Where your private projects are listed. Read on every use, so a change shows without a restart. */
export interface ProjectSource {
    list(): Project[];
}

export class ListProjects {
    private readonly source: ProjectSource;

    constructor(source: ProjectSource) {
        this.source = source;
    }

    execute(): Project[] {
        return this.source.list();
    }
}
