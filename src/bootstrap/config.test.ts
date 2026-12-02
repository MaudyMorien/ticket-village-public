import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { config, parseAccApps, parseDockerEnvs, parseRepos, timeOfDay } from './config.js';

describe('parseRepos', () => {
    it('reads repositories with their animals', () => {
        assert.deepEqual(parseRepos('acme/one:cat/cow, acme/two'), [
            { repo: 'acme/one', pet: 'cat', farm: 'cow' },
            { repo: 'acme/two', pet: 'dog', farm: 'sheep' },
        ]);
    });
    it('falls back to dog and sheep for unknown animals', () => {
        assert.deepEqual(parseRepos('acme/one:dragon/unicorn'), [{ repo: 'acme/one', pet: 'dog', farm: 'sheep' }]);
    });
});

describe('config', () => {
    it('has sensible defaults', () => {
        const cfg = config({});
        assert.equal(cfg.port, 4747);
        assert.equal(cfg.jira.jql, 'sprint in openSprints() ORDER BY updated DESC');
        assert.deepEqual(cfg.jira.projects, []);
        assert.equal(cfg.github.mergedDays, 14);
    });
    it('upper-cases project keys', () => {
        assert.deepEqual(config({ JIRA_PROJECTS: 'cam, web' }).jira.projects, ['CAM', 'WEB']);
    });
});

describe('timeOfDay', () => {
    it('reads the stand-up time, and nothing that is not a time', () => {
        assert.equal(timeOfDay('9:30'), '09:30');
        assert.equal(timeOfDay(' 09.45 '), '09:45');
        assert.equal(timeOfDay('24:00'), null);
        assert.equal(timeOfDay(''), null);
        assert.equal(timeOfDay(undefined), null);
    });
});

describe('parseAccApps', () => {
    it('reads the acceptance apps with their folder and address', () => {
        assert.deepEqual(parseAccApps('CAT=shopadm=http://{key}.cat.acc.example/, Admin=admin, broken'), [
            { name: 'CAT', folder: 'shopadm', url: 'http://{key}.cat.acc.example/' },
            { name: 'Admin', folder: 'admin', url: null },
        ]);
    });
});

describe('parseDockerEnvs', () => {
    it('names each folder after itself, with ~ for your home folder', () => {
        assert.deepEqual(parseDockerEnvs('~/Projects/shop-admin/, /srv/web', '/Users/me'), [
            { name: 'shop-admin', path: '/Users/me/Projects/shop-admin' },
            { name: 'web', path: '/srv/web' },
        ]);
        assert.deepEqual(parseDockerEnvs('', '/Users/me'), []);
    });
});
