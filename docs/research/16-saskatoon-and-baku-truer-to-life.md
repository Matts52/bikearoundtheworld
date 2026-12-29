# Research 16: Saskatoon and Baku, truer to life

Asked by Matt on 2026-12-28: the water has a lot of messed-up areas, buildings just aren't there yet — and can we do more, now that the recent performance work is in?

Method: packs rebuilt at this commit from the pinned raw data (Saskatoon `5bb0b8ce724e`, Baku `7a80a9c482ce`), the tour pictures of both cities looked at one by one, the river's heights sampled from the pack, the build reports read, and `npm run perf` run on both. Machine: Apple M1 Pro, **not quiet** (load 5 to 8); treat its frame times as rough.

## The water: what is wrong, exactly

Matt is right, and it is nearly all Saskatoon. Two faults, now filed:

1. **The river is not level** ([BUG-56](../bugs/bug-56-the-river-is-not-level.md)). Saskatoon's pack has no shore model, so the river is an OpenStreetMap area painted at the lidar ground's own height. Sampled every 25 m inside the ring, within the riding box: median 472.80 m, lowest 471.82, highest **490.40** — a 17.6 m swell by the east bank near University Bridge, and a 2 to 4 m bulge against the Traffic Bridge end, where the picture plainly shows water climbing the bank. 4.7% of samples sit more than 0.5 m off the median. Beyond the riding box the ring covers 9.1 by 11.5 km of the coarse far grid and spans 10.5 m.
2. **Near and far water disagree** ([BUG-57](../bugs/bug-57-near-and-far-water-disagree.md)). Tiles paint water one way; `src/render/far.ts` shades its water with sky shine and sun glint that saturate to white. From Traffic Bridge the seam is a hard line: blue on one side, a blown-out white sheet on the other. San Francisco's "the bay is white from Twin Peaks" (backlog 51) is the same family.

Baku's sea, for contrast, is right by construction — mapped coastline rings, one level from the radar survey, the shore cut along the line — and the Baku tour pictures show no water fault. The model Baku uses is what the river needs, plus one idea: a level per reach, held monotone downstream, so the weir by the university survives. That plan is [FRQ-63](../frq/frq-63-water-that-lies-flat.md).

Worth knowing before anyone writes a water shader: one exists. `waves` in `src/render/ground.ts` is four octaves of wind-driven drift, the sky mirrored off the waves' lean, and a Saskatoon depth colour already sits unused in `DEEP`. It runs only where the pack says sea — nowhere in Saskatoon — which is why the river is a motionless painted sheet. Giving rivers that living surface, plus a downstream current and a shore that acts, is [FRQ-65](../frq/frq-65-water-that-acts-like-water.md), asked for by Matt on the same day.

