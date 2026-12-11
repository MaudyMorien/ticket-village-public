import type { SweepRequest, SweeperStatus } from '../../../contract/index.js';
import { BadRequest, readJson, type RequestGuard, requireVillage, type Route, sendJson } from './http.js';

interface SweeperPort {
    status(): SweeperStatus;
    sweep(paths: string[]): boolean;
}

/**
 * GET /api/sweeper: the worktrees that can go (ADR 0060). POST /api/sweeper/sweep: remove the ones in the
 * body in the background, each looked at once more first; 409 while the last sweep goes on.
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
            const paths = Array.isArray(body.paths) ? body.paths.filter((p): p is string => typeof p === 'string' && p.length < 1000) : [];
            if (!paths.length || paths.length > 200) throw new BadRequest(400, 'Tick one worktree or more.');
            if (!sweeper.sweep(paths)) {
                sendJson(res, 409, { error: 'The sweeper is still busy with the last ones.' });
                return true;
            }
            sendJson(res, 202, sweeper.status());
            return true;
        }
        return false;
    };
