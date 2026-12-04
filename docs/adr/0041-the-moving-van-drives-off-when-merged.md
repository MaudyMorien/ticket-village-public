# 0041. The moving van drives off when the pull request is merged

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

With [ADR 0033](0033-the-deploy-label-parks-a-moving-van.md) and [ADR 0040](0040-the-moving-van-waits-on-staging-too.md) the van simply vanished when its pull request was merged. A merge is the moment the van was waiting for, so it deserves to be seen.

## Decision

- When a house loses its van because one of its pull requests is now merged, the van closes its back doors, starts its engine and drives off down the street, faster and faster, fading out after seven seconds. A van that goes for another reason (the issue moved to Done, the label was removed) just disappears, as before.
- The page remembers which houses had a van (`vansParked` in the browser's storage), so a merge that happened while the village was closed still makes the van drive off once when you open it. It is drawn by the client only; the server is not involved.
- With reduced motion the van just disappears.

## Consequences

- Merging in GitHub gets a small celebration in the village within a refresh of the world.
- On another browser or computer the remembered vans differ, so a departure may play there again or not at all.
