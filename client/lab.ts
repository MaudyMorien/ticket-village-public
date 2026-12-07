// The laboratory (ADR 0047): what a helper is asked to test. Plain logic, so it can be tested without the page.

/** The issue key in what was typed: a key, or a link to the issue such as .../browse/CAM-1234. */
export function issueKeyIn(text: string): string | null {
    const typed = text.trim();
    // Typed on its own, any case will do; in a link or a sentence, only the upper case keys Jira writes.
    if (/^[A-Za-z][A-Za-z0-9]+-\d+$/.test(typed)) return typed.toUpperCase();
    return typed.match(/(?:^|[^A-Za-z0-9])([A-Z][A-Z0-9]+-\d+)(?![A-Za-z0-9])/)?.[1] ?? null;
}

/** The lab task's prompt for the issue, with what to pay attention to after it. */
export function labPrompt(template: string, key: string, title: string, note: string): string {
    const prompt = template.replace(/\{key\}/g, key).replace(/\{title\}/g, title || key);
    return note.trim() ? `${prompt}\n\n${note.trim()}` : prompt;
}
