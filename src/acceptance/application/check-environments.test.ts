import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CheckEnvironments } from './check-environments.js';

describe('CheckEnvironments', () => {
    it('answers right away with what it knows and checks the rest in the background', async () => {
        const asked: string[] = [];
        let now = 0;
        const checks = new CheckEnvironments(
            {
                status: async url => {
                    asked.push(url);
                    return url.includes('down') ? 500 : url.includes('cold') ? null : 302;
                },
            },
            { now: () => now },
        );
        const urls = ['http://up/', 'http://down/', 'http://cold/'];
        assert.deepEqual(
            Object.values(checks.latest(urls)).map(c => c.health),
            ['unknown', 'unknown', 'unknown'],
        );
        await checks.check([]);
        await new Promise(resolve => setTimeout(resolve, 0));
        assert.deepEqual(
            Object.values(checks.latest(urls)).map(c => [c.health, c.status]),
            [
                ['up', 302],
                ['broken', 500],
                ['slow', null],
            ],
        );
        // Fresh results are not asked again; after two minutes they are.
        checks.latest(urls);
        assert.equal(asked.length, 3);
        now = 3 * 60 * 1000;
        checks.latest(urls);
        await new Promise(resolve => setTimeout(resolve, 0));
        assert.equal(asked.length, 6);
    });
});
