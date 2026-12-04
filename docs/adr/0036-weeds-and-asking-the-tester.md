# 0036. Weeds on quiet houses, and asking the tester

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

Two things slipped by in the sprint. An issue nobody touched for days looked the same as one worked on this morning. And an issue could sit in Testing while nobody had asked its tester yet: the house showed a tester walking in front of it either way. Jira has a "Stakeholders" field that says who tests an issue, but nothing that says whether they were asked.

## Decision

- **Weeds.** A house grows weeds by the workdays (Monday to Friday) since its issue last changed in Jira (`updated`): tall grass with dandelions after 3, nettles after 5, ivy up the walls after 10. Staging and Done never grow weeds: they wait for the release or are finished. The rule is a plain function in the Work context (`work/domain/overgrowth.ts`) and the server sends the level with each issue.
- **The tester.** With `JIRA_STAKEHOLDER_FIELD` set, the village reads that field (plain text, a user, an option or a list) as who tests the issue. Your houses in Testing then show a sign with a clipboard and a question mark by the door until you say the tester was asked, with a button "<name> is testing" in the house's details; after that the tester walks in front of the house as before. Three workdays after the ask, with the issue still in Testing, the tester dozes off by the door (z's above the head) and the details suggest a poke; "Poked" starts the three workdays again. The bar above the map counts the testers to ask and to poke.
- **Kept in the village, not in Jira.** Whether you asked is remembered in `state/testers-asked.json` (`FileTesterAskStore`, through the `AskTester` use case and `POST /api/issues/:key/tester`), not written to Jira: the village reads Jira and does not change it. An issue that leaves Testing is forgotten there, so a next round of testing needs a new ask.

## Consequences

- Forgotten issues stand out without a report, and the Testing lane says what still has to be done before anyone can test.
- Only you see whether you asked; colleagues do not, and the mark does not move with you to another computer.
- `updated` changes on any edit, a comment by a bot too, so the weeds measure quiet in Jira, not work on the code.
