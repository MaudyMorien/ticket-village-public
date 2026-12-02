// The Claude Code hook: records the status of a session on every event, so the village can show which
// helper works and which one waits for you. Loaded by hooks/session-status.js, the stable path in
// ~/.claude/settings.json. It only loads the Helpers context (and projects.json, to know which folder
// belongs to which private project) and must never get in Claude's way:
// every failure is swallowed and it always exits 0.
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { RecordHookEvent } from '../helpers/application/record-hook-event.js';
import { FileSessionStore } from '../helpers/infrastructure/file-session-store.js';
import { GitWorkspace } from '../helpers/infrastructure/git-workspace.js';
import { TranscriptFile } from '../helpers/infrastructure/transcript-file.js';
import { toHookReport } from '../interfaces/hook/hook-input.js';
import { ListProjects } from '../projects/application/list-projects.js';
import { JsonProjectSource } from '../projects/infrastructure/json-project-source.js';
import { systemClock } from '../shared-kernel/clock.js';
import { PROJECTS_FILE, STATE_DIR } from './paths.js';
import { projectDirectory } from './project-directory.js';

try {
    const report = toHookReport(readFileSync(0, 'utf8'), process.env.TICKET_VILLAGE_TERMINAL ?? null, process.env.CLAUDE_PID ?? null);
    if (report) {
        const projects = projectDirectory(new ListProjects(new JsonProjectSource(PROJECTS_FILE, homedir())));
        new RecordHookEvent(
            new FileSessionStore(STATE_DIR, systemClock),
            new GitWorkspace(),
            new TranscriptFile(),
            projects,
            systemClock,
        ).execute(report);
    }
} catch {
    // Never block Claude.
}
process.exit(0);
