// Runs in the page, for `npm run play:shots -- --trees`: kinds of tree side by side, with a rider's height beside them.
import * as THREE from 'three/webgpu'
import { rng } from '../src/geo/random.ts'
import { sampleTree, STREET_KINDS } from '../src/world/street-trees.ts'
import { modelMaterial, setAir } from '../src/render/air.ts'
import { Pool, Pools } from '../src/render/pool.ts'
import { LEVELS, SKIES } from '../src/render/presets.ts'
import { StreetPools } from '../src/render/street-trees.ts'

/** Nine kinds from `from`: for each a young, a middling and two full trees. In grey, only the outline tells them apart. */
export async function sheet(from: number, grey: boolean) {
  const canvas = document.createElement('canvas'), renderer = new THREE.WebGPURenderer({ canvas, antialias: true }), scene = new THREE.Scene(), chance = rng(3)
  canvas.style.cssText = 'position:fixed;inset:0;z-index:99'; canvas.className = 'tree-sheet'; document.querySelector('.tree-sheet')?.remove(); document.body.append(canvas)
  await renderer.init(); renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight); renderer.shadowMap.enabled = true
  scene.background = new THREE.Color('#b9d2e4'); const sun = new THREE.DirectionalLight('#fff0d2', 2.6); sun.position.set(-40, 70, 45); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.05
  Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 60, bottom: -60, far: 220 }); scene.add(new THREE.HemisphereLight('#dbe7f2', '#c9bfa6', 2.35), sun)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshLambertNodeMaterial({ color: '#a7a59d' })); floor.receiveShadow = true; scene.add(floor)
  const list = STREET_KINDS.slice(from, from + 9).flatMap((kind, i) => [3, 9, 18, 24].map((inches, j) => sampleTree([(i % 5) * 25 - 60 + j * 5.6 + (i > 4 ? 12 : 0) + chance() * 0.2, i > 4 ? -24 : 14], kind, inches)))
  for (const t of list) { const man = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.75, 0.3).translate(t.p[0] - 1.6, 0.875, -t.p[1] + 1), new THREE.MeshLambertNodeMaterial({ color: '#c46a2a' })); if (list.indexOf(t) % 4 === 0) scene.add(man) }
  const group = new THREE.Group(), pools = new Pools(), wood = modelMaterial(); scene.add(group); setAir(SKIES.day)
  const trees = new StreetPools({ height: () => 0 }, (fine, o) => pools.add(new Pool(group, fine, o)), { leafy: modelMaterial({ leaves: true, least: 1 }), farLeafy: modelMaterial({ leaves: true, far: true }), wood, farWood: wood }); for (const [p, items] of trees.items(list)) pools.put(p, 'sheet', items); pools.update([0, 0], LEVELS.high, true)
  const plain = new THREE.MeshLambertNodeMaterial({ color: '#777', side: THREE.DoubleSide })
  if (grey) for (const o of group.children) if (o instanceof THREE.InstancedMesh) { o.material = plain; (o.instanceColor!.array as Float32Array).fill(1) }
  const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 400); camera.position.set(0, 42, 112); camera.lookAt(0, 0, 0)
  renderer.render(scene, camera); await new Promise((ok) => setTimeout(ok, 300)); renderer.render(scene, camera)
}
