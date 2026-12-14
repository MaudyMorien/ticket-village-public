# 0064. Bundles put issues together in the village

- **Status:** Accepted
- **Date:** 2026-12-14

## Context

Issues that belong together, such as the ones to test at once, are not always under one epic, and making an epic or a label changes Jira for the whole team. A search on the title misses issues that do not name the subject.

## Decision

- A bundle is a name with issue keys, made in the village: the details of a house tick it into a bundle or start a new one. Bundles are kept in `state/bundles.json` by `BundleIssues` in the work context, never in Jira.
- `GET /api/bundles` lists them; `POST /api/bundles { name, key, in }` puts an issue in or takes it out, only from the village. Names match whatever their case; a bundle without issues is gone.
- A picker in the bar shows one bundle on the map: its houses get a pennant and a marked label, the other labels fade, and a card floating over the top left of the map lists its issues, furthest along first, with their Jira status and blockers. A click on one opens its house or flat.

## Consequences

- A bundle lives in one village: a colleague does not see it, and it is lost with `state/`.
- An issue that leaves the sprint stays in its bundle and is listed as not in the sprint.
- Issues on the floors of an epic flat are listed and mark their flat, but are ticked into a bundle from a house only.
