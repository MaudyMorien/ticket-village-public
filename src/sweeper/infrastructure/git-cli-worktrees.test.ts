import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { prsByBranch } from './git-cli-worktrees.js';

describe('prsByBranch', () => {
    it('keeps the last pull request of every branch', () => {
        const prs = prsByBranch(
            JSON.stringify([
                { number: 5, state: 'CLOSED', headRefName: 'feature/A' },
                { number: 9, state: 'MERGED', headRefName: 'feature/A' },
                { number: 7, state: 'OPEN', headRefName: 'feature/B' },
                { number: 8, state: 'DRAFT?', headRefName: 'feature/C' },
            ]),
        );
        assert.deepEqual(
            [...prs],
            [
                ['feature/A', { number: 9, state: 'MERGED' }],
                ['feature/B', { number: 7, state: 'OPEN' }],
            ],
        );
    });
});
