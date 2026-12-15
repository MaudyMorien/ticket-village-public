import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { type AdfNode, textOfAdf } from './adf-text.js';

const p = (...content: AdfNode[]): AdfNode => ({ type: 'paragraph', content });
const t = (text: string): AdfNode => ({ type: 'text', text });

describe('textOfAdf', () => {
    it('is empty without a description', () => {
        assert.equal(textOfAdf(null), '');
    });
    it('reads paragraphs, headings, lists, mentions and links as plain text', () => {
        const doc = {
            type: 'doc',
            content: [
                { type: 'heading', attrs: { level: 2 }, content: [t('Goal')] },
                p(t('Ask '), { type: 'mention', attrs: { text: '@Jelle' } }, t(' about '), {
                    type: 'inlineCard',
                    attrs: { url: 'https://x.test/1' },
                }),
                {
                    type: 'bulletList',
                    content: [
                        { type: 'listItem', content: [p(t('one'))] },
                        {
                            type: 'listItem',
                            content: [p(t('two')), { type: 'orderedList', content: [{ type: 'listItem', content: [p(t('deeper'))] }] }],
                        },
                    ],
                },
                { type: 'codeBlock', content: [t('a = 1')] },
                { type: 'mediaSingle', content: [{ type: 'media' }] },
            ],
        };
        assert.equal(
            textOfAdf(doc),
            ['Goal', 'Ask @Jelle about https://x.test/1', '- one\n- two\n   1. deeper', '    a = 1', '[attachment: see Jira]'].join('\n\n'),
        );
    });
    it('reads a table row by row', () => {
        const cell = (s: string) => ({ type: 'tableCell', content: [p(t(s))] });
        const doc = { type: 'doc', content: [{ type: 'table', content: [{ type: 'tableRow', content: [cell('a'), cell('b')] }] }] };
        assert.equal(textOfAdf(doc), 'a | b');
    });
});
