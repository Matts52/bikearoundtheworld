# BUG-64: The first press on the search box stalls the page

Status: open, 2026-12-28, found in [cycle 11](../cycles/cycle-11-many-hands.md). Severity: low.

## What happens

The list of what can be found is built when the box is first used: 290 to 410 ms in one piece on a busy machine. Before cycle 11 the start paid for it (135 ms).

## Why

It was taken off the start and not cut into slices.

## Fixed when

No block over 50 ms on opening the search, and the start pays nothing.

## Where to start

`src/app/search.ts`: build it in slices once the ride is on.
