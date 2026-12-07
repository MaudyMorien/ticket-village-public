# 0051. Floors show what blocks them

- **Status:** Accepted
- **Date:** 2026-12-07

## Context

The foreman puts the order of an epic in Jira as _blocks_ and _relates to_ links ([ADR 0050](0050-a-foreman-orders-an-epic.md)), and colleagues set them by hand too. The village did not read them, so a flat showed every open floor as free to build, also one that waits for another story.

## Decision

- The Jira adapter also reads `issuelinks`. Read from an issue, the other one is `outwardIssue` when this issue does the outward thing to it (_blocks_) and `inwardIssue` when this issue gets the inward one (_is blocked by_). The link type is known by its name or outward words: _block_ or _relat_.
- A work item carries `blockedBy` (only blockers that are not done: a done blocker no longer blocks), `blocks` and `relates`, as issue keys. They go to the page with the issue, and on to the floors of its epic's flat.
- A floor that is blocked and not done gets a **red and white barrier** across it, on the scaffold too.
- The flat's panel says per floor which issues block it, which it blocks and which it relates to; a house's panel says so under _Links_.

## Consequences

- An epic shows at a glance which stories wait for another, and the foreman's order stays visible after he is done.
- Blockers outside the sprint count too: Jira gives their status with the link.
- Other link types (duplicates, clones, causes) are not shown.
