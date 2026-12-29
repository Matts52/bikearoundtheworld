# FRQ-58: No work the player cannot see

Status: parts A, B and C built in [cycle 10](../cycles/cycle-10-quiet-when-stopped.md); part D looked at there, with nothing to drop. Open: Matt's ten minutes with an ear on the fan, and the two questions below. Asked by Matt on 2026-12-28: reduce the system load, beside the load time. Requirement: RIDE-1 (the ride must stay smooth while this is built). Evidence: [research 15](../research/15-what-the-machine-does-when-the-player-stops.md). Sharpest piece: [BUG-55](../bugs/bug-55-stopped-screens-draw-at-full-rate.md). Lead: `gameplay-engineer` agent, with the `rendering-engineer` agent. Sits beside [FRQ-24](frq-24-world-class-speed.md), which owns the cost of a frame while riding; this request owns how often frames are made at all.

## Request

The game takes from the machine only what the picture needs. A stopped screen is nearly free. Menus idle coolly. A screen that refreshes faster than the game needs does not multiply the bill. The player hears the fan while climbing Twin Peaks at `high`, if ever — not on the pause screen.

## Today (2026-12-28, commit `70fb678`; numbers and caveats in research 15)

| Screen | What happens | Page thread busy |
|---|---|--:|
| Paused | The whole city rendered at 60 frames a second | 38 to 43% |
| 2D city map, still | The street map repainted every frame, the 3D city drawn covered beneath it | 99.9% |
| World-map menu, idle | The earth drawn at 60 frames a second in a worker; clouds drift at a pace a fraction of the rate would show equally well | 1.7 to 4.1% (the worker and the card pay the rest, unmeasured) |
| Any screen, 120 Hz display | Everything above twice, by code; nothing caps the rate | not measured |

## Scope

Parts ship alone.

| Part | What changes | Where | Owner |
|---|---|---|---|
| **A. Stopped screens draw on change** | The pause screen and the 2D map after their last change; the covered 3D view not drawn at all. This is [BUG-55](../bugs/bug-55-stopped-screens-draw-at-full-rate.md) | `src/app/game.ts`, `src/ui/play.ts`, `src/ui/mini.ts`, `src/render/view.ts` | `gameplay-engineer` and `rendering-engineer` agents |
| **B. A calm menu** | The world map's earth drawn at a gentle fixed rate when nothing is pressed or flown, full rate the moment the player moves it. Measure the worker first: nobody has | `src/ui/world/map.ts`, `src/ui/world/earth.worker.ts` | `gameplay-engineer` agent |
| **C. A frame-rate choice** | The game can hold a chosen rate (the screen's, 60, or half the screen's) instead of always drawing at whatever the screen asks. Default stays the screen's rate; the choice sits with the picture settings | `src/ui/play.ts`, `src/app/game.ts`, `src/ui/settings.ts` | `gameplay-engineer` agent |
| **D. The flight's underdraw, kept honest** | Under the fly-over map and arrival flight the 3D view draws covered today — partly deliberate warming ([BUG-42](../bugs/bug-42-freezes-just-after-the-start.md)). Decide what warming truly needs, keep that, drop the rest | `src/app/game.ts`, `src/ui/skymap.ts` | `rendering-engineer` agent |

## Watch out

- **Waking must be instant.** A skipped draw must not become a cold start: pipelines, tiles and textures stay resident, and the first frame after a press is no slower than any other. Measure the resume, not only the rest.
- **The simulation's truth is untouched.** Pausing already stops the world; part C changes when frames are *drawn*, never the fixed step. The same seed gives the same ride.
- **Smoothness beats thrift while riding.** Part C is a choice, not a new default; `npm run perf` and the ride's feel are the gates.
- **The traffic fade on the pause screen is a real animation** — draw until it rests, then stop.
- A browser that throttles `requestAnimationFrame` oddly (background windows, low-power modes) must degrade to today's behaviour, never to a frozen screen.

## Done when

Measured by the command [CHORE-31](../chores/chore-31-a-command-that-measures-the-game-at-rest.md) makes of `scripts/probes/still.ts`, on the reference machine ([CHORE-19](../chores/chore-19-name-the-machines.md)):

- Paused and the still 2D map: page thread busy at most 5% each.
- World-map menu idle: page thread at most 2%, and the earth worker's own rate stated and chosen on purpose.
- The frame-rate choice holds what it names, and the default screen rate behaves exactly as today.
- Riding numbers unchanged (`npm run perf`, `npm run perf:counts`), pictures unchanged (`npm run play:shots -- --tour`).
- **The player leaves it paused for ten minutes and the fan never comes on.**

## Questions for the player

- Should the game *default* to capping at 60 on screens above 60 Hz, or is the full rate part of "world class" for you?
- Is a battery-saver switch (lower rate, lower resolution together) worth a settings row, or is part C enough?

## Not tested

Everything in research 15's list: the card's power, the worker, battery drain, 120 Hz, a visible window, other browsers. No part is built.
