# BUG-42: The game freezes for seconds just after a ride starts

Status: open, found while building [cycle 9](../cycles/cycle-9-photoreal.md), 2026-12-28. Severity: high. Owner: `performance-engineer` agent.

## What happens

Single frames of 2.6 s, up to 7 s, were seen in the first seconds after the ride is ready, and one script frame of 1.09 s on a fast crossing of New York. The build before the new vehicles does it too.

**Not proven:** the cause. The laptop was busy in every run (load 25 to 60). Compiling shaders, and photographs and models arriving after the start, are the suspects.

On a quieter machine at the end of the cycle the worst single frames were 32 to 110 ms in New York and 589 ms on Market Street in San Francisco.

## To reproduce

`npm run perf -- --city new-york --only 2nd-av`, and read `worst`. Run it on a quiet machine first.

## Fixed when

No frame over 100 ms in the first minute, in three runs of New York on a quiet machine.
