// Ties a private project, its pull requests and its helpers together, the way an issue key does at work.

/** A private project's id such as `ticket-village`: lower case letters, digits and dashes. */
export type ProjectId = string & { readonly __brand: 'ProjectId' };

const EXACT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A text that is exactly one project id, or null when it is anything else. */
export function parseProjectId(text: string | null | undefined): ProjectId | null {
    const candidate = (text ?? '').trim();
    return EXACT.test(candidate) ? (candidate as ProjectId) : null;
}

/** An id made from a name: "MTG-Oracle" becomes `mtg-oracle`. */
export function projectIdFrom(name: string): ProjectId | null {
    return parseProjectId(
        name
            .toLowerCase()
            .normalize('NFKD')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, ''),
    );
}
