# BUG-66: A hydrant may stand or not by the order in which tiles arrive

Status: open, 2026-12-28, found in [cycle 11](../cycles/cycle-11-many-hands.md). Severity: low.

## What happens

Near short links inside a junction, whether a thing is placed asks `pavement.clear`, whose answer depends on the walls of the tiles open at that moment. The first answer is kept, and since [BUG-43](bug-43-street-things-are-not-solid.md) it also decides what the bike hits.

## Why

`put` in `src/world/furniture.ts` asks `Pavement.look`, which reads walls of open tiles only.

## Fixed when

The same tile gives the same things whatever else is open, held by a test that opens tiles in two orders.

## Where to start

`src/world/furniture.ts`, `src/world/pavement.ts`.
