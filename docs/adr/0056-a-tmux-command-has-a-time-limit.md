# 0056. A tmux command has a time limit

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

The tmux runtime ([ADR 0008](0008-helpers-run-in-tmux.md)) runs every tmux command with `spawnSync`, without a time limit. On 2026-12-10 one `send-keys`, typing a review prompt into a helper, never came back. Node waits for a synchronous call, so the whole server stood still: it still took connections on its port but answered none, and a restart did not help while the old process held the port. tmux itself kept working; only that one call hung. Why it hung is not known.

## Decision

- Every tmux command gets a time limit of five seconds (`TMUX_TIMEOUT`), after which it is killed with `SIGKILL`. Then only that command fails, and the server goes on.
- Typing into a helper checks both `send-keys` calls. One that failed or timed out throws, so the page says the text may not have arrived instead of acting as if it did.
- The memory gauge's `sysctl` gets a time limit of two seconds for the same reason.

## Consequences

- A hanging tmux costs one action, not the village.
- A tmux command that is slow but would have worked, longer than five seconds, now fails. Starting a helper and typing take far less.
