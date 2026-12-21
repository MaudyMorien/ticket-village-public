# 0073. A label group is a flat with a foreman

- **Status:** Accepted
- **Date:** 2026-12-21

## Context

Some work shares a Jira label but no epic, such as a batch of findings labelled `security`. It sits in a future sprint, so the village did not show it, and it has no order or links. A bundle ([ADR 0064](0064-bundles-put-issues-together-in-the-village.md)) is made by hand and lives only in the village; the epic foreman ([ADR 0050](0050-a-foreman-orders-an-epic.md)) needs an epic.

## Decision

- `JIRA_LABEL_GROUPS` names labels to follow. For each, the Jira source reads every issue with the label in `JIRA_PROJECTS`, in or out of a sprint, next to the sprint query.
- Each label group with an issue gets a flat in the epic district after the epics, with its label on the sign. Its floors hold the first open issues from the bottom up, on top of the last ones done.
- The order is kept in `state/label-orders.json`. A helper sets it with `POST /api/labels/:label/order` and `{ keys }`, from the village's own origin; an empty list forgets it. Issues not in the order follow by key.
- The flat has a foreman: a helper whose first message starts with `[label: name]` belongs to the label and to none of the issues it names, as with a bundle ([ADR 0066](0066-a-bundle-has-a-foreman.md)). The `label` task asks for groups per repository, one order and links, without epics; once you agree, it adds the links in Jira and sets the order in the village.

## Consequences

- Labelled work is visible before it is planned into a sprint.
- The order lives in the village, not in the Jira backlog rank; the links are in Jira for everyone.
