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
                site: null,
            },
        ]);
    });

    it('reads a live site with the server address and deploy workflow, leaving out what it cannot use', () => {
        const file = write({
            projects: [
                {
                    name: 'A',
                    path: '/a',
                    site: 'https://a.example',
                    ip: '1.2.3.4',
                    deploy: 'deploy.yml',
                    server: 'ocid1.instance.oc1.eu-amsterdam-1.abc',
                },
                { name: 'B', path: '/b', site: 'https://b.example/app', ip: 'not an ip', deploy: 'rm -rf' },
                { name: 'C', path: '/c', site: 'ftp://c.example' },
                { name: 'D', path: '/d', site: 'not a url' },
            ],
        });
        assert.deepEqual(
            new JsonProjectSource(file, '/Users/me').list().map(p => p.site),
            [
                { url: 'https://a.example/', ip: '1.2.3.4', deployWorkflow: 'deploy.yml', server: 'ocid1.instance.oc1.eu-amsterdam-1.abc' },
                { url: 'https://b.example/app', ip: null, deployWorkflow: null, server: null },
                null,
                null,
            ],
        );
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
