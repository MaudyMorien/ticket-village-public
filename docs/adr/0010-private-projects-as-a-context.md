# 0010. Private projects are a context of their own

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

Besides the sprint, you work on side projects such as Ticket Village itself or MTG-Oracle with a friend. They have no Jira issues, so there is no issue key to tie a helper, a pull request and a house together. You still want to see them in the village, send helpers there and see their pull requests.

## Decision

Private projects are a fourth bounded context, **Projects**, listed in a git-ignored `projects.json`: a name, a folder, an optional GitHub repository, a building, a pet and the people you share it with.

- A `ProjectId` joins `IssueKey` in the shared kernel: it is what ties things together for a project.
- A helper belongs to a project when it runs in the project's folder, or when you chose the project by hand. A project wins over an issue key, so a helper is in one place only. The Helpers context sees projects only through its `ProjectDirectory` port, filled in by the bootstrap.
- The task router matches on the project instead of the key; a new helper starts in the project's folder. Tasks are in your own words, because there is no issue to fill into a template.
- The repositories of projects are added to the ones the Review context reads; their pull requests live next to the project's building.
- The village read model draws the projects as buildings in a private village of their own, right after yours.

## Consequences

- A session started anywhere in a project's folder shows up at the project without any extra step.
- `projects.json` is read on every use (also by the hook), so changes show without a restart; it is small, so this stays fast.
- The session files and terminals carry a `project` next to the `key`; files from before this change are read as having none.
