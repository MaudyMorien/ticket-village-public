// The API contract between the server and the village page. Both sides import these types,
// so a change in a shape breaks the build on both ends instead of at runtime.

/** A lane on the sprint board. `acc` is the Testing lane. */
export type Stage = 'todo' | 'progress' | 'review' | 'acc' | 'staging' | 'done';
export type IssueType = 'story' | 'bug' | 'spike';
/** The health of a pull request, drawn as the animal's mood. */
export type Mood = 'hungry' | 'sick' | 'restless' | 'chatty' | 'asleep' | 'merged';
/** Where a pull request lives in the village. */
export type PrPlace = 'house' | 'shelter' | 'leaving';
export type Pet = 'dog' | 'cat' | 'rabbit' | 'chicken' | 'parrot' | 'turtle' | 'guineaPig';
export type FarmAnimal = 'sheep' | 'cow' | 'pig' | 'goat' | 'alpaca' | 'horse';
/** How a private project is drawn. */
export type Building = 'windmill' | 'workshop' | 'treehouse' | 'victorian' | 'chapel';

export interface Epic {
    key: string;
    name: string;
}

/** A Jira comment that waits for you: someone else's, after your own last comment on the issue. */
export interface Letter {
    id: string;
    author: string;
    /** ISO date. */
    at: string;
    text: string;
    mentionsYou: boolean;
}

export interface Issue {
    key: string;
    title: string;
    type: IssueType;
    status: Stage;
    statusName: string;
    /** `'me'`, another person's Jira account id, or null when unassigned. */
    owner: string | null;
    ownerName: string | null;
    epic: Epic | null;
    updated: string;
    /** Letters in the mailbox, oldest first. On someone else's house only the ones that mention you. */
    mail: Letter[];
    /** It has the deploy label: its pull request may be merged (ADR 0033). */
    deploy?: boolean;
    /** Who tests it, from the stakeholder field (JIRA_STAKEHOLDER_FIELD); null when there is none. */
    stakeholder?: string | null;
    /** Your issue in Testing: when you said the tester was asked (ISO date), null while that still has to happen (ADR 0036). */
    testerAskedAt?: string | null;
    /** The tester was asked three workdays ago or more and it is still in Testing: time for a poke (ADR 0036). */
    pokeTester?: boolean;
    /** Weeds after workdays without a change in Jira: 1 grass, 2 nettles, 3 ivy; never in Staging or Done (ADR 0036). */
    overgrown?: 1 | 2 | 3;
    /** Open issues that block it, from Jira's "blocks" links (ADR 0051). */
    blockedBy?: string[];
    /** Issues it blocks. */
    blocks?: string[];
    /** Issues it relates to. */
    relates?: string[];
}

export interface PullRequest {
    repo: string;
    short: string;
    pet: Pet;
    farm: FarmAnimal;
    num: number;
    title: string;
    url: string;
    key: string | null;
    draft: boolean;
    idleDays: number;
    /** `'me'` or `gh:<login>`. */
    author: string;
    authorName?: string;
    /** When it was merged, for one of yours merged this sprint. */
    mergedAt: string | null;
    /** When it was opened. */
    openedAt?: string | null;
    /** When your review was last asked: the shelter gives the one waiting longest the first kennel (ADR 0055). */
    askedAt?: string | null;
    /** Your own last review of someone else's pull request, when you gave one. */
    myReview: { state: 'approved' | 'changesRequested' | 'commented' | 'requested'; at: string | null } | null;
    place: PrPlace;
    mood: Mood;
    /** Hungry for a review: how empty its bowl is by the workdays without a change, 0 full to 3 with flies (ADR 0039). */
    hunger?: 0 | 1 | 2 | 3;
    /** The private project whose repository it is in; it then lives at that project instead of at an issue. */
    project: string | null;
    /** Who reviews it: for your own pull requests. */
    reviewers: Reviewer[];
}

/** Someone asked to review a pull request of yours, or who did. `login` is the GitHub login. */
export interface Reviewer {
    login: string;
    name: string;
    state: 'requested' | 'approved' | 'changesRequested' | 'commented';
    /** When the review was given, as an ISO date; null for a request that waits. */
    at: string | null;
}

