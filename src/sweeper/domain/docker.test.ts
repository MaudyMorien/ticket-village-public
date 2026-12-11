import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCacheBytes, dockerBytes, ofEnvironment, parseStopped, unusedImages } from './docker.js';

describe('dockerBytes', () => {
    it('reads the sizes docker writes', () => {
        assert.equal(dockerBytes('1.2GB'), 1.2e9);
        assert.equal(dockerBytes('227kB (virtual 33MB)'), 227e3);
        assert.equal(dockerBytes('0B'), 0);
        assert.equal(dockerBytes('N/A'), 0);
    });
});

describe('parseStopped', () => {
    it('reads the containers with their own size', () => {
        assert.deepEqual(
            parseStopped('21574b397c2b\tshopadm_mailhog\taxllent/mailpit\tExited (0) 36 hours ago\t\t227kB (virtual 33MB)\n'),
            [
                {
                    id: '21574b397c2b',
                    name: 'shopadm_mailhog',
                    image: 'axllent/mailpit',
                    status: 'Exited (0) 36 hours ago',
                    workingDir: '',
                    bytes: 227e3,
                },
            ],
        );
    });
});

describe('unusedImages', () => {
    const LINES = [
        'aaa111\tmtg-oracle\ttest\t2 weeks ago\t145MB',
        'aaa111\tmtg-oracle\tlatest\t2 weeks ago\t145MB',
        'bbb222\tphp\t8.3\t3 months ago\t1.1GB',
        'ccc333\t<none>\t<none>\t5 months ago\t900MB',
    ].join('\n');

    it('keeps the images a container uses, and names a dangling one untagged', () => {
        assert.deepEqual(unusedImages(LINES, ['sha256:bbb222ffff']), [
            { id: 'aaa111', name: 'mtg-oracle:test', created: '2 weeks ago', bytes: 145e6 },
            { id: 'ccc333', name: 'untagged', created: '5 months ago', bytes: 900e6 },
        ]);
    });
});

describe('buildCacheBytes', () => {
    it('finds the build cache row', () => {
        const lines = '{"Type":"Images","Size":"34GB"}\n{"Type":"Build Cache","Size":"4.559GB"}\n';
        assert.equal(buildCacheBytes(lines), 4.559e9);
        assert.equal(buildCacheBytes(''), 0);
    });
});

describe('ofEnvironment', () => {
    it('is a container started by compose in one of the environments', () => {
        assert.equal(ofEnvironment({ workingDir: '/p/cat' }, ['/p/cat/']), true);
        assert.equal(ofEnvironment({ workingDir: '/p/husol' }, ['/p/cat']), false);
        assert.equal(ofEnvironment({ workingDir: '' }, ['/p/cat']), false);
    });
});
