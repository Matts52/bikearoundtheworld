# FRQ-8: Parks that feel like the real ones

Status: built in [cycle 2, parks](../cycles/cycle-2-parks.md), 2026-12-26, waiting for the player's verdict. Requirements: CITY-1, EXPL-1. Budget: [the quality PRD](../prd/02-quality.md).

## Request

Better park graphics. Each park should feel like the actual park it is.

## Today

From pictures and the pack before this work (`11bfc2807e94`):

- **Every park is the same park:** one flat green, two kinds of round tree, nothing else. Without the label, Buena Vista, the Panhandle and Alamo Square cannot be told apart.
- **The trees are invented.** They are scattered by chance, about 4 to 8 m tall. The laser survey of 2023 puts the middle Panhandle tree at about 25 m and the tallest near 41 m.
- **Kinds of ground are thrown away.** Gardens, dog runs, lawns and a cemetery are all drawn as "park"; courts are plain green shapes with no lines.
- **What the map knows is not drawn:** benches, picnic tables, fences, walls, steps, memorials, play equipment, and the bare rock of Corona Heights.

## What makes each park itself

| Park | What a visitor would know it by | Where that was read |
|---|---|---|
| Panhandle | Very tall old eucalyptus, pine and cypress over open lawn, two paths, the McKinley memorial at the east end | [Wikipedia](https://en.wikipedia.org/wiki/Panhandle_(San_Francisco)) |
| Buena Vista | A steep dark wood, coast live oak on the north side, stairs and dirt trails | [Wikipedia](https://en.wikipedia.org/wiki/Buena_Vista_Park), [tree tour, 2021](https://michael-sullivan-5sbn.squarespace.com/blog/2021/3/1/buena-vista-social-distancing-tree-tour-2-28-21) |
| Corona Heights | A bare hill of red chert | [Wikipedia](https://en.wikipedia.org/wiki/Corona_Heights_Park) |
| Alamo Square | Lawn on a hill with large dark conifers, which we take for Monterey cypress | [Photos](https://commons.wikimedia.org/wiki/Category:Alamo_Square,_San_Francisco) |
| Duboce Park | A small open lawn with trees round the edge, plums on the Scott Street side | [Friends of Duboce Park](https://friendsofdubocepark.org/archive/the-trees-of-duboce-park/) |
| Dolores Park | Open sloping lawn, palms, tennis courts | [Wikipedia](https://en.wikipedia.org/wiki/Mission_Dolores_Park), [a blog on its trees, 2009](https://burritojustice.com/2009/07/31/know-your-trees) |

## Where the data should come from

| What | Source | Why |
|---|---|---|
| Where trees stand, how tall and wide | USGS laser survey of 2023, public domain | The only source that covers every park. OpenStreetMap maps trees one by one in only a few |
| What kind of tree | Assumed from what is written about each park | No open record gives it tree by tree. It must be labelled as assumed |
| Paths, steps, courts, rock, fences, benches | OpenStreetMap | Already a source; ask it for more |

## Scope

1. **Real trees:** place, height and width from the survey.
2. **Kinds of tree** that suit each park: eucalyptus, cypress, pine, oak, palm, broadleaf.
3. **Ground:** lawn, dry grass, woodland floor, rock, dirt trails, steps, sand, courts with their lines.
4. **Things people use:** benches, tables, bins, fences, walls, nets, hoops, play equipment, memorials.
5. **One thing each park is known for:** the red rock, the tall eucalyptus, the memorial.

## Watch out

- The survey sees crowns, not trunks. A trunk must never stand on a path, a bikeway or a street.
- Low branches must not hide the rider or the way ahead.
- Trees cost frame time. Far ones need simpler shapes.
- What is assumed stays labelled as assumed.

## Done when

- Six parks can be told apart in pictures without labels.
- Trees match the survey, checked against trees that OpenStreetMap maps one by one, with the rate written down.
- No trunk or furniture stands where a bike may ride. A test proves it.
- The frame budget still holds beside the largest parks, on WebGPU and WebGL 2.

## Questions for the player

- Which park do you know best, and what is missing from it?
- Should bikes be slowed by grass and dirt?
