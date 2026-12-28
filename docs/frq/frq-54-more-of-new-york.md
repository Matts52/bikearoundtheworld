# FRQ-54: More of New York: west to the Hudson and north past 60th Street

Status: requested, 2026-12-28, from the player's wish for a true New York, and a count. Requirement: CITY-3. Size: large.

## Why

The reference game covers all of Manhattan. Ours covers the Lower East Side, the East Village and the nearest parts of Brooklyn.

## Counted, live, 2026-12-28

| | Today | Wider |
|---|--:|--:|
| Buildings | 16,286 | 29,863 |
| Street trees | 25,408 | 48,030 |
| Streets on the map | 3,194 | 6,525 |
| Ways on foot and service roads | 15,781 | 32,539 |
| Named places | 7,851 | 16,960 |

About twice everything. The ground would be about 3.4 MB and the streets 2 MB, both estimates, less than San Francisco loads today.

## What stands in the way

- The local origin is the middle of the box, so widening moves everything kept in local metres. Pin it first, as San Francisco's is.
- The ground survey is cut into four pieces; it needs about eight.
- Nobody has looked at the tunnel mouths, the West Side Highway or the New Jersey shore.
- The words that say what the map covers.

## Done when

A rider can go from the Brooklyn Bridge to Central Park South along the Hudson, and `perf:load` is within 10% of today.
