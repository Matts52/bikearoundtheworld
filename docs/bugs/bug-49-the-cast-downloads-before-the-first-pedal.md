# BUG-49: The whole cast downloads, and its sheets are built on the page's thread, before the first pedal

Status: open, mostly done in cycle 11, see [Cycle 11](#cycle-11-2026-12-28). Found by measurement on 2026-12-28 ([research 14](../research/14-the-start-after-photoreal.md)). Severity: medium alone; high as part of [BUG-1](bug-1-slow-first-load.md)'s wait. Owner: `rendering-engineer` agent. Sibling of [BUG-45](bug-45-things-appear-late.md), which is about the stand-ins shown meanwhile.

## What happens

Starting any city fetches about 9 MB of people and vehicles before the first pedal: `stock/people/people.bin` (4.37 MB), `stock/vehicles/models.bin` (2.33 MB), and some twenty sheets of skins, rider pictures and cut-outs of 0.2 to 0.35 MB each. On a 50 Mbit/s line that is about 1.5 s of the download by itself, in every city, though none of it is the city. The sheets of people and vehicles are then opened on the page's thread too: about 0.4 s of a profiled start (`dots` and the skins in `crew.ts` and `vehicles.ts`). Corrected 2026-12-28: this file and [research 14](../research/14-the-start-after-photoreal.md) first counted another 1.0 s of `fill`, `portrait`, `skeleton`, `shrunk` and `grow` here. Those draw the flat pictures of far trees (`src/render/leaves.ts`, `grow.ts`).

So the player pays twice: the download blocks the first pedal, and the building blocks the thread that would show the first picture — yet [BUG-45](bug-45-things-appear-late.md) shows the game already knows how to start with plain stand-ins and sharpen later. Today it does the waiting *and* shows the stand-ins.

**Expected:** the first pedal needs the city, not the cast. The cast streams in behind the ride and takes over from the stand-ins, as the photographed surfaces already do (`openSurfaces` in `src/render/stock.ts` neither blocks nor stalls: its sheets are fetched and packed in `stock-worker.ts`).

## To reproduce

`npm run build`, then `npm run perf:load`: the sizes table lists `people.bin` and `models.bin` in the top three files of every city. For the thread cost, the loading profile of [research 14](../research/14-the-start-after-photoreal.md) (`node scripts/probes/profile.ts --dist artifacts/dist-profile`).

## Fixed when

- Nothing under `stock/people` or `stock/vehicles` is requested until the city's own files and tiles within [`START`](../../src/app/game.ts) metres have been asked for, or the ride has begun.
- Building the sheets adds no block over 50 ms to the page's thread once the ride is on: draw them in a worker (`stock-worker.ts` already exists and packs textures) or in slices.
- First download before the first pedal falls by at least 6 MB in every city (`npm run perf:load`, before and after, three runs each).
- [BUG-45](bug-45-things-appear-late.md)'s own target is not made worse: what stands within 30 m should still be the real thing as soon as the files allow. Fetch order should favour the rider's own pictures first, since the rider is always in view.
- `npm run play:shots -- --tour` after a few seconds of riding looks the same as today.

## Watch out

- **The rider is the one mover always on screen.** If anything keeps priority, it is `rider-*.avif` and the bike, not the parked cars' skins.
- **`saveData` is already honoured** by the world map's quiet prefetch (`soon` in `src/ui/main.ts`); keep honouring it here.
- The idle prefetch while the world map is up is the natural place to warm the cast: after the chosen city's own files, not before.

## Not tested

How late the real cast arrives on a 10 Mbit/s line once deferred; whether a worker can decode AVIF everywhere (Safari). The 1.0 s thread cost is from one profile on a busy machine.

## Cycle 11, 2026-12-28

- People and vehicles are asked for once the start is built. Before the first pedal 13.1 MB less comes down in San Francisco and 11.2 to 13.2 MB less in New York; the target was 6. The conditions are in [BUG-48](bug-48-starting-a-city-blocks-six-seconds.md#cycle-11-2026-12-28).
- The rider's own figure and pictures come first, then the clothes of the others, then the vehicles. All are opened in a worker (`src/render/sheet-worker.ts`) and sent to the graphics card a few at a time.
- While the world map is up, `people.bin` and `models.bin` are fetched after the chosen city's files, and not for someone who saves data.
- Pictures 8 s after the start, looked at side by side in San Francisco (also WebGL 2) and New York: the same but for where the traffic is.

**What is left.** One frame of 100 to 125 ms about a second after the start; the target is 50. It comes about when the cast does, but its cause was not found, and the old build had one of up to 105 ms at the same moment. Not measured: when the rider's own arms replace the plain ones, a 10 Mbit/s line, Safari.
