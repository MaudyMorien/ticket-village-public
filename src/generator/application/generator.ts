import type { Chore, Container, DockerEnvironment, EnvironmentStatus } from '../domain/docker-environment.js';
import { statusOf } from '../domain/docker-environment.js';

/** Port: docker on this computer. */
export interface DockerEngine {
    /** Whether docker answers. */
    available(): Promise<boolean>;
    /** Starts docker itself, such as the Docker Desktop app. */
    start(): Promise<void>;
    containers(): Promise<Container[]>;
    /** Stops the environment in this folder and starts it again, creating what is missing. */
    restart(path: string): Promise<void>;
}

export type EngineState = 'up' | 'down' | 'starting';

export interface GeneratorStatus {
    engine: EngineState;
    /** Whether a wake-up is going on. */
    busy: boolean;
    environments: EnvironmentStatus[];
}

export interface GeneratorSettings {
    environments: DockerEnvironment[];
    /** How long to wait for docker to start, in milliseconds. */
    engineTimeout: number;
    /** How often to ask whether docker started yet. */
    engineInterval: number;
}

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

/**
 * The generator house: reads how the docker environments of your projects are doing, and wakes up the
 * village by restarting them one by one, in the order of .env (the first one may hold a proxy the others
 * need). Docker itself is started first when it does not answer. One wake-up at a time.
 */
export class Generator {
    private readonly engine: DockerEngine;
    private readonly settings: GeneratorSettings;
    private readonly chores = new Map<string, Chore>();
    private readonly errors = new Map<string, string>();
    private startingEngine = false;
    private running: Promise<void> | null = null;

    constructor(engine: DockerEngine, settings: GeneratorSettings) {
        this.engine = engine;
        this.settings = settings;
    }

    async status(): Promise<GeneratorStatus> {
        const up = await this.engine.available().catch(() => false);
        const containers = up ? await this.engine.containers().catch(() => []) : [];
        return {
            engine: up ? 'up' : this.startingEngine ? 'starting' : 'down',
            busy: this.running !== null,
            environments: this.settings.environments.map(env =>
                statusOf(env, containers, this.chores.get(env.name) ?? null, this.errors.get(env.name) ?? null),
            ),
        };
    }

    /**
     * Restarts the environments with these names, or all of them, in the background. Returns false when a
     * wake-up is going on already or a name is unknown.
     */
    wake(names: string[] | null = null): boolean {
        if (this.running) return false;
        const chosen = names ? this.settings.environments.filter(env => names.includes(env.name)) : this.settings.environments;
        if (!chosen.length || (names && chosen.length !== names.length)) return false;
        for (const env of chosen) {
            this.chores.set(env.name, 'waiting');
            this.errors.delete(env.name);
        }
        this.running = this.restartAll(chosen).finally(() => {
            this.running = null;
            this.chores.clear();
        });
        return true;
    }

    /** For tests: resolves when the wake-up going on is done. */
    settled(): Promise<void> {
        return this.running ?? Promise.resolve();
    }

    private async restartAll(chosen: DockerEnvironment[]): Promise<void> {
        if (!(await this.engine.available().catch(() => false))) {
            const reason = await this.startEngine();
            if (reason) {
                for (const env of chosen) this.errors.set(env.name, reason);
                return;
            }
        }
        for (const env of chosen) {
            this.chores.set(env.name, 'restarting');
            try {
                await this.engine.restart(env.path);
            } catch (err) {
                this.errors.set(env.name, err instanceof Error ? err.message : String(err));
            }
            this.chores.delete(env.name);
        }
    }

    /** Starts docker and waits until it answers; the reason when it does not. */
    private async startEngine(): Promise<string | null> {
        this.startingEngine = true;
        try {
            await this.engine.start();
            for (let waited = 0; waited < this.settings.engineTimeout; waited += this.settings.engineInterval) {
                if (await this.engine.available().catch(() => false)) return null;
                await sleep(this.settings.engineInterval);
            }
            return 'Docker did not start in time.';
        } catch (err) {
            return `Could not start docker: ${err instanceof Error ? err.message : String(err)}`;
        } finally {
            this.startingEngine = false;
        }
    }
}
