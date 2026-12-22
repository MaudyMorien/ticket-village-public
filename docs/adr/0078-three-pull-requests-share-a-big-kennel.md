# 0078. Three pull requests share a big kennel

- **Status:** Accepted
- **Date:** 2026-12-22

## Context

A house had room for two kennels ([ADR 0028](0028-a-merged-pr-stays-at-its-house.md)). An issue split into three pull requests sent the third to the farm, as if it had no house. A kennel each for more would not fit between the lamp post and the next house, and would be hard to tell apart.

## Decision

- Every open pull request of yours goes to its house. Three or more share one **big kennel** of two storeys, where the two kennels stand.
- The one that needs you most stands in front of it (sick, restless, hungry, chatty, asleep, in that order); the next two look out of its doors. With more than three, a small plus sign hangs on its roof.
- Only the one in front can be clicked; the house's panel lists them all, as before.
- A merged one still only stays at its house while one of the two kennels is free; otherwise it sleeps in the barn ([ADR 0034](0034-merged-farm-animals-sleep-in-the-barn.md)).

## Consequences

- A pull request with a house no longer ends up on the farm because its issue has many.
- Moods of the ones in the doors are not shown on the map; the one in front shows the most urgent.
