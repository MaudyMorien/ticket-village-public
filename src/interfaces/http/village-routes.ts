import type { Standup, World } from '../../../contract/index.js';
import { type Route, sendJson } from './http.js';

type ReadModel<T> = { execute(options: { fresh: boolean }): Promise<T> };

/**
 * GET /api/world: the village read model; GET /api/standup: the stand-up for the clock tower.
 * Both are kept for a minute; `?fresh=1` skips that.
 */
export const villageRoutes =
    (village: ReadModel<World>, standup: ReadModel<Standup>): Route =>
    async (_req, res, url) => {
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
