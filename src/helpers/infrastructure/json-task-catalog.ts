import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { TaskCatalogSource } from '../application/ports.js';
import type { TaskCatalog } from '../domain/task.js';

/** tasks.json in the project, or your own tasks.local.json when it exists. */
export class JsonTaskCatalog implements TaskCatalogSource {
    private readonly root: string;

    constructor(root: string) {
        this.root = root;
    }

    async read(): Promise<TaskCatalog> {
        const local = join(this.root, 'tasks.local.json');
        return JSON.parse(await readFile(existsSync(local) ? local : join(this.root, 'tasks.json'), 'utf8')) as TaskCatalog;
    }
}
