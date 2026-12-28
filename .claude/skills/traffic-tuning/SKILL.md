---
name: traffic-tuning
description: Test and tune simulated cars, bikes, pedestrians and signals against published numbers. Use after changes to src/sim or when traffic looks wrong.
---

# Traffic tuning

Tune one behaviour at a time, on a fixed seed, with a headless run long enough to settle.

1. **State the target and its source** before running. No source means it is an assumption: write "assumed" next to the number.
2. **Must hold always** (automated, many seeds):
   - no overlapping bodies; nobody leaves their network; speeds and accelerations within limits
   - never two conflicting greens
   - same seed, same final state hash
   - no permanent jam in a 30-minute run at normal density
3. **Should look like real traffic**:
   - flow rises, peaks and falls as density grows
   - queues discharge at a plausible rate after green
   - spread of speeds, accepted gaps and passing distances, not one value
   `npm run traffic:report` measures several of these at six hard places, with and without people on foot, in the city named by `--city`.
4. **Around a cyclist**: count hooks, crosses, door openings, blocked lanes and close passes per kilometre ridden. Report the rate and its source or "assumed".
5. **Watch it** from the bike for five minutes at a signal, a stop sign and a bus stop. Numbers miss cars that turn like tanks.
6. **Save** the seed, settings and before-and-after table in the cycle record.

Never change a rate to make a route score better or a ride more exciting. Density is a player setting; behaviour is not.
