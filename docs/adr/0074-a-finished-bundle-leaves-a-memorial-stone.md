# 0074. A finished bundle leaves a memorial stone

- **Status:** Accepted
- **Date:** 2026-12-21

## Context

A bundle ([ADR 0064](0064-bundles-put-issues-together-in-the-village.md)) has a site hut in the epic district ([ADR 0067](0067-a-bundle-has-a-site-hut-in-the-epic-district.md)). When its work was merged, the hut stayed: a bundle was only gone once every issue was taken out by hand. The village cannot tell by itself that a bundle is done, since it only sees issues in the open sprint.

## Decision

- The hut's panel has "Finish the bundle". `POST /api/bundles/finish { name }` takes the bundle away and keeps it, with its issues and the moment, first in `state/finished-bundles.json` (at most 30). Jira is not touched.
- The newest six finished bundles stand as memorial stones after the huts, with a gold plaque and the site manager's white helmet on top. A stone's panel shows the issues and when it was finished, and can continue the site manager's last session.

## Consequences

- You decide when a bundle is done; nothing disappears by itself.
- An older stone leaves the district when a seventh bundle is finished, but stays in the file until thirty are kept.
