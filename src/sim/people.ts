// People on foot near the rider. They keep to sidewalks and crosswalks, mostly wait for the light, and step out only when whoever is coming can stop.
// How many there are, how fast they walk and how many cross against the light are all ASSUMED: no counts for these streets are used.
import type { Vec } from '../geo/coords.ts'
import { angleDiff, clamp, dist, type Place } from '../geo/polyline.ts'
import { type Rng, rng } from '../geo/random.ts'
import type { LaneGraph } from '../world/graph.ts'
import { apart, type Ground } from '../world/ground.ts'
import { type Crossing, type Walks, walksOf, type Way } from '../world/walks.ts'
import { light } from './signals.ts'

export interface Person {
  id: number; tint: number; tall: number; pace: number; way: Way; next: Way | null; s: number; v: number; side: number
  /** Would cross against the light if nobody is coming. */
  bold: boolean
  /** Has decided to step out onto the crossing that comes next. */
  go: boolean
  /** Metres left of the usual path, to walk round something that will not move, and how far along that ends. */
  off: number; offUntil: number
  /** Seconds stood still. */
  wait: number; walked: number
  /** 1 is fully there. `going` is on the way out. */
  fade: number; going: boolean
  p: Vec; heading: number; was: Vec; wasHeading: number
  /** Height, in a city with bridges: those above and below take no notice of each other. */
  z?: number
}
/** Something on wheels whose path goes over a crosswalk. */
export interface Coming { p: Vec; heading: number; v: number; len: number; width: number; /** Metres from its front to the crosswalk. */ to: number }
interface Rider { p: Vec; heading: number; v: number; z?: number }
interface Body extends Rider { len: number; width: number }

const KEEP = 170
/** Nobody on foot appears nearer than this, metres, or nearer than AHEAD in front of the rider; nobody goes nearer than AHEAD without fading. */
export const NEAR = 60, AHEAD = 110
export const FADE = 1.5
/** Busier streets draw more people. ASSUMED. */
const DRAW: Record<string, number> = { trunk: 2, primary: 2.5, secondary: 2.5, tertiary: 2.5, residential: 1, unclassified: 1, living_street: 1 }
const BOLD = 0.05
const USUAL: [number, number] = [0, 1]
/** Nobody near: what someone on another level sees of the rider. */
const AWAY: Rider = { p: [1e6, 1e6], heading: 0, v: 0 }

/** From a point to the side of a turned box, metres; 0 inside it. */
export const gapTo = (o: Vec, p: Vec, h: number, len: number, width: number) => gapAt(o[0], o[1], p[0], p[1], h, len, width)
const gapAt = (ox: number, oy: number, px: number, py: number, h: number, len: number, width: number) => { const x = ox - px, y = oy - py, c = Math.cos(h), s = Math.sin(h); return Math.hypot(Math.max(0, Math.abs(x * c + y * s) - len / 2), Math.max(0, Math.abs(y * c - x * s) - width / 2)) }

