# 0083. Sugar Town

- **Status:** Accepted
- **Date:** 2026-12-24

## Context

ADRs 0079 to 0081 let a theme draw the village in its own world, with or without the seasons. A fifth theme was asked for: a town of sweets. It is an original world under its own name, not a copy of an existing game.

## Decision

- The fifth other theme is **Sugar Town** (`client/candy.ts`), a world that follows the seasons: frosting with sprinkles on the meadows (pink in spring, mint in summer, caramel in autumn, powdered sugar in winter), biscuit in the villages, liquorice paths, a square of chocolate, gumdrop fields in the pens, a river of lemonade and a wafer quay.
- Issues are gingerbread houses with icing on the edges and a roof of sweets in their type's colour; a sprinkled plot with a lollipop before they start, a piping bag while they are built, an ant with a crumb at a bug, a candy floss stall for a spike and a ribbon round the house in staging.
- Pull requests are gummy animals (the sheep a marshmallow, the turtle under a macaron); helpers are bakers with a bag of sweets for their memory; lamp posts are lollipops. The square's buildings, the farm, the boat, the lighthouse (a candy cane), the booths, the flats (layer cakes), the private buildings, the small things and the decorations have their own.
- Sprinkles tumble over the view now and then; after a deploy a rainbow of sweet ribbons arcs over the island with balloons rising.
- The windows are cream icing in chocolate and pink, and the tune is a music box waltz.

## Consequences

- Nothing changes in how themes work; Sugar Town uses only what ADRs 0079 to 0081 give.
