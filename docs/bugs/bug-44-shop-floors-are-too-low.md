# BUG-44: Shop floors are 3 m high in New York, and long fronts on a slope get a tall blank base

Status: fixed in cycle 11, 2026-12-28, not yet reviewed. Found while building [cycle 9](../cycles/cycle-9-photoreal.md), 2026-12-28. Severity: medium. Owner: `geospatial-engineer` agent.

## What happens

The heights of shop signs are stored in the city pack for a ground floor of 3 m. New York's are nearer 4 to 5 m. The fronts keep to 3 m so that the signs fit.

On sloping ground a long shop front has one level, so its low end stands on a blank wall instead of stepping down.

## Where to start

Store the ground floor's height with the building in the pack, from floors and measured height, and let signs and fronts both read it. Rebuild the packs.

## What was done

- The pack holds the height of the ground floor with each building that has a shop (`shop`, pack version 10, so every city must be built again). It comes from the floors on record and the measured height; where there is no count of floors, the city's usual height, which is ASSUMED: no source here gives a storey's height. The most common heights are 4.8 m in New York (3,808 of 7,374, the most the rule allows), 4.4 m in San Francisco (3,368 of 5,903, also the most), and 3.8 m in Saskatoon and Baku. So where the floors on record leave more, the limit decides, and the limit is ASSUMED.
- Signs and fronts both read it (`shopFloor` and `standsOf` in `src/world/fronts.ts`). A sign hangs in the band over the shop windows.
- A front on a slope steps down, one level for about each 0.45 m of fall and no shop narrower than 3.4 m. The space left over a lower level gets windows where they fit.

| Lower edge of the signs over the ground, middle value | before | after |
|---|--:|--:|
| New York | 2.08 m | 3.62 m |
| San Francisco | 2.09 m | 3.25 m |
| Saskatoon | 2.06 m | 2.66 m |
| Baku | 2.18 m | 2.74 m |

In New York 50 of 6,063 signs hang lower than 2 m, before 595: they are on low roofs or at the steep end of a front. The pack grows by 0.005 to 0.08 MB a city. Tests: "BUG-44" in `tests/fronts.test.ts`.

Looked at after the change: Orchard Street, 3rd Avenue, Columbus Avenue and Sutter Street (both sloping), Valencia Street, one shop street each in Baku and Saskatoon. Fronts step down with the sidewalk. The picture taken on 2nd Avenue shows no shop front near enough to judge. Triangles in four still views: 0.1 to 0.3% more, draw calls the same.
