# BUG-6: A street in a tunnel is drawn on the surface

Status: fixed in [cycle 3, downtown](../cycles/cycle-3-downtown.md), 2026-12-27, in every city: a street tagged `tunnel=yes` is left out and named in the build report. With downtown it is no longer latent: the Broadway Tunnel (585 m, on Broadway between Hyde and Powell) and the Stockton Tunnel (277 m, between Bush and Sacramento) are in the new area. It was live in Saskatoon too: a parking ramp, "Access to underground parking" (way 23495583), which is no longer in the pack. A city can also ask to leave out its other tunnels, and those of paths (`noTunnels` in `pipeline/frame.ts`, [cycle 5](../cycles/cycle-5-baku-a.md)). Tests: "BUG-6" in `tests/baku-pipeline.test.ts`. Found by reading the code for [the Baku lifecycle](../cycles/baku-lifecycle.md), 2026-12-27. **Nobody has seen it happen.** Severity: low. Owner: the `geospatial-engineer` agent.

## What happens

`pipeline/build.ts` keeps a street whatever its `tunnel` and `layer` tags say. It gets the height of the ground above it. So a road that dives under a square is drawn across the square, level with it. Cars on it drive through the street above without meeting it, because the two share no point on the map.

Paths on foot are handled: the same file leaves out those in a tunnel or below ground. Bridges are handled since Saskatoon. Tunnels for streets are not.

**Expected:** a street under the ground is not on the ground. The least that is right: it is left out between its mouths, and said to be left out. Better: it is drawn below, and the rider is told whether bikes may use it.

## Where it would show

In Baku's central box: two short pieces, 0.1 km together, on Mirzəağa Əliyev Street and Füzuli Street, both main roads one level down ([research 7](../research/07-baku-data.md)). A larger area would hold more. Seven more ways pass through buildings, which is another case.

## Done when

- A test with one street in a tunnel under another: they do not share a surface, and a car on one never appears on the other.
- The build report counts the streets it left out or put below, by name.
- Both existing packs are byte for byte what they were, or the streets that changed are named.

## Not tested

Whether bikes are allowed in Baku's road tunnels. The map does not say. Until someone finds out, routes must not use one: [CHORE-2](../chores/chore-2-read-the-law.md).
