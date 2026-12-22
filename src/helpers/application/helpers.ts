import type { Clock } from '../../shared-kernel/clock.js';
import type { IssueKey } from '../../shared-kernel/issue-key.js';
import type { ProjectId } from '../../shared-kernel/project-id.js';
import type { PullRequestRef } from '../../shared-kernel/pull-request-ref.js';
import { type HelperMemory, memoryOf } from '../domain/backpack.js';
import {
    bundleMark,
    findBundle,
    findLabelGroup,
    findLab,
    findLibrary,
    type HelperSession,
    labelMark,
    LAB_MARK,
    LIBRARY_MARK,
} from '../domain/helper-session.js';
import type { TaskCatalog } from '../domain/task.js';
import { type Home, routeTask } from '../domain/task-router.js';
import {
    type DesktopApp,
    type HelperPurpose,
    HelperRequestError,
    type HelperRuntime,
    type ProjectDirectory,
    type RuntimeTerminal,
    type SessionStore,
    type TaskCatalogSource,
    type TerminalSize,
} from './ports.js';
import type { HelperStarter, QueuedHelper, StartResult } from './start-queue.js';

export interface HelperSettings {
    /** Where new helpers start. */
    cwd: string;
}

/** A helper session as the village shows it: with how full its memory is. */
export type HelperView = HelperSession & { memory: HelperMemory | null };

export class ListHelpers {
    private readonly store: SessionStore;
    private readonly contextWindow: number;

    /** `contextWindow`: the tokens a helper's model can hold, to measure its memory against (ADR 0030). */
    constructor(store: SessionStore, contextWindow: number) {
        this.store = store;
        this.contextWindow = contextWindow;
    }

    execute(): { running: HelperView[]; history: HelperView[] } {
        const view = (session: HelperSession): HelperView => ({ ...session, memory: memoryOf(session.context, this.contextWindow) });
        return { running: this.store.running().map(view), history: this.store.history().map(view) };
    }
}

/** Moves a helper to another work item or private project, or to none. */
export class LinkHelper {
    private readonly store: SessionStore;
    private readonly projects: ProjectDirectory;

    constructor(store: SessionStore, projects: ProjectDirectory) {
        this.store = store;
        this.projects = projects;
    }

    execute(sessionId: string, home: Home): void {
        if (home.project && !this.projects.find(home.project)) {
            throw new HelperRequestError('invalid', 'That project is not in projects.json.');
        }
        // A helper is at one place: a project, or else a work item.
        if (!this.store.link(sessionId, home.project ? { key: null, project: home.project } : home)) {
            throw new HelperRequestError('notFound', 'That session is not known to the village.');
        }
    }
}

export interface StartHelperRequest {
    key: IssueKey | null;
    /** A private project: the helper starts in its folder. */
    project: ProjectId | null;
    /** The tab title when there is no key, such as a pull request number. */
    title: string | null;
    prompt: string;
    /** Let Claude Code make a git worktree for the helper. */
    worktree: boolean;
    size: TerminalSize;
    /** What the helper is for, such as testing from the laboratory. */
    purpose?: HelperPurpose | null;
    /** The bundle it is the foreman of (ADR 0066); its prompt carries the mark. */
    bundle?: string | null;
    /** A session about a topic, at the library (ADR 0071); its prompt carries the mark. */
    library?: boolean;
    /** A question looked into from the laboratory (ADR 0077); its prompt carries the mark. */
    lab?: boolean;
    /** The label group it is the foreman of (ADR 0073); its prompt carries the mark. */
    labelGroup?: string | null;
}

/**
 * "Send a helper": a new helper in a village terminal, in the project's folder for a private project. It starts
 * when there is room, or else waits in line (see `StartQueue`).
 */
export class StartHelper {
    private readonly starter: HelperStarter;
    private readonly settings: HelperSettings;
    private readonly projects: ProjectDirectory;
    private readonly clock: Clock;

    constructor(starter: HelperStarter, settings: HelperSettings, projects: ProjectDirectory, clock: Clock) {
        this.starter = starter;
        this.settings = settings;
        this.projects = projects;
        this.clock = clock;
    }

