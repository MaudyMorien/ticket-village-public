import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { toHookReport } from './hook-input.js';

describe('toHookReport', () => {
    it('reads the fields Claude Code sends', () => {
        const stdin = JSON.stringify({
            session_id: '1126197d-ef19',
            hook_event_name: 'UserPromptSubmit',
            cwd: '/repo',
            prompt: 'Pak CAM-1 op',
            transcript_path: '/t.jsonl',
        });
        assert.equal(toHookReport(stdin, null, '4242')?.pid, 4242);
        assert.equal(toHookReport(stdin, null, 'abc')?.pid, null);
        assert.deepEqual(toHookReport(stdin, 't-1'), {
            sessionId: '1126197d-ef19',
            event: 'UserPromptSubmit',
            cwd: '/repo',
            prompt: 'Pak CAM-1 op',
            message: '',
            transcriptPath: '/t.jsonl',
            terminalId: 't-1',
            pid: null,
        });
    });
    it('keeps the session id safe to use as a file name', () => {
        assert.equal(toHookReport(JSON.stringify({ session_id: '../../etc/x' }), null)?.sessionId, 'etcx');
    });
    it('ignores input without a session', () => {
        assert.equal(toHookReport('{}', null), null);
        assert.equal(toHookReport('', null), null);
    });
});
