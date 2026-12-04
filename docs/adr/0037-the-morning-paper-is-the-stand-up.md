# 0037. The morning paper is the stand-up

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

A morning paper on the doorstep, with what happened since yesterday, would tell much of what the clock tower's stand-up already tells: what moved, what was merged, what is on today. Two places for the same news would drift apart. What the stand-up missed was what others did that concerns you (reviews of your pull requests, Jira comments to you), the reviews you gave yourself, and the reminders the village already knows about: testers to ask or to poke, and issues gone quiet.

## Decision

- **One stand-up, now more complete.** `buildStandup` (`village/application/standup.ts`) adds:
  - _Yesterday:_ the reviews you gave on other people's pull requests since the previous workday.
  - _Today:_ your issues in Testing whose tester you still have to ask, those where it is time for a poke ([ADR 0036](0036-weeds-and-asking-the-tester.md)), and your issues with weeds, with the workdays they have been quiet.
  - _In the paper_ (`news`): reviews of your pull requests and Jira comments since the previous workday, on your issues or mentioning you elsewhere; one line per issue with the names of who wrote.
- **The paper is for you.** `news` is shown in the clock tower but left out of the text copied for the team chat: what others did is not your stand-up.
- **The paper on the step.** On workdays from six in the morning a rolled-up paper lies by the clock tower's door until you open the stand-up that day; it uses the same per-day mark in the browser as the bell. It is drawn inside the tower's area, so a click on it opens the tower.
- `GetStandup` reads the tester asks through the `TesterAskStore` port, read only; forgetting asks stays with `GetVillage`.

## Consequences

- The stand-up is the one place to start the day; no separate overview to keep in step.
- Jira apps that comment (such as External Share) show up in the paper like people do, as they do in the mailbox.
- The copied text gets longer by the tester and weeds reminders; those are things to say in the stand-up.
