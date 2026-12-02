import type { HookReport } from '../../helpers/application/record-hook-event.js';

/** What Claude Code sends a hook on stdin (the fields we use). */
interface HookInput {
    session_id?: unknown;
    hook_event_name?: unknown;
    cwd?: unknown;
    prompt?: unknown;
    message?: unknown;
    transcript_path?: unknown;
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/**
 * Turns the hook's stdin into a report for RecordHookEvent; null when it has no session id.
 * `pid` is Claude Code's process (CLAUDE_PID), so the village can tell later whether the session still runs.
 */
export function toHookReport(stdin: string, terminalId: string | null, pid: string | null = null): HookReport | null {
    const input = (JSON.parse(stdin || '{}') ?? {}) as HookInput;
    const sessionId = text(input.session_id).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!sessionId) {
        return null;
    }
    return {
        sessionId,
        event: text(input.hook_event_name),
        cwd: text(input.cwd),
        prompt: text(input.prompt),
        message: text(input.message),
        transcriptPath: text(input.transcript_path) || null,
        terminalId: terminalId || null,
        pid: /^\d+$/.test(pid ?? '') ? Number(pid) : null,
    };
}
