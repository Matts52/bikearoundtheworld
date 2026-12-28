---
name: critique-cycle
description: Independently critique the current build from seven angles, rank the findings and feed them to the next cycle. Use after building, before a PR or release, or when asked what is wrong with the game.
---

# Critique cycle

The critics must not have built the thing, and must not see each other's findings before writing their own.

1. **Freeze**: note the commit, city pack version, seed, machine and backend. Everyone critiques the same build.
2. **Critique in parallel**, each with only the build, the acceptance criteria and its own role:

   | Critic | Skill | Question |
   |---|---|---|
   | `fidelity-auditor` agent | `fidelity-check` skill | Is this the real street? |
   | `cycling-safety-expert` agent | `route-safety-review` skill | Would what it shows or says mislead someone? |
   | `playtester` agent | `playtest` skill | Would anyone keep riding? |
   | `qa-engineer` agent | | What breaks? |
   | `code-reviewer` agent | | What is wrong in the code? |
   | `performance-engineer` agent, only if it did not build this | `perf-check` skill | Is it within budget, and slower than before? |

   Skip a critic only if nothing in its area changed, and say so.
3. **Merge** into `docs/critiques/cycle-N.md` from the template. Reproduce each blocker before accepting it. Keep disagreements visible; do not average them.
4. **Rank**:
   - **Blocker:** words that call a street safe; unknown data shown as known; wrong direction or lane type on a rideable street; lost rides; crash; nondeterministic simulation; licence breach.
   - **Major:** breaks an acceptance criterion or budget, or a playtester would stop.
   - **Minor:** the rest.
5. **Gate** (`release-critic` agent): scores and decides.
6. **Loop**: blockers are fixed and re-checked by the critic who found them. If the same kind of finding appears in two cycles running, add an automated check rather than fixing it a third time.

If the harness cannot start separate agents, take the roles one at a time in fresh passes and say that independence was reduced.
