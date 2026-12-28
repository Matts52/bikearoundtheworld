---
name: route-safety-review
description: Review what the game shows and says about riding in traffic. Use after any change to bikeway data, signs, signals, simulated drivers near the bike, or text about streets and safety.
---

# Street and safety review

The game is free roam: it plans no routes, scores no streets and gives no advice for riding outside. This review checks that it does not mislead by what it shows and says. The scoring this skill once checked went out with the planner on 2026-12-28; its tables stay in `docs/research/04-traffic-and-safety.md`.

1. **Words**: search all player text. "Safe", "safest", "calm" and "danger" must not describe a street. Nothing tells the player what to do on a real street.
2. **Bikeways**: at 10 places, compare kind, side and direction with the pack's source. A painted sharrow is not a bike lane; a doubted or assumed one is not drawn as known.
3. **Signs and lights**: signs come from records. Where a city has none, the game says they are assumed. In Baku read `docs/design/baku-safety-ruling.md`.
4. **Drivers**: they brake for the bike and never aim for it. Riding on the sidewalk or against the traffic is allowed, and the game neither praises nor punishes it.
5. **Unknowns**: remove a speed or lane count and confirm that nothing turns it into a calm-looking default.

Report: place, expected, shown, source, severity.
