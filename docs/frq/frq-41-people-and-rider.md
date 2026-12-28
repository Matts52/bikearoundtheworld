# FRQ-41: People, and a rider, who look like people

Status: built in [cycle 9](../cycles/cycle-9-photoreal.md), waiting for the player's verdict. Before: requested, 2026-12-27, as part of [FRQ-34](frq-34-photoreal-city.md). Requirements: CITY-1, LIFE-1. Owner: `rendering-engineer` agent. Size: large. In wave 5: good people are the hardest thing here, and poor ones look worse than plain ones.

## Request

People who stand, walk and ride like people, and the rider you look at the whole way.

## Today

People on foot are one simple jointed figure of about 1,000 triangles in different colours, with no face. The rider is 10,266 triangles, in 24 meshes, with a plain face. All made in code.

## Scope

1. **The rider first**, since they are always on screen: body, hands on the grips, cloth that folds, helmet, pack. A choice of a few riders (backlog item 23).
2. **A cast of 12 to 16 passers-by**, faces that belong to nobody, in clothes for the city and the season.
3. **Recorded movement:** walk, wait, look before crossing, talk, sit.
4. **Three steps of detail**, the last a few dozen triangles that still walk.
5. **Bones worked out on the card**, so 90 people do not cost the page ([BUG-20](../bugs/bug-20-people-on-foot-cost.md)).

## Resources

- Bodies, skin and hair: [MPFB2](https://github.com/makehumancommunity/mpfb2) and its [asset packs](https://static.makehumancommunity.org/assets/assetpacks/index.html), CC0 for the core set; [Anny](https://github.com/naver/anny), Apache 2.0, without its `smplx` part.
- Movement: [100STYLE](https://zenodo.org/records/8127870), CC BY 4.0.
- Clothes, helmet, gloves, pack: [research 13](../research/13-realism-resource-library.md#models), CC BY, very heavy before thinning.

## Watch out

- **No scans of real people**, even with a licence ([ADR 0005](../adr/0005-photographed-materials-and-models.md) point 5).
- **People of every age, build and skin, dressed as people of that city dress.** No figure is a joke or a type.
- What a person is about to do must be readable: looking, stepping off, waiting. That is what a rider has to learn.
- People get hurt nowhere: a touch still ends in a kind note.
- A face that is nearly right is worse than none. Judge it at 3 m and moving.

## Done when

- Close-ups, and a ride through 24th Street and down Broadway Avenue, that Matt prefers to today's.
- Nobody asked finds a figure odd or insulting.
- Someone can tell at 25 m whether a person means to cross, at least as well as today.
- 90 people cost less script time than today.

## Not tested

Any of it.
