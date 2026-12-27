# Research 13: Where to get what a photoreal city is made of

2026-12-27. The shelf for [FRQ-34](../frq/frq-34-photoreal-city.md): materials, skies, models, motion, sound, records, methods. What each task takes from it is on the task's page. The rules for using any of it are in [ADR 0005](../adr/0005-photographed-materials-and-models.md).

**Checked today** means the page opened and its licence was read there on 2026-12-27. Nothing here has been downloaded, opened or tried in the game. The names in the "the reference uses" lines come from [its credits](https://bikenyc.netlify.app/files/credits__index-b68c093139.html). They are a hint of what works, to be fetched from the maker, never from that game.

## Licences at a glance

| Source | Licence | Credit needed | Read where |
|---|---|---|---|
| ambientCG | CC0 1.0 | No; we do it anyway | [licence](https://docs.ambientcg.com/license/): "You can include the raw files in your project, for example a video game" |
| Poly Haven | CC0 | No; we do it anyway | [licence](https://polyhaven.com/license) |
| MakeHuman core assets, MPFB2 | CC0 | No | [licence](https://static.makehumancommunity.org/about/license.html). Community uploads differ: read each |
| Anny (bodies from numbers) | Apache 2.0, data CC0 | Notice | [read me](https://github.com/naver/anny#license). Its `smplx` part is non-commercial: **leave it out** |
| 100STYLE (walking) | CC BY 4.0 | Yes | [record](https://zenodo.org/records/8127870) |
| Sketchfab models | Set by each author | CC BY: yes | Each model's page, on the day. Never "Standard", NC, ND or SA |
| Freesound | Set by each sound: CC0, CC BY, or non-commercial | CC BY: yes | [FAQ](https://freesound.org/help/faq/). **Refuse non-commercial and Sampling+** |
| Google Fonts | Mostly OFL 1.1, some Apache 2.0 | Licence text goes with the file | [repository](https://github.com/google/fonts), [OFL](https://openfontlicense.org/) |
| Overture buildings | ODbL | Yes, and share-alike | [attribution](https://docs.overturemaps.org/attribution/). **It contains Google Open Buildings and Microsoft footprints, which ADR 0002 point 1 refuses.** Out, unless rows can be kept by source |
| DataSF assessor's roll, historic status | PDDL | No; we do it anyway | On each dataset's page |
| NAIP aerial photographs | Public domain, by the reference's credits and the pages below; **terms not yet read by us** | | [CHORE-24](../chores/chore-24-what-records-say-about-buildings.md) |

## Skies

Poly Haven has 1,087. The ones named `puresky` have no ground or buildings in them, which is what we need: our own city stands in front. Raw sizes for one: 1K 1.4 MB, 2K 5.5 MB, 4K 20.7 MB, so what ships must be small and recompressed.

| Light today | Try | |
|---|---|---|
| Clear day | [kloofendal 48d partly cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | The reference uses this one, and `kiara_3_morning` |
| Fog | [kloofendal overcast](https://polyhaven.com/a/kloofendal_overcast_puresky), [misty morning](https://polyhaven.com/a/kloofendal_misty_morning_puresky) | |
| Late afternoon | `qwantani_late_afternoon_puresky`, `lonely_road_afternoon_puresky` | |
| Dusk | [qwantani dusk 2](https://polyhaven.com/a/qwantani_dusk_2_puresky), `belfast_sunset_puresky` | |
| Night | `qwantani_night_puresky` | Only with [FRQ-45](../frq/frq-45-time-of-day.md) |

The whole list as data: `https://api.polyhaven.com/assets?t=hdris`.

## Surfaces

ambientCG and Poly Haven, both CC0, both with an address that a script can read (`https://ambientcg.com/api/v2/full_json?id=NAME&include=downloadData`, `https://api.polyhaven.com/files/NAME`). ambientCG lists 79 asphalts and roads, 35 bricks, 13 sidings and 22 roofs. Raw size at 1K: 4 to 11 MB each at ambientCG as JPEG with every map, 0.4 to 2.9 MB at Poly Haven for colour, slope and the packed map.

| For | Try first | The reference uses |
|---|---|---|
| Asphalt | [Asphalt031](https://ambientcg.com/view?id=Asphalt031), Asphalt015, Poly Haven `asphalt_02` | Asphalt015, 022, 023S, 030, 031, AsphaltDamageSet001; `aerial_asphalt_01`, `asphalt_02`, `asphalt_04` |
| Sidewalk | Concrete034, [hexagonal concrete paving](https://polyhaven.com/a/hexagonal_concrete_paving), `concrete_floor_worn_001` | Concrete016, 034, 037, 040, 045; PavingStones 042 to 129 |
| San Francisco walls | [WoodSiding001 to 013](https://ambientcg.com/view?id=WoodSiding008), PaintedWood009A, PaintedPlaster017, `grey_plaster_03` | PaintedPlaster011, 012, 017; PaintedWood009A |
| Saskatoon walls | WoodSiding again in other colours, Bricks051, `red_brick_03`, PaintedPlaster for stucco | [Bricks051](https://ambientcg.com/view?id=Bricks051), 025, 059, 075A; `brick_wall_006`, `red_brick_03` |
| Roofs | [RoofingTiles001 to 015](https://ambientcg.com/view?id=RoofingTiles001), gravel for flat roofs (Gravel022, 035) | Gravel022, 035, 040, 041 |
| Grass, soil, leaf litter | Grass004, Ground037, ScatteredLeaves001 | Grass004, Ground023 to 071, ScatteredLeaves001 |
| Bark and leaves | Bark007, Bark001 to 011, [LeafSet014](https://ambientcg.com/view?id=LeafSet014) and its neighbours | Bark001 to 011; LeafSet002 to 028 |
| Dirt and wear on top | SurfaceImperfections003, 015, 016; Rust007 | The same |

## Models

| Thing | Where | Weight and warning |
|---|---|---|
| Street things, CC0 | Poly Haven: [fire hydrant](https://polyhaven.com/a/fire_hydrant) 5.5 MB, [street lamp](https://polyhaven.com/a/street_lamp_01) 2.2, [utility box](https://polyhaven.com/a/utility_box_01) 2.0, [trash can](https://polyhaven.com/a/metal_trash_can) 5.0, [electricity poles](https://polyhaven.com/a/modular_electricity_poles) 12.4, [chain-link fence](https://polyhaven.com/a/modular_chainlink_fence) | Raw at 1K. Each must be thinned |
| Street things, CC BY | [American fire hydrant](https://sketchfab.com/3d-models/american-fire-hydrant-d021f42ea8c44afe9c90655beaa36d89) by Fayruso, 34,568 triangles; [city trash can](https://sketchfab.com/3d-models/green-city-trash-can-c5d23e21daef4fc2a62704149f5f9af6), 5,134, and [mailbox](https://sketchfab.com/3d-models/large-mailbox-d3efdb58cce44aa78446f8c620e49738), 2,692, by Raffey | The can and mailbox look like New York and the United States. **Not for Saskatoon** |
| Shrubs and grass, CC0 | [shrub 01](https://polyhaven.com/a/shrub_01) 6.9 MB, [grass](https://polyhaven.com/a/grass_medium_01) | |
| Trees, CC0 | [jacaranda](https://polyhaven.com/a/jacaranda_tree) **215 MB**, [fir](https://polyhaven.com/a/fir_tree_01) **487 MB** and 7.9 million polygons, `island_tree_01` 66 MB | **Too heavy to use, even thinned.** Good to look at while growing our own from bark and leaves: [FRQ-39](../frq/frq-39-trees-with-branches-and-leaves.md) |
| Cars, CC BY | [Generic passenger car pack](https://sketchfab.com/3d-models/generic-passenger-car-pack-20f9af9b8a404d5cb022ac6fe87f21f5), 69,312 triangles for ten cars, and [civil service vehicles](https://sketchfab.com/3d-models/generic-civil-service-vehicles-pack-8ff2a13f30914932a70c7950cfa58465), 92,709 for twelve, both by comrade1280; [light truck of 1995](https://sketchfab.com/3d-models/lct-3000-95-low-poly-model-663a0953c038434a918cb85725c88ffa) by DanielZhabotinsky, 18,947 | "Generic" on purpose: few marks to take off. Low in triangles: ours beside the rider has 11,400 |
| Clothes, CC BY | [Style3D's garments](https://sketchfab.com/Style3DMeta): [hoodie](https://sketchfab.com/3d-models/knitted-hooded-short-sweaterhoodie-9abfb22e16564d4587bb8dbbc7a61de3), [jeans and sweater](https://sketchfab.com/3d-models/shirt-sweater-jeans-suit-aa3e0287c2a44f448cdfefa098542a56) and others | 120,000 to 700,000 triangles each. Bake to a small model |
| Rider's things, CC BY | [Helmet](https://sketchfab.com/3d-models/bicycle-helmet-b8cd664ad39b47f48754a052779ee9ed) by WA7KVI, 49,934; [gloves](https://sketchfab.com/3d-models/leather-driving-gloves-3d-scan-e47dd2b1c075455e85962ccc8330170e) by EveBatStudios, 897,082; [backpack](https://sketchfab.com/3d-models/backpack-photogrammetry-d4b6b11d41ea401e98384401df735c12) by SmallpolyArt, 303,347 | |

**Each Sketchfab row was read through its public record today and said "CC Attribution", download allowed.** One model in the reference's own credits, a farmer's work suit, shows no licence and no download today. That is why [CHORE-23](../chores/chore-23-asset-ledger-and-credits.md) keeps a dated proof.

Left out on purpose: the reference's scans of real people ([ADR 0005](../adr/0005-photographed-materials-and-models.md) point 5), its named car makes (point 6), and its bike-share station table, which it says is not offered for reuse.

## People and movement

- Bodies and faces that are nobody's: [MPFB2 for Blender](https://github.com/makehumancommunity/mpfb2), [asset packs](https://static.makehumancommunity.org/assets/assetpacks/index.html), [Anny](https://github.com/naver/anny) for many bodies from a few numbers.
- Walking, standing and turning: [100STYLE](https://www.ianxmason.com/100style/), over 4 million frames in 100 styles by one actor, 60 a second, 28 joints; the plain set is 1.5 GB. Take "neutral" and a few others, a second or two each.

## Sound

For [FRQ-22](../frq/frq-22-sound.md), if Matt's ears say that made sounds are not enough. The reference's whole set is 3.7 MB. [Freesound](https://freesound.org/) has [a search a script can use](https://freesound.org/docs/api/), with a licence filter; it needs a free key, which only the player can make. Search the names below there and read the licence on the page.

| For | The reference credits | Licence it states |
|---|---|---|
| Chain and coasting | BIKE CHAIN - 2 by SamuelGremaud; Bike wheel, coasting, medium speed by SpliceSound | CC0 |
| Shift, bump, tyre | Bike_gear_shift_click and Tire_thump by ChemiCatz; Bike Tire Quick Double Stop by RoofDog | CC0 |
| Bell | Bicycle-bell_03 by newagesoup; Bicycle_Bell_from_BikeKitchen_Augsburg_09 by geraldfiebig | CC0 |
| Cars passing | "Cars in motion" and others by Soundholder | CC BY 3.0 |
| Bus | Bus Idle 1 by Rylius; Bus Step Lowering FS by Sailor55 | CC BY 4.0 |
| Leaves, birds, sea | Rustling_leaves by laurenmg95; Birds_early_morning_5 by Zabuhailo; Waves close coast small by klankbeeld | CC BY 4.0, some 3.0 |
| Feet | Footsteps on concrete by callumgrgbrrgbrvb | CC0 |

The reference's New York street recordings belong only in our New York: a siren or a crowd from Manhattan is not San Francisco.

## Facts about buildings

| City | Source | For |
|---|---|---|
| San Francisco | [Assessor's roll](https://data.sfgov.org/d/wv5m-vpq2) and its [use codes](https://data.sfgov.org/d/pa56-ek2h) | Year, storeys, construction, use |
| | [Historic status by parcel](https://data.sfgov.org/d/3tsw-4idn) | Year; which buildings matter |
| | [Tall building inventory](https://data.sfgov.org/d/5kya-mfst), 2019 | Facade material of towers, for downtown |
| | [Curbs and islands](https://data.sfgov.org/d/4s5e-m4gv), [curb ramps](https://data.sfgov.org/d/ch9w-7kih) | Backlog item 3: real kerbs beside a photographed road |
| Saskatoon | OpenStreetMap's [building](https://wiki.openstreetmap.org/wiki/Key:building:material) and [roof](https://wiki.openstreetmap.org/wiki/Simple_3D_Buildings) tags | House or garage; a few materials and roofs |
| | NRCan's surface survey, already used | Roof shape, if RQ-13 says yes |
| | **Aerial photographs: none found yet that we may ship** | Ask the city; part of CHORE-24 |
| United States | [NAIP on AWS](https://registry.opendata.aws/naip/), [on Planetary Computer](https://planetarycomputer.microsoft.com/dataset/naip), [USDA](https://naip-usdaonline.hub.arcgis.com/) | One roof colour a building; the far city from above |

## Methods and tools

Our three.js is 0.188.0. Each class named here was found in the installed package today; none was run in our game.

| For | In three.js | Read |
|---|---|---|
| Sky as light | `PMREMGenerator`, `HDRLoader`, `UltraHDRLoader` | [example](https://threejs.org/examples/webgpu_pmrem_equirectangular.html) |
| Tone mapping and real materials | `renderer.toneMapping`, `MeshStandardNodeMaterial` | [Filament's guide](https://google.github.io/filament/Filament.md.html), the clearest text on both |
| Dark corners | `GTAONode` | [example](https://threejs.org/examples/webgpu_postprocessing_ao.html), [docs](https://threejs.org/docs/pages/GTAONode.html) |
| Shadows near and far | `CSMShadowNode` | [example](https://threejs.org/examples/webgpu_shadowmap_csm.html); RQ-4 |
| Smooth edges, and drawing smaller | `TRAANode`, `TAAUNode`, `FSR1Node`, `SharpenNode` | [example](https://threejs.org/examples/webgpu_postprocessing_traa.html); RQ-5 |
| Glow of lamps at dusk | `BloomNode` | [example](https://threejs.org/examples/webgpu_postprocessing_bloom.html) |
| Many surfaces in one draw | Texture arrays, compressed | [example](https://threejs.org/examples/webgpu_textures_2d-array_compressed.html) |
| Small textures | `KTX2Loader` | [docs](https://threejs.org/docs/pages/KTX2Loader.html), [KTX tools](https://github.com/KhronosGroup/KTX-Software/releases) |
| Small models | `GLTFLoader` with `meshopt_decoder` | [gltfpack](https://github.com/zeux/meshoptimizer/blob/master/gltf/README.md), [example](https://threejs.org/examples/webgpu_loader_gltf_compressed.html) |
| Many shapes in one draw | `BatchedMesh` | [example](https://threejs.org/examples/webgpu_mesh_batch.html); RQ-1 |
| The card chooses what to draw | `IndirectStorageBufferAttribute`, compute | [Indirect draws, best practices](https://toji.dev/webgpu-best-practices/indirect-draws.html), [bundles](https://toji.dev/webgpu-best-practices/render-bundles.html) |
| Changing detail without a jump | | [example](https://threejs.org/examples/webgpu_lod_transition.html) |

## Questions to settle first

They follow RQ-1 to RQ-9 in [research 10](10-performance-open-questions.md) and its rule: **an answer is a measurement on this game.** Times are guesses.

### RQ-10: Can our three.js let the card choose what to draw?

**Why.** It looks like the reason the reference draws a rich street in about 100 calls. **Known.** `drawIndirect` is in the installed WebGPU backend. **Try.** Trees of the open tiles only: instance places in a storage buffer, a compute pass that tests distance and view and picks a level, one indirect draw per level. **Hand back.** Script time, card time, draws; what a tile costs to add and drop; what WebGL 2 does instead. **Owner.** `rendering-engineer` agent, 2 days, with RQ-1. **Decides.** [FRQ-49](../frq/frq-49-the-card-chooses-what-to-draw.md).

### RQ-11: Which form should textures ship in?

**Why.** A 1K colour, slope and packed map is 16 MB on the card as plain dots with smaller copies, about 4 MB compressed. The download is another question: KTX2 with UASTC is sharp and large, ETC1S is small and rough. The reference sends AVIF and `.crate` files and holds BC textures; how it gets from one to the other is not known. **Try.** One brick and one asphalt, four ways: AVIF kept as plain dots, KTX2 UASTC, KTX2 ETC1S, and AVIF compressed by a compute pass. **Hand back.** Bytes sent, bytes held, milliseconds blocked, pictures at 1 m and 20 m. Chrome, Safari and Firefox. **Owner.** `rendering-engineer` agent, 2 days. **Decides.** [CHORE-22](../chores/chore-22-asset-pipeline.md), FRQ-36.

### RQ-12: How do walls stop repeating?

**Why.** One brick photograph on fifty houses is a worse lie than a flat colour: the eye finds the pattern. **Try.** On one block: a colour for each building over an evened-out photograph; large slow noise; a second blended layer; dirt from the ground up and under sills. **Hand back.** Pictures from 3, 15 and 60 m, and the card's time for each. **Owner.** `rendering-engineer` agent, 1 day. **Decides.** FRQ-36, FRQ-37.

### RQ-13: Can the surveys tell a pitched roof from a flat one?

**Why.** A bungalow with a flat roof is not Saskatoon. Colour and kind are missing, but both San Francisco and Saskatoon have dense heights. **Try.** Fit one, two and four planes to the heights inside 200 outlines in each city, leaving out trees that hang over. Compare with OpenStreetMap's `roof:shape` where it exists (130 in central Saskatoon) and with dated photographs. **Hand back.** Share right by shape, and how often it says "do not know". San Francisco's ground survey has bare earth only in our pack: say what a surface survey would add to the download. **Owner.** `geospatial-engineer` agent, 2 days. **Decides.** FRQ-37 part D.

### RQ-14: What does each step after the picture cost?

**Why.** The reference makes 9 to 17 passes a frame. On a laptop's card the steps after the main picture may cost more than the city. **Try.** One at a time on the four fixed scenes: tone mapping, dark corners at half size, cascaded shadows, smoothing over time, glow, drawing at 70% and 50%. **Needs.** [CHORE-14](../chores/chore-14-time-the-graphics-card.md). **Hand back.** Card time and memory for each, and what each looks like when moving. **Owner.** `rendering-engineer` agent, 2 days, with RQ-4 and RQ-5. **Decides.** What `medium`, `high` and `film` hold.

## Not tested

Whether any of these looks right in our streets. Whether the raw files are what their pages say. Whether a CC BY uploader on Sketchfab had the right to share: we cannot know, so prefer CC0, prefer "generic", and be ready to take a model out.
