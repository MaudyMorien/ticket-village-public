import type { IncomingMessage, ServerResponse } from 'node:http';
import { HelperRequestError } from '../../helpers/application/ports.js';
import { BadRequest, type Route, sendJson } from './http.js';

/** Tries the routes in order; refusals become 4xx answers and anything else a 500 with the message. */
export const router =
    (routes: Route[]) =>
    async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        try {
            for (const route of routes) {
                if (await route(req, res, url)) return;
            }
            sendJson(res, 404, { error: 'Not found.' });
        } catch (err) {
            if (res.headersSent) {
                res.end();
                return;
            }
            if (err instanceof BadRequest) {
                sendJson(res, err.status, { error: err.message });
            } else if (err instanceof HelperRequestError) {
                sendJson(res, err.reason === 'notFound' ? 404 : 400, { error: err.message });
            } else {
                sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
            }
        }
    };
