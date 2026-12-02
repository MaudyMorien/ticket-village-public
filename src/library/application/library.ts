import type { Book, Shelf } from '../domain/book.js';

/** Port: where the memory notes are. Read on every use: they change while helpers work. */
export interface BookSource {
    shelves(): Shelf[];
    /** The text of a book, or null when there is no such book. */
    text(book: Book): string | null;
}

export class ListShelves {
    private readonly source: BookSource;

    constructor(source: BookSource) {
        this.source = source;
    }

    /** The shelves with books, the fullest first. */
    execute(): Shelf[] {
        return this.source
            .shelves()
            .filter(shelf => shelf.books.length)
            .sort((a, b) => b.books.length - a.books.length || a.name.localeCompare(b.name));
    }
}

export class ReadBook {
    private readonly source: BookSource;

    constructor(source: BookSource) {
        this.source = source;
    }

    /** A book with its text; only books on the shelves can be read, so an id cannot point anywhere else. */
    execute(id: string): (Book & { text: string }) | null {
        const book = this.source
            .shelves()
            .flatMap(shelf => shelf.books)
            .find(b => b.id === id);
        const text = book ? this.source.text(book) : null;
        return book && text !== null ? { ...book, text } : null;
    }
}
