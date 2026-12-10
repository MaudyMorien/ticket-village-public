# 0057. A helper links and corrects its comments

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

A comment a helper places in your name ([ADR 0053](0053-a-helper-comments-in-your-name.md)) is turned into an Atlassian Document by the village. Web addresses in it stayed plain text: Jira does not link them by itself in a document it gets ready-made. Test cases are mostly links to the acceptance environment, so the tester had to copy each one. A comment that was wrong could also not be fixed: the village could only place a new one, and the old one had to be removed by hand.

## Decision

- Inside a line, a bare `http(s)://` address and `[text](url)` become links. A bare address ends before trailing punctuation, so the full stop after it stays text. An address inside `` `code` `` stays code.
- `POST /api/issues/:key/comments` answers `201 { ok, id }`, so a helper knows which comment it placed.
- `POST /api/issues/:key/comments/:id { text }` rewrites a comment, with the same text rules and the village as `Origin`. It is a POST, like every other write, because the origin guard only lets POSTs through; Jira itself gets a PUT. It answers 200, 400 for an empty or too long text or an id that is not a number, 502 with Jira's answer.
- Only your own comments: the Jira adapter reads the comment and `myself` first and refuses someone else's, even when your Jira rights would allow editing it.
- There is no route to delete a comment. Rewriting it covers a wrong comment, and deleting leaves nothing to look back at.

## Consequences

- Test cases in Jira can be clicked through.
- A helper can correct a comment after you agreed to the new text, instead of placing a second one.
- Jira marks a rewritten comment as edited; its date stays that of the first version.
