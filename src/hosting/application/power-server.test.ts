import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PowerAction } from '../domain/server.js';
import type { CloudServers } from './check-servers.js';
import { PowerServer } from './power-server.js';

const ID = 'ocid1.instance.oc1.x';

function power(state: string, fails = false) {
    const done: [string, PowerAction][] = [];
    const forgotten: string[] = [];
    const cloud: CloudServers = {
        info: async () => ({ name: 'Expensive Paper', state, shape: 'VM.Standard.A1.Flex', compartmentId: 'c' }),
        usage: async () => ({ cpu: [], memory: [] }),
        power: async (id, action) => {
            if (fails) throw new Error('Oracle Cloud answered 404: Authorization failed or requested resource not found.');
            done.push([id, action]);
        },
    };
    const use = new PowerServer(cloud, { forget: id => forgotten.push(id) }, project => (project === 'mtg-oracle' ? ID : null));
    return { use, done, forgotten };
}

describe('PowerServer', () => {
    it('restarts a running server and reads it again afterwards', async () => {
        const { use, done, forgotten } = power('RUNNING');
        assert.deepEqual(await use.execute('mtg-oracle'), { ok: true, action: 'restart', name: 'Expensive Paper' });
        assert.deepEqual(done, [[ID, 'restart']]);
        assert.deepEqual(forgotten, [ID]);
    });

    it('starts a stopped server', async () => {
        const { use, done } = power('STOPPED');
        assert.equal((await use.execute('mtg-oracle')).ok, true);
        assert.deepEqual(done, [[ID, 'start']]);
    });

    it('leaves a server alone that is between states, or of another project', async () => {
        const starting = power('STARTING');
        assert.deepEqual(await starting.use.execute('mtg-oracle'), {
            ok: false,
            status: 409,
            error: 'The server is starting; try again in a moment.',
        });
        assert.deepEqual(starting.done, []);
        assert.equal((await starting.use.execute('other')).ok, false);
    });

    it('says what Oracle said when it may not', async () => {
        const { use } = power('RUNNING', true);
        const result = await use.execute('mtg-oracle');
        assert.equal(result.ok, false);
        assert.match(result.ok ? '' : result.error, /404/);
    });
});
