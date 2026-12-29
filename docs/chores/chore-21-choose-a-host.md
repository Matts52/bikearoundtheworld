# CHORE-21: Choose a host

Status: open, 2026-12-27; **the host is chosen**, 2026-12-29: GitHub Pages, [ADR 0006](../adr/0006-served-from-github-pages.md). Left: measure the real site, and a second visit that downloads nothing, which Pages cannot do by headers. Wave 3 of [FRQ-24](../frq/frq-24-world-class-speed.md), world-class speed. Owner: the `architect` agent. Size: small. Needed before: FRQ-25 part D, FRQ-29.

## Why

No host has been chosen ([ADR 0003](../adr/0003-load-the-city-in-tiles.md), last risk). So nobody knows whether files will be compressed, how long they are kept, or how hundreds of small tiles behave. Measured here: brotli would send the tiles at 4.0 MB in place of 5.3 and the streets at 0.60 MB in place of 0.85. A second visit asks the server about all 42 files again and waits 40 ms for each answer.

## Scope

Write a short ADR: where the game is served from; which compression for which file; file names that carry the pack's hash so they can be kept for a year; which protocol; what a second visit costs. Measure a real deployment with `perf:load` on a real network once.

## Done when

The ADR is accepted, `npm run build` writes what the host needs, and a second visit downloads nothing and asks for at most one file.
