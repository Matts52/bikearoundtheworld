# BUG-20: People on foot cost a twentieth of every frame

Status: better in [cycle 9](../cycles/cycle-9-photoreal.md): 0.70 to 0.30 ms of script for drawing them. Before: open, found by measurement 2026-12-27 ([research 9, finding 11](../research/09-performance-investigation.md#11-smaller-things-done-every-frame)). Severity: low. Owner: `rendering-engineer` agent. Size: small. Part of [FRQ-24](../frq/frq-24-world-class-speed.md).

## What happens

`Walkers.update` in `src/render/walkers.ts` took 909 ms of 17.1 s busy in a 30 second ride: 5.3% of script time, for about 90 people of 91,000 triangles in 10 draws. It is the largest cost in a frame that is ours and not the renderer's.

| Inside it | ms in 30 s | What it does |
|---|--:|---|
| `Pavement.lift`, which calls `Pavement.at` | 571 to 602 | Finds the sidewalk under each person's feet, from scratch, every frame |
| `Color.setStyle` | 162 to 172 | Reads seven colour names as text for each person, every frame: shirt, skin, hair, trousers. They never change |

It makes 106 MB of garbage of its own in those 30 seconds, 56 of it reading colours. And about three fifths of the time spent in `Pavement.at` is on its behalf; `Pavement.at` makes 321 MB, the most of any function. How much of that is for people was not split out.

**Expected:** a person's colours are set once. Their height above the road changes when they step on or off a kerb, a few times a minute.

## To reproduce

`node scripts/probes/profile.ts --dist artifacts/dist-profile`, then `node scripts/probes/callers.mjs artifacts/perf/profile-riding.cpuprofile lift setStyle`.

## Where to start

Suggestions, not tried:

1. **Colours once.** Write a person's colours when they appear or change slot; or keep the palettes as colour objects, not text.
2. **Height less often.** Keep each person's lift and look again when they have moved half a metre. Or have the simulation carry it: it already knows which sidewalk a person is on. The layers allow `render` to read `sim`, not the other way round.
3. **`Pavement.at` itself** is slice 1 of [BUG-19](bug-19-garbage-while-riding.md) and a quarter of start-up work. A faster `at` helps here, at the start and in the simulation.

## Done when

- `Walkers.update` takes under 0.1 ms in a middle frame with people at their normal number (today 0.3), and makes no garbage.
- People stand on the sidewalk and step down at kerbs as now: pictures at three crossings from `npm run play:shots -- --tour`, and `npm run traffic:report` unchanged.
- `npm run perf` is no worse.

## Not tested

More people than normal, Saskatoon, people on bridges and steps.
