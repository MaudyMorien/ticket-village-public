# 0052. A helper looks it up in the library

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

The library hands a helper one book you picked yourself ([ADR 0013](0013-the-library-reads-claude-code-memory.md)). That only works when you know what is on the shelves. A helper sees by itself only the `MEMORY.md` index of the folder it runs in, so a helper in a worktree or another repo misses the notes of your main checkout.

## Decision

- The library's panel gets a box **Look it up**: choose a helper at work at a house or project, and send it the task `library` from `tasks.json`.
- The prompt has no placeholders: the helper knows its own work. It reads the `MEMORY.md` index of every folder in `~/.claude/projects/*/memory/`, opens only the notes that matter, says which it read and what it takes from them, and does not change them.
- It goes through the task router like giving a book, to the helper's issue or project.
- Without a `library` task in the tasks file the box is left out.

## Consequences

- You no longer need to know what is in the library to make use of it.
- The library itself still only reads; the helper reads the files directly, so it also finds the worktree folders the shelves leave out.
- How well it picks depends on the index lines: a vague line is easily skipped.
