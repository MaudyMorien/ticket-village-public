import { createHash, createSign, type KeyObject } from 'node:crypto';
import type { CloudServers } from '../application/check-servers.js';
import type { PowerAction, ServerInfo } from '../domain/server.js';

type Fetch = typeof globalThis.fetch;

/** An Oracle Cloud API key: who you are, and the private key whose public half is added to your user. */
export interface OciSettings {
    tenancy: string;
    user: string;
    fingerprint: string;
    /** The private key, PEM. */
    key: string | KeyObject;
    /** Such as eu-amsterdam-1. */
    region: string;
}

const TIMEOUT = 20000;
/** One value per this many minutes: a week is about two thousand values, well within what the API gives at once. */
const STEP_MINUTES = 5;

/**
 * Reads instances and their metrics from Oracle Cloud's REST API, and restarts or starts an instance (ADR 0027);
 * it changes nothing else. Requests are signed with your API key as Oracle describes (HTTP signatures with
 * rsa-sha256), so no Oracle SDK is needed.
 */
export class OciCloudServers implements CloudServers {
    private readonly settings: OciSettings;
    private readonly fetch: Fetch;

    constructor(settings: OciSettings, fetch: Fetch = globalThis.fetch) {
        this.settings = settings;
        this.fetch = fetch;
    }

    async info(id: string): Promise<ServerInfo> {
        const body = await this.call<{ displayName?: string; lifecycleState?: string; shape?: string; compartmentId?: string }>(
            'GET',
            `https://iaas.${this.settings.region}.oraclecloud.com/20160918/instances/${encodeURIComponent(id)}`,
        );
        return {
            name: body.displayName ?? '',
            state: body.lifecycleState ?? 'UNKNOWN',
            shape: body.shape ?? '',
            compartmentId: body.compartmentId ?? '',
        };
    }

    async usage(id: string, compartmentId: string, from: Date, to: Date): Promise<{ cpu: number[]; memory: number[] }> {
        const [cpu, memory] = await Promise.all(
            ['CpuUtilization', 'MemoryUtilization'].map(metric => this.metric(metric, id, compartmentId, from, to)),
        );
        return { cpu: cpu ?? [], memory: memory ?? [] };
    }

    async power(id: string, action: PowerAction): Promise<void> {
        // SOFTRESET shuts the server down gracefully and starts it again.
        const oci = action === 'restart' ? 'SOFTRESET' : 'START';
        await this.call(
            'POST',
            `https://iaas.${this.settings.region}.oraclecloud.com/20160918/instances/${encodeURIComponent(id)}?action=${oci}`,
            '',
        );
    }

    private async metric(metric: string, id: string, compartmentId: string, from: Date, to: Date): Promise<number[]> {
        const url = `https://telemetry.${this.settings.region}.oraclecloud.com/20180401/metrics/actions/summarizeMetricsData?compartmentId=${encodeURIComponent(compartmentId)}`;
        const series = await this.call<{ aggregatedDatapoints?: { value?: number }[] }[]>('POST', url, {
            namespace: 'oci_computeagent',
            query: `${metric}[${STEP_MINUTES}m]{resourceId = "${id}"}.mean()`,
            startTime: from.toISOString(),
            endTime: to.toISOString(),
        });
        return series.flatMap(s => (s.aggregatedDatapoints ?? []).flatMap(p => (typeof p.value === 'number' ? [p.value] : [])));
    }

    private async call<T>(method: 'GET' | 'POST', url: string, body?: unknown): Promise<T> {
        // A string is sent as it is: an action without details has an empty body.
        const text = body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body);
        const headers = signedHeaders(this.settings, method, new URL(url), text, new Date());
        const res = await this.fetch(url, {
            method,
            headers,
            ...(text !== undefined ? { body: text } : {}),
            signal: AbortSignal.timeout(TIMEOUT),
        });
        if (!res.ok) {
            const detail = (await res.json().catch(() => null)) as { message?: string } | null;
            throw new Error(`Oracle Cloud answered ${res.status}${detail?.message ? `: ${detail.message}` : ''}`);
        }
        return (await res.json()) as T;
    }
}

/**
 * The headers of a signed Oracle Cloud request: date, host, and for a body its type, length and hash, with an
 * Authorization header that signs them (Oracle's "request signatures", draft-cavage HTTP signatures).
 */
export function signedHeaders(
    settings: OciSettings,
    method: 'GET' | 'POST',
    url: URL,
    body: string | undefined,
    now: Date,
): Record<string, string> {
    const headers: Record<string, string> = { date: now.toUTCString(), host: url.host };
    const signed = ['date', '(request-target)', 'host'];
    if (body !== undefined) {
        headers['content-type'] = 'application/json';
        headers['content-length'] = String(Buffer.byteLength(body));
        headers['x-content-sha256'] = createHash('sha256').update(body).digest('base64');
        signed.push('content-length', 'content-type', 'x-content-sha256');
    }
    const target = `${method.toLowerCase()} ${url.pathname}${url.search}`;
    const signingString = signed.map(name => `${name}: ${name === '(request-target)' ? target : headers[name]}`).join('\n');
    const signature = createSign('RSA-SHA256').update(signingString).sign(settings.key, 'base64');
    const keyId = `${settings.tenancy}/${settings.user}/${settings.fingerprint}`;
    headers.authorization = `Signature version="1",keyId="${keyId}",algorithm="rsa-sha256",headers="${signed.join(' ')}",signature="${signature}"`;
    return headers;
}
