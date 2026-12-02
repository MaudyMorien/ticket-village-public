# 0015. A helper only waits for you when it asks something

- **Status:** Accepted
- **Date:** 2026-12-01 (recorded on 2026-12-02)

## Context

The lamp post blinks orange and the chime plays when a helper waits for you. At first every finished turn (the `Stop` hook) and every notification counted as waiting. Most turns end with "done, here is what I changed", and Claude Code sends a reminder notification after a while of nothing happening, so lamps blinked all day and the signal meant nothing.

## Decision

The helper state machine in the Helpers domain decides:

- A finished turn is `waiting` only when the helper's last paragraph is a question; otherwise it is `idle`. The last message comes from the session transcript.
- A notification is `waiting` when it asks for something (a permission), and is ignored when it is the "waiting for your input" reminder.
- The reason is kept (`waitingReason`), so the panel can say why the helper waits.

## Consequences

- An orange lamp and the chime mean that you are actually needed.
- A helper that finishes without a question is idle; you see it is done, but nothing nags you.
- The rule is a heuristic on text: a question phrased as a statement is missed, and a rhetorical question still blinks.
