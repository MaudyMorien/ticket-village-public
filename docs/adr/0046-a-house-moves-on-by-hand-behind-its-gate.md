# 0046. A house moves on by hand, behind its gate

- **Status:** Accepted
- **Date:** 2026-12-07

## Context

Moving an issue along the board meant going to Jira, while the village already knows most of what decides whether a step may be taken: the pull request and its reviews, and whether you asked the tester. Some steps are not yours to take by hand: opening a pull request moves an issue to Review, and Done comes with the release.

## Decision

- A house of yours gets a button to its next stage, with a gate the village can check (`client/next-stage.ts`):
  - **To do to In progress**: always.
  - **In progress to Review**: no button; opening the pull request does it.
  - **Review to Testing**: once every open pull request of the house has two approvals (`APPROVALS_FOR_TESTING`). Without a pull request in the village, or with too few approvals, the button stays off and says why.
  - **Testing to Staging**: once you asked the tester ([ADR 0036](0036-weeds-and-asking-the-tester.md)). That the testing is done cannot be seen, so having asked is the gate.
  - **Staging to Done**: no button; that comes with the release.
- You confirm the step, then `POST /api/issues/:key/stage` moves it through the `WorkItemMover` port of the Work context (`MoveWorkItem`). The server only accepts In progress, Testing and Staging.
- The Jira adapter takes the transition the workflow offers from the current status whose target status the stage policy places in that stage, and one without a screen to fill in. When there is none, it says which statuses it could go to.
- Houses of colleagues and Up for grabs get no button: grabbing is [ADR 0045](0045-the-mayor-puts-up-issues-and-a-helper-grabs-them.md).

## Consequences

- The common steps of your own work are one click from the house, and the gates keep the village from moving work on too early.
- The gates live in the client, next to the signs they read. The server trusts the village for them, as it does for the tester ask.
- A workflow that only reaches a stage through a screen (a resolution to fill in, for example) cannot be stepped from the village; Jira's own page still can.
