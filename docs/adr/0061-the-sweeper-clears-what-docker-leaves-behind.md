# 0061. The sweeper clears what docker leaves behind

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

The sweeper of [ADR 0060](0060-a-sweeper-clears-worktrees-whose-work-is-done.md) clears worktrees. On 2026-12-11 docker held more: 21.7 GB of images no container used, 2.8 GB in stopped containers (some stopped for seven months) and 4.6 GB of build cache. NibbleNotch cleans these up too; the village does it with the `docker` command line it already uses for the generator.

## Decision

- The sweeper also offers stopped containers (exited, created or dead), images no container uses (running or not), and the build cache as one row. Docker is asked in the same look as the worktrees, first, as it answers in seconds.
- Containers of the generator's environments (`DOCKER_ENVS`, by their compose working folder) stay: the generator looks after them.
- Volumes are never offered: they hold databases.
- Nothing is forced. `docker rm` refuses a container that runs again; `docker rmi` refuses an image a container uses, and an image with several tags goes tag by tag. The build cache goes with `docker builder prune --all --force`. Containers go before images, so an image of a container you ticked can go in the same sweep.
- When docker does not run, the sweeper leaves it alone and does not start it; the panel says so.
- The panel groups worktrees, containers, images and the build cache, each with its size and a tick-all. The threshold of ADR 0060 counts docker's bytes too.

## Consequences

- One place to clear both, without a separate app.
- An image's size includes layers it shares with other images, so the sizes are an upper bound; the panel says so.
- A removed image is pulled or built again when it is needed; the build cache makes the next build slower once.
