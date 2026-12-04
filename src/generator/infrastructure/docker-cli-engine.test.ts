import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dockerStart, parseContainer } from './docker-cli-engine.js';

describe('parseContainer', () => {
    it('reads a line of docker ps', () => {
        assert.deepEqual(parseContainer('shop_app\tshop-admin\t/p/shop-admin\trunning'), {
            name: 'shop_app',
            project: 'shop-admin',
            workingDir: '/p/shop-admin',
            running: true,
        });
        assert.equal(parseContainer('old\t\t\texited')?.running, false);
        assert.equal(parseContainer(''), null);
    });
});

describe('dockerStart', () => {
    it('opens Docker Desktop on macOS and starts its user service on Linux', () => {
        assert.deepEqual(dockerStart('darwin').slice(0, 2), ['open', ['-a', 'Docker']]);
        assert.deepEqual(dockerStart('linux').slice(0, 2), ['systemctl', ['--user', 'start', 'docker-desktop']]);
    });
    it('leaves it to you elsewhere, and says how on Linux without Docker Desktop', () => {
        assert.equal(dockerStart('win32')[0], null);
        assert.match(dockerStart('linux')[2], /sudo systemctl start docker/);
    });
});
