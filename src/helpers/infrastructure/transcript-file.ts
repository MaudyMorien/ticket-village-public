import { closeSync, fstatSync, openSync, readSync } from 'node:fs';
import type { Transcript } from '../application/ports.js';

// Transcripts grow large; the last message is always near the end.
const TAIL = 256 * 1024;
const MAX = 1200;
const END = 300;

/** Claude Code's transcript: one JSON object per line. */
export class TranscriptFile implements Transcript {
    lastAssistantText(path: string): string {
        return lastAssistantText(readTail(path));
    }

    contextUsed(path: string): number | null {
        return contextUsed(readTail(path));
    }
}

/**
 * The context of the last answer in a transcript tail: everything it read, new or from the cache. That is what
 * the session carries along on every next step.
 */
export function contextUsed(transcriptTail: string): number | null {
    const lines = transcriptTail.split('\n');
    for (let i = lines.length - 1; i >= 0; i--) {
        const line = lines[i] ?? '';
        if (!line.includes('"usage"')) continue;
        let entry: { message?: { role?: string; usage?: Record<string, unknown> } };
        try {
            entry = JSON.parse(line) as typeof entry;
        } catch {
            continue;
        }
        const usage = entry.message?.role === 'assistant' ? entry.message.usage : undefined;
        if (!usage) continue;
        const count = (field: string): number => (typeof usage[field] === 'number' ? (usage[field] as number) : 0);
        const used = count('input_tokens') + count('cache_read_input_tokens') + count('cache_creation_input_tokens');
        // A synthetic message (an error, an interruption) has no usage worth showing.
        if (used > 0) return used;
    }
    return null;
}

function readTail(path: string): string {
    let fd: number | undefined;
    try {
        fd = openSync(path, 'r');
        const size = fstatSync(fd).size;
        const length = Math.min(size, TAIL);
        const buffer = Buffer.alloc(length);
        readSync(fd, buffer, 0, length, size - length);
        return buffer.toString('utf8');
    } catch {
        return '';
    } finally {
        if (fd !== undefined) {
            try {
                closeSync(fd);
            } catch {
                // Ignore.
            }
        }
    }
}

/** The last thing Claude said, from the tail of a transcript. */
export function lastAssistantText(transcriptTail: string): string {
    const lines = transcriptTail.split('\n');
    for (let i = lines.length - 1; i >= 0; i--) {
        const line = lines[i] ?? '';
        if (!line.includes('"assistant"')) continue;
        let entry: { message?: { role?: string; content?: unknown } };
        try {
            entry = JSON.parse(line) as typeof entry;
        } catch {
            continue;
        }
        const content = entry.message?.role === 'assistant' ? entry.message.content : null;
        const text = Array.isArray(content)
            ? (content as { type?: string; text?: string }[])
                  .filter(part => part.type === 'text')
                  .map(part => part.text ?? '')
                  .join('\n')
                  .trim()
            : typeof content === 'string'
              ? content.trim()
              : '';
        // The start says what it did, the end whether it asks something: keep both of a long one.
        if (text) return text.length > MAX ? `${text.slice(0, MAX - END)}\n\n…\n\n${text.slice(-END)}` : text;
    }
    return '';
}
