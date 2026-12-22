# 0049. The laboratory shows its tests

- **Status:** Accepted, amended by [0077](0077-the-laboratory-looks-into-questions.md)
- **Date:** 2026-12-07

## Context

The laboratory starts a helper that tests an issue ([ADR 0047](0047-a-laboratory-tests-issues.md)), but did not show which tests run: their helpers looked like any other at the issue. With the same opening words in every task prompt, the prompt cannot tell them apart either.

## Decision

- A helper is started with a **purpose** when it is special: `test` from the laboratory. `POST /api/tasks/send` takes `purpose`, which goes through `StartHelper` and the start queue to the runtime. Anything but `test` is no purpose.
- The tmux runtime keeps the purpose with the terminal as the `@village-purpose` option, beside its title, so it survives a restart of the server. The terminal list gives it to the page (`TerminalInfo.purpose`).
- The laboratory lists the tests whose terminal still runs, newest first: the issue, what its helper does (testing, waits for you, done: read the report) and since when, with a button to its terminal.
- The big flask beside the door bubbles only while a test runs.
- A helper that is continued or handed over starts without the purpose: it is then an ordinary helper of its issue.

## Consequences

- You see at the laboratory what is being tested and where a report waits.
- A purpose is a small, closed list in the contract; a next kind of special helper adds a value there.
- Tests started before this change are not listed: their terminals have no purpose.
