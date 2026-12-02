import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { indexTitles, kindOf, parseNote, titleFrom } from './book.js';

describe('memory notes', () => {
    it('reads the frontmatter, also nested and quoted, and the text', () => {
        const note = parseNote(
            '---\nname: always-update-docs\ndescription: "Docs, too"\nmetadata:\n  type: feedback\n  modified: 2026-11-20T12:59:14.169Z\n---\n\nEvery change ships with docs.\n',
        );
        assert.deepEqual(note.fields, {
            name: 'always-update-docs',
            description: 'Docs, too',
            type: 'feedback',
            modified: '2026-11-20T12:59:14.169Z',
        });
        assert.equal(note.text, 'Every change ships with docs.');
        assert.deepEqual(parseNote('Just text').fields, {});
    });

    it('takes the titles from the index', () => {
        assert.deepEqual(
            indexTitles('- [Always update docs](always-update-docs.md) — every change\n- [Live server](docker.md): the server\nnot a line'),
            {
                'always-update-docs.md': 'Always update docs',
                'docker.md': 'Live server',
            },
        );
    });

    it('makes a title from a name and knows the kinds', () => {
        assert.equal(titleFrom('feedback_docker-commands.md'), 'Docker commands');
        assert.equal(kindOf('project'), 'project');
        assert.equal(kindOf('memory'), 'other');
    });
});
