import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseProjectId, projectIdFrom } from './project-id.js';

describe('project id', () => {
    it('accepts lower case words joined by dashes', () => {
        assert.equal(parseProjectId(' ticket-village '), 'ticket-village');
        assert.equal(parseProjectId('Ticket-Village'), null);
        assert.equal(parseProjectId('ticket--village'), null);
        assert.equal(parseProjectId('../etc'), null);
        assert.equal(parseProjectId(null), null);
    });

    it('is made from a name', () => {
        assert.equal(projectIdFrom('MTG-Oracle'), 'mtg-oracle');
        assert.equal(projectIdFrom('Ticket Village!'), 'ticket-village');
        assert.equal(projectIdFrom('***'), null);
    });
});
