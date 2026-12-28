# BUG-32: Route cards in a metric city say feet

Status: fixed in `src/ui`, in [cycle 5](../cycles/cycle-5-baku-a.md), `tests/unknown-screen.test.ts`. Found by the `gameplay-engineer` agent in the running game, 2026-12-27, while building [cycle 5](../cycles/cycle-5-baku-a.md). Severity: medium. Owner: the `gameplay-engineer` agent.

## What happens

In Saskatoon a route card says "250 ft on busy or hard streets" beside distances in kilometres and metres. Baku would say the same.

**Expected:** every length on a card is in the units the player sees elsewhere.

## Why

`option()` in `src/ui/scout.ts` reads `game.settings.units`, which is empty until the player chooses. `game.units` is the city's own unit until they do.

## Done when

- A test plans a ride in Saskatoon with no choice made, and no card holds "ft" or "mi".
- San Francisco's cards are what they were.
