import { findIssueKeys } from '../../shared-kernel/issue-key.js';
import type { GhRunner } from '../../review/infrastructure/gh-cli-pull-request-source.js';
import type { ReviewSource } from '../application/timesheet.js';

/** The issue keys of pull requests you reviewed for others and of your own, from their titles (ADR 0076). */
export class GhReviewSource implements ReviewSource {
    private readonly run: GhRunner;

    constructor(run: GhRunner) {
        this.run = run;
    }

    async keys(from: string, to: string): Promise<{ reviewed: Set<string>; mine: Set<string> }> {
        const search = async (who: string): Promise<{ title: string; author: { login: string } }[]> =>
            JSON.parse(await this.run(['search', 'prs', who, `--updated=${from}..${to}`, '--json', 'title,author', '--limit', '200'])) as {
                title: string;
                author: { login: string };
            }[];
        const [reviewed, mine] = await Promise.all([search('--reviewed-by=@me'), search('--author=@me')]);
        const keys = (prs: { title: string }[]) => new Set(prs.flatMap(pr => findIssueKeys(pr.title.toUpperCase())));
        return { reviewed: keys(reviewed), mine: keys(mine) };
    }
}
