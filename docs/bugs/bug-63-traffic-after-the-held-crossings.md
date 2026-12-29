# BUG-63: Holding cars at bikeways made some junctions worse, and a step dearer

Status: open, 2026-12-28, found in [cycle 11](../cycles/cycle-11-many-hands.md). Severity: medium.

## What happens

After [BUG-35](bug-35-bikeway-shares-green-with-crossed-cars.md): cars that stood over 60 s rose from 135 to 159 at Broadway and 8th in Saskatoon and from 108 to 123 at Duboce and Church in San Francisco. In New York cars touch people on foot for 0.32 s a place, 0.05 before. A step of traffic is 2.9% dearer (up to 14% in single rows) and makes 3.7% more garbage, 32% more in San Francisco at heavy, where the allowance was none. Measured on a busy machine, over 3 seeds.

## Why

Not traced. A driver who is held stands across a crosswalk more often, and `leaners` and `past` look at more vehicles.

## Fixed when

The touches with people in New York are back at 0.05 s, no step makes more garbage than before cycle 11, and both junctions are at or under their old counts.

## Where to start

`src/sim/traffic.ts`.
