import { execFileSync } from 'node:child_process';
import type { Workspace } from '../application/ports.js';

export class GitWorkspace implements Workspace {
    branchOf(cwd: string): string {
        try {
            return execFileSync('git', ['-C', cwd, 'branch', '--show-current'], {
                encoding: 'utf8',
                timeout: 1500,
                stdio: ['ignore', 'pipe', 'ignore'],
            }).trim();
        } catch {
            return '';
        }
    }
}
