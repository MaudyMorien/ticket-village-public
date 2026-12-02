# Working on Ticket Village

Read [`docs/architecture.md`](docs/architecture.md) and the decisions in [`docs/adr/`](docs/adr/) before you change how the village is built.

## Architecture decisions

Every decision that shapes the code gets an ADR, in the same commit as the change. That includes a new bounded context, port or adapter, a new outside tool or service the village depends on, a new way of storing state, a rule in a domain that is not obvious from the code (when a helper waits, what earns a decoration), and how the village is run, built or shared.

- Add `docs/adr/NNNN-short-title.md` with the next number, in the format of [ADR 0001](docs/adr/0001-record-architecture-decisions.md): status, date, context, decision, consequences.
- Add it to the table in [`docs/adr/README.md`](docs/adr/README.md).
- Describe the resulting design in `docs/architecture.md` and link the ADR from there.
- Never rewrite an accepted ADR. When a decision changes, write a new one that supersedes it, and set the old one's status to `Superseded by NNNN` (in the file and in the table).

`npm run check` fails when an ADR is missing from the table or the numbers have a gap. Whether a change needed an ADR at all is up to you: when in doubt, write one, they are short.

## Checks

`npm run check` runs eslint, prettier, the ADR index check and the tests. Run it before every commit.
