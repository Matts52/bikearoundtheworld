# FRQ-26: A lighter scene

Status: partly in [cycle 9](../cycles/cycle-9-photoreal.md): pools and fewer draws, but more triangles. Before: requested, 2026-12-27, as part of [FRQ-24](frq-24-world-class-speed.md). Requirement: CITY-1. Evidence: [research 9, findings 1 and 2](../research/09-performance-investigation.md#1-a-frame-is-nearly-all-renderer). Owner: `rendering-engineer` agent.

## Request

Draw the same city with far fewer objects and draw calls, so a frame's script time falls by half or more.

## Today

`renderer.render` is 94% of a frame's script time, 8.4 to 9.5 ms. Its cost follows the number of objects it must visit and the number of draws it must issue, twice over: once for the camera and once for the sun's shadows.

| Valencia Street | Objects in the scene | Draws | The waste |
|---|--:|--:|---|
| Parked cars further off | 1,792 | 144 | A mesh per tile, per 128 m cell, per model, in two parts |
| Buildings, landmarks, poles and lamps | 540 | 234 | Eight wall styles a tile, each its own mesh and material |
| Ground pictures and plain squares | 321 | 75 | 160 plain squares for the whole map, 120 of them shown, under the pictures |
| Wires, street names, shop boards, park meshes | 235 | 45 | Small things, one mesh each |
| Moving cars and cyclists | 78 | 101 | |
| Trees and furniture in pools | 65 | 87 | Already pooled: this is what the rest should look like |
| The rider | 24 | 48 | 24 meshes for one bike and one person |
| **All** | **3,167** | **773** | Without shadows: 578 draws |

On top of that the game itself visits every object each frame: `View.cull` measures 2,700 of them against the rider.

## Scope

Parts A, B, F, G and H need no research and can start now. C, D and E wait for [RQ-1](../research/10-performance-open-questions.md#rq-1-which-of-the-renderers-fast-paths-pay) and [RQ-4](../research/10-performance-open-questions.md#rq-4-what-do-shadows-cost-and-what-is-cheaper).

| Part | What changes | Where | Size |
|---|---|---|---|
| **A. Far parked cars in pools** | One pool per model for the whole view, filled from the cells near the rider, as trees are. 1,792 objects become about ten | `src/render/movers.ts` | Medium |
| **B. The rider in few meshes** | Parts that share a material and move together are one mesh | `src/render/rider.ts`, `src/render/cyclists.ts` | Small |
| **C. A tile's buildings as one mesh** | Wall style as a number per corner, one material for all. Then, if RQ-1 says so, all open tiles in one batch | `src/render/buildings.ts` | Medium |
| **D. Say what never changes** | Whichever of `static`, bundles and world matrices set once RQ-1 finds worth it | `src/render/view.ts` and the tile builders | Small to medium |
| **E. Cheaper shadows** | What RQ-4 recommends: a map redrawn only when it must be, and fewer things casting | `src/render/view.ts` | Medium |
| **F. Small things together** | Wires, name plates and boards of a tile joined, or pooled across tiles | `src/render/names.ts`, `src/render/things.ts` | Small |
| **G. Plain ground as one mesh** | The 160 squares under the pictures become one | `src/render/land.ts` | Small |
| **H. Cull by tile, not by object** | Test a tile's distance once; touch its objects only when the answer changes | `src/render/view.ts` | Small |

**Not asked for here:** fewer triangles ([FRQ-27](frq-27-detail-by-distance.md)), a different ground ([FRQ-30](frq-30-ground-without-big-pictures.md)), smaller corners in memory ([BUG-21](../bugs/bug-21-graphics-memory.md), though part C should do both at once).

## Watch out

- **A big object cannot be skipped by halves.** One mesh for a whole tile is drawn even when most of it is behind the rider. Count triangles sent to the card before and after, not only draws.
- **Tiles come and go.** A pool or batch must take a tile in and out without rebuilding the rest. Measure the cost of a tile arriving ([BUG-22](../bugs/bug-22-tile-slices-overrun.md)) as well as the steady frame.
- **Parked cars that pull out** are swapped for moving ones (`Leaving` in `movers.ts`). The swap must not flicker or double.
- **A stale bundle shows the wrong thing.** Signal lamps change, cars leave, light changes at dusk. Whatever is marked unchanging must really be so.
- **WebGL 2** gets no gain from bundles. It must still be right, and no slower.
- **Do one part at a time** and measure it alone. Parts that share `view.ts` run one after another.

## Done when

At Valencia, Market and the Panhandle, at `high`, counted by `scripts/probes/calls.ts` or the gate from [CHORE-18](../chores/chore-18-a-gate-on-counts.md):

- At most 500 objects in the scene and 250 draws a frame.
- Script time in a middle frame at most 4 ms on the 75 second ride, and 8 ms at the 99th percentile, with FRQ-27. Each part states its own gain.
- The renderer's garbage, 396 MB in 30 seconds today, falls with the objects.
- A tile's arrival costs no more than before.
- Pictures from `npm run play:shots -- --tour` show no change that someone who did not build it can find, at day and dusk.
- `npm run perf -- --webgl` is no worse.

## Not tested

No part is built. The claim that cost follows objects comes from a profile of one build on one machine; nobody has removed objects and seen script time fall, except by hiding whole kinds at `low` (478 draws, 4.5 to 5.8 ms against 7.5 to 8.5). The graphics card's side is unknown until [CHORE-14](../chores/chore-14-time-the-graphics-card.md).
