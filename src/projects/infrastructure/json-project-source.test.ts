import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { JsonProjectSource } from './json-project-source.js';

const write = (body: unknown): string => {
    const file = join(mkdtempSync(join(tmpdir(), 'village-projects-')), 'projects.json');
    writeFileSync(file, JSON.stringify(body));
    return file;
};

describe('JsonProjectSource', () => {
    it('reads projects, with ~ for your home folder', () => {
        const file = write({
            projects: [
                {
                    name: 'MTG-Oracle',
                    path: '~/Projects/MTG-Oracle',
                    repo: 'someone/MTG-Oracle',
                    building: 'workshop',
                    pet: 'cat',
                    with: ['Robin'],
                },
            ],
        });
        assert.deepEqual(new JsonProjectSource(file, '/Users/me').list(), [
            {
                id: 'mtg-oracle',
                name: 'MTG-Oracle',
                path: '/Users/me/Projects/MTG-Oracle',
                repo: 'someone/MTG-Oracle',
                building: 'workshop',
                pet: 'cat',
                with: ['Robin'],
            },
        ]);
    });

    it('fills in a building and leaves out what it cannot use', () => {
        const file = write({
            projects: [
                { name: 'One', path: '/a', repo: 'not a repo', building: 'castle' },
                { name: 'Two', path: '/b' },
                { name: 'One again', id: 'one', path: '/c' },
                { name: 'No folder' },
                { path: '/no-name' },
            ],
        });
        const projects = new JsonProjectSource(file, '/Users/me').list();
        assert.deepEqual(
            projects.map(p => [p.id, p.repo, p.building, p.pet]),
            [
                ['one', null, 'windmill', 'dog'],
                ['two', null, 'workshop', 'dog'],
            ],
        );
    });

    it('has no projects without a file', () => {
        assert.deepEqual(new JsonProjectSource('/nowhere/projects.json', '/Users/me').list(), []);
    });
});
