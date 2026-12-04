import type { OkResponse, Standup, World } from '../../../contract/index.js';
import type { AskTester } from '../../work/application/tester-asks.js';
import { BadRequest, keyFrom, readJson, type RequestGuard, requireVillage, type Route, sendJson } from './http.js';

type ReadModel<T> = { execute(options: { fresh: boolean }): Promise<T> };

const TESTER = /^\/api\/issues\/([^/]+)\/tester$/;

/**
 * GET /api/world: the village read model; GET /api/standup: the stand-up for the clock tower.
 * Both are kept for a minute; `?fresh=1` skips that.
 * POST /api/issues/:key/tester { asked }: you asked the tester of an issue in Testing, or take it back (ADR 0036).
 */
export const villageRoutes =
    (
        village: ReadModel<World>,
        standup: ReadModel<Standup>,
        askTester: Pick<AskTester, 'execute'> | null = null,
        guard?: RequestGuard,
    ): Route =>
    async (req, res, url) => {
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
