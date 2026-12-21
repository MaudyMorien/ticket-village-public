# Architecture

Ticket Village shows a sprint as a pixel village: issues are houses, pull requests are animals and Claude Code sessions are helpers that walk to the house they work on. This document describes how it is built. The decisions behind it are recorded in [`docs/adr/`](adr/), and [How we got here](#how-we-got-here) tells how the prototype became this.

## Ubiquitous language

The words below mean the same thing in conversations, in code and in the UI.

| Term                | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Work item**       | A Jira issue in the sprint. Drawn as a **house**.                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Stage**           | Where a work item is on the sprint board: To do, In progress, Review, Testing, Staging, Done. Drawn as the **build stage** of the house.                                                                                                                                                                                                                                                                                                                                                                  |
| **Resident**        | The person a work item is assigned to. Every resident has a **village**.                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Pull request**    | A GitHub PR. Your own are **pets** next to their house, open or merged this sprint, or **farm animals** on the farm when their house is not on the map, merged ones in the **barn** ([ADR 0034](adr/0034-merged-farm-animals-sleep-in-the-barn.md)); other people's waiting for your review are **pets** in a kennel in the shelter ([ADR 0024](adr/0024-pull-requests-live-one-life.md), [ADR 0028](adr/0028-a-merged-pr-stays-at-its-house.md), [ADR 0029](adr/0029-pets-at-home-farm-for-reviews.md)). |
| **Health**          | The state of a pull request: waiting for review, CI failing, merge conflict, changes requested (until everyone who asked for changes is asked again, [ADR 0068](adr/0068-asking-again-answers-changes-requested.md)), approved, merged. Drawn as the animal's **mood**.                                                                                                                                                                                                                                   |
| **Helper**          | A Claude Code session working on a work item. Shown as a figure walking to the house and as the **lamp post** light. It carries a **backpack** that grows with its memory ([ADR 0030](adr/0030-a-helpers-memory-is-a-backpack.md)). Waiting, it waves now and then; done, it waves goodbye and walks out ([ADR 0058](adr/0058-a-helper-waves.md)).                                                                                                                                                        |
| **Helper state**    | idle, working, waiting (for you), ended.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Task**            | An instruction you can give a helper for a work item or pull request, such as "write test cases" or "fix CI". Defined in `tasks.json`.                                                                                                                                                                                                                                                                                                                                                                    |
| **Runtime**         | Where a helper runs: a village terminal (tmux) or the Claude desktop app.                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Letter**          | A Jira comment that waits for you: someone else's, after your own last comment, of the last two weeks. Drawn in the **mailbox** in front of the house; the flag is up until you open the house.                                                                                                                                                                                                                                                                                                           |
| **Stand-up**        | What you did since the previous workday, what is on today and what blocks you. Drawn as the **clock tower** on the village square.                                                                                                                                                                                                                                                                                                                                                                        |
| **Mayor**           | Everything that is up to you and what you wait for, gathered from the signs in the village, each with a button that sends the right helper. Drawn as the **mayor's house** beside the clock tower ([ADR 0044](adr/0044-the-mayor-gathers-what-waits.md)). The mayor also puts up new issues for grabs ([ADR 0045](adr/0045-the-mayor-puts-up-issues-and-a-helper-grabs-them.md)), as typed or written out by a helper ([ADR 0048](adr/0048-a-helper-writes-out-a-new-issue.md)).                          |
| **Laboratory**      | Where a new helper is sent to test an issue you give by link or key ([ADR 0047](adr/0047-a-laboratory-tests-issues.md)); it lists the tests that run ([ADR 0049](adr/0049-the-laboratory-shows-its-tests.md)).                                                                                                                                                                                                                                                                                            |
| **Foreman**         | Beside an epic's flat with work left; a helper proposes the order of its open stories ([ADR 0050](adr/0050-a-foreman-orders-an-epic.md)); floors blocked by an open story get a barrier ([ADR 0051](adr/0051-floors-show-what-blocks-them.md)); he keeps a session about the epic to ask about, and its helpers stand beside the flat ([ADR 0065](adr/0065-the-foreman-keeps-a-session-about-the-epic.md)).                                                                                               |
| **Book**            | A memory note of Claude Code, on the **shelf** of its project in the **library** on the square. You can give one to a helper.                                                                                                                                                                                                                                                                                                                                                                             |
| **Visitor**         | A reviewer of one of your pull requests at your door: asked and not answered yet, or who reviewed it in the last two days.                                                                                                                                                                                                                                                                                                                                                                                |
| **Decoration**      | An issue of yours that went to done, kept for good. Drawn around the **village square** in its season.                                                                                                                                                                                                                                                                                                                                                                                                    |
| **Booth**           | One of your issues with a feature environment on acceptance. Drawn on the **acc island**, where a **storm** shows that Redis on acceptance is nearly full.                                                                                                                                                                                                                                                                                                                                                |
| **Private project** | Something you work on outside the sprint, without issues: a folder and maybe a repository. Drawn as a **building** (windmill, workshop, treehouse, Victorian house, Gothic chapel) in your **private village**.                                                                                                                                                                                                                                                                                           |
| **Epic**            | A Jira epic with a story in the village. Drawn as a **flat** in the **epic district**: a floor per story, built from the bottom up as they get done ([ADR 0032](adr/0032-epics-are-flats-in-a-district.md)). The district lies right below the square, above your colleagues' villages ([ADR 0075](adr/0075-the-epic-district-lies-below-the-square.md)).                                                                                                                                                 |
| **Deploy label**    | The Jira label `deploy`: the pull request may be merged. Drawn as a **moving van** at the house until it is, also on Staging, and then drives off ([ADR 0033](adr/0033-the-deploy-label-parks-a-moving-van.md), [0040](adr/0040-the-moving-van-waits-on-staging-too.md), [0041](adr/0041-the-moving-van-drives-off-when-merged.md)).                                                                                                                                                                      |

## Bounded contexts

```mermaid
flowchart LR
    subgraph work[Work]
        WI[Work item]:::entity
        SP[Stage policy]:::policy
    end
    subgraph review[Review]
        PR[Pull request]:::entity
        HP[Health policy]:::policy
    end
    subgraph helpers[Helpers]
        HS[Helper session]:::entity
        IL[Issue link policy]:::policy
        TR[Task router]:::policy
    end
    subgraph projects[Projects]
        PJ[Project]:::entity
    end
    subgraph hosting[Hosting]
        ST[Site check]:::entity
    end
    subgraph village[Village read model]
        GV[GetVillage]
    end
    hosting -->|live sites| village
    work -->|work items| village
    review -->|pull requests| village
    projects -->|projects| village
    helpers -.->|project folder| projects
    review -.->|issue key| work
    helpers -.->|issue key| work
    classDef entity fill:#f3e2c4,stroke:#8a5a3b
    classDef policy fill:#d9ead3,stroke:#4f8a2a
```

| Context        | Responsibility                                   | Domain logic                                                                                                                                 | Outbound ports                                                                                                                  | Adapters                                                                                                                     |
| -------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Work**       | Sprint issues and where they are                 | Stage policy: Jira status to board lane                                                                                                      | `WorkItemSource`                                                                                                                | Jira REST API                                                                                                                |
| **Review**     | Pull requests and their health                   | Health policy: checks, reviews and mergeability to a health; issue key from branch or title                                                  | `PullRequestSource`                                                                                                             | `gh` CLI                                                                                                                     |
| **Helpers**    | Claude Code sessions and what they do            | Helper state machine; issue link policy (first message wins over the branch); task router; room to start (`mayStart`); backpack (`memoryOf`) | `SessionStore`, `HelperRuntime`, `TerminalConsole`, `DesktopApp`, `Workspace`, `Transcript`, `TaskCatalogSource`, `MemoryGauge` | files in `state/`, tmux + pty bridge, `claude --desktop`, git, session transcripts, `tasks.json`, `sysctl` / `/proc/meminfo` |
| **Projects**   | Your private projects                            | Which folder belongs to which project                                                                                                        | `ProjectSource`                                                                                                                 | `projects.json`                                                                                                              |
| **Acceptance** | Feature environments and the state of acceptance | Storm: when Redis on acceptance is too full                                                                                                  | `AcceptanceHost`                                                                                                                | ssh to the acceptance host                                                                                                   |
| **Hosting**    | Your private projects' live sites                | Site health, certificate days, whether the name points at the server, what is not deployed yet                                               | `SiteProbe`, `NameResolver`, `DeployRuns`, `CloudServers`                                                                       | HTTPS, DNS, the `gh` CLI, Oracle Cloud's API                                                                                 |
| **Generator**  | The docker environments of your projects         | Which containers belong to an environment; up, partly, down; one wake-up at a time, in order                                                 | `DockerEngine`                                                                                                                  | `docker` CLI, Docker Desktop                                                                                                 |
| **Sweeper**    | Worktrees and docker leftovers                   | When a worktree can go: merged, or its pull request done, and no changes, helper or lock                                                     | `WorktreeGit`                                                                                                                   | `git`, `gh` and `du` CLIs                                                                                                    |
| **Library**    | Claude Code's memory notes                       | Titles from the index, kinds from the frontmatter                                                                                            | `BookSource`                                                                                                                    | `~/.claude/projects/*/memory`                                                                                                |
| **Village**    | One view for the page                            | `placeOf`, where a pull request lives; otherwise a read model that combines Work, Review and Projects into houses, buildings and animals     | uses the other contexts' application layer                                                                                      |                                                                                                                              |

The contexts share only the **shared kernel**: `IssueKey`, `ProjectId` and small primitives such as a clock. They never import each other's domain; the village read model talks to their application layer. Helpers are not part of the read model: they change every few seconds while the village changes every minute, so the page polls them on their own (`GET /api/sessions`) and puts them on the map itself.

Work and Review are mostly translation of external data, so their domain layer is thin on purpose. Helpers is where the behaviour lives, and where the tactical patterns (entities, policies, state machine) earn their keep.

## Layers

Every context follows the same hexagonal (ports and adapters) layout. Dependencies only point inwards; ESLint enforces this for `domain/`, `application/` and `interfaces/` (`no-restricted-imports` in `eslint.config.js`).

```mermaid
flowchart TB
    subgraph drivers[Driving adapters]
        HTTP[HTTP API + terminal stream]
        HOOK[Claude Code hook]
    end
    subgraph app[Application]
        UC[Use cases]
        PORTS[Ports]
    end
    subgraph domain[Domain]
        ENT[Entities, value objects, policies]
    end
    subgraph driven[Driven adapters]
        JIRA[Jira]
        GH[gh CLI]
        FS[Session files]
        TMUX[tmux runtime]
        DESK[Claude desktop]
    end
    HTTP --> UC
    HOOK --> UC
    UC --> ENT
    UC --> PORTS
    driven -. implements .-> PORTS
```

| Layer             | Contains                                                                             | May depend on                             |
| ----------------- | ------------------------------------------------------------------------------------ | ----------------------------------------- |
| `domain/`         | Entities, value objects, policies. Pure functions and classes, no I/O, no framework. | shared kernel only                        |
| `application/`    | Use cases and the ports (TypeScript interfaces) they need.                           | its own domain, shared kernel             |
| `infrastructure/` | Adapters that implement the ports: Jira, `gh`, files, tmux, `claude`.                | its own application and domain, Node APIs |
| `interfaces/`     | Driving adapters: HTTP routes, the server-sent terminal stream, the hook input.      | application layer of any context          |
| `bootstrap/`      | Configuration and the composition root that wires adapters into use cases.           | everything                                |

## Use cases

| Context    | Use case                                                                    | Triggered by                                                                                                 |
| ---------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Work       | `ListSprintWorkItems`                                                       | `GetVillage`                                                                                                 |
| Review     | `ListPullRequests` (own, review requests, reviewed by you, recently merged) | `GetVillage`                                                                                                 |
| Helpers    | `RecordHookEvent`                                                           | the Claude Code hook, on every session event                                                                 |
| Helpers    | `ListHelpers` (running and ended)                                           | the page, every few seconds                                                                                  |
| Helpers    | `LinkHelper`                                                                | "Belongs to" in a helper's details                                                                           |
| Helpers    | `ListTasks`                                                                 | the page, once on load                                                                                       |
| Helpers    | `StartHelper`                                                               | a new helper from a task button                                                                              |
| Helpers    | `SendTask`                                                                  | task buttons: routes the task (see below)                                                                    |
| Helpers    | `ContinueHelper`                                                            | "Continue last helper"                                                                                       |
| Helpers    | `EndHelper`                                                                 | closing a terminal tab, or tmux ending it                                                                    |
| Helpers    | `OpenInDesktopApp`                                                          | "Switch to the Claude app"                                                                                   |
| Projects   | `ListProjects`                                                              | `GetVillage`, and the helpers (through `ProjectDirectory`)                                                   |
| Work       | `ListMyStatusMoves`                                                         | `GetStandup`                                                                                                 |
| Work       | `AskTester`                                                                 | "<name> is testing" in a house in Testing                                                                    |
| Work       | `MoveWorkItem`                                                              | "Move to …" in a house of yours ([ADR 0046](adr/0046-a-house-moves-on-by-hand-behind-its-gate.md))           |
| Work       | `CreateWorkItem`                                                            | the mayor's "Put it up for grabs" ([ADR 0045](adr/0045-the-mayor-puts-up-issues-and-a-helper-grabs-them.md)) |
| Work       | `DescribeWorkItem`                                                          | the description in a house ([ADR 0069](adr/0069-a-house-shows-its-issues-description.md))                    |
| Acceptance | `ReadAcceptance`                                                            | `GetVillage`                                                                                                 |
| Hosting    | `CheckSites`, `CheckServers`, `PowerServer`                                 | `GetVillage`, in the background                                                                              |
| Library    | `ListShelves`, `ReadBook`                                                   | opening the library and a book                                                                               |
| Village    | `GetVillage`                                                                | the page, every minute and on Refresh                                                                        |
| Village    | `GetStandup`                                                                | opening the clock tower                                                                                      |

### Task routing

`SendTask` asks the task router where a task for a work item should go. The router is a pure domain policy:

```mermaid
flowchart TD
    T[Task for issue key] --> A{Helper running in a village terminal?}
    A -- yes --> A1[Type the instruction into that terminal]
    A -- no --> B{Helper running in the desktop app?}
    B -- yes --> B1[Bring the app to the front, hand back the instruction to paste]
    B -- no --> C{Ended helper for this issue?}
    C -- yes --> C1[Resume it with the instruction]
    C -- no --> D[Start a new helper with the instruction]
```

"Start a new helper instead" skips straight to the last step.

A task for a pull request goes the same way, to the helper that has that pull request in its first message ([ADR 0016](adr/0016-helpers-link-to-a-pull-request.md)); such a helper is not linked to an issue by its branch.

### Room for helpers

`StartHelper` and `ContinueHelper` do not start a helper themselves: they hand it to the `StartQueue` ([ADR 0023](adr/0023-helpers-wait-in-line-for-room.md)). It starts the helper when the domain rule `mayStart` says there is room (fewer than `MAX_WORKING_HELPERS` at work, at least `MIN_FREE_MEMORY` percent free according to the `MemoryGauge` port), and otherwise puts it in line. The server tries the first in line every five seconds, one at a time. `GET /api/sessions` lists the line and the room for the page.

### Where a pull request lives

Each pull request animal is in one place, decided by `placeOf` in the Village domain ([ADR 0024](adr/0024-pull-requests-live-one-life.md), [ADR 0029](adr/0029-pets-at-home-farm-for-reviews.md)): yours at their house, open (each in front of its own kennel, inside it with a heart when approved) or merged since the start of the active sprint (grazing, [ADR 0028](adr/0028-a-merged-pr-stays-at-its-house.md)); other people's in the shelter, each in a kennel, while they wait for your review (asked of you by name, not of a team you are in, [ADR 0070](adr/0070-only-a-review-asked-of-you-by-name-waits-in-the-shelter.md)) or you asked for changes, the one that waited longest since your review was asked in the first kennel ([ADR 0055](adr/0055-the-shelter-goes-by-when-your-review-was-asked.md)); leaving the shelter for a day once you approved. The page sends yours without a house on the map to the farm, as farm animals. The sprint comes from the work item source (`Sprint.period`, read from Jira's sprint field); without one, every merged PR that was fetched stays. The walk out of the shelter, with the helper that adopted the PR on a lead, is played by the page.

