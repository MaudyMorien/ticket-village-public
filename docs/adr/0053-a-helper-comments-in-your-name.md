# 0053. A helper comments in your name

- **Status:** Accepted
- **Date:** 2026-12-09

## Context

A helper that places a Jira comment through the Atlassian connector of Claude gets an app label beside your name in Jira. You want comments to read as yours. Copying the text out of a terminal to paste it yourself does not work well either. The village already writes to Jira with your own API token (new issues, [ADR 0045](0045-the-mayor-puts-up-issues-and-a-helper-grabs-them.md); stage moves, [ADR 0046](0046-a-house-moves-on-by-hand-behind-its-gate.md)), and Jira shows those as you.

## Decision

- `POST /api/issues/:key/comments { text }` places a comment through the Jira adapter with that token. A helper calls it with `curl` once you agreed to the text; it answers 201, 400 for an empty or too long text, 502 with Jira's answer.
- Like the other writes it needs the village as `Origin`. A helper sends that header itself: the check keeps web pages out, not the sessions on this machine.
- The text is a light markdown, turned into an Atlassian Document: `#` headings, `-` or `*` bullets, `1.` numbered items, paragraphs with line breaks, `**bold**` and `` `code` ``. Anything else stays plain text.
- The rule that a helper only places what you saw and agreed to lives in your own Claude Code instructions and in the prompts of `tasks.json`, not in the village.

## Consequences

- Comments read as yours, without copying text by hand.
- The token never reaches a helper: it only talks to the village.
- Any process on this machine that sets the header can comment in your name, as it could already make issues and move them.
