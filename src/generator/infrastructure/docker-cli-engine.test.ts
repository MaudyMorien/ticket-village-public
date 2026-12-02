import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseContainer } from './docker-cli-engine.js';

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
