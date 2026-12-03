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
 * Every attempt is written to the log, so you can look back on when a server was restarted.
 */
export const hostingRoutes =
    (power: PowerPort | null, guard: RequestGuard, log: (line: string) => void): Route =>
    async (req, res, url) => {
        const match = POWER.exec(url.pathname);
        if (!match || req.method !== 'POST') return false;
        requireVillage(guard, req, 'Only the village itself can restart a server.');
        if (!power) {
            sendJson(res, 404, { error: 'Oracle Cloud is not set up: fill in OCI_* in .env.' });
            return true;
        }
        const project = match[1]!;
        const result = await power.execute(project);
        if (!result.ok) {
            log(`Server of ${project}: not restarted or started (${result.status}): ${result.error}`);
            sendJson(res, result.status, { error: result.error });
        } else {
            log(`Server of ${project}: ${result.action === 'restart' ? 'restarting' : 'starting'} ${result.name}.`);
            sendJson(res, 202, { action: result.action, name: result.name } satisfies PowerServerResponse);
        }
        return true;
    };
