# 0050. A foreman orders an epic

- **Status:** Accepted, amended by [0051](0051-floors-show-what-blocks-them.md) and [0065](0065-the-foreman-keeps-a-session-about-the-epic.md)
- **Date:** 2026-12-07

## Context

An epic is a flat in the epic district, a floor per story ([ADR 0032](0032-epics-are-flats-in-a-district.md)). The flat shows how far the stories are, not in which order the open ones are best built: which story lays the ground for another, which ones block each other. That takes reading the stories and the code.

## Decision

- An epic with work left has a **foreman** beside its flat: a yellow helmet, an orange vest and a roll of plans. A flat whose stories are all done has none.
- The flat's panel offers **Ask the foreman for the order**. It sends the `epic` task of the task catalog (`tasks.json`, `tasks.local.json`) to the helper of the epic, or a new one, like any task of a work item.
- The prompt asks the helper to read the epic and its stories in Jira (description, status, links such as _blocks_ and _relates to_, comments), to look in the code at what builds on what, and to propose an order for the open stories with a reason for each and the one to pick up first, and the links between them: _blocks_ where one story has to be done before another can start, _relates to_ where they touch without an order. It changes no code and nothing in Jira until you agree; then it adds the links that are not there yet and puts the order on the epic as a comment, for the team to see.
- Without an `epic` task the panel has no foreman's button; he still stands there.

## Consequences

- The order of an epic is one click from its flat, with reasons, and ends up in Jira where colleagues see it: as a comment, and as blocks and relates-to links on the stories themselves.
- The village does not keep the order itself: it lives in the comment on the epic. Showing which floor blocks which, from Jira's issue links, is left for later.
