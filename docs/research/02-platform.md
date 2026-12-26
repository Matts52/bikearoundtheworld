# Research 2: Platform

Read December 2026. **Recommendation: TypeScript and Three.js (`WebGPURenderer`), playing in the browser first and wrapped in Electron later.** The decision and its exit gates are in [ADR 0001](../adr/0001-platform-and-architecture.md).

## Options

Judged for this project: one person with coding agents, a free and open-source game, open data, street-level riding, routes meant to be shared.

| | Three.js | Unity | Unreal | Godot | CesiumJS |
|---|---|---|---|---|---|
| Best possible picture | Good | Very good | Best | Good | Fair at street level |
| Works in a browser from a link | Yes | Yes, heavier | No practical export | Yes, heavier | Yes |
| Agent can build, run, test and see it from text and a terminal | Best | Improving; [official CLI](https://indexagentica.com/compare/game-engine-agent-tooling/) | [Experimental](https://indexagentica.com/compare/game-engine-agent-tooling/) | Good, headless | Good |
| Ready-made game tools | Few | Many | Many | Many | None |
| Geospatial plug-in | [3DTilesRendererJS](https://github.com/NASA-AMMOS/3DTilesRendererJS) | [Cesium](https://github.com/CesiumGS/cesium-unity) | [Cesium](https://github.com/CesiumGS/cesium-unreal) | Community | Built in |
| Cost | MIT | [Free under $200K](https://unity.com/products/pricing-updates) | [5% over $1M, as reported by Meta](https://developers.meta.com/horizon/documentation/unreal/unreal-oculus-license/) | MIT | Apache-2.0 |

Ratings without a link are judgement, not measurement. No engine was benchmarked for this.

## Why Three.js

1. **The critique loop is the method.** Agents must change something, run it, see it and measure it many times a day. Plain text and a browser make that cheap.
2. **The hard part is not rendering.** It is turning messy public data into correct lanes, slopes and junctions, and simulating traffic. None of the engines does that for us, and that code stays free of the engine.
3. **Sharing a route is sharing a link.**
4. **Smart trainers work** through Web Bluetooth in [Chrome on macOS, Windows, Android and ChromeOS](https://github.com/WebBluetoothCG/web-bluetooth/blob/main/implementation-status.md), and so in Electron. Not in Safari or Firefox.
5. **Open all the way down.** The game is free and open source, and so is every part of this stack. Price does not separate the options, since the others would also cost nothing at no revenue; closed or restricted engines would limit who can build and change it.
6. Quillody already proves the same stack: TypeScript, Electron, layered checks, browser tests.

## What it costs us

- The picture will not match Unreal. We choose a clean, slightly stylised look and spend detail on the road.
- We write our own streaming, level of detail and tools.
- `WebGPURenderer` [falls back to WebGL 2](https://threejs.org/manual/pages/webgpurenderer.html) by itself, but its API is [still moving between releases](https://www.utsubo.com/blog/webgpu-threejs-migration-guide). Pin the version and test both backends.
- City-scale frame rates are unproven here. That is the first gate.

## When to choose differently

- Photoreal visuals matter more than sharing and iteration: **Unreal**.
- Consoles or a large team: **Unity**.
- The Three.js gate fails after profiling: port `src/render` to Unity first. Packs, simulation tests and routes survive.