/** Something you work on outside the sprint, without issues. Drawn in your private village. */
export interface Project {
    id: string;
    name: string;
    building: Building;
    /** `owner/repo` on GitHub, or null. */
    repo: string | null;
    /** The people you share it with, by name. */
    with: string[];
    /** How its live site is doing, when it has one (ADR 0025). */
    live: ProjectLive | null;
}

/** A private project's live site: does it answer, are its certificate and name in order, and how its deploys stand. */
export interface ProjectLive {
    url: string;
    /** `unknown` until the first check is done (it runs in the background). */
    health: 'up' | 'slow' | 'broken' | 'down' | 'unknown';
    status: number | null;
    /** How long the front page took, in ms. */
    ms: number | null;
    /** Whole days left on the certificate, negative when it ran out; null for plain HTTP or no answer. */
    certDays: number | null;
    /** Why a browser would not trust the certificate. */
    certError: string | null;
    /** The village warns with fewer days left than this. */
    certWarnDays: number;
    /** Whether the name points at the server: elsewhere means another address than the one in projects.json. */
    dns: 'ok' | 'elsewhere' | 'missing' | 'unknown';
    addresses: string[];
    /** The address in projects.json, if any. */
    ip: string | null;
    /** Null when no deploy workflow is set, or it could not be read. */
    deploy: ProjectDeploy | null;
    /** Why the deploy workflow could not be read. */
    deployError: string | null;
    /** When it was last checked, in ms; 0 when not yet. */
    checkedAt: number;
    /** The server it runs on in Oracle Cloud, when one is set (ADR 0026). */
    server: ProjectServer | null;
}

/** A project's server in the cloud, and whether the cloud may reclaim it for being idle. */
export interface ProjectServer {
    name: string | null;
    /** As the cloud says it: RUNNING, STOPPED, ...; null when it could not be read. */
    state: string | null;
    shape: string | null;
    /** The 95th percentile of CPU and memory use over the last week, in percent. */
    cpuP95: number | null;
    memoryP95: number | null;
    /** Whether memory counts for reclaiming (Ampere A1 shapes). */
    memoryCounts: boolean;
    /** `idle`: it may be reclaimed; below `limit` percent for `days` days. */
    idle: 'idle' | 'busy' | 'unknown';
    limit: number;
    days: number;
    /** Why it could not be read, such as OCI_* missing in .env. */
    error: string | null;
    checkedAt: number;
}

export interface ProjectDeploy {
    /** The latest run of the deploy workflow. */
    latest: DeployRunInfo | null;
    /** The run that put the live version there. */
    live: DeployRunInfo | null;
    /** Commits on its branch that are not live yet; null when unknown. */
    behind: number | null;
}

export interface DeployRunInfo {
    state: 'success' | 'failure' | 'running' | 'cancelled';
    sha: string;
    branch: string;
    at: string;
    url: string;
}

/** The active sprint. */
export interface SprintInfo {
    name: string;
    start: string;
    end: string | null;
}

export interface SourceStatus {
    ok: boolean;
    error: string | null;
    /** False when its settings are not filled in at all: not a problem, just not in use (yet). */
    configured: boolean;
}

/** An app of an issue on acceptance, and how its front page answered. */
export interface AccApp {
    app: string;
    url: string | null;
    deployedAt: number;
    /** `broken`: a server error; `slow`: no answer in time, often a cold start; `unknown`: not checked yet. */
    health: 'up' | 'broken' | 'slow' | 'unknown';
    /** The HTTP status of the last check. */
    status: number | null;
}

/** One of your issues with environments on acceptance: a booth on the acc island. */
export interface AccBooth {
    key: string;
    title: string;
    stage: Stage;
    apps: AccApp[];
}

/** The acc island: your environments on acceptance, and the weather there. */
export interface AccIsland {
    ok: boolean;
    error: string | null;
    booths: AccBooth[];
    /** Redis is (nearly) full. */
    storm: boolean;
    consumers: number | null;
    redis: { used: number; max: number } | null;
    /** Your latest deploy, in ms: the boat and the rainbow. */
    lastDeployAt: number | null;
    /** Whether the VPN to acceptance is on, and through which tunnel: the lighthouse. Null when it cannot be told. */
    vpn: { up: boolean; via: string | null } | null;
}

