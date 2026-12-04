import { execFile } from 'node:child_process';
import type { DockerEngine } from '../application/generator.js';
import type { Container } from '../domain/docker-environment.js';

const FORMAT = '{{.Names}}\t{{.Label "com.docker.compose.project"}}\t{{.Label "com.docker.compose.project.working_dir"}}\t{{.State}}';

/** One line of `docker ps` in the format above; null for a line that is not one. */
export function parseContainer(line: string): Container | null {
    const [name, project = '', workingDir = '', state = ''] = line.split('\t');
    return name ? { name, project, workingDir, running: state === 'running' } : null;
}

/**
 * How docker is started where it is not running: the Docker Desktop app on macOS, Docker Desktop's user
 * service on Linux. A plain Docker Engine on Linux runs as root, so that one you start yourself.
 */
export function dockerStart(platform: NodeJS.Platform): [cmd: string | null, args: string[], hint: string] {
    if (platform === 'darwin') return ['open', ['-a', 'Docker'], 'is Docker Desktop installed?'];
    if (platform === 'linux')
        return [
            'systemctl',
            ['--user', 'start', 'docker-desktop'],
            'without Docker Desktop, start docker yourself: sudo systemctl start docker',
        ];
    return [null, [], 'start docker yourself on this system'];
}

function run(cmd: string, args: string[], options: { cwd?: string; timeout: number }): Promise<string> {
    return new Promise((resolve, reject) => {
        execFile(cmd, args, { ...options, maxBuffer: 4 * 1024 * 1024 }, (err, stdout, stderr) => {
            if (!err) resolve(stdout);
            else reject(new Error((stderr || err.message).trim().split('\n').slice(-3).join(' ')));
        });
    });
}

/**
 * Docker through its command line: `docker ps` for the containers, `docker compose stop` and `up -d` in
 * the environment's folder for a restart (it also creates containers that are missing), and Docker Desktop
 * (the app on macOS, its user service on Linux) when docker does not answer.
 */
export class DockerCliEngine implements DockerEngine {
    private readonly bin: string;

    constructor(bin = 'docker') {
        this.bin = bin;
    }

    async available(): Promise<boolean> {
        try {
            await run(this.bin, ['info', '--format', '{{.ServerVersion}}'], { timeout: 5000 });
            return true;
        } catch {
            return false;
        }
    }

    async start(): Promise<void> {
        const [cmd, args, hint] = dockerStart(process.platform);
        if (!cmd) throw new Error(hint);
        try {
            await run(cmd, args, { timeout: 10_000 });
        } catch (err) {
            throw new Error(`${(err as Error).message} (${hint})`, { cause: err });
        }
    }

    async containers(): Promise<Container[]> {
        const out = await run(this.bin, ['ps', '-a', '--format', FORMAT], { timeout: 10_000 });
        return out.split('\n').flatMap(line => parseContainer(line) ?? []);
    }

    async restart(path: string): Promise<void> {
        await run(this.bin, ['compose', 'stop'], { cwd: path, timeout: 3 * 60_000 });
        await run(this.bin, ['compose', 'up', '-d'], { cwd: path, timeout: 5 * 60_000 });
    }
}
