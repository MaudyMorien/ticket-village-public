# 0076. The clock tower proposes your hours

- **Status:** Accepted, amended by [0077](0077-the-laboratory-looks-into-questions.md)
- **Date:** 2026-12-21

## Context

Hours are booked in Tempo. Tempo's own suggestions come from clicks in Jira and GitHub, so the time helpers spend on an issue barely shows, reviews of other people's pull requests land on their issues instead of the review issue, and a week without bookings goes unnoticed. In this Jira, worklogs are written by the Tempo app, so the Jira API cannot tell whose they are.

## Decision

- The clock tower has a second tab, "Hours": a week of your days, each with what is booked in Tempo and a proposal for the rest. A day is green when full, orange when partly booked and red when empty.
- The proposal fills a day up to `hoursPerDay`: first the fixed posts of that day that are not booked yet, then the issues your helpers worked on, split by their time in quarters of an hour. A workday without work and without bookings gets nothing.
- Helper time comes from Claude Code's transcripts: messages less than ten minutes apart are a burst of work, of at least five minutes. A session goes to its issue; to `reviewKey` when it reviewed someone else's pull request (by the issue keys in the titles of pull requests you reviewed and your own), or when the village did not link it to anything; to a bundle's first issue for its foreman. Private projects, label foremen and library questions are not booked, nor a session whose first prompt links only GitHub repositories of owners outside `GITHUB_REPOS` (a side project started from a work folder); keys that are no issue in Jira are left out.
- Per day you can say how long you worked and how much time off you had. Time off goes on `leaveKey` first; a longer day gives the issues more time and lets in small ones that did not make a quarter before; a day off entirely gets no fixed posts. "Recalculate" asks for a new proposal with these; they stay in the page only.
- The fixed posts, the hours per day and the leave issue are in `timesheet.json`, or your own git-ignored `timesheet.local.json`: an issue, the minutes and a day (`workday`, a weekday, `sprint-day` or `friday-before-sprint`, with sprint days counted from the active sprint).
- Tempo is read and written with your own `TEMPO_TOKEN`; Jira translates between issue keys and ids. Every line can be changed in the panel; "Book in Tempo" asks first, and books the day's lines one after another from 09:00 plus what is booked already.
- Sessions about a pull request are now kept in the history too, so later weeks know what they were about.

## Consequences

- A forgotten week is visible, and booking it takes a check and a click per day.
- The proposal is an estimate: meetings outside the fixed posts and work without a helper are not seen; you add them yourself.
