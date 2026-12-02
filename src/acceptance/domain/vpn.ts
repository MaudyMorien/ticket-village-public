/** Whether acceptance is reached through a VPN tunnel, and which one. Null `via` when it is not. */
export interface VpnState {
    up: boolean;
    via: string | null;
}

// Tunnel interfaces as macOS and Linux name them: utun (most VPN apps, WireGuard), ppp, ipsec, tun/tap, wg.
const TUNNEL = /^(utun|ppp|ipsec|tun|tap|wg)\d*$/;

/**
 * Reads the interface from `route -n get <host>` (macOS) or `ip route get <host>` (Linux): through a tunnel
 * means the VPN is on; the wifi or no route at all means it is off.
 */
export function vpnFromRoute(output: string): VpnState {
    const iface = output.match(/interface:\s*(\S+)/)?.[1] ?? output.match(/\bdev\s+(\S+)/)?.[1] ?? null;
    return iface && TUNNEL.test(iface) ? { up: true, via: iface } : { up: false, via: null };
}
