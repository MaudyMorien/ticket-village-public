# 0029. The shelter is for other people's pull requests, the farm for yours without a house

- **Status:** Accepted, amended by [0034](0034-merged-farm-animals-sleep-in-the-barn.md)
- **Date:** 2026-12-03

## Context

ADR 0024 put other people's pull requests in the shelter and your merged ones on the farm, with your open ones without a house as strays among them. ADR 0028 moved your merged ones to their house when it is on the map. What was left on the farm was a mix of your merged pull requests and strays, drawn as pets, while the shelter was full of farm animals: a shelter of cows and a farm of dogs. Whose an animal was, and what it was, did not follow from where it stood.

## Decision

Where an animal stands says whose pull request it is, and the animal fits the place:

- **The shelter:** other people's pull requests that wait for your review, or that you reviewed without approving, as pets, each in a kennel. A helper that prepares the review adopts one: it brushes it and holds it on a lead. When you approve, the animal leaves through the shelter's gate with its helper.
- **Your house:** your pull requests, open or merged this sprint, as pets (merged ones graze, ADR 0028).
- **The farm:** your pull requests without a house on the map, open or merged this sprint, as farm animals: your farm, with an animal for every repository.

In the Village domain `placeOf` now says `house` for every pull request of yours, open or merged this sprint, `shelter` for a review and `leaving` for one you approved. `farm` is not a place the domain gives any more: the page sends yours without a house there, as it already did for strays. The contract's `PrPlace` becomes `house | shelter | leaving`.

Every repository keeps its pair of animals (`owner/repo:pet/farm-animal`): the pet at a house and in the shelter, the farm animal on the farm.

## Consequences

- A pet in a kennel in the shelter is someone else's work waiting for you; the farm is all yours.
- The same pull request of yours is a pet at its house and a farm animal on the farm, when its house leaves the map.
- The farm holds what ADR 0028 left there, merged pull requests without a house, together with your open strays.
