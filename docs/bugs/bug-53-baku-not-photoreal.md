# BUG-53: Baku does not look like a photograph of itself

Status: fixed for the faults below, 2026-12-28; what is left is listed at the end. Reported by Matt the same day: "the city does not feel photorealistic or as real as it could". Severity: high. The first cause was in **every city**.

![Before on the left, after on the right: 28 May, the Old City, Azərbaycan Avenue, Bülbül Avenue, below the Flame Towers](bug-53-before-after.jpg)

## What happened, and what was done

| Seen | Cause | Done |
|---|---|---|
| Asphalt, cobbles and sidewalks flat and too bright, for a whole ride. **Every city, by chance** | The ground's shader read the photographs directly. Built before they had arrived, it kept the flat stand-ins for ever, divided by the photographs' means | Every read goes through `reading()` in `stock.ts`, which swaps them. `tests/surfaces-read.test.ts` |
| Lilac meadows on squares and hills | The photograph of earth is half green moss. Divided by its green mean, the bare patches turn purple | Earth takes its colour from the tint and only light and dark from the photograph, in every city |
| Unmapped ground was a meadow | It was drawn as earth, nearly white | Worn paving; dry earth where it is steep; green under trees. ASSUMED |
| Sidewalks like giant cobbles | A photograph of rough setts. Dated photos show smooth slabs | Smooth slabs of 60 cm with joints |
| Blank brown boxes | Walls that face no street for cars had 29% of their windows, and Nizami Street, for walking only, did not count as a street | Windows on 62 to 86%; streets and squares for walking count, so shops there have fronts and names |
| Walls like stained wood | Dark tints under strong runs of soot | Paler limestone, faint weather, deep courses on ground floors |
| Tall blocks brick red from afar, stone from near | The view from afar gave them New York's colours | The same stone at every distance |
| Hardly a tree | The map has 1,101 | About 18,800: where a Sentinel-2 picture of 2026-07-23 is green and there is room (`pipeline/green.ts`) |

**A pack of Baku built before this needs `npm run data:get` and `npm run data:build`.**

## Evidence

The flat ground, three places, 6 and 14 seconds after the city is ready, on a machine doing nothing else for us: before, flat in all three at 14 s; after, photographed in all three at 14 s, and still arriving in two at 6 s.

Frame times, 1920 by 1080, high, M1 Pro, other work on the machine (load 13 to 37). Mean of two runs each, order reversed.

| Place | Median, ms | Slowest 5% begin at, ms | Draw calls | Triangles |
|---|--:|--:|--:|--:|
| Old City | 6.2, 6.4 | 7.9, 10.6 | 503, 518 | 1,770,938, 1,945,440 |
| Nizami | 6.8, 7.1 | 9.7, 15.2 | 567, 591 | 2,844,937, 3,083,763 |
| Seafront | 6.7, 8.1 | 9.4, 20.5 | 529, 577 | 2,086,578, 2,567,705 |
| Ride by the sea | 5.8, 6.6 | 7.6, 8.4 | 421, 442 | 980,304, 1,059,690 |

**The first seconds after arriving are rougher**: that table starts 1.5 s after the city is ready. With 9 s to settle, twice each: Nizami 6.4, 6.3 median and 13.4, 9.8 for the slowest 5%; seafront 6.5, 6.0 and 13.2, 9.7. So once loaded no cost can be told from noise. Before the first pedal 26.4 MB instead of 26.3; graphics memory 881 MB instead of 875 at Nizami. No allowance was asked of the performance-engineer agent.

## Assumed, and not tested

- INVENTED: where exactly each new tree stands, its kind and its size. The picture has ten metres to a dot and cannot tell a tree from a lawn. The game says so.
- JUDGED BY EYE from nine dated photos on Wikimedia Commons, none stored: colours of stone, slabs and leaves.
- San Francisco was looked at in two places and Saskatoon in one. **New York was not looked at**, nor any place at night.
- `perf:tiles` has no long ride for Baku and checked nothing. `perf:memory` and `perf:load` were not run.
- `play:menus` stopped with a time-out on this busy machine, with this change and without it.
- `play:shots -- --tour` waits 3.5 s, too short on a busy machine: its pictures may show ground still loading.
- Nobody who knows Baku has judged it.

## Left

Lamp posts and signals are American in shape; cars are American models; no landmark façades but the towers and the walls; distant trees against the sun are too light; 28 May has none of its real furniture.
