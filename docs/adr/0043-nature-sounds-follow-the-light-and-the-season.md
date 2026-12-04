# 0043. Nature sounds follow the light and the season

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

The village has its effects and a quiet tune ([ADR 0018](0018-sound-made-with-web-audio.md)), but the world itself made no sound: day and night, summer and winter sounded the same.

## Decision

- A third switch in the bar, **Nature**, off unless you turn it on and remembered like the others. It is separate from the effects and the tune.
- Once a second, while the tab is in view, the village may make a sound that fits what it shows: birds chirping by day (now and then in winter), crickets in the evening and at night (not in winter), and an owl hooting every half minute or so at night while a helper is still at work. It follows the light over the village, so the part of the day you chose in the bar counts too, and the season of the map.
- Like the rest it is made with Web Audio, without sound files, on its own gain node, and waits for your first click.

## Consequences

- A soft background that tells the time of day and that a helper is working late, without looking.
- Synthesised birds and crickets are simple; they are meant to be quiet and short.
