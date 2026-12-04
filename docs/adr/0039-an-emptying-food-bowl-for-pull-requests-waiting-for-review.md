# 0039. An emptying food bowl for pull requests waiting for review

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

An animal that waits for a review is hungry, with a speech bubble. One that has waited a week looked the same as one opened this morning, so it did not show whom to poke: the reviewers of your pull request, or yourself for someone else's. Dust on the fur was considered; a food bowl fits the hungry animal better.

## Decision

- Every hungry animal (a pull request that waits for a review and is not a draft) has a food bowl. How empty it is goes by the workdays since the pull request last changed on GitHub (`updatedAt`), counted like the weeds ([ADR 0036](0036-weeds-and-asking-the-tester.md)): full on the day itself, half empty after 1 workday, empty after 3 (the same three days after which the village suggests poking a tester), and empty with flies after 5.
- The rule is a plain function in the Review context (`review/domain/hunger.ts`); the server sends the level as `hunger` with the pull request. Counting workdays moved to the shared kernel (`shared-kernel/workdays.ts`), as both Work and Review use it.
- At its house the bowl stands in front of the animal's nose; in the shelter and on the farm, below the spot it wanders around. The details say when the bowl is empty, and the legend shows the four bowls.

## Consequences

- Any change on GitHub fills the bowl again: a push or a comment counts as attention, even when no review was given.
- Weekends do not empty bowls, so Monday does not start with flies everywhere.