The GitHub source reads every repository's pull requests in one GraphQL call: four searches side by side over all repositories, turned into the shape of `gh pr list` ([ADR 0062](adr/0062-github-is-read-in-one-call.md)). When that call fails, it reads them one repository at a time. When no repository can be read, GitHub rests for five minutes and the yard keeps what it read last; a hidden tab reads the world every five minutes instead of every minute ([ADR 0063](adr/0063-the-village-reads-less-when-nobody-looks-or-github-is-down.md)).

### Weeds and the tester

A house grows weeds by the workdays since its issue last changed in Jira, never in Staging or Done (`work/domain/overgrowth.ts`). With `JIRA_STAKEHOLDER_FIELD` set the village knows who tests an issue; whether you asked them is your own mark, kept in `state/testers-asked.json` by `AskTester` and dropped when the issue leaves Testing; three workdays after an ask or a poke the village suggests a poke (`timeToPoke`). The village does not write it to Jira ([ADR 0036](adr/0036-weeds-and-asking-the-tester.md)). In the same way a pull request waiting for review gets a food bowl that empties by the workdays since it last changed on GitHub (`review/domain/hunger.ts`, [ADR 0039](adr/0039-an-emptying-food-bowl-for-pull-requests-waiting-for-review.md)); counting workdays lives in `shared-kernel/workdays.ts`.

