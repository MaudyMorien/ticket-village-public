// The one place that knows every adapter: it wires them into the use cases of each context and hands
// those to the HTTP interface. Nothing else creates adapters (the hook has its own small wiring in hook.ts).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
    ContinueHelper,
    EndHelper,
    LinkHelper,
    ListHelpers,
    ListTasks,
    OpenInDesktopApp,
    SendTask,
    StartHelper,
} from '../helpers/application/helpers.js';
import { ClaudeDesktopApp } from '../helpers/infrastructure/claude-desktop-app.js';
import { FileSessionStore } from '../helpers/infrastructure/file-session-store.js';
import { StartQueue } from '../helpers/application/start-queue.js';
import { SystemMemoryGauge } from '../helpers/infrastructure/system-memory-gauge.js';
import { JsonTaskCatalog } from '../helpers/infrastructure/json-task-catalog.js';
import { TmuxHelperRuntime } from '../helpers/infrastructure/tmux-helper-runtime.js';
import { Generator } from '../generator/application/generator.js';
import { DockerCliEngine } from '../generator/infrastructure/docker-cli-engine.js';
import { generatorRoutes } from '../interfaces/http/generator-routes.js';
import { sweeperRoutes } from '../interfaces/http/sweeper-routes.js';
import { Sweeper } from '../sweeper/application/sweeper.js';
import { GitCliWorktrees } from '../sweeper/infrastructure/git-cli-worktrees.js';
import { DockerCliJunk } from '../sweeper/infrastructure/docker-cli-junk.js';
import { helperRoutes } from '../interfaces/http/helper-routes.js';
import { libraryRoutes } from '../interfaces/http/library-routes.js';
import { ListShelves, ReadBook } from '../library/application/library.js';
import { ClaudeMemoryShelves } from '../library/infrastructure/claude-memory-shelves.js';
import { originGuard } from '../interfaces/http/http.js';
import { router } from '../interfaces/http/router.js';
import { staticFiles } from '../interfaces/http/static-files.js';
import { terminalRoutes } from '../interfaces/http/terminal-routes.js';
import { villageRoutes } from '../interfaces/http/village-routes.js';
import { bundleRoutes } from '../interfaces/http/bundle-routes.js';
import { BundleIssues } from '../work/application/bundle-issues.js';
import { FileBundleStore } from '../work/infrastructure/file-bundle-store.js';
import { CheckEnvironments } from '../acceptance/application/check-environments.js';
import { CheckVpn } from '../acceptance/application/check-vpn.js';
import { ReadAcceptance } from '../acceptance/application/read-acceptance.js';
import { HttpEnvironmentProbe } from '../acceptance/infrastructure/http-environment-probe.js';
import { RouteVpnProbe } from '../acceptance/infrastructure/route-vpn-probe.js';
import { SshAcceptanceHost } from '../acceptance/infrastructure/ssh-acceptance-host.js';
import { ListProjects } from '../projects/application/list-projects.js';
import { JsonProjectSource } from '../projects/infrastructure/json-project-source.js';
import { ListPullRequests } from '../review/application/list-pull-requests.js';
import { GhCliPullRequestSource, runGh } from '../review/infrastructure/gh-cli-pull-request-source.js';
import { CheckSites } from '../hosting/application/check-sites.js';
import { DnsNameResolver } from '../hosting/infrastructure/dns-name-resolver.js';
import { GhDeployRuns } from '../hosting/infrastructure/gh-deploy-runs.js';
import { HttpsSiteProbe } from '../hosting/infrastructure/https-site-probe.js';
import { CheckServers } from '../hosting/application/check-servers.js';
import { OciCloudServers } from '../hosting/infrastructure/oci-cloud-servers.js';
import { PowerServer } from '../hosting/application/power-server.js';
import { HandOver } from '../helpers/application/hand-over.js';
import { hostingRoutes } from '../interfaces/http/hosting-routes.js';
import { timesheetRoutes } from '../interfaces/http/timesheet-routes.js';
import { BookDay, GetTimesheet } from '../time/application/timesheet.js';
import { ClaudeTranscriptActivity } from '../time/infrastructure/claude-transcript-activity.js';
import { GhReviewSource } from '../time/infrastructure/gh-review-source.js';
import { JsonTimesheetRules } from '../time/infrastructure/json-timesheet-rules.js';
import { TempoTracker } from '../time/infrastructure/tempo-tracker.js';
import { contains } from '../projects/domain/project.js';
import { systemClock } from '../shared-kernel/clock.js';
import { GetStandup } from '../village/application/get-standup.js';
import { GetVillage } from '../village/application/get-village.js';
import { FileDecorationStore } from '../village/infrastructure/file-decoration-store.js';
import { CommentOnWorkItem } from '../work/application/comment-on-work-item.js';
import { DescribeWorkItem } from '../work/application/describe-work-item.js';
import { OrderLabelGroup } from '../work/application/order-label-group.js';
import { FileLabelOrderStore } from '../work/infrastructure/file-label-order-store.js';
import { CreateWorkItem } from '../work/application/create-work-item.js';
import { MoveWorkItem } from '../work/application/move-work-item.js';
import { AskTester } from '../work/application/tester-asks.js';
import { FileTesterAskStore } from '../work/infrastructure/file-tester-ask-store.js';
import { ListMyStatusMoves } from '../work/application/list-my-status-moves.js';
import { ListSprintWorkItems } from '../work/application/list-sprint-work-items.js';
import { StagePolicy } from '../work/domain/stage-policy.js';
import { JiraWorkItemSource } from '../work/infrastructure/jira-work-item-source.js';
import { NotConnectedWorkItemSource } from '../work/infrastructure/not-connected-work-item-source.js';
import type { Config } from './config.js';
import { PROJECTS_FILE, ROOT, STATE_DIR } from './paths.js';
import { projectDirectory } from './project-directory.js';

