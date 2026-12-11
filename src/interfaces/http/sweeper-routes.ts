import type { SweepRequest, SweeperStatus } from '../../../contract/index.js';
import { BadRequest, readJson, type RequestGuard, requireVillage, type Route, sendJson } from './http.js';

interface SweeperPort {
    status(): SweeperStatus;
    sweep(order: { paths: string[]; containers: string[]; images: string[]; buildCache: boolean }): boolean;
}

const strings = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.length > 0 && item.length < 1000) : [];

/**
 * GET /api/sweeper: the worktrees that can go (ADR 0060). POST /api/sweeper/sweep: remove the worktrees,
 * containers, images and build cache in the body in the background, each looked at once more first; 409 while the last sweep goes on.
 */
export const sweeperRoutes =
    (sweeper: SweeperPort, guard: RequestGuard): Route =>
    async (req, res, url) => {
        if (url.pathname === '/api/sweeper' && req.method === 'GET') {
            sendJson(res, 200, sweeper.status());
            return true;
        }
        if (url.pathname === '/api/sweeper/sweep' && req.method === 'POST') {
            requireVillage(guard, req, 'Only the village itself can sweep.');
            const body = (await readJson(req)) as Partial<SweepRequest>;
            const order = {
                paths: strings(body.paths),
                containers: strings(body.containers),
                images: strings(body.images),
                buildCache: body.buildCache === true,
            };
            const count = order.paths.length + order.containers.length + order.images.length + (order.buildCache ? 1 : 0);
            if (!count || count > 500) throw new BadRequest(400, 'Tick one thing or more.');
            if (!sweeper.sweep(order)) {
                sendJson(res, 409, { error: 'The sweeper is still busy with the last ones.' });
                return true;
            }
            sendJson(res, 202, sweeper.status());
            return true;
        }
        return false;
    };