/** A list filled anew each step. Emptying an array throws its memory away, so it is written over instead and only cut to length at the end: a step then makes no garbage. */
export class Bag<T> {
  readonly list: T[] = []
  n = 0
  add(v: T) { this.list[this.n++] = v }
  /** After the last one of this step: the list can be read. */
  seal() { if (this.list.length !== this.n) this.list.length = this.n }
}
/** Bags by key. Each step: `clear`, `put` everything, `seal`, and then read. */
export class Lists<K, T> {
  private by = new Map<K, Bag<T>>()
  private static none: never[] = []
  get(k: K): readonly T[] { return this.by.get(k)?.list ?? Lists.none }
  *values(): Generator<readonly T[], void> { for (const b of this.by.values()) yield b.list }
  put(k: K, v: T) { let b = this.by.get(k); if (!b) this.by.set(k, (b = new Bag())); b.add(v) }
  clear() { for (const b of this.by.values()) b.n = 0 }
  seal() { for (const [k, b] of this.by) if (b.n) b.seal(); else this.by.delete(k) }
}
/** Written and read again at once, never kept. */
const HERE: Place = { p: [0, 0], heading: 0 }, GLANCE: Place = { p: [0, 0], heading: 0 }
const SOON = [0.3, 0.7, 1.1], SWING = [0, 0.5, 1], ROUND = [1, -1, 1.6, -1.6, 2.2, -2.2, 3, -3], STEPS = [0.4, 1.2, 2, 2.8]
export class People {
  readonly list: Person[] = []
  /** Everyone on a crossing or about to step onto it, by crossing. */
  readonly on = new Lists<string, Person>()
  private byWay = new Lists<string, Person>()
  /** Those close to the person being moved: the first `closeBy` of them. */
  private close: Body[] = []
  private closeBy = 0
  want: number
  private graph: LaneGraph
  private chance: Rng
  private ids = 0
  private starts: { way: Way; weight: number }[] = []
  private startsAt: Vec = [Infinity, Infinity]
  private ground: Ground | null
  /** For each stretch of sidewalk, how far to its left people keep and how much they spread, every two metres, so as not to walk along a cycleway drawn beside the street. */
  private beside = new Map<string, [number, number][]>()
  constructor(graph: LaneGraph, seed: number, want: number, ground: Ground | null = null) { this.ground = ground; this.graph = graph; this.chance = rng(seed ^ 0x5eed); this.want = want }
  private get walks(): Walks { return walksOf(this.graph) }

  // ---------- Comings and goings
  private refresh(at: Vec) {
    if (dist(at, this.startsAt) < 30) return
    this.startsAt = [at[0], at[1]]; this.starts = []
    for (const e of this.graph.near(at[0] - KEEP, at[1] - KEEP, at[0] + KEEP, at[1] + KEEP)) for (const way of this.walks.along(e.id)) this.starts.push({ way, weight: way.line.length * (DRAW[e.src.cls] ?? 1) })
  }
  private spawn(rider: Rider, filling: boolean) {
    let r = this.chance() * this.starts.reduce((sum, x) => sum + x.weight, 0)
    const pick = this.starts.find((x) => (r -= x.weight) <= 0), s = this.chance(), side = this.chance() * 1.3 - 0.3, pace = 1.1 + this.chance() * 0.5, tint = this.chance(), tall = 0.9 + this.chance() * 0.17, bold = this.chance() < BOLD
    if (!pick) return
    const way = pick.way, at = way.line.place(s * way.line.length, this.keep(way, s * way.line.length, side)), d = dist(at.p, rider.p)
    const front = Math.abs(angleDiff(Math.atan2(at.p[1] - rider.p[1], at.p[0] - rider.p[0]), rider.heading)) < 0.8
    if (d > KEEP - 5 || d < (filling ? 3 : front ? AHEAD : NEAR) || this.list.some((o) => dist(o.p, at.p) < 0.9)) return
    const w: Person = { id: ++this.ids, tint, tall, pace, way, next: null, s: s * way.line.length, v: pace, side, bold, go: false, off: 0, offUntil: 0, wait: 0, walked: tint * 9, fade: filling ? 1 : 0, going: false, p: at.p, heading: at.heading, was: at.p, wasHeading: at.heading }
    if (this.ground) w.z = this.ground.on(way.edge.id, at.p)
    w.next = this.choose(w)
    this.list.push(w)
  }
  fill(rider: Rider) {
    this.list.length = 0; this.on.clear(); this.on.seal(); this.startsAt = [Infinity, Infinity]
    if (!this.want) return
    this.refresh(rider.p)
    for (let i = 0; i < this.want * 5 && this.list.length < this.want; i++) this.spawn(rider, true)
  }
  save() { return this.list.map((w) => ({ ...w })) }
  restore(was: ReturnType<People['save']>) { this.list.splice(0, this.list.length, ...was.map((w) => ({ ...w }))); this.index() }
  remove(id: number) { const i = this.list.findIndex((w) => w.id === id); if (i >= 0) { this.list.splice(i, 1); this.index() } }

