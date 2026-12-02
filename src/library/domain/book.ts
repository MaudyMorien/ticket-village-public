/** What a memory note is about, as Claude Code files it. */
export type BookKind = 'user' | 'feedback' | 'project' | 'reference' | 'other';

/** A memory note of Claude Code: a book on the shelf of the project it belongs to. */
export interface Book {
    /** `<shelf folder>/<file>`, unique and safe to send around. */
    id: string;
    shelf: string;
    title: string;
    description: string;
    kind: BookKind;
    /** The file, so a helper can read it. */
    path: string;
    /** ISO date of the last change, or null. */
    updated: string | null;
}

export interface Shelf {
    name: string;
    books: Book[];
}

/** The parts of a note: its frontmatter fields and its text. */
export interface Note {
    fields: Record<string, string>;
    text: string;
}

const KINDS: readonly BookKind[] = ['user', 'feedback', 'project', 'reference'];

/** Reads a note: the `---` block at the top as fields (nested keys flattened), the rest as text. */
export function parseNote(source: string): Note {
    const match = source.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    if (!match) return { fields: {}, text: source.trim() };
    const fields: Record<string, string> = {};
    for (const line of (match[1] ?? '').split('\n')) {
        const field = line.match(/^\s*([\w-]+):\s*(.*)$/);
        if (field?.[1] && field[2]) fields[field[1]] = field[2].replace(/^"(.*)"$/, '$1').trim();
    }
    return { fields, text: (match[2] ?? '').trim() };
}

export const kindOf = (value: string | undefined): BookKind => (KINDS.includes(value as BookKind) ? (value as BookKind) : 'other');

/** The titles a MEMORY.md index gives its notes: `- [Title](file.md) — hook`. */
export function indexTitles(index: string): Record<string, string> {
    const titles: Record<string, string> = {};
    for (const match of index.matchAll(/^\s*-\s*\[([^\]]+)\]\(([^)]+\.md)\)/gm)) {
        if (match[1] && match[2]) titles[match[2]] = match[1];
    }
    return titles;
}

/** A readable title from a note's name or file: `feedback_docker-commands` becomes "Docker commands". */
export function titleFrom(name: string): string {
    const words = name
        .replace(/\.md$/, '')
        .replace(/^(feedback|project|reference|user)[_-]/, '')
        .replace(/[_-]+/g, ' ')
        .trim();
    return words ? words[0]!.toUpperCase() + words.slice(1) : name;
}
