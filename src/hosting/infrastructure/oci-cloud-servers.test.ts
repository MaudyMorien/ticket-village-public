import assert from 'node:assert/strict';
import { createHash, createVerify, generateKeyPairSync } from 'node:crypto';
import { describe, it } from 'node:test';
import { OciCloudServers, signedHeaders } from './oci-cloud-servers.js';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const settings = {
    tenancy: 'ocid1.tenancy.oc1..t',
    user: 'ocid1.user.oc1..u',
    fingerprint: 'aa:bb',
    key: privateKey,
    region: 'eu-amsterdam-1',
};
const NOW = new Date('2026-12-02T12:00:00Z');

/** The signed headers and signature of an Authorization header. */
const parse = (authorization: string): Record<string, string> =>
    Object.fromEntries([...authorization.matchAll(/(\w+)="([^"]*)"/g)].map(m => [m[1]!, m[2]!]));

describe('signedHeaders', () => {
    it('signs a GET with date, request target and host', () => {
        const url = new URL('https://iaas.eu-amsterdam-1.oraclecloud.com/20160918/instances/ocid1.instance.x');
        const headers = signedHeaders(settings, 'GET', url, undefined, NOW);
        const auth = parse(headers.authorization!);
        assert.equal(auth.keyId, 'ocid1.tenancy.oc1..t/ocid1.user.oc1..u/aa:bb');
        assert.equal(auth.algorithm, 'rsa-sha256');
        assert.equal(auth.headers, 'date (request-target) host');
        const signingString = [
            'date: Wed, 02 Dec 2026 12:00:00 GMT',
            '(request-target): get /20160918/instances/ocid1.instance.x',
            'host: iaas.eu-amsterdam-1.oraclecloud.com',
        ].join('\n');
        assert.ok(createVerify('RSA-SHA256').update(signingString).verify(publicKey, auth.signature!, 'base64'));
    });

    it('also signs the body of a POST, with the query in the request target', () => {
        const url = new URL(
            'https://telemetry.eu-amsterdam-1.oraclecloud.com/20180401/metrics/actions/summarizeMetricsData?compartmentId=c',
        );
        const body = '{"a":1}';
        const headers = signedHeaders(settings, 'POST', url, body, NOW);
        const auth = parse(headers.authorization!);
        assert.equal(auth.headers, 'date (request-target) host content-length content-type x-content-sha256');
        assert.equal(headers['x-content-sha256'], createHash('sha256').update(body).digest('base64'));
        const signingString = [
            'date: Wed, 02 Dec 2026 12:00:00 GMT',
            '(request-target): post /20180401/metrics/actions/summarizeMetricsData?compartmentId=c',
            'host: telemetry.eu-amsterdam-1.oraclecloud.com',
            'content-length: 7',
            'content-type: application/json',
            `x-content-sha256: ${headers['x-content-sha256']}`,
        ].join('\n');
        assert.ok(createVerify('RSA-SHA256').update(signingString).verify(publicKey, auth.signature!, 'base64'));
    });
});

describe('OciCloudServers', () => {
    it('reads the instance and its CPU and memory metrics', async () => {
        const calls: { url: string; body: string | undefined }[] = [];
        const fetch = (async (url: string, init: RequestInit) => {
            calls.push({ url, body: init.body as string | undefined });
            const json = url.includes('/instances/')
                ? { displayName: 'oracle', lifecycleState: 'RUNNING', shape: 'VM.Standard.A1.Flex', compartmentId: 'ocid1.tenancy.x' }
                : [{ aggregatedDatapoints: [{ value: 1.5 }, { value: 2.5 }] }];
            return new Response(JSON.stringify(json), { status: 200 });
        }) as typeof globalThis.fetch;
        const cloud = new OciCloudServers(settings, fetch);
        assert.deepEqual(await cloud.info('ocid1.instance.x'), {
            name: 'oracle',
            state: 'RUNNING',
            shape: 'VM.Standard.A1.Flex',
            compartmentId: 'ocid1.tenancy.x',
        });
        const usage = await cloud.usage('ocid1.instance.x', 'ocid1.tenancy.x', new Date('2026-11-25T12:00:00Z'), NOW);
        assert.deepEqual(usage, { cpu: [1.5, 2.5], memory: [1.5, 2.5] });
        assert.equal(calls[0]?.url, 'https://iaas.eu-amsterdam-1.oraclecloud.com/20160918/instances/ocid1.instance.x');
        assert.match(
            calls[1]?.url ?? '',
            /^https:\/\/telemetry\.eu-amsterdam-1\.oraclecloud\.com\/20180401\/metrics\/actions\/summarizeMetricsData\?compartmentId=ocid1\.tenancy\.x$/,
        );
        assert.equal(JSON.parse(calls[1]?.body ?? '{}').query, 'CpuUtilization[5m]{resourceId = "ocid1.instance.x"}.mean()');
    });

    it('restarts gracefully and starts, with an empty signed body', async () => {
        const calls: { url: string; body: unknown; auth: string }[] = [];
        const fetch = (async (url: string, init: RequestInit) => {
            calls.push({ url, body: init.body, auth: (init.headers as Record<string, string>).authorization ?? '' });
            return new Response('{}', { status: 200 });
        }) as typeof globalThis.fetch;
        const cloud = new OciCloudServers(settings, fetch);
        await cloud.power('ocid1.instance.x', 'restart');
        await cloud.power('ocid1.instance.x', 'start');
        assert.deepEqual(
            calls.map(c => c.url.split('?')[1]),
            ['action=SOFTRESET', 'action=START'],
        );
        assert.equal(calls[0]?.body, '');
        assert.match(calls[0]?.auth ?? '', /headers="date \(request-target\) host content-length content-type x-content-sha256"/);
    });

    it('fails with what Oracle said', async () => {
        const fetch = (async () =>
            new Response(JSON.stringify({ code: 'NotAuthenticated', message: 'Bad key' }), { status: 401 })) as typeof globalThis.fetch;
        await assert.rejects(new OciCloudServers(settings, fetch).info('x'), /Oracle Cloud answered 401: Bad key/);
    });
});
