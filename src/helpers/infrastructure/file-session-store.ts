import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Clock } from '../../shared-kernel/clock.js';
import { parseIssueKey } from '../../shared-kernel/issue-key.js';
import { parseProjectId } from '../../shared-kernel/project-id.js';
import type { SessionStore } from '../application/ports.js';
import { ended, type HelperSession } from '../domain/helper-session.js';
import type { Home } from '../domain/task-router.js';

const STALE_AFTER = 12 * 3600 * 1000;
const KEEP_HISTORY = 30 * 24 * 3600 * 1000;

/** Whether a process still runs; one owned by someone else (EPERM) runs too. */
function processAlive(pid: number): boolean {
    try {
        process.kill(pid, 0);
        return true;
    } catch (err) {
        return (err as NodeJS.ErrnoException).code === 'EPERM';
    }
}

// Sessions recorded before private projects existed have no project field.
const withProject = (session: HelperSession): HelperSession => ({ ...session, project: session.project ?? null });

/**
 * One JSON file per session, so the hook (a separate process on every event) and the server can share them
 * without a database. In the state folder:
 * - `sessions/`: running sessions, rewritten by the hook on every event;
 * - `history/`: ended sessions that belong to a work item, project, bundle or the library, kept for 30 days;
 * - `links/`: links you made by hand, apart from the session files so the hook cannot overwrite them.
 */
export class FileSessionStore implements SessionStore {
    private readonly live: string;
    private readonly old: string;
    private readonly links: string;
    private readonly clock: Clock;

    private readonly alive: (pid: number) => boolean;

    constructor(stateDir: string, clock: Clock, alive: (pid: number) => boolean = processAlive) {
        this.live = join(stateDir, 'sessions');
        this.old = join(stateDir, 'history');
        this.links = join(stateDir, 'links');
        this.clock = clock;
        this.alive = alive;
    }

    running(): HelperSession[] {
        const sessions: HelperSession[] = [];
        for (const [path, session] of this.readAll(this.live)) {
            // Its Claude process is gone, or it was untouched for 12 hours: it ended without a SessionEnd
            // event (a window that was closed, an app that was quit, a crash).
            const gone = session.pid ? !this.alive(session.pid) : false;
            if (gone || this.clock.now() - session.updatedAt > STALE_AFTER) {
                this.archive(session, path, this.clock.now());
            } else {
                sessions.push(session);
            }
        }
        return sessions;
    }

    history(): HelperSession[] {
        const running = new Set(this.names(this.live));
        const history: HelperSession[] = [];
        for (const [path, session] of this.readAll(this.old)) {
            if (this.clock.now() - (session.endedAt ?? 0) > KEEP_HISTORY) {
                this.remove(path);
            } else if (!running.has(session.id)) {
                history.push(session);
            }
        }
        return history.sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0));
    }

    find(id: string): HelperSession | null {
        const session = this.read(this.file(this.live, id)) ?? this.read(this.file(this.old, id));
        return session ? withProject(session) : null;
    }

    save(session: HelperSession): void {
        this.write(this.file(this.live, session.id), session);
    }

    end(id: string, at: number): void {
        const path = this.file(this.live, id);
        const session = this.read(path);
        if (session) this.archive(session, path, at);
    }

    endAllOfTerminal(terminalId: string, at: number): void {
        for (const [path, session] of this.readAll(this.live)) {
            if (session.terminalId === terminalId) this.archive(session, path, at);
        }
    }

    linkOf(id: string): Home | null {
        const link = this.read<{ key?: string | null; project?: string | null }>(this.file(this.links, id));
        return link ? { key: parseIssueKey(link.key), project: parseProjectId(link.project) } : null;
    }

    link(id: string, home: Home): boolean {
        const files = [this.file(this.live, id), this.file(this.old, id)].filter(path => existsSync(path));
        if (!files.length) return false;
        this.write(this.file(this.links, id), home);
        // Show it right away; the hook applies the link itself from now on.
        for (const path of files) {
            const session = this.read(path);
            if (session)
                this.write(path, { ...session, ...home, bundle: null, library: false, lab: false, labelGroup: null, keySource: 'manual' });
        }
        return true;
    }

    private file(dir: string, id: string): string {
        return join(dir, `${id.replace(/[^a-zA-Z0-9_-]/g, '')}.json`);
    }

    private names(dir: string): string[] {
        mkdirSync(dir, { recursive: true });
        return readdirSync(dir)
            .filter(name => name.endsWith('.json'))
            .map(name => name.slice(0, -'.json'.length));
    }

    private readAll(dir: string): [string, HelperSession][] {
        return this.names(dir).flatMap(id => {
            const path = this.file(dir, id);
            const session = this.read(path);
            // A file that is being written right now is read again on the next poll.
            return session ? [[path, withProject(session)] as [string, HelperSession]] : [];
        });
    }

    private read<T = HelperSession>(path: string): T | null {
        try {
            return JSON.parse(readFileSync(path, 'utf8')) as T;
        } catch {
            return null;
        }
    }

    private write(path: string, body: unknown): void {
        mkdirSync(join(path, '..'), { recursive: true });
        const tmp = `${path}.${process.pid}.tmp`;
        writeFileSync(tmp, JSON.stringify(body));
        renameSync(tmp, path);
    }

    private remove(path: string): void {
        try {
            unlinkSync(path);
        } catch {
            // Already gone.
        }
    }

    private archive(session: HelperSession, path: string, at: number): void {
        // A bundle's foreman and a session from the library have no key, but can be continued too (ADR 0072).
        if (session.key || session.project || session.bundle || session.library || session.lab || session.labelGroup || session.pr)
            this.write(this.file(this.old, session.id), ended(session, at));
        this.remove(path);
    }
}
