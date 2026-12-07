import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { issueKeyIn, labPrompt } from './lab.js';

describe('the laboratory', () => {
    it('finds the issue key in a key or a link', () => {
        assert.equal(issueKeyIn('CAM-1234'), 'CAM-1234');
        assert.equal(issueKeyIn(' cam-77 '), 'CAM-77');
        assert.equal(issueKeyIn('https://example.atlassian.net/browse/CAM-9815'), 'CAM-9815');
        assert.equal(issueKeyIn('https://example.atlassian.net/jira/software/projects/CAM/boards/1?selectedIssue=CAM-42'), 'CAM-42');
        assert.equal(issueKeyIn('the checkout'), null);
        assert.equal(issueKeyIn('the utf-8 export'), null);
    });

    it('puts what to pay attention to after the task', () => {
        assert.equal(labPrompt('Test {key}: {title}', 'CAM-1', 'Kassa', ''), 'Test CAM-1: Kassa');
        assert.equal(labPrompt('Test {key}: {title}', 'CAM-1', '', '  Vooral iDEAL  '), 'Test CAM-1: CAM-1\n\nVooral iDEAL');
    });
});
