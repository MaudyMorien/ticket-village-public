# 0019. Terminal replays leave out the terminal's own answers

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

Opening a helper's terminal in the page replays its recent output into xterm.js. That output contains tmux's queries to the terminal (device attributes, mode reports). xterm.js answered them again on every replay, and those answers were typed into the helper as input: garbage such as `?1;2c>0;276;0c?2026;0$y` that grew with every reopen.

## Decision

The server sends an `event: live` on the terminal stream once the replay is done. Until then the page drops the terminal's own reports from what it sends back (`withoutReports` in `client/terminal-reports.ts`: device attribute answers, mode reports, cursor position reports, OSC and DCS answers). After `live`, everything you type goes through unchanged.

## Consequences

- Reopening a terminal no longer types anything into the helper.
- A real answer to a query that arrives during the replay is dropped too; tmux asks again when it needs to.
- The filter lives in the page, so the server stays a plain byte pipe.
