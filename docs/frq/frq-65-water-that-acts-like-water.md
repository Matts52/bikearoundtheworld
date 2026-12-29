# FRQ-65: Water that looks and acts like water

Status: A, B and C built in cycle 11, not yet reviewed and not yet seen by Matt; D declined on cost. Requested by Matt on 2026-12-28: "make it so the water actually looks real not just a painted blob... and hopefully acts a bit real". Requirement: CITY-1. Builds on [FRQ-63](frq-63-water-that-lies-flat.md), which gives rivers a level and a shore; this one makes the surface alive. Evidence: [research 16](../research/16-saskatoon-and-baku-truer-to-life.md).

## Request

Looking at any water in the game, it moves, catches the sky, and meets the land the way real water does — in Saskatoon above all, where today the river is a flat painted sheet.

## Today

The game already owns most of the look and does not use it where Matt looked. `waves` in `src/render/ground.ts` is four octaves of wind-scaled drifting slopes; the photographed sky does the shining off their lean; `DEEP` holds a depth colour per city, Saskatoon included; far off the waves blur into a rougher sheet as real ones do. But the shader runs only where `wet` says sea, and `wet` comes from `Ground.isSea` — false everywhere in Saskatoon ([BUG-56](../bugs/bug-56-the-river-is-not-level.md)). So Baku's and San Francisco's seas live, and every river is a motionless picture painted onto the ground.

What no water has, sea included:

- **Current.** Waves drift by the wind alone (`air.sway`). A river reads wrong without a steady drift downstream.
- **A shore that acts.** The waterline is a hard cut and a 40 cm brink. Real banks show a darker wet band, and the line itself breathes a little.
- **Reflections of things.** Only the sky stands in the water. A bridge over a calm river casts nothing.

## Scope

**A. Rivers join the living water.** Once FRQ-63 gives the river rings and levels, the flat sheet takes the same material as the sea: waves, sky shine, the Saskatoon `DEEP` colours that already wait in the code. Mostly wiring, not new shading.

**B. Current.** Each reach knows its downstream direction from the level chain of FRQ-63. The wave octaves gain a steady drift along it — a metre a second reads right and is INVENTED; say so. Wind still roughens the surface across it. The sea keeps wind alone.

**C. The shore acts.** A darker, slightly glossy wet band on the land within ~25 cm above the waterline, and the water's edge modulated by the slowest wave octave so the line is not frozen. Below the weir by the university, a short stretch of broken white — the one place the river visibly churns. All painted, no geometry moving.

**D. Things stand in the water — if it pays.** Choose one and measure it: a planar mirror pass for the flat sheet (right, costs a scene render), or screen-space reflection (cheaper, smears at edges), or keep sky-only (free, and calm water at a distance mostly shows sky anyway). The `performance-engineer` agent prices each; Matt sees a picture of the winner beside a dated photo of the real river before it is kept. It is acceptable for this part to be declined on cost.

## Watch out

- **The game at rest stays at rest.** Cycle 10 made stopped screens draw only what is new ([FRQ-58](frq-58-no-work-the-player-cannot-see.md)); `air.time` runs on three's clock even when paused. Moving water must not quietly resurrect full-rate drawing on the pause screen — `npm run perf:still` gates it.
- Current speed and wave height are INVENTED, not measured; the street panel and build report must not claim otherwise. No claim about real flow, depth or safety of the water — the rule that the game gives no advice for outside applies to rivers too.
- `sim`, `world` and `geo` stay deterministic: everything here lives in `render` off the shared `time` uniform.
- Speed is part of done: allowance first, `npm run perf -- --city saskatoon` and `perf:counts` (on the [CHORE-32](../chores/chore-32-counts-and-tiles-for-saskatoon-and-baku.md) baseline) before and after. Part D is the only part likely to cost real frame time.

## Done when

- The river at River Landing, Meewasin Trail and both bridges moves, mirrors the sky, and drifts downstream; a minute of riding beside it has been watched, not just a still.
- The wet band and the breathing waterline show in the tour pictures; the weir churns.
- Paused over water, the game draws no more than `perf:still`'s budget allows.
- Frame time within the allowance in all four cities; Baku's and San Francisco's seas look no worse than before.
- Matt says it reads as water.

## Not checked

- What the South Saskatchewan actually looks like week to week (ice much of the year; winter is backlog item 33, not this request).
- Whether WebGL 2 fallback handles any reflection choice in part D; the fallback budget is FRQ-24's.

## What was built, cycle 11

- **A and B.** `src/render/river.ts` draws the river as one sheet from end to end with the sea's material. Its waves are 0.42 of the sea's height and drift downstream at 1 m/s. Both numbers are INVENTED.
- **C.** The ground shader darkens the bank up to about 25 cm over the water and moves the water's edge with slow noise. Under the weir the water is white and fades over 70 m. INVENTED, and all paint. The wet band uses one height, the level in the riding box, so it is missing where the river stands higher or lower. Baku's quay and San Francisco's beaches do not have it.
- **D is declined this cycle, on cost.** The cycle's allowance is +0.3 ms on the middle frame in Saskatoon and 4 draw calls; a mirror needs the scene drawn a second time. No version was built or measured, so this is a judgement and not a price. Only the sky stands in the water.

`npm run perf:still -- --city saskatoon`: 0 pictures a second when paused and on the plain map, within budget.

Looked at in stills only: nobody has watched the river move for a minute, so the drift and the breathing edge are not judged in motion. In stills the wet band shows from close by and hardly from the saddle, the edge of the water on it is ragged, and the bank drops to the water as a low streaked wall. The weir shows a white line and streaks; it lies outside the riding box, so it was seen with a camera placed by hand. The WebGL 2 fallback was not tried.
