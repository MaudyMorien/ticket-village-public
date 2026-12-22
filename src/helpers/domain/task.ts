// What a helper can be sent to do. The catalog is yours to edit (tasks.json, tasks.local.json); the village only shows it.

export interface WorkItemTask {
    id: string;
    label: string;
    /** May hold {key} and {title}. */
    prompt: string;
    /** Only offered for these work item types; for all when missing. */
    types?: ('story' | 'bug' | 'spike')[];
}

export interface PullRequestTask {
    label: string;
    /** May hold {key}, {title}, {url}, {num} and {repo}. */
    prompt: string;
}

export interface TaskCatalog {
    issue: WorkItemTask[];
    /** Per pull request health as the page names it (sick, restless, chatty) and `review`. */
    pr: Partial<Record<string, PullRequestTask>>;
    /** Handing a book from the library to a helper; may hold {path}. */
    book?: PullRequestTask;
    /** Grabbing a work item nobody has: put it on your name, in progress, and pick it up (ADR 0045). */
    grab?: PullRequestTask;
    /** Testing a work item from the laboratory (ADR 0047). */
    lab?: PullRequestTask;
    /** A question looked into from the laboratory, without an issue (ADR 0077); {question}. */
    question?: PullRequestTask;
    /** Writing out a new work item from the mayor's form, and making it once you agree (ADR 0048). */
    draft?: PullRequestTask;
    /** Asking the foreman of an epic for the order of its stories (ADR 0050). */
    epic?: PullRequestTask;
    /** A session with the foreman about where an epic's stories stand (ADR 0065); may hold {key}, {title} and {keys}. */
    overview?: PullRequestTask;
    /** A session with the foreman of a bundle (ADR 0066); may hold {title} and {keys}. */
    bundle?: PullRequestTask;
    /** The foreman of a label group: groups per repository, an order and links (ADR 0073); {label}, {keys}. */
    label?: PullRequestTask;
    /** A session about a topic, started from the library (ADR 0071); may hold {question}. */
    topic?: PullRequestTask;
}
