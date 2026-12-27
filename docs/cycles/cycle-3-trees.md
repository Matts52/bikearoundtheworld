# Cycle 3: San Francisco's own trees

Goal: on the Wiggle, Duboce, Valencia and the Panhandle, each street tree looks like the kind the city recorded there, at a height and width of its own, so a rider can know a street by its trees.

What the player sees: the plane trees, palms or purple plums of this street. Decides: nothing new. Learns: which trees grow where, a real landmark for finding the way. Trees change no stress level, route or riding.

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| T1 | 0 | Keep the species: sort every name into one of 18 kinds | A test runs all 296 names: each gets a kind or "not a tree"; counts match the table below |
| T2 | 0 | Leave out records that are no tree | 180 records match the "not a tree" pattern and are not drawn; the build report counts them |
| T3 | 0 | 18 crown models, trunks apart from crowns | Side by side in grey, without colour, at least 14 of 18 can be told apart |
| T4 | 0 | Height and width vary apart | Two neighbours of one kind and one diameter differ in height and in width; the same seed gives the same tree |
| T5 | 0 | Clearances | A test over all street trees finds none that breaks the clearance rules |
| T6 | 0 | Speed | Trees take at most 0.6 M triangles in the worst tour picture, shadows not counted; frame time at most 1 ms over today's 10 ms |
| T7 | 0 | Park mix | Panhandle shows at least 5 kinds, and tall gums and conifers stand above the rest |
| T8 | 1 | Say what is invented | The home note has the text under "Words" |
| T9 | 1 | Second crown model for the 5 commonest kinds | Round evergreen, Brisbane box, sycamore, cherry and pear, elm have two each |

## Design

**G** marks a guess, to be tuned by looking. Sizes, colours and flowering come from general knowledge of these species, not from a source checked for this spec: treat every size and colour below as G. Counts are from the city's list.

### 1. Sorting the names

Use the Latin part (before `::`), trimmed and lower case. First match wins, in this order. Checked against all 10,816 rows.

