# 0035. On Linux the village runs as a systemd user service

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

[ADR 0020](0020-run-as-a-launch-agent.md) runs the village as a macOS LaunchAgent and leaves Linux to `npm start`. Most of the village already works on Linux: Node, tmux, Python's pty, `gh`, docker and the VPN probe (`ip route get`) are there too, and CI runs the tests on Ubuntu. What was missing: starting at login and after a crash, and starting docker from the generator house.

## Decision

- `npm run agent:install`, `agent:restart`, `agent:status` and `agent:uninstall` work on Linux too. `scripts/service.js` (renamed from `launch-agent.js`) picks launchd on macOS and systemd on Linux; other systems still get `npm start`.
- On Linux it writes a **systemd user service**, `~/.config/systemd/user/ticket-village.service`, and enables it. It does what the LaunchAgent does: the built server with the `node` and PATH you had when installing, started with your login session (`default.target`), back after a crash (`Restart=on-failure`), logging to `state/server.log`. `KillMode=process` stops only the village, so the helpers' tmux server outlives a restart, as `AbandonProcessGroup` does on macOS.
- Both service files are made by plain functions in `src/bootstrap/service-unit.ts`, with tests; the script only writes them and drives `launchctl` or `systemctl --user`.
- The generator house starts docker on Linux with `systemctl --user start docker-desktop`. A plain Docker Engine runs as root, so the village does not start that one: the error says to run `sudo systemctl start docker`.

## Consequences

- One command on macOS and Linux alike; the README describes both.
- A user service stops when you log out, like a LaunchAgent; `loginctl enable-linger` keeps it running, which the README mentions.
- The systemd unit is checked with `systemd-analyze verify`, but the village has not run as a service on a real Linux desktop yet.
- "Switch to the Claude app" stays macOS only: the Claude desktop app has no Linux version.
