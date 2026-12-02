import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type BoardStatus, StagePolicy } from './stage-policy.js';

const policy = new StagePolicy({ review: ['review', 'beoordel'], acc: ['acc', 'accept', 'test'], staging: ['staging'], done: [] });
const lane = (name: string, category: BoardStatus['category'] = 'indeterminate') => policy.stageOf({ name, category });

describe('StagePolicy', () => {
    it("follows Jira's status category for To do and Done", () => {
        assert.equal(lane('Nog doen', 'new'), 'todo');
        assert.equal(lane('Gereed', 'done'), 'done');
    });
    it('maps the Dutch board lanes', () => {
        assert.equal(lane('Beoordelen'), 'review');
        assert.equal(lane('Testen'), 'acc');
        assert.equal(lane('Staging'), 'staging');
    });
    it('treats any other open status as In progress', () => {
        assert.equal(lane('Bezig'), 'progress');
        assert.equal(lane('Bezig', null), 'progress');
    });
    it('uses the words it was given', () => {
        const qa = new StagePolicy({ review: [], acc: ['qa'], staging: [], done: ['released'] });
        assert.equal(qa.stageOf({ name: 'In QA', category: 'indeterminate' }), 'acc');
        assert.equal(qa.stageOf({ name: 'Released', category: 'indeterminate' }), 'done');
    });
});
