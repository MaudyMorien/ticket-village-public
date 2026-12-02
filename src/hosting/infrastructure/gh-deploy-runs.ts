import type { DeployRuns } from '../application/check-sites.js';
import type { DeployRun } from '../domain/site.js';

/** Runs the gh CLI with these arguments and gives its output. */
export type GhRunner = (args: string[]) => Promise<string>;

interface GhRun {
    status?: string;
    conclusion?: string;
    headSha?: string;
    headBranch?: string;
    createdAt?: string;
    url?: string;
}

/** The runs of a deploy workflow and how far a branch got since, read through the `gh` CLI with your login. */
export class GhDeployRuns implements DeployRuns {
    private readonly run: GhRunner;

    constructor(run: GhRunner) {
        this.run = run;
    }

    async runs(repo: string, workflow: string): Promise<DeployRun[]> {
        const out = await this.run([
            'run',
            'list',
            '--repo',
            repo,
            '--workflow',
            workflow,
            '--limit',
            '10',
            '--json',
            'status,conclusion,headSha,headBranch,createdAt,url',
        ]);
        return (JSON.parse(out || '[]') as GhRun[]).flatMap(toDeployRun);
    }

    async behind(repo: string, sha: string, branch: string): Promise<number | null> {
        const out = await this.run(['api', `repos/${repo}/compare/${sha}...${encodeURIComponent(branch)}`, '--jq', '.ahead_by']);
        const n = Number(out.trim());
        return Number.isInteger(n) && n >= 0 ? n : null;
    }
}

export function toDeployRun(run: GhRun): DeployRun[] {
    if (!run.headSha || !run.createdAt) return [];
    const state: DeployRun['state'] =
        run.status !== 'completed'
            ? 'running'
            : run.conclusion === 'success'
              ? 'success'
              : run.conclusion === 'cancelled' || run.conclusion === 'skipped'
                ? 'cancelled'
                : 'failure';
    return [{ state, sha: run.headSha, branch: run.headBranch ?? 'main', at: run.createdAt, url: run.url ?? '' }];
}
