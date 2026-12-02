import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Comment } from '../../work/domain/work-item.js';
import { lettersFor } from './mail.js';

const NOW = Date.parse('2026-12-01T12:00:00Z');

const comment = (id: string, by: string, mentions: string[] = []): Comment => ({
    id,
    author: { accountId: by, name: by === 'me' ? 'Me' : 'Tester' },
    createdAt: `2026-12-01T0${id}:00:00Z`,
    text: `Comment ${id}`,
    mentions,
});

describe('lettersFor', () => {
    it('gives the comments by others after your own last one', () => {
        const letters = lettersFor(
            [comment('1', 'tester'), comment('2', 'me'), comment('3', 'tester', ['me']), comment('4', 'other')],
            'me',
            true,
            NOW,
        );
        assert.deepEqual(
            letters.map(l => [l.id, l.author, l.mentionsYou]),
            [
                ['3', 'Tester', true],
                ['4', 'Tester', false],
            ],
        );
    });

    it('has no letters once you answered', () => {
        assert.deepEqual(lettersFor([comment('1', 'tester'), comment('2', 'me')], 'me', true, NOW), []);
    });

    it("only brings mentions of you to someone else's house", () => {
        const letters = lettersFor([comment('1', 'tester'), comment('2', 'tester', ['me'])], 'me', false, NOW);
        assert.deepEqual(
            letters.map(l => l.id),
            ['2'],
        );
    });

    it('keeps the last five and shortens long ones', () => {
        const many = Array.from({ length: 7 }, (_, i) => comment(String(i + 1), 'tester'));
        many[6] = { ...many[6]!, text: 'x'.repeat(500) };
        const letters = lettersFor(many, 'me', true, NOW);
        assert.equal(letters.length, 5);
        assert.equal(letters.at(-1)?.text.length, 401);
    });

    it('leaves out comments older than two weeks', () => {
        const old = { ...comment('1', 'tester'), createdAt: '2026-11-01T09:00:00Z' };
        assert.deepEqual(
            lettersFor([old, comment('2', 'tester')], 'me', true, NOW).map(l => l.id),
            ['2'],
        );
    });
});
