# Bike game

Explore a real city by bike and find your own lower-stress routes. First city: San Francisco, starting with the Wiggle. First player: Matt, the user. Free and open source (MIT). **Status: planning. There is no game code yet**; `docs/cycles/cycle-1.md` is the first build.

## Commands
- `npm run check`: layers, harness and tests, in seconds. Run after every change.
- `npm run data:audit`: counts what public data holds for the pilot area, live. Add `-- --write` to save it.

Add new commands here when they exist, not before.

## Architecture (docs/adr/0001-platform-and-architecture.md)
TypeScript and Three.js, browser first. City packs are built offline; the game never calls live map services.
`ui > app > render, audio > sim, route > world > geo`; `pipeline` uses only `world` and `geo`. `scripts/check-layers.mjs` enforces it.
- The lane graph is the core model. Drawing, traffic, scores and routing all derive from it.
- `geo`, `world`, `sim` and `route` are deterministic: no clock, no unseeded chance, no page access.
- SI units and local metres inside; the player's units on screen only.

## Rules
- Say "lower stress", with the reason and data date. Never call a route "safe".
- Missing data is `unknown`, never a calm-looking default. Every feature keeps its source and date.
- One source per property per city. No Google, Apple or Bing content as input, even by tracing (docs/adr/0002-data-and-licences.md).
- Never reward dangerous riding.
- `data/raw`, `data/packs` and `docs/research/data` are generated. Change the script and rebuild.
- Tie claims to evidence (docs/prd/02-quality.md). Say what was assumed and what was not tested.

## Working in cycles
Use the `sdlc-cycle` skill to build and the `critique-cycle` skill to judge. Specialists are in `.claude/agents`; critics never review their own work. Give each file one owner at a time.
Requirements are in `docs/prd`, status in `docs/prd/fidelity-matrix.md`, next work in `docs/backlog.md`, findings in `docs/critiques`, records in `docs/cycles`, reasons in `docs/research`.
