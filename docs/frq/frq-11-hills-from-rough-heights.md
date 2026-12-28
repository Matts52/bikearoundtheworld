# FRQ-11: Hills from rough heights

Status: **built**: Copernicus heights, every hill an estimate with a band, 2026-12-28. **Nobody has ridden these hills.** Raised by part 0 of [FRQ-10](frq-10-baku.md); the player has not asked for it by itself. Requirements: RIDE-1 (hills that feel like hills), CITY-1, CITY-2. Evidence: [research 7, heights](../research/07-baku-heights.md). Source, terms and gate: [ADR 0004](../adr/0004-cities-without-official-records.md).

## Request

Ride hills that are about right in a city nobody has surveyed by laser, and be told that they are estimates.

## In short

- Baku's heights come from orbit, in cells of 24 by 31 m that see roofs. **As published they are useless for a street:** nearly a third of the street length would be steeper than 8%.
- **A better fit was found.** Roofs count as ceilings, streets are made smooth, and no street lies below the sea. With Copernicus 51% of points agree with a source kept out of it, within 1 point of grade. The crude fit had 36%.
- **It is still an estimate, about 3 points either way.** "About 6%" means "3 to 9%". The climb of a whole ride is sounder: 98 to 108 m to the Flame Towers by four files.
- **Baku does not pass the ground gate G3, and no 30 m file can.** So every hill is marked as an estimate.
- **Copernicus gives the heights.** Matt chose it on 2026-12-27 over NASADEM, which has no restrictions and is less accurate. What he was told, and what the licence asks: ADR 0004. NASADEM is the way back.

## Before this request

| Where | What it did |
|---|---|
| `Records.surface` in `pipeline/frame.ts` | A city hands the build one height for any point. Both cities took it from a 1 m laser survey |
| `pipeline/build.ts` | Laid a 2 m grid, smoothed it lightly, and stored centimetres |
| The HUD, the scout map, GPX files | Showed grade and climb as plain numbers. Nothing could say "about" |
| Gate G3, [ADR 0001](../adr/0001-platform-and-architecture.md) | Streets smooth and within 1 point of real grade on 10 blocks |

## Scope

| Part | What it gives | State, 2026-12-27 |
|---|---|---|
| **0. The spike** | Ten streets, fitted at least two ways, measured against data kept out of the fit. Code thrown away | **Done**, five ways, four files. Not ridden: the trial had no ride in it |
| **A. The fit, in the pipeline** | One ground, solved under roofs and never below the sea, then street heights smooth along a street and equal where streets meet, then the ground laid to meet them | Being built, in `pipeline/baku-ground.ts` |
| **B. The band, and the mark** | Each block carries how far its grade can be trusted. Wherever grade or climb is shown, an estimate looks like one | The type and the marks on screen are built. The bands come with part A |
| **C. The check** | A row for the `fidelity-check` skill that fits a city like this: do the checking sources lie inside our band? | The gate is written, in ADR 0004. To be run on the pack |

The ten streets, chosen to cover the cases: Neftçilər Avenue (flat, by the sea), Nizami Street and Rəşid Behbudov Street (gentle), İstiqlaliyyət Street and Azərbaycan Avenue (a slope, with tracks), Niyazi Street and Lermontov Street (climbing), Mehdi Hüseyn Street (60 m up to the Flame Towers), Böyük Qala Street (the Old City, narrow between walls), Bülbül Avenue (tall buildings on both sides).

Heights solved on the streets alone, the idea in [research 7](../research/07-baku-data.md#a-better-fit-the-idea-to-try), was tried and came second: it gives no ground under the buildings, and lies further from the laser from orbit.

## Watch out

- **Never flatten to look calm.** A block with nothing to hold it says "grade not known". It does not say 0%.
- **One source gives the value, and with the map its own band.** NASADEM and AW3D30 only check, and shape nothing we ship.
- **An easy check.** The band is wide: a city with no hills at all would pass 11 of the 20 blocks. Say so wherever "19 of 20" is written.
- **The words of the licence** go wherever these heights go: the screen, the pack, an exported ride.
- **Smooth matters more than exact at 10 m, and total climb matters most.** Jitter makes pedalling jerky. A route's climb decides which route a rider takes.
- **The sea is a floor.** The crude fit put a seafront avenue 7 m under it.
- **Buildings stand on this ground.** If it is wrong by a storey, doors float or sink.
- **Terraces and walls.** The hill has them, and a smooth surface does not. San Francisco's Palm Lane is the same fault (backlog 12).
- **The Caspian is falling**, about a metre between the 2000 and 2015 sources. Shore and level need one source and a date ([BUG-3](../bugs/bug-3-low-land-drawn-as-sea.md)).

## Done when

Numbers beside each line are the trial's, not the pack's. They must be taken again on the pack.

| | Trial |
|---|---|
| The spike's table is written down: for each method, how often it agrees with the checks | Done: research 7, heights |
| At 20 blocks sampled before looking, a source kept out of ground and band lies inside the band at 18 or more | 19 by AW3D30, 18 by NASADEM. An easy test |
| The sources, fitted the same way, give the climb from 28 May station to the Flame Towers within 15% of each other | 10%: 108, 99, 99 and 98 m |
| No point of any street is below the sea | None |
| No street has a step a wheel can feel | Grade changes by less than 0.84 points in 10 m at 99% of places. Nobody has felt it |
| Every place that shows grade or climb marks an estimate, and not by colour alone | Not judged here |
| Two builds give the same bytes. The other two packs are byte for byte what they were | The fit gave the same bytes twice. The build is still to be tried |
| Every duty of the Copernicus licence is met | **No.** Four are open: ADR 0004 |
| **Matt has ridden it and said yes** | **Open.** Only he can close it: item 0-3 of [cycle 4](../cycles/cycle-4-baku-0.md) |

## Questions for the player

- **Are hills this rough worth having?** This is FRQ-10's first question. Choosing the source did not answer it. The first build of Baku lets you answer from the saddle.
- "About 6%", or "4 to 8%"?
- Do you know anyone in Baku who would record one ride? A phone with a barometer would settle more than any dataset.

## Not checked

- Any street by eye or photo.
- Whether open cells hold enough in the Old City. The band there says how little we know, not what is true.
- How the bike's motion feels on a fitted street. Nobody has ridden one.
