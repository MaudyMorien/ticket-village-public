import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { ActivitySource, SessionActivity } from '../application/timesheet.js';

/**
 * When each Claude Code session was busy, from the times on the messages in its transcripts (ADR 0076):
 * `~/.claude/projects/<folder>/<session id>.jsonl`.
 */
export class ClaudeTranscriptActivity implements ActivitySource {
    private readonly projectsDir: string;

    constructor(projectsDir: string) {
        this.projectsDir = projectsDir;
    }

    sessions(from: number, to: number): SessionActivity[] {
        const found: SessionActivity[] = [];
        for (const dir of safe(() => readdirSync(this.projectsDir), [])) {
            const folderDir = join(this.projectsDir, dir);
            for (const file of safe(() => readdirSync(folderDir), [])) {
                if (!file.endsWith('.jsonl')) continue;
                const path = join(folderDir, file);
                // A transcript last written before the period has nothing in it.
                if (safe(() => statSync(path).mtimeMs, 0) < from) continue;
                const activity = read(path, file.slice(0, -'.jsonl'.length), from, to);
                if (activity) found.push(activity);
            }
        }
        return found;
    }
}

function read(path: string, id: string, from: number, to: number): SessionActivity | null {
    const times: number[] = [];
    let folder = '';
    let firstPrompt = '';
    for (const line of safe(() => readFileSync(path, 'utf8'), '').split('\n')) {
        if (!line) continue;
        let entry: { timestamp?: string; cwd?: string; type?: string; message?: { content?: unknown } };
        try {
            entry = JSON.parse(line) as typeof entry;
        } catch {
            continue;
        }
        if (!folder && entry.cwd) folder = entry.cwd;
        if (!firstPrompt && entry.type === 'user' && typeof entry.message?.content === 'string') firstPrompt = entry.message.content;
        const t = entry.timestamp ? Date.parse(entry.timestamp) : NaN;
        if (t >= from && t < to) times.push(t);
    }
    return times.length ? { id, folder, times, firstPrompt: firstPrompt.slice(0, 2000) } : null;
}

function safe<T>(read: () => T, fallback: T): T {
    try {
        return read();
    } catch {
        return fallback;
    }
}