    execute({
        key,
        project,
        title,
        prompt,
        worktree,
        size,
        purpose = null,
        bundle = null,
        library = false,
        lab = false,
        labelGroup = null,
    }: StartHelperRequest): StartResult {
        if (!prompt.trim()) {
            throw new HelperRequestError('invalid', 'Send a prompt for the new helper.');
        }
        const place = project ? this.projects.find(project) : null;
        if (project && !place) {
            throw new HelperRequestError('invalid', 'That project is not in projects.json.');
        }
        const label =
            place?.name ||
            (bundle ? `Bundle ${bundle}` : null) ||
            (labelGroup ? `Label ${labelGroup}` : null) ||
            (library ? `Library${title ? `: ${title}` : ''}` : null) ||
            (lab ? `Lab${title ? `: ${title}` : ''}` : null) ||
            key ||
            title ||
            'Helper';
        const marked =
            library && !findLibrary(prompt)
                ? `${LIBRARY_MARK} ${prompt}`
                : lab && !findLab(prompt)
                  ? `${LAB_MARK} ${prompt}`
                  : labelGroup && !findLabelGroup(prompt)
                    ? `${labelMark(labelGroup)} ${prompt}`
                    : prompt;
        return this.starter.start({
            key: project || bundle || library || lab || labelGroup ? null : key,
            project,
            title: worktree ? `${label} ⎇` : label,
            cwd: place?.path || this.settings.cwd,
            // The mark makes the new helper the bundle's foreman (ADR 0066).
            prompt: bundle && !findBundle(marked) ? `${bundleMark(bundle)} ${marked}` : marked,
            resume: null,
            worktree: worktree ? `village-${(project || key || 'helper').toLowerCase()}-${this.clock.now().toString(36)}` : null,
            size,
            purpose,
        });
    }
}

/** "Continue last helper": an ended helper back in a village terminal, where it left off, or in line for it. */
export class ContinueHelper {
    private readonly store: SessionStore;
    private readonly starter: HelperStarter;
    private readonly settings: HelperSettings;
    private readonly projects: ProjectDirectory;

    constructor(store: SessionStore, starter: HelperStarter, settings: HelperSettings, projects: ProjectDirectory) {
        this.store = store;
        this.starter = starter;
        this.settings = settings;
        this.projects = projects;
    }

    execute(sessionId: string, prompt: string | null, size: TerminalSize): StartResult {
        const session = this.store.history().find(s => s.id === sessionId);
        if (!session) {
            throw new HelperRequestError('notFound', 'That session is still running somewhere, or it is not known to the village.');
        }
        return this.resume(session, prompt, size);
    }

    resume(session: HelperSession, prompt: string | null, size: TerminalSize): StartResult {
        const label =
            (session.project && this.projects.find(session.project)?.name) ||
            (session.bundle ? `Bundle ${session.bundle}` : null) ||
            (session.library ? 'Library' : null) ||
            (session.lab ? 'Lab' : null) ||
            (session.labelGroup ? `Label ${session.labelGroup}` : null) ||
            session.key ||
            'Helper';
        return this.starter.start({
            key: session.project || session.bundle ? null : session.key,
            project: session.project,
            title: `${label} ↺`,
            cwd: session.cwd || this.settings.cwd,
            prompt: prompt || null,
            resume: session.id,
            worktree: null,
            size,
        });
    }
}

export interface SendTaskRequest extends StartHelperRequest {
    /** "Start a new helper instead". */
    forceNew: boolean;
    /** The pull request the task is about: a helper already on it gets the task. */
    pr?: PullRequestRef | null;
}

export type SendTaskOutcome =
    | { outcome: 'typed' | 'resumed' | 'started'; terminal: RuntimeTerminal }
    /** There was no room for a new or resumed helper: it waits in line. */
    | { outcome: 'queued'; queued: QueuedHelper }
    /** The helper runs in the desktop app: only you can paste the instruction there. */
    | { outcome: 'app'; sessionId: string; focused: boolean; error: string | null };

