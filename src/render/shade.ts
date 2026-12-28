// Shadows of the sun in rings round the player: sharp close by, softer far off. Each ring is a square of fixed size that moves in whole dots of its own map, so edges do not crawl.
import * as THREE from 'three/webgpu'
import { Fn, If, shadow, shadowPositionWorld, uniform, vec4 } from 'three/tsl'

type N = any // a node of three's shading language; its types say less than they cost
export interface Ring { /** Metres from the middle to the edge. */ half: number; /** Dots on a side. */ dots: number; /** Drawn anew once in so many frames. */ every: number }
class Lamp extends THREE.Object3D { target = new THREE.Object3D(); castShadow = true; shadow!: THREE.DirectionalLightShadow }
const spin = new THREE.Matrix4(), right = new THREE.Vector3(), up = new THREE.Vector3(), ZERO = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0)

const sizeOf = (g: THREE.BufferGeometry) => { if (!g.boundingSphere) g.computeBoundingSphere(); return g.boundingSphere!.radius }

export class Shade extends THREE.ShadowBaseNode {
  private rings: (Ring & { lamp: Lamp; node: N; mid: N })[]
  private x = uniform(new THREE.Vector3(1, 0, 0)); private y = uniform(new THREE.Vector3(0, 0, 1))
  private beat = 0
  constructor(light: THREE.DirectionalLight, list: Ring[]) {
    super(light)
    this.rings = list.map((r, i) => {
      const lamp = new Lamp(), s = light.shadow.clone(), c = s.camera, dot = (r.half * 2) / r.dots
      s.shadowNode = undefined as never
      c.left = c.bottom = -r.half; c.right = c.top = r.half; c.near = -500; c.far = 700; c.updateProjectionMatrix() // a tower behind the sun's own place still throws its shadow here
      s.mapSize.set(r.dots, r.dots); s.bias = -0.00006 - dot * 0.0006; s.normalBias = 0.015 + dot * 0.9; s.autoUpdate = false; s.needsUpdate = true; lamp.shadow = s
      const node: N = shadow(lamp as never, s), plain = node.getShadowRenderObjectFunction.bind(node), draws = new WeakMap<object, unknown>()
      // What is too small to throw a shadow that anybody could see from this far is left out: cars and railings in the widest ring.
      const least = dot * 12
      if (i > 0) node.getShadowRenderObjectFunction = (...a: unknown[]) => { const f = plain(...a) as (...b: unknown[]) => void; let mine = draws.get(f); if (!mine) draws.set(f, mine = (o: THREE.Mesh, ...rest: unknown[]) => { if (o.name === 'railings' || (o as THREE.InstancedMesh).isInstancedMesh && sizeOf(o.geometry) < least) return; f(o, ...rest) }); return mine }
      return { ...r, lamp, node, mid: uniform(new THREE.Vector2()) }
    })
  }
  override setup(): N {
    return Fn((builder: N) => {
      this.setupShadowPosition(builder)
      const lit: N = vec4(1).toVar(), at = shadowPositionWorld as N, a: N = at.dot(this.x), b: N = at.dot(this.y)
      const pick = (i: number) => {
        const r = this.rings[i], off: N = a.sub(r.mid.x).abs().max(b.sub(r.mid.y).abs()).div(r.half)
        If(off.lessThan(0.97), () => { lit.assign(i + 1 < this.rings.length ? r.node : (vec4(r.node) as N).max(off.sub(0.85).mul(8.3).clamp(0, 1))) /* the last one fades out */ }).Else(() => { if (i + 1 < this.rings.length) pick(i + 1) })
      }
      pick(0)
      return lit
    })()
  }
  /** Puts the rings round a place, ahead of the eye. `way` points to the sun. Call it before every frame. `now`: draw them all. */
  follow(scene: THREE.Scene, p: THREE.Vector3, ahead: THREE.Vector3, way: THREE.Vector3, now: boolean) {
    spin.lookAt(way, ZERO, Y); right.setFromMatrixColumn(spin, 0); up.setFromMatrixColumn(spin, 1)
    const turned = right.distanceToSquared(this.x.value) + up.distanceToSquared(this.y.value) > 1e-10
    if (turned) { this.x.value.copy(right); this.y.value.copy(up) }
    this.beat++
    this.rings.forEach((r, i) => {
      if (!now && !turned && (this.beat + i) % r.every) return
      const { lamp } = r, step = (r.half * 2) / r.dots, x = p.x + ahead.x * r.half * 0.7, y = p.y, z = p.z + ahead.z * r.half * 0.7
      if (!lamp.parent) scene.add(lamp, lamp.target)
      const u = Math.round((x * right.x + y * right.y + z * right.z) / step) * step, v = Math.round((x * up.x + y * up.y + z * up.z) / step) * step, w = x * way.x + y * way.y + z * way.z
      lamp.target.position.set(0, 0, 0).addScaledVector(right, u).addScaledVector(up, v).addScaledVector(way, w); lamp.position.copy(lamp.target.position).add(way); lamp.updateMatrixWorld(); lamp.target.updateMatrixWorld()
      r.mid.value.set(u, v); lamp.shadow.needsUpdate = true
    })
  }
  override dispose() { for (const r of this.rings) { r.lamp.removeFromParent(); r.lamp.target.removeFromParent(); r.node.dispose(); r.lamp.shadow.dispose() } super.dispose() }
}
