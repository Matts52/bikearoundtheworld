// Asks a .cpuprofile written by profile.ts about chosen functions: time in the function itself, time with what it calls, and who called it.
// Usage: node scripts/probes/callers.mjs artifacts/perf/profile-riding.cpuprofile lift setStyle updateMatrixWorld renderShadow
// A name may carry the line that profile.ts printed, as in `update:85337`, to tell functions of the same name apart.
import { readFileSync } from 'node:fs'

const p = JSON.parse(readFileSync(process.argv[2], 'utf8')), want = process.argv.slice(3)
const byId = new Map(p.nodes.map((n) => [n.id, n])), parent = new Map(), self = new Map(), total = new Map()
for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id)
p.samples.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + (p.timeDeltas[i] ?? 0) / 1000))
const sum = (id) => { let t = self.get(id) ?? 0; for (const c of byId.get(id).children ?? []) t += sum(c); total.set(id, t); return t }
sum(p.nodes[0].id)
const label = (n) => `${n.callFrame.functionName || '(anonymous)'}:${n.callFrame.lineNumber + 1}`
for (const w of want) {
  const callers = new Map()
  let all = 0, own = 0
  for (const n of p.nodes.filter((n) => label(n) === w || n.callFrame.functionName === w)) {
    own += self.get(n.id) ?? 0
    // Count a stack once, at the outermost call.
    let inner = false
    for (let k = parent.get(n.id); k !== undefined; k = parent.get(k)) if (label(byId.get(k)) === label(n)) { inner = true; break }
    if (inner) continue
    all += total.get(n.id)
    const chain = []
    for (let k = parent.get(n.id), d = 0; k !== undefined && d < 4; k = parent.get(k), d++) chain.push(label(byId.get(k)))
    callers.set(chain.join(' < '), (callers.get(chain.join(' < ')) ?? 0) + total.get(n.id))
  }
  console.log(`\n${w}: ${own.toFixed(0)} ms itself, ${all.toFixed(0)} ms with what it calls`)
  for (const [k, v] of [...callers].sort((a, b) => b[1] - a[1]).slice(0, 6)) console.log(`   ${v.toFixed(0).padStart(6)} ms  from ${k}`)
}
