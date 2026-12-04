# 0040. The moving van waits on Staging too

- **Status:** Accepted
- **Date:** 2026-12-04
- **Amends:** [0033](0033-the-deploy-label-parks-a-moving-van.md)

## Context

[ADR 0033](0033-the-deploy-label-parks-a-moving-van.md) parked the moving van only at houses not yet on Staging or Done, taking Staging to mean "merged". In practice an issue moves to Staging together with getting the `deploy` label, before its pull request is merged. So every house that should have had a van was already on Staging, and no van showed at all.

## Decision

- A house with the `deploy` label gets the van unless it is Done or one of its pull requests is merged.
- On Staging the van waits only when the village knows an open pull request for the issue. Without any pull request known (a colleague's issue whose pull request you were not asked to review, or a repository the village does not follow), Staging still counts as merged, as before, so released issues that keep their label do not all get a van.
- The issue's details use the same rule (`movingOut` in `client/layout.ts`).

## Consequences

- Your approved pull requests on Staging show their van and count in "n ready to merge".
- A pull request merged longer ago than the village looks back (`MERGED_DAYS`) is no longer known; its issue on Staging then has no known pull request and gets no van, which is right.
