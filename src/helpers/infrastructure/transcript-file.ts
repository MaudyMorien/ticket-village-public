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
