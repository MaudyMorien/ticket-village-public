# Ticket Village

A cozy pixel village on top of Jira, GitHub and your Claude Code sessions.

![The whole village with sample data: your village, your private village and a colleague's village on top, the shelter, the village square and the farm in the middle row, the epic district below the square, more colleagues' villages under it and the acc island across the sea](docs/screenshot.png)

- **Houses** are the Jira issues in your open sprint. The building shows the type (story house, bug with a leaky roof, spike tent), the build stage follows the lanes of your sprint board: To do, In progress, Review, Testing, Staging (wrapped like a present, waiting for the release) and Done. A house that has not changed in Jira for a while grows **weeds**: tall grass after 3 workdays, nettles after 5, ivy up the walls after 10 (never in Staging or Done). In Testing a tester walks in front of your house once you asked them; until then a sign with a question mark stands by the door, and the house's details have a button "<name> is testing", with the name from Jira's stakeholder field (`JIRA_STAKEHOLDER_FIELD`). Three workdays later, still in Testing, the tester dozes off by the door: time for a poke ("Poked" in the details starts the count again). The bar above the map counts the testers to ask and to poke.

  ![Houses in their build stage with helpers at the door, pets with their mood in a bubble, mailboxes, reviewers at the door with their verdict, weeds around a quiet house and a sign where the tester still has to be asked](docs/readme/houses.png)

- **Villages** are people. Yours comes first, then your private village, one per colleague with their open work (Staging and Done stay out), and **Up for grabs** for issues without an owner. A village is as many streets of six houses deep as it needs, so all its houses fit (up to eight streets); your private village starts with one street and grows with your projects. The map grows with the team; its second row holds the shelter, the village square and the farm, and what is left of the last row grows into woods. Right below the square, above your colleagues' villages, lies the **epic district**: every epic with a story in the village is a flat with a floor per story, built from the bottom up as they get done. A foreman stands by every flat with work left: ask him, and a helper reads the epic, its stories and the code, proposes the order to build the rest in and which story blocks or relates to which, and puts that in Jira once you agree. He also keeps a session about the epic: where each story stands and what can be tested together, to ask about as long as you like; the flat's details open it again. A floor that waits for another story gets a red and white barrier. A **moving van** waits at a house whose issue has the `deploy` label (also on Staging), until its pull request is merged; then it closes its doors and drives off.

  ![Your village behind its hedge: three streets of houses, with a moving van waiting at a house with the deploy label](docs/readme/village.png)

  ![The epic district: flats with a floor per story and a foreman by each, a flat for a label group, the site hut of a bundle and the memorial stone of a finished one](docs/readme/epics.png)

