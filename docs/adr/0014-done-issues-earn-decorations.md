# 0014. Done issues earn decorations, remembered in a file

- **Status:** Accepted
- **Date:** 2026-12-01 (recorded on 2026-12-02)

## Context

The village rewards finished work with a seasonal decoration on the square. The first version counted merged pull requests, but research issues and spikes usually end without one, so a good week of research left the square empty. Jira also forgets: once the sprint closes, its issues no longer come back from the board query, so a decoration that is only computed from the current sprint would disappear.

## Decision

An issue of yours that reaches a done status earns the decoration, not a merged pull request. The moment it counts from is when Jira says the status moved to the done category (`statuscategorychangedate`), or its last update when Jira does not say.

`GetVillage` hands every done issue of yours it sees to a `DecorationStore` port. The `FileDecorationStore` adapter keeps them in `state/done-issues.json`, adds the ones it did not know yet and only writes when there is a new one. The page shows this season's decorations around the square; older seasons become crystals in the crystal museum, sized by how many issues went to done in them.

## Consequences

- Research counts as much as code.
- Decorations survive the end of a sprint and a restart; `state/` is the village's memory, so deleting it starts the square over.
- The village only sees an issue go to done while it runs or while the issue is still in the sprint query; one finished and closed while the village was off for a whole sprint is missed.
