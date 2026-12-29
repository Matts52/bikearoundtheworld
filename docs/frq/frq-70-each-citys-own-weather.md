# FRQ-70: Each city's own weather, and weather you choose

Status: built, 2026-12-29, `tests/weather.test.ts`; waiting for Matt's verdict. Asked by Matt the same day. Requirement: CITY-1. Size: medium. Owner: `rendering-engineer` agent. Follows [FRQ-35](frq-35-light-and-sky.md) and [FRQ-45](frq-45-time-of-day.md).

## Request

"Fog rolling over San Francisco's hills, steam from New York's streets, Saskatoon's winter snow and Baku's dusty haze", and weather that the player can set.

![San Francisco, New York, Saskatoon and Baku, each in its own weather at medium strength](frq-70-each-citys-own-weather.jpg)

## What was built

| City | Its own weather |
|---|---|
| San Francisco | A drifting layer from the ocean that lies on the western hills and ends near their crest. The streets below stay clear |
| New York | Clear, with steam from the roadway at some junctions of Manhattan. None in Brooklyn |
| Saskatoon | Snow on roofs, cars, grass and pavements, thin patches on the road, bare trees except evergreens, flakes in the air |
| Baku | A yellowish haze that hides the far towers |

**Settings, Weather**: the city's own, clear, overcast, fog, snow or dust, kept for each city by itself; how much; and steam on or off, in New York. The time of day is set apart from it, as before.

- Nothing slows the bike, and traffic does not react. It is only drawing.
- At every strength and hour at least three quarters of a thing's own colour is left at 100 m, and more than a third at 200 m. A test holds that.
- With reduced motion no flakes fall, and fog and steam stand still.
- `play:shots` and `perf` take `--weather`, and `play:shots` takes `--much`.

[BUG-67](../bugs/bug-67-second-sky-photograph-never-shown.md) was found and mended on the way: without that no sky could turn overcast.

## What it costs

Apple M1 Pro, high, 1920 by 1080, still places, builds in turns. Another program was using the machine, so differences under about 1 ms are not certain. Median milliseconds a frame:

| Place | Before | With its own weather | Draw calls | Triangles, millions |
|---|--:|--:|--:|--:|
| San Francisco, Valencia | 9.5 to 11.5 | 10.6 to 13.1 | 801, same | 6.0, same |
| New York, Chrystie | 12.3 to 12.4 | 12.3 to 12.5 | 830, same | 7.5, same |
| Saskatoon, downtown | 7.8 to 7.9 | 6.2 to 6.9 | 761 to 449 | 3.4 to 1.8 |
| San Francisco, WebGL | 11.8 to 12.4 | 12.5 to 12.8 | 798, same | 6.0, same |

Saskatoon's row was measured before the mend described next.

- **San Francisco may cost up to about half a millisecond more, the whole of the allowance**, and it does so in clear weather too. The noise is as large as that.
- Snow is lighter than a clear day: no leaves and no shadows from the sun.
- The first build cost New York 0.8 ms, as each new value was sent again for every object drawn. They are now sent once a picture.
- The very first start, with nothing kept by the graphics driver, took about 1 s longer on WebGL and 0.6 s on WebGPU. Measured once each.
- Every city's start is within `perf:load`. Saskatoon and Baku fetch one more sky, in two files. Baku holds 44 MB more on the graphics card for it, which `scripts/counts.json` now allows.

## Not done

- **Snow also lies and falls under bridges, awnings and trees.** It only looks at which way a surface faces.
- Chosen fog has its drifting layer at the height of the middle of the city. On San Francisco's higher hills one is above it and sees only the general haze.
- On WebGL, and at low quality, the fog over the hills has a faint pattern of dots in the sky.
- The fog over the hills is best seen from a park or a height. In most streets the houses hide it.
- No striped steam stacks, rain, wet streets, ploughed snow, winter clothes, wind in the riding or sound.

## Assumed, and not tested

- All strengths, colours, heights and speeds were judged by eye. Nothing was compared with dated photos.
- Which junctions steam is invented; which streets have steam pipes was not looked up.
- The pictures were judged by the builder. The code was reviewed by another agent.
- One of ten measuring runs on WebGL gave no result, on the first start of this build. It did not happen again, cold or warm, and the cause is not known.
- Riding was not measured, only standing still. No machine but the one above was tried.