### Bundles

Issues that belong together without an epic can be put in a bundle of your own: `BundleIssues` keeps names with issue keys in `state/bundles.json`, behind `GET` and `POST /api/bundles`; Jira does not see them. The page shows one bundle at a time: pennants on its houses, faded labels elsewhere and a card over the map with each issue's status (`client/bundles.ts`, `client/bundle-bar.ts`, [ADR 0064](adr/0064-bundles-put-issues-together-in-the-village.md)). A bundle has a foreman: a helper whose first message starts with `[bundle: name]` belongs to the bundle and to none of the issues it names (`findBundle` in `helpers/domain/helper-session.ts`), and the task router sends the bundle's tasks to him only ([ADR 0066](adr/0066-a-bundle-has-a-foreman.md)). He works from a site hut in the epic district, after the flats, where his helpers stand ([ADR 0067](adr/0067-a-bundle-has-a-site-hut-in-the-epic-district.md)). "Finish the bundle" (`POST /api/bundles/finish`) takes it away and keeps it in `state/finished-bundles.json`; the newest six stand as memorial stones after the huts ([ADR 0074](adr/0074-a-finished-bundle-leaves-a-memorial-stone.md)). Work that shares a label is followed with `JIRA_LABEL_GROUPS`: the Jira source reads every issue with such a label, in or out of a sprint, and each group is a flat after the epics (`labelFlatsOf`). Its foreman carries `[label: name]`, proposes groups per repository, an order and links, without epics, and after your yes sets the order with `POST /api/labels/:label/order`, kept in `state/label-orders.json` by `OrderLabelGroup` ([ADR 0073](adr/0073-a-label-group-is-a-flat-with-a-foreman.md)).

