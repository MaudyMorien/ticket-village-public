import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { BookSource } from '../application/library.js';
import { type Book, indexTitles, kindOf, parseNote, type Shelf, titleFrom } from '../domain/book.js';

/**
 * The memory of Claude Code: `~/.claude/projects/<folder>/memory/*.md`, one folder per project.
 * Worktrees and scratch folders are left out; they keep their own short-lived notes.
 */
export class ClaudeMemoryShelves implements BookSource {
    private readonly root: string;
    private readonly home: string;

    /** `root` is `~/.claude/projects`; `home` is your home folder, to name the shelves. */
    constructor(root: string, home: string) {
        this.root = root;
        this.home = home;
    }

    shelves(): Shelf[] {
        let folders: string[];
        try {
            folders = readdirSync(this.root).filter(name => !name.includes('-claude-worktrees-') && !name.includes('-scratch-'));
        } catch {
            return [];
        }
        return folders.map(folder => ({ name: this.shelfName(folder), books: this.books(folder) }));
    }

    text(book: Book): string | null {
        try {
            return parseNote(readFileSync(book.path, 'utf8')).text;
        } catch {
            return null;
        }
    }

    private books(folder: string): Book[] {
        const dir = join(this.root, folder, 'memory');
        let files: string[];
        try {
            files = readdirSync(dir).filter(file => file.endsWith('.md') && file !== 'MEMORY.md');
        } catch {
            return [];
        }
        let titles: Record<string, string> = {};
        try {
            titles = indexTitles(readFileSync(join(dir, 'MEMORY.md'), 'utf8'));
        } catch {
            // No index: titles come from the names.
        }
        return files.flatMap(file => {
            const path = join(dir, file);
            try {
                const { fields } = parseNote(readFileSync(path, 'utf8'));
                return [
                    {
                        id: `${folder}/${file}`,
                        shelf: this.shelfName(folder),
                        title: titles[file] ?? titleFrom(fields.name || file),
                        description: fields.description ?? '',
                        kind: kindOf(fields.type),
                        path,
                        updated: fields.modified ?? statSync(path).mtime.toISOString(),
                    },
                ];
            } catch {
                return [];
            }
        });
    }

    /** `-Users-me-Projects-ticket-village` becomes "ticket-village", `-Users-me-Projects` "Projects", your home "Home". */
    private shelfName(folder: string): string {
        const home = this.home.replace(/[/.]/g, '-');
        const rest = folder.startsWith(home) ? folder.slice(home.length).replace(/^-/, '') : folder;
        return rest.replace(/^projects-/i, '') || 'Home';
    }
}
