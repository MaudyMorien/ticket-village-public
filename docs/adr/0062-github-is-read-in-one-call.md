# 0062. GitHub is read in one call

- **Status:** Accepted, amended by [0063](0063-the-village-reads-less-when-nobody-looks-or-github-is-down.md)
- **Date:** 2026-12-11

## Context

Every read of the village asked `gh pr list` four times per repository (yours open, review asked, reviewed by you, yours merged), plus a timeline search per repository with pull requests waiting for you ([ADR 0055](0055-the-shelter-goes-by-when-your-review-was-asked.md)). With six repositories that was 26 calls a minute.

## Decision

- The GitHub source reads all four lists of all repositories in one `gh api graphql` call: four searches side by side, each over every repository with `repo:` qualifiers, with the fields `gh pr list` gave. The review-asked search carries the timeline, so the asked times come along.
- The answer is turned into the shape of `gh pr list`, so the health policy, reviewers and the rest read it as before. Pull requests of repositories that were not asked for are dropped.
- When that call fails, the village reads the repositories one by one as before, so one repository that cannot be read does not hide the others.

## Consequences

- One call a minute instead of 26, at a cost of about six GraphQL points.
- Reviewers now carry their profile name where they have one; `gh pr list` gave only logins there.
- Each search returns at most 100 pull requests across all repositories, which is far above what the village shows.
- When GitHub is down, the failed call is followed by the calls one by one, which fail too.