### The mailbox

Jira does not know which comments you read, so the village decides what a letter is: a comment by someone else after your own last comment on the issue, of the last two weeks (`village/application/mail.ts`). On a colleague's house only letters that mention you count. The comments come with the sprint search (one request), as plain text with the people they mention (`JiraWorkItemSource` reads the Atlassian Document Format). Which letters you opened is remembered per browser; opening the house puts the flag down.

### The stand-up

`GetStandup` is a second read model next to `GetVillage`. It looks back to the start of the previous workday (Friday on Monday) and combines the status changes in Jira's changelog (`ListMyStatusMoves`: your issues, and the ones you moved yourself), your merged and new pull requests and the helpers that worked on an issue. Private projects stay out: it is the work stand-up. The rules live in `village/application/standup.ts` as plain functions, and the result includes the text to paste. The bell is the page's: it rings on workdays from a quarter before `STANDUP_TIME` until you open the tower, remembered per day in the browser. It also counts the reviews you gave, reminds you of testers to ask or poke and of your quiet issues, and has a part _In the paper_ with reviews of your pull requests and Jira comments to you, which stays out of the copied text; on workdays a paper lies by the tower's door until you open it ([ADR 0037](adr/0037-the-morning-paper-is-the-stand-up.md)).

From three on the sprint's last workday the square throws a party (bunting, lanterns, fireworks), and the first morning of the next sprint it is swept clean; the client works this out from `World.sprint` in `client/festivity.ts` ([ADR 0038](adr/0038-a-party-on-the-square-at-the-end-of-the-sprint.md)).