/** An issue of yours that went to done: remembered for good, a decoration around the village square in its season. */
export interface Decoration {
    key: string;
    title: string;
    /** The issue in Jira. */
    url: string;
    /** ISO date. */
    doneAt: string;
}

export interface World {
    generatedAt: number;
    /** When the stand-up is, as HH:MM, or null when no time is set: the clock tower rings before it. */
    standupTime: string | null;
    jira: SourceStatus & {
        site: string | null;
        me: { accountId: string; name: string } | null;
        /** Jira does not answer, and the houses are the ones it last gave (ADR 0054). */
        stale?: boolean;
    };
    github: SourceStatus;
    issues: Issue[];
    prs: PullRequest[];
    projects: Project[];
    /** The active sprint, when the tracker says when it started: your houses keep what was merged in it. */
    sprint: SprintInfo | null;
    /** Null when acceptance is not set up (ACC_SSH). */
    acc: AccIsland | null;
    /** Every merged pull request of yours since the village first saw one, oldest first. */
    decorations: Decoration[];
    /** The issues with each label in JIRA_LABEL_GROUPS, in or out of the sprint, as flats (ADR 0073). */
    labelGroups?: LabelGroupView[];
}

/** The issues with one label, and the order to take them in once a helper set it (ADR 0073). */
export interface LabelGroupView {
    label: string;
    issues: Issue[];
    /** Issue keys first to last; empty before an order is set. */
    order: string[];
}

/** POST /api/labels/:label/order: a helper sets the order of a label group you agreed with (ADR 0073). */
export interface LabelOrderRequest {
    keys: string[];
}

export type SessionState = 'idle' | 'working' | 'waiting' | 'ended';

/** A Claude Code session as recorded by the hook. */
/** A pull request by repository (`owner/name`) and number. */
export interface PullRequestRef {
    repo: string;
    num: number;
}

export interface Session {
    id: string;
    state: SessionState;
    key: string | null;
    /** Where the key came from. `manual`: you chose the key or project in the village; it wins over everything else. */
    keySource: 'prompt' | 'branch' | 'manual' | null;
    /** The private project the session works on: from its folder, or chosen by you. Wins over the key. */
    project: string | null;
    /** The pull request it works on, from a link in its first message; the helper stands by that animal. */
    pr?: PullRequestRef | null;
    /** The bundle it is the foreman of, from `[bundle: name]` in its first message (ADR 0066). */
    bundle?: string | null;
    /** A session about a topic, started from the library (ADR 0071): it stands there. */
    library?: boolean;
    /** A question looked into from the laboratory, `[lab]` in its first message (ADR 0077): it stands there. */
    lab?: boolean;
    /** The label group it is the foreman of, from `[label: name]` in its first message (ADR 0073). */
    labelGroup?: string | null;
    /** The issues a library session's first message names (ADR 0072). */
    mentions?: string[];
    /** Set when the village started this session in one of its terminals. */
    terminalId: string | null;
    cwd: string;
    branch: string;
    firstPrompt: string;
    lastPrompt: string;
    lastMessage: string;
    waitingReason: string;
    /** How full its memory is, drawn as a backpack (ADR 0030); null before its first answer. */
    memory?: HelperMemory | null;
    /** It writes a handover; a fresh helper takes over when it is done. */
    handingOver?: boolean;
    /** With a full backpack it hands over by itself at the end of a turn (AUTO_HANDOVER). */
    handsOverByItself?: boolean;
    updatedAt: number;
    endedAt?: number;
}

/** A helper's memory: the tokens in its context at its last answer, against what its model can hold. */
export interface HelperMemory {
    used: number;
    window: number;
    backpack: 'none' | 'light' | 'heavy' | 'full';
}

export interface SessionsResponse {
    sessions: Session[];
    history: Session[];
    /** Helpers waiting for room to start, first in line first. */
    queued?: QueuedHelperInfo[];
    /** How busy the computer is. */
    room?: HelperRoom;
    /** Helpers with a full backpack hand over by themselves (AUTO_HANDOVER). */
    autoHandover?: boolean;
}

