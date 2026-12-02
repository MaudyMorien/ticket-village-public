import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findIssueKey, parseIssueKey } from './issue-key.js';

describe('findIssueKey', () => {
    it('finds the first key in a branch or a sentence, in upper case', () => {
        assert.equal(findIssueKey('feature/cam-9670'), 'CAM-9670');
        assert.equal(findIssueKey('Pak CAM-1234 op en kijk naar CAM-5678'), 'CAM-1234');
    });
    it('returns null when there is none', () => {
        assert.equal(findIssueKey('develop'), null);
        assert.equal(findIssueKey(undefined), null);
    });
});

describe('parseIssueKey', () => {
    it('accepts exactly one key', () => {
        assert.equal(parseIssueKey(' cam-12 '), 'CAM-12');
    });
    it('rejects anything around it', () => {
        assert.equal(parseIssueKey('CAM-12 and more'), null);
        assert.equal(parseIssueKey('12'), null);
        assert.equal(parseIssueKey(''), null);
    });
});
