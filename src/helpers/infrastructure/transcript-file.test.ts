import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { contextUsed, lastAssistantText } from './transcript-file.js';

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

describe('contextUsed', () => {
    it('adds up what the last answer read, new and from the cache', () => {
        const usage = (input: number, read: number, written: number): string =>
            JSON.stringify({
                type: 'assistant',
                message: {
                    role: 'assistant',
                    usage: { input_tokens: input, cache_read_input_tokens: read, cache_creation_input_tokens: written, output_tokens: 9 },
                },
            });
        const tail = [usage(1, 100, 10), usage(2, 300_000, 4_000), '{"type":"user","message":{"role":"user"}}'].join('\n');
        assert.equal(contextUsed(tail), 304_002);
    });

    it('skips an answer without usage and says null when there is none', () => {
        const synthetic = JSON.stringify({ message: { role: 'assistant', usage: { input_tokens: 0, output_tokens: 0 } } });
        assert.equal(contextUsed(synthetic), null);
        assert.equal(contextUsed(''), null);
    });
});
