import type { BookResponse, LibraryResponse } from '../../../contract/index.js';
import type { ListShelves, ReadBook } from '../../library/application/library.js';
import { BadRequest, type Route, sendJson } from './http.js';

export interface LibraryUseCases {
    listShelves: Pick<ListShelves, 'execute'>;
    readBook: Pick<ReadBook, 'execute'>;
}

/** GET /api/library: the shelves; GET /api/library/book?id=: one book with its text. */
export const libraryRoutes =
    (library: LibraryUseCases): Route =>
    async (_req, res, url) => {
        if (url.pathname === '/api/library') {
            const shelves = library.listShelves.execute().map(shelf => ({
                name: shelf.name,
                books: shelf.books.map(({ path: _path, ...book }) => book),
            }));
            sendJson(res, 200, { shelves } satisfies LibraryResponse);
            return true;
        }
        if (url.pathname === '/api/library/book') {
            const book = library.readBook.execute(url.searchParams.get('id') ?? '');
            if (!book) throw new BadRequest(404, 'There is no such book in the library.');
            sendJson(res, 200, book satisfies BookResponse);
            return true;
        }
        return false;
    };
