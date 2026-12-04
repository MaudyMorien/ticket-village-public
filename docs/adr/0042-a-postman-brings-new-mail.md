# 0042. A postman brings new mail

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

A new Jira comment raised the flag on a mailbox the moment the world refreshed. Easy to miss: one small flag among many houses. Someone walking through the village draws the eye.

## Decision

- When the world brings a letter the postman has not brought yet, to a mailbox you see (your houses, or someone else's where the letter mentions you), a postman in a blue uniform with a bag sets out from the crossroads. He walks the same way the helpers do (down the main road, along the village road, through the gate) to the mailbox, and goes from house to house until his bag is empty, then back to the crossroads.
- A letter counts toward the flag only once he has brought it. The house's details show it straight away.
- What he has brought is remembered in the browser (`mailDelivered`, the last 500 letter ids), like the read marks. The very first time all the mail there is counts as brought, so he does not start with a round of the whole village.
- With reduced motion the letters count as brought at once and he stays home. Which houses he goes to is a plain function (`client/mail-round.ts`); his walk lives in `client/postman.ts`.

## Consequences

- New mail is noticed while the village is open; mail that came while it was closed is brought when you open it.
- The tab's mail lamp does not wait for him: it says there is mail, he shows where.
