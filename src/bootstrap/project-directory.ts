// Hands the Helpers context what it needs to know about the Projects context: which folder is whose.
import type { ProjectDirectory } from '../helpers/application/ports.js';
import type { ListProjects } from '../projects/application/list-projects.js';
import { projectAt } from '../projects/domain/project.js';

export function projectDirectory(projects: Pick<ListProjects, 'execute'>): ProjectDirectory {
    return {
        projectAt: folder => projectAt(projects.execute(), folder)?.id ?? null,
        find: id => projects.execute().find(project => project.id === id) ?? null,
    };
}
