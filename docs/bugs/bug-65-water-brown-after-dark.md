# BUG-65: Water looks brown after dark

Status: open, 2026-12-28, found in [cycle 11](../cycles/cycle-11-many-hands.md). Severity: low.

## What happens

At night rivers and the sea take on a brownish tone. It was worse before cycle 11.

## Why

The glow of the city in `src/render/sky.ts` is what the water mirrors.

## Fixed when

Water at dusk and at night has been compared with dated photos of the same hour and matches.

## Where to start

`src/render/sky.ts`, `src/render/river.ts`.
