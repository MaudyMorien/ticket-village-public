# 0024. A pull request animal lives one life: shelter, kennel, farm

- **Status:** Accepted, amended by [0028](0028-a-merged-pr-stays-at-its-house.md): a merged pull request stays at its house when that is in the village, and by [0029](0029-pets-at-home-farm-for-reviews.md): reviews are pets in the shelter, yours without a house farm animals on the farm
- **Date:** 2026-12-02

## Context

Pull requests showed up as animals in two places that did not tell one story. Other people's PRs waiting for your review stood in the review pen, and vanished the moment you reviewed them, even when you asked for changes and would see them again. A helper you sent to review one walked to the pen and that was it. Your own PRs were pets at their house; approved they fell asleep with a "Z" that was hard to read, and merged they moved to a yard for a fixed number of days, next to strays that had no house. The yard and the pen felt like two versions of the same thing.

## Decision

Every pull request animal has one place at a time, chosen by the Village domain rule `placeOf` (`village/domain/pr-place.ts`) from its relation to you:

- **The shelter** (was the review pen) holds other people's PRs that wait for your review, and PRs you reviewed without approving: asked for changes or only commented. Each has its own kennel. The Review context gets a fourth list for this, `reviewedByMe` (`gh pr list --search reviewed-by:@me`), with your own latest review (`myReview`); a PR that asks for your review again is shown once, as a review request.
- **Adoption:** a helper that works on a shelter PR (its session links to it, [ADR 0016](0016-helpers-link-to-a-pull-request.md)) stands at its kennel, also while idle. When you approve the PR it is `leaving` for a day: the page walks the animal out of the shelter's gate on a lead, with the helper when one adopted it, and remembers in the browser that it left. After a day it is gone from the village. If you asked for changes, the animal stays and only the helper goes.
- **Your house:** your open PRs are pets at their house, each with a kennel of its own. Approved and ready to merge it lies in its kennel with a heart above it, instead of sleeping with a "Z". The mood keeps its name (`asleep`); only the drawing changed.
- **The farm** (was the yard) holds your PRs merged in the current sprint, plus strays: open PRs of yours without a house on the map, which come first. The sprint comes from Jira's sprint field (`customfield_10020` on Jira Cloud, `JIRA_SPRINT_FIELD` to change it): the active sprint most of the sprint's issues are in. Without a sprint (no Jira, or a board without sprints) every merged PR that GitHub returned stays, as before. `MERGED_DAYS` is now only how far back merged PRs are fetched.

The contract's `PrPlace` becomes `house | shelter | leaving | farm`, `World` gets `sprint`, and an animal gets `mergedAt` and `myReview`.

## Consequences

- A review stays visible until it is really done: approved, or the PR closed. Changes asked means the animal waits in the shelter for the next round.
- The approved animal leaving with its helper says "done" in one picture, and keeps the helper from lingering at an empty pen.
- The farm empties at the start of every sprint, which matches how the team looks back.
- One more `gh` call per repository (the `reviewedByMe` list), and one `gh api user` call per run of the village to find your login among the reviews.
- The walk out of the shelter is played in the browser; reloading after it left does not play it again, a second browser does. Reduced motion skips it.
- A merged pet does not walk from its house to the farm; it simply is on the farm on the next refresh.
- `MERGED_DAYS` should be at least as long as a sprint, or the farm misses the start of it.
