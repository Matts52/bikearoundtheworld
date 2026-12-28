# BUG-46: At high, New York holds 1.5 GB on the graphics card

Status: open, found by measurement in [cycle 9](../cycles/cycle-9-photoreal.md), 2026-12-28. Severity: high for a laptop with 8 GB. Owner: `performance-engineer` agent. Takes over [BUG-21](bug-21-graphics-memory.md).

## What happens

`npm run perf:tiles -- --city new-york`, 1920 by 1080, `high`: 799 MB just after the start, before the photographs have come, 1,506 MB after 25 seconds at 45 m/s. The proposed budget is 1,000. Script memory holds another 1,183 MB of arrays, largely the same pictures kept after they were sent.

It is not a leak: an earlier look found the same amount after 12 and after 25 seconds.

| Held on the card at the start of a ride | MB |
|---|--:|
| People, 20 sheets of 1,024 dots, not packed | 112 |
| Slopes of walls, 15 sheets | 84 |
| Skins of vehicles, 15 sheets | 84 |
| Slopes of the ground, 12 sheets | 67 |
| Sun shadows, three of 2,048 | 50 |
| Leaves, 34 sheets of 512 | 48 |
| The rider's own two pictures | 45 |
| Shapes | about 260, and 360 after a crossing |
| Ground pictures | 45, and 110 after a crossing |

`low` and `medium` hold the same photographs, so they do not help enough. Medium's proposed budget is 600.

## Where to start

1. [FRQ-55](../frq/frq-55-pictures-packed-on-the-card.md): pack people (with their cut-outs) and leaves.
2. Let go of a picture's array once the card has it.
3. Half-size sheets at `low` and `medium`.
4. Shapes in 16 bits instead of 32.
