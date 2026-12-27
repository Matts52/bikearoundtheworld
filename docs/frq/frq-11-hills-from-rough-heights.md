# FRQ-11: Hills from rough heights

Status: requested, 2026-12-27. Raised by part 0 of [FRQ-10](frq-10-baku.md); the player has not asked for it by itself. Requirements: RIDE-1 (hills that feel like hills), CITY-1, CITY-2. Evidence: [research 7](../research/07-baku-data.md).

## Request

Ride hills that are about right in a city nobody has surveyed by laser, and be told that they are estimates.

## In short

- Baku's heights come from orbit, in cells of 24 by 31 m that see roofs. **As published they are useless for a street:** nearly a third of the street length would be steeper than 8%, and two sources agree on the grade, within 1 point, at one place in ten.
- A first, crude fit to the streets raised that to more than one in three. So there is a method to find, and it is not found yet.
- **Baku cannot pass the ground gate as written**, because there is no true grade to compare with. What it can do is give each block a grade and an honest band, and say so on screen.

## Today

| Where | What it does |
|---|---|
| `Records.surface` in `pipeline/frame.ts` | A city hands the build one height for any point. Both cities take it from a 1 m laser survey |
| `pipeline/build.ts` | Lays a 2 m grid, smooths it lightly, and stores centimetres |
| The HUD, the scout map, GPX files | Show grade and climb as plain numbers. Nothing can say "about" |
| Gate G3, [ADR 0001](../adr/0001-platform-and-architecture.md) | Streets smooth and within 1 point of real grade on 10 blocks |
| `evidence` in `src/world/evidence.ts` | Has no line about the ground |

## Scope

In order. Part 0 decides whether the rest happens.

| Part | What it gives | Size |
|---|---|---|
| **0. The spike** | Ten streets, fitted at least two ways, measured against data kept out of the fit, and rideable side by side. Code thrown away | Small |
| **A. The fit, in the pipeline** | Street heights solved on the lane graph: smooth along a street, equal where streets meet, near open cells, under the cells that see roofs, never below the sea. The ground between streets follows the streets | Large |
| **B. The band, and the mark** | Each block carries how far its grade can be trusted. Wherever grade or climb is shown, an estimate looks like one | Medium |
| **C. The check** | A row for the `fidelity-check` skill that fits a city like this: is the second source inside our band? | Small |

The ten streets, chosen to cover the cases: Neftçilər Avenue (flat, by the sea), Nizami Street and Rəşid Behbudov Street (gentle), İstiqlaliyyət Street and Azərbaycan Avenue (a slope, with tracks), Niyazi Street and Lermontov Street (climbing), Mehdi Hüseyn Street (60 m up to the Flame Towers), Böyük Qala Street (the Old City, narrow between walls), Bülbül Avenue (tall buildings on both sides).

The idea for part A is in [research 7](../research/07-baku-data.md#a-better-fit-the-idea-to-try). It is one idea. The spike may find a better one.

## Watch out

- **Never flatten to look calm.** A block with nothing to hold it says "grade not known". It does not say 0%.
- **One source gives the value.** The other two only widen or narrow the band ([ADR 0002](../adr/0002-data-and-licences.md), points 2 and 4).
- **Smooth matters more than exact at 10 m, and total climb matters most.** Jitter makes pedalling jerky. A route's climb decides which route a rider takes.
- **The sea is a floor.** The crude fit put a seafront avenue 7 m under it.
- **Buildings stand on this ground.** If it is wrong by a storey, doors float or sink.
- **Terraces and walls.** The hill has them, and a smooth surface does not. San Francisco's Palm Lane is the same fault (backlog 12).
- **The Caspian is falling**, about a metre between the 2000 and 2015 sources. Shore and level need one source and a date ([BUG-3](../bugs/bug-3-low-land-drawn-as-sea.md)).

## Done when

Numbers are proposals. The spike sets them.

- The spike's table is in its cycle record: for each method, how often it agrees with the checks on the ten streets, and what Matt said after riding them.
- At 20 blocks sampled before looking, the second source's grade lies inside the game's band at 18 or more.
- Fitted the same way, the three sources give the total climb of the ride from 28 May station to the Flame Towers within 15% of each other.
- No point of any street is below the sea, and no street has a step a wheel can feel.
- Every place that shows grade or climb marks an estimate, and not by colour alone.
- Two builds give the same bytes. The other two packs are byte for byte what they were.
- **Matt has ridden it and said yes.**

## Questions for the player

- **Are hills this rough worth having?** This is FRQ-10's first question, and part 0 exists to let you answer it from the saddle.
- "About 6%", or "4 to 8%"?
- Do you know anyone in Baku who would record one ride? A phone with a barometer would settle more than any dataset.

## Not checked

- Whether laser points from orbit can be fetched for this box, and how many there are.
- Whether open cells are common enough in the Old City to hold anything.
- How the bike's motion feels on a fitted street. Nobody has ridden one.
