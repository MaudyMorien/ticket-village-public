import type { ServerResponse } from 'node:http';
import type {
    OkResponse,
    StartTerminalRequest,
    StartTerminalResponse,
    TerminalInputRequest,
    TerminalResizeRequest,
    TerminalsResponse,
} from '../../../contract/index.js';
import type { ContinueHelper, EndHelper, StartHelper } from '../../helpers/application/helpers.js';
import type { TerminalConsole } from '../../helpers/application/ports.js';
import {
    BadRequest,
    keyFrom,
    projectFrom,
    readJson,
    type RequestGuard,
    requireVillage,
    type Route,
    sendJson,
    sizeOf,
    text,
} from './http.js';

export interface TerminalUseCases {
    startHelper: Pick<StartHelper, 'execute'>;
    continueHelper: Pick<ContinueHelper, 'execute'>;
    endHelper: Pick<EndHelper, 'close'>;
}

const PING = 25000;

/**
 * Streams a terminal as server-sent events: output as base64 `data`, a `live` event once the recent output
 * was replayed, and an `exit` event when the helper ended.
 */
function stream(terminals: TerminalConsole, id: string, res: ServerResponse): void {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(': connected\n\n');
    const stop = terminals.watch(id, {
        output: chunk => res.write(`data: ${Buffer.from(chunk).toString('base64')}\n\n`),
        exit: () => res.write('event: exit\ndata: \n\n'),
        end: () => res.end(),
    });
    // watch() replays the recent output before it returns: from here on it is new.
    res.write('event: live\ndata: \n\n');
    const ping = setInterval(() => res.write(': ping\n\n'), PING);
    res.on('close', () => {
        clearInterval(ping);
        stop();
    });
}

/** The village terminals under the map: list, start or continue a helper, and its stream, keys, size and ×. */
export const terminalRoutes =
    (helpers: TerminalUseCases, terminals: TerminalConsole, guard: RequestGuard): Route =>
    async (req, res, url) => {
        if (url.pathname !== '/api/terminals' && !url.pathname.startsWith('/api/terminals/')) return false;
        const [id, action] = url.pathname.split('/').slice(3).filter(Boolean);
        if (!id) {
            if (req.method === 'GET') {
                sendJson(res, 200, { terminals: terminals.list() } satisfies TerminalsResponse);
                return true;
            }
            // POST /api/terminals { key, prompt } starts a new helper; { resume: sessionId } continues an ended one.
            requireVillage(guard, req, 'Only the village itself can start helpers.');
            const body = (await readJson(req)) as StartTerminalRequest;
            const prompt = text(body.prompt);
            const result = body.resume
                ? helpers.continueHelper.execute(text(body.resume, 100), prompt || null, sizeOf(body))
                : helpers.startHelper.execute({
                      key: keyFrom(body.key),
                      project: projectFrom(body.project),
                      title: text(body.title, 40) || null,
                      prompt,
                      worktree: Boolean(body.worktree),
                      size: sizeOf(body),
                  });
            const answer: StartTerminalResponse = result.kind === 'started' ? { terminal: result.terminal } : { queued: result.queued };
            sendJson(res, 200, answer);
            return true;
        }
        if (!terminals.has(id)) throw new BadRequest(404, 'That terminal is gone.');
        if (action === 'stream' && req.method === 'GET') {
            stream(terminals, id, res);
            return true;
        }
        requireVillage(guard, req, 'Only the village itself can use terminals.');
        const body = (await readJson(req)) as Partial<TerminalInputRequest & TerminalResizeRequest>;
        if (action === 'input') terminals.write(id, text(body.data, 64000));
        else if (action === 'resize') terminals.resize(id, Number(body.cols), Number(body.rows));
        else if (action === 'close') helpers.endHelper.close(id);
        else throw new BadRequest(404, 'Unknown terminal action.');
        sendJson(res, 200, { ok: true } satisfies OkResponse);
        return true;
    };
