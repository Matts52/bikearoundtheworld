# Probes

Throwaway measurements from the [performance investigation](../../docs/research/09-performance-investigation.md), kept so that its numbers can be taken again before and after a fix. They are not commands, not type-checked and not tested. The [chores](../../docs/chores/README.md) replace them with real commands; delete a probe when its chore is done.

Build first: `npm run data:build`, then `npm run build`. Three probes read function names, so they need a second build that keeps them:

```
npx vite build --minify false --outDir artifacts/dist-profile
```

| Probe | Question | Needs | About |
|---|---|---|---|
| `node scripts/probes/first-visit.ts [--city saskatoon]` | How long from opening the page to the title screen, and from the press to riding? And on a second visit? **Predates the world map: it waits for a screen that no longer exists. Use `player-start.ts`** | `dist/` | 1 min |
| `node scripts/probes/player-start.ts [--city new-york]` | The start as the player meets it since the world map: page to map, press to riding, pressed at once and after the idle prefetch. For [research 14](../../docs/research/14-the-start-after-photoreal.md) and [CHORE-15](../../docs/chores/chore-15-measure-the-start-the-player-gets.md) | `dist/` | 3 min |
| `node --expose-gc scripts/probes/start.ts [city]` | Which part of start-up is large, outside the browser? | the pack | 5 s |
| `node scripts/probes/profile.ts --dist artifacts/dist-profile` | Which functions take the time and make the garbage, loading and riding? What does the scene hold? | the second build | 1 min |
| `node scripts/probes/callers.mjs <file.cpuprofile> <function>...` | Who calls a function that the profile names? | a profile from the probe above | 1 s |
| `node scripts/probes/frames.ts --dist artifacts/dist-profile` | What is each frame of a ride made of, and what were the slowest frames made of? | the second build | 2 min |
| `node scripts/probes/calls.ts --dist artifacts/dist-profile` | Which kind of thing costs how many draw calls and triangles? How large are the shapes? | the second build | 1 min |
| `node scripts/probes/dpr.ts` | Does the time between frames change with four times the dots? | `dist/` | 3 min |
| `node scripts/probes/pack.mjs [city]` | What does the pack weigh, and what would other encodings weigh? | the pack | 1 min |
| `node scripts/probes/reference.ts [url] [--shots dir]` | What does another web game ask of the browser: downloads, draw calls, passes, memory? Used for [research 12](../../docs/research/12-how-the-reference-does-it.md) | a network | 45 s |
| `node scripts/probes/near-and-fast.ts --what fast` or `--what near` | How much harder does the game work when the rider goes fast, and near a landmark? What are the slow frames made of, and what costs around a landmark (`--kinds`)? For [BUG-58](../../docs/bugs/bug-58-riding-fast-works-the-machine-hard.md) and [BUG-59](../../docs/bugs/bug-59-hard-work-near-landmarks.md) | `dist/` | 1 min |

Read them with care:

- **Counts hold on any machine:** draw calls, triangles, objects, megabytes. **Times do not:** every time in the investigation was taken on a busy machine in a hidden window.
- **None of them sees the graphics card.** See finding 9 of the investigation.
- `frames.ts` carries the bike along a line, as `npm run perf:tiles` does. The pilot is not steering, so nothing here judges the ride itself.
- `frames.ts` wraps the game's own functions to time them. Reading the clock that often costs a little: trust the shares and the slowest frames more than the middle one.
