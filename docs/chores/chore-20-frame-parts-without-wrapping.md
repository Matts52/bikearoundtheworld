# CHORE-20: Frame parts without wrapping

Status: open, 2026-12-27. Wave 0 of [FRQ-24](../frq/frq-24-world-class-speed.md), world-class speed. Owner: the `gameplay-engineer` agent. Size: small. Needed before: CHORE-18; makes every later profile cheaper.

## Why

To learn what a frame is made of, `scripts/probes/frames.ts` wraps seventeen of the game's functions from outside. That breaks when a function is renamed, and the wrapping itself costs time.

## Scope

Give `Game.frame` and `View.draw` named spans for their parts (simulation, tiles, ground, sidewalks, people, traffic, culling, the renderer), kept in a small fixed array of numbers and filled only when a flag in the address asks for it. No clock is read below `render`: the layers rule holds. Show them in a small overlay with the same flag, with draw calls, triangles and memory.

## Done when

The probe needs no wrapping, the overlay shows the parts live, and with the flag off `npm run perf` is no slower: three runs each, in turns.
