# 0080. A theme brings its own world, and the underwater city

- **Status:** Accepted, amended by [0081](0081-a-theme-can-follow-the-seasons-and-the-japanese-village.md)
- **Date:** 2026-12-22

## Context

ADR 0079 added themes with one other world, the space station. Its ground, page colours, terminal colours and tune were picked with `theme === 'space'` checks in several files. A second world would mean a second check in each of them.

## Decision

- Besides its sprites, a theme can bring a **world** (`World` in `client/theme.ts`): its tile drawing, walls, fence posts and rail colour, bales, trough, benches, tubs and terrace, the fill around the map, the ground in the legend, the lighthouse's name, the terminals' colours and an optional **overlay** drawn over the whole view under the night. The village has no world and draws its own ground, with the seasons; a theme with a world has no seasons. The renderer, the map, the legend, the labels and the dock ask `world` instead of naming a theme.
- The page's windows and terminals follow the theme in CSS under `:root[data-world]`; each theme has its own tune in `client/sound.ts`.
- The bar picks the theme from a **drop-down** instead of a button that goes to the next one.
- The second other theme is the **underwater city** (`client/sea.ts`): blue-green sand with ripples, shells and starfish, paths of flat stones, a mosaic on the square, sea grass in the pens and the deep with rising bubbles for the sea, with a wash of water and slow shafts of light over it all. Issues are stone houses under a shell roof in their type's colour, a ring of stones with a buoy before they start, a diving bell for a spike and a crab at a bug; pull requests are sea creatures, their kennels grottos; helpers are divers with an air tank for a backpack; lamp posts are kelp holding a pearl. The square's buildings, the barn (an upturned boat), the boat (a submarine), the lighthouse, the booths, the flats, the private buildings, the small things and the decorations all have their own; the rainbow after a deploy is sun breaking through with a school of fish. The windows are panels of sea-green copper and the tune is a slow waltz with bubbles and a whale far off.

## Consequences

- A new world is a file of drawing functions, a line in `THEMES` with its sprites and world, a CSS block and, if it wants, a tune.
- ADR 0079 stays as it was for what a theme is; this amends how a theme's ground and page reach the rest of the code, and replaces its _Theme_ button.
