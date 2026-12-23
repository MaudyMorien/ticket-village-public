# 0081. A theme can follow the seasons, and the Japanese village

- **Status:** Accepted
- **Date:** 2026-12-23

## Context

ADR 0080 gave a theme its own world, and a theme with a world had no seasons: it was drawn as in summer all year. A Japanese village lives by its seasons, cherry blossom, green, red maples and snow, so it needs them.

## Decision

- A world can say it follows the seasons (`seasons: true` in `World`). Then the season goes by the date as in the village, `?season=` shows another one, and what falls over the view (blossom, leaves, snow) comes along. The world's tile, wall and terrace get the season; its other drawing reads `currentSeason()`. The legend's ground is a function of the season. Worlds without it stay in summer.
- The third other theme is the **Japanese village** (`client/japan.ts`): grass, raked gravel in the villages, gravel paths with stepping stones, granite flags on the square, rice fields in the pens and a koi pond, all changing with the season. Issues are houses of white plaster and dark wood under a tiled roof in their type's colour, a rope with paper strips before they start, a small shrine with a red gate for a spike and a beetle at a bug. Pull requests are animals of Japan (a shiba, a calico cat, a crane, a raccoon dog, a snow monkey, a black cow, a boar, a deer, a fox) where the village's animal has one; helpers wear a kimono and carry a cloth bundle for a backpack; lamp posts are paper lanterns. The square's buildings, the farm, the boat, the lighthouse (a stone lantern), the booths, the flats (pagodas), the private buildings, the small things and the decorations have their own; roofs and stones get snow in winter. After a deploy cranes circle the island in a golden glow. The windows are paper in black lacquer with gold, and the tune is a koto with a bamboo flute and wind chimes.

## Consequences

- A new world chooses whether it has seasons; with them, it draws each of its things per season itself.
- ADR 0080 stays as it was, except that "a theme with a world has no seasons" now holds only for a world that does not ask for them.