| Kind | Trees | Pattern |
|---|---|---|
| not a tree | 180 | `^(stump\|planting site\|potential site\|paved?\b\|basin\|shrub\|landscape plants\|ornamental not tree\|bambusa)` |
| unnamed | 145 | `^(\(none\)\|other\|tree(\(s\))?)?$` |
| feather palm | 203 | `^(phoenix\|syagrus\|howea\|archontophoenix\|jubaea\|dypsis)` |
| fan palm | 234 | `^(washingtonia\|trachycarpus\|brahea\|chamaerops\|cordyline\|yucca\|palm)` |
| purple plum | 513 | `^(prunus (cerasifera\|blireiana)\|cercis canadensis 'forest\|cotinus)\|purpurea\|after dark` |
| narrow | 512 | `^(ginkgo\|populus\|cupressus sempervirens\|juniperus\|thuja\|carpinus\|liquidambar\|liriodendron\|metasequoia)` |
| cherry and pear | 881 | `^(prunus(?! (caroliniana\|lyonii))\|pyrus\|malus\|crat\|cercis\|lagerstroemia\|cornus\|chitalpa\|chionanthus)` |
| sycamore | 991 | `^(platanus\|patanus)` (the city's own misspelling) |
| Brisbane box | 1178 | `^(lophostemon\|acacia melanoxylon\|brachychiton\|lagunaria\|hymenosporum\|lyonothamnus\|elaeocarpus)` |
| magnolia | 642 | `^(magnolia\|persea)` |
| fig and live oak | 778 | `^(ficus(?! carica)\|quercus (agrifolia\|tomentella\|ilex\|suber\|wislizenii)\|ceratonia\|cinnamomum)` |
| red-flowered | 699 | `^(metrosideros\|corymbia ficifolia\|callistemon)` |
| weeping | 490 | `^(maytenus\|schinus molle\|agonis\|geijera\|acacia (stenophylla\|cognata)\|salix)` |
| gum | 143 | `^(eucalyptus\|corymbia\|grevillea)` |
| strawberry tree | 147 | `^arbutus` |
| olive | 448 | `^(olea\|melaleuca\|leptospermum\|acacia\|ceanothus)` |
| conifer | 68 | `^(pinus\|cupressus\|cedrus\|sequoia\|araucaria\|picea\|calocedrus\|pseudotsuga\|cryptomeria\|taxus)` |
| elm, ash, maple | 782 | `^(ulmus\|zelkova\|celtis\|fraxinus\|acer\|jacaranda\|pistacia\|tilia\|betula\|quercus\|robinia\|gleditsia\|albizia\|aesculus\|alnus\|morus\|parrotia\|nyssa\|koelreuteria\|cassia\|cedrela)` |
| round evergreen | 1762 | `^(tristaniopsis\|pittosporum\|ligustrum\|eriobotrya\|laurus\|myoporum\|schinus\|podocarpus\|afrocarpus\|photinia\|rhaphiolepis\|rhamnus\|syzygium\|ilex\|dodonaea\|prunus\|citrus\|cupaniopsis\|azara\|quillaja)` |
| plain (fallback) | 20 | anything else |

- **Unnamed** records: with a diameter, draw the plain kind. Without one, nothing shows a tree is there: do not draw, and count them in the build report.
- The names stay grouped by look, not family: pines and cypresses share a model. The kind is ours; the species is the city's.

### 2. The 18 kinds

Height and width run from a young tree (2 inch trunk) to a full one (at "full" inches). Clear is the bare trunk's share of the height. +/- is the seeded spread, height then width.

| Kind | Height m | Width m | Full in | Clear | +/- H, W | Under / top | Trunk | Looks like |
|---|---|---|---|---|---|---|---|---|
| plain | 3.5 to 9 | 1.8 to 6.5 | 18 | .32 | 15%, 15% | `#4c6a35` `#7d9a55` | `#6b5846` | 3 clumps in a plain round head. Deliberately says nothing. |
| sycamore | 4.5 to 15 | 2 to 9 | 20 | .32 | 15%, 18% | `#5a7a38` `#93ad5c` | `#b9b09a` mottled | tall, open, 6 clumps set apart on 3 visible limbs, flattish top. Trunk has 3 or 4 cream patches, `#ddd6c2`. |
| Brisbane box | 4 to 12 | 1.6 to 6 | 18 | .30 | 12%, 15% | `#3b5e33` `#6d9150` | `#a5694a` | smooth upright egg, widest two fifths of the way up, 4 tight clumps. |
| magnolia | 3.5 to 10 | 1.8 to 6.5 | 18 | .28 | 15%, 15% | `#5b4a2e` `#3f6a3a` | `#77706a` | dense blunt cone, 4 clumps, rust-brown underneath. About 8 cream flowers, `#f4eeda`, 0.25 m, at most 4% of the crown. |
| fig and live oak | 3.5 to 10 | 2.2 to 9 | 20 | .30 | 12%, 18% | `#2c4a2a` `#4f7540` | `#9a948a` | the darkest and densest. Wide low dome, flat below, 4 merged clumps. |
| round evergreen | 3 to 8.5 | 1.8 to 6.5 | 16 | .32 | 18%, 18% | `#44652f` `#7a9c4a` | `#75685a` | loose ball, slightly uneven, 4 clumps. |
| purple plum | 3 to 6.5 | 1.8 to 5.5 | 12 | .36 | 12%, 18% | `#3d2330` `#74445a` | `#4a3b38` | small round head, 3 clumps, dark purple all summer. The easiest of all to know. |
| cherry and pear | 3 to 7.5 | 1.6 to 5.5 | 14 | .34 | 15%, 20% | `#527a3a` `#86a858` | `#5f4d48` | vase, narrow below and wide above, 4 clumps on 3 rising limbs. |
| narrow | 3.5 to 12 | 1.2 to 4.5 | 16 | .25 | 18%, 15% | `#6b8d3c` `#a3bd5e` | `#85796a` | tall, thin, with 5 short points up the sides; light yellow-green. |
| elm, ash, maple | 3.5 to 11 | 2 to 8.5 | 18 | .32 | 15%, 20% | `#56783c` `#8fae62` | `#8c7a68` | wide arching umbrella, 6 small clumps, airiest of the round kinds. |
| red-flowered | 3 to 8.5 | 1.8 to 7.5 | 20 | .30 | 15%, 18% | `#40583c` `#74896a` | `#6f625a` | dense grey-green dome on 3 stems, 4 clumps; flowers in section 5. |
| weeping | 3 to 8.5 | 2 to 7 | 16 | .33 | 15%, 15% | `#64823f` `#9db565` | `#6a5a4a` | small cap with 9 tapered curtains hanging 0.6 m below it; the clear height counts to their tips. |
| olive | 2.8 to 7 | 1.8 to 5.5 | 14 | .34 | 15%, 20% | `#6a7a5c` `#a3ae90` | `#8d877c` | grey, 5 small airy clumps, 2 leaning stems. |
| gum | 5 to 20 | 2 to 9 | 28 | .38 | 20%, 18% | `#566f55` `#8ba083` | `#cfc4ae` | tall pale trunk seen to three quarters of the height, 5 clumps set apart and stepped up it. |
| strawberry tree | 3 to 7.5 | 1.8 to 5.5 | 14 | .32 | 12%, 15% | `#3f6636` `#6f9650` | `#a8502f` | 3 bare rust-red stems, neat round head of 3 clumps. |
| conifer | 4 to 16 | 2 to 9 | 30 | .25 | 20%, 18% | `#2b4630` `#4d6b45` | `#6b5b50` | dark, 4 flat plates, the top one widest and off centre, as wind-shaped Monterey cypress. |
| feather palm | see 3 | see 3 | - | - | - | `#4f6b35` `#7f9a55` | `#7d6a55` | thick trunk, 16 arching fronds bent once, a tan knob `#9a7b4a` below. |
| fan palm | see 3 | see 3 | - | - | - | `#5b7a3c` `#8aa858` | `#8f7d6a` | thin trunk, tight ball of 14 short stiff fans, tan skirt `#a58d63` hanging 0.8 m. |

A clump is one squashed `ball` or cone; gaps between clumps show sky and make a crown airy.

**Size factor**, on height and width, where a species is unlike its kind (G): Tristaniopsis 0.75, Callistemon 0.65, 'Little Gem' 0.6, Rhaphiolepis 0.6, Acer palmatum 0.6, Laurus 0.85, Acacia melanoxylon 1.2, Pittosporum undulatum 1.1, Syagrus 0.7, Cordyline and Trachycarpus 0.45. Populus 1.4 on height and 0.7 on width. All others 1.

### 3. Size from the trunk

`d` is the recorded diameter in inches. All chances are separate seeded draws, from the tree's position.

1. `t = clamp((d - 2) / (full - 2), 0, 1)`.
2. `H = (H0 + (H1 - H0) * t^0.65) * factor * (1 +/- spread)`. Trees grow up first.
3. `W = (W0 + (W1 - W0) * t^0.9) * factor * (1 +/- spread)`. Then they grow out. Draw it apart from height.
4. Then apply section 4. Clearance always wins over size.

- **Unknown diameter** (missing or 0), or over 45 on anything but a palm (60 is our cap and looks like a filler value): size is assumed. Use the kind's median diameter in the pack times 0.7 to 1.4. Keep it marked unknown in the pack; count it in the report.
- **Palms**: the trunk does not tell the height. Feather: H 6 to 13, W 6 to 8. Fan: H 8 to 20, W 2.6 to 3.4. Draw evenly, then the size factor. Feather palms under 6 inches: H 3 to 5, W 3 to 4. Fan palms under 6 inches: H 3 to 6.
- **Palm crowns**: lowest tips, which count as C: H - 3.2 for feather, H - 2.7 for fan, and never more than half the height. (First written as 2.7 and 2, which looked like flat discs.) The trunk ends a little under half way up the head. Section 4's formula for C does not apply.
- **Trunk radius**: `d * 0.0127` m, held to 0.04 to 0.45; three stems use 0.6 of it each. It must not grow with crown width.
- **Lean**: 0 to 3 degrees any way; weeping, olive, red-flowered 0 to 6; conifer 0 to 8 toward the east, as the west wind pushes (G). Palms 0 to 2. On streets, never lean toward the road by more than 2.
- **Colour**: per tree, brightness 0.88 to 1.06 and each of red and blue 0.97 to 1.03, on the crown only. Turn: any angle.

### 4. Clearances

Clear height `C = clamp(share * H, min(2.5, 0.55 * H), 5.5)`. The city asks for about 2.4 m over sidewalks and 4.3 m over the road (from memory, to be checked). `k` is the trunk's distance to the kerb line; "overhang" is `W/2 - k`. If it is over the limit, cut W.

| Where | Lowest leaves | Largest overhang past the kerb |
|---|---|---|
| Beside parked cars, C under 3.5 | 2.5 m | 1.8 m |
| Beside parked cars, C 3.5 to 4.3 | 3.5 m | 2.4 m |
| Any, C 4.3 or more | 4.3 m | 3.5 m |
| Bike lane or traffic lane at the kerb (Valencia), H 5.5 or more | raise C to 3.5 m | 1.5 m |
| The same, H under 5.5 | 2.5 m | 0.6 m |
| Within 15 m before a stop line | raise C to 3.2 m, and H to at least 5 m | 0.6 m |

- The last row wins over the others. It keeps stop signs (top 2.9 m) and signals in view, and is invented pruning.
- W is never under 1.2 m. The trunk never moves. A tree on a median uses its nearest kerb.
- Palms are never stretched or raised to fit: where C is too low for a row, cut W only.
- Toward buildings: a crown may enter a wall by 0.8 m at most, else cut W (P1).
- Parks: C at least 3 m, no width limit.

### 5. Season: mid-June

One fixed time of year: long light, full leaf, and the game's green parks. Flowering then (G on dates):

- **Red-flowered**: a seeded 45% of trees bloom, over 15% of the crown, as 10 to 14 small patches on the upper half. `#b3262b`; Corymbia may use `#d9532c`. The rest have none: two crown models.
- **Magnolia**: every tree, a few flowers, as above.
- **Not flowering**: cherries, plums and pears flower from about January to April, so in June they are leaves only. Strawberry tree is not flowering either. No autumn colour on ginkgo, sweet gum or pear.
- Small June flowers on Brisbane box, water gum and privet are too small to see at riding speed; left out. Jacaranda does flower in June, but is drawn as an elm: see "Not this cycle".

### 6. Park trees (not used)

**Overtaken:** [cycle 2, parks](cycle-2-parks.md) was merged while this was being built. It takes park trees from a laser survey, which is better than the mix below, so its trees stay and this section was dropped.

No source maps them. Same spots as now; kind by chance, diameter 8 to 36 evenly.

| Kind | Park | Wood |
|---|---|---|
| conifer | 25% | 35% |
| gum | 20% | 40% |
| plain | 20% | 10% |
| fig and live oak (as coast live oak) | 15% | 10% |
| round evergreen | 10% | 5% |
| elm, ash, maple | 5% | 0 |
| red-flowered | 5% | 0 |

No palms, plums or cherries: a player would take them for a real landmark. Shares are G.

### 7. Building them

- **Crown and trunk are separate instanced models.** Crown: 1 m wide, 1 m tall, from its base; scale `(W, H - C, W)`. Trunk: radius 1, height 1; it runs 35% of the way into the crown. Trunks share 3 models (single, three-stem, palm) and take their colour per tree.
- **Triangles, crown**: near 320 to 480 (palms up to 420), far 60 to 100. Trunk: near 12 to 60, far 12. No crown over 500.
- **Near** is a map cell within 140 m, **far** from there to 620 m. Change back only after 20 m more, so it does not flicker. Near and far share outline, width and average colour.
- Only near trees cast shadows. Rough sum (G), trunks included: 500 near at 490 and 3,000 far at 112 is 0.58 M. Shadows draw the near ones again, about 0.25 M more.
- More kinds means more draw calls. If the frame passes 11 ms, first use 260 m cells for far trees, then drop T9.

### Words

Home note, added sentence: "Street trees stand where the city records them, at sizes estimated from their trunks." No other words on screen.

## Not this cycle

- Park trees, and fading trees that hide the rider: both came from other work and are kept.
- Naming a tree when the player asks about a street; the pack should keep enough to add it.
- A jacaranda model with purple flowers (80 trees, mostly young). First to add if the budget allows.
- Seasons, wind, falling leaves, empty tree beds and stumps.

## Result

![Before and after: Valencia, Market at Church and Waller](cycle-3-trees.jpg)

![All 18 kinds at trunks of 3, 9, 18 and 24 inches, with posts 1.75 m tall](cycle-3-trees-kinds.jpg)

Back row first: plain, sycamore, Brisbane box, magnolia, fig; round evergreen, plum, cherry, narrow. Then elm, red-flowered, weeping, olive, gum; strawberry, conifer, feather palm, fan palm.

| Item | Result and evidence |
|---|---|
| T1 | Met. The build report's counts match the table, less 8 trees outside the map. A test sorts 22 awkward names; it does not hold all 296 |
| T2 | Met. 180 left out, and 79 more with neither name nor trunk size |
| T3 | Met by the builder's count only: 15 of 18 in grey. The designer counted 11 on the first version and gave new shapes for the rest; nobody independent has recounted. Plain, plum and round evergreen are the closest |
| T4 | Met. Tests: at one trunk size, height and width each vary by more than 1.2 times and do not move together |
| T5 | Met by a test over all street trees, except that no crown is made narrower than 1.2 m |
| T6 | Met: faster than before, below. All triangles on screen went down by about a tenth |
| T7 | Dropped: see section 6 |
| T8 | Met, on the title screen |
| T9 | Met: the five commonest kinds, and red ones with and without flowers |

**Changed while building**

- Each model is one pool, filled again as the rider moves, from the graphics cycle. So 18 kinds cost about 40 draws more than the nine looks they replace, and not hundreds.
- Leaves use the graphics cycle's material: they sway, darken at dusk and fade in front of the rider.
- A crown cut narrow is also cut lower, or it looks like a spire.
- Red flowers are left off within 40 m before a signal or stop sign, on the designer's advice: they could be taken for a red light.
- Young trees with leaves under 2.4 m reach at most 0.3 m past the kerb, and not at all beside a lane. The table in section 4 did not cover them.
- Clump shapes, leaf sizes and some colours in the code are later than the table in section 2.

Middle frame / 99th percentile in ms, `npm run perf`, high detail, by day, WebGPU, after joining Saskatoon:

| Scene | Before | After |
|---|--:|--:|
| Valencia | 6.2 / 7.8 | 5.1 / 6.5 and 5.5 / 7.4 |
| Market | 6.9 / 8.6 | 5.5 / 7.3 and 5.7 / 7.5 |
| Scott | 6.5 / 8.1 | 5.9 / 7.7 and 6.7 / 59.8 |
| Riding the Wiggle | 8.5 / 11.8 | 7.8 / 11.3 and 8.1 / 11.5 |
| Saskatoon, Broadway | 12.2 / 14.2 | 10.0 / 12.1 and 10.0 / 12.6 |
| Saskatoon, the trail | 8.9 / 10.8 | 6.2 / 8.3 and 6.3 / 8.0 |
| Saskatoon, over the river | 10.5 / 15.8 | 8.3 / 12.7 and 8.6 / 13.0 |

The trees alone made frames slower: about 1 ms in San Francisco and 2 to 3 on Saskatoon's trail, which has 24,627 trees. The cause was in the pools: marked as dynamic, every copy was sent to the graphics card in every frame. Now it is sent only after a refill, which more than pays for the trees. The 59.8 on Scott came in one run of three and was not explained. The Saskatoon scenes came from a changed copy of the script, which is not kept.

Loading, `npm run perf:load`, three runs each in San Francisco, before Saskatoon was joined: planting the trees takes 1.7 s against 1.6 before; the download stays at 4.9 MB.

Measured on: Apple M1 Pro, macOS 27, headless Chrome, 1920 by 1080, pack `98612dbbbdcb`, Saskatoon `3903d4ecbdaf`, before = `8eb1e61`, seed 1.

**Saskatoon** was merged while this waited. No open record names its trees, so none of the 18 kinds is claimed there: they stand as plain round or narrow trees, at the height the 2021 survey measured, stored to 0.1 m and not turned into a trunk size. Trunks and widths are estimated. Fewer than one in ten is drawn lower than measured, where the street leaves no room.

Not tested: a person's verdict, anything in motion (near-to-far changes most of all), trees at dusk and in fog, a base laptop, a visible window, Safari, Firefox, and heights or species against photos or in person. The designer reviewed the version before the merge.

Surprises: the city's list names the species of nearly every tree, and the first version threw that away. It also lists stumps and paved-over sites, which had been growing as trees.

## Later fix: trees in the road

![Before, left, and after: Noe, Ashbury and Octavia](cycle-3-trees-off-road.jpg)

Trees stood in the middle of the road: 415 in San Francisco and 85 in Saskatoon on a street or path as the game draws them. The rule that moved trees to the kerb left alone any within 1.5 m of a centre line or at the end of a street, and did not look again after moving one, so a tree pushed off one half of a divided street could land on the other.

- Now one rule, in `pipeline/kerb.ts`, serves both cities and asks the pavement model that the game draws from. A tree on a street, path, track or junction goes straight out to the kerb, or to the nearest clear place within 5 m. A test holds this for every street tree.
- **Left out, because there is no room beside the road:** 276 records in San Francisco and 60 in Saskatoon. Most of those in San Francisco are real trees on the medians of Octavia, Guerrero, Divisadero and Market, which our inferred street widths cover, so no median is drawn there. They can come back with measured widths (backlog 3). Another 66 are records the city lists at one single point in Haight Street, which cannot be where they stand.
- Not tested: frame and loading times, as there are fewer trees and no new work in the game; positions against photos. About 460 San Francisco trees still have their trunk inside a building outline, as before.

Packs: San Francisco `d5a06369e945`, Saskatoon `e0233e164ba9`.
