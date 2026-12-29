// What happens to the picture between the street and the screen: dark corners where things touch, frames laid over one another so that thin branches stand still,
// drawing smaller than the screen and scaling up, a glow round what is very bright, a little sharpening, and the film's curve. Every step is chosen by the level (presets.ts).
import * as THREE from 'three/webgpu'
import { float, Fn, luminance, mix, mrt, output, pass, renderOutput, rtt, safeHalfFloat, smoothstep, uniform, uv, vec2, vec3, vec4, velocity } from 'three/tsl'
import { ao, default as GTAONode } from 'three/examples/jsm/tsl/display/GTAONode.js'
import { bloom, default as BloomNode } from 'three/examples/jsm/tsl/display/BloomNode.js'
import { taau, default as TAAUNode } from 'three/examples/jsm/tsl/display/TAAUNode.js'
import type { Level } from './presets.ts'

type N = any // a node of three's shading language; its types say less than they cost

export class Lens {
  private pipe: THREE.RenderPipeline
  private street: N
  /** The picture with its dark corners, as small as the street was drawn. */
  private touched: N = null
  private corners: GTAONode | null = null
  private glow: BloomNode | null = null
  private steady: TAAUNode | null = null
  private bright = uniform(3)
  private size: [number, number, number] = [0, 0, 0]
  constructor(renderer: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, level: Level) {
    // The other backend cannot do all of this at speed, so it smooths edges the old way.
    const gpu = (renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend === true, layered = level.steady && gpu
    this.street = pass(scene, camera, { samples: layered ? 0 : 4, type: THREE.HalfFloatType })
    let picture: N = this.street.getTextureNode()
    if (layered) {
      this.street.setMRT(mrt({ output, velocity }))
      const depth: N = this.street.getTextureNode('depth'), moved: N = this.street.getTextureNode('velocity')
      if (level.corners) {
        const a = this.corners = ao(depth, null as never, camera) as unknown as GTAONode
        a.resolutionScale = 0.5; a.samples.value = level.corners; a.radius.value = 1.1; a.thickness.value = 1.5; a.distanceExponent.value = 1.4; a.scale.value = 1.2; a.useTemporalFiltering = true
        const drawn: N = picture, shade: N = (a as N).getTextureNode(), far: N = this.street.getViewZNode().negate()
        // It darkens the light of the sky and leaves what the sun or a lamp lights nearly alone: bright dots take less of it. Far off it is only noise.
        this.touched = rtt(Fn(() => {
          const c: N = safeHalfFloat(drawn.sample(uv())).rgb /* one broken dot must not spread */, k: N = shade.sample(uv()).r, near: N = smoothstep(40, 90, far).oneMinus()
          return vec4(c.mul(mix(k, float(1), smoothstep(0.35, 1.6, luminance(c)).mul(0.7).max(near.oneMinus()))).min(200), 1)
        })(), 1, 1, { depthBuffer: false })
      }
      this.steady = taau(this.touched ?? picture, depth, moved, camera) as unknown as TAAUNode
      picture = (this.steady as N).getTextureNode()
    }
    if (level.glow) this.glow = bloom(picture, level.glow, 0.55, 3) as unknown as BloomNode
    if (this.glow) (this.glow.threshold as N) = this.bright
    const glow: N = this.glow
    this.pipe = new THREE.RenderPipeline(renderer, Fn(() => {
      const at: N = uv(), dot: N = vec2(1).div(vec2(picture.size())), read = (x: number, y: number): N => picture.sample(at.add(dot.mul(vec2(x, y)))).rgb
      let c: N = picture.sample(at).rgb
      if (level.crisp) {
        const a = read(1, 0), b = read(-1, 0), d = read(0, 1), e = read(0, -1), least = a.min(b).min(d).min(e).min(c), most = a.max(b).max(d).max(e).max(c)
        c = c.add(c.sub(a.add(b).add(d).add(e).mul(0.25)).mul(level.crisp)).clamp(least, most)
      }
      if (glow) c = c.add(glow.rgb)
      const out = at.sub(0.5).length()
      return renderOutput(vec4(vec3(c.mul(float(1).sub(smoothstep(0.35, 0.85, out).mul(0.22)))), 1))
    })())
    this.pipe.outputColorTransform = false
  }
  /** Draws the street at a share of the screen's size and shows it at full size. */
  draw(w: number, h: number, share: number, exposure: number) {
    if (this.size[0] !== w || this.size[1] !== h || this.size[2] !== share) {
      this.size = [w, h, share]; this.street.setResolutionScale(share)
      if (this.touched) { this.touched.width = w; this.touched.height = h; this.touched.setResolutionScale(share) }
      if (this.corners) this.corners.resolutionScale = share / 2
    }
    this.bright.value = 2.4 / exposure
    this.pipe.render()
  }
  /** Makes the programs for all that the scene shows, off the page's thread where the browser can, before they are first drawn. */
  ready(renderer: THREE.WebGPURenderer): Promise<void> { return this.street.compileAsync(renderer) }
  dispose() { this.pipe.dispose(); this.street.dispose(); this.touched?.renderTarget.dispose(); this.touched?.dispose(); this.corners?.dispose(); this.glow?.dispose(); this.steady?.dispose() }
}
