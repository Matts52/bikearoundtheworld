import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { checkHarness } from '../scripts/check-harness.mjs'
import { checkLayers } from '../scripts/check-layers.mjs'

function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), 'bike-game-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  return root
}

test('allowed imports pass', (t) => {
  const root = project(t, {
    'src/geo/a.ts': 'export const a = 1',
    'src/sim/b.ts': "import { a } from '../geo/a'\n// Math.random is banned here\nexport const b = a",
    'src/render/c.ts': "import * as T from 'three/webgpu'\nimport { b } from '../sim/b'",
    'pipeline/d.ts': "import { readFile } from 'node:fs/promises'\nimport { a } from '../src/geo/a'",
  })
  assert.deepEqual(checkLayers(root), [])
})

test('layer breaches are found', (t) => {
  const root = project(t, {
    'src/render/c.ts': 'export const c = 1',
    'src/sim/up.ts': "import { c } from '../render/c'",
    'src/sim/pkg.ts': "import * as T from 'three'",
    'src/sim/lazy.ts': "const c = import('../render/c')",
    'src/route/chance.ts': 'export const r = Math.random()',
    'src/app/pipe.ts': "import '../../pipeline/x'",
    'src/misc/x.ts': 'export {}',
  })
  const found = checkLayers(root).join('\n')
  for (const expected of ['up.ts: src/sim may not import src/render', 'pkg.ts: src/sim may not import package three', 'lazy.ts: src/sim may not import src/render',
    'chance.ts:1: src/route must be deterministic', 'pipe.ts: src/app may not import pipeline', 'x.ts: not in any layer']) assert.match(found, new RegExp(expected.replaceAll('.', '\\.')))
})

test('harness problems are found', (t) => {
  const root = project(t, {
    'package.json': '{"scripts":{"check":"x"}}',
    'CLAUDE.md': 'Run `npm run check`, then `npm run fly`. See [a](docs/none.md). Use the `ghost` agent.',
    '.claude/agents/pilot.md': '---\nname: other\ndescription: d\n---\nBody\n',
    '.claude/skills/empty/notes.md': 'no SKILL.md here',
  })
  const found = checkHarness(root).join('\n')
  for (const expected of ['"npm run fly" does not exist', 'dead link docs/none.md', 'no agent called ghost', 'name must be "pilot"', 'empty/SKILL.md: missing']) assert.ok(found.includes(expected), `${expected}\n---\n${found}`)
  assert.ok(!found.includes('npm run check'))
})

test('the guard hook blocks generated files and allows source', () => {
  const guard = (file_path) => spawnSync('node', ['.claude/hooks/guard-generated.mjs'], { input: JSON.stringify({ tool_input: { file_path } }) }).status
  assert.equal(guard('/x/data/packs/sf/tile.bin'), 2)
  assert.equal(guard('/x/data/raw/sf/osm.json'), 2)
  assert.equal(guard('/x/docs/research/data/sf-pilot-audit.json'), 2)
  assert.equal(guard('/x/src/world/data.ts'), 0)
})