- **Helpers** wave now and then while they wait for you, more often the longer they wait, and wave goodbye and walk out of the village when you are done with them. They carry a backpack that grows with their memory: blue, yellow, and red with sweat drops when it is full. From yellow on, the helper's details offer a fresh helper that takes over with the old one's first message and last answer.
- **Pets** next to a house are your open PRs for that issue (dog, cat, rabbit, chicken, parrot, turtle or guinea pig per repository), each with its own kennel; three or more share a big kennel of two storeys, the one that needs you most in front and two looking out of its doors. Their mood is the PR state: hungry for review, sick when CI fails, restless on a merge conflict, chatty when changes are requested. A hungry animal has a food bowl that empties while nothing happens on the PR: half after a workday, empty after 3 (time to poke), flies after 5. Animals in the shelter waiting for your review get one too; the shelter only holds reviews asked of you by name, not of a team you are in. Approved and ready to merge, a pet lies in its kennel with a heart.
- **The shelter** holds other people's PRs as pets, each in a kennel: the ones waiting for your review, and the ones you reviewed without approving. A helper you send to review one adopts it: it brushes the animal while it works and holds it on a lead while it waits; when you approve, the animal walks out of the gate on a lead with its helper. If you asked for changes, it stays.

  ![The shelter: colleagues' pull requests as pets in their kennels, each with its mood in a bubble](docs/readme/shelter.png)

- **The farm** is yours: your PRs whose house is not on the map, as farm animals (sheep, cow, pig, goat, alpaca or horse per repository), open ones on the field; the ones merged this sprint (the active Jira sprint) sleep in the **barn**, which lists everything you merged this sprint. With a house, they stay there: merged ones graze in front of their kennel.

  ![The farm: a sheep, a cow and a pig on the field and the barn with a tally of what you merged this sprint](docs/readme/farm.png)

- **Your private village** holds your private projects (side projects without issues), each as its own building: a windmill, workshop, treehouse, Victorian house or Gothic chapel. Helpers working in a project's folder go there, and the project's PRs are pets next to it. A project that runs for real can name its `site` in `projects.json`: the village checks it every few minutes and puts signs beside the building when something needs you (a flag for a deploy, crates for commits not live yet, a padlock when the certificate runs out, a fallen signpost when the name points elsewhere, smoke when it is down). With a `server` and an Oracle Cloud API key (`OCI_*` in `.env`) it also reads the server, and cobwebs grow on the building when Oracle may reclaim an idle Always Free server. Its panel can restart the server (or start it when stopped), after a confirmation; nothing else in the cloud is changed.

  ![Your private village on its hill: a treehouse, a windmill and a Victorian house](docs/readme/private.png)

- **The acc island** lies east of the village across the sea: a market booth for each of your issues with a feature environment on acceptance, with a pennant per app. Each booth sells something of its own (fruit, bread, flowers, fish, pottery, cheese, toys or lemonade) under a matching awning, and keeps it. The boat lies at the island for ten minutes after one of your deploys, and a rainbow stays for an hour. A booth smokes when one of its environments answers with a server error (checked in the background), and a storm means Redis on acceptance is nearly full; a tester walks past your booths in Testing. The lighthouse on its rock by the village pier burns while the VPN to acceptance is on; when it is off the lamp goes dark, mist hides the island and the bar says so. See `ACC_*` in `.env.example`.

  ![The acc island: three market booths under a rainbow after a deploy](docs/readme/island.png)

- **Reviewers visit** your houses: someone asked to review one of your PRs waits at the door with an hourglass, and someone who reviewed it in the last two days stands there with a sign (approved, changes asked or commented). Click one to open the PR, which lists all its reviewers.
- **The library** on the village square holds what Claude Code remembers: a shelf per project, a book per memory note (from `~/.claude/projects/*/memory`). Open a book to read it, or give it to a helper at work, who is then asked to read it (the prompt is `book` in `tasks.json`). Not sure what is in there? Send a helper to look it up: it reads the indexes and takes along what matters for its work (the prompt is `library`). Or ask the librarian about a topic: a fresh helper looks up what the library knows, reads the issues and pull requests you name and answers, standing by the library; the library lists these sessions to open or continue, with the issues each names, and a house shows the questions asked about it (the prompt is `topic`, with `{question}`).
- **Mailboxes** stand in front of your houses. The red flag goes up when someone commented on the issue in Jira after your own last comment (in the last two weeks) and you did not open the house since. At a colleague's house a mailbox only appears when a comment mentions you. The letters show in the house's details, linked to the comment in Jira. New mail is brought by a **postman** who walks from the crossroads to the mailbox; the flag goes up when he gets there.
- **Decorations** around the village square: every issue of yours that goes to done earns one of the eight kinds of its season: tulips, a bunny or a beehive in spring; sunflowers, an ice cream cart or a fountain in summer; pumpkins, a scarecrow or a squirrel in autumn; a snowman, an igloo or a gingerbread house in winter, and more. Done issues count rather than merged pull requests, so research without a pull request earns one too. At the change of season the square is cleared and the season becomes a crystal in the **crystal museum** across from the library: one per season, a real mineral (rose quartz in spring, citrine in summer, imperial topaz in autumn, aquamarine in winter) that grows into a cluster the more issues you finished (sizes at 1, 15, 30, 50 and 75: about six sprints in a season). The newest three stand in its showcases; click the museum to walk in: a hall with every crystal and this season's growing one, and a crystal shows the issues that made it grow. All done issues stay remembered in `state/done-issues.json`. Click one to see which issue it stands for.

  ![The village square: the library, the generator house, the clock tower with the stand-up time, the crystal museum and this season's decorations](docs/readme/square.png)

- **The generator house** below the library, with `DOCKER_ENVS` in `.env`: one lamp per docker environment of your projects, green when every container runs. Its button "Wake up the village" restarts them one at a time in the order of `.env` (`docker compose stop` and `up -d` in each folder), and starts Docker Desktop first when it is off (on Linux through its user service; a plain Docker Engine you start yourself with `sudo systemctl start docker`); each environment also has its own restart. When one is down the bar says so.
- **The sweeper** on the square, once helpers left five git worktrees or 2 GB whose work is done (merged, or a merged or closed pull request) in the repositories of `TERMINAL_CWD`, `DOCKER_ENVS` and your projects. His heap grows with them and his label shows how much space they take. A click lists them, none ticked; he removes the ones you tick with `git worktree remove` in the background, after looking at each once more, and says when he is done. A worktree with changes or a helper in it never shows up, and branches stay. When docker runs he also offers stopped containers (not those of `DOCKER_ENVS`), images no container uses and the build cache; volumes never, and nothing is forced.
- **The mayor's house** beside the clock tower gathers everything the village shows here and there: what is up to you (helpers waiting, PRs to fix, merge or review, houses approved enough to go to Testing, letters, testers to ask or poke, quiet issues) and what you wait for (reviews, the deploy label, testers, helpers at work). A click on a line shows it on the map, the button beside it sends the right helper, opens the terminal or the pull request; the bar says how many things are up to you. The mayor also puts up a new issue (story, bug or spike) into the sprint, for grabs, as you typed it or written out by a helper who looks in the code and adds acceptance criteria; a house in **Up for grabs** has a button that sends a helper to put the issue on your name, move it to In Progress and pick it up. Every house shows its issue's Jira description. A helper that has a comment you agreed to places it through the village (`POST /api/issues/:key/comments` with the village as `Origin`), so Jira shows it as yours and not as written through an app.
- **Bundles** put issues together that have no epic in common, such as the ones to test at once. Tick a house into a bundle in its details; the picker in the bar then shows the bundle: a pennant on each of its houses and a card over the map with where each issue stands. Bundles stay in the village (`state/bundles.json`), not in Jira. Every bundle has a site hut in the epic district with a site manager in front: open a session with him from the hut or the card to hear where each issue stands and whether they can be tested together, and ask on from there. When the work is done, "Finish the bundle" in the hut leaves a memorial stone in its place.
- **A house of yours moves on** with one button: To do to In progress, Review to Testing once every pull request has two approvals, Testing to Staging once you asked the tester. Review and Done are left to the pull request and the release.
- **The laboratory** below the museum asks what you want to test: give it an issue link or key, and a new helper reads the issue and its test cases and tests it. Leave the issue out and type a question, and a new helper looks into it instead (the `question` task) and stays by the laboratory; the timesheet books that time on `adhocKey`. What runs is listed there, and its flask bubbles while it does.
- **The clock tower** on the village square is your stand-up: what moved on the board since the previous workday, your merged and new PRs, the reviews you gave and where helpers worked; what is on today, with testers to ask or poke and quiet issues to pick up; and which PRs are stuck. _In the paper_ tells what others did for you: reviews of your PRs and Jira comments to you. On workdays the morning paper lies by the tower's door until you open it. From three on the last workday of the sprint the square celebrates with bunting, lanterns and fireworks, and the next sprint starts with sweeping up the confetti. One button copies it for the team chat, without the paper. With `STANDUP_TIME` in `.env` its bell rings from a quarter before the stand-up until you open it. Its second tab, **Hours**, shows a week of your hours in Tempo and proposes the rest of each day: the fixed posts from `timesheet.json` (or your own `timesheet.local.json`) and the issues your helpers worked on, by their time, with reviews of others' PRs on one review issue. Say how long you worked or how much time off you had, and the day is proposed again. Change a line and book the day; it needs your own `TEMPO_TOKEN`.
- **Lamp posts** show your Claude sessions: off when no helper is there, on while a helper works, blinking orange when a helper waits for you.

The village follows the clock and the calendar: night until 07:00, a rosy sunrise until 10:00, day, a golden to purple sunset from 16:00 with the lamps lighting one by one, and night from 18:30 (the time button shows each part on demand), and a season by the month (fresh green and blossom in spring, golden grass and orange trees in autumn, snow on the ground, the trees and the roofs in winter). Add `?season=autumn` (or `spring`, `summer`, `winter`) to the address to see another season.

![The whole village through spring, summer, autumn and winter](docs/readme/seasons.gif)

![Your village at night in winter: snow on the roofs, lit windows, and the lamp posts burning where a helper works](docs/readme/night.png)

The **Theme** drop-down in the bar draws the same village in another world, with the same behaviour: a **space station**, with modules on landing pads, robots for pull requests, astronauts for helpers and stars for the sea, an **underwater city**, with stone houses under shell roofs, sea creatures for pull requests and divers for helpers, a **Japanese village** that follows the seasons, with tiled roofs, cherry blossom and snow, animals of Japan for pull requests and helpers in kimonos, a **cybercity** in the rain, with neon towers, robot animals for pull requests and helpers with glowing visors, **Sugar Town**, with gingerbread houses, gummy animals for pull requests and bakers for helpers, through the seasons, or **Elderglen**, with homes dug into grassy hills, creatures of the glen for pull requests and helpers in felt hats, through the seasons. `?theme=space`, `?theme=sea`, `?theme=japan`, `?theme=cyber`, `?theme=candy` or `?theme=fantasy` in the address shows one without keeping it.

The bar has three sound switches: **Sound** (the bell, chimes and clicks), **Music** (a quiet tune) and **Nature**: birds by day, crickets in the evening and an owl at night while a helper works late, following the time of day and the season.

The browser tab tells you too: the house in its icon gets an orange lamp when a helper waits for you (and the title shows how many), a gold one when the stand-up bell rings and a red one when new mail lies in a mailbox.

It is a thin layer: it reads, links out and starts helpers. Merging, approving and commenting stay with you.

### What a helper can do

When Jira or GitHub cannot be read, a click on its chip in the bar offers a helper that finds out why. The buttons come from `tasks.json`: pick an issue up, write test cases, find the cause of a bug, and for PRs fix CI, resolve a conflict, work on review comments or prepare a review. The prompts are plain text with `{key}`, `{title}`, `{url}`, `{num}`, `{repo}` and, for a book from the library, `{path}`, for a topic `{question}`. Copy the file to `tasks.local.json` (git-ignored) to make them your own. Tick "New helpers get their own worktree" to start the helper with `claude -w`, so helpers do not get in each other's way in one checkout.

### When the computer gets busy

Every helper at work runs Claude Code and whatever it starts: tests, builds, docker. Too many at once and the computer runs out of memory and grinds to a halt. So the village lets at most three helpers work at once, and starts none while less than 15% of memory is free (`MAX_WORKING_HELPERS` and `MIN_FREE_MEMORY` in `.env`). A helper that would go over waits in line: the house shows it, with a way to cancel, and it starts by itself when there is room, one at a time. The bar above the map shows how much memory is free, how many helpers are at work and who waits. Idle helpers and helpers waiting for you do not count, but they still hold some memory: close the ones you are done with.

### Private projects

Copy `projects.example.json` to `projects.json` (git-ignored) and list your side projects: a name, the folder, optionally the GitHub repository, a building (`windmill`, `workshop`, `treehouse`, `victorian`, `chapel`), a pet for its PRs and who you share it with. They get a village of their own. Click a building to tell a helper in your own words what to do; a new helper starts in the project's folder. Any Claude session running in that folder shows up there by itself, and "Belongs to" moves a helper to a project by hand. Changes to `projects.json` show on the next refresh.

## Run it

Runs on macOS and Linux. Requires Node 22 or newer, the GitHub CLI (`gh auth login` once), tmux (`brew install tmux` on macOS, `sudo apt install tmux` or `sudo dnf install tmux` on Linux) and Python 3.

```bash
npm install            # build and lint tooling only; nothing from npm runs at runtime
cp .env.example .env   # then fill it in, see below
npm start              # builds, then serves http://localhost:4747
npm run dev            # builds in watch mode and restarts the server when its code or .env changes
```

**As an app.** The village is installable: in Chrome (or Chromium, Edge), open http://localhost:4747 and click the install icon on the right of the address bar (or ⋮ → Cast, save and share → Install page as app). It then opens in its own window without an address bar, with the house in the Dock, Launchpad and Cmd+Tab on macOS, or in your app menu and task bar on Linux; links to Jira and GitHub still open in your normal browser. The server must run for the app to work, so on macOS pair it with the LaunchAgent below. After a pull the app picks up changes with a reload (Cmd+R, or Ctrl+R on Linux), like the tab.

| Script                            | What it does                                                     |
| --------------------------------- | ---------------------------------------------------------------- |
| `npm run build`                   | Compiles `contract/`, `src/` and `client/` with `tsc` to `dist/` |
| `npm test`                        | Builds and runs the tests with `node:test`                       |
| `npm run lint`                    | ESLint                                                           |
| `npm run format` / `format:check` | Prettier                                                         |
| `npm run agent:install`           | Runs the village in the background: macOS and Linux (see below)  |
| `npm run agent:restart`           | Builds and restarts the service, after a pull or a change        |
| `npm run agent:status`            | Whether the service runs, and where its log is                   |
| `npm run agent:uninstall`         | Stops the service and removes it                                 |

The village can run in the background: a LaunchAgent on macOS (`~/Library/LaunchAgents/local.ticket-village.plist`), a systemd user service on Linux (`~/.config/systemd/user/ticket-village.service`). It starts when you log in and comes back after a crash, so the generator house can wake up Docker right after a reboot. It runs the built server with the PATH you had when you installed it (for tmux, claude, gh, docker and ssh) and logs to `state/server.log`. Stop a village you started yourself first; helpers keep running in tmux through every restart. After a pull, `npm run agent:restart`. On Linux a user service stops when you log out; `loginctl enable-linger` keeps it running.
| `npm run check` | Lint, format check and tests, as CI does |
| `npm run clean` | Removes `dist/`, for example after files were moved or deleted |

### Jira

Create an API token at https://id.atlassian.com/manage-profile/security/api-tokens and put it in `.env` with your Jira site and e-mail address. `.env` is git-ignored.

By default "your issues" are the ones assigned to you in an open sprint, the same set as your sprint board. Change `JIRA_JQL` to taste, or limit the sprint to some projects with `JIRA_PROJECTS`. Status names are matched to board lanes with `JIRA_REVIEW_STATUSES`, `JIRA_ACC_STATUSES` (Testing), `JIRA_STAGING_STATUSES` and `JIRA_DONE_STATUSES`; see `.env.example`. Point `JIRA_STAKEHOLDER_FIELD` at the field that says who tests an issue (a "Stakeholders" field, say `customfield_10044`) to see who to ask; whether you asked is kept in `state/testers-asked.json`, not in Jira. Name labels in `JIRA_LABEL_GROUPS` (say `security`) to get a flat per label with all its issues, also outside the sprint, and a foreman who proposes groups per repository, an order and links.

### GitHub

List the repositories in `GITHUB_REPOS` as `owner/repo:pet/farm-animal`: the pet at a house and in the shelter, the farm animal on the farm. Pets: `dog`, `cat`, `rabbit`, `chicken`, `parrot`, `turtle`, `guineaPig`; farm animals: `sheep`, `cow`, `pig`, `goat`, `alpaca`, `horse`, for example `dog/sheep`, `cat/cow`, `rabbit/pig`, `chicken/goat`.

### Claude Code helpers

A small hook keeps one status file per Claude Code session in `state/sessions/`. Add it to `~/.claude/settings.json` (replace the path if the project lives elsewhere):

```json
{
  "hooks": {
    "SessionStart": [
      { "hooks": [{ "type": "command", "command": "node ~/Projects/ticket-village/hooks/session-status.js", "timeout": 5 }] }
    ],
    "UserPromptSubmit": [
      { "hooks": [{ "type": "command", "command": "node ~/Projects/ticket-village/hooks/session-status.js", "timeout": 5 }] }
    ],
    "PostToolUse": [
      {
        "matcher": "*",
        "hooks": [{ "type": "command", "command": "node ~/Projects/ticket-village/hooks/session-status.js", "timeout": 5 }]
      }
    ],
    "Notification": [
      { "hooks": [{ "type": "command", "command": "node ~/Projects/ticket-village/hooks/session-status.js", "timeout": 5 }] }
    ],
    "Stop": [{ "hooks": [{ "type": "command", "command": "node ~/Projects/ticket-village/hooks/session-status.js", "timeout": 5 }] }],
    "SessionEnd": [{ "hooks": [{ "type": "command", "command": "node ~/Projects/ticket-village/hooks/session-status.js", "timeout": 5 }] }]
  }
}
```

### Helpers in the village

"Pick it up" on one of your houses starts `claude "Pak CAM-1234 op"` in a terminal beside the map (under it on a narrow screen), in `TERMINAL_CWD` (`CLAUDE_BIN` and `TMUX_BIN` point to other binaries if needed). Every helper runs in its own tmux session on the village's own tmux server (`tmux -L village`, settings in `resources/tmux.conf`), so it keeps running when you stop or restart the server; the village attaches again when it comes back. Requires tmux (`brew install tmux`). The page talks to it through a small Python pseudo-terminal bridge (`resources/pty-bridge.py`) and xterm.js.

- The × on a tab ends the helper for real; "Continue last helper" picks it up again later.
- Look at a helper from your own terminal with `tmux -L village attach -t village-cam-1234-…` (`tmux -L village ls` lists them).
- The mouse wheel scrolls through tmux's history; hold Shift to select text.
- Type `/desktop` in the terminal to move a session to the Claude desktop app.

A session finds its house through the issue key in your first message, or else the one in the branch name (`feature/CAM-1234`). A link to a pull request in the first message ties it to that pull request instead: it stands by the animal, or at its house. Sessions without either wait at the crossroads; "Belongs to" in a helper's panel links it by hand. The hook always exits 0, so it never blocks Claude.

#### What the village cannot do with sessions it did not start

Every Claude Code session shows up as a helper, wherever it runs. But a session you started yourself, in the Claude desktop app or in a terminal of your own, stays there while it runs:

- **It cannot be pulled into a village terminal.** Claude Code has no way to attach to a running session from outside, and the desktop app has no link to open one session. "Switch to the Claude app" brings the app to the front and the panel names the session by its first message, so you can find it.
- **The village cannot type into it.** A task for such a helper is copied for you to paste; only helpers in village terminals get their instructions typed in.
- **Once it has ended, it can.** "Continue last helper" resumes an ended session in a village terminal, where it left off.

## How it is built

Ticket Village is built hexagonally, with DDD bounded contexts for work items, pull requests and helpers. [`docs/architecture.md`](docs/architecture.md) describes how, and [`docs/adr/`](docs/adr/) records the decisions behind it. In short:

```
contract/                 API types shared by server and client
src/shared-kernel/        IssueKey, ProjectId, Clock
src/work/                 Jira issues as work items (domain, application, infrastructure)
src/review/               pull requests through the gh CLI
src/helpers/              Claude Code sessions, task routing, tmux terminals, the desktop app
src/projects/             your private projects from projects.json
src/acceptance/           feature environments and weather on acceptance, read over ssh
src/library/              Claude Code's memory notes as books
src/village/              the read model the page draws
src/interfaces/           HTTP routes and the hook input
src/bootstrap/            config, composition root, server and hook entry points
client/                   the page: API client, state, layout, rendering, modal, terminal dock
resources/                pty-bridge.py, tmux.conf
hooks/session-status.js   stable entry for ~/.claude/settings.json, loads the built hook
public/                   index.html, style.css, the favicon and the app manifest with its icons
```
