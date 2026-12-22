import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { ProjectId } from '../../shared-kernel/project-id.js';
import type { HelperSession } from '../domain/helper-session.js';
import type { TaskCatalog } from '../domain/task.js';
import type { Home, VillageTerminal } from '../domain/task-router.js';

/** Where helper sessions are kept between hook events and server restarts. */
export interface SessionStore {
    /** Sessions that are running. One untouched for too long ended without telling, and is moved to the history. */
    running(): HelperSession[];
    /** Ended sessions that belong to a work item or project, newest first. */
    history(): HelperSession[];
    /** A running session, or else an ended one. */
    find(id: string): HelperSession | null;
    save(session: HelperSession): void;
    /** Ends a running session. Only one that belongs to a work item or project is kept, so it can be continued. */
    end(id: string, at: number): void;
    endAllOfTerminal(terminalId: string, at: number): void;
    /** Where you linked a session to by hand (both null for nowhere), or null when you did not. */
    linkOf(id: string): Home | null;
    /** Records a link by hand and applies it to the session. False when the session is not known. */
    link(id: string, home: Home): boolean;
}

export interface TerminalSize {
    cols: number;
    rows: number;
}

/** A helper in a village terminal, as the page lists it. */
/** What a helper was started for, when the village needs to know: `test`, from the laboratory (ADR 0047). */
export type HelperPurpose = 'test' | 'research';

export interface RuntimeTerminal extends VillageTerminal {
    title: string;
    createdAt: number;
    /** What the helper is for, when it is special. */
    purpose?: HelperPurpose | null;
}

export interface StartInTerminal {
    key: IssueKey | null;
    project: ProjectId | null;
    title: string;
    cwd: string;
    /** The first message for a new helper, or the next one for a resumed helper. */
    prompt: string | null;
    /** The id of an ended session to continue. */
    resume: string | null;
    /** The name of a git worktree to create for the helper. */
    worktree: string | null;
    size: TerminalSize;
    /** What the helper is for; kept with its terminal. */
    purpose?: HelperPurpose | null;
}

/** Where helpers run that the village started: terminals that keep running when the server stops. */
export interface HelperRuntime {
    list(): RuntimeTerminal[];
    start(request: StartInTerminal): RuntimeTerminal;
    /** Types a message into the helper and presses Enter, as if you typed it. */
    type(terminalId: string, text: string): Promise<void>;
    close(terminalId: string): void;
}

/** Someone following a terminal: the page's terminal stream. */
export interface TerminalListener {
    output(chunk: Uint8Array): void;
    /** The helper in it ended. */
    exit(): void;
    /** The terminal is gone; stop following it. */
    end(): void;
}

/**
 * The raw terminal of a village helper: its screen and your keystrokes. The HTTP terminal stream uses it
 * directly; there is no decision in passing bytes on, so no use case sits in between.
 */
export interface TerminalConsole {
    list(): RuntimeTerminal[];
    has(terminalId: string): boolean;
    /** Replays recent output, then follows it. Returns a function that stops following. */
    watch(terminalId: string, listener: TerminalListener): () => void;
    write(terminalId: string, data: string): void;
    resize(terminalId: string, cols: number, rows: number): void;
}

/** Fails with the command you can run yourself. */
export class DesktopAppError extends Error {
    readonly command: string;

    constructor(message: string, command: string) {
        super(message);
        this.command = command;
    }
}

/** The Claude desktop app. */
export interface DesktopApp {
    /** Opens the session in the app; a session that already runs there can only be brought to the front. */
    open(sessionId: string): Promise<{ focused: boolean }>;
}

/** The git checkout a session runs in. */
export interface Workspace {
    branchOf(cwd: string): string;
}

/** The transcript Claude Code keeps of a session. */
export interface Transcript {
    lastAssistantText(path: string): string;
    /** How many tokens the session's last answer read: its whole context. Null when the transcript does not say. */
    contextUsed(path: string): number | null;
}

/** Your private projects, as far as helpers need them: which folder is whose. */
export interface ProjectDirectory {
    /** The project a folder belongs to, or null. */
    projectAt(folder: string): ProjectId | null;
    find(id: ProjectId): { name: string; path: string } | null;
}

/** How much memory this computer has free. */
export interface MemoryGauge {
    /** Free memory in percent, or null when the computer does not say. */
    freePercent(): number | null;
}

export interface TaskCatalogSource {
    read(): Promise<TaskCatalog>;
}

/** A request the use cases cannot carry out, with what the caller did wrong. */
export class HelperRequestError extends Error {
    readonly reason: 'notFound' | 'invalid';

    constructor(reason: 'notFound' | 'invalid', message: string) {
        super(message);
        this.reason = reason;
    }
}
