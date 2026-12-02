# 0004. Source layout by context first, then by layer

- **Status:** Accepted
- **Date:** 2026-11-30

## Context

A hexagonal codebase can be organised with the layers at the top (`domain/`, `application/`, `infrastructure/`, each holding every context) or with the contexts at the top (`work/`, `review/`, `helpers/`, each holding its own layers).

## Decision

We organise by context first:

```
src/
  shared-kernel/
  work/      domain/ application/ infrastructure/
  review/    domain/ application/ infrastructure/
  helpers/   domain/ application/ infrastructure/
  village/   application/
  interfaces/
  bootstrap/
```

## Consequences

- The folder tree says what the application is about, not only how it is built.
- Everything about one context sits together, so it can be read, tested and if needed moved out on its own.
- The dependency rule between layers is not visible from the top-level folders; a lint rule enforces it instead (no imports from `infrastructure` or `interfaces` inside `domain` or `application`, and no imports between contexts' domains).