### The library

The Library context reads Claude Code's memory folders on every request ([ADR 0013](adr/0013-the-library-reads-claude-code-memory.md)). The list of books has no file paths; a book's text and path are only given by its id. Giving a book to a helper is a task through the task router, with the prompt `book` from `tasks.json`. Not knowing what is on the shelves, you can also send a helper to look it up itself, with the prompt `library` ([ADR 0052](adr/0052-a-helper-looks-it-up-in-the-library.md)). A question of its own starts a fresh helper with the prompt `topic`: its first message carries `[library]`, so it belongs to no issue and stands at the library, which lists these sessions to open or continue ([ADR 0071](adr/0071-a-session-about-a-topic-starts-at-the-library.md)). Such a session remembers the issue keys its first message names; ended ones are kept like those of an issue, and a house lists the ones that name it ([ADR 0072](adr/0072-library-questions-are-kept-and-found-from-their-issues.md)).

### Decorations

`GetVillage` hands every issue of yours it sees in a done status to the `DecorationStore` port, which remembers them in `state/done-issues.json`, so a decoration stays after the sprint closes ([ADR 0014](adr/0014-done-issues-earn-decorations.md)). The moment it counts from is when Jira says the status moved to the done category (`statuscategorychangedate`), or its last update when Jira does not say. Done issues earn decorations rather than merged pull requests, because research issues usually have no pull request. Only the decorations of the current season stand on the square: at the change of season (midnight on the first of March, June, September and December) the square is cleared and you start earning the new season's kinds. The older ones stay in the store and become crystals in the crystal museum: one per past season, sized by how many issues went to done in it (`crystalsOf` on the page, from the same store). The page places this season's ones around the square in the order they went to done, oldest nearest, and shows the newest when they no longer fit.

### Live sites of private projects

A private project with a `site` in `projects.json` is watched by the Hosting context ([ADR 0025](adr/0025-private-projects-watch-their-live-site.md)). `CheckSites` works like `CheckEnvironments`: `GetVillage` gets what is known at once, and stale sites (older than three minutes) are checked in the background. Per site it asks for the front page and its certificate (`HttpsSiteProbe`), looks up the name (`DnsNameResolver`) and compares it with the `ip` from `projects.json`, and reads the runs of the `deploy` workflow and how far its branch got since the last successful run (`GhDeployRuns`, through `gh`). The page turns the result into signs beside the building (`client/live.ts`) and a chip in the bar when something is wrong.

A project can also name its `server` in Oracle Cloud ([ADR 0026](adr/0026-servers-read-from-oracle-cloud.md)). `CheckServers` reads it through the `CloudServers` port at most every half hour: the instance's state and a week of CPU and memory use from Oracle's monitoring. The domain rule `idleVerdictOf` says whether Oracle may reclaim it for being idle; an idle server gets cobwebs. `OciCloudServers` signs its requests with the API key from `OCI_*` in `.env`. The one thing it changes is the power of a server ([ADR 0027](adr/0027-the-village-may-restart-a-server.md)): `PowerServer` restarts a running server gracefully or starts a stopped one, for a project named in `projects.json`, from the button in the Server box (`POST /api/projects/:id/server/power`).

### The acc island

The Acceptance context reads the acceptance host with one read-only ssh command ([ADR 0011](adr/0011-acceptance-read-over-ssh.md)): when each feature environment was last deployed, how many message consumers run and how full Redis is. `ReadAcceptance` keeps that for two minutes. `GetVillage` makes a booth of each of your issues with an environment, with the addresses from `ACC_APPS`, and adds the weather. `CheckEnvironments` asks the front page of each of your environments for its status in the background ([ADR 0012](adr/0012-broken-environments-instead-of-fog.md)): a server error makes the booth smoke. `CheckVpn` asks this computer's routing table which interface would carry traffic to the acceptance host (`route -n get` on macOS, `ip route get` on Linux): a tunnel interface (`utun`, `wg`, `ppp`, ...) means the VPN is on. Nothing is sent to acceptance, so it works with any VPN app and tells "VPN off" apart from "acceptance down". When the VPN comes back, `GetVillage` reads acceptance afresh instead of from a failed cache. Without `ACC_SSH` the map has no sea and no island.

### The generator house

The Generator context ([ADR 0017](adr/0017-the-generator-restarts-docker-environments.md)) knows the docker environments from `DOCKER_ENVS`: folders with a compose file, in order. `Generator.status()` asks `docker ps -a` which containers belong to each folder (by the compose working-directory label) and how many run. `Generator.wake()` restarts them in the background, one at a time (`docker compose stop`, then `up -d`, which also creates missing containers), and starts Docker Desktop first when docker does not answer. The first folder goes first, as it may hold a proxy the others need. The page reads `GET /api/generator` on its own, every twenty seconds and every two during a wake-up, like the helpers; the generator is not part of the village read model.

### The sweeper

