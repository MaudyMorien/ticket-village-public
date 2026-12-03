import type { Clock } from '../../shared-kernel/clock.js';
import { type HelperSession, nextSession } from '../domain/helper-session.js';
import type { ProjectDirectory, SessionStore, Transcript, Workspace } from './ports.js';

/** What the Claude Code hook reports about one event. */
export interface HookReport {
    sessionId: string;
    event: string;
    cwd: string;
    prompt: string;
    message: string;
    transcriptPath: string | null;
    /** Set by the village in the environment of the terminals it starts. */
    terminalId: string | null;
    /** Claude Code's process, when the hook knows it. */
    pid?: number | null;
}

/** Keeps a session's status up to date on every Claude Code event. Reads git and the transcript only when needed. */
export class RecordHookEvent {
    private readonly store: SessionStore;
    private readonly workspace: Workspace;
    private readonly transcript: Transcript;
    private readonly projects: ProjectDirectory;
    private readonly clock: Clock;

    constructor(store: SessionStore, workspace: Workspace, transcript: Transcript, projects: ProjectDirectory, clock: Clock) {
        this.store = store;
        this.workspace = workspace;
        this.transcript = transcript;
        this.projects = projects;
        this.clock = clock;
    }

    execute(report: HookReport): void {
        const { sessionId: id, event } = report;
        if (event === 'SessionEnd') {
            this.store.end(id, this.clock.now());
            return;
        }
        // A resumed session starts without a running record: carry over what was known when it ended.
        const recorded: Partial<HelperSession> = this.store.find(id) ?? {};
        const link = this.store.linkOf(id);
        const previous = link ? { ...recorded, ...link, keySource: 'manual' as const } : recorded;
        const cwd = report.cwd || previous.cwd || '';
        const knownBranch = previous.branch ?? '';
        // Again when the session moved to another folder, such as a worktree: it has its own branch.
        const lookAgain = event === 'SessionStart' || event === 'UserPromptSubmit' || !knownBranch || cwd !== previous.cwd;
        const asksForYou = event === 'Stop' || event === 'Notification';
        this.store.save(
            nextSession(id, previous, {
                event,
                cwd,
                branch: cwd && lookAgain ? this.workspace.branchOf(cwd) : knownBranch,
                prompt: report.prompt,
                message: report.message,
                lastMessage: asksForYou && report.transcriptPath ? this.transcript.lastAssistantText(report.transcriptPath) : '',
                context: asksForYou && report.transcriptPath ? this.transcript.contextUsed(report.transcriptPath) : null,
                terminalId: report.terminalId,
                pid: report.pid ?? null,
                project: cwd ? this.projects.projectAt(cwd) : null,
                now: this.clock.now(),
            }),
        );
    }
}
