# ADR 0001: Platform and architecture

Status: proposed, 2026-12-26. Accepted when the cycle 1 gates pass. Reasons: [platform research](../research/02-platform.md).

## Decisions

| # | Decision | Why | Rejected |
|---|---|---|---|
| 1 | TypeScript, Three.js `WebGPURenderer` with its WebGL 2 fallback. Browser first, Electron later | Fast build-see-critique loop; routes shared by link; open source throughout | Unreal, Unity, Godot, CesiumJS |
| 2 | **City packs** built offline from public data; the game never calls live map services | Works offline, repeatable, testable, no fees | Streaming Google or Cesium ion tiles |
| 2a | *Cycle 2:* streets, records and ground load whole; buildings, trees and signs in 256 m tiles near the rider | Planning needs every street; 9.7 by 3.3 km stays at 11 MB before the first pedal | Everything at once; streets in tiles too |
| 3 | A **lane graph** is the core model. Road surface, traffic, stress scores and routing all derive from it | They cannot disagree about where the bike lane is | Separate drawn and routed roads |
| 4 | Simulation is fixed-step, seeded and free of rendering | Replays, tests, and an engine change that keeps most code | Behaviour in scene objects |
| 5 | Simple bike motion and kinematic traffic, written by us | Predictable on slopes; a rider does not need a rigid-body bike | A full physics engine, unless a need appears |
| 6 | Local metres from a pack origin | Precise to millimetres; no projection error in physics | Web Mercator, about 26% stretched here |

## Layers

`ui > app > render, audio > sim > world > geo`, and `pipeline` (offline) uses only `world` and `geo`. `render` and `audio` do not import each other. (`src/route`, with stress scores, routing and GPX, was removed on 2026-12-28 with the route planner.) `npm run layers` enforces this and bans clocks and unseeded chance below `render`.

| Layer | Holds |
|---|---|
| `src/geo` | Units, coordinates, geometry, seeded chance |
| `src/world` | City pack types and reader, lane graph, ground height |
| `src/sim` | Traffic, people, signals, the player's bike |
| `src/render`, `src/audio` | What you see and hear |
| `src/app`, `src/ui` | Input, saving, modes; menus and HUD |
| `pipeline` | Download, clean, join, build packs |

## Gates

Measured, not argued. Each is a cycle 1 item.

| Gate | Pass | If it fails |
|---|---|---|
| G1 Drawing | The pilot area's buildings, ground and roads within the [frame budget](../prd/02-quality.md) on the reference machine | Profile, then compare one street in Unity with Cesium |
| G2 Streets | Lane shapes right at 8 of 10 hard junctions with little hand repair | Try the other converter, then kerb data, then a hand-corrected pilot |
| G3 Ground | Streets smooth and within 1 percentage point of real grade on 10 blocks | Fit street profiles to kerb and contour data |
