# 0047. A laboratory tests issues

- **Status:** Accepted, amended by [0049](0049-the-laboratory-shows-its-tests.md), [0077](0077-the-laboratory-looks-into-questions.md)
- **Date:** 2026-12-07

## Context

Testing an issue, your own or a colleague's, meant starting a helper by hand and telling it which issue to test and how. A house only offers its tasks to your own issues, and the issue to test is often not in your village at all.

## Decision

- A **laboratory** stands below the museum, across the square from the generator. Its panel asks _What do you want to test?_: an issue link or key, and what to pay attention to (optional).
- The key is read from what you typed (`client/lab.ts`): a key on its own in any case, or the upper case key in a link such as `.../browse/CAM-1234`.
- _Start testing_ sends the `lab` task of the task catalog (`tasks.json`, `tasks.local.json`) as a **new** helper for that issue, never one that already works on it: testing wants fresh eyes. The note goes after the task's prompt. The helper belongs to the issue like any other, so it walks to its house when the issue is in the village.
- The prompt asks the helper to read the issue, its comments and test cases, test it and report, without changing the code. You change the wording like any other task.
- Without a `lab` task the laboratory says how to add one.

## Consequences

- Any issue can be tested from one place, also one that is not in your village.
- The laboratory takes four spots on the grass where decorations stood.
- The laboratory does not list the tests that run; their helpers show at the issue and in the terminals like other helpers.