  private choose(w: Person, notOver = false): Way | null {
    const [a, b] = w.way.key.slice(1).split('>'), back = `${w.way.key[0]}${b}>${a}`, all = this.walks.leaving(w.way.to), on = all.filter((x) => x.key !== back && !(notOver && x.kind === 'cross'))
    if (!on.length) return all.find((x) => x.key === back) ?? null
    const weigh = (x: Way) => (x.kind === 'walk' ? 4 : x.kind === 'corner' ? 2 : 1.6)
    let r = this.chance() * on.reduce((sum, x) => sum + weigh(x), 0)
    return on.find((x) => (r -= weigh(x)) <= 0) ?? on[on.length - 1]
  }

  /** The answer is HERE itself: it holds until the next question. */
  private spot(w: Person) { return w.way.line.place(w.s, this.keep(w.way, w.s, w.side) + w.off, HERE) }
  /** Metres left of a stretch's line at which someone walks. Each has a side of their own. */
  private keep(way: Way, s: number, side: number) { const [aside, spread] = this.aside(way, s); return -side * way.room * spread + aside }
  /** The sidewalk's line lies a fixed way from the kerb, and can fall on a cycleway that the map draws as a line of its own. There people walk beyond it, in single file where that is narrow, or between it and the kerb.
   * Only in a city known from the map alone. In every city `Walks.aside` has already moved the line to the edge of such a path, which leaves people on it where they spread: this clears it. */
  private aside(way: Way, s: number): [number, number] {
    if (way.kind !== 'walk' || this.graph.rules.facts?.signs.silence !== 'unknown') return USUAL
    let list = this.beside.get(way.key)
    if (!list) {
      const { edge: e, line, room } = way
      this.beside.set(way.key, (list = Array.from({ length: Math.ceil(line.length / 2) + 1 }, (_, i): [number, number] => {
        const at = line.place(Math.min(line.length, i * 2)), from = e.line.nearest(at.p), d = Math.max(0.1, from.d), ux = (at.p[0] - from.p[0]) / d, uy = (at.p[1] - from.p[1]) / d
        const left = Math.sign(-ux * Math.sin(at.heading) + uy * Math.cos(at.heading)) || 1, most = (from.side > 0 ? e.src.roomL : e.src.roomR) - d - room - 0.3, least = (from.side > 0 ? e.section.left : e.section.right) + room + 0.2 - d
        for (const o of this.graph.around(at.p, 4)) {
          if (o.src.kind !== 'path') continue
          const h = o.line.nearest(at.p), half = o.section.left + room + 0.3, k = (h.p[0] - at.p[0]) * ux + (h.p[1] - at.p[1]) * uy
          if (h.d >= half || Math.abs(Math.cos(h.heading - at.heading)) < 0.8) continue // clear of it, or it only crosses
          const thin = k + o.section.left + 0.25
          return k + half <= most ? [left * (k + half), 1] : thin <= most + room + 0.1 ? [left * thin, 0.1] : k - half >= least ? [left * (k - half), 1] : [left * Math.max(0, most), 1]
        }
        return USUAL
      })))
    }
    return list[Math.min(list.length - 1, Math.round(s / 2))]
  }
  /** Changes how many there are, at once. New ones fade in, out of the way. */
  setLevel(want: number, rider: Rider) {
    this.want = want; this.thin(rider)
    if (want) this.refresh(rider.p)
    for (let i = 0; i < want * 5 && this.count() < want; i++) this.spawn(rider, false)
    this.index()
  }
  fade(dt: number, rider: Rider) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const w = this.list[i]
      w.fade = clamp(w.fade + (w.going ? -dt : dt) / FADE, 0, 1)
      if (dist(w.p, rider.p) > KEEP + 20 || (w.going && w.fade === 0)) this.list.splice(i, 1)
    }
  }
  private count() { let n = 0; for (const w of this.list) if (!w.going) n++; return n }
  /** Turned down: the farthest go first, and anyone close enough to be seen fades. */
  private thin(rider: Rider) {
    if (this.count() <= this.want) return
    const here = this.list.filter((w) => !w.going)
    const far = here.map((w) => ({ w, d: dist(w.p, rider.p) })).sort((a, b) => b.d - a.d || a.w.id - b.w.id).slice(0, here.length - this.want), gone = new Set(far.filter((x) => x.d > AHEAD).map((x) => x.w))
    for (const { w } of far) w.going = true
    if (gone.size) this.list.splice(0, this.list.length, ...this.list.filter((w) => !gone.has(w)))
  }
  // ---------- One step
  step(dt: number, time: number, rider: Rider, coming: Pick<Lists<string, Coming>, 'get'> | Map<string, Coming[]>, bodies: Body[]) {
    if (this.want) this.refresh(rider.p)
    this.thin(rider)
    if (this.count() < this.want) this.spawn(rider, false)
    this.byWay.clear()
    for (const w of this.list) this.byWay.put(w.way.key, w)
    this.byWay.seal()
    const g = this.ground, close = this.close
    for (const w of this.list) {
      this.closeBy = 0 // whoever is further off than this cannot matter within the next second
      for (const b of bodies) if (Math.abs(b.p[0] - w.p[0]) < 40 && Math.abs(b.p[1] - w.p[1]) < 40 && !(g && apart(b.z, w.z))) close[this.closeBy++] = b
      this.move(w, dt, time, g && apart(rider.z, w.z) ? AWAY : rider, coming, this.byWay.get(w.way.key), close)
      if (g) w.z = g.on(w.way.edge.id, w.p)
    }
    this.index()
  }
  private index() {
    this.on.clear()
    for (const w of this.list) {
      const x = w.way.cross ?? (w.next?.cross && (w.go || w.way.line.length - w.s < 1.6) ? w.next.cross : null)
      if (x) this.on.put(x.key, w)
    }
    this.on.seal()
  }
  private move(w: Person, dt: number, time: number, rider: Rider, coming: Pick<Lists<string, Coming>, 'get'> | Map<string, Coming[]>, along: readonly Person[], bodies: readonly Body[]) {
    const cross = w.way.cross
    let top = w.pace
    if (cross) {
      if (cross.signal) { const l = light(cross.junction, cross.group, time); if (l.light !== 'red' || l.left < (w.way.line.length - w.s) / w.pace) top *= 1.5 } // the light is about to change: hurry
      if (this.blocked(w, rider.p, rider.heading, rider.v, 1.8, 0.6) || this.blockedBy(w, bodies)) top = 0
    } else {
      const left = w.way.line.length - w.s - (w.id % 3) * 0.4 // people do not all stand on the same spot
      if (w.next?.kind === 'cross' && !w.go && left < 1.2) { w.go = this.mayStep(w, w.next, time, rider, coming.get(w.next.cross!.key) ?? []); if (!w.go) top = Math.min(top, Math.max(0, left * 2)) }
      // The rider is on the sidewalk and in the way.
      if (this.blocked(w, rider.p, rider.heading, rider.v, 1.8, 0.6)) top = 0
    }
    for (const o of along) if (o !== w && (o.s > w.s || (o.s === w.s && o.id < w.id)) && o.s - w.s < 1 && Math.abs(o.side - w.side) * w.way.room < 0.5) top = Math.min(top, o.s - w.s < 0.55 ? 0 : o.v)
    w.v += clamp(top - w.v, -5 * dt, 2.5 * dt)
    w.wait = w.v < 0.1 ? w.wait + dt : 0
    if (w.wait > 40 && !cross) { // tired of waiting: some other way
      if (w.next?.kind === 'cross') { w.next = this.choose(w, true); w.go = false } else w.side = -w.side
      w.wait = 0
    }
    if (w.off && w.s > w.offUntil) w.off = 0
    if (w.wait > 1.5 && !w.off) for (let i = -1; i < this.closeBy; i++) { // someone has stopped in the way: walk round
      const b: Body = i < 0 ? { ...rider, len: 1.8, width: 0.6 } : bodies[i]
      if (b.v > 0.3 || dist(b.p, w.p) > b.len / 2 + 2 || !this.blocked(w, b.p, b.heading, 0, b.len, b.width)) continue
      const free = this.round(w, b)
      if (free !== undefined) { w.off = free; w.offUntil = w.s + b.len + 1.5 }
      break
    }
    // The body follows its place on the path, so corners are walked round, not jumped.
    const lag = dist(w.p, this.spot(w).p)
    if (lag < 0.9) w.s += w.v * dt
    while (w.s >= w.way.line.length && w.next) { w.s -= w.way.line.length; w.way = w.next; w.go = false; w.off = 0; w.next = this.choose(w) }
    w.s = Math.min(w.s, w.way.line.length)
    w.was = w.p; w.wasHeading = w.heading
    // At the kerb, step back from anything long that swings close.
    if (!cross || w.s < 1.5 || w.way.line.length - w.s < 1.5) for (let i = 0; i < this.closeBy; i++) {
      const b = bodies[i]
      if (b.v < 0.3 || Math.abs(b.p[0] - w.p[0]) > 16 || Math.abs(b.p[1] - w.p[1]) > 16) continue
      if (!this.swings(w, b)) continue
      const [x, y] = this.back(w, b)
      w.p = [w.p[0] + x * 1.8 * dt, w.p[1] + y * 1.8 * dt]; w.v = 0
      return
    }
    const q = this.spot(w), dx = q.p[0] - w.p[0], dy = q.p[1] - w.p[1], d = Math.hypot(dx, dy), step = Math.min(d, Math.max(w.v * 1.5, w.off || w.v > 0.05 ? 0.7 : 0) * dt)
    if (d > 1e-6 && step > 0) { w.p = [w.p[0] + (dx / d) * step, w.p[1] + (dy / d) * step]; w.walked += step }
    const face = w.v < 0.1 && w.next?.kind === 'cross' && w.way.line.length - w.s < 1.6 ? w.next.line.place(0, 0, GLANCE).heading : step > 1e-4 && d > 0.02 ? Math.atan2(dy, dx) : q.heading
    w.heading = angleDiff(w.heading + clamp(angleDiff(face, w.heading), -5 * dt, 5 * dt), 0)
  }
  /** The way back: from the street on a sidewalk, and from the vehicle at a corner or the end of a crossing. */
  private back(w: Person, b: Body): Vec {
    if (w.way.kind !== 'walk') { const k = Math.sign(-(w.p[0] - b.p[0]) * Math.sin(b.heading) + (w.p[1] - b.p[1]) * Math.cos(b.heading)) || 1; return [-Math.sin(b.heading) * k, Math.cos(b.heading) * k] }
    const from = w.way.edge.line.nearest(w.p), d = Math.max(0.1, from.d)
    return [(w.p[0] - from.p[0]) / d, (w.p[1] - from.p[1]) / d]
  }
  /** Is it time to step out? Never in front of someone who cannot stop comfortably. */
  private mayStep(w: Person, way: Way, time: number, rider: Rider, coming: readonly Coming[]): boolean {
    const x = way.cross!, needs = way.line.length / w.pace
    let against = false
    if (x.signal) { const l = light(x.junction, x.group, time); if (l.light !== 'red' || l.left < needs + 1) { if (!w.bold || w.wait < 2) return false; against = true } }
    for (const c of coming) {
      if (c.to < 0) return false // already over the crosswalk
      if (against ? c.to < Math.max(20, c.v * (needs + 2)) : c.v > 0.3 && c.to < c.v * 0.8 + (c.v * c.v) / 4.4 + 0.5) return false
    }
    const r = this.riderTo(rider, x)
    return !(r !== null && rider.v > 0.7 && r < (against ? rider.v * (needs + 2) : rider.v * 1.2 + (rider.v * rider.v) / 4 + 1))
  }
  /** Metres until the rider reaches a crossing if they ride straight on; null if they will not. */
  private riderTo(r: Rider, x: Crossing): number | null {
    const m = x.line.place(x.line.length / 2).p, dx = m[0] - r.p[0], dy = m[1] - r.p[1], fore = dx * Math.cos(r.heading) + dy * Math.sin(r.heading)
    return fore > -1 && Math.abs(-dx * Math.sin(r.heading) + dy * Math.cos(r.heading)) < x.line.length / 2 + 1 ? Math.max(0, fore - x.half) : null
  }
  private blockedBy(w: Person, bodies: readonly Body[]) { for (let i = 0; i < this.closeBy; i++) { const b = bodies[i]; if (this.blocked(w, b.p, b.heading, b.v, b.len, b.width)) return true } return false }
  /** Does this body, over the next second, come close to where someone stands? */
  private swings(w: Person, b: Body) { for (const t of SWING) if (gapAt(w.p[0], w.p[1], b.p[0] + Math.cos(b.heading) * b.v * t, b.p[1] + Math.sin(b.heading) * b.v * t, b.heading, b.len, b.width) < 0.45) return true; return false }
  /** Metres to walk aside to get round a body that stands in the way; undefined if there is no room. */
  private round(w: Person, b: Body) { return ROUND.find((off) => STEPS.every((d) => gapTo(w.way.line.place(w.s + d, off + this.keep(w.way, w.s + d, w.side)).p, b.p, b.heading, b.len, b.width) > 0.4)) }
  /** Would the next second of walking lead into this body? Someone already in its path walks on, out of it. */
  private blocked(w: Person, p: Vec, heading: number, v: number, len: number, width: number): boolean {
    if (dist(p, w.p) > len / 2 + 3 + v) return false
    if (w.off && v < 0.3) return false // already walking round someone who has stopped
    const h = w.way.line.place(w.s, 0, GLANCE).heading
    for (const t of SOON) {
      const x = p[0] + Math.cos(heading) * v * t, y = p[1] + Math.sin(heading) * v * t, then = gapAt(w.p[0] + Math.cos(h) * w.pace * t, w.p[1] + Math.sin(h) * w.pace * t, x, y, heading, len, width)
      if (then < 0.45 && then < gapAt(w.p[0], w.p[1], x, y, heading, len, width) - 0.05) return true
    }
    return false
  }

  // ---------- What drivers and riders ask
  /** Will someone be in the way where a path crosses a crosswalk, between these two moments? `at` is where the path crosses, `half` the room to leave each side. */
  inWay(key: string, at: Vec, half: number, from: number, until: number): boolean {
    for (const w of this.on.get(key)) {
      const over = w.way.cross !== null
      if (!over && !w.go && (w.next!.cross!.signal || w.wait > 8)) continue // waiting for the light, or waving the driver on
      const way = over ? w.way : w.next!, u = way.line.nearest(at).s - (over ? w.s : w.s - w.way.line.length), pace = over && w.v < 0.3 ? 0.6 : w.pace
      if (u + half > pace * (from - 0.3) && u - half < pace * (until + 0.6)) return true
    }
    return false
  }
  /** Metres to the first person who is, or is about to be, in front of someone moving this way; null if the way is clear. */
  ahead(r: Rider, reach: number): number | null {
    let best: number | null = null
    const cos = Math.cos(r.heading), sin = Math.sin(r.heading)
    for (const w of this.list) {
      if (w.going || apart(w.z, r.z)) continue
      const dx = w.p[0] - r.p[0], dy = w.p[1] - r.p[1], fore = dx * cos + dy * sin, side = -dx * sin + dy * cos
      if (fore < 0.5 || fore > reach || Math.abs(side) > 9) continue
      if (!w.way.cross && !w.go) { if (Math.abs(side) < 0.9 && (best === null || fore < best)) best = fore; continue } // on foot where a bike path crosses, or on the sidewalk with the rider
      const h = (w.way.cross ? w.way : w.next!).line.place(0).heading, across = -Math.cos(h) * sin + Math.sin(h) * cos // which way they are walking over the rider's path
      if (side * across > 0.9) continue // past already
      if (best === null || fore < best) best = fore
    }
    return best
  }
}
