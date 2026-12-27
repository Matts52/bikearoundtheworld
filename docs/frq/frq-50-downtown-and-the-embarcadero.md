# FRQ-50: Downtown San Francisco and the Embarcadero

Status: built in [cycle 3, downtown](../cycles/cycle-3-downtown.md), waiting for the player to ride it. Requested by Matt, the player, 2026-12-27. Requirements: CITY-1, RIDE-1, ROUTE-1, EXPL-1. Continues [FRQ-2](frq-2-richer-san-francisco.md) part B.

## Request

Downtown San Francisco and the Embarcadero in the game. They are noticeably absent, and nothing larger than a house seems to be in the game or planned.

## Today

- The map ends at 37.777 north and -122.4045 east. That leaves out Market Street past 9th, the Financial District, Chinatown, North Beach, most of South of Market, Mission Bay and all of the bay shore.
- The title screen says so: "leaves out downtown".
- Downtown stood in the [backlog](../backlog.md) as one line, item 37, waiting for the player's verdict on routes. This request replaces that wait.

## Scope

- **Where:** from Van Ness Avenue to the bay, and from 17th Street in Mission Bay to Fisherman's Wharf. The whole Embarcadero, from the ballpark to Pier 45, is inside.
- Streets, bikeways, signals, stop signs, speeds, hills, trees, places and parks, from the same records as the rest of the city.
- One map: a ride from Ocean Beach to the Ferry Building without a break.
- A suggested ride along the Embarcadero, offered on the title screen beside the Wiggle.
- A line on why it matters for the best-known places downtown.

Its two companions: [FRQ-51](frq-51-towers.md), buildings with the right height and shape, and [FRQ-52](frq-52-the-bay-shore.md), the water, piers, bridges and freeways.

**Not asked for here:** the Marina, Pacific Heights, the Richmond and the Presidio; the Bay Bridge beyond the shore; cable cars that move; the ferry.

## Watch out

- **The new area is not a longer rectangle.** With the old map it makes an L. Where nothing is built, nothing may look rideable: [CHORE-27](../chores/chore-27-areas-of-several-boxes.md).
- Market Street east of 10th is closed to private cars. Drawn as an ordinary street it would be wrong in the way that matters most: [BUG-29](../bugs/bug-29-private-cars-on-market.md).
- Two streets go through tunnels here, so [BUG-6](../bugs/bug-6-tunnel-streets-on-the-surface.md) is no longer latent.
- Streets, records and ground load whole at the start. The map grows by half, and [BUG-1](../bugs/bug-1-slow-first-load.md) is open.

## Done when

- A route is found between Ocean Beach and the Ferry Building, and between any two places worth finding, or the game says why not.
- The suggested Embarcadero ride can be ridden end to end by the test pilot.
- A `fidelity-check` of the new area has no open blocker, and the `route-safety-review` skill passes it.
- First download, start and frame times stay within the allowance in the cycle record.
- The player has ridden it and says it is downtown.

## Questions for the player

Not asked; what was assumed is in *italics*.

- Which neighbourhood next? *The Marina, Pacific Heights and Russian Hill's west side would close the gap in the L.*
- Is the Embarcadero ride the one you want on the title screen? *Yes: from the ballpark to Pier 39. It stops before Jefferson Street, which has three one-way lanes there.*
