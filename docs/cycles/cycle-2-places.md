# Cycle 2, places: name a cafe and ride to it

Goal: in the pilot area, type the name of a place, ride there, and recognise the landmarks on the way. This is [FRQ-4](../frq/frq-4-places-and-landmarks.md). Other requests were being built at the same time on their own branches, so this record has its own name.

## Items

| ID | P | Item | Accepted when |
|---|---|---|---|
| P-1 | 1 | More places in the pack | Each has a kind, a source and a date |
| P-2 | 1 | Search, and kinds on the map with switches | A cafe can be found by typing, and a route made to it |
| P-3 | 1 | Names on shop fronts, landmark names ahead | Name seen on arrival; few labels while riding |
| P-4 | 1 | Landmarks with shapes of their own | The Painted Ladies are recognisable without a label |
| P-5 | 1 | Why a place matters | One or two lines, with where the fact was read |
| P-6 | 1 | Accuracy known | 20 random places checked, error rate written down |

## Design

- **Stopping point:** each place gets the nearest spot on a street that a bike can both reach and leave, turn bans included. For a park that is its edge, not its middle.
- **Finding** stays a chosen list: sights, named parks and places with a story. Finds are saved by record number; finds saved by name are carried over.
- **Shop signs:** the map gives a point, not a wall. Which wall a name hangs on is inferred, and names are plain text, not logos.
- **Landmarks:** the seven Painted Ladies, the Castro Theatre, Old Mission Dolores and the basilica beside it, shaped and coloured by eye from Commons photos of 1987 to 2022.
- **Start of a route:** choosing only an end starts it at Market Street, and the game says so.

## Not this cycle

Overture data, opening hours, more landmarks.

## Result

| Item | Result and evidence |
|---|---|
| P-1 | Met. 1,431 places: 469 shops, 369 food and drink, 209 bike shops, parking and share stations, 139 services, 87 culture, 39 sights, 36 schools and libraries, 35 parks, 26 stops, 22 water and toilets. 51 are worth finding, 15 places have a story. Each links to its OpenStreetMap record and shows its date |
| P-2 | Met. `play:shots -- --places` types "grind", gets The Grind Cafe and its route. All 1,315 different stopping points can be reached from Market Street and left again. 42 places, all without a usable street near the map edge, have none and say so |
| P-3 | Met. The name is in the directions, over the door, on the shop front and on the arrival screen. At most two landmark names show ahead, with a switch in Settings. About 100 shops have no street wall near enough for a sign |
| P-4 | Met in the builder's own judgement, from pictures; nobody else has looked |
| P-5 | Met. Lines are in `pipeline/stories.ts`, each with its source |
| P-6 | Met. **2 of 20 wrong (10%), 3 more unsettled**, so between 2 and 5 in this sample |

Seven tests cover places and one covers a ride to a cafe. `npm run check` and `npm run build` pass.

**Speed:** 24 seconds on Duboce Avenue in a visible Chrome window at 1920 by 1080, once each. WebGPU: 8.3 ms median, 9.3 ms at the 99th percentile. WebGL 2: 8.3 and 17.6 ms, which is just over the 16.7 ms of a 60 Hz screen. A few frames at the start took up to 259 ms. No run on a shopping street, where most signs are, and no run of the version before to compare with.

### The 20 places

Drawn by `npm run check:places` with seed 4 from pack `11bfc2807e94`, then compared with the city's business register, bike rack and Muni stop records, and web searches. Nobody went there.

| Verdict | Places |
|---|---|
| Confirmed, 15 | KMC SF, Coffee to the People, Last Rites, Ju-ni, Ahlem, Earthen Ceramics (the register says number 142, the map 136), The Firm Fitness, Cherin's Appliances, Xebec, Harvey Milk center, Papito, Central Park Natural, Market and Gough stop, bike parking on Fulton, Perform for Golf |
| Wrong, 2 | Ever Strong SF: the register ends it at this address in 2019. 24 Henry: the register ends it in 2015; travel sites still list it, undated |
| Unsettled, 3 | KD's Grog and Groceries: the register ends it in 2018, but the map record was edited in June 2026. Bike parking on Market and on Carmelita: no city rack within 25 m, and the city's list is not complete |

Both wrong ones have map records from 2017 and 2018. An old date is a real warning, and the game shows it. Twenty is a small sample: the true rate could be a few percent or nearly a third.

Measured on: Apple M1 Pro, Chrome, pack `11bfc2807e94`, seed 1 for pictures.

Not tested: an independent critique, a playtest by another person, Safari, Firefox, Windows, touch, screen readers, narrow screens, and any place in person. The arrival picture moves the bike to the last metres; the whole ride is covered by an automated test, which also moves the bike along the line.

Surprises: Alamo Square, Buena Vista Park and Corona Heights could not be routed to before, only because the game aimed at their middles.
