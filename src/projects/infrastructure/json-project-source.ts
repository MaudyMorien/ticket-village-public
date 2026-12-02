import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { projectIdFrom, parseProjectId } from '../../shared-kernel/project-id.js';
import type { ProjectSource } from '../application/list-projects.js';
import { type Building, BUILDINGS, type Project, PROJECT_PETS, type ProjectPet, type ProjectSite } from '../domain/project.js';

interface ProjectEntry {
    id?: unknown;
    name?: unknown;
    path?: unknown;
    repo?: unknown;
    building?: unknown;
    pet?: unknown;
    with?: unknown;
    site?: unknown;
    ip?: unknown;
    deploy?: unknown;
    server?: unknown;
}

const REPO = /^[\w.-]+\/[\w.-]+$/;
const IPV4 = /^(\d{1,3}\.){3}\d{1,3}$/;
const WORKFLOW = /^[\w.-]+\.ya?ml$/;
const INSTANCE = /^ocid1\.instance\.[\w.-]+$/;

/** The live site of an entry: an http(s) address, with an optional server address and deploy workflow. */
function siteOf(entry: ProjectEntry): ProjectSite | null {
    if (typeof entry.site !== 'string') return null;
    let url: URL;
    try {
        url = new URL(entry.site.trim());
    } catch {
        return null;
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return {
        url: url.href,
        ip: typeof entry.ip === 'string' && IPV4.test(entry.ip.trim()) ? entry.ip.trim() : null,
        deployWorkflow: typeof entry.deploy === 'string' && WORKFLOW.test(entry.deploy.trim()) ? entry.deploy.trim() : null,
        server: typeof entry.server === 'string' && INSTANCE.test(entry.server.trim()) ? entry.server.trim() : null,
    };
}

/**
 * Your private projects from projects.json (git-ignored; projects.example.json shows the format).
 * A missing file means no private village; an entry without a name or folder is left out.
 */
export class JsonProjectSource implements ProjectSource {
    private readonly file: string;
    private readonly home: string;

    constructor(file: string, home: string) {
        this.file = file;
        this.home = home;
    }

    list(): Project[] {
        let entries: unknown;
        try {
            entries = (JSON.parse(readFileSync(this.file, 'utf8')) as { projects?: unknown }).projects;
        } catch {
            return [];
        }
        if (!Array.isArray(entries)) return [];
        const seen = new Set<string>();
        return entries.flatMap((entry: ProjectEntry, index): Project[] => {
            const name = typeof entry.name === 'string' ? entry.name.trim() : '';
            const path = typeof entry.path === 'string' ? this.expand(entry.path.trim()) : '';
            const id = typeof entry.id === 'string' ? parseProjectId(entry.id) : projectIdFrom(name);
            if (!name || !path || !id || seen.has(id)) return [];
            seen.add(id);
            return [
                {
                    id,
                    name,
                    path,
                    repo: typeof entry.repo === 'string' && REPO.test(entry.repo) ? entry.repo : null,
                    building: BUILDINGS.includes(entry.building as Building)
                        ? (entry.building as Building)
                        : // The lighthouse became the VPN watchtower; its projects move into the Victorian house.
                          entry.building === 'lighthouse'
                          ? 'victorian'
                          : (BUILDINGS[index % BUILDINGS.length] ?? 'windmill'),
                    pet: PROJECT_PETS.includes(entry.pet as ProjectPet) ? (entry.pet as ProjectPet) : 'dog',
                    with: Array.isArray(entry.with) ? entry.with.filter((n): n is string => typeof n === 'string') : [],
                    site: siteOf(entry),
                },
            ];
        });
    }

    private expand(path: string): string {
        return path.startsWith('~/') ? resolve(this.home, path.slice(2)) : resolve(path);
    }
}
