// Where the picture is taken from: over the handlebars, close behind, or from anywhere in photo mode. Game axes in, three's axes out (x east, y up, z south).
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { angleDiff, clamp } from '../geo/polyline.ts'
import type { Bike } from '../sim/bike.ts'
import type { Ground } from '../world/ground.ts'
import type { Look } from './view.ts'

/** Eyes over the bars, metres: up, and ahead of the middle of the bike. src/render/rider.ts draws the bars and hands to suit. */
export const EYE = { up: 1.6, ahead: -0.05 }
/** Behind the rider: how far back, how high, and what height it looks at, ahead of the bike. */
const BEHIND = { back: 3.7, up: 1.75, at: 1.32, ahead: 3.2 }
/** Radians the eyes look below the way ahead, so that the bars and the road are both in view. */
const DOWN = 0.2
/** Room kept from a wall, and from the ground, metres. */
const WALL = 0.35, FLOOR = 0.3

export class Camera {
  readonly eye = new THREE.PerspectiveCamera(62, 1, 0.08, 7000)
  /** The way the picture looks, for the sun's shadow and the land. */
  heading = 0
  /** How much of the way between two places is free of walls, 0 to 1. The game sets it: it knows what is solid. */
  sight: (from: Vec, to: Vec, z: number) => number = () => 1
  private ground: Ground
  private aim = 0
  private height = 0
  private back = 0
  private reach = 1
  private bump = 0
  private at = new THREE.Vector3()
  constructor(ground: Ground) { this.ground = ground }

  /** `floor` is the height the wheels stand at. With `fresh` it jumps to its place instead of gliding there. */
  update(b: Bike, floor: number, look: Look, dt: number, fresh: boolean) {
    const { eye } = this, ease = (rate: number) => (fresh ? 1 : 1 - Math.exp(-dt * rate))
    this.height += (floor - this.height) * ease(14)
    this.aim = fresh ? b.heading : this.aim + angleDiff(b.heading, this.aim) * ease(look.calm ? 3 : 4.5)
    this.back += ((look.back ? 1 : 0) - this.back) * ease(9)
    const pose = look.pose, hop = pose?.hop ?? 0
    // Knees and arms take the edge off a landing or a step.
    this.bump += (hop - this.bump) * ease(look.calm ? 6 : 22)
    let fov = look.fov
    if (look.above) {
      const { eye: from, at } = look.above
      eye.position.set(from[0], from[2], -from[1]); this.at.set(at[0], at[2], -at[1]); eye.lookAt(this.at)
      this.heading = Math.atan2(at[1] - from[1], at[0] - from[0]); fov = look.above.fov
    } else {
      if (look.camera === 'eyes') this.overBars(b, look); else this.behind(b, look, ease(5), fresh)
      // The view widens a little with speed, so speed can be felt.
      fov += look.calm ? 0 : clamp((b.v - 5) * 1.1, 0, 7)
    }
    fov = Math.round(fov * 10) / 10
    if (eye.fov !== fov) { eye.fov = fov; eye.updateProjectionMatrix() }
  }

  private overBars(b: Bike, look: Look) {
    const { pose, orbit, calm } = look, cos = Math.cos(b.heading), sin = Math.sin(b.heading), stand = pose?.stand ?? 0, up = pose?.wheelie ?? 0
    // The head goes from side to side once and up and down twice for each turn of the pedals, more when standing on them.
    const work = calm ? 0 : clamp(b.v / 5, 0, 1) * (0.35 + stand * 1.6) * clamp(b.watts / 150, 0, 1), side = Math.sin(b.crank) * 0.018 * work - b.lean * (calm ? 0.1 : 0.35), bob = Math.cos(b.crank * 2) * 0.008 * work
    const ahead = EYE.ahead + stand * 0.1 - Math.max(0, up) * 0.2, high = EYE.up + stand * 0.13 + Math.sin(up) * 0.45 + bob
    this.eye.position.set(b.p[0] + cos * ahead - sin * side, this.height + this.bump + high, -(b.p[1] + sin * ahead + cos * side))
    const slope = Math.atan(b.grade), h = b.heading + (orbit?.yaw ?? 0) + this.back * Math.PI * 0.94, turned = Math.cos(h - b.heading)
    // The eyes follow the hill, and less so with the head turned.
    const tilt = clamp((orbit?.pitch ?? 0) - DOWN * Math.max(0.3, turned) + slope * 0.85 * turned + up * (calm ? 0.2 : 0.55), -1.45, 1.45)
    this.heading = h
    this.at.set(this.eye.position.x + Math.cos(h) * Math.cos(tilt), this.eye.position.y + Math.sin(tilt), this.eye.position.z - Math.sin(h) * Math.cos(tilt))
    this.eye.lookAt(this.at)
    this.eye.rotateZ(b.lean * (calm ? 0.08 : 0.38) * turned)
  }

  private behind(b: Bike, look: Look, ease: number, fresh: boolean) {
    const { orbit } = look, h = this.aim + (orbit?.yaw ?? 0) + this.back * Math.PI, near = orbit?.near ?? 1, far = BEHIND.back / near, cos = Math.cos(h), sin = Math.sin(h), z = this.height + this.bump
    const slope = clamp(this.ground.grade(b.p[0], b.p[1], h, 10, b.z), -0.35, 0.35), pitch = clamp((orbit?.pitch ?? 0) - 0.11, -1.35, 0.5)
    // Round a point at the rider's shoulders. Far off it looks down more, or the street would fill the picture.
    const low = pitch - clamp((far - 6) * 0.02, 0, 0.35), out = Math.cos(low) * far, high = BEHIND.at - Math.sin(low) * far - slope * out * 0.9
    const free = this.sight(b.p, [b.p[0] - cos * (out + WALL), b.p[1] - sin * (out + WALL)], z + high), keep = clamp(free * (out + WALL) - WALL, 0.5, out) / out
    // In at once when a wall is in the way, out again gently.
    this.reach = fresh || keep < this.reach ? keep : this.reach + (keep - this.reach) * ease
    const r = this.reach, x = b.p[0] - cos * out * r, y = b.p[1] - sin * out * r
    this.eye.position.set(x, Math.max(z + BEHIND.at + (high - BEHIND.at) * r + (1 - r) * 0.5, this.ground.height(x, y, b.z) + FLOOR), -y)
    // What it looks at is a little ahead, the less so the farther the view is turned from the way.
    const lead = BEHIND.ahead * Math.max(0, Math.cos(h - this.aim)) * clamp(near, 0.3, 1)
    this.heading = h
    this.at.set(b.p[0] + cos * lead, z + BEHIND.at + (slope * lead) * 0.8 + Math.max(0, low) * 2, -(b.p[1] + sin * lead))
    this.eye.lookAt(this.at)
    if (!look.calm) this.eye.rotateZ(b.lean * 0.1)
  }
}
