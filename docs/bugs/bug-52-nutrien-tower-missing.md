# BUG-52: Nutrien Tower is missing, and its neighbour is a block of flats

Status: fixed, 2026-12-28. Asked for by Matt the same day, after [BUG-50](bug-50-sights-as-plain-blocks.md): Nutrien's towers should be a landmark, properly drawn. Severity: high, it is the highest building in Saskatchewan and stands beside the Traffic Bridge.

![Before on the left, after on the right: from the river, and from 3rd Avenue at 19th Street](bug-52-before-after.jpg)

## What happened

- **Nutrien Tower stood 3.2 m high.** The survey of 2019 saw a pit 10 m deep under cranes, that of 2021 does not have it, and a building in neither got one storey. The map gives 88.5 m.
- **River Landing East Tower**, 13 storeys of the same design, had its height but was drawn as a beige block with small windows.

## What was done

- A building that neither survey saw standing takes the height on OpenStreetMap, where there is one, marked `mapped` (`pipeline/saskatoon.ts`, [ADR 0002](../adr/0002-data-and-licences.md)). Today that is this one building. **A pack built before this needs `npm run data:build -- --city saskatoon`.**
- Both towers are sights with a model of their own (`src/render/sights-saskatoon.ts`): two halves that step down in opposite directions, fronts that lean out or in, dark fins on the sides, strips of light, and the name in plain letters, no logo.
- Their glass mirrors the sky (`src/render/mirror.ts`), and some offices are lit after dark. It is drawn once in the first frame, so that it is not compiled in the middle of a ride.

`tests/sights.test.ts` holds the height, its mark, and that both models stand in their place.

## Evidence

Looked at beside seven photos on Wikimedia Commons, none stored: "Nutrien Tower" (2021), "K W Nasser Plaza and Traffic Bridge at Night" (2023), and "2024 08 24 IMG 5855" and "5929", "2024 08 25 IMG 6239", "6518" and "6733". The East Tower's roofs, 58, 55, 51 and 47 m, are read off the survey of 2019, leaving out the arm of a crane at 70 m.

Before and after, 1920 by 1080, high, day, M1 Pro, headless Chrome, WebGPU. Frame times were taken before the glass was drawn in the first frame, on a machine with other work on it.

| | Before | After |
|---|--:|--:|
| Median frame, `broadway`, 2 runs | 7.6, 6.2 ms | 8.0, 6.9 ms |
| Median frame, `downtown`, 4 runs | 8.7, 7.3, 6.9, 6.8 ms | 8.2, 10.8, 7.4, 7.3 ms |
| Median frame, facing the towers, 2 runs | 7.5, 7.4 ms | 6.8, 8.4 ms |
| Draw calls, most, `downtown` | 717 | 729 |
| First pedal, 4 starts, last build | 5.69 to 6.08 s | 5.78 to 6.04 s |
| Longest block at the start, same | 641 to 694 ms | 633 to 681 ms |

With the towers shown and hidden on one page the median differs by 0.1 ms. They are 1,800 triangles in 6 meshes. Turning towards them makes as many new pipelines as before the change.

## Assumed, and not tested

- INVENTED: how far the fronts lean, where each fin and strip of light is, the ground floors in detail, and which offices are lit. Nutrien Tower's steps are read off photos by eye.
- The strips are white after dark; in the photo of 2023 they are violet, and they may change.
- An earlier build had a block of 1.5 to 1.9 s in 2 of 10 starts; it was not seen in the last 4, nor explained.
- Nobody who knows the towers has judged them. Graphics card time, frames at night, WebGL 2 and lower qualities were not measured.
- The Alt Hotel and No. 1 River Landing beside them are still plain blocks.
