import { execFile } from 'node:child_process';
import type { VpnProbe } from '../application/check-vpn.js';
import { type VpnState, vpnFromRoute } from '../domain/vpn.js';

/**
 * Asks the routing table of this computer which interface would carry traffic to the acceptance host.
 * Nothing is sent to acceptance itself, so it is quick and works with any VPN app.
 */
export class RouteVpnProbe implements VpnProbe {
    private readonly host: string;

    constructor(host: string) {
        this.host = host;
    }

    check(): Promise<VpnState | null> {
        const [cmd, args] = process.platform === 'darwin' ? ['route', ['-n', 'get', this.host]] : ['ip', ['route', 'get', this.host]];
        return new Promise(resolve => {
            execFile(cmd, args as string[], { timeout: 3000 }, (err, stdout, stderr) => {
                // Without the command we cannot tell; without a route the VPN is off.
                if (err && (err as NodeJS.ErrnoException).code === 'ENOENT') resolve(null);
                else resolve(vpnFromRoute(`${stdout}\n${stderr}`));
            });
        });
    }
}
