# BUG-57: Near water and far water are two different waters

Status: open. Found 2026-12-28 in pictures taken for [research 16](../research/16-saskatoon-and-baku-truer-to-life.md), after Matt said the water has a lot of messed-up areas. Severity: high where a bridge shows both at once. Owner: the `rendering-engineer` agent.

![From Traffic Bridge: blue water under the railing, a white sheet beyond it](bug-57-white-water.jpg)

## What happens

From Traffic Bridge the water on one side is flat blue; past the bridge it is a blown-out white sheet to the far bank, with a hard line between the two. The same family of fault is already on the backlog for San Francisco ("the bay is white from Twin Peaks", backlog item 51). Saskatoon shows it worst because the seam cuts through the middle of a ride.

**Expected:** one water, the same colour and the same light, from the handlebars to the horizon.

## To reproduce

`npm run play:shots -- --tour --city saskatoon`, open `place-traffic-bridge.png`. Or ride onto Traffic Bridge and look east.

## Why

Two renderers draw water and do not agree:

- Near the rider, tiles paint the water area into the ground's picture (`src/render/paint.ts`), and the waves shader runs only where `wet` says sea (`src/render/ground.ts`) — which in Saskatoon is nowhere, since the pack has no shore ([BUG-56](bug-56-the-river-is-not-level.md)).
- Far off, `src/render/far.ts` blends land into its own sea colour by the `above-wet.webp` mask, with the sky's shine and the sun's glint added (`sea = deep... .add(sky.mul(shine)).add(air.sunColour.mul(glint))`). Against the sun that term saturates to white.

The two meet where the detailed tiles end, each with its own colour, light and height.

## Done when

- The glint on far water saturates no more than the near water's does; against the sun the far sheet stays water-coloured.
- At the seam the two waters differ by no visible line in the tour pictures of Saskatoon (Traffic Bridge) and San Francisco (Twin Peaks, the bay).
- `npm run perf -- --only broadway,river` before and after, within the allowance the `performance-engineer` agent sets (expected: none needed, a shader change).

## Not checked

- Baku's far sea against the sun: its tour pictures do not face it. One picture from the hill at dusk would tell.
- Whether the white is clipped by tone mapping or by the glint term alone; the fix should say which it was.
