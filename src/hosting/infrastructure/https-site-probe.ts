import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import type { TLSSocket } from 'node:tls';
import type { SiteProbe } from '../application/check-sites.js';
import type { SiteAnswer } from '../domain/site.js';

const TIMEOUT = 20000;

/**
 * Asks a site for its front page without following redirects, and reads its certificate on the way. The
 * certificate is read even when a browser would refuse it, so an expired one shows as expired, not as down.
 */
export class HttpsSiteProbe implements SiteProbe {
    answer(url: string): Promise<SiteAnswer> {
        return new Promise(resolve => {
            const started = Date.now();
            const none: SiteAnswer = { status: null, ms: null, certValidTo: null, certError: null };
            let target: URL;
            try {
                target = new URL(url);
            } catch {
                resolve(none);
                return;
            }
            const secure = target.protocol === 'https:';
            const req = (secure ? httpsRequest : httpRequest)(
                target,
                { method: 'GET', timeout: TIMEOUT, ...(secure ? { rejectUnauthorized: false } : {}) },
                res => {
                    const socket = res.socket as TLSSocket;
                    const cert = secure ? socket.getPeerCertificate?.() : null;
                    resolve({
                        status: res.statusCode ?? null,
                        ms: Date.now() - started,
                        certValidTo: cert?.valid_to ? new Date(cert.valid_to).toISOString() : null,
                        certError: secure && !socket.authorized ? String(socket.authorizationError ?? 'not trusted') : null,
                    });
                    res.resume();
                    req.destroy();
                },
            );
            req.on('timeout', () => req.destroy());
            req.on('error', () => resolve(none));
            req.end();
        });
    }
}
