import { execFile } from 'node:child_process';
import { parseIssueKey } from '../../shared-kernel/issue-key.js';
import type { AcceptanceHost } from '../application/read-acceptance.js';
import type { AccSnapshot, Deploy } from '../domain/acceptance.js';

/** Runs a command on the host over ssh and gives back its output. */
export type SshRunner = (target: string, script: string) => Promise<string>;

export interface AccApp {
    /** How the village names it, such as CAT. */
    name: string;
    /** Its folder under the publisher root, such as `shopadm`. */
    folder: string;
    /** The address of an issue's environment, with {key} for the key in lower case. */
    url?: string | null;
}

export interface SshAcceptanceSettings {
    /** `user@host`, with a key that needs no password. */
    target: string;
    /** Where the publisher keeps an app's `features/<name>/current`. */
    root: string;
    apps: AccApp[];
    redisPort: number;
}

const SAFE = /^[\w./-]+$/;
const TARGET = /^[\w.-]+@[\w.-]+$/;

export const runSsh: SshRunner = (target, script) =>
    new Promise((resolve, reject) => {
        execFile(
            'ssh',
            ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=5', target, script],
            { timeout: 20000, maxBuffer: 2 * 1024 * 1024 },
            (err, stdout, stderr) => {
                if (err) {
                    reject(new Error((stderr || err.message).trim().split('\n')[0]));
                    return;
                }
                resolve(stdout);
            },
        );
    });

/**
 * Reads acceptance over ssh with one command that only reads: the deploy time of every feature
 * environment (when its `current` link last changed), the running message consumers and Redis' memory.
 */
export class SshAcceptanceHost implements AcceptanceHost {
    private readonly settings: SshAcceptanceSettings;
    private readonly run: SshRunner;

    constructor(settings: SshAcceptanceSettings, run: SshRunner = runSsh) {
        this.settings = settings;
        this.run = run;
    }

    async read(): Promise<AccSnapshot> {
        // A plain user@host only, so the setting can never pass options to ssh.
        if (!TARGET.test(this.settings.target)) throw new Error(`ACC_SSH: "${this.settings.target}" is not user@host.`);
        return parseSnapshot(await this.run(this.settings.target, script(this.settings)), this.settings.apps);
    }
}

/** The command that runs on the host. Folders and paths come from your settings and are checked first. */
export function script({ root, apps, redisPort }: SshAcceptanceSettings): string {
    for (const value of [root, ...apps.map(app => app.folder)]) {
        if (!SAFE.test(value)) throw new Error(`ACC settings: "${value}" is not a plain folder name.`);
    }
    const port = Math.trunc(redisPort);
    return [
        `for app in ${apps.map(app => app.folder).join(' ')}; do`,
        `  for d in ${root}/$app/features/*/; do`,
        `    [ -e "$d/current" ] && echo "deploy $app $(basename "$d") $(stat -c %Y "$d/current")";`,
        '  done;',
        'done;',
        'echo "consumers $(ps -eo args | grep -c "[r]abbitmq:consumer")";',
        `timeout 3 bash -c 'exec 3<>/dev/tcp/127.0.0.1/${port}; printf "INFO memory\\r\\n" >&3; timeout 1 cat <&3' 2>/dev/null | grep -E "^(used_memory|maxmemory):" | tr ":" " " | sed "s/^/redis /";`,
        'true',
    ].join('\n');
}

/** The command's output as a snapshot. Environments that are not named after an issue are left out. */
export function parseSnapshot(output: string, apps: AccApp[]): AccSnapshot {
    const deploys: Deploy[] = [];
    let consumers: number | null = null;
    const redis: Record<string, number> = {};
    for (const line of output.split('\n')) {
        const [kind, a = '', b = '', c = ''] = line.trim().split(/\s+/);
        if (kind === 'deploy') {
            const app = apps.find(x => x.folder === a);
            const key = parseIssueKey(b);
            const at = Number(c) * 1000;
            if (app && key && at > 0) {
                deploys.push({ app: app.name, key, deployedAt: at, url: app.url ? app.url.replaceAll('{key}', key.toLowerCase()) : null });
            }
        } else if (kind === 'consumers' && /^\d+$/.test(a)) {
            consumers = Number(a);
        } else if (kind === 'redis' && /^\d+$/.test(b)) {
            redis[a] = Number(b);
        }
    }
    const used = redis.used_memory;
    const max = redis.maxmemory;
    return { deploys, weather: { consumers, redis: used !== undefined && max !== undefined ? { used, max } : null } };
}
