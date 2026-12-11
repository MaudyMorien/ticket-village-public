# 0063. The village reads less when nobody looks or GitHub is down

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

The page reads the world every minute, also in a tab nobody looks at, and every read asks Jira and GitHub. When the one GitHub call fails, the repositories are read one by one, which fail too when GitHub is down ([ADR 0062](0062-github-is-read-in-one-call.md)), and then the yard empties.

## Decision

- A hidden tab reads the world every five minutes instead of every minute. Coming back to the tab reads it at once when the last read is older than a minute. Helpers, the generator and the sweeper are local and keep their pace.
- When no repository could be read, GitHub is left alone for five minutes. Meanwhile the village shows the pull requests it read last, with the error.

## Consequences

- Far fewer Jira and GitHub calls outside working hours and in meetings; the tab icon still shows new mail, at most five minutes late.
- While GitHub rests, the yard shows how things were; a refresh does not end the rest.
- When only some repositories fail, there is no rest: the others are still worth reading.
