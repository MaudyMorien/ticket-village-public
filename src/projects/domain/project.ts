import type { ProjectId } from '../../shared-kernel/project-id.js';

/** How a private project is drawn in the private village. */
export type Building = 'windmill' | 'workshop' | 'treehouse' | 'victorian' | 'chapel';
export const BUILDINGS: readonly Building[] = ['windmill', 'workshop', 'treehouse', 'victorian', 'chapel'];
/** The animal its own pull requests are drawn as. */
export type ProjectPet = 'dog' | 'cat' | 'rabbit' | 'chicken' | 'parrot' | 'turtle' | 'guineaPig';
export const PROJECT_PETS: readonly ProjectPet[] = ['dog', 'cat', 'rabbit', 'chicken', 'parrot', 'turtle', 'guineaPig'];

/** Something you work on outside the sprint, without issues: a folder, and maybe a repository. */
export interface Project {
    id: ProjectId;
    name: string;
    /** The folder helpers work in; a helper running anywhere inside it belongs to the project. */
    path: string;
    /** `owner/repo` on GitHub, for its pull requests. */
    repo: string | null;
    building: Building;
    pet: ProjectPet;
    /** The people you share it with, by name. */
    with: string[];
    /** Where it runs for real, when it does; the village watches it (ADR 0025). */
    site: ProjectSite | null;
}

/** A project's live site. */
export interface ProjectSite {
    /** Its address, http or https. */
    url: string;
    /** The server's IPv4 address, to see that the name still points there; null to only check that it resolves. */
    ip: string | null;
    /** The file name of the GitHub workflow that deploys it, such as `deploy.yml`; needs the project's repo. */
    deployWorkflow: string | null;
    /** The server it runs on in Oracle Cloud: the instance's OCID (ADR 0026). */
    server: string | null;
}

const withoutSlash = (path: string): string => path.replace(/\/+$/, '');

/** True when a folder is the project's folder or inside it, such as a worktree of the project. */
export function contains(project: Pick<Project, 'path'>, folder: string): boolean {
    const root = withoutSlash(project.path);
    const dir = withoutSlash(folder);
    return !!root && (dir === root || dir.startsWith(`${root}/`));
}

/** The project a folder belongs to: the one with the deepest folder, so nested projects work too. */
export function projectAt<P extends Pick<Project, 'path'>>(projects: readonly P[], folder: string): P | null {
    return (
        projects
            .filter(project => contains(project, folder))
            .sort((a, b) => withoutSlash(b.path).length - withoutSlash(a.path).length)[0] ?? null
    );
}