The Sweeper context ([ADR 0060](adr/0060-a-sweeper-clears-worktrees-whose-work-is-done.md)) finds the git worktrees whose work is done in the repositories of `TERMINAL_CWD`, `DOCKER_ENVS` and `projects.json`: merged into the main branch on origin, or with a merged or closed pull request, and without changes, a helper or a lock. `Sweeper.status()` starts a new look when the last is older than fifteen minutes and measures sizes after the list. `Sweeper.sweep()` removes the ticked worktrees in the background, checking each again and running `git worktree remove` without force, then `prune`; branches stay. The page reads `GET /api/sweeper` every minute, every two seconds while he sweeps; the sweeper stands on the square from five worktrees or 2 GB. It also offers what docker leaves behind ([ADR 0061](adr/0061-the-sweeper-clears-what-docker-leaves-behind.md)): stopped containers outside `DOCKER_ENVS`, images no container uses and the build cache, never volumes, never forced, and only when docker runs.

### Private projects

A helper belongs to a private project when it runs in the project's folder (or a worktree inside it), or when you chose the project under "Belongs to". A project wins over an issue key, so a helper is in one place only. The Helpers context only sees projects through its `ProjectDirectory` port ("which project is this folder", "where does this project live"), which `bootstrap/project-directory.ts` fills from the Projects context. Tasks for a project go through the same task router, matched on the project instead of the key, and a new helper starts in the project's folder. The pull requests of a project's repository live next to its building. `projects.json` is read on every use, so a change shows without a restart.

### The hook

Claude Code runs `hooks/session-status.js` on every session event, which loads `bootstrap/hook.ts`. That wires the Helpers adapters and hands the input to `interfaces/hook/`, the driving adapter that turns it into a report for `RecordHookEvent`. The use case applies the helper state machine (a finished turn only waits for you when it ends with a question, [ADR 0015](adr/0015-a-helper-waits-only-when-it-asks.md)) and the issue link policy, and stores the result through `SessionStore`; it asks the `Workspace` (git) and the `Transcript` only on the events that need them: at the end of a turn the transcript gives the last message and the context of the last answer, which `ListHelpers` turns into a backpack against `CONTEXT_WINDOW` ([ADR 0030](adr/0030-a-helpers-memory-is-a-backpack.md)). A helper with a heavy backpack can hand over: `HandOver` asks it to write a handover in its terminal and starts a fresh helper with it, by itself for a full backpack when `AUTO_HANDOVER` is set ([ADR 0031](adr/0031-a-full-helper-hands-over.md)). The hook must never block Claude: it always exits 0 and stays fast, so it only loads the helpers context, not the whole server.

### Optional sources

Every outside source is optional ([ADR 0022](adr/0022-every-source-is-optional.md)). Without settings, Jira and GitHub come back as `ok: false` with `configured: false`, which the page shows as "not connected" instead of as a problem; acceptance, the generator and private projects only appear when they are set up. New trackers and forges come in as adapters behind `WorkItemSource` and `PullRequestSource`. When Jira stops answering, the village keeps drawing the houses it last gave and the bar says Jira does not answer ([ADR 0054](adr/0054-the-village-stays-when-jira-does-not-answer.md)). A click on the chip of a failing source offers a helper that finds out why ([ADR 0059](adr/0059-a-helper-looks-into-a-source-that-fails.md)).

### Running and sharing

The village runs on the host, not in docker, because it drives tmux, the `claude` CLI, docker and the VPN of this computer ([ADR 0020](adr/0020-run-as-a-launch-agent.md)): as a LaunchAgent on macOS and a systemd user service on Linux, both installed by `scripts/service.js` from the files in `bootstrap/service-unit.ts` ([ADR 0035](adr/0035-a-systemd-user-service-on-linux.md)). A public copy without work names is exported from this repository by `scripts/public-export.js` ([ADR 0021](adr/0021-a-public-copy-is-exported.md)).

## Source layout