/** A helper that waits in line to start: too many helpers are at work, or too little memory is free. */
export interface QueuedHelperInfo {
    id: string;
    key: string | null;
    project: string | null;
    title: string;
    queuedAt: number;
    reason: 'busy' | 'memory';
}

/** Room for helpers: how many are at work and how much memory is free, with the limits from .env. */
export interface HelperRoom {
    working: number;
    /** 0 for no limit. */
    maxWorking: number;
    /** Percent, or null when the computer does not say. */
    memoryFree: number | null;
    /** 0 when memory is not watched. */
    minMemoryFree: number;
}

export interface TerminalInfo {
    id: string;
    key: string | null;
    project: string | null;
    title: string;
    /** What the helper was started for, when it is special: `test` for one from the laboratory (ADR 0047). */
    purpose?: HelperPurpose | null;
    alive: boolean;
    createdAt: number;
}

/** POST /api/terminals: the helper started, or it waits in line. */
export type StartTerminalResponse = { terminal: TerminalInfo } | { queued: QueuedHelperInfo };

export interface TerminalsResponse {
    terminals: TerminalInfo[];
}

export interface StartTerminalRequest {
    key?: string | null;
    /** A private project: the helper starts in its folder. */
    project?: string | null;
    title?: string;
    prompt?: string;
    /** Id of an ended session to continue. */
    resume?: string;
    worktree?: boolean;
    cols?: number;
    rows?: number;
}

export interface IssueTask {
    id: string;
    label: string;
    prompt: string;
    /** Only offered for these issue types; all types when missing. */
    types?: IssueType[];
}

export interface PrTask {
    label: string;
    prompt: string;
}

export interface Tasks {
    issue: IssueTask[];
    pr: Partial<Record<Mood | 'review', PrTask>>;
    /** Handing a book from the library to a helper; {path} is the note's file. */
    book?: PrTask;
    /** Sending a helper to the library to look up the notes that matter for its work (ADR 0052); no placeholders. */
    library?: PrTask;
    /** Grabbing an issue nobody has: the helper puts it on your name and in progress (ADR 0045); {key}, {title}. */
    grab?: PrTask;
    /** Testing an issue from the laboratory (ADR 0047); {key}, {title}. */
    lab?: PrTask;
    /** A question looked into from the laboratory, without an issue (ADR 0077); {question}. */
    question?: PrTask;
    /** Writing out a new issue from the mayor's form (ADR 0048); {type}, {title}, {description}. */
    draft?: PrTask;
    /** Sending a helper to find out why Jira or GitHub cannot be read (ADR 0059); {source}, {error}. */
    trouble?: PrTask;
    /** Asking the foreman of an epic's flat for the order of its stories (ADR 0050); {key}, {title}. */
    epic?: PrTask;
    /** A session with the foreman about where an epic's stories stand, to ask about (ADR 0065); {key}, {title}, {keys}. */
    overview?: PrTask;
    /** A session with the foreman of one of your bundles (ADR 0066); {title} is its name, {keys} its issues. */
    bundle?: PrTask;
    /** The foreman of a label group (ADR 0073); {label} is the label, {keys} its open issues. */
    label?: PrTask;
    /** A session about a topic from the library (ADR 0071); {question} is what you ask. */
    topic?: PrTask;
}

export interface OpenSessionRequest {
    /** A session id the hook recorded. */
    id: string;
}

export interface OpenSessionResponse {
    ok?: boolean;
    focused?: boolean;
    output?: string;
    command?: string;
    error?: string;
}

/** Where a session belongs: an issue, a private project, or neither when both are null. */
export interface LinkSessionRequest {
    key: string | null;
    project?: string | null;
}

export interface TerminalInputRequest {
    /** Keystrokes as the terminal produced them. */
    data: string;
}

export interface TerminalResizeRequest {
    cols: number;
    rows: number;
}

/** POST /api/issues: the mayor puts a new issue up for grabs (ADR 0045). */
export interface NewIssueRequest {
    type: IssueType;
    title: string;
    /** Plain text, blank lines between paragraphs; may be empty. */
    description: string;
}

export interface NewIssueResponse {
    key: string;
}

