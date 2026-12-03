# 0031. A full helper hands over to a fresh one

- **Status:** Accepted
- **Date:** 2026-12-03

## Context

[ADR 0030](0030-a-helpers-memory-is-a-backpack.md) shows how full a helper's memory is and offers a fresh helper from heavy on. That fresh helper only got the old one's first message and last answer, which is often not what it needs: the old helper knows best what is done and what is next. And you had to notice the backpack and press the button yourself.

## Decision

- A helper in a village terminal hands over: the server types a short request into its terminal to write a handover of at most 150 words (done, open, branch, files, next step). When that turn ends, a fresh helper starts in the same folder with the old one's first message and the handover, and the old terminal ends. The `HandOver` use case in the Helpers context does this; a timer on the server checks every five seconds.
- The button in the helper's box (`POST /api/sessions/:id/handover`) asks for it. While the helper writes, its box says so.
- With `AUTO_HANDOVER` set, a helper whose backpack is heavy (half its memory) hands over by itself as soon as it finishes a turn. Not only when it is full: by then every step re-reads three quarters of a million tokens, the handover itself is its most expensive turn, a long turn can run far past the line before it is checked, and a model remembers the start of a very long conversation less well. It is off by default, because the server then types into a terminal without you pressing anything.
- A helper in the Claude app cannot be typed into: there the button still starts a fresh helper with the first message and last answer, and you close the old session in the app.
- A handover that is not written within twenty minutes is given up; the old helper is left alone and can be asked again.

## Consequences

- The fresh helper starts with what the old one knew, in its own words, instead of a guess from its last answer.
- The village now types into a helper's terminal on its own. It only does that from a heavy backpack on, once per helper, and only when it is idle, so it never interrupts a turn.
- A handover costs one more turn of the old helper, at half its memory, after which the fresh one starts cheap again.
- Pending handovers live in the server's memory: a restart forgets them, and the old helper simply stays.
