# 0070. Only a review asked of you by name waits in the shelter

- **Status:** Accepted
- **Date:** 2026-12-16

## Context

The shelter held every open pull request GitHub counts as waiting for your review (`review-requested:@me`). That includes requests to a team you are in. Authors ask the whole reviewer team as well as one or two people by name, so most of the shelter was not yours to pick up, and you reviewed pull requests that others were asked for.

## Decision

- Pull requests waiting for your review are searched with `user-review-requested:@me`: only those where you are asked by name.
- A request to a team only does not show in the village. One you reviewed anyway still shows while it waits for its author or leaves, as before.
- When your review was asked ([ADR 0055](0055-the-shelter-goes-by-when-your-review-was-asked.md)) is still read from the timeline, now only for requests by name.

## Consequences

- The shelter, the review request chip and the mayor list only what is asked of you.
- A team request you would want to pick up yourself has to be found on GitHub.
