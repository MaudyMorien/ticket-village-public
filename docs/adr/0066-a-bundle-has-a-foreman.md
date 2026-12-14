# 0066. A bundle has a foreman

- **Status:** Accepted, amended by [0067](0067-a-bundle-has-a-site-hut-in-the-epic-district.md)
- **Date:** 2026-12-14

## Context

An epic's flat has a foreman with a session to ask about the epic ([ADR 0065](0065-the-foreman-keeps-a-session-about-the-epic.md)). A bundle ([ADR 0064](0064-bundles-put-issues-together-in-the-village.md)) has no key, and a helper belongs to an issue, a project or a pull request, so a session about a bundle could not be found again. Its first message names the bundle's issues, so it would even belong to the first of them.

## Decision

- A helper started for a bundle gets `[bundle: name]` before its first message. The village reads the bundle from that mark, as it reads a pull request from a link ([ADR 0055](0055-the-shelter-goes-by-when-your-review-was-asked.md)): the session belongs to the bundle and to none of the issues it names. A link you make by hand takes it away from the bundle.
- `POST /api/tasks/send` takes a `bundle`; the task router sends it to the bundle's foreman only, and a bundle's foreman gets no tasks for an issue.
- A new task `bundle` in tasks.json starts the session: the helper reads the issues and their pull requests, says per issue where it stands and whether they can be tested together, and waits for questions without changing code or Jira. It may hold `{title}`, the bundle's name, and `{keys}`.
- The bundle's card shows the foreman at work with his terminal, the last session to continue, or the button to start one. On the map the foreman stands by the bundle's first house while the bundle is shown, and its helpers stand beside him.

## Consequences

- A second click before the new helper reported in can start a second foreman: until then its terminal does not know the bundle.
- Renaming a bundle is not possible, so a foreman keeps the name he was started with.
