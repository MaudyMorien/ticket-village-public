import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { issueKeyOf } from './pull-request.js';

describe('issueKeyOf', () => {
    it('prefers the branch name', () => {
        assert.equal(issueKeyOf('feature/CAM-9670', 'CAM-1 title'), 'CAM-9670');
    });
    it('falls back to the title', () => {
        assert.equal(issueKeyOf('fix-things', 'cam-42 fix things'), 'CAM-42');
    });
    it('is null without a key', () => {
        assert.equal(issueKeyOf('docs', 'Update docs'), null);
        assert.equal(issueKeyOf(undefined, 'Update docs'), null);
    });
});
