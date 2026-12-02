import { existsSync, readFileSync } from 'node:fs';

/**
 * Minimal .env loader: KEY=value lines, optional quotes, # comments.
 * Variables that are already set in the environment win.
 */
export function loadEnv(path: string): void {
    if (!existsSync(path)) {
        return;
    }
    for (const line of readFileSync(path, 'utf8').split('\n')) {
        const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
        if (!match || process.env[match[1]!] !== undefined) {
            continue;
        }
        process.env[match[1]!] = match[2]!.replace(/^(['"])(.*)\1$/, '$2');
    }
}
