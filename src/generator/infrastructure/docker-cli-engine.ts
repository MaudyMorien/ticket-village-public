import { execFile } from 'node:child_process';
import type { DockerEngine } from '../application/generator.js';
import type { Container } from '../domain/docker-environment.js';

const FORMAT = '{{.Names}}\t{{.Label "com.docker.compose.project"}}\t{{.Label "com.docker.compose.project.working_dir"}}\t{{.State}}';

/** One line of `docker ps` in the format above; null for a line that is not one. */
export function parseContainer(line: string): Container | null {
    const [name, project = '', workingDir = '', state = ''] = line.split('\t');
    return name ? { name, project, workingDir, running: state === 'running' } : null;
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
 * the environment's folder for a restart (it also creates containers that are missing), and on macOS the
 * Docker Desktop app when docker does not answer.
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
        if (process.platform !== 'darwin') throw new Error('start docker yourself on this system');
        await run('open', ['-a', 'Docker'], { timeout: 10_000 });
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
