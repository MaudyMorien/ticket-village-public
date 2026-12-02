import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { faviconSvg } from './favicon.js';

describe('faviconSvg', () => {
    it('draws the house, with a lamp in the colour of the signal', () => {
        assert.ok(!faviconSvg(null).includes('#ff8a4a'));
        assert.ok(faviconSvg('waiting').includes('fill="#ff8a4a"'));
        assert.ok(faviconSvg('mail').includes('fill="#e0412b"'));
        assert.match(faviconSvg(null), /^<svg [^>]*viewBox="0 0 16 16"/);
    });
});
