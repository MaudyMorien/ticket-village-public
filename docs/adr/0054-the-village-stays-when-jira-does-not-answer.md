# 0054. The village stays when Jira does not answer

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

On 2026-12-10 Jira answered 503 to most requests for a while. Every read that failed gave an empty village: all houses gone, as if your work had disappeared, while only Jira was away. The error itself was an HTML error page cut off at 160 characters.

## Decision

- `GetVillage` keeps the last sprint Jira gave, in memory. When a later read fails, the houses, decorations and acc island are drawn from that sprint, and `world.jira` says what went wrong and how long ago it was read, with `stale: true`.
- The bar then shows **Jira does not answer** instead of _Jira problem_; a click shows the error and the age.
- Before the first good read since the server started there is nothing to keep, and the village stays empty with the error, as before.
- An error page in HTML is left out of the message: only the status and the path are said.

## Consequences

- An outage no longer looks like lost work. What you see can be out of date, and the bar says so.
- Actions on a kept house (moving it, a comment) still go to Jira, and fail with Jira's answer while it is away.
