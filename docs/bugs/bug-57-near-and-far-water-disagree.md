# BUG-57: Near water and far water are two different waters

Status: fixed in cycle 11, 2026-12-28, not yet reviewed. Found 2026-12-28 in pictures taken for [research 16](../research/16-saskatoon-and-baku-truer-to-life.md), after Matt said the water has a lot of messed-up areas. Severity: high where a bridge shows both at once. Owner: the `rendering-engineer` agent.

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

## What it was, and what was built, cycle 11

The cause was not the one written above. `far.ts` is only drawn from the air, not while riding, so neither its glint nor tone mapping made the white sheet on the bridge. The water's colour in `src/render/parkland.ts` was read by `pen.ts` as the blue of a tennis court, so rivers, lakes and the East River were drawn as painted asphalt. Asphalt against the sun is a wide pale sheet; away from the sun it is flat blue.

- Inland water now has the colour that `pen.ts` knows as water, so the waves run on it, in all cities.
- Saskatoon's river is one sheet from end to end (`src/render/river.ts`): no line where near tiles stop.
- Plain ground far off and the hills beyond the pack use the same water colours where they are wet.
- `far.ts` uses those colours too, and its glint is wide and weak instead of narrow and strong.
- One fault showed only after that: at a slant the river looked like brown mud, because the light has house fronts painted round the horizon (`sky.ts`) and flat water mirrored them. The water's normal now leans to the viewer at a slant, as the visible sides of real waves do. By how much is JUDGED BY EYE. It changes the sea in San Francisco and Baku as well.

Looked at, old build and new: River Landing, Meewasin Trail, Broadway Bridge towards the sun, University Bridge, Williamsburg Bridge, the bay in San Francisco, Baku's quay by day and in the evening, and three cities from the air. The bay from Twin Peaks was not judged: the view there did not show it.

Still open: after dark water is brownish, because the light of the city is added to the whole sky (`GLOW` in `sky.ts`). It was browner before this change.
