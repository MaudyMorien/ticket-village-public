// The sweeper's docker part: stopped containers, images no container uses, and the build cache (ADR 0061).

/** A container that does not run. */
export interface StoppedContainer {
    id: string;
    name: string;
    image: string;
    /** As docker says it, such as `Exited (0) 3 months ago`. */
    status: string;
    /** `com.docker.compose.project.working_dir`, empty when it was not started by compose. */
    workingDir: string;
    /** Its own layer, what removing it frees. */
    bytes: number;
}

/** An image no container uses, running or not. */
export interface UnusedImage {
    /** The short id, as `docker image ls` gives it. */
    id: string;
    /** `repository:tag`, or `untagged` for a dangling image. */
    name: string;
    /** As docker says it, such as `2 weeks ago`. */
    created: string;
    /** Its size, shared layers included: removing it frees at most this. */
    bytes: number;
}

const UNITS: Record<string, number> = { B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12 };

/** A size as docker writes it, such as `1.2GB`, `227kB` or `227kB (virtual 33MB)`: in bytes, 0 when unreadable. */
export function dockerBytes(text: string): number {
    const match = /^\s*([\d.]+)\s*([kKMGT]?B)/.exec(text);
    if (!match) return 0;
    return Math.round(Number(match[1]) * (UNITS[match[2]!.toUpperCase()] ?? 0));
}

/** The lines of `docker ps -a` in the format of the adapter: id, name, image, status, working dir, size, tab-separated. */
export function parseStopped(lines: string): StoppedContainer[] {
    return lines
        .split('\n')
        .filter(Boolean)
        .flatMap(line => {
            const [id = '', name = '', image = '', status = '', workingDir = '', size = ''] = line.split('\t');
            return id ? [{ id, name, image, status, workingDir, bytes: dockerBytes(size) }] : [];
        });
}

/**
 * The images no container uses, from the lines of `docker image ls` (id, repository, tag, created, size) and
 * the full image ids of every container. An image with several tags shows once.
 */
export function unusedImages(lines: string, used: readonly string[]): UnusedImage[] {
    const inUse = (id: string): boolean => used.some(full => full.replace(/^sha256:/, '').startsWith(id));
    const seen = new Set<string>();
    return lines
        .split('\n')
        .filter(Boolean)
        .flatMap(line => {
            const [id = '', repository = '', tag = '', created = '', size = ''] = line.split('\t');
            if (!id || seen.has(id) || inUse(id)) return [];
            seen.add(id);
            const name = repository === '<none>' ? 'untagged' : `${repository}${tag && tag !== '<none>' ? `:${tag}` : ''}`;
            return [{ id, name, created, bytes: dockerBytes(size) }];
        });
}

/** The build cache's size, from the lines of `docker system df --format '{{json .}}'`; 0 when it is not there. */
export function buildCacheBytes(lines: string): number {
    for (const line of lines.split('\n').filter(Boolean)) {
        try {
            const row = JSON.parse(line) as { Type?: string; Size?: string };
            if (row.Type === 'Build Cache') return dockerBytes(row.Size ?? '');
        } catch {
            // Not a row: skip it.
        }
    }
    return 0;
}

/** True when the container belongs to one of the docker environments the generator restarts: those stay. */
export const ofEnvironment = (container: Pick<StoppedContainer, 'workingDir'>, environments: readonly string[]): boolean => {
    const dir = container.workingDir.replace(/\/+$/, '');
    return !!dir && environments.some(env => env.replace(/\/+$/, '') === dir);
};
