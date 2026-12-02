import type {
    LinkSessionRequest,
    OkResponse,
    OpenSessionRequest,
    OpenSessionResponse,
    SendTaskRequest,
    SendTaskResponse,
    SessionsResponse,
} from '../../../contract/index.js';
import type { LinkHelper, ListHelpers, ListTasks, OpenInDesktopApp, SendTask } from '../../helpers/application/helpers.js';
import { DesktopAppError } from '../../helpers/application/ports.js';
import type { StartQueue } from '../../helpers/application/start-queue.js';
import {
    BadRequest,
    keyFrom,
    projectFrom,
    pullRequestFrom,
    readJson,
    type RequestGuard,
    requireVillage,
    type Route,
    sendJson,
    sizeOf,
    text,
} from './http.js';

export interface HelperUseCases {
    queue: Pick<StartQueue, 'list' | 'room' | 'cancel'>;
    listHelpers: Pick<ListHelpers, 'execute'>;
    linkHelper: Pick<LinkHelper, 'execute'>;
    sendTask: Pick<SendTask, 'execute'>;
    openInDesktopApp: Pick<OpenInDesktopApp, 'execute'>;
    listTasks: Pick<ListTasks, 'execute'>;
}

const LINK = /^\/api\/sessions\/([a-zA-Z0-9_-]+)\/link$/;
const CANCEL = /^\/api\/queue\/([a-z0-9]+)\/cancel$/;

/** Helpers and tasks: what the page polls and the buttons in the details. */
export const helperRoutes =
    (helpers: HelperUseCases, guard: RequestGuard): Route =>
    async (req, res, url) => {
        const path = url.pathname;
        if (path === '/api/sessions') {
            const { running, history } = helpers.listHelpers.execute();
            const body: SessionsResponse = { sessions: running, history, queued: helpers.queue.list(), room: helpers.queue.room() };
            sendJson(res, 200, body);
            return true;
        }
        const link = path.match(LINK);
        if (link) {
            // POST /api/sessions/:id/link { key, project }: you move a helper to a work item or project, or to none.
            requireVillage(guard, req, 'Only the village itself can move helpers.');
            const body = (await readJson(req)) as Partial<LinkSessionRequest>;
            helpers.linkHelper.execute(link[1] ?? '', { key: keyFrom(body.key), project: projectFrom(body.project) });
            sendJson(res, 200, { ok: true } satisfies OkResponse);
            return true;
        }
        const cancel = path.match(CANCEL);
        if (cancel) {
            // POST /api/queue/:id/cancel: a helper waiting in line does not start after all.
            requireVillage(guard, req, 'Only the village itself can change the line.');
            if (!helpers.queue.cancel(cancel[1] ?? '')) throw new BadRequest(404, 'That helper is no longer in line.');
            sendJson(res, 200, { ok: true } satisfies OkResponse);
            return true;
        }
        if (path === '/api/tasks') {
            sendJson(res, 200, await helpers.listTasks.execute());
            return true;
        }
        if (path === '/api/tasks/send') {
            requireVillage(guard, req, 'Only the village itself can send tasks.');
            const body = (await readJson(req)) as Partial<SendTaskRequest>;
            const result: SendTaskResponse = await helpers.sendTask.execute({
                key: keyFrom(body.key),
                project: projectFrom(body.project),
                title: text(body.title, 40) || null,
                prompt: text(body.prompt),
                forceNew: Boolean(body.forceNew),
                pr: pullRequestFrom(body.pr),
                worktree: Boolean(body.worktree),
                size: sizeOf(body),
            });
            sendJson(res, 200, result);
            return true;
        }
        if (path === '/api/open-session') {
            // Only for session ids the hook recorded, so nothing else can make the server run commands.
            requireVillage(guard, req, 'Only the village itself can open sessions.');
            const id = text(((await readJson(req)) as Partial<OpenSessionRequest>).id, 100);
            let body: OpenSessionResponse;
            try {
                body = { ok: true, ...(await helpers.openInDesktopApp.execute(id)) };
            } catch (err) {
                if (!(err instanceof DesktopAppError)) throw err;
                sendJson(res, 500, { error: err.message, command: err.command } satisfies OpenSessionResponse);
                return true;
            }
            sendJson(res, 200, body);
            return true;
        }
        return false;
    };
