# 0009. A Claude Code hook records session state

- **Status:** Accepted
- **Date:** 2026-11-30

## Context

The village shows every Claude Code session as a helper: which work item it belongs to, whether it is working or waiting for you, and what it last said. Sessions run in the Claude desktop app, in a terminal or in a village terminal; there is no API to ask Claude Code about them.

## Decision

A Claude Code hook in the user's `~/.claude/settings.json` runs on SessionStart, UserPromptSubmit, PostToolUse, Notification, Stop and SessionEnd. It is a driving adapter that calls the `RecordHookEvent` use case, which:

- applies the helper state machine (prompt or tool use: working; notification or stop: waiting; end: ended);
- links the session to a work item with the issue link policy (the key in the first message wins over the branch name);
- reads Claude's last message from the transcript when a turn ends or Claude asks something;
- stores the result through the `SessionStore` port, one file per session in `state/sessions/`, moved to `state/history/` when the session ends.

The hook always exits 0 and only loads the helpers context, so it never blocks or slows Claude down noticeably.

## Consequences

- Every session shows up, wherever it runs, without changes to how you start Claude.
- The hook runs on every tool call; it has to stay small and fast.
- Installing Ticket Village includes adding the hook to `~/.claude/settings.json` (see the README).
- The session files are the contract between the hook and the server; their shape is part of the helpers context.
