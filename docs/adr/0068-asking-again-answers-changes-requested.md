# 0068. Asking again answers "changes requested"

- **Status:** Accepted
- **Date:** 2026-12-14

## Context

A pull request of yours with "changes requested" makes its pet sick. Once you made the changes and asked the reviewer again, GitHub's review decision still says "changes requested" until that reviewer reviews once more. The village kept the pet sick while the work was already back with the reviewer.

## Decision

- When everyone whose latest review asks for changes is asked to review again, the pull request counts as waiting for review, not as changes requested. GitHub drops the review of someone asked again from the latest reviews, so this reads: someone is asked to review, and no latest review of someone not asked again asks for changes. Bots and your own reviews do not count, as for the reviewers ([ADR 0055](0055-the-shelter-goes-by-when-your-review-was-asked.md)).
- While one of them is not asked again, it stays changes requested.

## Consequences

- The pet shows waiting right after you ask again, and gets sick again only when a reviewer asks for changes once more.
- A failing check or a conflict still comes first, as before.
