import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Reviewer } from '../contract/index.js';
import { nextStep } from './next-stage.js';

const approved = (login: string): Reviewer => ({ login, name: login, state: 'approved', at: '2026-12-07T09:00:00Z' });
const asked = (login: string): Reviewer => ({ login, name: login, state: 'requested', at: null });

describe('nextStep', () => {
    it('starts your work, but leaves Review to the pull request and Done to the release', () => {
        assert.deepEqual(nextStep({ owner: 'me', status: 'todo' }, []), { to: 'progress', label: 'Move to In progress', blocked: null });
        assert.equal(nextStep({ owner: 'me', status: 'progress' }, []), null);
        assert.equal(nextStep({ owner: 'me', status: 'staging' }, []), null);
        assert.equal(nextStep({ owner: 'gh:someone', status: 'todo' }, []), null);
        assert.equal(nextStep({ owner: null, status: 'todo' }, []), null);
    });

    it('goes to Testing once every open pull request has two approvals', () => {
        const step = (prs: { mood: 'hungry' | 'asleep' | 'merged'; reviewers: Reviewer[] }[]) =>
            nextStep({ owner: 'me', status: 'review' }, prs);
        assert.equal(step([])?.blocked, 'No pull request of it is in the village yet.');
        assert.equal(step([{ mood: 'hungry', reviewers: [approved('a'), asked('b')] }])?.blocked, 'Needs 2 approvals, 1 so far.');
        assert.equal(
            step([
                { mood: 'asleep', reviewers: [approved('a'), approved('b')] },
                { mood: 'hungry', reviewers: [] },
            ])?.blocked,
            'Needs 2 approvals, 0 so far.',
        );
        assert.equal(step([{ mood: 'asleep', reviewers: [approved('a'), approved('b')] }])?.blocked, null);
        assert.equal(step([{ mood: 'merged', reviewers: [] }])?.blocked, null);
    });

    it('goes to Staging once the tester was asked', () => {
        assert.equal(nextStep({ owner: 'me', status: 'acc', testerAskedAt: null }, [])?.blocked, 'Ask the tester first.');
        assert.deepEqual(nextStep({ owner: 'me', status: 'acc', testerAskedAt: '2026-12-07T09:00:00Z' }, []), {
            to: 'staging',
            label: 'Move to Staging',
            blocked: null,
        });
    });
});
