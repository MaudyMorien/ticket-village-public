# 0034. Merged farm animals sleep in the barn

- **Status:** Accepted
- **Date:** 2026-12-03

## Context

[ADR 0029](0029-pets-at-home-farm-for-reviews.md) puts your pull requests without a house on the map on the farm, open ones and ones merged this sprint alike. The merged ones need nothing from you, yet they took up the field next to the open ones. And there was no place to see everything you merged in a sprint: merged pull requests with a house graze there, the others on the farm.

## Decision

- Your merged pull requests without a house go into the **barn** on the farm. The field keeps the open ones.
- Merged pull requests with a house still graze at it ([ADR 0028](0028-a-merged-pr-stays-at-its-house.md)).
- The barn can be opened: it lists all your pull requests merged in the active sprint, the newest first, the ones at a house too, with the day they were merged, their issue and a link. Its label says how many.

## Consequences

- The farm shows what is still open; what is done is out of the way but one click from an overview of the sprint.
- The barn empties when a new sprint starts, like the merged animals did before.
