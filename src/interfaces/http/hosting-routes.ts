import type { PowerServerResponse } from '../../../contract/index.js';
import type { PowerResult } from '../../hosting/application/power-server.js';
import { type RequestGuard, requireVillage, type Route, sendJson } from './http.js';

interface PowerPort {
    execute(project: string): Promise<PowerResult>;
}

const POWER = /^\/api\/projects\/([\w-]{1,80})\/server\/power$/;

/**
 * POST /api/projects/:id/server/power: restarts the project's server, or starts it when it is stopped
 * (ADR 0027). Only from the village itself; 404 without a cloud or a server, 409 while it changes state.
 */
export const hostingRoutes =
    (power: PowerPort | null, guard: RequestGuard): Route =>
    async (req, res, url) => {
        const match = POWER.exec(url.pathname);
        if (!match || req.method !== 'POST') return false;
        requireVillage(guard, req, 'Only the village itself can restart a server.');
        if (!power) {
            sendJson(res, 404, { error: 'Oracle Cloud is not set up: fill in OCI_* in .env.' });
            return true;
        }
        const result = await power.execute(match[1]!);
        if (!result.ok) sendJson(res, result.status, { error: result.error });
        else sendJson(res, 202, { action: result.action, name: result.name } satisfies PowerServerResponse);
        return true;
    };
