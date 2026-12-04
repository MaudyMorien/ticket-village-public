import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import type { Route } from './http.js';

const TYPES: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.map': 'application/json',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.webmanifest': 'application/manifest+json',
};

/** The page: compiled client modules under /js/, everything else from public/. Never outside those folders. */
export const staticFiles =
    ({ publicDir, clientDir }: { publicDir: string; clientDir: string }): Route =>
    async (req, res, url) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return false;
        const path = url.pathname;
        const [base, rel] = path.startsWith('/js/') ? [clientDir, path.slice(3)] : [publicDir, path === '/' ? '/index.html' : path];
        const file = join(base, normalize(rel));
        if (!file.startsWith(base + sep)) {
            res.writeHead(403);
            res.end();
            return true;
        }
        let body: Buffer;
        try {
            body = await readFile(file);
        } catch (err) {
            const code = (err as NodeJS.ErrnoException).code;
            if (code !== 'ENOENT' && code !== 'EISDIR') throw err;
            res.writeHead(404);
            res.end('Not found');
            return true;
        }
        res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
        res.end(body);
        return true;
    };
