# 0059. A helper looks into a source that fails

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

When Jira or GitHub cannot be read, the bar shows _Jira problem_ or _GitHub problem_, and a click showed the error in a toast. Finding out why (an outage, a token, the network) meant looking at status pages and logs by hand, as on 2026-12-10 when Jira answered 503.

## Decision

- A click on such a chip asks, with the error, whether to send a helper. Yes starts a new helper, without an issue, with the task `trouble` from `tasks.json` and `{source}` and `{error}` filled in.
- The prompt asks it to look at the status page, try the call itself (with the token from `.env`, without showing it) and read the village's log, and to say briefly what the cause is and on whose side. It changes nothing.
- Without a `trouble` task the chip shows the error as before.

## Consequences

- An outage can be looked into with one click, while you go on with other work.
- The helper starts in the default folder of new helpers (`TERMINAL_CWD`), so the prompt says where the village and its log are.
