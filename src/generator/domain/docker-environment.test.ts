import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type Container, statusOf } from './docker-environment.js';

const cat = { name: 'shop-admin', path: '/p/shop-admin' };
const box = (name: string, running: boolean, workingDir = '/p/shop-admin', project = 'shop-admin'): Container => ({
    name,
    project,
    workingDir,
    running,
});

describe('statusOf', () => {
    it('is up when every container of the folder runs, and leaves other folders out', () => {
        const status = statusOf(cat, [box('app', true), box('web', true), box('web_web', false, '/p/shop-website', 'shop-website')]);
        assert.deepEqual(status, { name: 'shop-admin', running: 2, total: 2, state: 'up', error: null });
    });

    it('is partly up when some run, and down when none do or there are none', () => {
        assert.equal(statusOf(cat, [box('app', true), box('web', false)]).state, 'partly');
        assert.equal(statusOf(cat, [box('app', false)]).state, 'down');
        assert.equal(statusOf(cat, []).state, 'down');
    });

    it('matches by project name when a container has no folder label', () => {
        assert.equal(statusOf(cat, [box('app', true, '')]).running, 1);
    });

    it('shows a chore over everything, and a failed restart until the next one', () => {
        assert.equal(statusOf(cat, [box('app', true)], 'restarting', 'boom').state, 'restarting');
        assert.deepEqual(statusOf(cat, [box('app', true)], null, 'no compose file'), {
            name: 'shop-admin',
            running: 1,
            total: 1,
            state: 'failed',
            error: 'no compose file',
        });
    });
});
