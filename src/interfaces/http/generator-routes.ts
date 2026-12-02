import type { GeneratorStatus, WakeRequest } from '../../../contract/index.js';
import { BadRequest, readJson, type RequestGuard, requireVillage, type Route, sendJson, text } from './http.js';

interface GeneratorPort {
    status(): Promise<GeneratorStatus>;
    wake(names: string[] | null): boolean;
}

/**
 * GET /api/generator: how the docker environments are doing. POST /api/generator/wake: restart them all,
 * or the one named in the body, in the background; 409 while a wake-up is going on.
 */
export const generatorRoutes =
    (generator: GeneratorPort, guard: RequestGuard): Route =>
    async (req, res, url) => {
        if (url.pathname === '/api/generator' && req.method === 'GET') {
            sendJson(res, 200, await generator.status());
            return true;
        }
        if (url.pathname === '/api/generator/wake' && req.method === 'POST') {
            requireVillage(guard, req, 'Only the village itself can wake it up.');
            const body = (await readJson(req)) as Partial<WakeRequest>;
            const name = text(body.name, 100);
            if (body.name !== undefined && body.name !== null && !name) throw new BadRequest(400, 'That is not an environment.');
            if (!generator.wake(name ? [name] : null)) {
                sendJson(res, 409, { error: 'The village is waking up already, or that environment is unknown.' });
                return true;
            }
            sendJson(res, 202, await generator.status());
            return true;
        }
        return false;
    };
