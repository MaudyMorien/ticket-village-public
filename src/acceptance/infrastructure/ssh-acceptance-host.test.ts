import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseSnapshot, script, SshAcceptanceHost } from './ssh-acceptance-host.js';

const apps = [
    { name: 'CAT', folder: 'shopadm', url: 'http://{key}.cat.acc.test/' },
    { name: 'Website', folder: 'website' },
];
const settings = { target: 'deploy@acc', root: '/var/www/publisher', apps, redisPort: 6379 };

describe('SshAcceptanceHost', () => {
    it('reads deploys of issues, consumers and Redis from the output', () => {
        const output = [
            'deploy shopadm cam-9670 1796047692',
            'deploy shopadm develop 1789542939',
            'deploy website cam-9670 1796000000',
            'deploy unknown cam-1 1796000000',
            'consumers 0',
            'redis used_memory 819598016',
            'redis maxmemory 1258291200',
        ].join('\n');
        assert.deepEqual(parseSnapshot(output, apps), {
            deploys: [
                { app: 'CAT', key: 'CAM-9670', deployedAt: 1796047692000, url: 'http://cam-9670.cat.acc.test/' },
                { app: 'Website', key: 'CAM-9670', deployedAt: 1796000000000, url: null },
            ],
            weather: { consumers: 0, redis: { used: 819598016, max: 1258291200 } },
        });
    });

    it('knows nothing of the weather it could not read', () => {
        assert.deepEqual(parseSnapshot('', apps), { deploys: [], weather: { consumers: null, redis: null } });
    });

    it('runs one command with only your folders in it, and refuses anything else', async () => {
        let ran: [string, string] = ['', ''];
        await new SshAcceptanceHost(settings, async (target, cmd) => {
            ran = [target, cmd];
            return '';
        }).read();
        assert.equal(ran[0], 'deploy@acc');
        assert.match(ran[1], /for app in shopadm website; do/);
        assert.match(ran[1], /\/dev\/tcp\/127\.0\.0\.1\/6379/);
        assert.throws(() => script({ ...settings, apps: [{ name: 'X', folder: 'a; rm -rf /' }] }), /not a plain folder name/);
        await assert.rejects(new SshAcceptanceHost({ ...settings, target: '-oProxyCommand=x' }, async () => '').read(), /not user@host/);
    });
});
