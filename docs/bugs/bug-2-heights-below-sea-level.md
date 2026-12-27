# BUG-2: Ground at or below sea level is read as "no data"

Status: fixed in cycle 5, 2026-12-27, not yet reviewed. Tests: "BUG-2" in `tests/baku-pipeline.test.ts`, seen to fail without the fix. Both packs are byte for byte the same. San Francisco's own reader was left as it is: it serves that city only. Found by reading the code for [FRQ-10](../frq/frq-10-baku.md), 2026-12-26; confirmed 2026-12-27. **Nobody has seen it happen:** neither city has land this low. Severity: blocks Baku, where 69% of the street length lies below 0 m ([research 7](../research/07-baku-data.md)). Owner: the `geospatial-engineer` agent.

## What happens

The shared height reader cannot hold a height of 0 m or less.

| Where | What it does |
|---|---|
| `heights` in `pipeline/download.ts` | Stores whole centimetres in unsigned numbers and writes `0` for any value that is not above 0 and below 655 m. Its comment says "0 is no data" |
| `openHeights` in `pipeline/canada.ts` | Reads any `0` as a gap and answers "not a number" beside it |
| `open` in `pipeline/san-francisco.ts` | Keeps heights down to -100 m, but turns a missing value into 0: "No-data over the bay is sea level". By the Caspian, sea level is about -28 m |

For Baku the download would stop with "69% of the window has no height", so the fault is loud, not silent. Lifting the 2% limit to get past it would make it silent.

**Expected:** a height below zero is a height. "No data" comes from the file's own mark, never from the value.

## To see it

No pack shows it. Read the three places above, or give `heights` a window of Baku once [CHORE-7](../chores/chore-7-baku-test-fixture.md) has made one.

## Why

The reader was written for Saskatoon, at about 480 m, and for one supplier's files. Three more traps wait in Baku's own sources:

| Source | Its mark |
|---|---|
| SRTM | -32768 for no data |
| AW3D30 | 0 over the sea, which is not the sea's height |
| Copernicus | The sea flattened to -28.0 m, a real value |

The pack itself is fine: it holds signed centimetres above a base (`centimetres` in `pipeline/build.ts`), and -29 to 100 m fits.

## Done when

- A test reads a window with heights from -29 to 100 m and gets each back within 1 cm, and a missing cell stays missing.
- The reader takes "no data" from the file. Each source's mark is written down in its city file.
- The Saskatoon and San Francisco packs are byte for byte what they were.

## Not tested

Whether heights below zero trouble anything after the pipeline: the rider, traffic, people on foot, the camera, labels. A ride on low ground is part of [FRQ-11](../frq/frq-11-hills-from-rough-heights.md). What is drawn there is [BUG-3](bug-3-low-land-drawn-as-sea.md).
