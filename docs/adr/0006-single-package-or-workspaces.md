# 0006. One package or npm workspaces

- **Status:** Accepted
- **Date:** 2026-11-30

## Context

The repository holds three parts with different targets: the server (Node), the client (browser) and the API contract they share. They can live in one npm package with separate `tsconfig` files, or as separate packages in a monorepo with npm workspaces.

### Option A: one package

```
src/  client/  contract/   one package.json, three tsconfigs
```

- Simple: one install, one set of scripts, nothing to link.
- Boundaries between server, client and contract are kept by `tsconfig` project references and a lint rule.

### Option B: npm workspaces

```
packages/server/  packages/client/  packages/contract/   each with its own package.json
```

- Each part declares its own dependencies and scripts; the contract is a real package both sides depend on.
- Boundaries are enforced by the package manager: the client cannot import server code by accident.
- More setup: workspace scripts, cross-package builds, versions.

## Decision

We use **option A**: one package with `src/`, `client/` and `contract/`, each with its own `tsconfig` connected through project references. The boundaries we need are enforced by those references and by lint rules: the client and the server may import `contract/`, but never each other.

## Consequences

- One `npm install` and one set of scripts.
- The client cannot import server code because its `tsconfig` does not include it, and a lint rule catches imports across the boundary.
- If the parts ever need their own versions or releases, moving to workspaces is mechanical: the folders already line up with the packages. That would be a new ADR superseding this one.