/** A task goes to the helper that already knows the work item or project (see the task router). */
export class SendTask {
    private readonly store: SessionStore;
    private readonly runtime: HelperRuntime;
    private readonly desktop: DesktopApp;
    private readonly startHelper: StartHelper;
    private readonly continueHelper: ContinueHelper;

    constructor(
        store: SessionStore,
        runtime: HelperRuntime,
        desktop: DesktopApp,
        startHelper: StartHelper,
        continueHelper: ContinueHelper,
    ) {
        this.store = store;
        this.runtime = runtime;
        this.desktop = desktop;
        this.startHelper = startHelper;
        this.continueHelper = continueHelper;
    }

    async execute(request: SendTaskRequest): Promise<SendTaskOutcome> {
        const terminals = this.runtime.list();
        const route = routeTask({
            // A topic from the library and a question from the laboratory always get a fresh helper (ADR 0071, 0077).
            home:
                request.library || request.lab
                    ? { key: null, project: null }
                    : request.labelGroup
                      ? { key: null, project: null, labelGroup: request.labelGroup }
                      : request.bundle
                        ? { key: null, project: null, bundle: request.bundle }
                        : request.project
                          ? { key: null, project: request.project }
                          : { key: request.key, project: null, pr: request.pr ?? null },
            forceNew: request.forceNew,
            terminals,
            running: this.store.running(),
            history: this.store.history(),
        });
        switch (route.kind) {
            case 'type': {
                await this.runtime.type(route.terminalId, request.prompt);
                const terminal = terminals.find(t => t.id === route.terminalId);
                if (!terminal) throw new HelperRequestError('notFound', 'That terminal is gone.');
                return { outcome: 'typed', terminal };
            }
            case 'app':
                try {
                    const { focused } = await this.desktop.open(route.sessionId);
                    return { outcome: 'app', sessionId: route.sessionId, focused, error: null };
                } catch (err) {
                    return {
                        outcome: 'app',
                        sessionId: route.sessionId,
                        focused: false,
                        error: err instanceof Error ? err.message : String(err),
                    };
                }
            case 'resume': {
                const result = this.continueHelper.resume(route.session, request.prompt, request.size);
                return result.kind === 'started'
                    ? { outcome: 'resumed', terminal: result.terminal }
                    : { outcome: 'queued', queued: result.queued };
            }
            case 'start': {
                const result = this.startHelper.execute(request);
                return result.kind === 'started'
                    ? { outcome: 'started', terminal: result.terminal }
                    : { outcome: 'queued', queued: result.queued };
            }
        }
    }
}

/** Closing a terminal tab ends its helper for real; a terminal that stops on its own does too. */
export class EndHelper {
    private readonly store: SessionStore;
    private readonly runtime: HelperRuntime;
    private readonly clock: Clock;

    constructor(store: SessionStore, runtime: HelperRuntime, clock: Clock) {
        this.store = store;
        this.runtime = runtime;
        this.clock = clock;
    }

    close(terminalId: string): void {
        this.runtime.close(terminalId);
        this.terminalStopped(terminalId);
    }

    terminalStopped(terminalId: string): void {
        this.store.endAllOfTerminal(terminalId, this.clock.now());
    }
}

/** "Switch to the Claude app". */
export class OpenInDesktopApp {
    private readonly store: SessionStore;
    private readonly desktop: DesktopApp;

    constructor(store: SessionStore, desktop: DesktopApp) {
        this.store = store;
        this.desktop = desktop;
    }

    async execute(sessionId: string): Promise<{ focused: boolean }> {
        if (!this.store.running().some(session => session.id === sessionId)) {
            throw new HelperRequestError('notFound', 'That session is not known to the village.');
        }
        return this.desktop.open(sessionId);
    }
}

export class ListTasks {
    private readonly catalog: TaskCatalogSource;

    constructor(catalog: TaskCatalogSource) {
        this.catalog = catalog;
    }

    execute(): Promise<TaskCatalog> {
        return this.catalog.read();
    }
}
