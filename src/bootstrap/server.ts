// Starts Ticket Village: `npm start`, or `npm run dev` to restart on every change.
import { createServer } from 'node:http';
import { join } from 'node:path';
import { compose } from './composition-root.js';
import { config } from './config.js';
import { loadEnv } from './env.js';
import { ROOT } from './paths.js';

loadEnv(join(ROOT, '.env'));
const cfg = config();
const village = compose(cfg);

// Only on 127.0.0.1: the village can start processes on your machine.
createServer((req, res) => void village.handle(req, res)).listen(cfg.port, '127.0.0.1', () => {
    const restored = village.restoreHelpers();
    const still = restored ? ` (${restored} helper${restored === 1 ? '' : 's'} still running)` : '';
    console.log(`Ticket Village is open at http://localhost:${cfg.port}${still}`);
});

// Helpers run in tmux and keep running: on a stop or restart the server only lets go of them.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => {
        village.detachHelpers();
        process.exit(0);
    });
}