```
src/
  shared-kernel/          IssueKey, ProjectId, Clock
  work/
    domain/               WorkItem, Comment, Stage, StagePolicy, StatusMove, Overgrowth
    application/          ListSprintWorkItems, ListMyStatusMoves, AskTester, WorkItemSource and TesterAskStore (ports)
    infrastructure/       JiraWorkItemSource, NotConnectedWorkItemSource, FileTesterAskStore
  review/
    domain/               PullRequest, Health, HealthPolicy
    application/          ListPullRequests, PullRequestSource (port)
    infrastructure/       GhCliPullRequestSource
  helpers/
    domain/               HelperSession with its state machine and issue link policy, task router, task catalog
    application/          RecordHookEvent, ListHelpers, LinkHelper, StartHelper, SendTask, ContinueHelper, EndHelper, OpenInDesktopApp, ListTasks, ports
    infrastructure/       FileSessionStore, TmuxHelperRuntime, ClaudeDesktopApp, GitWorkspace, TranscriptFile, JsonTaskCatalog
  library/
    domain/               Book, Shelf, notes and their index
    application/          ListShelves, ReadBook, BookSource (port)
    infrastructure/       ClaudeMemoryShelves
  acceptance/
    domain/               Deploy, AccWeather, EnvHealth, storm, VpnState
    application/          ReadAcceptance, AcceptanceHost (port), CheckEnvironments, EnvironmentProbe (port)
    infrastructure/       SshAcceptanceHost, HttpEnvironmentProbe
  hosting/
    domain/               SiteHealth, certificate days, DNS verdict, deploy status, idle verdict of a server
    application/          CheckSites, SiteProbe, NameResolver, DeployRuns (ports), CheckServers, PowerServer, CloudServers (port)
    infrastructure/       HttpsSiteProbe, DnsNameResolver, GhDeployRuns, OciCloudServers
  generator/
    domain/               DockerEnvironment, Container, status per environment
    application/          Generator (status and wake-up), DockerEngine (port)
    infrastructure/       DockerCliEngine
  sweeper/
    domain/               WorktreeEntry, the porcelain parser, sweepReason; StoppedContainer, UnusedImage, docker sizes
    application/          Sweeper (status, look, sweep), WorktreeGit and DockerJunk (ports)
    infrastructure/       GitCliWorktrees (git, gh, du), DockerCliJunk (docker)
  projects/
    domain/               Project, Building, which folder belongs to which project
    application/          ListProjects, ProjectSource (port)
    infrastructure/       JsonProjectSource (projects.json)
  village/
    domain/               placeOf: where a pull request lives (house, shelter, leaving)
    application/          GetVillage (read model: houses, animals, cached for a minute), GetStandup (the clock tower), mail (which comments are letters)
    infrastructure/       FileDecorationStore (your done issues, for good)
  interfaces/
    http/                 router, routes per context, terminal stream (SSE), static files
    hook/                 turns the hook's input into a report for RecordHookEvent
  bootstrap/              config from .env, composition root, server start (server.ts), hook start (hook.ts)
client/                   the page: API client, state, layout, rendering, overlay, modal, terminal dock
contract/                 API types shared by server and client (DTOs)
resources/                pty-bridge.py, tmux.conf
hooks/session-status.js   stable entry for ~/.claude/settings.json, loads the built hook
```

Folders are organised **by context first, then by layer** ([ADR 0004](adr/0004-context-first-source-layout.md)), so each context can be read, tested and if needed split off on its own.

## The API contract

Server and client only meet through the HTTP API. Its request and response types live in `contract/` and are imported by both sides, so a change in the shape of a work item or helper breaks the build on both ends instead of at runtime.

| Endpoint                             | Purpose                                                                                                                                                                                                                    | Route file           |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| `GET /api/world`                     | The village read model (cached for a minute; `?fresh=1` skips the cache)                                                                                                                                                   | `village-routes.ts`  |
| `POST /api/issues/:key/stage`        | One of your issues to In progress, Testing or Staging ([ADR 0046](adr/0046-a-house-moves-on-by-hand-behind-its-gate.md))                                                                                                   | `village-routes.ts`  |
| `GET /api/issues/:key/description`   | What an issue is about, as plain text ([ADR 0069](adr/0069-a-house-shows-its-issues-description.md))                                                                                                                       | `village-routes.ts`  |
| `POST /api/issues`                   | A new issue in the open sprint, without an assignee ([ADR 0045](adr/0045-the-mayor-puts-up-issues-and-a-helper-grabs-them.md))                                                                                             | `village-routes.ts`  |
| `POST /api/issues/:key/comments`     | A comment you agreed to, placed by a helper in your name ([ADR 0053](adr/0053-a-helper-comments-in-your-name.md)); answers with its id, links addresses ([ADR 0057](adr/0057-a-helper-links-and-corrects-its-comments.md)) | `village-routes.ts`  |
| `POST /api/issues/:key/comments/:id` | Rewrites one of your own comments, after you agreed to the new text ([ADR 0057](adr/0057-a-helper-links-and-corrects-its-comments.md))                                                                                     | `village-routes.ts`  |
| `GET /api/sessions`                  | Running and ended helpers, polled every few seconds                                                                                                                                                                        | `helper-routes.ts`   |
| `POST /api/sessions/:id/link`        | Move a helper to a work item, or to none                                                                                                                                                                                   | `helper-routes.ts`   |
| `GET /api/tasks`                     | The task catalog                                                                                                                                                                                                           | `helper-routes.ts`   |
| `POST /api/tasks/send`               | Send a task for a work item or pull request; the server routes it                                                                                                                                                          | `helper-routes.ts`   |
| `POST /api/open-session`             | Bring a helper's desktop session to the front                                                                                                                                                                              | `helper-routes.ts`   |
| `GET/POST /api/terminals/...`        | Village terminals: list, start, stream, input, resize, close                                                                                                                                                               | `terminal-routes.ts` |

Every `POST` must come from the village page itself (Origin check) and is validated before it reaches a use case. The server only listens on `127.0.0.1`.

## Client

The client is a driving adapter of its own kind: a browser app that renders the village read model. It has no domain logic; decisions such as task routing happen on the server. It is plain ES modules compiled by `tsc` and loaded by the browser without a bundler, typed strictly against `contract/`. A web app manifest (`public/manifest.webmanifest`) makes the page installable as an app in its own window; there is no service worker, since the village is useless without its local server anyway. Its parts:

