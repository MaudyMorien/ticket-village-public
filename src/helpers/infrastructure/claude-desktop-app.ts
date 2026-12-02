import { spawn } from 'node:child_process';
import { DesktopAppError, type DesktopApp } from '../application/ports.js';

// Escape codes, ^D and backspaces that `script` and claude put around their output.
// eslint-disable-next-line no-control-regex -- matching those control characters is the point
const TERMINAL_NOISE = /\x1b\[[0-9;?]*[A-Za-z]|\^D|\x08/g;
const APP_BUNDLE = 'com.anthropic.claudefordesktop';

/** Opens sessions in the Claude desktop app with `claude --desktop --resume <id>` (macOS). */
export class ClaudeDesktopApp implements DesktopApp {
    private readonly claudeBin: string;

    constructor(claudeBin: string) {
        this.claudeBin = claudeBin;
    }

    async open(sessionId: string): Promise<{ focused: boolean }> {
        const command = `claude --desktop --resume ${sessionId}`;
        const output = await this.run(sessionId, command);
        // A session that is still running in the app cannot be taken over; bring the app to the front instead.
        if (/open in another terminal|already open/i.test(output)) {
            await this.bringToFront(command);
            return { focused: true };
        }
        if (!/Opening session/i.test(output)) {
            throw new DesktopAppError((output || 'No answer from claude').trim().split('\n')[0] ?? '', command);
        }
        return { focused: false };
    }

    private run(sessionId: string, command: string): Promise<string> {
        return new Promise((resolve, reject) => {
            // `claude --desktop` refuses to run with redirected output, so give it a pseudo-terminal through macOS `script`.
            // stdin must be /dev/null ('ignore'): `script` cannot set up a terminal on top of a pipe.
            const child = spawn('script', ['-q', '/dev/null', this.claudeBin, '--desktop', '--resume', sessionId], {
                stdio: ['ignore', 'pipe', 'pipe'],
                timeout: 20000,
            });
            let stdout = '';
            let stderr = '';
            child.stdout.on('data', (chunk: Buffer) => {
                stdout += chunk.toString();
            });
            child.stderr.on('data', (chunk: Buffer) => {
                stderr += chunk.toString();
            });
            child.on('error', err => reject(new DesktopAppError(err.message, command)));
            child.on('close', () => resolve(stdout.replace(TERMINAL_NOISE, '').trim() || stderr.trim()));
        });
    }

    private bringToFront(command: string): Promise<void> {
        return new Promise((resolve, reject) => {
            spawn('open', ['-b', APP_BUNDLE], { stdio: 'ignore' }).on('close', code =>
                code === 0 ? resolve() : reject(new DesktopAppError('Could not bring the Claude app to the front.', command)),
            );
        });
    }
}
