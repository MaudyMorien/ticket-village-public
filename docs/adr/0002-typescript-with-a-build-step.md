# 0002. TypeScript with a build step

- **Status:** Accepted
- **Date:** 2026-11-30

## Context

The prototype is plain JavaScript without types. With server, client, hook and a shared API contract, type errors only show up at runtime, often in the browser. We considered two ways to add types:

1. JSDoc annotations checked by `tsc --checkJs`, keeping plain JavaScript and no build.
2. TypeScript source compiled to JavaScript.

## Decision

We write TypeScript and compile it with `tsc` to `dist/`. Server, hook and client each have their own `tsconfig` (Node ESM for server and hook, browser ES modules for the client) and share the API types from `contract/`. We do not add a bundler: the browser loads the compiled ES modules directly.

`npm run build` compiles everything; `npm run dev` compiles in watch mode and restarts the server when its output changes.

## Consequences

- Type errors across server, client and the contract are caught at build time.
- Editors get full autocompletion and refactoring support.
- There is a build step: the app runs from `dist/`, and a fresh checkout needs `npm install` and `npm run build`.
- The hook entry point (`hooks/session-status.js`) stays a small JavaScript file that loads the compiled hook, so `~/.claude/settings.json` does not change.
