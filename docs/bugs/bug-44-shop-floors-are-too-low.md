# BUG-44: Shop floors are 3 m high in New York, and long fronts on a slope get a tall blank base

Status: open, found while building [cycle 9](../cycles/cycle-9-photoreal.md), 2026-12-28. Severity: medium. Owner: `geospatial-engineer` agent.

## What happens

The heights of shop signs are stored in the city pack for a ground floor of 3 m. New York's are nearer 4 to 5 m. The fronts keep to 3 m so that the signs fit.

On sloping ground a long shop front has one level, so its low end stands on a blank wall instead of stepping down.

## Where to start

Store the ground floor's height with the building in the pack, from floors and measured height, and let signs and fronts both read it. Rebuild the packs.
