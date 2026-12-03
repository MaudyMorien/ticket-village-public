# 0027. The village may restart a server, and nothing else

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

ADR 0026 made the village read servers from Oracle Cloud, and only read. When MTG-Oracle hangs, the fix is usually a restart, which meant logging in to Oracle's console. The village already restarts docker environments with one button (ADR 0017), so a restart button for a server fits, but a server is not a local container: a wrong click takes a live site down for everyone, and an API key that may change things is worth more to someone who steals it.

## Decision

The village may restart a project's server gracefully, or start it when it is stopped. Nothing else: it never stops, terminates, resizes or changes a server.

- The domain rule `powerActionFor` decides: a running server gets a graceful restart (Oracle's `SOFTRESET`: shut down, then start), a stopped one is started, a server between states is left alone (409).
- `PowerServer` takes a project, not a server: only servers named in `projects.json` can be touched. It reads the state first, then asks the `CloudServers` port, and forgets what it knew so the panel reads the server again.
- `POST /api/projects/:id/server/power` only works from the village itself, like every other action.
- Every attempt, done or refused, is a line in the village's log (`state/server.log` when it runs as a LaunchAgent), with the time and the project.
- The button in the Server box asks once more: the first click turns it into "Yes, restart …" for five seconds.
- In Oracle the same user gets one more statement, limited to power actions: `Allow group … to use instances in tenancy where request.permission = 'INSTANCE_POWER_ACTIONS'`. Without it the button fails with Oracle's answer, and reading keeps working.

## Consequences

- A hanging site is one click and a confirmation away from a restart, without the console.
- A stolen key can now also restart or start servers, but not stop, delete or change them; the condition in the policy holds Oracle to that, not only the village.
- A graceful restart needs a server that still listens to the shutdown signal; a server that hangs completely needs a hard reset in the console. That stays out on purpose, until it is needed.
