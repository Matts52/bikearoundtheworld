# CHORE-22: From raw files to small game files

Status: done in [cycle 9](../cycles/cycle-9-photoreal.md): `npm run stock`. Before: open. For [FRQ-34](../frq/frq-34-photoreal-city.md), wave 0. Owners: `architect` agent for the design, `rendering-engineer` agent to build. Size: medium. After [CHORE-23](chore-23-asset-ledger-and-credits.md)'s ledger and [RQ-11](../research/13-realism-resource-library.md#rq-11-which-form-should-textures-ship-in).

## Why

The game has never loaded a picture or a model. Raw materials are 2 to 11 MB each at 1K, and a model may have 900,000 triangles. The reference game, with about 160 surfaces, ships 72 MB to a desktop; without a step like this, the raw files alone would be over 1 GB.

## Scope

1. **Fetch** what the ledger names, by a pinned address and hash, into a folder outside git, as `npm run data:get` does for city data. A changed file stops the build.
2. **Surfaces:** even out light and colour, resize, pack shade, roughness and height into one picture, join into arrays, compress for the card.
3. **Models:** take off marks, join parts, thin to two or three levels, pack corners small.
4. **Skies:** shrink, blur for light, find the sun's direction and write it down.
5. **Sounds:** cut, level, compress, if [FRQ-22](../frq/frq-22-sound.md) needs them.
6. **Write** content-named files, their sizes, and the credits, for the game to read.
7. **A sheet of everything**, as `scripts/tree-sheet.ts` makes for trees, so a person can look at it all in a minute.

Add the commands to `CLAUDE.md` when they exist, not before.

## Resources

- [KTX tools](https://github.com/KhronosGroup/KTX-Software/releases) and [three.js `KTX2Loader`](https://threejs.org/docs/pages/KTX2Loader.html).
- [gltfpack and meshoptimizer](https://github.com/zeux/meshoptimizer/blob/master/gltf/README.md). The decoder and a simplifier are already in the installed three.js.
- Addresses a script can read: `https://api.polyhaven.com/files/NAME`, `https://ambientcg.com/api/v2/full_json?id=NAME&include=downloadData`. Sketchfab needs a signed-in download: Matt does that once by hand, and the ledger keeps the hash.

## Done when

- From a clean copy, two commands make every game file, the same bytes each time.
- A file without a row in the ledger stops the build.
- One brick, one asphalt, one sky and one hydrant go all the way through and are seen in a test page.
- The step runs in under five minutes and is not part of `npm run check`.
- `npm run perf:load` counts the new files.

## Watch out

- Tools with programs of their own (KTX) must be easy to install or come from npm. Say which.
- Downloaded archives are untrusted: unpack to an empty folder and run nothing from them.
- The game must start without these files: plain materials first.
