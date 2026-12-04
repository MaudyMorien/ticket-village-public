# 0020. The village runs as a macOS LaunchAgent, not in docker

- **Status:** Accepted, amended by [0035](0035-a-systemd-user-service-on-linux.md)
- **Date:** 2026-12-02

## Context

The village should simply be there after a login or a crash, without a terminal window that keeps `npm start` alive. Docker is the usual answer for "keep a server running", and the other projects already run in it.

## Decision

`scripts/launch-agent.js` installs the village as a LaunchAgent (`local.ticket-village`): `npm run agent:install`, `agent:restart`, `agent:status` and `agent:uninstall`. It runs the built server with the `node` from your PATH, starts at login, restarts after a crash (`KeepAlive` on an unsuccessful exit), leaves the helpers' process group alone and logs to `state/server.log`.

Docker was rejected: the village drives the host. It needs tmux and the `claude` CLI, `open` and the Claude desktop app, the docker socket (for the generator, [ADR 0017](0017-the-generator-restarts-docker-environments.md)), the host's routing table to see the VPN, `~/.claude` for hooks, transcripts and memory, and `gh` and `ssh` with your own credentials. A container would need all of that mounted or reinstalled.

## Consequences

- One command to install, and the village survives logins and crashes.
- Helpers keep running in tmux when the agent restarts, as with `npm start`.
- macOS only; on Linux a systemd user unit would be the equivalent.
- After a code change, `npm run agent:restart` builds and restarts it.
