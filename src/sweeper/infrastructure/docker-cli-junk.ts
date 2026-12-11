import { execFile } from 'node:child_process';
import type { DockerJunk } from '../application/sweeper.js';
import { buildCacheBytes, parseStopped, type StoppedContainer, type UnusedImage, unusedImages } from '../domain/docker.js';

const STOPPED_FORMAT = [
    '{{.ID}}',
    '{{.Names}}',
    '{{.Image}}',
    '{{.Status}}',
    '{{.Label "com.docker.compose.project.working_dir"}}',
    '{{.Size}}',
].join('\t');
const IMAGE_FORMAT = ['{{.ID}}', '{{.Repository}}', '{{.Tag}}', '{{.CreatedSince}}', '{{.Size}}'].join('\t');

function run(args: string[], timeout: number): Promise<string> {
    return new Promise((resolve, reject) => {
        execFile('docker', args, { timeout, maxBuffer: 8 * 1024 * 1024, killSignal: 'SIGKILL' }, (err, stdout, stderr) => {
            if (!err) resolve(stdout);
            else reject(new Error((stderr || err.message).trim().split('\n').slice(-2).join(' ')));
        });
    });
}

/**
 * Docker through its command line. It never starts docker, never forces: `docker rm` refuses a container
 * that runs, `docker rmi` an image a container uses. Volumes are never touched.
 */
export class DockerCliJunk implements DockerJunk {
    async available(): Promise<boolean> {
        try {
            await run(['info', '--format', '{{.ServerVersion}}'], 5000);
            return true;
        } catch {
            return false;
        }
    }

    async containers(): Promise<StoppedContainer[]> {
        return parseStopped(
            await run(
                [
                    'ps',
                    '-a',
                    '--size',
                    '--filter',
                    'status=exited',
                    '--filter',
                    'status=created',
                    '--filter',
                    'status=dead',
                    '--format',
                    STOPPED_FORMAT,
                ],
                60_000,
            ),
        );
    }

    async images(): Promise<UnusedImage[]> {
        const ids = (await run(['ps', '-aq', '--no-trunc'], 10_000)).split('\n').filter(Boolean);
        const used = ids.length ? (await run(['inspect', '--format', '{{.Image}}', ...ids], 30_000)).split('\n').filter(Boolean) : [];
        return unusedImages(await run(['image', 'ls', '--format', IMAGE_FORMAT], 30_000), used);
    }

    async buildCache(): Promise<number> {
        return buildCacheBytes(await run(['system', 'df', '--format', '{{json .}}'], 30_000));
    }

    async removeContainer(id: string): Promise<void> {
        await run(['rm', id], 60_000);
    }

    /** Without force, an image with several tags goes tag by tag; a dangling one by its id. */
    async removeImage(id: string): Promise<void> {
        const tags = (await run(['image', 'inspect', '--format', '{{join .RepoTags "\\n"}}', id], 10_000)).split('\n').filter(Boolean);
        await run(['rmi', ...(tags.length ? tags : [id])], 5 * 60_000);
    }

    async clearBuildCache(): Promise<void> {
        await run(['builder', 'prune', '--all', '--force'], 10 * 60_000);
    }
}
