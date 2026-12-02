# 0005. Task routing belongs to the helpers domain on the server

- **Status:** Accepted
- **Date:** 2026-11-30

## Context

When you give a task (pick up, write test cases, fix CI, …) for a work item, it should go to the helper that already knows that work item. The prototype decides this in the browser (`routeTask` in `public/js/main.js`):

1. a helper running in a village terminal gets the instruction typed in;
2. a helper running in the Claude desktop app: the app comes to the front and the instruction is copied;
3. an ended helper is resumed with the instruction;
4. otherwise a new helper starts.

The browser only knows what it last polled, so it can route on stale data, and the rule cannot be tested without a browser.

## Decision

The routing rule becomes a pure `TaskRouter` policy in the helpers domain. A `SendTask` use case on the server applies it with the current helpers and terminals and carries out the result through the `HelperRuntime` and `DesktopApp` ports. The client only sends "this task for this work item" (`POST /api/tasks/send`) and shows the outcome. "Start a new helper instead" is a flag on the same request.

## Consequences

- The rule is unit-tested and decided on fresh data.
- The client gets simpler: it no longer knows about runtimes or session history.
- Copying the instruction for the desktop app still happens in the browser, because only the browser can write to your clipboard; the server returns the instruction with a "paste in the app" outcome.
