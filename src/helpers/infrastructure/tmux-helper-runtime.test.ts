import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { describe, it } from 'node:test';
import { sent, TMUX_TIMEOUT } from './tmux-helper-runtime.js';

describe('sent', () => {
    it('lets a tmux command that worked pass', () => {
        assert.doesNotThrow(() => sent(spawnSync('true', [], { encoding: 'utf8' })));
    });

    it('fails with tmux’s own words, or says it timed out (ADR 0056)', () => {
        assert.throws(() => sent(spawnSync('sh', ['-c', 'echo "no such pane" >&2; exit 1'], { encoding: 'utf8' })), /no such pane/);
        const hung = spawnSync('sleep', ['5'], { encoding: 'utf8', timeout: 50, killSignal: 'SIGKILL' });
        assert.throws(() => sent(hung), new RegExp(`within ${TMUX_TIMEOUT / 1000} seconds`));
    });
});
