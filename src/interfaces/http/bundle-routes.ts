import type { BundleRequest, BundlesResponse } from '../../../contract/index.js';
import type { BundleIssues } from '../../work/application/bundle-issues.js';
import { bundleName } from '../../work/domain/bundle.js';
import { BadRequest, keyFrom, readJson, type RequestGuard, requireVillage, type Route, sendJson } from './http.js';

/**
 * GET /api/bundles: your bundles of issues (ADR 0064).
 * POST /api/bundles { name, key, in }: puts an issue in a bundle or takes it out, and answers with all bundles.
 */
export const bundleRoutes =
    (bundles: Pick<BundleIssues, 'list' | 'put'>, guard: RequestGuard): Route =>
    async (req, res, url) => {
        if (url.pathname !== '/api/bundles') return false;
        if (req.method === 'GET') {
            sendJson(res, 200, { bundles: bundles.list() } satisfies BundlesResponse);
            return true;
        }
        if (req.method !== 'POST') return false;
        requireVillage(guard, req, 'Only the village itself can change a bundle.');
        const body = (await readJson(req)) as Partial<BundleRequest>;
        const name = bundleName(body.name);
        if (!name) throw new BadRequest(400, 'Give the bundle a name of at most 40 characters.');
        const key = keyFrom(typeof body.key === 'string' ? body.key : '');
        if (!key) throw new BadRequest(400, 'Not an issue key.');
        sendJson(res, 200, { bundles: bundles.put(name, key, body.in === true) } satisfies BundlesResponse);
        return true;
    };
