# 0007. No runtime dependencies

- **Status:** Accepted
- **Date:** 2026-11-30

## Context

Ticket Village runs on a developer's machine next to their real work. Every runtime dependency is something to install, update and trust, and it widens what can break when Node moves on.

## Decision

The server, hook and client run on what Node and the browser provide: `node:http`, `node:child_process`, `fetch`, `node:test`. External programs are used through their command line (`gh`, `tmux`, `claude`, `python3`). The one library the page needs, xterm.js, is loaded from a pinned CDN URL.

Development tooling (TypeScript, ESLint, Prettier, type definitions) is allowed as `devDependencies`.

## Consequences

- `npm install` only pulls build and lint tooling; nothing from npm runs in production.
- Some things take a little more code, such as the HTTP router, request validation and the pseudo-terminal bridge.
- The page needs internet access for xterm.js. Vendoring it is possible later without changing this decision's intent.
