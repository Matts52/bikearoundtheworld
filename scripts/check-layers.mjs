// Enforces the layer rules of docs/adr/0001-platform-and-architecture.md.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

// layer -> layers it may import, and packages it may import ('*' = any)
export const LAYERS = {
  'src/geo': { layers: [], packages: [] },
  'src/world': { layers: ['src/geo'], packages: [] },
  'src/sim': { layers: ['src/world', 'src/geo'], packages: [] },
  'src/route': { layers: ['src/world', 'src/geo'], packages: [] },
  'src/render': { layers: ['src/sim', 'src/route', 'src/world', 'src/geo'], packages: ['three', '3d-tiles-renderer'] },
  'src/audio': { layers: ['src/sim', 'src/world', 'src/geo'], packages: [] },
  'src/app': { layers: ['src/render', 'src/audio', 'src/sim', 'src/route', 'src/world', 'src/geo'], packages: [] },
  'src/ui': { layers: ['src/app', 'src/route', 'src/world', 'src/geo'], packages: '*' },
  pipeline: { layers: ['src/world', 'src/geo'], packages: '*' },
}
// The same seed must always give the same ride, so these layers may not read the clock, chance or the page.
const PURE = new Set(['src/geo', 'src/world', 'src/sim', 'src/route'])
const IMPURE = /\b(Math\.random|Date\.now|new Date\(\)|performance\.now|window\.|document\.|fetch\()/

const layerOf = (path) => Object.keys(LAYERS).find((l) => path === l || path.startsWith(`${l}/`))
const files = (dir) => !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? files(join(dir, e.name)) : /\.(ts|tsx|mts|js|mjs)$/.test(e.name) ? [join(dir, e.name)] : [])
const stripComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`])\/\/.*$/gm, '$1')

export function checkLayers(root) {
  const problems = []
  for (const file of [...files(join(root, 'src')), ...files(join(root, 'pipeline'))]) {
    const path = relative(root, file)
    const layer = layerOf(path)
    if (!layer) { problems.push(`${path}: not in any layer`); continue }
    const text = stripComments(readFileSync(file, 'utf8'))
    for (const [, spec] of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g)) {
      if (spec.startsWith('.')) {
        const target = layerOf(relative(root, resolve(dirname(file), spec)))
        if (target !== layer && !LAYERS[layer].layers.includes(target)) problems.push(`${path}: ${layer} may not import ${target ?? spec}`)
      } else {
        const name = spec.split('/').slice(0, spec.startsWith('@') ? 2 : 1).join('/')
        const { packages } = LAYERS[layer]
        if (packages !== '*' && !packages.includes(name)) problems.push(`${path}: ${layer} may not import package ${name}`)
      }
    }
    if (PURE.has(layer)) text.split('\n').forEach((line, i) => {
      const hit = line.match(IMPURE)
      if (hit) problems.push(`${path}:${i + 1}: ${layer} must be deterministic; found ${hit[1]}`)
    })
  }
  return problems
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const problems = checkLayers(process.cwd())
  if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
  console.log('Layers: ok')
}
