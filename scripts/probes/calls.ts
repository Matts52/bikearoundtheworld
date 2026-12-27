// Which kind of thing costs how many draw calls and triangles? At three fixed places each kind is taken out of the picture in turn and the frame's counts are read again.
// Then the size of the models that are drawn many times, and of the shapes built for buildings and sidewalks. Counts, so a busy machine does not change them.
// Usage: node scripts/probes/calls.ts [--quality high]
import { flag, open, page as newPage } from './browser.ts'

const { browser, base, close } = await open()
for (const [name, query] of [['Valencia', 'ride=-122.42178,37.7646&look=265'], ['Market', 'ride=-122.4238,37.7715&look=40'], ['Panhandle', 'ride=-122.4425,37.773&look=180']]) {
  const { page, context, ready } = await newPage(browser, flag('quality', 'high'))
  await ready(`${base}?seed=1&${query}`)
  await page.waitForTimeout(9000)
  const r = await page.evaluate(async () => {
    const g = (window as any).game, v = g.view, frames = (n: number) => new Promise<void>((ok) => { const t = () => (n-- > 0 ? requestAnimationFrame(t) : ok()); requestAnimationFrame(t) })
    g.setState('paused'); await frames(4)
    const read = async () => { await frames(3); return { calls: v.info.calls as number, triangles: v.info.triangles as number } }, all = await read()
    const tiles = [...v.tiles.values()] as any[], near = new Set(tiles.flatMap((t) => t.near)), mid = new Set(tiles.flatMap((t) => t.mid))
    const kinds: Record<string, any[]> = {
      'buildings, landmarks, signal poles and lamps, by tile': tiles.flatMap((t) => t.group.children.filter((c: any) => !near.has(c) && !mid.has(c))),
      'parked cars further off, by tile': [...near], 'wires, street names, shop boards, park meshes, by tile': [...mid],
      'ground pictures and plain squares': [v.land.group], sidewalks: [v.slabs.group], 'moving cars and cyclists': [v.movers.group], 'people on foot': [v.walkers.group], 'the rider': [v.rider.group],
      'parked cars beside the rider, full models': [v.still.parked.group], 'trees, street furniture, park things, in pools': v.still.group.children.filter((c: any) => c !== v.still.parked.group),
    }
    const out: Record<string, { objects: number; calls: number; triangles: number }> = {}
    for (const [k, list] of Object.entries(kinds)) {
      // The camera draws layer 0 only: moving a thing to layer 1 takes it out of the picture and its shadow without touching what the game shows or hides.
      let n = 0; for (const o of list) o.traverse((c: any) => { c.layers.mask = 2; if (c.isMesh || c.isLineSegments) n++ })
      const now = await read()
      for (const o of list) o.traverse((c: any) => { c.layers.mask = 1 })
      out[k] = { objects: n, calls: all.calls - now.calls, triangles: all.triangles - now.triangles }
    }
    v.sun.castShadow = false; const flat = await read(); v.sun.castShadow = true; await frames(2)
    let objects = 0; v.scene.traverse(() => objects++)
    const tri = (geo: any) => Math.round((geo.index ? geo.index.count : geo.attributes.position.count) / 3), bytes = (geo: any) => (Object.values(geo.attributes) as any[]).reduce((a, x) => a + x.array.byteLength, 0), sum = <T,>(l: T[], f: (x: T) => number) => l.reduce((a, x) => a + f(x), 0)
    const houses = tiles.flatMap((t) => t.group.children.filter((c: any) => c.isMesh && !c.isInstancedMesh && c.geometry.attributes.own)), slabs = [...v.slabs.chunks.values()].filter((c: any) => c.mesh).map((c: any) => c.mesh), far = new Map<any, number>()
    for (const m of near as Set<any>) far.set(m.geometry, (far.get(m.geometry) ?? 0) + m.count)
    const models = (group: any) => { const rows: string[] = []; group.traverse((o: any) => { if (o.isInstancedMesh && o.count) rows.push(`${tri(o.geometry)} x${o.count}`) }); return rows.join(', ') }
    return { all, flat, out, tiles: tiles.length, objects,
      shapes: {
        'rider: meshes, triangles': [v.rider.group.children.length, (() => { let n = 0; v.rider.group.traverse((o: any) => { if (o.isMesh) n += tri(o.geometry) }); return n })()],
        'parked cars further off: meshes, cars, triangles each (body + rest)': [near.size, sum([...near] as any[], (m) => m.count) / 2, [...far.keys()].slice(0, 2).map(tri).join(' + ')],
        'parked cars beside the rider: triangles x copies': models(v.still.parked.group), 'people on foot: triangles x copies': models(v.walkers.group),
        'buildings: meshes, triangles, corners, bytes a corner, MB, with an index': [houses.length, sum(houses, (m: any) => tri(m.geometry)), sum(houses, (m: any) => m.geometry.attributes.position.count), houses[0] ? bytes(houses[0].geometry) / houses[0].geometry.attributes.position.count : 0, Math.round(sum(houses, (m: any) => bytes(m.geometry)) / 1e6), houses.filter((m: any) => m.geometry.index).length],
        'sidewalks: pieces, triangles, MB': [slabs.length, sum(slabs, (m: any) => tri(m.geometry)), Math.round(sum(slabs, (m: any) => bytes(m.geometry)) / 1e6)],
        'plain ground squares: all, shown': [v.land.roots.length, v.land.roots.filter((x: any) => x.plain.visible).length],
      } }
  })
  console.log(`\n## ${name}: ${r.all.calls} draw calls and ${r.all.triangles} triangles in a frame; without shadows ${r.flat.calls} and ${r.flat.triangles}. ${r.tiles} tiles open, ${r.objects} objects in the scene`)
  console.table(Object.fromEntries(Object.entries(r.out).sort((a, b) => b[1].calls - a[1].calls)))
  if (name === 'Valencia') console.log(JSON.stringify(r.shapes, null, 1))
  await context.close()
}
await close(); process.exit(0)
