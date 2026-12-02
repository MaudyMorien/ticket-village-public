# 0001. Record architecture decisions

- **Status:** Accepted
- **Date:** 2026-11-30

## Context

Ticket Village started as a quick prototype. As it grows into a proper repository, the reasons behind its structure should not live only in a chat history or in someone's head.

## Decision

We record every significant architecture decision as a short Markdown file in `docs/adr/`, numbered in order, using this format:

- **Status:** Proposed, Accepted, Deprecated or Superseded by NNNN
- **Date**
- **Context:** the forces at play and why a decision is needed
- **Decision:** what we do, in active voice
- **Consequences:** what becomes easier, what becomes harder

An accepted ADR is not rewritten. When we change our mind, a new ADR supersedes the old one and the old one's status says so.

## Consequences

- New contributors (including future us) can read why the repository looks the way it does.
- Decisions take a little writing up front.
- [`docs/architecture.md`](../architecture.md) describes the resulting design; the ADRs explain how we got there.
