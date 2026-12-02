# 0011. Acceptance is read over ssh

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

The acc island shows your issues' feature environments on acceptance and how acceptance is doing: whether the message consumers run and how full Redis is. Acceptance has no API for this. What it has is a host you can reach with `ssh` and a key, where the publisher keeps one folder per environment and the processes and Redis run.

## Decision

Acceptance is a context of its own, **Acceptance**, with one port (`AcceptanceHost`) and one adapter (`SshAcceptanceHost`). The adapter runs a single command that only reads:

- per app folder, the time the `current` link of each feature environment last changed (the deploy);
- the number of running message consumers;
- Redis' `used_memory` and `maxmemory`, asked on its own port.

The result is kept for two minutes. The settings (`ACC_SSH`, `ACC_ROOT`, `ACC_APPS`, `ACC_REDIS_PORT`) are checked before they reach the command: the target must be a plain `user@host` and the folders plain names, so a setting can never become a command or an ssh option. Without `ACC_SSH` there is no island.

The village read model turns the result into booths for your own issues (their environments, with addresses from `ACC_APPS`) and the weather: fog when no consumer runs, storm when Redis is nine tenths full.

## Consequences

- No credentials of its own: the village uses the ssh key you already have, and needs no write access.
- A running deploy cannot be seen, only one that finished; the boat and the rainbow follow the last deploy.
- The command knows the publisher's folder layout; another setup needs another adapter behind the same port.
