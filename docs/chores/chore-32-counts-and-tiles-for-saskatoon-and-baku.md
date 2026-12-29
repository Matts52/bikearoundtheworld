# CHORE-32: Count Saskatoon like the others, and carry the bike across Baku

Status: open. Owner: the `performance-engineer` agent. Serves: [FRQ-63](../frq/frq-63-water-that-lies-flat.md), [FRQ-64](../frq/frq-64-the-city-beyond-the-boxes.md), and any other growth in these two cities.

## What

Two gaps in the measuring, found while writing [research 16](../research/16-saskatoon-and-baku-truer-to-life.md):

1. **`scripts/counts.json` has no Saskatoon entry.** San Francisco, New York and Baku each hold two places; Saskatoon holds none, so `npm run perf:counts` cannot catch its picture getting heavier — exactly what FRQ-63 and FRQ-64 are about to do to it. Add two places (downtown and a riverbank with the river in view) and write their counts in a commit that says they are the baseline.
2. **`perf:tiles` has no long carry for Baku** (noted in [BUG-53](../bugs/bug-53-baku-not-photoreal.md) and never done). Add one, and check Saskatoon's while there.

## Why it is a chore

Nobody plays a gate. But the rule in CLAUDE.md — a change that adds to the scene gets an allowance and a before-and-after — cannot be followed for Saskatoon today, because there is no before.

## Done when

- `npm run perf:counts -- --city saskatoon` compares two Saskatoon places against committed counts, and fails when they slip.
- `npm run perf:tiles -- --city baku` (and `saskatoon`) carries the bike for 25 seconds with 0 frames held for tiles, or files the bug it finds.
- The new baselines are in `scripts/counts.json` with a commit message that says why.
