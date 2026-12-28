# Critique round 2: Baku, after the merge with New York and downtown

2026-12-27 and 28. Follows [round 1](baku-round-1.md). The critics built nothing they judged. The code critic and the speed test took commit 4a3f236, the others c34b216, which holds the fixes of the code critic's findings.

## Findings

| # | Found by | Severity | Finding | Outcome |
|---|---|---|---|---|
| 1 | Code | blocker, every city | A recorded ride with two equal points in a row froze the page for good. Rare: with waits of 90 s, 1 of 110 generated rides in San Francisco and 1 of 33 in Baku; main reads the same files | Fixed in c34b216, `tests/recorded.test.ts` |
| 2 | Code | medium, shipped cities | Finding a route took about twice as long as on main | Fixed in c34b216: 11.9 ms, 3.2 and 6.8, main 11.6, 2.8 and 5.9. Timed on a busy machine, to be repeated |
| 3 | Code | medium, every city | Waits of 3 minutes in a recording added riding that never happened, more than on main | Fixed in c34b216: 1 of 300 generated rides is more than 10% off. No real recording was tried |
| 4 | Code | low | The traffic test at the Bülbül lights passed by its choice of seed | Fixed in c34b216 |
| 5 | Speed | allowance missed, every city | Memory behind number arrays grew from 49 to 303 MB in 15.7 km ([BUG-17](../bugs/README.md), on main too) | Fixed in 373adfe: 63 MB after 2.7 km, about 89 before. A long ride is still to be measured |
| 6 | Speed | allowance missed | A traffic step in Baku takes 1.24 ms, allowance 1.0, budget 4. Measured at a load of 61; Saskatoon takes 1.06 on main too | To be repeated on a quiet machine |
| 7 | Speed | allowance missed by 8 KB | 0.058 MB more code to download, compressed, allowance 0.05 | Accepted |
| 8 | Safety | **blocker** | At 49.83825, 40.36697, left from Neftçilər on to the path, note and card tell a rider to wait for green and cross six lanes, on the green of the cars that are crossed. The old words stand at two places on Üzeyir Hacıbəyli too | Mended, `tests/paths.test.ts` and `tests/unknown-screen.test.ts`. Not looked at again by the critic |
| 9 | Safety | high | 85 of 125 pushes at lights, on 63 of 160 rides, never say when to go. At 7 places the green beside the rider is that of the cars crossed; worst is the left on to Füzuli | In part; the rest is [BUG-36](../bugs/bug-36-crossing-from-a-street-in-baku.md) |
| 10 | Safety | high | Where a crossing has two roads with little room between, "Wait" for the second comes too late, and the sign goes blank while its cars have green. An early-braking rider managed 14 of 16 places | In part; the rest is [BUG-36](../bugs/bug-36-crossing-from-a-street-in-baku.md) |
| 11 | Safety | medium | "Cars held" says nothing of turning cars, which still cross the line | In part; the rest is [BUG-36](../bugs/bug-36-crossing-from-a-street-in-baku.md) |
| 12 | Safety | low | "Push across to the bikeway" names no street at two places | In part; the rest is [BUG-36](../bugs/bug-36-crossing-from-a-street-in-baku.md) |
| 13 | Safety | ruling | Merged walks: at most 30 s more for each push saved. Nine stay, two are split. The full crossing note is too long at speed: about 25 words | In part; the rest is [BUG-36](../bugs/bug-36-crossing-from-a-street-in-baku.md) |
| 14 | Fidelity | medium | The badge says "No bike lane on the map" on 336 m of Azadlıq, where the map has one, the panel says so and it is drawn | [BUG-37](../bugs/bug-37-badge-says-no-bike-lane.md) |
| 15 | Fidelity | medium | A raised sidewalk is drawn between cars and track on part of Azərbaycan Avenue; a photo of 2026-06-06 shows a hatched buffer at road level | [BUG-39](../bugs/bug-39-raised-sidewalk-beside-baku-track.md) |
| 16 | Fidelity | medium | The small north gate of the Old City is drawn open; a photo of 2026 shows ironwork in the arch, so it may be shut, and the player is not told | [BUG-40](../bugs/bug-40-small-north-gate-may-be-shut.md) |
| 17 | Fidelity | medium | "Between A and B" for a hill fails about one time in six | It says "probably between" since |
| 18 | Fidelity | low | A street that goes from 3 assumed lanes to 8 at one junction; upright posts on about 2 km of bikeway where the only photo shows low blocks | Posts gone; lanes are [BUG-38](../bugs/bug-38-assumed-lanes-jump-in-baku.md) |
| 19 | Bug hunt | low | Who gets off beside a railing or a wall stands partly inside it, 8 of 9 tries | [Backlog](../backlog.md) 75 |
| 20 | Playtest | medium | Cutting a bend of the harbour path takes the rider off the bike | [BUG-41](../bugs/bug-41-cutting-a-bend-takes-you-off-the-bike.md) |
| 21 | Playtest | medium | A long straight on the first ride, first notes too long, "Wait" with no distance | [Backlog](../backlog.md) 78 |

The code critic's serious finding of round 1 is closed, and so are the lesser ones. The safety critic's blocker of round 1, riders sent from a bikeway into the green of the cars, is closed by the critic's own count: 67 ways ridden by the sign alone, no red light run. In 8 of them a rider who never looks still touched someone.

## Does it match the real city

The fidelity critic closed its critical finding of round 1, the bridge, and one of three high ones; two are mostly or partly closed, and what is left of them is 14 and 15 above. A new sample of 10 junctions and 10 blocks, drawn before looking: **1 of 80 facts wrong, 78 unverified, 1 right.** No open photo settles the rest, so the words "Not checked on the street" must stay.

The words about hills, on all 535 blocks that have them, against two rough sources kept out of the game: "about flat" holds at 87 and 88%, "under N%" at 93 and 95%, "about N%, between A and B" at 82 and 83%. With 9 more blocks the band holds at 22 and 21 of 26. The green of 45 m of bikeway matches dated photos.

## What it was like

The playtester finished the harbour ride and 28 May to the Old City by a script; no human played, and the climb to the Flame Towers was not reached. Of the four high findings of round 1 three are gone or explained, and the fourth, the sea, was checked in part. Notes: about 6 a km on the first ride (10 in round 1), 8 on 28 May (10), where 7 of 21 are still too short to read. Pushing helps: the words now ask for something one can do. "Wait: cars have green" and "Cars held: look, then cross" were the clearest new thing.

## Speed

Apple M1 Pro, hidden Chrome, 1920 by 1080, high picture, day, runs with a load of 11 or less. For comparing builds, not a player's frame rate.

| Baku | Allowance | Measured |
|---|--:|--:|
| Median frame, slowest scene | 10.0 ms | 5.0 to 5.5 |
| 99th percentile | 24 ms | 11.2 to 13.3 |
| Worst frame | 44 ms | 30.1 to 32.5 |
| WebGL 2, median and 99th | 11 and 24 ms | 6.1 to 8.9 and 11.6 to 26.7: missed in one of three runs, the busiest |
| First pedal | 4.6 s | 2.1 to 2.5 |
| Download by then | 3 MB | 1.57 |
| Script memory at first pedal, and riding | 92 MB, and level | 39, and 55 to 81, level |

The three shipped cities against main: the median is within 1 ms in 15 of 16 scenes. Scott Street in San Francisco is not settled (+1.8, -0.2, +1.9 ms). The slowest frames were worse in 39 of 62 pairs, by about 1 ms, which is no proof. First pedal and the longest block are the same.

Not measured: a base laptop, a visible window, other browsers, 30 minutes of real time.
