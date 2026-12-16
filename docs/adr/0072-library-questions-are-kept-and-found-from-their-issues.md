# 0072. Library questions are kept and found from their issues

- **Status:** Accepted
- **Date:** 2026-12-16

## Context

A question asked at the library ([ADR 0071](0071-a-session-about-a-topic-starts-at-the-library.md)) is often about an older issue that gets new questions later. The library offered the last three ended sessions to continue, but an ended session without a key or project was not kept at all, so none showed up; a bundle's foreman ([ADR 0066](0066-a-bundle-has-a-foreman.md)) had the same gap.

## Decision

- A session is a library session by the mark in its first message, read again on every event. Before, the session's start, which comes before any message, already recorded "not from the library", so the mark was missed and the helper walked to the first issue it named. A session recorded that way counts as one from the library by its first message.
- An ended session is kept in the history when it has a key, a project, a bundle or comes from the library, for 30 days as before.
- A library session remembers the issue keys in capitals that its first message names (`mentions`), read from the whole message, not from the shortened first prompt.
- The library shows the running sessions and, folded away, the last ten ended ones, each with its question, the issues it names and when.
- A house shows "Asked about at the library" with every running or kept library session that names its issue, to open or continue.

## Consequences

- A question about an old issue is found again from the issue's house, or by its key in the library.
- After 30 days a session is gone from the village, as Claude Code's own transcripts may be too.
