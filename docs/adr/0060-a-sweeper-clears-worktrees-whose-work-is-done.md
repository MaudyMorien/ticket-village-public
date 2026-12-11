# 0060. A sweeper clears worktrees whose work is done

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

Helpers work in git worktrees, and nobody removes them when the work is done. On 2026-12-11 there were 49 next to the work repositories and MTG-Oracle, 7.1 GB in shop-admin alone; 33 had nothing in them that was not merged or done. A colleague's Mac app, NibbleNotch, cleans up after Claude Code; the village takes its rules for worktrees, without the app as a dependency: nothing is ticked in advance, each one is looked at once more right before it goes, and a worktree with changes stays.

## Decision

- A Sweeper context looks at the repositories of the folders the village already knows: `TERMINAL_CWD`, `DOCKER_ENVS` and the projects in `projects.json`. No new setting.
- A worktree can go when its HEAD is in `origin/develop`, `origin/main` or `origin/master` (as last fetched), or when the last pull request of its branch is merged or closed (`gh pr list`). It stays with uncommitted or untracked files, with a helper working in it, or with a lock.
- The server looks when the page asks and the last look is older than fifteen minutes; the list comes first, the sizes (`du`) one by one after. The page reads `GET /api/sweeper` every minute.
- From five worktrees or 2 GB that can go, a sweeper stands on the square by a heap of leaves that grows with the number; his label shows how much can go. Below that he stays away. A click lists them, none ticked.
- `POST /api/sweeper/sweep` starts removing the ticked ones in the background, one at a time, with `git worktree remove` without force after checking each again, then `git worktree prune`; one sweep at a time. The details close; the sweeper sweeps, his label counts, and a message says what he did. Branches are never touched. Only worktrees the sweeper offered can be removed.

## Consequences

- Done worktrees no longer pile up unseen, and removing them is a few clicks.
- A worktree removed is gone, not in the Trash; the panel says so. Its commits stay on its branch, or in the main branch.
- Work merged since the last fetch shows up only after a fetch, or through its pull request.
- Docker images and build cache are a later step.
