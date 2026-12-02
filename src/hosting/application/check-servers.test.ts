import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CheckServers, type CloudServers } from './check-servers.js';

const NOW = Date.parse('2026-12-02T12:00:00Z');
const ID = 'ocid1.instance.oc1.eu-amsterdam-1.abc';

describe('CheckServers', () => {
    it('reads the server and a week of use, and tells whether it may be reclaimed', async () => {
        const asked: { from: string; compartment: string }[] = [];
        const cloud: CloudServers = {
            info: async () => ({ name: 'oracle', state: 'RUNNING', shape: 'VM.Standard.A1.Flex', compartmentId: 'ocid1.tenancy.x' }),
            usage: async (_id, compartment, from) => {
                asked.push({ from: from.toISOString(), compartment });
                return { cpu: [1, 2, 3, 30], memory: [10, 12] };
            },
            power: async () => {},
        };
        const check = new CheckServers(cloud, { now: () => NOW });
        await check.check([ID]);
        const server = check.latest([ID])[ID];
        assert.equal(server?.info?.state, 'RUNNING');
        assert.equal(server?.cpuP95, 30);
        assert.equal(server?.memoryP95, 12);
        assert.equal(server?.idle, 'busy');
        assert.deepEqual(asked, [{ from: '2026-11-25T12:00:00.000Z', compartment: 'ocid1.tenancy.x' }]);
    });

    it('says why it could not read the server', async () => {
        const cloud: CloudServers = {
            info: async () =>
                Promise.reject(
                    new Error('Oracle Cloud answered 401: The required information to complete authentication was not provided'),
                ),
            usage: async () => ({ cpu: [], memory: [] }),
            power: async () => {},
        };
        const check = new CheckServers(cloud, { now: () => NOW });
        await check.check([ID]);
        const server = check.latest([ID])[ID];
        assert.equal(server?.idle, 'unknown');
        assert.match(server?.error ?? '', /401/);
    });
});
