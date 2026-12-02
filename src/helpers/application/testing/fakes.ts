// In-memory fakes of the Helpers ports, for the use case tests.
import type { ProjectId } from '../../../shared-kernel/project-id.js';
import type { HelperSession } from '../../domain/helper-session.js';
import type { Home } from '../../domain/task-router.js';
import type { HelperRuntime, ProjectDirectory, RuntimeTerminal, SessionStore, StartInTerminal } from '../ports.js';
import type { HelperStarter } from '../start-queue.js';

export class FakeStore implements SessionStore {
    live: HelperSession[] = [];
    old: HelperSession[] = [];
    links = new Map<string, Home>();
    running = () => this.live;
    history = () => this.old;
    find = (id: string) => this.live.find(s => s.id === id) ?? this.old.find(s => s.id === id) ?? null;
    save = (s: HelperSession) => {
        this.live = [...this.live.filter(x => x.id !== s.id), s];
    };
    end = (id: string, at: number) => {
        const s = this.live.find(x => x.id === id);
        this.live = this.live.filter(x => x.id !== id);
        if (s?.key || s?.project) this.old.unshift({ ...s, state: 'ended', endedAt: at });
    };
    endAllOfTerminal = (terminalId: string, at: number) =>
        this.live.filter(s => s.terminalId === terminalId).forEach(s => this.end(s.id, at));
    linkOf = (id: string) => this.links.get(id) ?? null;
    link = (id: string, home: Home) => {
        if (!this.find(id)) return false;
        this.links.set(id, home);
        return true;
    };
}

export class FakeRuntime implements HelperRuntime {
    terminals: RuntimeTerminal[] = [];
    started: StartInTerminal[] = [];
    typed: [string, string][] = [];
    closed: string[] = [];
    list = () => this.terminals;
    start = (request: StartInTerminal) => {
        this.started.push(request);
        const terminal = {
            id: `t${this.started.length}`,
            key: request.key,
            project: request.project,
            title: request.title,
            alive: true,
            createdAt: 0,
        };
        this.terminals.push(terminal);
        return terminal;
    };
    type = async (id: string, text: string) => {
        this.typed.push([id, text]);
    };
    close = (id: string) => {
        this.closed.push(id);
    };
}

/** Projects by id, each in its own folder under /projects. */
export class FakeProjects implements ProjectDirectory {
    private readonly projects: Record<string, string>;

    constructor(projects: Record<string, string> = {}) {
        this.projects = projects;
    }

    projectAt = (folder: string) =>
        (Object.keys(this.projects).find(id => folder === `/projects/${id}` || folder.startsWith(`/projects/${id}/`)) as ProjectId) ?? null;
    find = (id: ProjectId) => (this.projects[id] ? { name: this.projects[id], path: `/projects/${id}` } : null);
}

/** Starts every helper at once, as when there is always room. */
export const startNow = (runtime: HelperRuntime): HelperStarter => ({
    start: request => ({ kind: 'started', terminal: runtime.start(request) }),
});
