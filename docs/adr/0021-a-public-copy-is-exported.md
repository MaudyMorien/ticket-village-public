# 0021. A public copy is exported from the private repository

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

Friends asked to see and try the village. The repository is private: its history and tests mention the user's employer, colleagues, internal hosts and repositories. A free personal GitHub account cannot protect branches in a private repository, and a collaborator always gets write access, so inviting people is not an option either.

## Decision

The private repository stays the real one. A separate public repository, `ticket-village-public`, gets an export of `master` without history, made by `npm run public:export` (`scripts/public-export.js`):

- it clears a clone of the public repository and extracts `git archive master` into it;
- it replaces work names and addresses with made-up ones from a fixed list, longest first;
- it fails when any forbidden word is left, in a file or a file name;
- it formats and runs `npm run check`, and shows what changed. It never commits or pushes.

The script itself is left out of the export, because its list names what it hides. Screenshots in the README show sample data only. The public copy has no licence: people may look, not reuse.

## Consequences

- Sharing is safe by default: a new work name in the code fails the export until it is added to the list.
- The public repository has its own, short history; it is a showcase, not where the work happens.
- A contribution to the public copy has to be carried over to the private repository by hand.
