// Puts the game on GitHub Pages: checks, builds, looks for missing files, then replaces the `gh-pages` branch. The packs are not in git, so this runs on a computer that has them, not on GitHub (docs/adr/0006-served-from-github-pages.md).
// Usage: npm run deploy -- [--dry] [--to <git address>]
// --dry does everything but the push. --to pushes somewhere else, such as an empty bare repository, for trials. Without either, only a clean copy of `main` as it is on GitHub may go out.
// The branch holds one commit, made in a folder of its own, so neither this repository nor the one on GitHub keeps every old copy of 80 MB.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { listed } from '../src/world/cities.ts'

const MB = 1e6, FILE_LIMIT = 100 * 1024 * 1024, SITE_LIMIT = 1000 * MB
const STOCK = ['credits.json', 'letters', 'people', 'props', 'skies', 'surfaces', 'trees', 'type', 'vehicles', 'world']
const filesIn = (dir: string) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name))

/** What would be broken or refused if this folder were the site. The game carries on without most missing files, only plainer, so nobody would be told. */
export function faults(dist: string, cities = listed().map((c) => c.id)): string[] {
  if (!existsSync(join(dist, 'index.html'))) return ['no index.html']
  const bad: string[] = [], need = (path: string) => { if (!existsSync(join(dist, path))) bad.push(`no ${path}`) }
  if (/(?:src|href)="\/(?!\/)/.test(readFileSync(join(dist, 'index.html'), 'utf8'))) bad.push('index.html asks for files at the root of the domain, but the site is in a folder')
  for (const id of cities) {
    if (!existsSync(join(dist, id, 'pack.json'))) { bad.push(`no ${id}/pack.json`); continue }
    for (const f of ['LICENCE.txt', 'city.json', 'streets.json', 'ground.bin', 'far.bin', 'overview.bin']) need(`${id}/${f}`)
    const pack = JSON.parse(readFileSync(join(dist, id, 'pack.json'), 'utf8')) as { tiles: { have: string[] } }
    for (const key of pack.tiles.have) need(`${id}/tiles/${key}.json`)
  }
  for (const f of STOCK) need(`stock/${f}`)
  let all = 0
  for (const f of filesIn(dist)) { const { size } = statSync(f); all += size; if (size > FILE_LIMIT) bad.push(`${relative(dist, f)} is ${(size / MB).toFixed(0)} MB; GitHub refuses files over 100 MiB`) }
  if (all > SITE_LIMIT) bad.push(`the site is ${(all / MB).toFixed(0)} MB; Pages allows 1 GB`)
  return bad
}

function deploy() {
  const at = process.argv.indexOf('--to'), to = at < 0 ? null : process.argv[at + 1], dry = process.argv.includes('--dry'), dist = resolve('dist')
  if (at >= 0 && (!to || to.startsWith('--'))) throw new Error('--to needs a git address')
  const git = (...a: string[]) => execFileSync('git', a, { encoding: 'utf8' }).trim(), show = (command: string, ...a: string[]) => execFileSync(command, a, { stdio: 'inherit' })
  const state = () => ({ head: git('rev-parse', 'HEAD'), dirty: git('status', '--porcelain') })
  const { head, dirty } = state()
  if (!dry && !to) {
    git('fetch', '--quiet', 'origin', 'main')
    if (dirty) throw new Error('There are changes that are not committed. What is live should be what is on main.')
    if (head !== git('rev-parse', 'FETCH_HEAD')) throw new Error('This is not main as it is on GitHub. Merge or pull first, or use --dry.')
  }
  show('npm', 'run', 'check'); show('npm', 'run', 'build')
  if (!dry && !to && (state().head !== head || state().dirty)) throw new Error('The code changed while it was being built. Nothing was pushed; run it again.')

  for (const f of filesIn(dist)) if (f.endsWith('.DS_Store')) rmSync(f)
  writeFileSync(join(dist, '.nojekyll'), '') // Pages serves the files as they are, without its own site builder.
  const bad = faults(dist)
  if (bad.length) throw new Error(`Not fit to publish:\n${bad.slice(0, 20).join('\n')}${bad.length > 20 ? `\nand ${bad.length - 20} more` : ''}\nThe packs come from \`npm run data:build\` and \`npm run stock\`.`)

  const store = mkdtempSync(join(tmpdir(), 'deploy-')), site = (...a: string[]) => show('git', `--git-dir=${store}`, `--work-tree=${dist}`, ...a)
  try {
    const name = git('config', 'user.name'), email = git('config', 'user.email')
    show('git', 'init', '--quiet', '--bare', store)
    site('add', '--all', '--force', '.')
    site('-c', `user.name=${name}`, '-c', `user.email=${email}`, 'commit', '--quiet', '-m', `Site built from ${head.slice(0, 7)}${dirty ? ', with changes that are not committed' : ''}`)
    const files = filesIn(dist), size = files.reduce((n, f) => n + statSync(f).size, 0)
    console.log(`${files.length} files, ${(size / MB).toFixed(0)} MB, from ${head.slice(0, 7)}`)
    if (dry) { console.log('Dry run: nothing was pushed.'); return }
    site('push', '--force', to ?? git('remote', 'get-url', 'origin'), 'HEAD:refs/heads/gh-pages')
    console.log('Pushed to gh-pages. Pages needs a minute or two to show it, and browsers may keep old files for ten.')
  } finally { rmSync(store, { recursive: true, force: true }) }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) try { deploy() } catch (e) { console.error((e as Error).message); process.exitCode = 1 }
