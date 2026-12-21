import type {
    CommentResponse,
    IssueDescriptionResponse,
    IssueType,
    NewIssueResponse,
    OkResponse,
    Standup,
    World,
} from '../../../contract/index.js';
import type { CommentOnWorkItem } from '../../work/application/comment-on-work-item.js';
import type { CreateWorkItem } from '../../work/application/create-work-item.js';
import type { DescribeWorkItem } from '../../work/application/describe-work-item.js';
import type { OrderLabelGroup } from '../../work/application/order-label-group.js';
import { MOVABLE_STAGES, type MoveWorkItem } from '../../work/application/move-work-item.js';
import type { AskTester } from '../../work/application/tester-asks.js';
import { BadRequest, keyFrom, readJson, type RequestGuard, requireVillage, type Route, sendJson } from './http.js';

const TYPES: readonly IssueType[] = ['story', 'bug', 'spike'];

type ReadModel<T> = { execute(options: { fresh: boolean }): Promise<T> };

const TESTER = /^\/api\/issues\/([^/]+)\/tester$/;
const STAGE = /^\/api\/issues\/([^/]+)\/stage$/;
const COMMENTS = /^\/api\/issues\/([^/]+)\/comments$/;
const COMMENT = /^\/api\/issues\/([^/]+)\/comments\/([^/]+)$/;
const LABEL_ORDER = /^\/api\/labels\/([^/]+)\/order$/;
const DESCRIPTION = /^\/api\/issues\/([^/]+)\/description$/;

/**
 * GET /api/world: the village read model; GET /api/standup: the stand-up for the clock tower.
 * Both are kept for a minute; `?fresh=1` skips that.
 * POST /api/issues/:key/tester { asked }: you asked the tester of an issue in Testing, or take it back (ADR 0036).
 * POST /api/issues { type, title, description }: the mayor puts a new issue up for grabs (ADR 0045).
 * POST /api/issues/:key/stage { to }: one of your issues to its next stage by hand (ADR 0046).
 * POST /api/issues/:key/comments { text }: a helper places a comment you agreed to, in your name (ADR 0053).
 * POST /api/issues/:key/comments/:id { text }: a helper rewrites one of your comments (ADR 0057).
 * GET /api/issues/:key/description: what an issue is about, as plain text (ADR 0069).
 * POST /api/labels/:label/order { keys }: a helper sets the order of a label group you agreed with (ADR 0073).
 */
