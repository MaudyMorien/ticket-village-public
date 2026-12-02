// Looks up an element of index.html; a missing one is a bug in the page, so it fails loudly.
export function byId<E extends HTMLElement = HTMLElement>(id: string): E {
    const el = document.getElementById(id);
    if (!el) throw new Error(`index.html has no #${id}.`);
    return el as E;
}
