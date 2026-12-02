# 0022. Every outside source is optional

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

With the public copy ([ADR 0021](0021-a-public-copy-is-exported.md)) other people start the village with their own tools: GitLab instead of GitHub, Asana instead of Jira, another VPN, no acceptance environment, maybe no tmux. Started with an empty `.env`, the village worked but looked broken: "GitHub problem" while GitHub was simply not set up, empty plots drawn as villages, and a raw `ENOENT` when starting a helper without tmux.

## Decision

The village must run with nothing configured, and say calmly what is not set up:

- `SourceStatus` has a `configured` flag. Not configured reads "Jira not connected" or "GitHub not connected"; configured but failing reads "Jira problem" or "GitHub problem".
- Acceptance, the generator and private projects only appear when their settings are filled in.
- Missing tools are explained (tmux: install it or set `TMUX_BIN`).
- The default helper prompts in `tasks.json` are in English and do not name a tracker; your own prompts go in the git-ignored `tasks.local.json`.

Other trackers and forges come in as adapters behind the existing ports (`WorkItemSource`, `PullRequestSource`), chosen in `.env`, and only when someone actually needs one. Acceptance may later get a plain adapter that only checks a list of environment addresses.

## Consequences

- A fresh clone starts as a quiet village with the square, the library and helpers, and fills up as sources are added.
- No speculative adapters: GitLab or Asana support waits for a user who has them.
- Each new source must keep this promise: it is optional, and "not set up" is not an error.
