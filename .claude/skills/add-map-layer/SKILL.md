---
name: add-map-layer
description: Add a real-world feature (kerbs, trees, signals, streetcar tracks, parking...) end to end, from source data to something the player sees or the simulation uses.
---

# Add a map layer

1. **Why**: name the decision it helps a rider make. If none, it is decoration; say so and rank it low.
2. **Source**: run the `data-audit` skill. Choose one source for each property (ADR 0002).
3. **Type** in `src/world`: value, unit, `source`, `observed` date, and `measured`, `inferred` or `unknown`. Bump the pack version.
4. **Pipeline** step: download to `data/raw` (cached, hashed), clean, reproject, attach to the lane graph, write. Reject bad records and count them.
5. **Test** on a small committed fixture of real records whose licence allows it, including one broken record.
6. **Use** it in `src/sim`, `src/route` or `src/render`.
7. **Look** at it in the game at three places: typical, dense, and on a steep street.
8. **Record**: attribution, a row in `docs/prd/fidelity-matrix.md`, and a `fidelity-check` skill run on the new layer.
