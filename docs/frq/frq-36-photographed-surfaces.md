# FRQ-36: Photographed surfaces

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict. Before: requested, 2026-12-27, as part of [FRQ-34](frq-34-photoreal-city.md). Requirement: CITY-1. Owner: `rendering-engineer` agent. Size: large. Waits for [CHORE-22](../chores/chore-22-asset-pipeline.md), [CHORE-23](../chores/chore-23-asset-ledger-and-credits.md), [RQ-11](../research/13-realism-resource-library.md#rq-11-which-form-should-textures-ship-in) and [RQ-12](../research/13-realism-resource-library.md#rq-12-how-do-walls-stop-repeating).

## Request

Asphalt, concrete, brick, siding, plaster, shingles, grass and bark that look like photographs of them, because they are.

## Today

Every surface is a colour, a few drawn lines and one 256-dot noise picture (`src/render/air.ts`). Road and ground are pictures painted on a canvas in the browser, 3 cm a dot. Nothing has depth or shine.

## Scope

In the order a rider sees them:

| Part | Surfaces | Note |
|---|---|---|
| **A. Road** | Two asphalts, new and worn, blended by slow noise; patches, cracks, covers and tar lines on top | The largest thing on screen. **Decide with [RQ-3](../research/10-performance-open-questions.md#rq-3-what-should-the-ground-be-made-of):** a tiling material under paint drawn as shapes would also end [BUG-18](../bugs/bug-18-ground-painting-stalls-frames.md) and most of [BUG-21](../bugs/bug-21-graphics-memory.md) |
| **B. Paint that is old** | Lane paint worn by tyres, bikeway green scuffed | Wear is a look, never a gap in a line that matters |
| **C. Sidewalk and kerb** | Scored concrete by city, kerb stone, ramps with their yellow bumps | |
| **D. Walls** | Per city: horizontal siding, shingle, plaster, brick, painted brick, stone, concrete, corrugated metal | One photograph, evened out, with the building's colour over it |
| **E. Roofs** | Asphalt shingle for pitched, gravel and tar for flat | |
| **F. Ground** | Lawn, soil, leaf litter, gravel, sand | With [BUG-26](../bugs/bug-26-bare-ground-beside-saskatoon-streets.md) |

**How:** a few sheets, each a compressed texture array with three pictures a surface: colour, slope, and a packed one for shade, roughness and height. All walls of a tile then stay one material ([FRQ-26](frq-26-a-lighter-scene.md) part C). A dozen surfaces a city to begin with, 1,024 dots for 2 to 3 m.

**Allowance to ask the `performance-engineer` agent for:** 24 surfaces at 1,024 dots are about 100 MB compressed on the card, by arithmetic, and perhaps 8 to 15 MB sent.

## Resources

The table of surfaces, with first picks for each city: [research 13](../research/13-realism-resource-library.md#surfaces). ambientCG and Poly Haven, both CC0. Methods: [compressed texture arrays](https://threejs.org/examples/webgpu_textures_2d-array_compressed.html).

## Watch out

- **A repeating photograph looks more false than a plain colour.** RQ-12 comes first.
- **True size.** A brick course is about 7 cm, a siding board 10 to 20. Check against dated photographs.
- Walls slide past close to the rider: they need depth at 2 m and no shimmer at 100.
- Photographs hold their own light. Even it out, or every wall is lit twice.
- Plain materials show first and photographs fade in. The first pedal waits for none of them.

## Done when

- On the trial blocks, no pattern can be seen repeating from the saddle at 3, 15 and 60 m, by someone told to look for it.
- Lanes, crossings and stop lines read as well as before at every distance and in every light.
- Within the agreed level budgets, by [CHORE-16](../chores/chore-16-a-memory-command.md)'s command.
- `low` on WebGL 2 is unchanged.

## Not tested

Everything. The sizes are arithmetic.
