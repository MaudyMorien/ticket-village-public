# 0044. The mayor gathers what waits

- **Status:** Accepted
- **Date:** 2026-12-07

## Context

The village shows what needs attention where it happens: a helper's lantern, a sick pet, a moving van, a sign for the tester, a letter, weeds, an empty bowl. The bar counts some of them, and each chip goes to the first one only. There was no single list of everything that is up to you, nor of what you are waiting on, and no way to act on it from one place.

## Decision

- A **mayor's house** stands on the village square, right of the clock tower, with the mayor in front of it. Its panel has two lists:
  - _Up to you_: helpers waiting for you, the stand-up when its bell rings, your pull requests with failing CI, a conflict or changes asked, houses with a moving van (merge), review requests waiting for you, unread letters, testers to ask or to poke, your quiet issues, and problems with the live site of a private project.
  - _Waiting for others_: your pull requests waiting for a review (with whom and for how long), approved ones whose issue has no deploy label yet, testers who are testing, helpers at work and helpers in line.
- Every line names its issue or project and, clicked, shows it on the map and opens it.
- A line that can be acted on has a button beside it that does what the panel of that house or animal would do: send a helper with the same pull-request or issue task, open the helper's terminal, open the pull request, or note that the tester was asked or poked. The map then moves to the house or animal.
- The mayor's house has a note pinned on its board for every line up to you (at most six), its label and a chip in the bar say how many.
- It adds nothing new: the lists are made in the client from what the village already knows (`client/overview.ts`, a plain function, kept in step with the signs on the map), and the buttons reuse the existing tasks and routes.
- The mayor is not a Claude session of its own. A mayor that talks and dispatches helpers by itself is left for later.

## Consequences

- One place to start from, next to the stand-up that tells what was done, and one click from a line to a helper at work.
- A new sign on the map should get a line on the board too, with its action; the mayor does not find signs by itself.
