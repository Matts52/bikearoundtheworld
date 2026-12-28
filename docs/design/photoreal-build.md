# The photoreal, free-roam build: who makes what

2026-12-28. The working agreement for [FRQ-34](../frq/frq-34-photoreal-city.md), [FRQ-53](../frq/frq-53-world-map-menu.md) and the player's request of today. Decided by Matt: **photorealism is the goal, the reference is [Ride a bike through New York](https://bikenyc.netlify.app/), route planning goes, free roam stays, nothing slows the bike by rule.** That accepts [ADR 0005](../adr/0005-photographed-materials-and-models.md) and closes [CHORE-26](../chores/chore-26-agree-direction-and-budgets.md).

## What it must look like

A photograph taken from a bike. Sun low enough for long shadows, deep blue sky with real clouds, dark cracked asphalt, brick with depth at windows and doors, bare branches and leaves you can see through, cars with reflections, people with faces and clothes. Nothing pastel, nothing smooth and one colour, no blobs. New York is judged first, since the reference can be held beside it; then San Francisco, Saskatoon, Baku, which must each look like themselves.

## Rules for every builder

- Take nothing from the reference game's own files. Learn from looking at it.
- Every borrowed file has a row in `pipeline/stock/ledger/<kind>.json`, and a step in `pipeline/stock/steps/<kind>.ts` that makes the game file. CC0, CC BY, MIT, OFL, Apache only. `npm run stock -- --only <kind> --pin` fetches, takes down the hash, and builds.
- Raw files and game files are not committed; the ledger and the steps are.
- Materials are `MeshStandardNodeMaterial` (or Physical), lit by the photographed sky. Surfaces come from `src/render/stock.ts`.
- The game must start and be playable before, and without, any of the stock files.
- Few draws: instances, merged meshes, texture arrays. Think of 60 frames a second at 1440p on an M1 Pro, and 1 GB on the graphics card in all.
- Change your own files only. Need something elsewhere: make the smallest change that adds, and say so in your report.

## Interfaces that are fixed

`Look.hour`, `Look.orbit`, `Look.pose`, `Look.above` in `src/render/view.ts`; `Facts` and `PackStreets.spots` in `src/world/pack.ts`; `src/render/stock.ts`.

## Owners

| Part | Files | Tasks |
|---|---|---|
| Light | `view.ts` (not the camera), `air.ts`, `presets.ts`, `finish.ts`, `stock.ts` | FRQ-31, 35, 45, 47, CHORE-14, BUG-21 |
| Fronts | `buildings.ts`, `walls.ts`, new `facade*.ts`, `towers.ts`, `src/world/fronts.ts` | FRQ-36, 37, 38, BUG-24, 25 |
| Shops and street things | `names.ts`, `things.ts`, `furniture.ts`, `src/world/masonry.ts` | FRQ-38, 42 |
| Ground | `land.ts`, `paint.ts`, `pavement.ts`, `bikeways.ts`, `bridges.ts`, `sea.ts` | FRQ-30, 36, 42, BUG-17, 18, 26, 27, 28 |
| Trees and parks | `trees.ts`, `street-trees.ts`, `parks.ts`, `parkland.ts`, `courts.ts` | FRQ-27, 39 |
| Vehicles | `vehicles.ts`, `movers.ts`, `pool.ts` | FRQ-26, 40, BUG-19 |
| People and rider | `walkers.ts`, `cyclists.ts`, `rider.ts` | FRQ-41, 44, BUG-20 |
| Riding | `src/app` (not `flight.ts`), `src/sim/bike.ts`, `pilot.ts`, `src/route`, `src/audio`, new `src/render/camera.ts` | Free roam, controls, FRQ-46, 48 |
| Menus | `src/ui` (not `skymap.ts`), `src/ui/style.css` | FRQ-18, 53, 25, BUG-10, CHORE-23 page |
| Flight | new `src/app/flight.ts`, `src/ui/skymap.ts`, `src/render/far.ts` | FRQ-43, the map you fly over |
| Records | `pipeline`, `src/world/pack.ts`, `cities.ts` | CHORE-24, spots, FRQ-29 |
| Simulation speed | `src/sim` but bike and pilot | BUG-23, FRQ-28, CHORE-17 |
