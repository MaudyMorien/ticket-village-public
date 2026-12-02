import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findPullRequest, samePullRequest } from './pull-request-ref.js';

describe('findPullRequest', () => {
    it('reads a link to a pull request', () => {
        assert.deepEqual(findPullRequest('Review https://github.com/acme/shop-admin/pull/2677'), {
            repo: 'acme/shop-admin',
            num: 2677,
        });
    });

    it('reads how Claude Code names a pull request', () => {
        assert.deepEqual(findPullRequest('"Auto-fix" is watching acme/shop-admin PR #2588 and detected'), {
            repo: 'acme/shop-admin',
            num: 2588,
        });
        assert.deepEqual(findPullRequest('see acme/ticket-village#12'), { repo: 'acme/ticket-village', num: 12 });
    });

    it('finds nothing in a text without a pull request', () => {
        assert.equal(findPullRequest('Pak CAM-1234 op'), null);
        assert.equal(findPullRequest(''), null);
    });
});

describe('samePullRequest', () => {
    it('ignores case in the repository and needs the same number', () => {
        assert.ok(samePullRequest({ repo: 'Acme/SHOP', num: 1 }, { repo: 'acme/shop', num: 1 }));
        assert.ok(!samePullRequest({ repo: 'acme/shop', num: 1 }, { repo: 'acme/shop', num: 2 }));
        assert.ok(!samePullRequest(null, { repo: 'acme/shop', num: 1 }));
    });
});
