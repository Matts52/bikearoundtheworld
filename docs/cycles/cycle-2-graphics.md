# Cycle 2, graphics: a street worth looking at

Goal: make the Wiggle and the streets around it handsome from the first screen, and just as easy to read. This is [FRQ-5](../frq/frq-5-better-graphics.md). Other requests were being built at the same time on their own branches, so this record has its own name.

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| G-1 | 1 | First view, and a mural on the Duboce wall | The title opens on a good street; the wall has a picture of our own |
| G-2 | 1 | Real time per frame | Measured without the 60 Hz limit |
| G-3 | 1 | Light and air | Four lights to choose from; none hides the street |
| G-4 | 1 | Trees and street furniture | Kinds of tree differ; what hides the rider fades |
| G-5 | 1 | Walls, roofs, ground | No blank side walls beside the route |
| G-6 | 1 | Cars, buses, bikes, rider | Taken over by [FRQ-7](cycle-2-movers.md); here they take the light, fading and detail settings |
| G-7 | 1 | One picture setting | Low, medium, high or automatic, instead of two |
| G-8 | 1 | Budget kept | Middle frame under 16.7 ms and 99th percentile under 33 ms, on both backends |

## Design

- **Everything is drawn by our own code.** No models or textures from elsewhere, so no new licences.
- **Invented, and said so:** street furniture, roofs, fronts and the mural's picture. Furniture is kept off every lane and path, and a test holds it there. The mural is on record; which wall it is on is inferred.
- **Fog and dusk:** things 100 m ahead keep at least 95% of their own colour through the haze, by test. Signals ignore fog, road paint glows a little at dusk, and the bike has a light. Parked cars do not show lamps, so a lit lamp still means a car that may move.
- **Fading:** trees and poles between the camera and the rider go see-through. Moving vehicles do so by half at most, because they are hazards. Parked cars stay solid.
- **Automatic picture:** high on WebGPU with eight or more processor cores, low without a graphics chip or with two cores or fewer, otherwise medium. It may step down on the title screen, never during a ride.
- **Old saves:** someone who had turned shadows or sharpness down keeps a lower picture.

## Not this cycle

People on the sidewalks (FRQ-3), light from the real clock or weather, rain, night.

## Result

![Before and after at five tour places](pictures/frq-5-before-after.jpg)
![The mural, late afternoon, fog and dusk](pictures/frq-5-lights.jpg)

"Before" is commit `1b8ecfc`; the names in the street came with FRQ-4.

| Item | Result and evidence |
|---|---|
| G-1 | Met. The title rides from Steiner and Waller to the Panhandle |
| G-2 | Met here, with `npm run perf`. A base laptop is still untried |
| G-3 | Met in the builder's own judgement, from pictures on WebGPU and some on WebGL 2 |
| G-4 | Met. A tree put between camera and rider faded on both backends |
| G-5 | Met in the builder's own judgement |
| G-6 | FRQ-7 was built at the same time and merged first, so its models and movement are used and the ones made here were dropped. Added to them: head and tail lamps at dusk, reflections that dim, fading, and simpler models sooner on the low picture. A test holds that indicators never glow by themselves |
| G-7 | Met. All levels and lights switched during a ride on both backends without console errors, and kept after a reload |
| G-8 | Met on this machine; numbers below |

**The request is not closed.** It asks for pictures the player has looked at and prefers, and that has not happened yet.

### Time per frame

The table was measured before FRQ-6 and FRQ-7 were merged in, with this branch's own vehicles. One run of each after that merge, with FRQ-7's vehicles: medians 7.4 to 9.1 ms on WebGPU and 7.1 to 10.1 on WebGL 2, 99th percentiles up to 13.1 and 14.2. Dusk was not measured again.

Milliseconds at 1920 by 1080, high picture, clear day. `main` with FRQ-4 (`eb3a5e8`) against this branch, in turns. Three runs each on WebGPU, two on WebGL 2; lowest to highest.

| Scene | WebGPU median, before | after | 99th, before | after | WebGL 2 median, before | after | 99th, before | after |
|---|---|---|---|---|---|---|---|---|
| Valencia | 4.3 to 4.8 | 7.3 to 7.5 | 5.5 to 6.2 | 8.6 to 8.8 | 5.5 to 5.6 | 5.0 | 6.6 to 6.8 | 6.1 to 6.4 |
| Market | 4.7 to 5.2 | 7.7 to 8.0 | 6.2 to 6.6 | 9.2 to 11.2 | 5.2 to 5.7 | 5.4 to 5.5 | 6.6 to 7.1 | 7.1 to 7.2 |
| Scott | 4.6 to 5.2 | 7.6 to 8.1 | 5.7 to 6.6 | 9.2 to 13.8 | 5.2 to 5.7 | 5.5 to 5.6 | 6.2 to 6.8 | 7.0 to 7.1 |
| Wiggle ride | 6.7 to 6.8 | 8.7 to 9.2 | 8.9 to 9.2 | 12.2 to 13.3 | 6.3 to 7.0 | 8.2 to 8.7 | 8.2 to 9.0 | 11.9 to 12.7 |

These ran without a visible window, so they compare builds; they are not a player's frame rate. One run of the new build in a visible window gave medians of 6.8 to 8.0 ms on WebGPU and 5.6 to 7.7 on WebGL 2, and 99th percentiles up to 11.4 and 11.8.

- On WebGPU the new picture costs 2 to 3 ms a frame and leaves about 7 of the 16.7.
- Dusk, one run: medians 6.6 to 8.2, but a 99th percentile of 32.0 on Market, only just inside the budget. It was not repeated.
- Other work was running on the machine throughout (load 22 to 55). Earlier runs, under heavier interference, had stalls over 33 ms in old and new builds alike. The worst single frame here was 76.5 ms.

Measured on: Apple M1 Pro, Chrome, pack `11bfc2807e94`, seed 1.

Not tested: a base laptop, Safari, Firefox, Windows, touch, loading time and memory. No independent critic has looked, and nobody has compared lane and signal visibility other than by eye.

Surprises: far trees cost more than all the buildings, because each was also drawn into a shadow map it could not reach.
