# 0075. The epic district lies below the square

- **Status:** Accepted
- **Date:** 2026-12-21

## Context

The epic district stood on whole rows after all the villages ([ADR 0032](0032-epics-are-flats-in-a-district.md)), at the bottom of the map. It holds the flats, label groups and site huts you look at often, more often than your colleagues' villages, so it took scrolling every time.

## Decision

- The epic district takes the whole plot rows right below the hub row with the pens and the square. Your own villages keep the top row; the villages that do not fit there follow below the district.
- Slots of the district's last row that hold no flat or hut grow into woods, as before.

## Consequences

- The district is in view next to your own village and the square.
- Your colleagues' villages move down by the rows the district takes.
