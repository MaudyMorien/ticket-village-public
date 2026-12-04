import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { launchdPlist, type ServiceSpec, systemdUnit } from './service-unit.js';

const spec: ServiceSpec = {
    label: 'local.ticket-village',
    node: '/usr/bin/node',
    server: '/home/you/ticket village/dist/bootstrap/server.js',
    root: '/home/you/ticket village/',
    path: '/home/you/.local/bin:/usr/bin',
    log: '/home/you/ticket village/state/server.log',
};

describe('launchdPlist', () => {
    it('runs the server at login with your PATH, back after a crash, leaving tmux alone', () => {
        const plist = launchdPlist(spec);
        assert.match(
            plist,
            /<string>\/usr\/bin\/node<\/string>\s*<string>\/home\/you\/ticket village\/dist\/bootstrap\/server.js<\/string>/,
        );
        assert.match(plist, /<key>PATH<\/key><string>\/home\/you\/.local\/bin:\/usr\/bin<\/string>/);
        assert.match(plist, /<key>SuccessfulExit<\/key><false\/>/);
        assert.match(plist, /<key>AbandonProcessGroup<\/key><true\/>/);
    });
    it('escapes what XML would misread', () => {
        assert.match(launchdPlist({ ...spec, root: '/a&b<c' }), /<string>\/a&amp;b&lt;c<\/string>/);
    });
});

describe('systemdUnit', () => {
    it('runs the server with your PATH, back after a crash, leaving tmux alone', () => {
        const unit = systemdUnit(spec);
        assert.match(unit, /^ExecStart="\/usr\/bin\/node" "\/home\/you\/ticket village\/dist\/bootstrap\/server.js"$/m);
        assert.match(unit, /^WorkingDirectory=\/home\/you\/ticket village\/$/m);
        assert.match(unit, /^Environment="PATH=\/home\/you\/.local\/bin:\/usr\/bin"$/m);
        assert.match(unit, /^Restart=on-failure$/m);
        assert.match(unit, /^KillMode=process$/m);
        assert.match(unit, /^StandardOutput=append:\/home\/you\/ticket village\/state\/server.log$/m);
        assert.match(unit, /^WantedBy=default.target$/m);
    });
    it('doubles percent signs and escapes quotes, which systemd would otherwise read itself', () => {
        const unit = systemdUnit({ ...spec, node: '/opt/100%/node', path: '/a"b' });
        assert.match(unit, /^ExecStart="\/opt\/100%%\/node"/m);
        assert.match(unit, /^Environment="PATH=\/a\\"b"$/m);
    });
});