/** POST /api/issues/:key/stage: move one of your issues to its next stage by hand (ADR 0046). */
/**
 * POST /api/issues/:key/comments, or POST /api/issues/:key/comments/:id for one of your own, from a helper with the
 * village as Origin (ADR 0053, ADR 0057). Markdown-light text.
 */
export interface CommentRequest {
    text: string;
}

/** GET /api/issues/:key/description: what an issue is about, as plain text (ADR 0069). */
export interface IssueDescriptionResponse {
    /** Empty when the issue has no description. */
    text: string;
}

/** The answer to a new comment: its id, to change it later. */
export interface CommentResponse {
    ok: true;
    id: string;
}

export interface MoveIssueRequest {
    to: 'progress' | 'acc' | 'staging';
}

/** The answer to a request that only does something. */
export interface OkResponse {
    ok: true;
}

export interface ErrorResponse {
    error: string;
}

/** A task for a work item or pull request; the server routes it to the helper that already knows the work item. */
/** What a helper was started for, when the village needs to know: `test` or `research`, both from the laboratory. */
export type HelperPurpose = 'test' | 'research';

export interface SendTaskRequest {
    /** The work item, or null for a pull request without one or a private project. */
    key: string | null;
    /** The private project; when set, the task goes to its helpers instead. */
    project?: string | null;
    /** The tab title when there is no key, such as `#2668`. */
    title?: string;
    prompt: string;
    /** "Start a new helper instead". */
    forceNew?: boolean;
    /** The pull request the task is about: a helper already on it gets the task. */
    pr?: PullRequestRef | null;
    /** Let Claude Code make a git worktree for a new helper. */
    worktree?: boolean;
    /** What a new helper is for, such as testing from the laboratory. */
    purpose?: HelperPurpose | null;
    /** The bundle the helper is the foreman of (ADR 0066): a helper already on it gets the task. */
    bundle?: string | null;
    /** A session about a topic at the library (ADR 0071): always a new helper. */
    library?: boolean;
    /** A question looked into from the laboratory (ADR 0077): always a new helper. */
    lab?: boolean;
    /** The label group the helper is the foreman of (ADR 0073): a helper already on it gets the task. */
    labelGroup?: string | null;
    cols?: number;
    rows?: number;
}

export type SendTaskResponse =
    /** Typed into a running village terminal, a resumed helper or a new one: show this terminal. */
    | { outcome: 'typed' | 'resumed' | 'started'; terminal: TerminalInfo }
    /** No room for a new or resumed helper: it waits in line and starts by itself. */
    | { outcome: 'queued'; queued: QueuedHelperInfo }
    /** The helper runs in the Claude desktop app, which was brought to the front: paste the instruction there. */
    | { outcome: 'app'; sessionId: string; focused: boolean; error: string | null };

/** One line of the stand-up, with a link to what it is about. */
export interface StandupItem {
    text: string;
    url: string | null;
}

/** What you did since the previous workday, what is on today and what blocks you. */
export interface Standup {
    /** The start of the previous workday, as an ISO date; on Monday that is Friday. */
    since: string;
    /** In the paper: reviews of your pull requests and Jira comments to you since then; not in `text` (ADR 0037). */
    news: StandupItem[];
    yesterday: StandupItem[];
    today: StandupItem[];
    blockers: StandupItem[];
    /** Sources that could not be read, so the list may miss something. */
    errors: string[];
    /** The whole list as plain text, to paste in the team chat. */
    text: string;
}

/** A memory note of Claude Code, as a book in the library. */
export interface BookInfo {
    id: string;
    shelf: string;
    title: string;
    description: string;
    kind: 'user' | 'feedback' | 'project' | 'reference' | 'other';
    updated: string | null;
}

export interface LibraryResponse {
    shelves: { name: string; books: BookInfo[] }[];
}

/** A book with its text, and the file a helper can read. */
export interface BookResponse extends BookInfo {
    path: string;
    text: string;
}

/** A docker environment of yours, as the generator house shows it. */
export interface DockerEnvironmentStatus {
    name: string;
    running: number;
    total: number;
    /** `waiting` and `restarting` during a wake-up; `failed` when its last restart failed. */
    state: 'up' | 'partly' | 'down' | 'waiting' | 'restarting' | 'failed';
    error: string | null;
}

