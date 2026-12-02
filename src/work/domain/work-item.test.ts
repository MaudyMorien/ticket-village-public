import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { workItemType } from './work-item.js';

describe('workItemType', () => {
    it('recognises bugs and spikes', () => {
        assert.equal(workItemType('Bug'), 'bug');
        assert.equal(workItemType('Spike'), 'spike');
        assert.equal(workItemType('Onderzoek'), 'spike');
    });
    it('makes everything else a story', () => {
        assert.equal(workItemType('Story'), 'story');
        assert.equal(workItemType('Taak'), 'story');
        assert.equal(workItemType(undefined), 'story');
    });
});
