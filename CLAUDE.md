# Bike game

Ride anywhere in a real city that looks like a photograph of itself. Free roam: no route planner, and no rule slows the bike. Cities: San Francisco, starting with the Wiggle, Saskatoon, New York and Baku. First player: Matt, the user. Free and open source (MIT). **Status: a first playable prototype**, built in `docs/cycles`.

## Commands
- `npm run check`: types, layers, harness and tests, a minute or two. Run after every change. Its tests try a sample of the slow cases; `npm run test:all` tries every seed, place and minute, before a release.
- `npm run data:get`, then `npm run data:build`: download the public data, then build the city pack. Rebuild after any change in `pipeline/`. `npm run stock` fetches and builds the photographs and models (`-- --only surfaces`); `-- --pin` takes down the hash of a new one. Both do every city, or one with `-- --city saskatoon`, `new-york` or `baku`. `play:shots`, `data:audit` and the `perf` commands take `--city` too.
- `npm run data:overview`: the city from above for the map one flies over, from a built pack and pictures from the air. `data:build` does it too. Takes `--city`.
- `npm run dev`: play at http://localhost:5173. `npm run build` makes the version to publish.
- `npm run deploy`: checks, builds and replaces the `gh-pages` branch, which GitHub Pages serves (docs/adr/0006-served-from-github-pages.md). **It publishes: only when Matt asks.** `-- --dry` pushes nothing. Rebuild the packs first if `pipeline/` changed.
- `npm run play:shots -- --tour`: pictures of every screen and hard place. The `run-game` skill has the rest.
- `npm run perf`: is riding smooth? Time per frame without the screen's limit, at three places and on one ride. `--all` for every place, or `-- --only valencia,market`. See the `perf-check` skill. All commands that measure take about a minute and `--city`.
- `npm run perf:tiles`: do tiles come in time? The bike is carried across the city for 25 seconds; frames held for tiles must be 0.
- `npm run perf:memory`: does memory grow? Slopes of three kinds of memory on a long carry. `-- --minutes 30` tests the budget.
- `npm run perf:counts`: is the picture heavier? Draw calls, triangles, megabytes against `scripts/counts.json`; `-- --write` keeps new ones, only in a commit that says why.
- `npm run perf:sim`: what does a step of traffic cost, and how much garbage does it make? No browser. `-- --src <older src>` compares two versions.
- `npm run perf:still`: does a stopped game rest? Pictures a second and how busy the computer is when paused, on the maps and on the menu, against a budget. After `npm run build`.
- `npm run perf:load`: time to first pedal, through the world map and straight into a ride, and what blocks the page, from an empty cache at 50 Mbit/s. **Fails when the start downloads more than `scripts/counts.json` says.** Under a minute a city, `--all` for four, after `npm run build`. Run after a change to the start, a pack or `stock`; `-- --write` keeps new numbers, only in a commit that says why.
- `npm run play:menus`: uses every menu by keys and by a simulated gamepad, changes city, and checks six window sizes, in under a minute. Run after a menu or HUD change.
- `npm run play:looks`: measures how the screens look: text size, contrast, cards over panels, what shows while waiting. About two minutes; `-- --prove` puts each fault back to show it is seen. Run after a menu or HUD change.
- `npm run traffic:report`: how traffic and people on foot behave at a city's hard places. Add `-- --people 0` to compare.
- `npm run design:deal -- "topic"`: deals six hands of idea cards for the `creative-design` skill; the same topic gives the same hands.
- `npm run check:places`: 20 random places beside the city's own records, San Francisco only, live, for you to judge.
- `npm run data:audit`: counts what public data holds for each pilot area, live. Add `-- --write` to save it.
- `npm run data:changes`: what changed on Baku's map since the pinned download, live. Builds nothing.

Add new commands here when they exist, not before.

## Architecture (docs/adr/0001-platform-and-architecture.md)
TypeScript and Three.js, browser first. City packs are built offline; the game never calls live map services.
`ui > app > render, audio > sim > world > geo`; `pipeline` uses only `world` and `geo`. `scripts/check-layers.mjs` enforces it.
- What differs by city is in `pipeline/<city>.ts` (sources) and `src/world/cities.ts` (units, default speed, credits, rides). Bridges make height depend on where you are: use `ground.on(edge, p)` or pass the rider's `z`.
- The lane graph is the core model. Drawing and traffic both derive from it.
- `geo`, `world` and `sim` are deterministic: no clock, no unseeded chance, no page access.
- SI units and local metres inside; the player's units on screen only.

## Rules
- Judge pictures against the reference game in `docs/research/12-how-the-reference-does-it.md`: does it look like a photograph of this city?
- Never call a street or route "safe". The game gives no advice for riding outside.
- Missing data is `unknown`, never a calm-looking default. Every feature keeps its source and date.
- One source per property per city, or per part of a city with a line between them (San Francisco's buildings). No Google, Apple or Bing content as input, even by tracing (docs/adr/0002-data-and-licences.md).
- Everything other people made has a row in `pipeline/stock/ledger`: CC0, CC BY, MIT, OFL or Apache only (docs/adr/0005-photographed-materials-and-models.md).
- Playtests and measurements answer one question in about a minute. No long sessions.
- Speed is part of done: a change that adds to the scene, the city pack, start-up or the frame loop gets an allowance from the `performance-engineer` agent and a before and after measurement.
- `data/raw`, `data/packs` and `docs/research/data` are generated. Change the script and rebuild.
- Tie claims to evidence (docs/prd/02-quality.md). Say what was assumed and what was not tested.

## Working in cycles
Use the `sdlc-cycle` skill to build, the `critique-cycle` skill to judge, and the `creative-design` skill when a design question is open. Specialists are in `.claude/agents`; critics never review their own work. Give each file one owner at a time.
Requirements are in `docs/prd`, status in `docs/prd/fidelity-matrix.md`, next work in `docs/backlog.md`, findings in `docs/critiques`, requests in `docs/frq`, bugs in `docs/bugs`, work nobody plays in `docs/chores`, records in `docs/cycles`, ideas and design choices in `docs/design`, reasons in `docs/research`.