export function compose(cfg: Config) {
    const clock = systemClock;

    // Work
    const { site, email, token, jql, projects: jiraProjects, sprintField, stakeholderField, labelGroups } = cfg.jira;
    const stages = new StagePolicy({
        review: cfg.jira.reviewWords,
        acc: cfg.jira.accWords,
        staging: cfg.jira.stagingWords,
        done: cfg.jira.doneWords,
    });
    const workItems =
        site && email && token
            ? new JiraWorkItemSource(
                  { site, email, token, jql, projects: jiraProjects, sprintField, stakeholderField, labelGroups },
                  stages,
              )
            : new NotConnectedWorkItemSource();

    // Projects: read again on every use, so a change in projects.json shows without a restart.
    const projects = new ListProjects(new JsonProjectSource(PROJECTS_FILE, cfg.home));

    // Review: the repositories in .env, and those of your private projects.
    const pullRequests = new ListPullRequests(
        new GhCliPullRequestSource(),
        {
            get repos() {
                const repos = cfg.github.repos.map(repo => repo.repo);
                const known = new Set(repos.map(repo => repo.toLowerCase()));
                const extra = projects.execute().flatMap(p => (p.repo && !known.has(p.repo.toLowerCase()) ? [p.repo] : []));
                return [...repos, ...extra];
            },
            mergedDays: cfg.github.mergedDays,
            ignoreAuthors: cfg.github.ignoreAuthors,
        },
        clock,
    );

    // Village
    const sprint = new ListSprintWorkItems(workItems);
    // Acceptance, when it is set up
    const acceptance = cfg.acc ? new ReadAcceptance(new SshAcceptanceHost(cfg.acc), clock) : null;
    const environments = cfg.acc ? new CheckEnvironments(new HttpEnvironmentProbe(), clock) : null;
    const vpn = cfg.acc ? new CheckVpn(new RouteVpnProbe(cfg.acc.target.split('@').pop() ?? '')) : null;
    // Hosting: the live sites of your private projects, for the ones with a `site` in projects.json.
    const sites = new CheckSites(new HttpsSiteProbe(), new DnsNameResolver(), new GhDeployRuns(runGh), clock);
    // Their servers in Oracle Cloud, with OCI_* in .env; a key that cannot be read leaves them out.
    const cloud = cfg.oci ? ociCloud(cfg.oci) : null;
    const servers = cloud ? new CheckServers(cloud, clock) : null;
    const powerServer =
        cloud && servers ? new PowerServer(cloud, servers, id => projects.execute().find(p => p.id === id)?.site?.server ?? null) : null;

    const testerAsks = new FileTesterAskStore(STATE_DIR);
    const labelOrders = new FileLabelOrderStore(STATE_DIR);
    const askTester = new AskTester(testerAsks, clock);
    const village = new GetVillage(
        {
            sprint,
            pullRequests,
            projects,
            decorations: new FileDecorationStore(STATE_DIR),
            testerAsks,
            labelOrders,
            sites,
            ...(servers ? { servers } : {}),
            ...(acceptance && environments && vpn ? { acceptance, environments, vpn } : {}),
        },
        {
            repos: cfg.github.repos,
            standupTime: cfg.standupTime,
        },
        clock,
    );

    // Helpers. The runtime reports a terminal that stopped; ending its session is a use case, wired right after.
    const store = new FileSessionStore(STATE_DIR, clock);
    let endHelper: EndHelper | null = null;
    const runtime = new TmuxHelperRuntime({
        tmuxBin: cfg.helpers.tmuxBin,
        claudeBin: cfg.helpers.claudeBin,
        onExit: id => endHelper?.terminalStopped(id),
    });
    endHelper = new EndHelper(store, runtime, clock);
    const desktop = new ClaudeDesktopApp(cfg.helpers.claudeBin);
    const settings = { cwd: cfg.helpers.cwd };
    const directory = projectDirectory(projects);
    // New helpers wait in line when too many are at work or memory runs low (ADR 0023).
    const queue = new StartQueue(
        runtime,
        store,
        new SystemMemoryGauge(),
        { maxWorking: cfg.helpers.maxWorking, minMemoryFree: cfg.helpers.minMemoryFree },
        clock,
    );
    setInterval(() => queue.drain(), 5000).unref();
    // A helper with a full backpack hands its work to a fresh one (ADR 0030).
    const handOver = new HandOver(
        store,
        runtime,
        queue,
        id => endHelper?.close(id),
        { cwd: cfg.helpers.cwd, contextWindow: cfg.helpers.contextWindow, auto: cfg.helpers.autoHandover },
        clock,
    );
    setInterval(() => handOver.tick(), 5000).unref();
    const startHelper = new StartHelper(queue, settings, directory, clock);
    const continueHelper = new ContinueHelper(store, queue, settings, directory);
    const helpers = {
        listHelpers: new ListHelpers(store, cfg.helpers.contextWindow),
        handOver,
        linkHelper: new LinkHelper(store, directory),
        sendTask: new SendTask(store, runtime, desktop, startHelper, continueHelper),
        openInDesktopApp: new OpenInDesktopApp(store, desktop),
        listTasks: new ListTasks(new JsonTaskCatalog(ROOT)),
        startHelper,
        continueHelper,
        endHelper,
        queue,
    };

    // The clock tower's stand-up
    const standup = new GetStandup(
        { sprint, moves: new ListMyStatusMoves(workItems), pullRequests, helpers: helpers.listHelpers, projects, testerAsks },
        clock,
    );

    // The clock tower's timesheet: your hours in Tempo, and a proposal from your helpers' work (ADR 0076)
    const tempo = new TempoTracker({ token: cfg.tempoToken, jira: { site, email, token } });
    const bundleStore = new FileBundleStore(STATE_DIR);
    const timesheetRules = new JsonTimesheetRules(ROOT);
    const timesheet = new GetTimesheet(
        {
            tracker: tempo,
            activity: new ClaudeTranscriptActivity(join(cfg.home, '.claude', 'projects')),
            reviews: new GhReviewSource(runGh),
            session: id => store.find(id),
            bundle: name => Object.entries(bundleStore.all()).find(([n]) => n.toLowerCase() === name.toLowerCase())?.[1] ?? [],
            isPrivate: folder => Boolean(folder) && projects.execute().some(project => contains(project, folder)),
            workOwners: [...new Set(cfg.github.repos.map(r => r.repo.split('/')[0] ?? '').filter(Boolean))],
            sprint: async () => {
                const read = await sprint.execute();
                const period = read.ok ? read.sprint.period : null;
                if (!period) return null;
                const start = new Date(period.start);
                const local = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
                const span = period.end ? (Date.parse(period.end) - Date.parse(period.start)) / 86_400_000 : 14;
                return { start: local, days: Math.max(7, Math.round(span / 7) * 7) };
            },
            rules: () => timesheetRules.read(),
        },
        clock,
    );

    // The library: the memory notes of Claude Code
    const books = new ClaudeMemoryShelves(join(cfg.home, '.claude', 'projects'), cfg.home);

    // The generator house: the docker environments of your projects
    const generator = new Generator(new DockerCliEngine(), {
        environments: cfg.docker,
        engineTimeout: 2 * 60_000,
        engineInterval: 2000,
    });

    // The sweeper on the square: worktrees whose work is done, in the folders helpers work in (ADR 0060), and
    // what docker leaves behind (ADR 0061)
    const sweeper = new Sweeper(
        new GitCliWorktrees(),
        new DockerCliJunk(),
        {
            folders: () => [cfg.helpers.cwd, ...cfg.docker.map(env => env.path), ...projects.execute().map(project => project.path)],
            busy: () => helpers.listHelpers.execute().running.map(session => session.cwd),
            environments: () => cfg.docker.map(env => env.path),
            staleAfter: 15 * 60_000,
        },
        clock,
    );

    // HTTP
    const guard = originGuard([`http://localhost:${cfg.port}`, `http://127.0.0.1:${cfg.port}`]);
    const handle = router([
        villageRoutes(
            village,
            standup,
            askTester,
            guard,
            new CreateWorkItem(workItems),
            new MoveWorkItem(workItems),
            new CommentOnWorkItem(workItems),
            new DescribeWorkItem(workItems),
            new OrderLabelGroup(labelOrders, labelGroups),
        ),
        libraryRoutes({ listShelves: new ListShelves(books), readBook: new ReadBook(books) }),
        helperRoutes(helpers, guard),
        generatorRoutes(generator, guard),
        sweeperRoutes(sweeper, guard),
        bundleRoutes(new BundleIssues(bundleStore, clock), guard),
        timesheetRoutes(timesheet, new BookDay(tempo), guard),
        hostingRoutes(powerServer, guard, line => console.log(`${new Date().toISOString()} ${line}`)),
        terminalRoutes(helpers, runtime, guard),
        staticFiles({ publicDir: join(ROOT, 'public'), clientDir: join(ROOT, 'dist', 'client') }),
    ]);

    return {
        handle,
        /** After a restart: pick up the helpers that kept running in tmux. */
        restoreHelpers: () => runtime.restore(),
        /** On a stop: let go of the helpers, but leave them running in tmux. */
        detachHelpers: () => runtime.detachAll(),
    };
}

/** Oracle Cloud with the API key from .env; null (and a warning) when the key file cannot be read. */
function ociCloud(oci: NonNullable<Config['oci']>): OciCloudServers | null {
    let key: string;
    try {
        key = readFileSync(oci.keyFile, 'utf8');
    } catch {
        console.warn(`Oracle Cloud: cannot read the key in OCI_KEY_FILE (${oci.keyFile}); servers are not checked.`);
        return null;
    }
    return new OciCloudServers({ ...oci, key });
}
