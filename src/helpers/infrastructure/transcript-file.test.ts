import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { lastAssistantText } from './transcript-file.js';

describe('lastAssistantText', () => {
    it('reads the last text Claude wrote', () => {
        const lines = [
            JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: 'eerste' }] } }),
            JSON.stringify({ type: 'user', message: { role: 'user', content: 'ok' } }),
            JSON.stringify({
                type: 'assistant',
                message: { role: 'assistant', content: [{ type: 'tool_use' }, { type: 'text', text: 'laatste' }] },
            }),
        ];
        assert.equal(lastAssistantText(lines.join('\n')), 'laatste');
    });
    it('skips broken lines', () => {
        assert.equal(lastAssistantText('{"assistant" broken\n'), '');
    });
});
