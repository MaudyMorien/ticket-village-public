# 0023. Helpers wait in line for room

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

The village makes starting a helper one click, so it is easy to start many at once. On a 16 GB Mac where docker already takes half the memory, five helpers that each ran tests, builds and docker commands at the same time made the computer swap until everything froze. A helper itself is a few hundred megabytes; the work it starts is what costs. Nothing in the village knew or said how busy the computer was.

## Decision

New helpers only start when there is room; otherwise they wait in line.

- **The rule** lives in the Helpers domain (`start-room.ts`): a helper may start while fewer than `MAX_WORKING_HELPERS` (default 3, 0 for no limit) are at work and at least `MIN_FREE_MEMORY` percent (default 15, 0 to never look) of memory is free. At work means a running session in the `working` state, in a village terminal or in the desktop app, plus a village terminal that started less than two minutes ago and has not reported in yet. Idle helpers and helpers waiting for you do not count.
- **Free memory** comes from a new `MemoryGauge` port. The `SystemMemoryGauge` adapter reads `kern.memorystatus_level` on macOS, the percentage macOS uses for memory pressure (free pages alone say little, because macOS fills memory with cache); MemAvailable on Linux; Node's free memory elsewhere.
- **The line** is the `StartQueue` application service, behind which `StartHelper` and `ContinueHelper` now start helpers (`HelperStarter`). It is first come, first served: once someone waits, a new helper waits behind it. Every five seconds the server tries to start the first in line, one per try, so starts are spread out and memory can settle in between.
- `SendTask` and `POST /api/terminals` can answer that a helper is queued; `GET /api/sessions` lists the line and the room, and `POST /api/queue/:id/cancel` takes a helper out of it. The page shows a chip with free memory and helpers at work, one with who waits, and the house of a waiting helper says so with a cancel button.

## Consequences

- Starting many helpers no longer freezes the computer; they take turns.
- A task typed into a helper that already runs is not held back: the helper exists, and refusing what you type would be stranger than the load it adds.
- The line lives in memory. A restart of the village forgets who waited; you send them again.
- Memory taken by other programs (a browser, docker itself) also holds new helpers back, which is the point, but it can mean a helper waits while the village's own helpers are idle. The chip says why.
- The limits are guesses that suit a 16 GB machine with docker; a bigger machine can raise them in `.env`.
