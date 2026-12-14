# 0067. A bundle has a site hut in the epic district

- **Status:** Accepted
- **Date:** 2026-12-14

## Context

A bundle's foreman ([ADR 0066](0066-a-bundle-has-a-foreman.md)) stood by the first house of the bundle while it was shown, among unrelated houses, and looked like the foreman of an epic's flat. His helper walked to him in a straight line across the map.

## Decision

- Every bundle gets a site hut in the epic district, after the flats, with its site manager in front: a white helmet, a blue jacket and a clipboard. The hut stands whether the bundle is shown or not; the shown one flies a pennant.
- A click on the hut shows the bundle's issues and the site manager's session: open its terminal, continue the last one, or start one with the `bundle` task.
- The bundle's helpers stand beside its hut. Helpers of a flat or a hut walk down the main road and along the district's road, as helpers walk to a house.
- The map is laid out again when a bundle is made or emptied.

## Consequences

- Bundles take room in the epic district: six huts and flats per plot, so many bundles add a row of plots.
- The bundle's card above the map keeps its buttons for the site manager too.