| Module             | Role                                                                                                                                                                                                                                            |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main`             | Boots the page: creates the parts below, wires them together and starts polling                                                                                                                                                                 |
| `api`              | Typed calls to the HTTP API                                                                                                                                                                                                                     |
| `state`            | The page state: world, sessions, selection, helper figures; notifies listeners on a change                                                                                                                                                      |
| `layout`           | Read model to positions on the map (villages, plots, pens)                                                                                                                                                                                      |
| `map`              | Map geometry and the background                                                                                                                                                                                                                 |
| `sprites`          | Pixel drawing of houses, animals, people, lamps                                                                                                                                                                                                 |
| `render`           | The canvas loop: only the part of the map in view, at the zoom times the screen's pixel density, with outline and shadow, selection, night and snow                                                                                             |
| `viewport`         | Zoom, pan and hit testing                                                                                                                                                                                                                       |
| `labels`           | The HTML overlay with labels and signs                                                                                                                                                                                                          |
| `panel`            | HTML for the details modal                                                                                                                                                                                                                      |
| `details`          | The details modal itself: renders `panel`, handles its buttons (tasks, moving a helper)                                                                                                                                                         |
| `lab`              | The laboratory: the issue key in a link, and the test prompt ([ADR 0047](adr/0047-a-laboratory-tests-issues.md))                                                                                                                                |
| `next-stage`       | The next stage a house of yours may be moved to, and what stands in the way ([ADR 0046](adr/0046-a-house-moves-on-by-hand-behind-its-gate.md))                                                                                                  |
| `overview`         | The mayor: what is up to you, what waits for others, and what to do about it ([ADR 0044](adr/0044-the-mayor-gathers-what-waits.md))                                                                                                             |
| `postman`          | The postman who brings new mail to the mailboxes; `mail-round` says which houses ([ADR 0042](adr/0042-a-postman-brings-new-mail.md))                                                                                                            |
| `toolbar`          | The bar above the map: counters, time of day, sound, refresh, workday sun                                                                                                                                                                       |
| `sound`            | The bell, the chimes and click sounds, a quiet tune and nature sounds; made with Web Audio, waiting for your first click ([ADR 0018](adr/0018-sound-made-with-web-audio.md), [0043](adr/0043-nature-sounds-follow-the-light-and-the-season.md)) |
| `legend`           | The legend under the map or the terminals, with the sprites                                                                                                                                                                                     |
| `dock`             | The terminal dock (xterm.js); while old output is replayed it leaves out the terminal's own answers ([ADR 0019](adr/0019-terminal-replays-without-reports.md))                                                                                  |
| `toast`            | Short messages and copying to the clipboard                                                                                                                                                                                                     |
| `icons`            | Pixel icons for buttons and chips, drawn from little 9 by 9 maps as inline SVG                                                                                                                                                                  |
| `clock`, `seasons` | Sunrise, day, sunset and night by the clock, the season by the month, and the colours of the ground and trees per season                                                                                                                        |

The parts that need each other get it passed in by `main` (the renderer's redraw, the modal's open, the viewport's focus), so there are no import cycles: the screen parts import `state`, and `state` imports only `api`, `layout` and `map`.

## Testing

| Layer          | How                                                                           | Example                                                                                                                                    |
| -------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Domain         | Pure unit tests with `node:test`, no mocks                                    | Stage policy maps "Beoordelen" to Review; issue link policy prefers the first message                                                      |
| Application    | Use cases with in-memory fakes of the ports                                   | `SendTask` types into a running terminal and starts nothing new                                                                            |
| Infrastructure | Adapters against recorded responses and temporary folders                     | Jira search page to work items; `gh pr list` output and the one GraphQL search to health; a silent session moves to history after 12 hours |
| Interfaces     | HTTP routes against a real server on a free port, with fakes of the use cases | A `POST` from another origin is refused; the terminal stream ends with `exit`                                                              |
| Client         | Layout tests on plain data                                                    | Houses come out in street order; a colleague gets a village with their open work                                                           |

The tmux runtime and the desktop app are checked by hand, because they need a real tmux server and the Claude app. Every tmux command has a time limit of five seconds, so one that hangs fails alone instead of stopping the server ([ADR 0056](adr/0056-a-tmux-command-has-a-time-limit.md)). CI runs lint, the format check, the type check (part of the build) and the tests on every push.

## How we got here

Ticket Village started as a plain JavaScript prototype. It was migrated to this design in eight steps, each of which kept the app working and ended in its own commit:

1. **Tooling:** TypeScript with a build step, ESLint, Prettier, `node:test` and GitHub Actions, with the code moved to `.ts` in its old layout.
2. **Contract:** API types in `contract/`, used by server and client.
3. **Shared kernel and Work context:** `IssueKey`, `WorkItem`, `StagePolicy`, `ListSprintWorkItems`, `JiraWorkItemSource`.
4. **Review context:** `PullRequest`, the health policy, `ListPullRequests`, `GhCliPullRequestSource`.
5. **Helpers context:** the session state machine and issue link policy, the task router moved from the browser to the server, tmux, the session store and the desktop app as adapters, and the hook as a thin driving adapter.
6. **Village read model and HTTP interface:** `GetVillage`, routes per context and one composition root.
7. **Client:** the prototype's single `main.ts` split into the modules above, typed strictly against the contract.
8. **Docs:** this document from "target" to "current", and a screenshot in the README.
