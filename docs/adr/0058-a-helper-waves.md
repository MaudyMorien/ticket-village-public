# 0058. A helper waves

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

A helper you were done with vanished on the spot, which read as a glitch rather than as done. A waiting helper only had its bubble, the same for one that just stopped as for one that waited for half an hour.

## Decision

- The person sprite gets a waving pose: the right arm up, in two frames.
- A waiting helper waves for about a second now and then: every eight seconds, every five after a minute, every three after five minutes, counted from the last change of its session. Each helper has its own moment, so they do not wave in step.
- A helper that leaves the village is kept by the page as a **leaver**: it waves for 1.4 seconds, then walks back the way it came, through the gate to the crossroads, and is gone. A leaver is only drawn; it cannot be clicked and counts nowhere.
- With reduced motion on, neither happens: a helper does not wave, and one that is done is gone at once.

## Consequences

- A helper that waits long is easier to spot.
- Closing a helper looks like a goodbye. The server and tmux are done with it at once; only the page plays the walk.
