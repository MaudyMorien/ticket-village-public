# 0077. The laboratory looks into questions

- **Status:** Accepted
- **Date:** 2026-12-22

## Context

The laboratory tests an issue ([ADR 0047](0047-a-laboratory-tests-issues.md)). Often you want something looked into without an issue: a question in between, such as why a job stops. The librarian ([ADR 0071](0071-a-session-about-a-topic-starts-at-the-library.md)) answers from the memory notes; this is research by trying things out.

## Decision

- The issue in the laboratory is optional when the task catalog has a `question` task. Without an issue, what you type in the note is the question; _Start_ sends a **new** helper with the `question` task, which may hold `{question}`.
- Its first message carries the mark `[lab]`: the session gets `lab`, belongs to no issue whatever it names, and its helper stands by the laboratory's door. A link by hand takes it away, as for the library.
- It is started with the purpose `research`, next to `test` ([ADR 0049](0049-the-laboratory-shows-its-tests.md)): the laboratory lists it with the tests, and the flask bubbles for it too.
- The timesheet ([ADR 0076](0076-the-clock-tower-proposes-your-hours.md)) books its time on `adhocKey` from `timesheet.json`, an ad hoc issue; without one, its time is unplaced.

## Consequences

- A question in between has a place, and its time a post.
- The `question` task asks the helper not to change the code and to post nothing without your yes; what it may run is up to the task's wording.
