---
name: data-audit
description: Measure what public data really holds for an area before relying on it. Use when picking a neighbourhood or city, adding a data source, or making any claim about coverage.
---

# Data audit

`npm run data:audit` counts each pilot area's records live, or one with `-- --city saskatoon`, `new-york` or `baku`; add `--write` to save `docs/research/data/<city>-pilot-audit.json`. It takes under a minute. An unreachable source is reported as unavailable, never as zero.

To judge a new source:
1. **Licence first.** Read the licence itself, not a summary. Check redistribution, offline use and derived works against ADR 0002. If it fails, stop.
2. **Read the field descriptions.** Codes lie: here `0` mph means 25 and `99` means freeway.
3. **Count** inside the area: rows, rows with the property filled, distinct values.
4. **Date it**: when it was observed, not when it was last uploaded. The building masses are uploaded daily and describe 2010.
5. **Spot-check** ten random features against an independent source.
6. **Add the count** to `scripts/data-audit.mjs` and the verdict to the city's file in `docs/research`.

For a new city, add an area to `pipeline/pilot-area.ts`, list its official sources, and compare with San Francisco's table before promising anything.
