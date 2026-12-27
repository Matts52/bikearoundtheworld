# Cycle 2, sidewalks: a kerb you can see, and paving that looks like paving

Goal: the sidewalks beside every street read as raised concrete, and support the road instead of competing with it. Asked for by Matt on 2026-12-26: "they don't look great right now".

## Items

The `game-designer` agent judged the old pictures, wrote the spec and these six checks, then judged the result.

| ID | P | Item | Accepted when |
|---|---|---|---|
| S-1 | 1 | Kerb | A light top and a darker face, with no sloping band |
| S-2 | 1 | Brightness | Lane paint and crosswalks are the brightest ground; the sunlit slab is 0.36 to 0.46 |
| S-3 | 1 | Joints | Clear beside the rider, gone by mid-block, no crawling at 25 mph |
| S-4 | 1 | Corners | Smooth curves with ramps, no paving on a road, path or track |
| S-5 | 1 | Walls | No green strip between a sidewalk and a wall within 3.5 m; parks stay green |
| S-6 | 1 | Feet and trunks | Shoes rest on the slab, trees rise from wells |

## Design

- **One shape** (`src/world/pavement.ts`): how far any place is from the nearest road, with rounded corners. The slab, the painted ground, ramps, feet, wheels, poles and the rule for walking the bike all read it.
- **Slab** 15 cm high within 130 m of the rider; beyond that, painted ground in the same colour. It is built a little each frame.
- **Joints** every 0.9 m, drawn in the shader, never thinner than a pixel, fading out between 18 and 45 m.
- **Ramps** with yellow pads at both ends of every crosswalk, except on medians.
- **Everything here is inferred**: widths, corner curves, ramps, pads, joints and wells are drawn by rule. The street's facts panel now says so. Tree positions are still the city's records.
- **Poles** that a curve left in the road move on to the slab. A street name with nowhere to stand is left out; signals and stop signs never are.

## Not this cycle

Real kerb lines (backlog 3). Driveway cuts and coloured kerbs, which would claim things a rider acts on. Stains, benches and gutters.

## Result

![Before on the left, after on the right: Valencia, Waller, Market](cycle-2-sidewalks.jpg)

| Item | Result and evidence |
|---|---|
| S-1 | Pass, by the designer from pictures of ten places |
| S-2 | Pass. Slab 0.39 on Castro and 0.38 on Market; crosswalk 0.91 |
| S-3 | Pass in still pictures. **Not judged in motion** |
| S-4 | Failed the designer's first look: a name pole in the road at McCoppin, pale scraps beside medians, pads cut by the slab. All three fixed since, judged by the builder only |
| S-5 | Pass |
| S-6 | Pass |

Eight tests are in `tests/pavement.test.ts`. No raised paving was found on any road, bikeway or path at points sampled every 7 m.

**After the merge with the new graphics and parks,** the slab takes the same light as the ground, including at dusk, darkens a little at the foot of a wall, and carries the new lamps, poles, bins and hydrants. The brightness figures and the designer's verdicts above are from before that merge; since then only the builder has looked, at seven places by day and one at dusk.

**Cost,** milliseconds a frame at 1920 by 1080, high picture, from `npm run perf`: `main` (`2198750`) and this version, two runs each in turn, WebGPU. The computer was busy (load 73 to 113).

| Scene | Median, `main` | here | 99th, `main` | here |
|---|---|---|---|---|
| Valencia | 7.8 to 8.2 | 8.1 to 8.6 | 10.1 to 17.0 | 10.7 to 16.4 |
| Market | 8.8 to 9.2 | 9.0 to 9.3 | 10.8 to 12.8 | 12.4 to 15.9 |
| Scott | 8.7 to 9.0 | 7.6 to 8.5 | 12.7 to 14.2 | 9.4 to 11.0 |
| Wiggle ride | 11.8 to 12.9 | 11.2 to 12.2 | 18.4 to 21.9 | **25.1 to 30.1** |

- Middle frames cost about the same. **The slowest frames of a ride got slower**, still inside the 33 ms budget. Building the slab ahead of the rider is the likely cause; that was not proved.
- The worst single frame of the ride was 52 ms, against 34 on `main`.
- One run on WebGL 2 with a quiet computer: medians 6.4 to 9.0, 99th percentile up to 16.0.

Measured on: Apple M1 Pro, Chrome without a window, pack `ae9b62398239`, seed 1.

Not tested: joints and the 130 m edge at 25 mph, a player's frame times in a visible window, Safari, Firefox, and any corner in person.

Left over: a small hook in the kerb at McCoppin, joints that wander where three streets meet at Castro, and people who cut a rounded corner step briefly on to the road.
