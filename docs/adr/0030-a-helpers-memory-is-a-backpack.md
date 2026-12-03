# 0030. A helper's memory is a backpack

- **Status:** Accepted
- **Date:** 2026-12-03

## Context

A helper carries its whole conversation along: every step reads all of it again. With a subscription that is not a bill but a limit, and a long session uses it up faster with every step, gets slower, and in the end is squeezed by Claude Code. The moment to start a fresh helper was invisible: nothing in the village showed how full a helper was.

Claude Code writes the usage of every answer into the session's transcript. The tokens an answer read (new, read from the cache and written to it) are the context the helper carries at that moment.

## Decision

- The hook reads the context of the last answer from the transcript when a turn ends (`Stop`, `Notification`), when it already reads the last message, and keeps it on the session (`context`). Other events do not read the transcript, so the hook stays fast.
- The Helpers domain turns it into a backpack against the context window (`memoryOf`, `CONTEXT_WINDOW`, one million tokens by default): none below a quarter, light from a quarter, heavy from half, full from three quarters.
- The helper carries it on the map: a small blue backpack, a bigger yellow one, and a big red one with a bedroll, with sweat drops and a slower walk when it is full. The legend shows the three.
- The helper's box in the details shows the memory as a bar with the tokens. From heavy on it offers a fresh helper: a new one on the same issue or project, with the old one's first message and last answer, after which the old terminal ends. A session in the Claude app is not ended; the page says to close it there.

## Consequences

- You see at a glance which helper to replace, without reading numbers.
- The measure is per answer: a helper shows its backpack after its first finished turn, and it stays as it was while the helper works on a long turn.
- The village does not know your subscription's limits (five hours, a week); the backpack is about one helper, not about your account.
- A model with a smaller window needs `CONTEXT_WINDOW` set, or its backpack stays too light.
