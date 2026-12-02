# 0016. A helper links to the pull request in its first message

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

A helper finds its house through the issue key in its first message, or else in its branch name. A helper started from a pull request animal (fix CI, work on review comments, prepare a review) often works on someone else's pull request, in a branch whose key belongs to another house, or with no key at all. It then stood at the wrong house, or at none, and the animal did not show who was working on it.

## Decision

The shared kernel gets a `PullRequestRef` (`repo`, `num`) and `findPullRequest`, which reads a GitHub pull request URL, `owner/repo PR #N` or `owner/repo#N` from a text. A helper session takes the pull request from its first message, like the issue key, and keeps it. A helper with a pull request is not linked to an issue by its branch; the task router sends a pull request task to the helper that already works on that pull request (typed in, pasted by you or resumed), and only starts a new helper when there is none.

The page shows the helpers of a pull request next to its animal and in its panel.

## Consequences

- Clicking an animal and sending a helper links the two for as long as the helper lives.
- Matching on `repo` ignores case, because GitHub does.
- Only GitHub-style references are recognised; another forge needs its own pattern (see [ADR 0022](0022-every-source-is-optional.md)).
