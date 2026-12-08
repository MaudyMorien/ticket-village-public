# 0013. The library reads Claude Code's memory

- **Status:** Accepted, amended by [0052](0052-a-helper-looks-it-up-in-the-library.md)
- **Date:** 2026-12-01

## Context

Claude Code keeps what it learned per project as memory notes: `~/.claude/projects/<folder>/memory/*.md`, with a `MEMORY.md` index. Those notes are useful to hand to a helper that works somewhere else ("read how we test on acceptance"), but you rarely see them.

## Decision

The library is a context of its own, **Library**, with one port (`BookSource`) and one adapter (`ClaudeMemoryShelves`) that reads those folders on every request: a shelf per project, a book per note, titled from the index, coloured by the note's kind. Worktree and scratch folders are left out.

- The list of books leaves the file paths out; a book's text and path are only given by its id, and only for books on the shelves, so a request can never read any other file.
- Handing a book to a helper is a task like the others: the prompt comes from `tasks.json` (`book`, with `{path}`) and goes through the task router to the helper's work item or project, so a running helper gets it typed in and one in the desktop app gets it on the clipboard.
- The library only reads. Writing or editing notes stays with Claude Code.

## Consequences

- Your notes are served by the village, which only listens on `127.0.0.1`; they never leave your machine.
- A helper only gets a pointer to the note, not its text, so it always reads the current version.
- The folder layout is Claude Code's; when it changes, only the adapter changes.
