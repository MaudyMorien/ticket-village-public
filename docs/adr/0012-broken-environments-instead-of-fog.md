# 0012. Broken environments instead of fog

- **Status:** Accepted
- **Date:** 2026-12-01
- **Supersedes:** the fog in [ADR 0011](0011-acceptance-read-over-ssh.md)

## Context

ADR 0011 drew fog over the acc island when no message consumer runs on acceptance. But consumers are off there by default, and most issues do not need them. Fog was therefore the normal state, and a warning that is always on warns of nothing. What does tell you something is an environment that answers with a server error.

## Decision

- The island has no fog. The number of running consumers stays, as plain information in a booth's details.
- The server asks the front page of each of your environments (the addresses from `ACC_APPS`) for its status, without following redirects. A 5xx makes the booth smoke and puts a red sign on it. A redirect, such as to the login page, counts as up.
- No answer within 20 seconds is shown in the details only: the first request after a deploy often takes that long while caches warm up, and an alarm after every deploy would be noise.
- The checks run in the background, four at a time, and are kept for two minutes; the village never waits for them, so the first look after a start says "checking".
- The storm for a nearly full Redis stays: that one breaks every environment.

## Consequences

- The island only looks alarming when something really is broken.
- Only the front page is checked; a page deeper in that fails is not seen.
- Whether an issue needs consumers is up to you; the village does not know.
