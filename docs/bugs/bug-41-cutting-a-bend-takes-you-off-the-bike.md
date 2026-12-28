# BUG-41: In Baku, cutting a bend of a path takes you off the bike

Status: fixed in [cycle 9](../cycles/cycle-9-photoreal.md): nothing takes the rider off the bike. Before: open. Found 2026-12-28 by the `playtester` agent in [round 2](../critiques/baku-round-2.md), with a script that steers clumsily; nobody has met it by hand yet. Severity: medium, on the first ride a new player is offered. Owner: the `gameplay-engineer` agent, `src/app/game.ts`.

## What happens

On the harbour ride the path bends sharply 158 m, 1,156 m and 1,819 m from the start. Whoever cuts the bend is off the path for a moment, is set on foot, and reads the note about sidewalks and the law. At 158 m it happened on both tries. On the crossing of Neftçilər the same note came while the rider was on the blue line in the road. The summary then says "0 m pushed".

## Done when

- A rider who leaves the path for a moment and comes back stays on the bike.
- On the blue line over a road the note about sidewalks never comes.
- A test rides the three bends a metre or two inside the line.
