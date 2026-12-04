# 0038. A party on the square at the end of the sprint

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

The end of a sprint went by unnoticed in the village. The tracker already tells when the active sprint started and when it ends (`World.sprint`), so the village can mark it without anything new from the server.

## Decision

- **When.** The party is on the sprint's last workday: the day of `end`, counted from twelve hours before it so that a sprint ending on Monday morning was finished on Friday, and stepping back over the weekend. It starts at three in the afternoon, so it is seen before the working day ends, and lasts until midnight (or `end`, when that comes first). The clean-up is on the first day of the new sprint, from its `start` until three in the afternoon, on workdays only. The rule is a plain function in the client (`client/festivity.ts`), as the village only draws it.
- **What.** On the party day two poles stand in the top corners of the square, with bunting and paper lanterns from them to the clock tower (the lanterns glow at night), and fireworks burst over the square. During the clean-up confetti lies on the cobbles, less and less of it as the afternoon nears, and someone sweeps it up.
- With reduced motion the bunting and the sweeper stand still and there are no fireworks.

## Consequences

- It needs no setting: with a sprint in Jira it just happens, and without one nothing does.
- The day depends on the sprint's end date in Jira; a sprint closed early or late moves the party with it, and a sprint that is closed before its last day misses it.