The lidar itself is good enough to supply the levels: 95% of river samples lie within ±0.5 m of the median. USGS practice for lidar DEMs is to flatten water bodies over 0.8 ha and rivers over 30 m wide bank to bank ([lidar base specification](https://www.usgs.gov/ngp-standards-and-specifications/lidar-base-specification-digital-elevation-model-surface)); NRCan's HRDEM evidently did not flatten this reach, so we do it ourselves, from the survey's own cells, named as the survey's reading on its day.

## The buildings: where they are missing, and where they only seem to be

Inside the riding areas, coverage is better than it looks:

| | Saskatoon | Baku |
|---|---|---|
| Buildings in the pack | 6,425 | 1,653 |
| Street edges with no building within ~200 m | 0 of 2,093 | not counted |
| Heights | 6,424 from the lidar surveys | mapped 31, from floors 831, inferred 569, **unknown 222** |

What makes "buildings just aren't there" true is the view **past the boxes**. From Traffic Bridge or River Landing the far bank is a bare grey plain: the map query covers only the riding box and the build keeps buildings within 150 m of it (`inArea(r[0], 150)` in `pipeline/saskatoon.ts`), the build report says "tall buildings kept for the skyline: 0" for both cities (`core` is unset), and the overview's "around" layer knows only New York's city list. The far mesh was built to draw every building cheaply and has nothing to draw. That plan is [FRQ-64](../frq/frq-64-the-city-beyond-the-boxes.md).

Sources, should OSM prove thin beyond the boxes in Saskatoon:

- Statistics Canada's [Open Database of Buildings](https://www150.statcan.gc.ca/n1/pub/34-26-0001/2018001/metadata-eng.htm) (Open Government Licence – Canada) compiles municipal footprints, but its Saskatchewan sources list Regina; Saskatoon was not confirmed in it.
- NRCan's [Automatically Extracted Buildings](https://open.canada.ca/data/en/dataset/7a5cda52-c7df-427f-9ced-26f19a8a64d6) delineates footprints from lidar and imagery, Canada-wide and non-duplicated; its licence field was not read. If it covers Saskatoon under the Open Government Licence, it pairs lawfully with heights we already compute from the same lidar — but that is two sources for one property unless the map's outlines yield to it wholesale, per [ADR 0002](../adr/0002-data-and-licences.md).
- **Not allowed**: Microsoft's and Google's ML footprints, and anything in Overture derived from them — traced from imagery we may not use.
- [The city's open data portal](https://saskatoon.ca/services-residents/connect-your-city/open-data) was searched but no footprints layer was confirmed; worth one more look by whoever picks up FRQ-64.

For Baku there is no second source; beyond-the-box coverage is whatever OpenStreetMap has, honestly thin where it is thin. The 222 buildings with unknown heights already draw as "height not known" per [FRQ-16](../frq/frq-16-buildings-and-trees-without-a-survey.md). The Maiden Tower, checked by hand, **is** in the pack (29.5 m, 9 floors, mapped) — it is plain because landmark façades beyond the Flame Towers and the walls are still open work ([BUG-53](../bugs/bug-53-baku-not-photoreal.md), "Left"; backlog 57).

## The headroom: can we afford more?

Frames, yes. The committed counts (`scripts/counts.json`) are the clean evidence: New York 2nd Avenue, the heaviest shipped scene, runs 979 draw calls, 8.0 M triangles and 1,145 graphics MB inside budget; Baku's places run 389 to 588 calls and 1.3 to 3.1 M triangles at 870 to 885 MB. Saskatoon has no counts entry at all — its scenes are the lightest in the game by inspection, and [CHORE-32](../chores/chore-32-counts-and-tiles-for-saskatoon-and-baku.md) adds the baseline before anything grows. So both cities sit at roughly half the proven draw-call envelope and well under half the triangles: room for far buildings, a skyline and flat water, through the usual allowance.

Memory, no. Graphics memory brushes its 1.2 GB proposal already ([BUG-46](../bugs/bug-46-memory-over-budget.md)), so FRQ-64's far buildings must be a few merged meshes, not objects. And this machine's frame times (medians 11 to 15 ms at load 5 to 8, against 6 to 8 ms measured for BUG-53) mostly show that [CHORE-29](../chores/chore-29-measure-on-a-quiet-machine.md), the quiet-machine baseline, is still the missing instrument.

## The tasks, in the order that pays

1. [BUG-56](../bugs/bug-56-the-river-is-not-level.md) + [BUG-57](../bugs/bug-57-near-and-far-water-disagree.md) via [FRQ-63](../frq/frq-63-water-that-lies-flat.md): the river lies flat, one water near and far. Pipeline and render; no new data to license.
2. [FRQ-65](../frq/frq-65-water-that-acts-like-water.md): the water lives — the waves, sky shine and depth colours the renderer already owns reach the rivers, plus a downstream current and a shore that acts. Asked for by Matt in the same breath; most of it is wiring what exists.
3. [CHORE-32](../chores/chore-32-counts-and-tiles-for-saskatoon-and-baku.md): the Saskatoon baseline, so 4 can be judged.
4. [FRQ-64](../frq/frq-64-the-city-beyond-the-boxes.md): the city beyond the boxes — far buildings and a skyline for both cities.

## Assumed, and not tested

- The 17.6 m swell was not visited in play; it was found by sampling and is near the weir, which may be real relief wrongly smeared. The bug says to check before smoothing.
- Frame times above came from a busy machine and are labelled so; nothing here rests on them. The counts rest on committed baselines.
- Licences of the ODB's and NRCan's building products were not read, only their names and summaries; nothing may be downloaded from either before the licence is read ([CHORE-2](../chores/chore-2-read-the-law.md) sets the pattern).
- Baku's far sea against the sun, and New York's rivers, were not pictured; both bugs say to check them.
- No perf:memory, perf:load or quiet-machine run was done for this research.
