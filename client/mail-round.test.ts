import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Letter } from '../contract/index.js';
import type { House } from './layout.js';
import { toDeliver } from './mail-round.js';

const letter = (id: string, mentionsYou = false): Letter => ({ id, author: 'Anna', at: '2026-12-04T10:00:00Z', text: 'Hi', mentionsYou });
const house = (key: string, owner: string, mail: Letter[]): House => ({ key, owner, mail }) as unknown as House;

describe('toDeliver', () => {
    it('goes to your houses with a letter not brought yet', () => {
        const houses = [house('CAM-1', 'me', [letter('1'), letter('2')]), house('CAM-2', 'me', [letter('3')]), house('CAM-3', 'me', [])];
        assert.deepEqual(
            toDeliver(houses, new Set(['1', '3'])).map(h => h.key),
            ['CAM-1'],
        );
    });
    it("goes to someone else's house only with a letter that mentions you", () => {
        const houses = [house('CAM-4', 'anna', [letter('4')]), house('CAM-5', 'anna', [letter('5', true)])];
        assert.deepEqual(
            toDeliver(houses, new Set()).map(h => h.key),
            ['CAM-5'],
        );
    });
});
