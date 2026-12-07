# 0045. The mayor puts up issues, and a helper grabs them

- **Status:** Accepted, amended by [0048](0048-a-helper-writes-out-a-new-issue.md)
- **Date:** 2026-12-07

## Context

The village only read Jira. A new piece of work still meant going to Jira to make it, and taking an issue from Up for grabs meant setting yourself as assignee, moving it to In Progress and then sending a helper, in two places. The mayor ([ADR 0044](0044-the-mayor-gathers-what-waits.md)) already is the one place to start from.

## Decision

- **The mayor puts up a new issue.** His panel has a short form: story, bug or spike, a title and an optional description. `POST /api/issues` makes it through the `WorkItemCreator` port of the Work context (`CreateWorkItem`), which the Jira adapter implements:
  - in the first project of `JIRA_PROJECTS`, with the issue type the project offers that the village reads back as that kind (a "Story" before a "Taak");
  - in the active sprint, read from the sprint field of the issues in the open sprints, so it shows up on the next refresh;
  - without an assignee, so it stands in **Up for grabs**. The mayor does not assign: grabbing is a choice of its own.
  - The description is plain text, sent as paragraphs and line breaks of the Atlassian Document Format.
- This is the first thing the village writes to Jira. Assignments stay with you and your helpers; moving a house to its next stage by hand is [ADR 0046](0046-a-house-moves-on-by-hand-behind-its-gate.md).
- **A helper grabs an issue.** A house without a resident has a "Grab it" button. It sends the `grab` task of the task catalog (`tasks.json`, `tasks.local.json`) as a new helper for that issue. Its prompt asks the helper to put the issue on your name in Jira, move it to In Progress and pick it up. The helper does that through its own Jira access, so the village needs no rights for it, and you can change the wording like any other task.
- The details panel keeps what was typed in its fields, and where the cursor was, when it renders again.

## Consequences

- An idea becomes an issue in the sprint without leaving the village, and grabbing it is one click.
- A Jira token that may only read cannot make issues; the mayor then says what Jira answered.
- New issues land in the open sprint. A board without sprints gets them in the backlog, where a sprint query does not see them.
- Grabbing depends on the helper having Jira access (such as the Atlassian connector); without it the helper says so and still picks the issue up.
