# FRQ-29: A binary city pack

Status: partly in [cycle 9](../cycles/cycle-9-photoreal.md): streets, records and heights packed smaller; tiles are still text. Before: requested, 2026-12-27, as part of [FRQ-24](frq-24-world-class-speed.md). Requirements: CITY-1, CITY-3. Evidence: [research 9, finding 8](../research/09-performance-investigation.md#8-the-pack). Builds part A of [FRQ-9](frq-9-load-as-you-ride.md) and [ADR 0003](../adr/0003-load-the-city-in-tiles.md). Owner: `geospatial-engineer` agent; the format by the `architect` agent.

## Request

A pack that is about half the size to download and needs almost no work to read.

## Today

Pack version 7, San Francisco. MB.

| File | As written | Sent (gzip) | When |
|---|--:|--:|---|
| `ground.bin`: heights every 2 m for the whole city | 4.45 | 4.45 | Before the title screen |
| `streets.json` | 4.13 | 0.85 | Before the title screen |
| `city.json`, `far.bin`, `pack.json` | 0.80 | 0.13 | Before the title screen |
| 528 tiles of buildings, trees, signs and park things, as text | 16.39 | 5.31 | As you ride; about 35 before the title screen |

6.4 MB before the title screen, 4.45 of it heights for hills the rider may never see. Buildings are 13.7 of the 16.4 MB of tiles: 656,447 corners written out as decimal numbers.

Tried on the real pack, sizes only (`scripts/probes/pack.mjs`):

| Change | MB sent | Saving |
|---|--:|--:|
| Tiles: buildings and trees as whole centimetres from the tile's corner, each as its difference from the last, in as few bytes as it needs | 3.05 | 43% of 5.31 |
| Ground, the same heights, low and high bytes stored apart | 3.62 | 19% of 4.45, nothing lost |
| Ground in 5 cm steps | 2.22 | 50% |
| Ground every 16 m in 10 cm steps, for far hills | 0.09 | 98% |
| Brotli in place of gzip, for the tiles as they are | 4.04 | 24% |

## Scope

| Part | What changes | Needs first | Size |
|---|---|---|---|
| **A. Tiles as numbers** | A tile is one block of bytes: whole numbers, differences, short codes. The game reads it into arrays without reading text | The format, from [RQ-2](../research/10-performance-open-questions.md#rq-2-bake-it-build-it-in-a-worker-or-leave-it); rounding, from [RQ-6](../research/10-performance-open-questions.md#rq-6-how-coarse-can-the-pack-be-before-the-ride-changes) | Medium |
| **B. Ground as you ride** | Coarse heights for the whole city at the start, about 0.1 MB. Fine heights in the same 256 m tiles as everything else. This is ADR 0003's part A, with its gate | RQ-6 | Large |
| **C. Streets as columns** | `streets.json` as arrays of numbers by property. The list of places for search loads after the title screen | The format | Medium |
| **D. What the pipeline should do once** | Whatever RQ-2 moves from the player's machine to the build: far ground's colours, perhaps sidewalk shapes and simple far buildings | RQ-2 | Medium |
| **E. The best compression the host allows** | Each file compressed once at build time, in the form [CHORE-21](../chores/chore-21-choose-a-host.md) chooses | CHORE-21 | Small |

The streets, their stress levels and the search list still load whole: a route may cross the entire map.

## Watch out

- **Every feature keeps its source and date.** A block of bytes has no room for a stray field: the format must carry them, per file or per feature, and `CITY-2` ("how do we know, how old is it") must still be answerable for any street.
- **`unknown` needs a code of its own.** Never zero, never a default that looks calm. A test writes an unknown and reads it back for every property that can be one.
- **Rounding moves things.** State the step for each property in the pack's own notes. A stress level, a slope class or a right of way must not change: [RQ-6](../research/10-performance-open-questions.md#rq-6-how-coarse-can-the-pack-be-before-the-ride-changes) sets the test.
- **Ground that has not loaded.** A route's climb and stress must be the same whether or not the fine heights there have arrived; the bike never rides on heights that are missing. ADR 0003 has the rules.
- **Repeatable.** Two builds from the same inputs give the same hash, as now.
- **The Baku plan is in the same files.** [FRQ-12](frq-12-a-source-for-each-fact.md) changes how a pack names the source of each fact, and [the Baku lifecycle](../cycles/baku-lifecycle.md) holds San Francisco's and Saskatoon's packs byte for byte through each of its stages. A new format changes every byte: land it between stages, as one difference that is named and wanted, and agree both changes to the format in one decision record.
- **One reader.** The pipeline and the game read and write the pack with the same code in `src/world`, as now. `pipeline` uses only `world` and `geo`.
- **People must still be able to read a tile.** A small script that prints one as text, for debugging and for the fidelity check.
- **Old saves.** Rides and routes survive a new pack ([the quality PRD](../prd/02-quality.md)).
- **Both cities.** Saskatoon's tiles are smaller and its ground flatter; the saving will differ.

## Done when

- At most 1 MB is downloaded before the title screen and 3 MB before the first pedal, in San Francisco. A test holds megabytes per square kilometre, so a larger map adds only streets, search and coarse ground to the start.
- All tiles together are at most 3.1 MB sent.
- Reading a tile takes less of the page's thread than today. Today's cost of reading the text was not measured; measure it first.
- Every route in the route tests keeps its climb to within 1 m and its stress levels exactly (ADR 0003's gate).
- `npm run data:build` twice gives the same hash. `npm run check` passes. The [fidelity matrix](../prd/fidelity-matrix.md) says what rounding each property has.
- `npm run perf:tiles` at 5 Mbit/s never waits for a tile at the electric bike's top pedalled speed.

## Not tested

Only sizes. No game has read these bytes. How long reading takes, either way, is unknown. The ground experiments rounded heights and did not check a single slope.
