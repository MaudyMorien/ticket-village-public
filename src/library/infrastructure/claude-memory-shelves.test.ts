import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { ListShelves, ReadBook } from '../application/library.js';
import { ClaudeMemoryShelves } from './claude-memory-shelves.js';

function claudeFolder(): string {
    const root = mkdtempSync(join(tmpdir(), 'village-memory-'));
    const memory = (folder: string): string => {
        const dir = join(root, folder, 'memory');
        mkdirSync(dir, { recursive: true });
        return dir;
    };
    const oracle = memory('-Users-me-Projects-MTG-Oracle');
    writeFileSync(join(oracle, 'MEMORY.md'), '- [Always update docs](docs.md) — docs too\n');
    writeFileSync(
        join(oracle, 'docs.md'),
        '---\nname: always-update-docs\ndescription: Docs, too\nmetadata:\n  type: feedback\n---\nShip docs.\n',
    );
    writeFileSync(join(oracle, 'server.md'), '---\nname: live-server\ndescription: Where it runs\n---\nOn Oracle.\n');
    writeFileSync(join(memory('-Users-me-Projects'), 'note.md'), 'Plain\n');
    writeFileSync(join(memory('-Users-me-Projects-MTG-Oracle--claude-worktrees-x'), 'tmp.md'), 'Temp\n');
    memory('-Users-me-Projects-empty');
    return root;
}

describe('ClaudeMemoryShelves', () => {
    const root = claudeFolder();
    const source = new ClaudeMemoryShelves(root, '/Users/me');

    it('puts the notes of each project on a shelf, fullest first, without worktrees or empty shelves', () => {
        const shelves = new ListShelves(source).execute();
        assert.deepEqual(
            shelves.map(s => [s.name, s.books.map(b => [b.title, b.kind]).sort()]),
            [
                [
                    'MTG-Oracle',
                    [
                        ['Always update docs', 'feedback'],
                        ['Live server', 'other'],
                    ],
                ],
                ['Projects', [['Note', 'other']]],
            ],
        );
    });

    it('reads a book by its id, and nothing that is not on a shelf', () => {
        const book = new ReadBook(source).execute('-Users-me-Projects-MTG-Oracle/docs.md');
        assert.equal(book?.text, 'Ship docs.');
        assert.equal(book?.description, 'Docs, too');
        assert.equal(new ReadBook(source).execute('../../etc/passwd'), null);
    });
});
