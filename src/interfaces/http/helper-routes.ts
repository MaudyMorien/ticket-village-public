import { bundleName } from '../../work/domain/bundle.js';
import type {
    LinkSessionRequest,
    OkResponse,
    OpenSessionRequest,
    OpenSessionResponse,
    SendTaskRequest,
    SendTaskResponse,
    SessionsResponse,
} from '../../../contract/index.js';
import type { HandOver } from '../../helpers/application/hand-over.js';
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
    handOver: Pick<HandOver, 'request' | 'writing' | 'auto'>;
}

const LINK = /^\/api\/sessions\/([a-zA-Z0-9_-]+)\/link$/;
const HANDOVER = /^\/api\/sessions\/([a-zA-Z0-9_-]+)\/handover$/;
const CANCEL = /^\/api\/queue\/([a-z0-9]+)\/cancel$/;

/** Helpers and tasks: what the page polls and the buttons in the details. */
export const helperRoutes =
    (helpers: HelperUseCases, guard: RequestGuard): Route =>
    async (req, res, url) => {
        const path = url.pathname;
        if (path === '/api/sessions') {
            const { running, history } = helpers.listHelpers.execute();
            const writing = new Set(helpers.handOver.writing());
            const body: SessionsResponse = {
                sessions: running.map(s => ({ ...s, handingOver: writing.has(s.id), handsOverByItself: helpers.handOver.auto })),
                history,
                queued: helpers.queue.list(),
                room: helpers.queue.room(),
                autoHandover: helpers.handOver.auto,
            };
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
        const handover = path.match(HANDOVER);
        if (handover && req.method === 'POST') {
            // POST /api/sessions/:id/handover: the helper writes a handover, then a fresh one takes over (ADR 0030).
            requireVillage(guard, req, 'Only the village itself can hand over a helper.');
            await helpers.handOver.request(handover[1] ?? '');
            sendJson(res, 202, { ok: true } satisfies OkResponse);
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
                purpose: body.purpose === 'test' || body.purpose === 'research' ? body.purpose : null,
                bundle: bundleName(body.bundle),
                library: body.library === true,
                lab: body.lab === true,
                labelGroup: typeof body.labelGroup === 'string' && body.labelGroup.trim() ? body.labelGroup.trim().slice(0, 40) : null,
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
