# Critique round 2: Baku, after the merge with New York and downtown

2026-12-27 and 28. Follows [round 1](baku-round-1.md). The critics built nothing they judged. The code critic and the speed test took commit 4a3f236, the others c34b216, which holds the fixes of the code critic's findings.

## Findings

| # | Found by | Severity | Finding | Outcome |
|---|---|---|---|---|
| 1 | Code | blocker, every city | A recorded ride with two equal points in a row froze the page for good. Rare: with waits of 90 s, 1 of 110 generated rides in San Francisco and 1 of 33 in Baku; main reads the same files | Fixed in c34b216, `tests/recorded.test.ts` |
| 2 | Code | medium, shipped cities | Finding a route took about twice as long as on main | Fixed in c34b216: 11.9 ms, 3.2 and 6.8, main 11.6, 2.8 and 5.9. Timed on a busy machine, to be repeated |
| 3 | Code | medium, every city | Waits of 3 minutes in a recording added riding that never happened, more than on main | Fixed in c34b216: 1 of 300 generated rides is more than 10% off. No real recording was tried |
| 4 | Code | low | The traffic test at the Bülbül lights passed by its choice of seed | Fixed in c34b216 |
| 5 | Speed | allowance missed, every city | Memory behind number arrays grew from 49 to 303 MB in 15.7 km ([BUG-17](../bugs/README.md), on main too) | Being fixed |
| 6 | Speed | allowance missed | A traffic step in Baku takes 1.24 ms, allowance 1.0, budget 4. Measured at a load of 61; Saskatoon takes 1.06 on main too | To be repeated on a quiet machine |
| 7 | Speed | allowance missed by 8 KB | 0.058 MB more code to download, compressed, allowance 0.05 | Accepted |

The code critic's serious finding of round 1 is closed, and so are the lesser ones.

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
