#!/usr/bin/env node
// Runs Ticket Village as a background service: a LaunchAgent on macOS, a systemd user service on Linux
// (ADR 0020, 0035). It starts when you log in and comes back after a crash.
//
//   npm run agent:install     build, write the service and start it (again)
//   npm run agent:restart     build and restart it, after a pull or a change
//   npm run agent:status      whether it runs, and where its log is
//   npm run agent:uninstall   stop it and remove the service
//
// The service runs the built server (dist/), not the watcher of `npm run dev`. Helpers keep running in tmux
// when it stops or restarts, as with `npm start`.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { homedir, userInfo } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LABEL = 'local.ticket-village';
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const LOG = join(ROOT, 'state', 'server.log');

/** The port from .env, as the server reads it. */
function port() {
    const env = existsSync(join(ROOT, '.env')) ? readFileSync(join(ROOT, '.env'), 'utf8') : '';
    return Number(env.match(/^\s*PORT\s*=\s*["']?(\d+)/m)?.[1] ?? 4747);
}

/** Node from your PATH (/opt/homebrew/bin/node survives a brew upgrade; the Cellar path does not). */
function nodeBin() {
    for (const dir of (process.env.PATH ?? '').split(delimiter)) {
        if (dir && existsSync(join(dir, 'node'))) return join(dir, 'node');
    }
    return process.execPath;
}

/** What goes into the service file; the files themselves are made by the built src/bootstrap/service-unit.ts. */
const spec = () => ({
    label: LABEL,
    node: nodeBin(),
    server: join(ROOT, 'dist', 'bootstrap', 'server.js'),
    root: ROOT,
    path: process.env.PATH ?? '/usr/bin:/bin',
    log: LOG,
});
const units = () => import(new URL('../dist/bootstrap/service-unit.js', import.meta.url).href);

/** Whether something already listens on the port: `npm run dev` in a terminal, say. */
const portInUse = number =>
    new Promise(resolve => {
        const socket = connect({ port: number, host: '127.0.0.1' });
        socket.once('connect', () => {
            socket.destroy();
            resolve(true);
        });
        socket.once('error', () => resolve(false));
    });

const sh = (cmd, ...args) => execFileSync(cmd, args, { stdio: 'pipe' }).toString();
const tryRun = (cmd, ...args) => {
    try {
        return sh(cmd, ...args);
    } catch {
        return null;
    }
};

/** launchd: a LaunchAgent in ~/Library/LaunchAgents. */
function launchd() {
    const file = join(homedir(), 'Library', 'LaunchAgents', `${LABEL}.plist`);
    const domain = `gui/${userInfo().uid}`;
    const service = `${domain}/${LABEL}`;
    const loaded = () => tryRun('launchctl', 'print', service);
    return {
        name: 'LaunchAgent',
        file,
        render: async () => (await units()).launchdPlist(spec()),
        loaded: () => loaded() !== null,
        stop: () => loaded() && sh('launchctl', 'bootout', service),
        // Written and loaded: from your next login it starts by itself.
        start: () => sh('launchctl', 'bootstrap', domain, file),
        restart: () => sh('launchctl', 'kickstart', '-k', service),
        state() {
            const info = loaded();
            if (!info) return null;
            const pid = info.match(/^\s*pid = (\d+)$/m)?.[1];
            return `${info.match(/^\s*state = (.+)$/m)?.[1] ?? 'unknown'}${pid ? ` (pid ${pid})` : ''}`;
        },
        enableOnly: () => {},
        forget: () => {},
    };
}

/** systemd: a user service in ~/.config/systemd/user, started with your login session. */
function systemd() {
    const name = 'ticket-village.service';
    const file = join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'systemd', 'user', name);
    const ctl = (...args) => sh('systemctl', '--user', ...args);
    const active = () => tryRun('systemctl', '--user', 'is-active', name)?.trim() === 'active';
    return {
        name: 'systemd user service',
        file,
        render: async () => (await units()).systemdUnit(spec()),
        loaded: active,
        stop: () => active() && ctl('stop', name),
        start: () => {
            ctl('daemon-reload');
            ctl('enable', '--now', name);
        },
        restart: () => ctl('restart', name),
        state() {
            if (!active()) return null;
            const pid = tryRun('systemctl', '--user', 'show', '-p', 'MainPID', '--value', name)?.trim();
            return `running${pid && pid !== '0' ? ` (pid ${pid})` : ''}`;
        },
        // The port is taken: enable it for the next login without starting it now.
        enableOnly: () => {
            ctl('daemon-reload');
            ctl('enable', name);
        },
        forget: () => {
            tryRun('systemctl', '--user', 'disable', name);
            ctl('daemon-reload');
        },
    };
}

const manager = { darwin: launchd, linux: systemd }[process.platform]?.();

async function install() {
    const wasLoaded = manager.loaded();
    if (wasLoaded) manager.stop();
    mkdirSync(dirname(manager.file), { recursive: true });
    mkdirSync(join(ROOT, 'state'), { recursive: true });
    writeFileSync(manager.file, await manager.render());
    const number = port();
    if (await portInUse(number)) {
        manager.enableOnly();
        console.log(`Wrote ${manager.file}.`);
        console.log(`Port ${number} is in use, probably by a village you started yourself. Stop that one,`);
        console.log('then run `npm run agent:install` again; from your next login it starts on its own anyway.');
        return;
    }
    manager.start();
    console.log(`Ticket Village runs as a ${manager.name} at http://localhost:${number}`);
    console.log(`It starts when you log in and comes back after a crash. Log: ${LOG}`);
}

function restart() {
    if (!manager.loaded()) {
        console.log('The service is not running; `npm run agent:install` starts it.');
        process.exitCode = 1;
        return;
    }
    manager.restart();
    console.log('Ticket Village restarted.');
}

function status() {
    const state = manager.state();
    if (!state) {
        console.log(existsSync(manager.file) ? 'Installed, but not running.' : 'Not installed.');
        return;
    }
    console.log(`${state} at http://localhost:${port()}. Log: ${LOG}`);
}

function uninstall() {
    manager.stop();
    rmSync(manager.file, { force: true });
    manager.forget();
    console.log(`The ${manager.name} is gone; start the village yourself with \`npm start\` again.`);
}

if (!manager) {
    console.error('A background service is set up on macOS and Linux; elsewhere use `npm start` or your own service manager.');
    process.exit(1);
}
const command = process.argv[2];
const commands = { install, restart, status, uninstall };
if (!commands[command]) {
    console.error('Use install, restart, status or uninstall.');
    process.exit(1);
}
await commands[command]();