export const villageRoutes =
    (
        village: ReadModel<World>,
        standup: ReadModel<Standup>,
        askTester: Pick<AskTester, 'execute'> | null = null,
        guard?: RequestGuard,
        createWorkItem: Pick<CreateWorkItem, 'execute'> | null = null,
        moveWorkItem: Pick<MoveWorkItem, 'execute'> | null = null,
        commentOnWorkItem: Pick<CommentOnWorkItem, 'execute' | 'edit'> | null = null,
        describeWorkItem: Pick<DescribeWorkItem, 'execute'> | null = null,
        orderLabelGroup: Pick<OrderLabelGroup, 'execute'> | null = null,
    ): Route =>
    async (req, res, url) => {
        const labelOrder = url.pathname.match(LABEL_ORDER);
        if (labelOrder && req.method === 'POST' && orderLabelGroup && guard) {
            requireVillage(guard, req, 'Send the village as Origin to set an order.');
            const body = await readJson(req);
            if (!Array.isArray(body.keys) || body.keys.some(k => typeof k !== 'string')) {
                throw new BadRequest(400, 'Send the issue keys as a list, first to last.');
            }
            try {
                orderLabelGroup.execute(decodeURIComponent(labelOrder[1] ?? ''), body.keys as string[]);
            } catch (err) {
                if (err instanceof RangeError) throw new BadRequest(400, err.message);
                throw err;
            }
            sendJson(res, 200, { ok: true } satisfies OkResponse);
            return true;
        }
        const description = url.pathname.match(DESCRIPTION);
        if (description && req.method === 'GET' && describeWorkItem) {
            const key = keyFrom(decodeURIComponent(description[1] ?? ''));
            if (!key) throw new BadRequest(400, 'Not an issue key.');
            let text: string;
            try {
                text = await describeWorkItem.execute(key);
            } catch (err) {
                throw new BadRequest(502, err instanceof Error ? err.message : String(err));
            }
            sendJson(res, 200, { text } satisfies IssueDescriptionResponse);
            return true;
        }
        const comments = url.pathname.match(COMMENTS);
        if (comments && req.method === 'POST' && commentOnWorkItem && guard) {
            requireVillage(guard, req, 'Send the village as Origin to place a comment.');
            const key = keyFrom(decodeURIComponent(comments[1] ?? ''));
            if (!key) throw new BadRequest(400, 'Not an issue key.');
            const body = await readJson(req);
            if (typeof body.text !== 'string') throw new BadRequest(400, 'Send the comment as text.');
            let id: string;
            try {
                id = await commentOnWorkItem.execute(key, body.text);
            } catch (err) {
                if (err instanceof RangeError) throw new BadRequest(400, err.message);
                throw new BadRequest(502, err instanceof Error ? err.message : String(err));
            }
            sendJson(res, 201, { ok: true, id } satisfies CommentResponse);
            return true;
        }
        const comment = url.pathname.match(COMMENT);
        if (comment && req.method === 'POST' && commentOnWorkItem && guard) {
            requireVillage(guard, req, 'Send the village as Origin to change a comment.');
            const key = keyFrom(decodeURIComponent(comment[1] ?? ''));
            if (!key) throw new BadRequest(400, 'Not an issue key.');
            const body = await readJson(req);
            if (typeof body.text !== 'string') throw new BadRequest(400, 'Send the comment as text.');
            try {
                await commentOnWorkItem.edit(key, decodeURIComponent(comment[2] ?? ''), body.text);
            } catch (err) {
                if (err instanceof RangeError) throw new BadRequest(400, err.message);
                throw new BadRequest(502, err instanceof Error ? err.message : String(err));
            }
            sendJson(res, 200, { ok: true } satisfies OkResponse);
            return true;
        }
        const stage = url.pathname.match(STAGE);
        if (stage && req.method === 'POST' && moveWorkItem && guard) {
            requireVillage(guard, req, 'Only the village itself can move an issue.');
            const key = keyFrom(decodeURIComponent(stage[1] ?? ''));
            if (!key) throw new BadRequest(400, 'Not an issue key.');
            const body = await readJson(req);
            const to = MOVABLE_STAGES.find(s => s === body.to);
            if (!to) throw new BadRequest(400, 'An issue can be moved to In progress, Testing or Staging.');
            try {
                await moveWorkItem.execute(key, to);
            } catch (err) {
                throw new BadRequest(502, err instanceof Error ? err.message : String(err));
            }
            sendJson(res, 200, { ok: true } satisfies OkResponse);
            return true;
        }
        if (url.pathname === '/api/issues' && req.method === 'POST' && createWorkItem && guard) {
            requireVillage(guard, req, 'Only the village itself can make an issue.');
            const body = await readJson(req);
            const type = TYPES.find(t => t === body.type);
            if (!type) throw new BadRequest(400, 'Say whether it is a story, a bug or a spike.');
            if (typeof body.title !== 'string' || (body.description !== undefined && typeof body.description !== 'string')) {
                throw new BadRequest(400, 'Send a title and a description as text.');
            }
            let key: string;
            try {
                key = await createWorkItem.execute({
                    type,
                    title: body.title,
                    description: (body.description as string | undefined) ?? '',
                });
            } catch (err) {
                if (err instanceof RangeError) throw new BadRequest(400, err.message);
                throw new BadRequest(502, err instanceof Error ? err.message : String(err));
            }
            sendJson(res, 201, { key } satisfies NewIssueResponse);
            return true;
        }
        const tester = url.pathname.match(TESTER);
        if (tester && req.method === 'POST' && askTester && guard) {
            requireVillage(guard, req, 'Only the village itself can mark a tester as asked.');
            const key = keyFrom(decodeURIComponent(tester[1] ?? ''));
            if (!key) throw new BadRequest(400, 'Not an issue key.');
            const body = await readJson(req);
            askTester.execute(key, body.asked === true);
            sendJson(res, 200, { ok: true } satisfies OkResponse);
            return true;
        }
        const fresh = url.searchParams.has('fresh');
        if (url.pathname === '/api/world') {
            sendJson(res, 200, await village.execute({ fresh }));
            return true;
        }
        if (url.pathname === '/api/standup') {
            sendJson(res, 200, await standup.execute({ fresh }));
            return true;
        }
        return false;
    };
