# 0033. The deploy label parks a moving van at the house

- **Status:** Accepted, amended by [0040](0040-the-moving-van-waits-on-staging-too.md)
- **Date:** 2026-12-03

## Context

In Jira an issue gets the label `deploy` when its pull request may be merged. That is a signal for you to act, but the village did not read labels, so you had to look in Jira. The label stays on the issue after the release, so on its own it does not say whether there is still something to do.

## Decision

- The Work context reads the labels of a work item and keeps only what matters: `mayDeploy`, true for the label `deploy` in any case (`DEPLOY_LABEL`). The contract carries it as `deploy` on the issue.
- A house whose issue has the label, is not on Staging or Done yet, and has no merged pull request gets a **moving van** in front of it: boxes in the back, the engine running. When the pull request is merged, or the issue moves on, the van is gone.
- Your own houses with a van count in a toolbar chip, "n ready to merge", that takes you to the first one. Colleagues' houses get the van too, but do not count.
- The issue's details say the pull request may be merged, with a button to each of its open pull requests in the village.

## Consequences

- You see at a glance which pull requests you may merge, without opening Jira.
- A label with another spelling than `deploy` is not seen; the name is one constant.
- When an issue's pull request is in a repository the village does not follow, the van stays until the issue moves to Staging.
