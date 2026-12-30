# BUG-69: Automatic picks a heavy picture for a weak computer and never steps down

Status: mended in [cycle 12](../cycles/cycle-12-smooth-fast-riding.md), 2026-12-29, on a slowed Mac; **open until a modest Windows laptop has been tried**. Severity: high: Matt's own measure for the game is "a not great windows", "relatively smooth". Owner: `performance-engineer` agent.

## What happened

- `high` was picked for any computer with WebGPU and 8 threads. A cheap laptop with graphics built into its processor has both.
- The check that steps down ran behind the title screen only, and a player who comes in by the world map never waits there.

With the page's thread 4 times slower: `high`, 19 pictures a second, for as long as one rides.

## What it does now

- **First pick:** graphics built into the processor (Intel but its separate cards, AMD's older kind) start at Standard; 4 GB of memory or less at Low. ASSUMED from the names WebGPU gives.
- **While riding:** about 12 seconds without a rest under 28 pictures a second, or under 36 where script takes the time, goes straight to Low, says so, and is remembered. Choosing Automatic again finds out anew. A browser that holds 30 a second to save the battery is not taken for a weak machine.
- **Why not Standard on the way:** changing to it in a ride stopped the picture for 15 seconds on the slowed page; changing to Low, 0.9.

## Still to do

- **Try it on a modest Windows laptop**: level picked, pictures a second, the longest stop, first start with a cold driver ([CHORE-19](../chores/chore-19-name-the-machines.md)).
- Graphics memory at Low, about 1.1 GB: it holds the same photographs as High ([BUG-46](bug-46-memory-over-budget.md), [FRQ-55](../frq/frq-55-pictures-packed-on-the-card.md)).
- The stop of 15 seconds, for a player who picks Standard by hand on a slow machine.
