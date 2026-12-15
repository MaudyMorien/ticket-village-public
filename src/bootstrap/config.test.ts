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
    it('reads a chicken as a pet, and the chicken that was a farm animal as the pig it became', () => {
        assert.deepEqual(parseRepos('acme/one:chicken/pig, acme/two:rabbit/chicken'), [
            { repo: 'acme/one', pet: 'chicken', farm: 'pig' },
            { repo: 'acme/two', pet: 'rabbit', farm: 'pig' },
        ]);
    });
    it('reads a parrot as a pet', () => {
        assert.deepEqual(parseRepos('acme/one:parrot/goat'), [{ repo: 'acme/one', pet: 'parrot', farm: 'goat' }]);
    });
    it('reads a goat as a farm animal', () => {
        assert.deepEqual(parseRepos('acme/one:chicken/goat'), [{ repo: 'acme/one', pet: 'chicken', farm: 'goat' }]);
    });
    it('reads a turtle and a guinea pig as pets', () => {
        assert.deepEqual(parseRepos('acme/one:turtle/horse,acme/two:guineaPig/alpaca'), [
            { repo: 'acme/one', pet: 'turtle', farm: 'horse' },
            { repo: 'acme/two', pet: 'guineaPig', farm: 'alpaca' },
        ]);
    });
    it('reads an alpaca and a horse as farm animals', () => {
        assert.deepEqual(parseRepos('acme/one:chicken/alpaca,acme/two:dog/horse'), [
            { repo: 'acme/one', pet: 'chicken', farm: 'alpaca' },
            { repo: 'acme/two', pet: 'dog', farm: 'horse' },
        ]);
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
    it('reads an Oracle Cloud API key only when all of it is filled in', () => {
        const oci = {
            OCI_TENANCY: 't',
            OCI_USER: 'u',
            OCI_FINGERPRINT: 'f',
            OCI_KEY_FILE: '~/.oci/village.pem',
            OCI_REGION: 'eu-amsterdam-1',
            HOME: '/Users/me',
        };
        assert.deepEqual(config(oci).oci, {
            tenancy: 't',
            user: 'u',
            fingerprint: 'f',
            keyFile: '/Users/me/.oci/village.pem',
            region: 'eu-amsterdam-1',
        });
        assert.equal(config({ ...oci, OCI_REGION: '' }).oci, null);
    });
    it('leaves out dependabot unless told otherwise; empty means nobody', () => {
        assert.deepEqual(config({}).github.ignoreAuthors, ['dependabot']);
        assert.deepEqual(config({ GITHUB_IGNORE_AUTHORS: 'dependabot, renovate' }).github.ignoreAuthors, ['dependabot', 'renovate']);
        assert.deepEqual(config({ GITHUB_IGNORE_AUTHORS: '' }).github.ignoreAuthors, []);
    });
    it('lets three helpers work at once and waits below 15% free memory, unless told otherwise', () => {
        assert.equal(config({}).helpers.maxWorking, 3);
        assert.equal(config({}).helpers.minMemoryFree, 15);
        const cfg = config({ MAX_WORKING_HELPERS: '0', MIN_FREE_MEMORY: '120' });
        assert.equal(cfg.helpers.maxWorking, 0);
        assert.equal(cfg.helpers.minMemoryFree, 100);
        assert.equal(config({ MAX_WORKING_HELPERS: 'lots' }).helpers.maxWorking, 3);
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
