# BUG-46: At high, New York holds 1.5 GB on the graphics card

Status: open; **script's second copy is mostly gone since [cycle 12](../cycles/cycle-12-smooth-fast-riding.md)**: number arrays in New York 1,177 to 563 MB. The card is still over budget and fills sooner, as what is out of sight is now sent ahead: 1,407 MB at the start of a ride, and about 100 MB more than before after a fast crossing. Next: smaller numbers in shapes and [FRQ-55](../frq/frq-55-pictures-packed-on-the-card.md). Before: on 2026-12-29 what script still holds was listed, and step 4 below turned out small: see [Found, 2026-12-29](#found-2026-12-29). Found by measurement in [cycle 9](../cycles/cycle-9-photoreal.md), 2026-12-28. Severity: high for a laptop with 8 GB. Owner: `performance-engineer` agent. Takes over [BUG-21](bug-21-graphics-memory.md).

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

## Found, 2026-12-29

`node scripts/probes/held.ts --city new-york`, commit `a793119`, at the start of a ride at `high` with people and vehicles there. Counts. All of it is in [research 17](../research/17-smooth-fast-riding.md#4-memory).

The renderer counts 902 MB of pictures and 231 MB of shapes on the card, 1,159 in all. Script holds 1,176 MB of number arrays.

- **Pictures script still holds after sending: at least 356 MB.** People 84, vehicles 63, slopes of walls 63, slopes of the ground 50, leaves 36, the rider 34, others 26. Only the ground's squares let go (`pictures` in `src/render/ground.ts`).
- **Shapes script holds: 522 MB**, of which houses 203 and the far city 88. The card has 231 MB of them: three.js sends a shape only when it is first drawn ([BUG-58](bug-58-riding-fast-works-the-machine-hard.md)). When that bug is fixed by sending at arrival, the card will hold more, sooner: **the two must be settled together.**
- **Step 4 gains 8 MB** if it means how corners are numbered: 29 MB are numbered in 32 bits and 8 of them could be 16. The weight is in places, slants and colours kept as 32-bit numbers: 261 MB, of which about 150 could go.
- three.js 0.188 does not tell us when a shape has been sent (`onUpload` is never called by its WebGPU renderer), so letting go of a shape's arrays needs a step of our own.
- **430 MB of the 902 were not split:** the ground's squares, the sun's shadows, the pictures the frame is drawn into, the far city, the sky. That is the next thing to measure.

## Where to start

**Since 2026-12-29, in this order** ([research 17, step D](../research/17-smooth-fast-riding.md#d-let-go-of-what-the-card-has-bug-46)): split the 430 MB; let go of pictures once sent (step 2 below; 356 MB of script); let go of the shapes that never change (up to 360 MB of script); smaller numbers in shapes (about 150 MB, card and script); then steps 1 and 3 below. The list of 2026-12-28:


1. [FRQ-55](../frq/frq-55-pictures-packed-on-the-card.md): pack people (with their cut-outs) and leaves.
2. Let go of a picture's array once the card has it.
3. Half-size sheets at `low` and `medium`.
4. Shapes in 16 bits instead of 32.
