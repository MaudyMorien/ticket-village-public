import type { VpnState } from '../domain/vpn.js';

/** Port: asks this computer how it would reach acceptance. Null when it cannot tell. */
export interface VpnProbe {
    check(): Promise<VpnState | null>;
}

/** Whether the VPN to acceptance is on: the watchtower's light. Never throws. */
export class CheckVpn {
    private readonly probe: VpnProbe;

    constructor(probe: VpnProbe) {
        this.probe = probe;
    }

    async execute(): Promise<VpnState | null> {
        try {
            return await this.probe.check();
        } catch {
            return null;
        }
    }
}
