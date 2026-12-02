import { type PowerAction, powerActionFor } from '../domain/server.js';
import type { CheckServers, CloudServers } from './check-servers.js';

export type PowerResult = { ok: true; action: PowerAction; name: string } | { ok: false; status: 404 | 409 | 502; error: string };

/**
 * Restarts a project's server, or starts it when it is stopped (ADR 0027). The project is named, not the
 * server: only servers in projects.json can be touched. The state is read first, so a server that is
 * already starting or stopping is left alone.
 */
export class PowerServer {
    private readonly cloud: CloudServers;
    private readonly servers: Pick<CheckServers, 'forget'>;
    private readonly serverOf: (project: string) => string | null;

    constructor(cloud: CloudServers, servers: Pick<CheckServers, 'forget'>, serverOf: (project: string) => string | null) {
        this.cloud = cloud;
        this.servers = servers;
        this.serverOf = serverOf;
    }

    async execute(project: string): Promise<PowerResult> {
        const id = this.serverOf(project);
        if (!id) return { ok: false, status: 404, error: 'That project has no server.' };
        try {
            const info = await this.cloud.info(id);
            const action = powerActionFor(info.state);
            if (!action) return { ok: false, status: 409, error: `The server is ${info.state.toLowerCase()}; try again in a moment.` };
            await this.cloud.power(id, action);
            this.servers.forget(id);
            return { ok: true, action, name: info.name };
        } catch (err) {
            return { ok: false, status: 502, error: err instanceof Error ? err.message : String(err) };
        }
    }
}
