#!/usr/bin/env node
// Runs Ticket Village as a macOS LaunchAgent: it starts when you log in and comes back after a crash.
//
//   npm run agent:install     build, write the agent and start it (again)
//   npm run agent:restart     build and restart it, after a pull or a change
//   npm run agent:status      whether it runs, and where its log is
//   npm run agent:uninstall   stop it and remove the agent
//
// The agent runs the built server (dist/), not the watcher of `npm run dev`. Helpers keep running in tmux
// when it stops or restarts, as with `npm start`.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { homedir, userInfo } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LABEL = 'local.ticket-village';
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const PLIST = join(homedir(), 'Library', 'LaunchAgents', `${LABEL}.plist`);
const LOG = join(ROOT, 'state', 'server.log');
const DOMAIN = `gui/${userInfo().uid}`;
const SERVICE = `${DOMAIN}/${LABEL}`;

const xml = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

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

const launchctl = (...args) => execFileSync('launchctl', args, { stdio: 'pipe' }).toString();

function loaded() {
    try {
        return launchctl('print', SERVICE);
    } catch {
        return null;
    }
}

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

function plist() {
    // launchd starts with a bare PATH; the helpers need tmux, claude, git, gh, docker and ssh from yours.
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key><string>${LABEL}</string>
    <key>ProgramArguments</key>
    <array>
        <string>${xml(nodeBin())}</string>
        <string>${xml(join(ROOT, 'dist', 'bootstrap', 'server.js'))}</string>
    </array>
    <key>WorkingDirectory</key><string>${xml(ROOT)}</string>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key><string>${xml(process.env.PATH ?? '/usr/bin:/bin')}</string>
    </dict>
    <key>RunAtLoad</key><true/>
    <!-- Back after a crash, not after a clean stop. -->
    <key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict>
    <key>ThrottleInterval</key><integer>10</integer>
    <!-- The helpers' tmux server must outlive the village. -->
    <key>AbandonProcessGroup</key><true/>
    <key>StandardOutPath</key><string>${xml(LOG)}</string>
    <key>StandardErrorPath</key><string>${xml(LOG)}</string>
</dict>
</plist>
`;
}

async function install() {
    const wasLoaded = loaded() !== null;
    if (wasLoaded) launchctl('bootout', SERVICE);
    mkdirSync(join(homedir(), 'Library', 'LaunchAgents'), { recursive: true });
    mkdirSync(join(ROOT, 'state'), { recursive: true });
    writeFileSync(PLIST, plist());
    const number = port();
    if (await portInUse(number)) {
        console.log(`Wrote ${PLIST}.`);
        console.log(`Port ${number} is in use, probably by a village you started yourself. Stop that one,`);
        console.log('then run `npm run agent:install` again; from your next login it starts on its own anyway.');
        return;
    }
    launchctl('bootstrap', DOMAIN, PLIST);
    console.log(`Ticket Village runs as a LaunchAgent at http://localhost:${number}`);
    console.log(`It starts when you log in and comes back after a crash. Log: ${LOG}`);
}

function restart() {
    if (!loaded()) {
        console.log('The agent is not running; `npm run agent:install` starts it.');
        process.exitCode = 1;
        return;
    }
    launchctl('kickstart', '-k', SERVICE);
    console.log('Ticket Village restarted.');
}

function status() {
    const info = loaded();
    if (!info) {
        console.log(existsSync(PLIST) ? 'Installed, but not running.' : 'Not installed.');
        return;
    }
    const state = info.match(/^\s*state = (.+)$/m)?.[1] ?? 'unknown';
    const pid = info.match(/^\s*pid = (\d+)$/m)?.[1];
    console.log(`${state}${pid ? ` (pid ${pid})` : ''} at http://localhost:${port()}. Log: ${LOG}`);
}

function uninstall() {
    if (loaded()) launchctl('bootout', SERVICE);
    rmSync(PLIST, { force: true });
    console.log('The LaunchAgent is gone; start the village yourself with `npm start` again.');
}

if (process.platform !== 'darwin') {
    console.error('A LaunchAgent is a macOS thing; on other systems use `npm start` or your own service manager.');
    process.exit(1);
}
const command = process.argv[2];
const commands = { install, restart, status, uninstall };
if (!commands[command]) {
    console.error('Use install, restart, status or uninstall.');
    process.exit(1);
}
await commands[command]();
