# FRQ-32: A map of New York

Status: built in [cycle 3, New York](../cycles/cycle-3-new-york.md), 2026-12-27, waiting for the player to ride it. Requirement: CITY-3.

## Request

"Add New York City to the game."

## What we took it to mean

One area dense enough to be New York and small enough to load, chosen like the other cities on the title screen. **Assumed, not answered by the player:** the area. We took both banks of the East River from Greenwich Village to Williamsburg, because its three bridges carry the bike routes people ask about, and because a bridge is what a map on a screen explains worst.

## Watch out

- The city lists its bikeways, stop signs, limits, trees and roofs. It does not list its traffic lights.
- Suspension bridges hide their own roadway from a survey made from the air.
- Towers are recorded as one outline and one height.

## Done when

- `data:get` and `data:build` make the city, and the other two packs are byte for byte what they were.
- A route over each bridge can be planned both ways, and one is ridden end to end in traffic by a test.
- What no record settles is shown as unknown, and each fact names its source.
- It starts within the budget in [the quality PRD](../prd/02-quality.md).
- Critics who did not build it have looked, and no blocker is open.
- Matt has ridden it. **Not yet.**

## Later

The rest of Manhattan and Brooklyn, towers and cables on the bridges, towers that step back, ferries.
