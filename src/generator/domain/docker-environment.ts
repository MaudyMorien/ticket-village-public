// The generator: the local docker environments of your work projects, and whether they run.

/** A docker compose environment: a folder with a compose file, named after the folder. */
export interface DockerEnvironment {
    name: string;
    path: string;
}

/** A container as docker lists it, with the compose labels that tie it to a folder. */
export interface Container {
    name: string;
    /** `com.docker.compose.project`. */
    project: string;
    /** `com.docker.compose.project.working_dir`. */
    workingDir: string;
    running: boolean;
}

/** What the generator is doing for an environment right now. */
export type Chore = 'waiting' | 'restarting';

export type EnvironmentState = 'up' | 'partly' | 'down' | Chore | 'failed';

export interface EnvironmentStatus {
    name: string;
    running: number;
    total: number;
    state: EnvironmentState;
    /** Why the last restart failed, for `failed`. */
    error: string | null;
}

const trimSlash = (path: string): string => path.replace(/\/+$/, '');

/** The containers of an environment: by the folder compose ran in, or else by the compose project name. */
export const containersOf = (env: DockerEnvironment, containers: Container[]): Container[] =>
    containers.filter(c =>
        c.workingDir ? trimSlash(c.workingDir) === trimSlash(env.path) : c.project.toLowerCase() === env.name.toLowerCase(),
    );

/**
 * How an environment is doing: a chore going on wins, then a failed restart; otherwise up when every
 * container runs, partly when some do, down when none do or there are none.
 */
export function statusOf(
    env: DockerEnvironment,
    containers: Container[],
    chore: Chore | null = null,
    error: string | null = null,
): EnvironmentStatus {
    const own = containersOf(env, containers);
    const running = own.filter(c => c.running).length;
    const total = own.length;
    const settled: EnvironmentState = total > 0 && running === total ? 'up' : running > 0 ? 'partly' : 'down';
    return { name: env.name, running, total, state: chore ?? (error ? 'failed' : settled), error: chore ? null : error };
}
