import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { vpnFromRoute } from './vpn.js';

describe('vpnFromRoute', () => {
    it('is up when the route to acceptance goes through a tunnel', () => {
        const mac =
            '   route to: 10.20.0.5\ndestination: 10.20.0.0\n    gateway: 192.168.2.1\n  interface: utun5\n      flags: <UP,GATEWAY>';
        assert.deepEqual(vpnFromRoute(mac), { up: true, via: 'utun5' });
        assert.deepEqual(vpnFromRoute('10.20.0.5 dev wg0 src 10.0.0.2 uid 501'), { up: true, via: 'wg0' });
    });
    it('is down over the wifi or without a route', () => {
        assert.deepEqual(vpnFromRoute('   route to: 10.20.0.5\n  interface: en0\n'), { up: false, via: null });
        assert.deepEqual(vpnFromRoute('route: writing to routing socket: not in table'), { up: false, via: null });
        assert.deepEqual(vpnFromRoute(''), { up: false, via: null });
    });
});
