# 0032. Epics are flats in a district of their own

- **Status:** Accepted, amended by [0075](0075-the-epic-district-lies-below-the-square.md)
- **Date:** 2026-12-03

## Context

An issue's epic only showed as a line in its details: on the map you could not see which houses belonged together, or how far an epic was. The village is laid out by person: your village, a village per colleague. An epic's stories are often spread over several people, so moving them into one building would empty the villages and take helpers and pull requests away from the person whose work it is.

## Decision

- The person stays leading: a story stays a house in the village of whoever has it, with its helpers and pull requests.
- An epic is an overview, drawn as a flat in an **epic district** on whole rows of plots after the villages. Every epic with at least one story in a house gets one, in the order of its key.
- A flat has a floor per story of the epic, everyone's, from the bottom up as they get done: done first, then back along the board, with the stories still to do on top as scaffolding. A built floor has curtains in the colour of whoever has the story and a stripe in its stage's colour. A crane stands on top while floors are open; the roof goes on when none is left to do.
- At most eight floors; when there are more stories, the ones furthest along drop off first and the label says "+n". The label shows the epic's number and how many of its stories are done.
- Every flat looks its own: the wall, trim, roof (flat, water tank, pitched, antenna, garden), windows, balconies and door come from a hash of the epic's key, so a flat keeps its look between visits.
- Opening a flat lists its floors from the top, with who has each and a button to the house.

## Consequences

- A story is on the map twice: as a house, where the work happens, and as a floor of its epic's flat, which only shows it. Helpers and animals live at the houses only.
- How far an epic is shows at a glance, across people, without changing the villages.
- An epic is only as complete as the issues the village reads: stories outside the sprint board are not on its floors.
- The district makes the map taller by a row of plots for every eighteen epics.
