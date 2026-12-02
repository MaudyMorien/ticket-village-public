import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { withoutReports } from './terminal-reports.js';

describe('withoutReports', () => {
    it('leaves out what the terminal answers on its own', () => {
        assert.equal(withoutReports('\x1b[?1;2c\x1b[>0;276;0c\x1b[?2026;0$y'), '');
        assert.equal(withoutReports('\x1b[12;40R\x1b]11;rgb:1717/1414/0f0f\x07\x1bP>|xterm.js(5.5.0)\x1b\\'), '');
    });

    it('keeps what you type, also arrows and Enter', () => {
        assert.equal(withoutReports('ja\r'), 'ja\r');
        assert.equal(withoutReports('\x1b[A\x1b[D'), '\x1b[A\x1b[D');
    });
});
