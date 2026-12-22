# 0028. A merged pull request stays at its house

- **Status:** Accepted, amended by [0029](0029-pets-at-home-farm-for-reviews.md): merged ones without a house are farm animals on the farm, with your strays; and by [0078](0078-three-pull-requests-share-a-big-kennel.md): three or more open ones share a big kennel
- **Date:** 2026-12-03

## Context

ADR 0024 sent your pull requests merged this sprint to the farm. Their issues usually still stand in your village as Done houses, so the village said "finished" twice, in two places that had nothing to do with each other: an empty Done house in your street, and an animal on the farm without its house.

## Decision

A pull request of yours merged this sprint stays at the house of its issue or the building of its project when that is in the village. It grazes in front of its kennel there. Only merged pull requests whose house is not in the village go to the farm, next to the strays.

- The Village domain does not change: `placeOf` still says `farm` for a merged pull request; the page decides that the farm is at its house when it can, as it already decided for strays.
- Open pull requests go first, so a merged one never takes one of the two kennels of a house from an open one; a merged one that does not fit goes to the farm.
- A merged animal at its house gets no cobweb: it is done, not forgotten.

## Consequences

- A Done house shows what was merged for it, and the farm is small: strays and the odd merged pull request of an issue that left the village.
- When a Done house leaves the village (a new sprint, or too many houses), its merged animal moves to the farm until the sprint ends.
