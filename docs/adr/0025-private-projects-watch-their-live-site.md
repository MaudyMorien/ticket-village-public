# 0025. Private projects watch their live site

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

Some private projects run for real: MTG-Oracle runs on a small VPS (an Oracle Cloud Always Free instance), with its name at a free DNS service and a GitHub workflow that deploys main. Whether it is up, whether its certificate gets renewed, whether its name still points at the server and whether what was merged is live, could only be found out by looking in four places. The acc island already watches acceptance environments in the background (ADR 0012) and reads deploys without credentials of its own (ADR 0011), so the village had the pattern.

## Decision

A private project can have a live site, and the village watches it. A new context, **Hosting**, does the watching; Projects only says what to watch.

- **Settings** live in `projects.json` per project, all optional: `site` (an http or https address), `ip` (the server's IPv4 address, to check the name against) and `deploy` (the file name of the GitHub workflow that deploys it; it needs the project's `repo`). Without `site` nothing is checked, as with every source (ADR 0022).
- **The checks** run in the background every three minutes, like the acceptance environments: the page never waits. `CheckSites` asks three ports:
  - `SiteProbe`: the front page (no redirects followed), how long it took, and the certificate. `HttpsSiteProbe` reads the certificate even when a browser would refuse it, so an expired certificate shows as expired, not as down. Any status below 500 counts as up (a login page answers 401); slower than five seconds is slow; a server error or an untrusted certificate is broken; no answer is down.
  - `NameResolver`: the name's IPv4 addresses through this computer's resolver, compared with `ip`.
  - `DeployRuns`: the runs of the deploy workflow and how many commits the branch is ahead of the last successful one, through the `gh` CLI with your login. No ssh key to the server is needed.
- **On the map** the signs stand beside the project's building, and only when there is something to say: a flag for a deploy (green for an hour after it went live, red when it failed, going up and down while it runs), crates for commits not live yet, a padlock sign when the certificate has fewer than 14 days left or ran out, a fallen signpost when the name points elsewhere or does not resolve, a snail when slow, smoke and a warning sign when broken or down. The bar gets a chip for a site with a problem, and the project's panel has a "Live site" box with the details.
- The contract's `Project` gets `live`.

## Consequences

- A healthy site leaves its building alone; the signs are there when something needs you.
- The checks come from your computer: a site that is up for you but not for others (a firewall, a DNS cache) looks up.
- Reading the deploy workflow costs two `gh` calls per project every three minutes. A workflow that is not on the default branch yet cannot be read; the panel says what GitHub said.
- Watching the server itself (disk, memory, backups, and whether Oracle may reclaim an idle Always Free instance) needs ssh to the server and is left for a later step.
