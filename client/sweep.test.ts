import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { SweeperStatus } from '../contract/index.js';
import { sweepBytes, sweepOrder, sweepRows } from './sweep.js';

const STATUS: SweeperStatus = {
    scanning: false,
    scannedAt: 1,
    worktrees: [{ path: '/p/cat/.worktrees/cam-1', repo: 'cat', branch: 'feature/CAM-1', reason: 'pr-merged', pr: 12, bytes: null }],
    docker: {
        containers: [{ id: 'c1', name: 'husol-app', image: 'php', status: 'Exited (0) 7 months ago', workingDir: '', bytes: 5e6 }],
        images: [{ id: 'i1', name: 'php:8.1', created: '1 year ago', bytes: 1e9 }],
        buildCache: 4e9,
    },
    kept: 0,
    error: null,
    sweeping: null,
    last: null,
};

describe('sweepRows', () => {
    it('lists worktrees, containers, images and the build cache, each with a key of its own', () => {
        const rows = sweepRows(STATUS);
        assert.deepEqual(
            rows.map(r => [r.key, r.group, r.title, r.detail]),
            [
                ['w:/p/cat/.worktrees/cam-1', 'worktrees', 'cat · cam-1', 'feature/CAM-1, pull request merged (#12)'],
                ['c:c1', 'containers', 'husol-app', 'php, exited (0) 7 months ago'],
                ['i:i1', 'images', 'php:8.1', 'made 1 year ago'],
                ['b:cache', 'cache', 'Build cache', 'everything docker kept from builds'],
            ],
        );
        assert.equal(sweepBytes(rows), 5e6 + 1e9 + 4e9);
    });

    it('has only the worktrees when docker does not run, and no build cache row when it is empty', () => {
        assert.equal(sweepRows({ ...STATUS, docker: null }).length, 1);
        assert.equal(sweepRows({ ...STATUS, docker: { containers: [], images: [], buildCache: 0 } }).length, 1);
    });
});

describe('sweepOrder', () => {
    it('sorts the ticked keys into the request', () => {
        assert.deepEqual(sweepOrder(['w:/p/a', 'c:c1', 'i:i1', 'i:i2', 'b:cache']), {
            paths: ['/p/a'],
            containers: ['c1'],
            images: ['i1', 'i2'],
            buildCache: true,
        });
        assert.deepEqual(sweepOrder([]), { paths: [], containers: [], images: [], buildCache: false });
    });
});
