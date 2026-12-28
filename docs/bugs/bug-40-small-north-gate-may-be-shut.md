# BUG-40: The Old City's small north gate is drawn open, and nobody says that it may be shut

Status: open. Found 2026-12-28 by the `fidelity-auditor` agent in [round 2](../critiques/baku-round-2.md). Severity: medium, an unknown shown as known. Owner: `src/render`, and the words in `src/world/cities.ts`.

## What happens

The gate towards Sabir Park is an open arch in the game. A photo of 2026 shows ironwork in the upper part of the arch. It does not show whether the gate below is shut. Mapped footways and steps lead through it (299424040, 484521126, 1502989776, 1502989775). No street the game rides on and no route goes through it.

## Done when

The ironwork is drawn in the top of the arch, the way stays open, and the game says there that the gate may be shut.
