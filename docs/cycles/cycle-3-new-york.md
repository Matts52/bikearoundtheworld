# Cycle 3: New York, over the East River

Goal: [FRQ-32](../frq/frq-32-new-york.md). Choose New York when starting, and plan and ride a route over each of its three bridges.

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| N-1 | 0 | A New York pack from the same commands | `data:get` and `data:build` make it; two builds give one hash; the other packs are unchanged, or each change is named |
| N-2 | 0 | Three long bridges | A route over each, no steeper than 11%; one ridden end to end in traffic; nobody falls off |
| N-3 | 0 | Honest about its records | Lights are said to be the map's; a corner without a record is unknown; no default looks calm |
| N-4 | 0 | Starts inside the budget | First pedal under 10 s in the speed script |
| N-5 | 0 | Critics who did not build it | No blocker open |
| N-6 | 1 | It looks like New York | Pictures of 20 places looked at; no garages or bay windows from San Francisco |

## Design

- **Area:** both banks of the East River, Greenwich Village to Williamsburg. **Assumed, not answered by the player.**
- **Sources:** [research 11](../research/11-new-york-data.md), [ADR 0002](../adr/0002-data-and-licences.md) points 16 and 17.
- **Bridges:** longer than any curve can follow, with trusses above and paths over roadways. `pipeline/bridges.ts` fits each place to the lowest readings around it when a city gives a reach; Saskatoon gives none and is unchanged.
- **Bikeways:** a street can say that both directions run beside one kerb (`bikeBoth`). Drawing, riding and traffic follow from the section.

## Not this cycle

Towers and cables on the bridges, buildings that step back, tunnels, part-time closures, the rest of the city.

## Result

| Item | Result and evidence |
|---|---|
| N-1 | Done. Saskatoon is byte for byte what it was (`2f1638ffa0db`). San Francisco changed on five pieces of street, where the map draws both directions on one kerb and the game had split them: Transverse Drive, Lincoln Way, one unnamed link |
| N-2 | Done. Tops at 42 to 49 m. `tests/manhattan-bridge.test.ts` rides one in traffic; `tests/railings.test.ts` steers into the railings from 2,172 places and nobody falls; in the build the critics saw, 209 did |
| N-3 | Done. Evidence, stress and route file name the source; 255 street ends unknown |
| N-4 | Done: 5.1 s on a busy machine. The first build took 13.5 s |
| N-5 | [Critique](../critiques/cycle-3-new-york.md): six blockers and three major faults fixed, after two rounds |
| N-6 | Partly: 15 places looked at, the rest not |

**Speed** (`perf` scripts; New York's column after the critics' first fixes; other work kept the machine busy, so compare within a line only):

| | San Francisco, before | after | New York |
|---|---|---|---|
| First pedal, two runs | 5.5, 4.8 s | 4.7, 4.5 s | 5.1 s |
| Download at start | 6.6 MB | 6.6 MB | 4.4 MB |
| Median frame, four scenes | 7.8 to 9.3 ms | 7.7 to 10 ms | 5.6 to 10.4 ms |
| 99th percentile frame | | | 13 to 32 ms |
| Frames held for tiles | | | 0 |

New York draws about 4.2 million triangles, more than San Francisco, and is the heaviest city.

Measured on: Apple M1 Pro, Chrome, 2026-12-27.
Not tested: a person riding it; frames on a quiet machine; San Francisco's speed after the critics' fixes; any street against a dated photo of today.
Surprises: a survey reads as "the ground" whatever it likes. It kept a railway as Broadway, a truss as a path, and cut Houston Street down to the highway beneath it. Every one of those passed the first tests, which only asked whether streets agree where they meet.
