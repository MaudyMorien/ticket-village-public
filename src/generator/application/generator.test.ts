import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Container } from '../domain/docker-environment.js';
import { type DockerEngine, Generator } from './generator.js';

const ENVS = [
    { name: 'cat', path: '/p/cat' },
    { name: 'web', path: '/p/web' },
];

class FakeEngine implements DockerEngine {
    up = true;
    startsOnRequest = true;
    log: string[] = [];
    failing = new Set<string>();
    boxes: Container[] = [{ name: 'app', project: 'cat', workingDir: '/p/cat', running: true }];
    /** Holds every restart until opened, to look at the generator half way. */
    gate: Promise<void> = Promise.resolve();
    available = async (): Promise<boolean> => this.up;
    start = async (): Promise<void> => {
        this.log.push('start docker');
        if (this.startsOnRequest) this.up = true;
    };
    containers = async (): Promise<Container[]> => this.boxes;
    restart = async (path: string): Promise<void> => {
        this.log.push(`restart ${path}`);
        await this.gate;
        if (this.failing.has(path)) throw new Error('no compose file');
    };
}

const setup = (engine = new FakeEngine()) => ({
    engine,
    generator: new Generator(engine, { environments: ENVS, engineTimeout: 30, engineInterval: 10 }),
});

describe('Generator', () => {
    it('restarts every environment in order, one at a time', async () => {
        const { engine, generator } = setup();
        let open = (): void => {};
        engine.gate = new Promise(resolve => (open = resolve));
        assert.equal(generator.wake(), true);
        assert.equal(generator.wake(), false, 'one wake-up at a time');
        assert.deepEqual(
            (await generator.status()).environments.map(e => e.state),
            ['restarting', 'waiting'],
        );
        open();
        await generator.settled();
        assert.deepEqual(engine.log, ['restart /p/cat', 'restart /p/web']);
        const status = await generator.status();
        assert.equal(status.busy, false);
        assert.deepEqual(
            status.environments.map(e => [e.name, e.state]),
            [
                ['cat', 'up'],
                ['web', 'down'],
            ],
        );
    });

    it('restarts only the one you asked for, and refuses a name it does not know', async () => {
        const { engine, generator } = setup();
        assert.equal(generator.wake(['nope']), false);
        assert.equal(generator.wake(['web']), true);
        await generator.settled();
        assert.deepEqual(engine.log, ['restart /p/web']);
    });

    it('starts docker first when it does not answer', async () => {
        const engine = new FakeEngine();
        engine.up = false;
        const { generator } = setup(engine);
        assert.equal((await generator.status()).engine, 'down');
        generator.wake();
        await generator.settled();
        assert.deepEqual(engine.log, ['start docker', 'restart /p/cat', 'restart /p/web']);
    });

    it('keeps the reason of a failed restart and goes on with the next one', async () => {
        const engine = new FakeEngine();
        engine.failing.add('/p/cat');
        const { generator } = setup(engine);
        generator.wake();
        await generator.settled();
        const cat = (await generator.status()).environments[0];
        assert.equal(cat?.state, 'failed');
        assert.equal(cat?.error, 'no compose file');
        assert.deepEqual(engine.log, ['restart /p/cat', 'restart /p/web']);
    });

    it('gives up when docker does not start', async () => {
        const engine = new FakeEngine();
        engine.up = false;
        engine.startsOnRequest = false;
        const { generator } = setup(engine);
        generator.wake();
        await generator.settled();
        assert.deepEqual(engine.log, ['start docker']);
        assert.equal((await generator.status()).environments[0]?.error, 'Docker did not start in time.');
    });
});
