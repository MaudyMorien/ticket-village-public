import type { Decoration } from '../../../contract/index.js';

/** Port: where the village remembers your issues that went to done, so their decorations stay for good. */
export interface DecorationStore {
    /** Adds the ones it did not know yet and gives back all of them, oldest first. */
    remember(done: Decoration[]): Decoration[];
}
