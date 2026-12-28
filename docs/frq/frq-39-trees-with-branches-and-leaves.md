# FRQ-39: Trees with branches and leaves

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict. Before: requested, 2026-12-27, as part of [FRQ-34](frq-34-photoreal-city.md). Requirement: CITY-1. Owner: `rendering-engineer` agent. Size: large.

## Request

Trees that look grown: bark, limbs, leaves with sky between them, and a season.

## Today

18 kinds from the city's own list, each at its surveyed or estimated size ([cycle 3](../cycles/cycle-3-trees.md)). The crowns are closed blobs with a leaf pattern and ragged edges. In Saskatoon, where no species is known, every tree is one plain kind: on Main Street they stand like green lollipops, and they fill the view.

Trees and street furniture are 418,000 to 716,000 triangles a frame.

## Scope

1. **Grow our own.** A small offline program grows limbs by kind, from the shapes the game already has, and hangs cards of photographed leaves on them. Two or three trees a kind.
2. **Bark and leaves from photographs**, light passing through the leaves.
3. **Four steps of detail:** full to 30 m, fewer cards to 90, crossed pictures to 300, one flat picture beyond. Changes must not pop.
4. **Seasons by city.** A few leaves turned, some fallen in the gutter and on the lawn. Green stays the default until Matt chooses.
5. **What stands under them:** shrubs, hedges and tall grass, from the same parts.
6. **Saskatoon's own shapes:** the elm's vase, the ash, the spruce. Until a record names them, "kind assumed" ([backlog](../backlog.md) item 35).

## Resources

- Leaves: [LeafSet014](https://ambientcg.com/view?id=LeafSet014) and others numbered near it; bark: Bark001 to 011; litter: ScatteredLeaves001. All ambientCG, CC0.
- Small plants: Poly Haven's [shrubs](https://polyhaven.com/a/shrub_01) and [grass](https://polyhaven.com/a/grass_medium_01), CC0.
- To look at, not to ship: Poly Haven's [jacaranda](https://polyhaven.com/a/jacaranda_tree), 215 MB, and [fir](https://polyhaven.com/a/fir_tree_01), 487 MB.
- Drawing thousands of them: [FRQ-49](frq-49-the-card-chooses-what-to-draw.md).

## Watch out

- **Overdraw.** Leaves are many thin see-through cards, the worst case for a laptop's card. Measure card time first; script time will not show it.
- **Trunks and heights are facts.** Only the crown between them is invented. Trunks that block the rider stay where the record puts them.
- Trees still fade when they hide the rider, and never hide a signal the real street shows.
- Fallen leaves keep off lane lines, crossings and the bike lane's surface.
- Wind follows the reduced motion setting.

## Done when

- `npm run play:shots -- --trees`, before and after: someone who knows trees names at least as many kinds as before.
- Sky shows through the crowns over Main Street and Duboce Park.
- No pop is seen in a recorded ride at 25 mph.
- Within the allowance from the `performance-engineer` agent, on the card as well as in script.

## Not tested

Any of it, and whether our 18 kinds can be grown from data the game already has.