/** GET /api/generator. No environments: DOCKER_ENVS is not set, and there is no generator house. */
export interface GeneratorStatus {
    engine: 'up' | 'down' | 'starting';
    busy: boolean;
    environments: DockerEnvironmentStatus[];
}

/** POST /api/projects/:id/server/power: what was done to the project's server (ADR 0027). */
export interface PowerServerResponse {
    action: 'restart' | 'start';
    name: string;
}

/** POST /api/generator/wake: all environments, or only the one named. */
export interface WakeRequest {
    name?: string | null;
}

/** A git worktree the sweeper on the square can clear away (ADR 0060). */
export interface LooseWorktreeView {
    path: string;
    /** The repository, by the name of its main checkout's folder. */
    repo: string;
    branch: string | null;
    /** `merged`: its work is in the main branch on origin; `pr-merged`, `pr-closed`: its pull request is done. */
    reason: 'merged' | 'pr-merged' | 'pr-closed';
    pr: number | null;
    /** Null until measured. */
    bytes: number | null;
}

/** GET /api/sweeper. */
export interface SweeperStatus {
    scanning: boolean;
    scannedAt: number | null;
    worktrees: LooseWorktreeView[];
    /** What docker leaves behind (ADR 0061); null when docker does not run. */
    docker: {
        /** Stopped containers outside the generator's environments; `bytes` is their own layer. */
        containers: { id: string; name: string; image: string; status: string; workingDir: string; bytes: number }[];
        /** Images no container uses; `bytes` includes shared layers, so removing frees at most that. */
        images: { id: string; name: string; created: string; bytes: number }[];
        buildCache: number;
    } | null;
    /** Worktrees that stay: work in progress, uncommitted work, a helper in them or a lock. */
    kept: number;
    error: string | null;
    /** Busy removing: how many of how many are done. */
    sweeping: { total: number; done: number } | null;
    /** What the last sweep did, by worktree folder, container or image name, or `build cache`; when it finished (ms since 1970). */
    last: { removed: string[]; failed: { path: string; error: string }[]; at: number } | null;
}

/** POST /api/sweeper/sweep: what you ticked: worktrees by folder, containers and images by id, the build cache. */
export interface SweepRequest {
    paths: string[];
    containers: string[];
    images: string[];
    buildCache: boolean;
}

/** Issues you put together yourself, such as the ones to test at once (ADR 0064). Only in this village, never in Jira. */
export interface Bundle {
    name: string;
    keys: string[];
}

export interface BundlesResponse {
    bundles: Bundle[];
    /** The bundles you finished, the last one first: each a memorial stone in the epic district (ADR 0074). */
    finished: FinishedBundle[];
}

export interface FinishedBundle {
    name: string;
    keys: string[];
    /** ISO date. */
    finishedAt: string;
}

/** POST /api/bundles/finish: takes a bundle away and keeps it as finished (ADR 0074). */
export interface FinishBundleRequest {
    name: string;
}

/** Puts an issue in a bundle, or takes it out; a bundle without issues is gone. */
export interface BundleRequest {
    name: string;
    key: string;
    in: boolean;
}

/** A line of a day on the timesheet (ADR 0076): booked in Tempo, a fixed post, work your helpers did, or time off. */
export interface TimesheetLine {
    key: string;
    minutes: number;
    description: string;
    source: 'booked' | 'post' | 'work' | 'leave';
}

export interface TimesheetDayView {
    date: string;
    workday: boolean;
    sprintDay: boolean;
    booked: TimesheetLine[];
    proposed: TimesheetLine[];
    /** Helper time that belongs to no issue, in minutes. */
    unplaced: number;
}

/** GET /api/timesheet?from=YYYY-MM-DD: a week of your hours (ADR 0076). */
export interface TimesheetResponse {
    from: string;
    hoursPerDay: number;
    /** The issue time off goes on; null when there is none. */
    leaveKey: string | null;
    /** Whether Tempo is set up (TEMPO_TOKEN). */
    configured: boolean;
    days: TimesheetDayView[];
    errors: string[];
}

/** POST /api/timesheet/book: books lines of a day in Tempo, after what is booked already. */
export interface BookDayRequest {
    date: string;
    lines: { key: string; minutes: number; description: string }[];
}
