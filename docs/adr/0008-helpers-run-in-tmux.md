# 0008. Helpers run in tmux

- **Status:** Accepted, amended by [0056](0056-a-tmux-command-has-a-time-limit.md)
- **Date:** 2026-11-30

## Context

Helpers started from the village run `claude` in a terminal shown in the page. At first that terminal was a child process of the server, so every server restart (including the automatic restart in development) ended every helper in the middle of its work.

## Decision

Every helper runs in its own tmux session on a dedicated tmux server (`tmux -L village`, settings in `resources/tmux.conf`). The village server only attaches a tmux client to it through a small pseudo-terminal bridge (`resources/pty-bridge.py`) and streams that to the page. On start, the server lists the tmux sessions and picks up the helpers that are still running. Session metadata (terminal id, issue key, title) is stored as tmux session options.

This is the `TmuxHelperRuntime` adapter behind the `HelperRuntime` port.

## Consequences

- Helpers survive server restarts, crashes and `npm run dev`.
- tmux is a requirement (`brew install tmux`).
- You can look at a helper from your own terminal with `tmux -L village attach -t <name>`.
- Inside the page, tmux handles scrollback; selecting text needs Shift.
