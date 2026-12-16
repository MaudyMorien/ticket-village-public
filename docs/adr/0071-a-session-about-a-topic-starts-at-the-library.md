# 0071. A session about a topic starts at the library

- **Status:** Accepted, amended by [0072](0072-library-questions-are-kept-and-found-from-their-issues.md)
- **Date:** 2026-12-16

## Context

Some questions are not one issue's work: a colleague asks how a command from an earlier issue should run, or how two issues hang together. The library could send a helper already at work to look things up ([ADR 0052](0052-a-helper-looks-it-up-in-the-library.md)), but not start one about a question of its own. A helper started with the question would walk to the first issue it names and take that issue's tasks.

## Decision

- The library's details show a librarian behind her desk who asks what you would like to know: what you type goes into the `topic` task, `{question}`, and always starts a fresh helper. She is drawn in our own pixel style.
- Its first message carries `[library]`, as a bundle's foreman carries its mark ([ADR 0066](0066-a-bundle-has-a-foreman.md)). Such a session belongs to no issue or pull request, whatever it names, and stands right of the library. Tasks for an issue never go to it. Linking it by hand takes it away from the library.
- The library lists these sessions: open the terminal of one at work, continue one of the last three that ended.

## Consequences

- A question about issues gets its own helper without taking over the helper of one of them.
- The default `topic` task reads the library, the repositories' CLAUDE.md and AGENTS.md and the issues and pull requests named, and changes or posts nothing without your yes.
