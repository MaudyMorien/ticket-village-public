# 0069. A house shows its issue's description

- **Status:** Accepted
- **Date:** 2026-12-15

## Context

A house showed its issue's title, type and epic. What it asks is in its Jira description: to decide whether to pick up an issue up for grabs, or to recall what one of yours or a colleague's is about. Reading it meant opening Jira. The world read model has no descriptions: they would make it many times larger, for houses you rarely open.

## Decision

- `GET /api/issues/:key/description` reads one issue's description from Jira when you open its house, and answers with it as plain text. Jira's rich text becomes paragraphs, `-` and `1.` lists, links as URLs and a mark where an attachment is.
- Every house asks for it when it opens. The village keeps the answer while the page is open; a failure is asked again after half a minute.
- A description is cut at 20,000 characters, with a mark that it was.

## Consequences

- Opening a house costs one Jira read the first time.
- No formatting, images or tables beyond text: the rest stays in Jira, behind Open in Jira.
