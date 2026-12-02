import type { IncomingMessage, ServerResponse } from 'node:http';
import type { TerminalSize } from '../../helpers/application/ports.js';
import { type IssueKey, parseIssueKey } from '../../shared-kernel/issue-key.js';
import { parseProjectId, type ProjectId } from '../../shared-kernel/project-id.js';
import type { PullRequestRef } from '../../shared-kernel/pull-request-ref.js';

/** A route handles a request and says so, or leaves it to the next one. */
export type Route = (req: IncomingMessage, res: ServerResponse, url: URL) => Promise<boolean>;

/** Anything that starts or types into a process must come from the village page itself. */
export interface RequestGuard {
    fromVillage(req: IncomingMessage): boolean;
}

/** A request the route refuses, with the status code to answer. */
export class BadRequest extends Error {
    readonly status: number;

    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

const MAX_BODY = 64000;

export function sendJson(res: ServerResponse, code: number, body: unknown): void {
    res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
}

function readBody(req: IncomingMessage): Promise<string> {
    return new Promise((resolve, reject) => {
        let data = '';
        req.on('data', (chunk: Buffer) => {
            data += chunk.toString();
            if (data.length > MAX_BODY) reject(new BadRequest(413, 'Body too large.'));
        });
        req.on('end', () => resolve(data));
        req.on('error', reject);
    });
}

/** A JSON request body as a plain object; anything else becomes an empty object. */
export async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
    const body = await readBody(req);
    if (!body) return {};
    let parsed: unknown;
    try {
        parsed = JSON.parse(body);
    } catch {
        throw new BadRequest(400, 'Send JSON.');
    }
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
}

/** A string from a request body, cut to a sane length; anything else becomes ''. */
export const text = (value: unknown, max = 2000): string => (typeof value === 'string' ? value.slice(0, max) : '');

export const sizeOf = (body: { cols?: unknown; rows?: unknown }): TerminalSize => ({
    cols: Number(body.cols) || 120,
    rows: Number(body.rows) || 32,
});

/** An issue key from a request body: null when there is none. Refuses anything that is not a key. */
export function keyFrom(value: unknown): IssueKey | null {
    if (!value) return null;
    const key = parseIssueKey(text(value, 40));
    if (!key) throw new BadRequest(400, 'That is not an issue key.');
    return key;
}

/** A private project's id from a request, or null; anything else is a bad request. */
export function projectFrom(value: unknown): ProjectId | null {
    if (!value) return null;
    const project = parseProjectId(text(value, 60));
    if (!project) throw new BadRequest(400, 'That is not a project id.');
    return project;
}

/** A pull request from a request body: `{ repo: 'owner/name', num }`, or null when there is none. */
export function pullRequestFrom(value: unknown): PullRequestRef | null {
    if (!value || typeof value !== 'object') return null;
    const { repo, num } = value as { repo?: unknown; num?: unknown };
    const name = text(repo, 200);
    if (!/^[\w.-]+\/[\w.-]+$/.test(name) || !Number.isInteger(num) || (num as number) <= 0) {
        throw new BadRequest(400, 'That is not a pull request.');
    }
    return { repo: name, num: num as number };
}

/** Refuses a request that does not come from the village page. */
export function requireVillage(guard: RequestGuard, req: IncomingMessage, refusal: string): void {
    if (!guard.fromVillage(req)) throw new BadRequest(403, refusal);
}

/** Only allows POSTs whose Origin is the village itself. */
export const originGuard = (origins: string[]): RequestGuard => ({
    fromVillage: req => req.method === 'POST' && origins.includes(req.headers.origin ?? ''),
});
