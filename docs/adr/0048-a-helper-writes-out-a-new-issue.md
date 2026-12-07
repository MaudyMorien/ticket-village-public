# 0048. A helper writes out a new issue

- **Status:** Accepted
- **Date:** 2026-12-07

## Context

The mayor puts up a new issue with what you typed ([ADR 0045](0045-the-mayor-puts-up-issues-and-a-helper-grabs-them.md)). That is often a line or two, while a good issue tells the context, what should change and why, and how you know it is done. Working that out means looking in the code, which a helper can do.

## Decision

- The mayor's form gets a second way: **Write it out with a helper**, next to _Put it up as it is_ (the direct way of ADR 0045, unchanged).
- It sends the `draft` task of the task catalog (`tasks.json`, `tasks.local.json`) to a new helper, with the type, the title and what you wrote filled in. A title or a description is enough.
- The prompt asks the helper to find out in the code what the idea is about and where it belongs, write it out with context, the change and acceptance criteria in the style of the project's other issues, show you the draft, and make the issue only when you agree: in the project and active sprint of the sprint issues, without an assignee, so it stands in Up for grabs.
- The helper makes the issue through its own Jira access, not through the village: you decide in its terminal, and the village sees the new house on its next read.
- The helper starts without a work item; it belongs to the issue once its branch or your next instruction names it.
- Without a `draft` task the form keeps only the direct way.

## Consequences

- An idea of a line becomes an issue that a colleague can pick up, after you read it once.
- Two ways to make an issue: the direct one is quick and needs no helper, the written one needs a helper with Jira access and a moment of your attention.
- Where the issue lands (project, sprint, no assignee) is written in the prompt, not enforced by the village.
