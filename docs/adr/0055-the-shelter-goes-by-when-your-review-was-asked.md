# 0055. The shelter goes by when your review was asked

- **Status:** Accepted, amended by [0062](0062-github-is-read-in-one-call.md), [0070](0070-only-a-review-asked-of-you-by-name-waits-in-the-shelter.md)
- **Date:** 2026-12-10

## Context

The shelter gave the first kennel to the pull request opened first. A pull request that stood as a draft for weeks, or was opened long before you were asked, then took a front kennel, while one you were asked to review days ago stood further back. What matters to you is how long it has waited for you.

## Decision

- For a pull request waiting for your review, the GitHub source also reads its timeline (`gh api graphql`, one search per repository): the last `ReviewRequestedEvent` to you by name, or else the last to a team. `gh pr list` does not give that time.
- It goes to the page as `askedAt`. The shelter first gives kennels to the pull requests with an `askedAt`, by it. Then come the ones without: those you reviewed that now wait for their author, by opening time. Leaving animals stay last.
- A timeline that cannot be read is no error: those pull requests go with the ones without an `askedAt`.

## Consequences

- The first kennel, top left, is the one that has waited for you longest; a review asked again moves to the back of the ones waiting for you, and one you reviewed moves behind all of them.
- One more `gh` call per repository with pull requests waiting for you, every time the village reads GitHub.
