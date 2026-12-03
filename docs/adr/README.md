# Architecture decision records

Each file records one decision: the context, what we decided and what follows from it. A decision is never edited after it is accepted; a later ADR supersedes it instead. See [ADR 0001](0001-record-architecture-decisions.md) for the format.

| #                                                            | Decision                                                    | Status                                                              |
| ------------------------------------------------------------ | ----------------------------------------------------------- | ------------------------------------------------------------------- |
| [0001](0001-record-architecture-decisions.md)                | Record architecture decisions                               | Accepted                                                            |
| [0002](0002-typescript-with-a-build-step.md)                 | TypeScript with a build step                                | Accepted                                                            |
| [0003](0003-hexagonal-architecture-with-bounded-contexts.md) | Hexagonal architecture with DDD bounded contexts            | Accepted                                                            |
| [0004](0004-context-first-source-layout.md)                  | Source layout by context first, then by layer               | Accepted                                                            |
| [0005](0005-task-routing-in-the-helpers-domain.md)           | Task routing belongs to the helpers domain on the server    | Accepted                                                            |
| [0006](0006-single-package-or-workspaces.md)                 | One package or npm workspaces                               | Accepted                                                            |
| [0007](0007-no-runtime-dependencies.md)                      | No runtime dependencies                                     | Accepted                                                            |
| [0008](0008-helpers-run-in-tmux.md)                          | Helpers run in tmux                                         | Accepted                                                            |
| [0009](0009-claude-code-hook-records-session-state.md)       | A Claude Code hook records session state                    | Accepted                                                            |
| [0010](0010-private-projects-as-a-context.md)                | Private projects are a context of their own                 | Accepted                                                            |
| [0011](0011-acceptance-read-over-ssh.md)                     | Acceptance is read over ssh                                 | Accepted (fog superseded by 0012)                                   |
| [0012](0012-broken-environments-instead-of-fog.md)           | Broken environments instead of fog                          | Accepted                                                            |
| [0013](0013-the-library-reads-claude-code-memory.md)         | The library reads Claude Code's memory                      | Accepted                                                            |
| [0014](0014-done-issues-earn-decorations.md)                 | Done issues earn decorations, remembered in a file          | Accepted                                                            |
| [0015](0015-a-helper-waits-only-when-it-asks.md)             | A helper only waits for you when it asks something          | Accepted                                                            |
| [0016](0016-helpers-link-to-a-pull-request.md)               | A helper links to the pull request in its first message     | Accepted                                                            |
| [0017](0017-the-generator-restarts-docker-environments.md)   | The generator house restarts your docker environments       | Accepted                                                            |
| [0018](0018-sound-made-with-web-audio.md)                    | Sound is made with Web Audio, without sound files           | Accepted                                                            |
| [0019](0019-terminal-replays-without-reports.md)             | Terminal replays leave out the terminal's own answers       | Accepted                                                            |
| [0020](0020-run-as-a-launch-agent.md)                        | The village runs as a macOS LaunchAgent, not in docker      | Accepted                                                            |
| [0021](0021-a-public-copy-is-exported.md)                    | A public copy is exported from the private repository       | Accepted                                                            |
| [0022](0022-every-source-is-optional.md)                     | Every outside source is optional                            | Accepted                                                            |
| [0023](0023-helpers-wait-in-line-for-room.md)                | Helpers wait in line for room                               | Accepted                                                            |
| [0024](0024-pull-requests-live-one-life.md)                  | A pull request animal lives one life: shelter, kennel, farm | Accepted, amended by [0028](0028-a-merged-pr-stays-at-its-house.md) |
| [0025](0025-private-projects-watch-their-live-site.md)       | Private projects watch their live site                      | Accepted                                                            |
| [0026](0026-servers-read-from-oracle-cloud.md)               | Servers are read from Oracle Cloud, read only               | Accepted                                                            |
| [0027](0027-the-village-may-restart-a-server.md)             | The village may restart a server, and nothing else          | Accepted                                                            |
| [0028](0028-a-merged-pr-stays-at-its-house.md)               | A merged pull request stays at its house                    | Accepted                                                            |
