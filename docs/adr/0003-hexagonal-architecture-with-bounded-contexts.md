# 0003. Hexagonal architecture with DDD bounded contexts

- **Status:** Accepted
- **Date:** 2026-11-30

## Context

The prototype mixes concerns: the Jira and GitHub clients map external data and apply business rules in one go, the Claude Code hook holds the helper rules, and the browser decides where a task goes. External systems (Jira, `gh`, tmux, the Claude desktop app, files) are called directly from wherever they are needed. That makes the rules hard to test and the integrations hard to replace.

## Decision

We organise the code as a hexagonal (ports and adapters) architecture, split into bounded contexts as in domain-driven design:

- **Work:** sprint issues and their stage on the board.
- **Review:** pull requests and their health.
- **Helpers:** Claude Code sessions, their state, the issue they belong to and where a task goes.
- **Village:** a read model that combines the three for the page; it has no domain of its own.

Each context has three layers: `domain` (pure rules), `application` (use cases and the ports they need) and `infrastructure` (adapters that implement the ports). Dependencies only point inwards. Driving adapters (HTTP routes, the hook) live in `interfaces/`; a composition root in `bootstrap/` wires adapters into use cases. Contexts share only a small shared kernel (`IssueKey`, a clock).

We apply tactical patterns where there is behaviour to protect. Work and Review are mostly translation of external data and keep a thin domain; Helpers has a state machine and policies and gets the full treatment.

## Consequences

- Business rules (stage policy, health policy, issue link policy, task router) are pure and unit-testable without Jira, GitHub or tmux.
- An integration can be replaced by writing a new adapter for the same port, for example another issue tracker.
- More files and indirection than the prototype; small features touch several layers.
- See [`docs/architecture.md`](../architecture.md) for the contexts, ports and use cases.
