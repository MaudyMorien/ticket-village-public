# 0079. Themes draw the village in another world

- **Status:** Accepted, amended by [0080](0080-a-theme-brings-its-own-world-and-the-underwater-city.md)
- **Date:** 2026-12-22

## Context

The village is one look: houses, pets and grass. The same map could just as well be another world, as long as everything stays where it is and does what it does.

## Decision

- A **theme** only draws differently. It replaces drawing functions of `client/sprites.ts` by name, in the same box with the same arguments; what it does not replace is drawn as in the village. Layout, clicks, panels and the server do not know about themes.
- `client/theme.ts` holds the themes and `D`: the village's drawing functions with the chosen theme's on top. The renderer and the legend draw through `D`; the ground in `map.ts` asks the theme for its tiles, walls, fence posts and trees.
- The first other theme is the **space station** (`client/space.ts`): regolith with craters, metal corridors for the roads, deck plates on the square and stars for the sea. Issues are modules with a dome on a landing pad, frames with a crane in progress and spikes a survey lander; pull requests are little robots, their kennels charging pods; helpers are astronauts and lamp posts light masts. The square's buildings are station modules (the control tower keeps the real time), the barn a hangar, the boat a shuttle, the lighthouse a beacon on an asteroid, the rainbow after a deploy shooting stars, the stars in open space twinkle, the flats towers of modules and the booths supply stands. The private buildings become a solar tower, a fabrication bay, a biodome, an observatory and a radio dish; the mayor, the postman, the foremen and the site managers are astronauts too, and the librarian's portrait wears a headset. A few small signs (crates, the snail, bunting, flags) are drawn as in the village.
- The button _Theme_ in the bar goes to the next theme and keeps the choice; `?theme=space` in the address shows one without keeping it. The page reloads to draw it.

## Consequences

- A new world is a file of drawing functions and a line in `THEMES`; it can be filled in piece by piece.
- The space station has no seasons: it is always drawn as in summer, so no snow, blossom or leaves fall and nothing gets snow on it. What the seasons mean (the crystals, the decorations by when they were merged) stays the same.
- A theme function must keep to the size of the one it replaces, or it overlaps its neighbours.
