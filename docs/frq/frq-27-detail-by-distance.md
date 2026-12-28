# FRQ-27: Detail by distance, and the far city

Status: built for trees, vehicles, people, fronts and the far city in [cycle 9](../cycles/cycle-9-photoreal.md). Before: requested, 2026-12-27, as part of [FRQ-24](frq-24-world-class-speed.md). Requirement: CITY-1. Evidence: [research 9, finding 2](../research/09-performance-investigation.md#2-what-a-frame-draws). Takes over part B of [FRQ-9](frq-9-load-as-you-ride.md). Owner: `rendering-engineer` agent; pack changes by the `geospatial-engineer` agent.

## Request

Spend triangles where the rider can see them. Draw a city to the horizon for less than the near streets cost today.

## Today

A frame at `high` is 2.5 to 4.0 million triangles. At `low` it is still 1.7 million.

| Thing | Triangles each | In a frame on Valencia | Note |
|---|--:|--:|---|
| A parked car further off | 1,220 | 1,005,000 | 9,795 of them held; a car 300 m away covers a few dots |
| A parked car beside the rider | about 11,400 | 454,000 | Ten cars |
| Trees and street furniture | varies | 418,000 to 716,000 | Highest in the Panhandle |
| Moving cars and cyclists | varies | 283,000 to 426,000 | |
| A person on foot | about 1,000 | 91,000 | 90 people |
| The rider | 10,266 | 28,000 with shadow | Always close: worth it |
| Buildings | | 396,000 to 737,000 | Only within 950 m. Beyond that, nothing stands: from a hilltop the far city is bare ground |

## Scope

After [FRQ-26](frq-26-a-lighter-scene.md) part A, which puts far cars in pools where levels of detail are easy.

| Part | What changes | Size |
|---|---|---|
| **A. Parked cars in three steps** | The full model beside the rider, today's simple one in the middle distance, a box of a few dozen triangles beyond | Medium |
| **B. Trees and furniture by distance** | Find what the pools already do; add a far level that is a few triangles, or a flat picture that turns to the rider | Medium |
| **C. Traffic and people by distance** | Simpler models far off. **Never so simple that a moving car, a cyclist or a person cannot be told apart** | Medium |
| **D. The far city** | Plain blocks for buildings beyond the near tiles, made by the pipeline, in one or two draws. A city to the horizon | Medium; with [FRQ-29](frq-29-a-binary-city-pack.md) |
| **E. A `low` that is light** | At most a third of `high` in triangles and draws, so a weak machine has somewhere to go ([FRQ-31](frq-31-steady-frames-on-any-machine.md)) | Small, once A to C exist |
| **F. Shadows from near things only** | With [RQ-4](../research/10-performance-open-questions.md#rq-4-what-do-shadows-cost-and-what-is-cheaper) | Small |

## Watch out

- **What a rider must react to stays readable.** A car about to pull out, a door zone, a person stepping off a kerb, a signal's colour. At 11 m/s, 100 m is nine seconds: detail may fall with distance, meaning may not.
- **No popping.** A change of level should happen where it cannot be seen: far enough, or blended. Judge it in motion at riding speed and at 45 km/h downhill, not in stills.
- **True sizes.** A box for a far car is the car's own length, width and height. A far building is its own outline and height from the same source, with its date.
- **A far building that is not loaded must not look like open ground** on the small map or in the view.
- **Fog and dusk** hide far things already (`seen` in `src/render/presets.ts`): use that, do not fight it.

## Done when

- At most 1.5 million triangles a frame at `high` and 0.6 million at `low`, at Valencia, Market and the Panhandle.
- The graphics card's time, once [CHORE-14](../chores/chore-14-time-the-graphics-card.md) can read it, is lower than before at two dots per pixel.
- From three hilltops, pictures show a city to the horizon (FRQ-9's own test).
- A recorded ride, watched by someone who did not build it, shows nothing popping into place near the street. The `fidelity-auditor` agent finds no thing whose size changed.
- The first download grows by no more than the far city's own file, with its size stated.

## Not tested

Nothing is built. How many triangles the eye needs at each distance is judgement until pictures are compared. What the card gains from fewer triangles is unknown: the commands cannot see it.
