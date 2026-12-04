import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mayDeploy, stakeholderName, workItemType } from './work-item.js';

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

describe('mayDeploy', () => {
    it('says yes for the deploy label in any case', () => {
        assert.equal(mayDeploy(['frontend', 'Deploy']), true);
        assert.equal(mayDeploy([' deploy ']), true);
    });

    it('says no without it, also for labels that only look like it', () => {
        assert.equal(mayDeploy([]), false);
        assert.equal(mayDeploy(undefined), false);
        assert.equal(mayDeploy(['deployed', 'no-deploy']), false);
    });
});

describe('stakeholderName', () => {
    it('reads plain text, a user, an option or a list of those', () => {
        assert.equal(stakeholderName(' Lotte Hansman '), 'Lotte Hansman');
        assert.equal(stakeholderName({ displayName: 'Sara V' }), 'Sara V');
        assert.equal(stakeholderName([{ value: 'KCC' }, 'Bas']), 'KCC, Bas');
    });
    it('is null when the field is empty or holds something else', () => {
        for (const empty of [null, undefined, '', '  ', [], 42, {}]) assert.equal(stakeholderName(empty), null);
    });
});
