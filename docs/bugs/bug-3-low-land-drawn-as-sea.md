# BUG-3: Land lower than 0.7 m is drawn as sea

Status: fixed in `src/render` in cycle 5, 2026-12-27, not yet reviewed. The scout map (`src/ui/map.ts`) is another agent's part. Tests: "BUG-3" in `tests/baku-picture.test.ts`, seen to fail with each fix taken out. Looked at on San Francisco's ground lowered by 28 m with a made-up shore, by day, late afternoon, fog and dusk: sharp shore, flat water, no change at the horizon. By day it was also drawn with WebGL 2. San Francisco's far land and Ocean Beach are the same as before. No real Baku ground has been drawn. Found by reading the code for [FRQ-10](../frq/frq-10-baku.md), 2026-12-26; confirmed 2026-12-27. **Nobody has seen it happen.** Severity: blocks Baku. Owners: the `geospatial-engineer` agent for `src/world`, then the `rendering-engineer` agent for `src/render` and the `gameplay-engineer` agent for `src/ui`.

## What happens

`SEA` in `src/world/ground.ts` is 0.7 m. Its comment: "Ground lower than this, metres, is the sea. In San Francisco's pack only the ocean is that low; no source here draws the shore."

| Where | What is drawn as water |
|---|---|
| `src/ui/map.ts`, `seaOf` | Every strip of the scout map lower than `SEA` |
| `src/render/land.ts`, the far land | Every far cell lower than 0.7 m, written as a number of its own |
| `src/render/land.ts`, a ground square without a picture | Every point lower than `SEA` |
| `src/render/paint.ts` | Every cell lower than `SEA`, unless the pack stores heights above a base |

In Baku the centre lies between -28 and 0 m. The scout map would show most of it as sea, and so would the view from the hill.

**Expected:** the sea is where the sea is. From the hill, land looks like land and the Caspian like water, at its own level.

## To see it

No pack shows it. In Saskatoon every height is far above 0.7 m. In San Francisco the rule is right by accident.

## Why

San Francisco has no shoreline in its sources, so height stood in for it. Baku has one: the coastline is mapped in OpenStreetMap ([research 7](../research/07-baku-data.md)).

## Where to start

Suggestions, not tried:

1. The pack says where the sea is and how high: its outline from the map where there is one, and a level for the city. San Francisco keeps today's rule as its own setting.
2. Land the type in `src/world` first. Then `src/render` and `src/ui` can change side by side.
3. The Caspian is falling. Copernicus has it at -28.0 m (2011 to 2015), SRTM at -29.0 (2000), and FRQ-10 cites a level near -29 m for 2026. One source, with its date, on screen.

## Done when

- A test on low ground: a point at -20 m on land is land on the scout map and in the far view. A point in the bay is sea.
- No file but `src/world` holds the number 0.7 for this.
- `npm run play:shots` shows the same coast in San Francisco as before, compared by looking.
- Both existing packs are byte for byte what they were, or the only change is the new field and that is written down.

## Not tested

Fog, water colour and the horizon at a sea level that is not zero.
