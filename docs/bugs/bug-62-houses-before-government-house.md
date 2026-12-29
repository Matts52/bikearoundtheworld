# BUG-62: Six low houses hide Government House from the seafront street

Status: open, 2026-12-28, found in [cycle 11](../cycles/cycle-11-many-hands.md). Severity: medium.

## What happens

Map ways 1413599163 to 1413599168 stand between Government House and the seafront. A photo of 2024 shows stands for the race there. The game draws them as houses, over the lower half of the largest front in Baku.

## Why

The map tags them as buildings and does not say that they are temporary. Whether they stand today is not known.

## Fixed when

They are left out or drawn as what they are, with the source and its date.

## Where to start

`pipeline/baku.ts`; and a note to the map ([CHORE-10](../chores/chore-10-errors-back-to-the-map.md)).
