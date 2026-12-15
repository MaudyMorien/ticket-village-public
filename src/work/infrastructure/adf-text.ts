/** A node of Atlassian Document Format, Jira's rich text, as far as the village reads it. */
export interface AdfNode {
    type: string;
    text?: string;
    attrs?: Record<string, unknown>;
    content?: AdfNode[];
}

const attr = (node: AdfNode, name: string): string => {
    const value = node.attrs?.[name];
    return typeof value === 'string' ? value : '';
};

/** The text of inline nodes on one line: text, mentions, links, emoji and hard breaks. */
function inline(nodes: AdfNode[] = []): string {
    return nodes
        .map(node => {
            switch (node.type) {
                case 'text':
                    return node.text ?? '';
                case 'hardBreak':
                    return '\n';
                case 'mention':
                    return attr(node, 'text') || '@someone';
                case 'emoji':
                    return attr(node, 'text') || attr(node, 'shortName');
                case 'inlineCard':
                case 'blockCard':
                    return attr(node, 'url');
                case 'date': {
                    const ms = Number(attr(node, 'timestamp'));
                    return Number.isFinite(ms) && ms ? new Date(ms).toISOString().slice(0, 10) : '';
                }
                case 'status':
                    return `[${attr(node, 'text')}]`;
                default:
                    return inline(node.content);
            }
        })
        .join('');
}

/** Block nodes as paragraphs, with "- " and "1. " for lists, indented when nested. */
function blocks(nodes: AdfNode[] = [], indent = ''): string[] {
    return nodes.flatMap((node): string[] => {
        switch (node.type) {
            case 'paragraph':
            case 'heading': {
                const line = inline(node.content).trim();
                return line ? [indent + line] : [];
            }
            case 'bulletList':
            case 'orderedList': {
                const start = Number(node.attrs?.order ?? 1) || 1;
                return [
                    (node.content ?? [])
                        .map((item, i) => {
                            const mark = node.type === 'bulletList' ? '- ' : `${start + i}. `;
                            const [first = '', ...rest] = blocks(item.content, indent + '   ');
                            return [indent + mark + first.trimStart(), ...rest].join('\n');
                        })
                        .join('\n'),
                ];
            }
            case 'codeBlock':
                return [inline(node.content).replace(/^/gm, indent + '    ')];
            case 'blockquote':
                return blocks(node.content, indent + '> ');
            case 'rule':
                return [indent + '---'];
            case 'table':
                return [
                    (node.content ?? [])
                        .map(row => indent + (row.content ?? []).map(cell => blocks(cell.content).join(' ')).join(' | '))
                        .join('\n'),
                ];
            case 'mediaSingle':
            case 'mediaGroup':
                return [indent + '[attachment: see Jira]'];
            default:
                return node.content ? blocks(node.content, indent) : node.text ? [indent + node.text] : [];
        }
    });
}

/** Jira's rich text as plain text to read: paragraphs separated by a blank line. */
export function textOfAdf(doc: AdfNode | null | undefined): string {
    if (!doc) return '';
    return blocks(doc.content).join('\n\n');
}
