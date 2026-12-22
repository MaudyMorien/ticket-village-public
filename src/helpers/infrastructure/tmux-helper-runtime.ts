import { type ChildProcess, spawn, spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import type { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { type IssueKey, parseIssueKey } from '../../shared-kernel/issue-key.js';
import { parseProjectId, type ProjectId } from '../../shared-kernel/project-id.js';
import type {
    HelperPurpose,
    HelperRuntime,
    RuntimeTerminal,
    StartInTerminal,
    TerminalConsole,
    TerminalListener,
} from '../application/ports.js';

// In-village terminals. Every helper runs in its own tmux session on the village's own tmux server
// (socket "village"), so it keeps running when the server restarts. The server only attaches a tmux
// client to it through a pseudo-terminal (pty-bridge.py) and passes its output on to whoever watches.
// Paths are relative to the project root; this file runs from dist/helpers/infrastructure/.
/** How long one tmux command may take before it is killed (ADR 0056). */
export const TMUX_TIMEOUT = 5000;

/** Throws when typing into a helper did not work, so the page says so instead of acting as if it did. */
export function sent(result: SpawnSyncReturns<string>): void {
    if (result.status === 0) return;
    const timedOut = (result.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT';
    throw new Error(
        timedOut
            ? `tmux did not answer within ${TMUX_TIMEOUT / 1000} seconds; the text may not have arrived.`
            : (result.stderr || result.error?.message || 'tmux could not type into the helper').trim(),
    );
}

const BRIDGE = fileURLToPath(new URL('../../../resources/pty-bridge.py', import.meta.url));
const CONF = fileURLToPath(new URL('../../../resources/tmux.conf', import.meta.url));
const SOCKET = 'village';
const MAX_REPLAY = 400 * 1024;
// Claude Code reads fast input as a paste; Enter right after it would become a new line in the paste.
const ENTER_AFTER = 150;

type OnExit = (terminalId: string) => void;

interface Terminal {
    id: string;
    name: string;
    key: IssueKey | null;
    project: ProjectId | null;
    title: string;
    purpose: HelperPurpose | null;
    createdAt: number;
    alive: boolean;
    proc: ChildProcess | null;
    chunks: Buffer[];
    size: number;
    listeners: Set<TerminalListener>;
    cols: number;
    rows: number;
}

export interface TmuxSettings {
    tmuxBin: string;
    claudeBin: string;
    /** Called when a helper's terminal stopped, whether you closed it or Claude exited. */
    onExit: OnExit;
}

// Without TMUX in the environment, so attaching also works when the server itself runs inside tmux.
const { TMUX: _insideTmux, ...cleanEnv } = process.env;

const info = (t: Terminal): RuntimeTerminal => ({
    id: t.id,
    key: t.key,
    project: t.project,
    title: t.title,
    purpose: t.purpose,
    alive: t.alive,
    createdAt: t.createdAt,
});
const controlPipe = (proc: ChildProcess): Writable | null => (proc.stdio[3] as Writable | null | undefined) ?? null;
const wait = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

export class TmuxHelperRuntime implements HelperRuntime, TerminalConsole {
    private readonly terminals = new Map<string, Terminal>();
    private readonly settings: TmuxSettings;

    constructor(settings: TmuxSettings) {
        this.settings = settings;
    }

    list(): RuntimeTerminal[] {
        return [...this.terminals.values()].map(info);
    }

    has(id: string): boolean {
        return this.terminals.has(id);
    }

    start(request: StartInTerminal): RuntimeTerminal {
        const { key, project, title, cwd, prompt, resume, worktree, size, purpose = null } = request;
        const id = randomUUID();
        const name = `village-${(project || key || 'helper').toLowerCase()}-${id.slice(0, 6)}`;
        const args = [...(resume ? ['--resume', resume] : []), ...(worktree ? ['-w', worktree] : []), ...(prompt ? [prompt] : [])];
        const created = this.tmux([
            'new-session',
            '-d',
            '-s',
            name,
            '-x',
            String(size.cols),
            '-y',
            String(size.rows),
            '-c',
            cwd,
            // TICKET_VILLAGE_TERMINAL reaches the hook, which links the Claude session to this terminal.
            '-e',
            `TICKET_VILLAGE_TERMINAL=${id}`,
            this.settings.claudeBin,
            ...args,
        ]);
        if (created.status !== 0) {
            const missing = (created.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT';
            if (missing)
                throw new Error(
                    `Helpers run in tmux, and there is no tmux at ${this.settings.tmuxBin}. Install it (brew install tmux) or set TMUX_BIN in .env.`,
                );
            throw new Error((created.stderr || created.error?.message || 'tmux could not start the helper').trim());
        }
        for (const [option, value] of [
            ['@village-id', id],
            ['@village-key', key || ''],
            ['@village-project', project || ''],
            ['@village-title', title],
            ['@village-purpose', purpose || ''],
        ] as const) {
            this.tmux(['set-option', '-t', name, option, value]);
        }
        const t = this.entry({ id, name, key, project, title, purpose, createdAt: Date.now(), ...size });
        this.attach(t);
        return info(t);
    }

    async type(id: string, text: string): Promise<void> {
        const t = this.get(id);
        sent(this.tmux(['send-keys', '-t', t.name, '-l', '--', text]));
        await wait(ENTER_AFTER);
        sent(this.tmux(['send-keys', '-t', t.name, 'Enter']));
    }

    /** The × on a tab: end the helper for real. */
    close(id: string): void {
        const t = this.terminals.get(id);
        if (!t) return;
        if (t.alive) {
            this.tmux(['kill-session', '-t', t.name]);
            this.markEnded(t);
        }
        t.proc?.kill('SIGTERM');
        for (const listener of t.listeners) listener.end();
        this.terminals.delete(t.id);
    }

    /** After a restart: pick up the helpers that kept running in tmux. */
    restore(): number {
        const listed = this.tmux([
            'list-sessions',
            '-F',
            '#{session_name}|#{@village-id}|#{@village-key}|#{@village-project}|#{session_created}|#{@village-purpose}|#{@village-title}',
        ]);
        if (listed.status !== 0) return 0;
        let restored = 0;
        for (const line of listed.stdout.trim().split('\n').filter(Boolean)) {
            // tmux turns tabs into underscores, so the fields are separated by |.
            // The title goes last: it is the one field that may hold a |.
            const [name = '', id, key, project, created, purpose, ...title] = line.split('|');
            if (!id || this.terminals.has(id)) continue;
            this.entry({
                id,
                name,
                key: parseIssueKey(key),
                project: parseProjectId(project),
                title: title.join('|') || name,
                purpose: purpose === 'test' || purpose === 'research' ? purpose : null,
                createdAt: Number(created) * 1000,
            });
            restored++;
        }
        return restored;
    }

    // The raw terminal (TerminalConsole), for the page's terminal stream.

    watch(id: string, listener: TerminalListener): () => void {
        const t = this.get(id);
        this.attach(t);
        for (const chunk of t.chunks) listener.output(chunk);
        if (!t.alive) listener.exit();
        t.listeners.add(listener);
        return () => t.listeners.delete(listener);
    }

    write(id: string, data: string): void {
        const t = this.get(id);
        this.attach(t);
        t.proc?.stdin?.write(data);
    }

    resize(id: string, cols: number, rows: number): void {
        const t = this.get(id);
        if (!(cols > 0 && rows > 0)) return;
        t.cols = cols;
        t.rows = rows;
        if (t.proc) controlPipe(t.proc)?.write(`${JSON.stringify({ cols, rows })}\n`);
    }

    /** Server shutdown: detach from every helper, but leave them running in tmux. */
    detachAll(): void {
        for (const t of this.terminals.values()) t.proc?.kill('SIGTERM');
    }

    private get(id: string): Terminal {
        const t = this.terminals.get(id);
        if (!t) throw new Error('That terminal is gone.');
        return t;
    }

    /**
     * One tmux command. It runs synchronously, so it gets a time limit: a call that hangs (a send-keys did on
     * 2026-12-10) is killed and fails on its own, instead of blocking the whole server (ADR 0056).
     */
    private tmux(args: string[]): SpawnSyncReturns<string> {
        return spawnSync(this.settings.tmuxBin, ['-L', SOCKET, '-f', CONF, ...args], {
            encoding: 'utf8',
            env: cleanEnv,
            timeout: TMUX_TIMEOUT,
            killSignal: 'SIGKILL',
        });
    }

    private hasSession(name: string): boolean {
        return this.tmux(['has-session', '-t', name]).status === 0;
    }

    private entry(
        fields: Pick<Terminal, 'id' | 'name' | 'key' | 'project' | 'title' | 'purpose' | 'createdAt'> & { cols?: number; rows?: number },
    ): Terminal {
        const t: Terminal = {
            ...fields,
            alive: true,
            proc: null,
            chunks: [],
            size: 0,
            listeners: new Set(),
            cols: fields.cols || 120,
            rows: fields.rows || 32,
        };
        this.terminals.set(t.id, t);
        return t;
    }

    private markEnded(t: Terminal): void {
        if (!t.alive) return;
        t.alive = false;
        try {
            this.settings.onExit(t.id);
        } catch {
            // Never let bookkeeping break the server.
        }
        for (const listener of t.listeners) listener.exit();
    }

    // Attach a tmux client to the helper's session. tmux redraws the whole screen on attach.
    private attach(t: Terminal): void {
        if (t.proc || !t.alive) return;
        const { tmuxBin } = this.settings;
        const proc = spawn(
            'python3',
            [BRIDGE, String(t.cols), String(t.rows), '--', tmuxBin, '-L', SOCKET, '-f', CONF, 'attach-session', '-t', t.name],
            {
                env: { ...cleanEnv, TERM: 'xterm-256color', COLORTERM: 'truecolor' },
                stdio: ['pipe', 'pipe', 'pipe', 'pipe'],
            },
        );
        t.proc = proc;
        t.chunks = [];
        t.size = 0;
        const push = (data: Buffer): void => {
            t.chunks.push(data);
            t.size += data.length;
            while (t.size > MAX_REPLAY && t.chunks.length > 1) t.size -= t.chunks.shift()?.length ?? 0;
            for (const listener of t.listeners) listener.output(data);
        };
        proc.stdout?.on('data', push);
        proc.stderr?.on('data', push);
        proc.stdin?.on('error', () => {});
        controlPipe(proc)?.on('error', () => {});
        proc.on('error', err => push(Buffer.from(`\r\n[Could not attach: ${err.message}]\r\n`)));
        proc.on('exit', () => {
            if (t.proc === proc) t.proc = null;
            // The client also exits when the server detaches it; only a vanished session means the helper ended.
            if (!this.hasSession(t.name)) this.markEnded(t);
        });
    }
}
