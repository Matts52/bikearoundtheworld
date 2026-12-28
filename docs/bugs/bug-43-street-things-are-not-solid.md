# BUG-43: The bike rides through mailboxes, sheds, steps and planters

Status: open, found while building [cycle 9](../cycles/cycle-9-photoreal.md), 2026-12-28. Severity: medium. Owner: `gameplay-engineer` agent.

## What happens

Trees, walls and parked cars stop the bike. The new things on the sidewalk do not: mailboxes, news boxes, planters, scaffold sheds, café tables, signal posts, and the front steps that come out up to 2.4 m from a wall.

## Where to start

`src/world/solid.ts` takes tree trunks since cycle 9; the same list could take what `src/render/furniture.ts` places, if placing moves to `src/world`.
