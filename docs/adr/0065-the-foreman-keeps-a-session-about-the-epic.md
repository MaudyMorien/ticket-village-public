# 0065. The foreman keeps a session about the epic

- **Status:** Accepted, amended by [0066](0066-a-bundle-has-a-foreman.md)
- **Date:** 2026-12-14

## Context

The foreman of an epic's flat ([ADR 0050](0050-a-foreman-orders-an-epic.md)) was a one-off question: the order of the open stories. The helper it started belonged to the epic's key, but the flat did not show it afterwards, and it stood on the road like a helper without a house. To keep asking about an epic, such as what can be tested together, you had to find that helper yourself.

## Decision

- A new task `overview` in tasks.json starts a session with the foreman: the helper reads the epic and its stories in Jira, looks up their pull requests, gives a short overview and waits for questions, without changing code or Jira. It may hold `{key}`, `{title}` and `{keys}`, the stories on the floors.
- The flat's details show the foreman's helpers at work with their terminal, or the last ended one with a button to continue it. The order question stays beside it; a question goes to the helper that is already there.
- Helpers of an epic stand beside its flat, next to the foreman, instead of on the road.

## Consequences

- The foreman's box shows as soon as there is an overview task, also for an epic whose stories are all done.
- A `tasks.local.json` without `overview` shows no session button; copy the task from tasks.json.
- Bundles ([ADR 0064](0064-bundles-put-issues-together-in-the-village.md)) have no key, so they get no foreman yet.
