# 0017. The generator house restarts your docker environments

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

A working day starts with waking up the projects' docker environments, and after a sleep or a VPN switch they are often half up. That is a few terminal commands in a few folders every time, while the village already knows which projects you work on.

## Decision

A new bounded context, **Generator**, with a `Generator` application service and a `DockerEngine` port:

- `DOCKER_ENVS` lists the folders with a compose file, in the order they are woken; the generator house only appears when it is set.
- The `DockerCliEngine` adapter reads the containers with `docker ps -a` and their compose labels, and restarts an environment with `docker compose stop` followed by `docker compose up -d`. Waking always restarts, also an environment that looks up, because "up but broken" is the common case. When Docker itself is not running, it starts Docker Desktop (`open -a Docker`) and waits for it.
- `GET /api/generator` gives the state per environment; `POST /api/generator/wake` wakes all or one, answers 202 and works in the background (409 while it is busy). Only the village's own page may call it.

## Consequences

- One click wakes everything, and the house shows per environment whether it is up, partly up, down or restarting.
- Restarting always costs a minute even when nothing was wrong; that is the price of not having to guess.
- `open -a Docker` is macOS-only; elsewhere Docker must already run.
- The village itself is not in `DOCKER_ENVS`: it runs outside docker (see [ADR 0020](0020-run-as-a-launch-agent.md)).
