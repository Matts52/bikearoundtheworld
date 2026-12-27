# CHORE-19: Name the machines

Status: open, 2026-12-27. Wave 0 of [FRQ-24](../frq/frq-24-world-class-speed.md), world-class speed. Owner: the `performance-engineer` agent, with the player. Size: small, then waiting. Needed before: agreeing the budgets in FRQ-24.

## Why

The PRD's reference machine is "a base Apple silicon laptop"; it says to record the model when first measured, and it never has been. Every number in this project was taken on one M1 Pro, in a hidden window, with other work running (load 5 to 36 on 10 cores in this investigation). No visible window, no Safari, no Firefox, no Windows, no machine with a weak graphics card.

## Scope

1. Ask the player which machines they have and which one is the base laptop. Record model, screen, system and browser versions in the PRD.
2. On each, with nothing else running and the window visible: `npm run perf`, `npm run perf:load`, and the commands from CHORE-14 to CHORE-17. WebGPU and WebGL 2.
3. Open the game in Safari and Firefox on the same machine. Record what works, what backend it picks and the frame time the game itself reports.

## Done when

The PRD names the machine. A dated record in `docs/cycles` has the quiet numbers for it, and the proposed budgets in [FRQ-24](../frq/frq-24-world-class-speed.md) have been checked against them and agreed or changed by the player.

## Needs the player

Only they can close the laptop's other programs and say what they see.
