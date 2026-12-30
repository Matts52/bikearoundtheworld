# PRD 2: Quality

These are targets. What was measured, and on which machine, is in `docs/cycles`.

## Performance

Reference machine: a base Apple silicon laptop at 1920x1080. Record the exact model when first measured.

Second reference, set by Matt on 2026-12-29: **a modest Windows laptop, where the game must be relatively smooth**. No model is named, no numbers are agreed and none has been tried ([BUG-69](../bugs/bug-69-automatic-never-steps-down.md)).

| What | Budget |
|---|--:|
| Median frame, at Automatic | 16.7 ms (60 a second) |
| 99th percentile frame | 33 ms |
| Simulation step, normal traffic | 4 ms |
| Time to first pedal on a 50 Mbit/s line | 10 s |
| Downloaded before the first pedal | 30 MB, photographs coming after |
| Memory on the graphics card | `low` 300 MB, `medium` 600, `high` 1,000, `film` 2,000: proposed |
| Memory after 30 minutes | no growth trend |

WebGL 2 fallback: 30 frames a second is enough.

Stricter budgets, and budgets for things this table leaves out (the title screen, a single slow frame, draw calls, garbage, memory on the graphics card), are proposed in [FRQ-24](../frq/frq-24-world-class-speed.md). **They are not agreed, and this table stands until they are.** No reference machine has been named or measured yet: [CHORE-19](../chores/chore-19-name-the-machines.md).

## Reliability

- Rides and routes survive a crash, a reload and a new city pack.
- The same seed and inputs give the same ride.
- A pack build is repeatable from pinned inputs.

## Fidelity

Tolerances are in the `fidelity-check` skill; status is in the [fidelity matrix](fidelity-matrix.md). Any wrong direction, bikeway type or right of way on a rideable street is a blocker.

## Accessibility

Full keyboard and gamepad use; remappable controls; no meaning by colour alone; captions or signs for sounds that matter; reduced motion.

## Evidence

| Claim | Needs |
|---|---|
| "Works" | A test or a recorded run |
| "Looks right" | Screenshots someone looked at |
| "Matches the city" | A sampled fidelity check |
| "Fast enough" | A performance check on a named machine |
| "Fun", "comfortable" | A human who played it |
