# CHORE-12: The release checklist for a new city

Status: **ticked, with the reasons for each empty box**, in the [release record](../cycles/cycle-8-baku-d.md), 2026-12-28. Opened 2026-12-27. Stage D of [the Baku lifecycle](../cycles/baku-lifecycle.md). Owner: the `release-critic` agent ticks it; the main session writes it into the stage's cycle record.

## Why

Saskatoon was merged with "no independent critic and no local has checked it" ([FRQ-1](../frq/frq-1-saskatoon.md)). Baku is harder and rests on one map. The last stage should be a list that can be ticked, not a feeling.

## The list

**The build**

- [ ] The same commands build all three cities from an empty folder.
- [ ] Each pack built twice gives the same bytes. The three pack numbers are written down.
- [ ] San Francisco's and Saskatoon's packs are byte for byte what `main` built before stage A, or every difference is named.
- [ ] `npm run check` passes.

**The city**

- [ ] The `fidelity-check` skill was run on Baku by someone who did not build it. Wrong, unverified and checked are counted for each row.
- [ ] The `route-safety-review` skill passed the scores and the words.
- [ ] No fact in Baku is called a city record. Every one has a source and a date.
- [ ] Unknown limits and unknown junctions are counted on every route.
- [ ] Every grade and climb is marked as an estimate.
- [ ] The ride from 28 May station to the Old City was planned and ridden end to end.

**The game**

- [ ] `npm run play:menus` and `npm run play:shots -- --tour` for all three cities, and the pictures were looked at.
- [ ] `npm run perf`, `npm run perf:load` and `npm run perf:tiles` for all three, on a quiet machine, against the allowance.
- [ ] The WebGL 2 fallback was tried in Baku.
- [ ] A save from before Baku opens. A ride saved in Baku opens in Baku.

**People**

- [ ] The critique was run on the merged build, and every critic was someone other than the builder.
- [ ] **Matt rode Baku for ten minutes and said what he thought.**
- [ ] No blocker is open.

**Paper**

- [ ] Credits and licences: [CHORE-9](chore-9-credits-and-documents.md), [CHORE-1](chore-1-licences-for-baku.md).
- [ ] The map's date is on screen and the next refresh has a date: [CHORE-8](chore-8-map-date-and-refresh.md).
- [ ] Leftovers are in the backlog. The fidelity matrix, the requests, bugs and chores say what is true.

**The switch**

- [ ] Baku is on the title screen for everyone.
- [ ] One change hides it again if a blocker turns up after release, and that change was tried.

## Done when

Every box is ticked or carries a written reason, in the stage D record. An empty box with no reason means another cycle.
