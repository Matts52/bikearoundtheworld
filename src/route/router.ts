// Finds routes on the lane graph and describes them. Deterministic: same city, same points, same answer.
import type { Vec } from '../geo/coords.ts'
import { angleDiff, clamp, dist, Grid, Line } from '../geo/polyline.ts'
import { onMap } from '../world/area.ts'
import type { City } from '../world/city.ts'
import { hillPush, RIDER, steadySpeed } from '../world/effort.ts'
import { type GradeKnown, gradeKnown } from '../world/evidence.ts'
import type { Onto } from '../world/pack.ts'
import { type Dir, type Edge, type LaneGraph, ownBikeway } from '../world/graph.ts'
import { mouthsOn, noLight } from '../world/mouths.ts'
import { besideBikeway, bikewayAt, busLaneInTheWay, CAP, farSide, type Join, joins, PUSH, PUSH_METRES, pushLeft, right, SHORT, TURN, WALK } from './law.ts'
import { settled, follow } from './match.ts'
import { type Round, roundCorners } from './corners.ts'
import { byWater, pathWords, type Ridden } from './paths.ts'
import { chances, crossingStress, gaps, hasLimit, isMain, isOpen, isStone, type Level, nobodyKnows, notSettled, parkingBeside, type Stress, streetStress, stressName, whoFirst, unsaid, unstated } from './stress.ts'

export const MODES = ['calm', 'direct', 'shortest'] as const
export type Mode = (typeof MODES)[number]
export interface Run { edge: number; dir: Dir; s0: number; s1: number }
export interface Step { at: number; p: Vec; text: string; turn: 'left' | 'right' | 'on' | 'back' | 'start' | 'end'; street: string; /** Not to be ridden: get off and push across. `maybe`: off a main road whose lanes nobody counted, so very probably. */ push?: 'yes' | 'maybe'; /** An ordinary step, but one where getting off is right if the rider sees the need: a lane the map does not count, a kerb it does not show. Never with `push`, never counted or drawn as one. */ walk?: true; /** Of a `push`: where along the route one gets off, and where one is over and may ride again. */ over?: { from: number; to: number } }
/** Too steep to coast, or for most people to ride up. A rule of thumb from the safety review, not a standard. */
const STEEP = 0.15
export interface Watch { at: number; p: Vec; text: string; /** The same for a rider who has read `text` twice: only where it repeats who must stop. */ short?: string; /** With `short`: a small road where nobody knows who must stop. Who has read `text` twice needs no word at the next one. */ once?: true; /** Of a `crossing` from a bikeway that has no light of its own: one goes while the cars there are held. `short` says it in fewer words. */ held?: true; /** Of a `law` note that has the rider push for sure: where along the route. */ over?: { from: number; to: number }; /** Of a `stress` note, or of one that tells what a stress note would. */ level?: Level; low?: Level; /** Never to be dropped for a lesser note: which way a bikeway runs, that bikes or cars come towards you, a steep way down. Only in a city read from a map. */ must?: true; kind: 'stress' | 'crossing' | 'tracks' | 'hill' | 'oneway' | 'doors' | 'turn' | 'surface' | 'law' | 'bikeway' }
export interface Route {
  /** All distances are along `pts`, the line the rider follows. `stopsAt` is where each stop falls on it. */
  mode: Mode; stops: Vec[]; stopsAt: number[]; runs: Run[]; pts: Vec[]; length: number; seconds: number; climb: number
  /** The steepest climb and way down. Where hills are estimates: the steepest known, leaving out what is not known or known to worse than 6 points. 0 when nothing is known: see `missing.noGrade`. */
  steepest: number; descent: number
  /** `byLevel` and `worst` hold only what is known. Metres of open level are in `missing.open`, and in no level: add them to make up `length`. */
  byLevel: Record<Level, number>; atLeast: boolean; worst: (Stress & { where: string }) | null; steps: Step[]; watch: Watch[]; missing: Missing
  /** Why this way keeps to a busy street though a bikeway of lower stress runs along it: one sentence, about the longest such stretch. Only in a city read from a map, and only where the map shows the reason. */
  why?: string
  /** Height of the street it starts on: it may be a bridge. */
  z0: number
}
/** What nobody knows along a route, for its summary. Metres are along `pts`. */
export interface Missing {
  /** Metres of street with no speed limit on record. */
  noLimit: number
  /** Junctions of three arms or more that the route goes through, and those where the map does not say who must stop: say it so, for someone who lives there may know. The second is always 0 in a city that keeps records of signs. */
  junctions: number; nobodyKnows: number
  /** Where those are, one for each: metres along `pts`. */
  nobodyKnowsAt: number[]
  /** Metres whose level is not known, and the same by the highest level each could have: `couldBe[4]` could be Hard. */
  open: number; couldBe: Record<Level, number>
  /** The hardest level of a crossing over a street without a limit, and which street, where the usual limits give more than one. Null where there is none. */
  crossing: (Stress & { where: string }) | null
  /** Metres of stone paving. */
  stone: number
  /** The WORST CASE, and to be named so wherever it is shown: how far `climb` can be off, metres either way, if every hill is wrong by its whole band in the same direction. Not the likely error. 0 where hills are measured. */
  climbBand: number
  /** Metres where nobody knows the grade. They are in `climb` and not in `climbBand`. */
  noGrade: number
  /** Where that is: from and to, metres along `pts`. */
  noGradeAt: [from: number, to: number][]
}
type Told = Omit<Step, 'p'>
interface Snap { edge: Edge; s: number; p: Vec; dir?: Dir }
/** Why no route joins some stops: which one is the trouble, what is wrong there, and the nearest place that works. */
export interface Trouble { stop: number; what: 'nowhere to ride' | 'no way out' | 'no way in' | 'no way between'; near: Snap | null }
const WATTS = 175
/** Riders are held this far inside the edge of the map, metres. */
export const EDGE = 5
/** How many metres further on foot a calmer street is worth, when choosing where to stop for a park. */
const AWAY: Record<Level, number> = { 1: 0, 2: 0, 3: 60, 4: 200 }
const CALM: Record<Level, number> = { 1: 1, 2: 1.15, 3: 2.4, 4: 5 }
/** "Direct" is the least stressful way found that is at most this many times as long as the shortest. */
export const DIRECT = 1.1
/** How much stress counts in the searches between the shortest way (0) and the least stressful (1). */
const BLENDS = [0.6, 0.35, 0.2, 0.1, 0.05]

interface Link { edge: Edge; dir: Dir; key: number; away: number; turn: number; /** Metres to push over, where the map does not join the two. */ hop?: number }
/** What a search does where the law asks for the bikeway beside a street. `push`: a street beside one is walked, and places to push across to it are used. `join`: only the places. `off`: neither. */
type Foot = 'yes' | 'maybe' | 'over'
type Use = 'push' | 'join' | 'off'
const keyOf = (edge: number, dir: Dir) => edge * 2 + (dir === 1 ? 0 : 1)

/** A track found again on these streets, in metres. */
export interface Match {
  route: Route
  /** How much of the track and the route do not lie together. */
  missed: number
  /** How much of the track lies before the route begins, and after it ends. A few metres are normal. */
  before: number; after: number
}
export class Router {
  private city: City
  // Worked out once for each street and direction, by `keyOf`.
  private stress: Stress[] = []
  private cross: ReturnType<typeof crossingStress>[] = []
  private links: Link[][] = []
  private calmly: number[] = []
  private pause: number[] = []
  private secs = new Map<string, number>()
  private tracked: Set<number>
  /** Streets that leave the part of the map one can ride in. */
  private outside: Set<number>
  /** Streets and directions, by `keyOf`, that the law closes to bikes because a bikeway runs beside them. */
  private beside: Set<number>
  private joins: Map<number, Join[]>
  private rails = new Grid<[Vec, Vec]>(20)
  /** Who the shown riding times are for. The choice of streets does not depend on it. */
  pace = () => ({ watts: WATTS, motor: false })
  constructor(city: City) {
    this.city = city; this.tracked = trackStreets(city); this.beside = besideBikeway(city.graph, keyOf); this.joins = joins(city.graph, city.data.crosswalks, city.data.onto ?? [], keyOf)
    this.outside = new Set(city.graph.edges.filter((e) => { for (let s = 0; s < e.line.length + 4; s += 4) for (const dir of [1, -1] as Dir[]) if (!this.within(e.line.place(Math.min(s, e.line.length), city.graph.rideSide(e, dir)).p)) return true; return false }).map((e) => e.id))
    for (const t of city.streets.tracks) for (let i = 1; i < t.length; i++) this.rails.add([t[i - 1], t[i]], Math.min(t[i - 1][0], t[i][0]), Math.min(t[i - 1][1], t[i][1]), Math.max(t[i - 1][0], t[i][0]), Math.max(t[i - 1][1], t[i][1]))
  }

  private within(p: Vec, inset = EDGE) { return onMap(this.city.info, p, inset) }
  stressOf(e: Edge, dir: Dir): Stress { return (this.stress[keyOf(e.id, dir)] ??= streetStress(this.city.graph, e, dir)) }
  crossingOf(e: Edge, dir: Dir) { const k = keyOf(e.id, dir); let v = this.cross[k]; if (v === undefined) this.cross[k] = v = crossingStress(this.city.graph, e, dir); return v }
  hasTracks(e: Edge) { return this.tracked.has(e.id) }
  /** Seconds to ride a street at a steady effort, hills included. */
  private ride(e: Edge, dir: Dir, { watts, motor } = { watts: WATTS, motor: false }): number {
    const k = `${e.id}:${dir}:${watts}${motor}`
    let t = this.secs.get(k)
    if (t === undefined) {
      const n = Math.max(1, Math.round(e.line.length / 15)), step = e.line.length / n
      t = 0
      for (let i = 0; i < n; i++) {
        const a = e.line.place(i * step).p, b = e.line.place((i + 1) * step).p
        const grade = (dir * (this.city.ground.on(e.id, b) - this.city.ground.on(e.id, a))) / step
        t += step / steadySpeed(motor ? watts : watts * hillPush(grade), grade, motor ? 9 : 8, RIDER, motor)
      }
      this.secs.set(k, t)
    }
    return t
  }
  private wait(e: Edge, dir: Dir) { const c = this.city.graph.approachOf(e.id, dir)?.control; return c === 'signal' ? 10 : c === 'stop' ? 4 : c === 'yield' || nobodyKnows(this.city.graph, e, dir) ? 2 : 0 } // where nobody knows, slow down as for a yield sign: an opinion, not measured
  /** The nearest place to ride, on the same level as height `z` if given: not the path under the bridge one is on. */
  snap(p: Vec, z = NaN): Snap | null {
    let best: Snap | null = null, score = 80
    for (const r of [15, 40, 80]) {
      for (const e of this.city.graph.near(p[0] - r, p[1] - r, p[0] + r, p[1] + r)) {
        if (!e.src.bikeOk || (e.inner && e.line.length < 12)) continue
        const h = e.line.nearest(p)
        if (h.d < score && this.within(h.p) && this.city.ground.level(e.id, h.p, z)) { score = h.d; best = { edge: e, s: clamp(h.s, 1, Math.max(1, e.line.length - 1)), p: h.p } }
      }
      if (best) return best
    }
    return null
  }

  private strolls = new Map<string, Round | 'none' | null>()
  private joined: { out: Set<number>; in: Set<number> } | null = null
  /** Streets one can ride away from, and streets one can ride to, from most of the map. Worked out once. */
  private get ends() {
    if (this.joined) return this.joined
    const g = this.city.graph, next = new Map<number, number[]>(), prev = new Map<number, number[]>()
    for (const e of g.edges) for (const dir of [1, -1] as Dir[]) {
      if (!g.bikeMay(e, dir)) continue
      const k = keyOf(e.id, dir), list = this.linksOf(k).map((l) => l.key)
      for (const n of list) { const p = prev.get(n); if (p) p.push(k); else prev.set(n, [k]) }
      next.set(k, list)
    }
    // Streets off the edge can start or end a ride but never lie in the middle of one.
    const spread = (from: number, links: Map<number, number[]>) => { const seen = new Set([from]), queue = [from]; for (const k of queue) if (k === from || !this.outside.has(k >> 1)) for (const n of links.get(k) ?? []) if (!seen.has(n)) { seen.add(n); queue.push(n) } return seen }
    let best = { out: new Set<number>(), in: new Set<number>() }, size = 0
    const tried = new Set<number>()
    for (const from of next.keys()) {
      if (tried.has(from) || this.outside.has(from >> 1)) continue
      const to = spread(from, next), back = spread(from, prev), core = [...to].filter((k) => back.has(k))
      for (const k of core) tried.add(k)
      if (core.length > size) { size = core.length; best = { out: back, in: to } }
      if (size > next.size / 2) break
    }
    const whole = (s: Set<number>) => new Set([...s].map((k) => k >> 1))
    return (this.joined = { out: whole(best.out), in: whole(best.in) })
  }
  /** The nearest place to a point, at most `reach` metres off, that can be ridden to and away from. For the middle of a park that is a path in it or a street at its edge. */
  aim(p: Vec, reach = 700): Snap | null {
    const { out, in: into } = this.ends
    for (let r = 40; ; r = Math.min(reach, r * 2)) {
      const good = (e: Edge) => out.has(e.id) && into.has(e.id) && !this.outside.has(e.id), found: (Snap & { d: number; cost: number })[] = []
      for (const e of this.city.graph.near(p[0] - r, p[1] - r, p[0] + r, p[1] + r)) {
        if (!e.src.bikeOk || e.inner || !good(e)) continue
        // Clear of the corners, where the nearest street could be another one.
        const s = clamp(e.line.nearest(p).s, Math.min(e.trimA + 3, e.line.length / 2), Math.max(e.line.length - e.trimB - 3, e.line.length / 2)), q = e.line.place(s).p, d = Math.hypot(q[0] - p[0], q[1] - p[1])
        if (d < r) found.push({ edge: e, s, p: q, d, cost: d + AWAY[Math.min(...([1, -1] as Dir[]).filter((k) => this.city.graph.bikeMay(e, k)).map((k) => this.stressOf(e, k).level)) as Level] })
      }
      const best = found.sort((a, b) => a.cost - b.cost || a.edge.id - b.edge.id).find((f) => { const s = this.snap(f.p); return s && good(s.edge) })
      if (best || r >= reach) return best ?? null
    }
  }
  /** Which stop keeps a route from being found. Null when nothing does. */
  trouble(stops: Vec[]): Trouble | null {
    const snaps = stops.map((p) => this.snap(p)), { out, in: into } = this.ends
    for (const [stop, s] of snaps.entries()) if (!s) return { stop, what: 'nowhere to ride', near: this.aim(stops[stop]) }
    for (let i = 1; i < snaps.length; i++) {
      const a = snaps[i - 1]!, b = snaps[i]!
      if (this.leg(a, b, 0)) continue
      if (!out.has(a.edge.id)) return { stop: i - 1, what: 'no way out', near: this.aim(stops[i - 1]) }
      return { stop: i, what: into.has(b.edge.id) ? 'no way between' : 'no way in', near: this.aim(stops[i]) }
    }
    return null
  }

  /** What a stretch costs. `calm` is how much stress counts: 0 is plain metres, 1 is seconds weighed by stress and hills. */
  private cost(e: Edge, dir: Dir, calm: number, share: number): number {
    if (calm === 0) return e.line.length * share
    const k = keyOf(e.id, dir), whole = (this.calmly[k] ??= this.effort(e, dir))
    return blend(e.line.length * share, whole * share, calm)
  }
  /** Seconds to ride the whole of a street, weighed by stress and hills. */
  private effort(e: Edge, dir: Dir): number {
    const s = this.stressOf(e, dir), marked = this.city.graph.bike(e, dir)?.type === 'shared' ? 0.08 : 0
    // A little extra for climbs over 5%: they cost more than time.
    const a = e.line.place(0).p, b = e.line.place(e.line.length).p, up = (dir * (this.city.ground.on(e.id, b) - this.city.ground.on(e.id, a))) / Math.max(20, e.line.length)
    // Only as much of a hill as is certain, up or down, and none where nobody knows the grade.
    const known = gradeKnown(this.city, e.id), sure = known.how === 'unknown' ? 0 : known.how === 'estimate' ? Math.sign(up) * Math.max(0, Math.abs(up) - known.band) : up
    // A street without a limit costs what streets of its class cost on average, so that routes neither seek it nor shun it.
    const stress = s.low === undefined ? CALM[s.level] : chances(this.city.graph, e, dir).reduce((sum, [level, share]) => sum + share * CALM[level], 0)
    const factor = (e.src.loose || isStone(e) ? 0.3 : 0) + stress + (s.atLeast && s.low === undefined ? 0.08 : 0) - marked + Math.max(0, sure - 0.05) * 6 + Math.max(0, -sure - 0.1) * 12 // and long braking on a steep way down, though it takes few seconds
    return this.ride(e, dir) * factor + (this.tracked.has(e.id) ? 0.15 * e.line.length * 0.15 : 0)
  }
  /** The best way between two points, leaving out streets and crossings above `max` stress, except those it starts and ends on. */
  /** Seconds lost, and stress counted, at the end of a street. */
  private passing(e: Edge, dir: Dir) { const k = keyOf(e.id, dir); let v = this.pause[k]; if (v === undefined) { const cross = this.crossingOf(e, dir); this.pause[k] = v = this.wait(e, dir) + (cross ? [0, 0, 6, 45, 120][cross.level] : 0) } return v }
  /** Where a bike may go from the end of a street, and how sharply it turns. */
  private linksOf(k: number): Link[] {
    let list = this.links[k]
    if (list) return list
    const g = this.city.graph, e = g.edges[k >> 1], node = g.end(e, k & 1 ? -1 : 1), into = g.leaving(e, node) + Math.PI
    list = []
    if (g.bikeMay(e, k & 1 ? -1 : 1)) for (const id of g.at[node]) {
      const o = g.edges[id], dir: Dir = o.a === node ? 1 : -1
      if (o === e || !g.bikeMay(o, dir) || g.banned(node, e.id, id, true)) continue
      const away = g.leaving(o, node)
      list.push({ edge: o, dir, key: keyOf(id, dir), away, turn: angleDiff(away, into) })
    }
    for (const { edge, dir, metres } of this.joins.get(k) ?? []) list.push({ edge, dir, key: keyOf(edge.id, dir), away: g.leaving(edge, g.start(edge, dir)), turn: 0, hop: metres })
    return (this.links[k] = list)
  }
  /** Is this turn, off one street and onto another, to be pushed over? `yes` and `maybe` as `pushLeft` has them, `over` where a bikeway past the cars is reached or left. `last` is the piece just before it, `turn` the whole of it, left positive. */
  private onFoot(off: number, onto: number, last: number, turn: number): Foot | null {
    const g = this.city.graph, from = g.edges[off >> 1], to = g.edges[onto >> 1], same = from.src.name === to.src.name, round = Math.abs(turn) > 2.6 && same, away: Dir = off & 1 ? -1 : 1, into: Dir = onto & 1 ? -1 : 1, path = from.src.kind === 'path'
    if (g.rules.law?.rules.useBikeway && !to.inner && turn <= TURN && !round) {
      const join = farSide(g, to, into), leave = farSide(g, from, away), right = turn < -TURN
      // To the right, the cars of the street left or of the one joined lie between, and straight on where only one of the two has its bikeway there. Straight on from a path, nobody can say from which side one comes. At a light one rides over with the green, and turns on the far side.
      if (right ? leave || (join && g.approachOf(last >> 1, last & 1 ? -1 : 1)?.control !== 'signal') : join !== leave && !path && to.src.kind !== 'path') return 'over'
    }
    if (to.inner || !(turn > TURN || round)) return null
    // A street that bends is no turn, and neither is going on round a roundabout or along a one-way street.
    if ((off === last && g.at[g.end(from, off & 1 ? -1 : 1)].length < 3) || (!round && same && from.src.name && from.src.oneway && to.src.oneway)) return null
    // From a path one crosses the lanes of the street itself, to ride on its right.
    return path ? (farSide(g, to, into) ? null : pushLeft(g, to, into)) : pushLeft(g, from, away)
  }
  /** Where the way bears left while cars may go on to the rider's right, their lanes are crossed, however little it turns. `off` is the last street that is no piece inside a junction: the turn is measured from its end, so that one made bit by bit adds up. `keep`: the street keeps its name, and nobody would call it a turn. */
  private fork(off: number, last: number, onto: number): Foot | 'keep' | null {
    const g = this.city.graph
    if (!g.rules.law?.rules.pushLeft) return null
    const from = g.edges[off >> 1], by = g.edges[last >> 1], to = g.edges[onto >> 1], node = g.end(by, last & 1 ? -1 : 1), foot = to.src.kind === 'street' && !from.src.roundabout && !by.src.roundabout && !to.src.roundabout && pushLeft(g, from, off & 1 ? -1 : 1)
    if (!foot) return null
    if (g.start(to, onto & 1 ? -1 : 1) !== node) return null
    const h = g.leaving(from, g.end(from, off & 1 ? -1 : 1)) + Math.PI, mine = angleDiff(g.leaving(to, node), h)
    if (mine < BEARS || !g.at[node].some((id) => { const o = g.edges[id], a = angleDiff(g.leaving(o, node), h); return o !== by && o !== to && g.carMay(o, o.a === node ? 1 : -1) && Math.abs(a) < ONWARD && a < mine - APART_BY })) return null
    return from.src.name && from.src.name === to.src.name ? 'keep' : foot
  }
  /** The same for a whole way: `chain` is that last street and the pieces inside the junction after it, `onto` the piece they lead to. A turn is pushed over once. */
  private footOf(chain: number[], onto: number): Foot | 'keep' | null {
    if (!this.city.graph.rules.law) return null
    const g = this.city.graph, off = chain[0], last = chain[chain.length - 1], e = g.edges[onto >> 1], from = g.edges[off >> 1]
    for (let i = 1; i < chain.length; i++) { const f = this.fork(off, chain[i - 1], chain[i]); if (f && f !== 'keep') return null }
    const f = this.fork(off, last, onto)
    return f && f !== 'keep' ? f : (e.inner ? null : this.onFoot(off, onto, last, angleDiff(g.leaving(e, g.start(e, onto & 1 ? -1 : 1)), g.leaving(from, g.end(from, off & 1 ? -1 : 1)) + Math.PI))) ?? f
  }
  /** The way on foot round a junction, corner to corner, where from this bikeway one would cross the cars of two phases in one go. `none`: there is no such way, so it is not to be taken. Null where none is needed. */
  private stroll(chain: number[], onto: number): Round | 'none' | null {
    if (!this.city.graph.rules.crossHeld) return null
    const g = this.city.graph, runOf = (k: number, most = Infinity, last = false): Run => { const L = g.edges[k >> 1].line.length, dir: Dir = k & 1 ? -1 : 1, m = Math.min(most, L), [s0, s1] = last ? [L - m, L] : [0, m]; return dir === 1 ? { edge: k >> 1, dir, s0, s1 } : { edge: k >> 1, dir, s0: L - s0, s1: L - s1 } }
    const ap = g.approachOf(chain[0] >> 1, chain[0] & 1 ? -1 : 1)
    if (!ap || !noLight(g, ap)) return null
    const key = [...chain, onto].join('>'), had = this.strolls.get(key)
    if (had !== undefined) return had
    const runs = chain.map((k, i) => (i ? runOf(k) : runOf(k, 25, true))), to = runOf(onto, 25), e = g.edges[to.edge], arm = new Drawing(g), direct = new Drawing(g), put = (d: Drawing, x: Run, foot: boolean) => { const [a, b] = d.ends(x); if (b - a > 1) d.run(x, a, b, foot); return x.dir === 1 ? a : e.line.length - b }
    const over = [...runs, to].map((x, i, all) => i > 0 && this.hop(all[i - 1], x) > 0)
    let out: Round | 'none' | null = null
    put(arm, runs[0], false); runs.forEach((x, i) => put(direct, x, over[i]))
    const from = put(direct, to, over[runs.length])
    // Pushed over to a piece inside the junction, and on from there: the way that is not pushed leads to the same place, and is drawn round the corners.
    if (arm.pts.length > 1 && mouthsOn(g, direct.pts).some((m) => m.groups.length > 1)) out = (over.lastIndexOf(true, runs.length - 1) < 0 && roundCorners(g, g.junctions[ap.junction], arm.pts, e, to.dir, from)) || 'none'
    this.strolls.set(key, out)
    return out
  }
  /** What the law makes of a way: turns to push over, by the run they lead to, and metres beside a bikeway one should be on. The first and last street are free, for one has to get there. */
  /** Metres pushed from the end of one piece to the start of the next, where the map does not join them. */
  private hop(a: Run, b: Run) { const g = this.city.graph, n = g.end(g.edges[a.edge], a.dir), m = g.start(g.edges[b.edge], b.dir); return n === m ? 0 : dist(g.nodes[n], g.nodes[m]) }
  /** Seconds one leg takes beyond riding it: turns pushed over, and pushing across to a bikeway or back. */
  private pushed(runs: Run[]) { const { turns, strolls } = this.lawOf(runs); return PUSH * turns.size + runs.reduce((sum, r, i) => { const m = strolls.get(i)?.metres ?? (i ? this.hop(runs[i - 1], r) : 0); return m ? sum + PUSH + m / WALK : sum }, 0) }
  private lawOf(runs: Run[]): { turns: Map<number, Foot>; keeps: Set<number>; strolls: Map<number, Round & { first: number }>; beside: number } {
    const g = this.city.graph, out = { turns: new Map<number, Foot>(), keeps: new Set<number>(), strolls: new Map<number, Round & { first: number }>(), beside: 0 }
    let chain: number[] = [], hopped = false
    runs.forEach((r, i) => {
      const e = g.edges[r.edge], k = keyOf(r.edge, r.dir)
      if (i && i < runs.length - 1 && this.beside.has(k)) out.beside += Math.abs(r.s1 - r.s0)
      const hop = i > 0 && this.hop(runs[i - 1], r) > 0, walk = chain.length && !hopped && (hop || !e.inner) ? this.stroll(chain, k) : null
      if (hop) hopped = true
      if (walk && walk !== 'none') out.strolls.set(i, { ...walk, first: i - chain.length + 1 })
      else if (chain.length && !hopped) { const foot = this.footOf(chain, k); if (foot === 'keep') out.keeps.add(i); else if (foot) out.turns.set(i, foot) }
      if (!e.inner || !chain.length) { chain = [k]; hopped = false } else chain.push(k)
    })
    return out
  }
  private leg(from: Snap, to: Snap, calm: number, max: Level = 4, use: Use = 'push', most = Infinity): Run[] | null {
    const g = this.city.graph, ridden = most < Infinity, ways = (s: Snap) => (s.dir ? [s.dir] : [1, -1]) as Dir[]
    if (from.edge === to.edge) { const dir: Dir = to.s >= from.s ? 1 : -1; if (g.bikeMay(from.edge, dir) && ways(from).includes(dir) && ways(to).includes(dir)) return [{ edge: from.edge.id, dir, s0: from.s, s1: to.s }] }
    const key = (e: Edge, d: Dir) => keyOf(e.id, d), best = new Float64Array(g.edges.length * 2).fill(Infinity), back = new Int32Array(g.edges.length * 2).fill(-1), heap: [number, number][] = []
    // Of a recorded ride only the metres count, so what is left in a straight line is the least there is still to go.
    const left = (k: number) => (ridden ? dist(g.nodes[g.end(g.edges[k >> 1], k & 1 ? -1 : 1)], to.p) : 0)
    const push = (k: number, c: number, prev: number) => { if (c < best[k] - 1e-9) { const all = c + left(k); if (all > most + 200) return; best[k] = c; back[k] = prev; heapPush(heap, [all, k]) } }
    for (const dir of ways(from)) if (g.bikeMay(from.edge, dir)) push(key(from.edge, dir), this.cost(from.edge, dir, calm, (dir === 1 ? from.edge.line.length - from.s : from.s) / from.edge.line.length), -1)
    let bestEnd = Infinity, endKey = -1, beforeEnd = -1
    while (heap.length) {
      const [all, k] = heapPop(heap)!, c = best[k]
      if (all > bestEnd) break
      if (all > c + left(k)) continue
      const e = g.edges[k >> 1], dir: Dir = k & 1 ? -1 : 1
      const cross = this.crossingOf(e, dir), at = c + blend(0, this.passing(e, dir), calm)
      if (cross && cross.level > max) continue
      for (const { edge: o, dir: d, key: next, away: leaving, turn, hop } of this.linksOf(k)) {
        if (hop && use === 'off') continue
        const id = o.id
        if (o !== to.edge && (this.stressOf(o, d).level > max || this.outside.has(id))) continue
        // Turning right round, also when the way back is the other half of a divided street, is rarely easy.
        let from = e, away = leaving - turn
        const chain = [k]
        for (let b = k, i = 0; from.inner && i < 5; i++) { b = back[b]; if (b < 0) break; chain.unshift(b); from = g.edges[b >> 1]; away = g.leaving(from, g.end(from, b & 1 ? -1 : 1)) + Math.PI }
        const round = !hop && !o.inner && from !== e && !from.inner && Math.abs(angleDiff(leaving, away)) > 2.6 ? blend(40, 60, calm) : 0
        const bend = round + blend(Math.abs(turn) > 2.6 ? 40 : Math.abs(turn) > 0.6 ? 1 : 0, Math.abs(turn) > 2.6 ? 20 : turn > 0.6 ? 5 : turn < -0.6 ? 2 : 0, calm)
        // A recorded ride is matched as it was ridden, whatever the law says.
        const walk = ridden || (o.inner && !hop) ? null : this.stroll(chain, next)
        if (walk === 'none') continue
        const way = walk ? walk.metres : hop, across = !way ? 0 : ridden ? way : blend(PUSH_METRES + way, PUSH + way / WALK, calm), law = !ridden && !hop && !walk && this.footOf(chain, next), foot = law && law !== 'keep' ? blend(PUSH_METRES, PUSH, calm) : 0, walked = !ridden && use === 'push' && this.beside.has(next)
        if (o === to.edge && ways(to).includes(d)) { const total = at + bend + foot + across + this.cost(o, d, calm, (d === 1 ? to.s : o.line.length - to.s) / o.line.length); if (total < bestEnd) { bestEnd = total; endKey = next; beforeEnd = k } }
        push(next, at + bend + foot + across + (walked ? blend((o.line.length * 5) / WALK, o.line.length / WALK, calm) : this.cost(o, d, calm, 1)), k)
      }
    }
    if (endKey < 0) return null
    const keys = [endKey]
    for (let k = beforeEnd; k !== -1; k = back[k]) keys.unshift(k)
    return keys.map((k, i) => {
      const e = g.edges[k >> 1], dir: Dir = k & 1 ? -1 : 1
      return { edge: e.id, dir, s0: i === 0 ? from.s : dir === 1 ? 0 : e.line.length, s1: i === keys.length - 1 ? to.s : dir === 1 ? e.line.length : 0 }
    })
  }
  /** The rideable line closest to a recorded track, or null where there is none. */
  match(track: Vec[]): Match | null {
    const g = this.city.graph, line = new Line(settled(track)), L = line.length
    // Some parts cannot be followed: a field, a street that is not on the map, a gap in the file. The parts between them are joined by the way that is about as long as the gap.
    // One of them can lie on the wrong line, with no way on from it. So of all chains of parts, the one that follows most metres of the ride is kept.
    const chain = follow(g, line, keyOf, (k) => this.linksOf(k)).map((v) => ({ v, score: v.to - v.from, from: -1, leg: null as Run[] | null, lost: 0 }))
    chain.forEach((c, j) => {
      const own = c.score, join = (i: number, most: number, wide: boolean) => {
        const a = chain[i].v, gap = c.v.from - a.to
        if (chain[i].score + gap + own <= c.score) return // not better if all of the gap were followed
        const leg = this.leg(a.end, c.v.start, 0, 4, 'join', most), long = leg ? this.lengthOf(leg) : Infinity
        if (!leg || long >= most) return
        const lost = Math.max(this.apart(line, a.to, c.v.from, leg), Math.abs(long - gap) - 5 - gap * 0.03), score = chain[i].score + (wide ? gap - lost : Math.max(0, gap - lost)) + own
        if (score > c.score) Object.assign(c, { score, from: i, leg, lost })
      }
      for (let i = j - 1; i >= Math.max(0, j - TRIES); i--) { const gap = c.v.from - chain[i].v.to; join(i, (gap > 700 ? 3 : 1.35) * gap + 40, false) }
      // Rather a way round, which is counted as missed, than the loss of all that went before.
      if (c.from < 0 && j) { const gap = c.v.from - chain[j - 1].v.to; join(j - 1, 3 * gap + ROUND_ABOUT, true) }
    })
    if (!chain.length) return null
    let last = chain.reduce((a, b) => (b.score > a.score ? b : a)), missed = 0
    const after = L - last.v.to, legs = [...last.v.legs], stops = [...last.v.stops, last.v.end.p]
    for (; last.leg; missed += last.lost, last = chain[last.from]) { const { v } = chain[last.from]; legs.unshift(...v.legs, last.leg); stops.unshift(...v.stops, v.end.p, last.v.start.p) }
    const before = last.v.from, route = this.describe(legs, 'shortest', [last.v.start.p, ...stops])
    // A few metres at the ends are normal.
    return route && { route, missed: Math.round(missed + (before > 25 ? before : 0) + (after > 25 ? after : 0)), before, after }
  }
  /** Metres of a track, from one distance along it to another, that lie away from a way, or of the way that lie away from the track: whichever is more. */
  private apart(track: Line, from: number, to: number, runs: Run[]): number {
    const g = this.city.graph, mine: Vec[] = [], ways: Vec[] = []
    for (let s = from; s < to + 8; s += 8) mine.push(track.place(Math.min(s, to)).p)
    for (const r of runs) { const e = g.edges[r.edge], side = g.rideSide(e, r.dir), long = Math.abs(r.s1 - r.s0); for (let s = 0; s < long + 8; s += 8) ways.push(e.line.place(r.s0 + r.dir * Math.min(s, long), side).p) }
    const square = (x: number, y: number) => Math.floor(x / 25) * 1e5 + Math.floor(y / 25)
    const away = (a: Vec[], b: Vec[]) => {
      const at = new Map<number, Vec[]>()
      for (const p of b) { const k = square(...p), l = at.get(k); if (l) l.push(p); else at.set(k, [p]) }
      const close = (p: Vec) => { for (const x of [0, -25, 25]) for (const y of [0, -25, 25]) if (at.get(square(p[0] + x, p[1] + y))?.some((q) => dist(p, q) < 25)) return true; return false }
      return a.reduce((n, p) => (close(p) ? n : n + 8), 0)
    }
    return Math.max(away(mine, ways), away(ways, mine))
  }
  private lengthOf(runs: Run[]) { return runs.reduce((s, r, i) => s + Math.abs(r.s1 - r.s0) + (i ? this.hop(runs[i - 1], r) : 0), 0) }
  private seconds(runs: Run[], pace?: ReturnType<Router['pace']>) { return runs.reduce((sum, r, i) => { const e = this.city.graph.edges[r.edge]; return sum + (this.ride(e, r.dir, pace) * Math.abs(r.s1 - r.s0)) / e.line.length + (this.through(runs, i) ? this.wait(e, r.dir) : 0) }, 0) }
  /** Does the ride go on over the junction at the end of this piece? Not where the piece is cut short in mid-block, by a stop, by a file read in, or by turning round (docs/bugs/bug-34-crossing-told-at-a-stop.md). */
  private through(runs: Run[], i: number): boolean {
    const r = runs[i], next = runs[i + 1]
    return !!next && next.edge !== r.edge && Math.abs(r.s1 - (r.dir === 1 ? this.city.graph.edges[r.edge].line.length : 0)) < 0.5
  }
  /** A route through the given points in order, or null when one of them cannot be reached by bike. `z`: the height of whoever starts it. */
  find(stops: Vec[], mode: Mode, z?: number): Route | null {
    const snaps = stops.map((p, i) => this.snap(p, i ? undefined : z))
    if (snaps.length < 2 || snaps.some((s) => !s)) return null
    const legs: Run[][] = []
    for (let i = 1; i < snaps.length; i++) {
      const a = snaps[i - 1]!, b = snaps[i]!, by = (m: Mode) => this.lawful((use) => (m === 'shortest' ? this.leg(a, b, 0, 4, use) : m === 'calm' ? this.calmLeg(a, b, use) : this.directLeg(a, b, use)))
      let way = by(mode)
      // Where the law has turns pushed, each counts as metres, so the least of those is not always the fewest metres. The way called the shortest has to be.
      if (mode === 'shortest' && this.city.graph.rules.law) for (const other of [by('direct'), by('calm')]) if (way && other && this.lengthOf(other) < this.lengthOf(way)) way = other
      if (!way) return null
      legs.push(way)
    }
    return this.describe(legs, mode, snaps.map((s) => s!.p))
  }

  /** The way that keeps to the bikeways the law asks for, unless that is far longer than the way without the rule. */
  private lawful(way: (use: Use) => Run[] | null): Run[] | null {
    const full = way('push')
    if (!full || !this.beside.size) return full
    const free = way('off'), most = free ? CAP * this.lengthOf(free) : Infinity
    if (this.lengthOf(full) <= most) return full
    const joined = way('join')
    return joined && this.lengthOf(joined) <= most ? joined : free
  }
  /** Lower stress means no busy street at all where there is such a way, unless it is far out of proportion. */
  private calmLeg(a: Snap, b: Snap, use: Use): Run[] | null {
    const any = this.leg(a, b, 1, 4, use), easy = any && this.leg(a, b, 1, 2, use)
    if (!easy) return any
    return this.seconds(easy) + this.pushed(easy) < 1.6 * (this.seconds(any) + this.pushed(any)) + 120 ? easy : any
  }
  /** Direct means the least stressful way of those hardly longer than the shortest. A little busy street is allowed when it saves a real detour, but never more of the hardest kind than the shortest way has. */
  private directLeg(a: Snap, b: Snap, use: Use): Run[] | null {
    const short = this.leg(a, b, 0, 4, use), most = short && this.lengthOf(short) * DIRECT
    if (!short || !most) return short
    const hard = (runs: Run[]) => runs.reduce((sum, r, i) => { const e = this.city.graph.edges[r.edge]; return sum + (use === 'push' && i && i < runs.length - 1 && this.beside.has(keyOf(r.edge, r.dir)) ? Math.abs(r.s1 - r.s0) / WALK : this.cost(e, r.dir, 1, Math.abs(r.s1 - r.s0) / e.line.length)) + (i < runs.length - 1 ? this.passing(e, r.dir) : 0) }, this.pushed(runs))
    const worst = (runs: Run[]) => runs.reduce((sum, r) => { const e = this.city.graph.edges[r.edge]; return sum + (this.stressOf(e, r.dir).level === 4 ? Math.abs(r.s1 - r.s0) : 0) }, 0), limit = worst(short) + 10
    let best = short, least = hard(short)
    const take = (runs: Run[] | null) => { if (!runs || this.lengthOf(runs) > most || worst(runs) > limit) return false; const h = hard(runs); if (h < least) { best = runs; least = h } return true }
    // The lower-stress way itself, when it is short enough, needs no compromise.
    const calm = this.calmLeg(a, b, use)
    if (take(calm)) return calm
    for (const w of BLENDS) if (take(this.leg(a, b, w, 4, use))) break // less weight on stress only gives shorter and harder ways
    return best
  }

  /** `afoot`: runs walked along, between places to push, and on which side of them. Known only once the steps are, so such a route is drawn twice. */
  describe(legs: Run[][], mode: Mode, stops: Vec[], afoot?: ReadonlyMap<number, 1 | -1>): Route | null {
    const { graph: g, ground } = this.city, runs = legs.flat(), ends = new Set(legs.map((_, i) => legs.slice(0, i + 1).reduce((n, l) => n + l.length, 0) - 1))
    const draw = new Drawing(g), { pts } = draw, byLevel: Record<Level, number> = { 1: 0, 2: 0, 3: 0, 4: 0 }, watch: Watch[] = [], stopsAt = [0], heard = new Set<string>()
    const turns: Told[] = []
    const missing: Missing = { noLimit: 0, junctions: 0, nobodyKnows: 0, nobodyKnowsAt: [], open: 0, couldBe: { 1: 0, 2: 0, 3: 0, 4: 0 }, crossing: null, stone: 0, climbBand: 0, noGrade: 0, noGradeAt: [] }, hills: { from: number; to: number; known: GradeKnown }[] = [], map = gaps(g), law = g.rules.law?.rules, must = map ? { must: true as const } : {}
    // Turns to push over, by the run they lead to.
    const feet = new Map<number, Foot>(), keeps = new Set<number>(), strolls = new Map<number, Round>(), round = new Set<number>(); { let n = 0; for (const l of legs) { const { turns, keeps: k, strolls: w } = this.lawOf(l); for (const [i, x] of w) { strolls.set(n + i, x); for (let j = x.first; j < i; j++) round.add(n + j) } for (const [i, f] of turns) feet.set(n + i, f); for (const i of k) keeps.add(n + i); n += l.length } }
    let length = 0, atLeast = false, worst: Route['worst'] = null, last: { edge: Edge; run: Run; name: string; end: number; half: number; n: number } | null = null
    let home = null as { edge: Edge; run: Run; name: string; end: number; n: number; turns: number } | null // the last street with a name, and how many turns were told up to it
    const nameOf = (e: Edge) => e.src.name || (e.src.kind === 'path' ? 'the path' : 'an unnamed street')
    const note = (kind: Watch['kind'], key: string, at: number, text: string, more: Pick<Watch, 'short' | 'held' | 'over' | 'once' | 'level' | 'low' | 'must'> = {}) => { if (!heard.has(key)) { heard.add(key); watch.push({ at, p: [0, 0], text, kind, ...more }) } }
    // A few metres on a cross street, to carry on along the same one, is not two turns.
    const plain = runs.filter((r) => { const e = g.edges[r.edge]; return !e.inner && Math.abs(r.s1 - r.s0) - e.trimA - e.trimB > 4 }), jog = new Set(plain.filter((r, i) => i > 0 && i < plain.length - 1 && Math.abs(r.s1 - r.s0) < 40 && nameOf(g.edges[plain[i - 1].edge]) === nameOf(g.edges[plain[i + 1].edge]) && nameOf(g.edges[r.edge]) !== nameOf(g.edges[plain[i + 1].edge])))
    const longest: Partial<Record<Level, { metres: number; stress: Stress; name: string }>> = {} // short pieces count too, when nothing longer is as hard
    const stretches: { from: number; to: number; metres: number; ride: number; edge: Edge; dir: Dir }[] = []; let across = 0, overs = 0 // beside a bikeway, and seconds spent pushing over to one
    const gone: Ridden[] = []
    const names: { at: number; name: string }[] = [], nameAt = (at: number) => { const n = (names.findLast((x) => x.at <= at + 1) ?? names[0])?.name ?? 'the street'; return n[0].toUpperCase() + n.slice(1) }, walkers = { at: 0, metres: 0 }
    const spans: [number, number][] = [], loose: { at: number; metres: number } = { at: 0, metres: 0 }
    let before: { by: Record<Level, number>; level: Level } | null = null // taking out a doubled-back corner can shorten the piece before
    let warned = -Infinity // where the rider was last told that drivers may not look their way
    const scoredAs = new Map<number, string>() // of a bikeway nobody can be sure of: the words of its score, by where they are told
    const walks: [number, number][] = [] // round a junction on foot
    const hops = new Set<number>() // pieces one pushes over to
    let sidestep: { at: number; run: Run; edge: Edge } | null = null
    runs.forEach((r, i) => {
      const e = g.edges[r.edge], stress = this.stressOf(e, r.dir), name = nameOf(e), was = length
      const lo = Math.min(r.s0, r.s1), hi = Math.max(r.s0, r.s1), walk = strolls.get(i), past = round.has(i), on = afoot?.get(i)
      let [a, b] = draw.ends(r)
      const hop = !walk && i && !ends.has(i - 1) ? this.hop(runs[i - 1], r) : 0
      if (walk) across += PUSH + walk.metres / WALK
      if (hop) { hops.add(i); across += PUSH + hop / WALK; draw.hold() }
      if (walk) { for (const p of walk.pts) { draw.hold(); draw.add([p]) } draw.hold(); if (r.dir === 1) a = Math.min(b, a + walk.on); else b = Math.max(a, b - walk.on) }
      if (!past && (b - a > 1 || runs.length === 1)) draw.run(r, a, b, hop > 0 || !!walk || !!on || !!afoot?.has(i - 1), on && ((r.dir === on ? e.section.left : e.section.right) + Math.min(KERBSIDE, (r.dir === on ? e.section.sidewalkL : e.section.sidewalkR) / 2)) * r.dir * on)
      length = draw.length
      const ridden = length - was
      const open = isOpen(stress), tally = { by: open ? missing.couldBe : byLevel, level: stress.level }, into = ridden < 0 && before ? before : tally
      into.by[into.level] += ridden; before = tally; atLeast ||= stress.atLeast
      if (e.src.kind === 'street' && !hasLimit(g, e)) missing.noLimit += ridden
      gone.push({ edge: e, dir: r.dir, from: was, to: length, s0: r.s0, ...(past || walk ? { walked: true as const } : {}) })
      hills.push({ from: was, to: length, known: gradeKnown(this.city, e.id) })
      // The first and last piece are free. Pieces with little between them are one stretch.
      if (i && !ends.has(i - 1) && !ends.has(i) && this.beside.has(keyOf(e.id, r.dir))) {
        const s = stretches.at(-1), metres = hi - lo, ride = (this.ride(e, r.dir, this.pace()) * metres) / e.line.length
        if (s && was - s.to < APART) { s.to = length; s.metres += metres; s.ride += ride } else stretches.push({ from: was, to: length, metres, ride, edge: e, dir: r.dir })
      }
      if (isStone(e)) { missing.stone += ridden; if (ridden > 15) note('surface', `stone${name}`, was, `Stone paving on ${name}: rough, slippery when wet. Brake before it, not on it`) }
      if (e.src.bridge && ridden > 1 && !ground.decks.has(e.id)) spans.push([was, length]) // where the pack has no height for the bridge itself
      if (ridden > 5) names.push({ at: was, name })
      if (e.src.shared && ridden > 0 && !byWater(this.city, e)) { walkers.at ||= was || 1; walkers.metres += ridden }
      if (e.src.loose && ridden > 0) { loose.at ||= was || 1; loose.metres += ridden }
      if (ends.has(i)) { stopsAt.push(length); draw.hold() }
      if (!open && ridden > 5 && ridden > (longest[stress.level]?.metres ?? 0)) longest[stress.level] = { metres: ridden, stress, name }
      if (!open && ridden > 15 && (!worst || stress.level > worst.level || (stress.level === worst.level && stress.atLeast && !worst.atLeast))) worst = { ...stress, where: name }
      // Words for turns compare the street you were on with the street you go to, not the short pieces inside a junction.
      if (jog.has(r)) sidestep = { at: was, run: r, edge: e }
      if (walk || (!e.inner && (b - a > 4 || (last && ends.has(i) && feet.has(i))) && !jog.has(r))) {
        if (!last) {
          const n = walk ? i - 1 : i, from = g.edges[runs[n].edge], own = walk ? nameOf(from) : name; turns.push({ at: 0, text: `Start on ${own}`, turn: 'start', street: own })
          if (walk) last = { edge: from, run: runs[n], name: own, end: was, half: 0, n } // hardly begun, and on foot at once
        }
        if (last) {
          // The words follow the line itself, so they cannot say one side while it goes to the other.
          const bent = wound(pts, last.end - last.half, Math.max(last.end, length - (b - a)) + Math.min(14, (b - a) / 2)), back = Math.abs(bent.turn) > ROUND, way = bent.turn > TURN ? 'left' : bent.turn < -TURN ? 'right' : 'on', at = way === 'on' ? (last.end + Math.max(last.end, length - (b - a))) / 2 : bent.at
          const round = back && name === last.name, step = way === 'on' && name === last.name && sidestep
          if (round && (ends.has(i - 1) || way === 'left') && !runs.slice(last.n + 1, i + 1).some((_, k) => feet.has(last!.n + 1 + k))) { const f = pushLeft(g, last.edge, last.run.dir); if (f) feet.set(i, f) } // turning back at a stop, or bit by bit, where no single piece turns much
          let off: Foot | undefined, over = 0, out = last.edge, dir = last.run.dir // the street the turn leaves
          for (let k = last.n + 1; k <= i; k++) {
            const f = feet.get(k); if (hops.has(k)) over ||= k
            if (!f) continue
            const back = runs.slice(last.n, k).findLast((x) => !g.edges[x.edge].inner) ?? last.run, by = g.edges[back.edge].src.kind === 'path' ? runs[k] : back, from = g.edges[by.edge] // from a path, the lanes of the street joined count
            if (!off || (off === 'maybe' && !isMain(out) && (f !== 'maybe' || isMain(from)))) { off = f; out = from; dir = by.dir } // what the law asks goes before our caution
          }
          // What the law asks is told apart from what is only our caution: docs/design/baku-safety-ruling.md, section F.
          const onto = last.edge.src.kind === 'path' && out !== last.edge, own = !onto && off !== 'over' && dir === 1 && out.src.oneway && out.src.bikeLeft && ownBikeway(out.bikeF) && unstated(g, out, 1) !== 'open' // on the left already, with nothing to push across
          const soft = off === 'maybe' && !isMain(out), what = round ? 'U-turn' : 'left', foot = own ? 'Get off and push, then' : 'Get off and push across, then', push = soft ? { walk: true as const } : off ? { push: off === 'over' ? 'yes' as const : off } : {}
          const cond = soft && onto ? `. If ${out.src.name || 'the street'} has two lanes your way, get off and push across them` : soft ? `. If ${out === last.edge || !out.src.name ? 'the street you are on' : out.src.name} has two lanes your way, get off${own ? ' first' : ' and push across'}: the law ${own ? 'may ban' : 'bans'} that ${what} from the saddle` : ''
          const why = !off || soft || off === 'over' || (onto && off === 'yes') ? '' : own ? `. The law does not say whether its ban on this ${what} holds on a bikeway on the left: get off to be sure` : onto ? `. ${name} probably has two lanes your way` : off === 'maybe' ? ': the law bans riding it if two lanes go your way' : `: the law bans this ${what} from the saddle`
          // Across to the other half of the same street, by way of a short piece of another: one turn to the rider, however many pieces the map makes of it.
          const other = home && home.n < last.n && home.name === name && home.edge.src.oneway && e.src.oneway && Math.max(last.end, length - (b - a)) - home.end < LINK && Math.abs(angleDiff(headingAt(e, r.dir, a, b, false), headingAt(home.edge, home.run.dir, home.edge.trimA, home.edge.line.length - home.edge.trimB, true))) > 2 /* halves that part at the turn are not quite opposite */ ? pushLeft(g, home.edge, home.run.dir) : undefined
          if (soft) off = undefined
          const keep = !off && !soft && way !== 'right' && runs.slice(last.n, i).some((_, k) => keeps.has(last!.n + 1 + k)) ? '. Cars may go on to your right' : ''
          if (walk) {
            const names = walk.over.map((m) => m.street || 'the street').filter((x, k, all) => x !== all[k - 1])
            walks.push([last.end, length - (b - a)]); overs++; turns.push({ at: last.end, street: name, turn: way, push: 'yes', text: `Get off and push across ${names.join(', then across ')}, ${e.src.kind === 'path' ? 'to the bikeway' : `then ride on along ${name}`}. Wait ${names.length > 1 ? 'at each corner ' : ''}until the cars you cross are held and have stopped` })
          }
          else if (over) {
            const u = runs[over - 1], from = g.edges[u.edge], node = g.end(from, u.dir), h = g.leaving(from, node) + Math.PI, p = g.nodes[node], m = g.start(g.edges[runs[over].edge], runs[over].dir), q = g.nodes[m], shown = this.city.data.onto?.find((o) => (o.street === node && o.bikeway === m) || (o.street === m && o.bikeway === node))
            const onto = runs[over], joined = g.edges[onto.edge], path = joined.src.kind === 'path', beside = path ? right(from, u.dir, q) : right(joined, onto.dir, p), side = Math.cos(h) * (q[1] - p[1]) - Math.sin(h) * (q[0] - p[0]) > 0 ? 'left' as const : 'right' as const
            // From one bikeway to another: the street between them is the one with a crossing that leads to both.
            const middle = path && from.src.kind === 'path' ? this.city.data.onto?.find((o) => o.bikeway === node && this.city.data.onto!.some((x) => x.street === o.street && x.bikeway === m))?.street : undefined, road = middle === undefined ? undefined : g.edges[g.at[middle].find((x) => g.edges[x].src.kind === 'street')!]
            overs++; turns.push({ at: last.end, street: name, ...(road ? { text: `Get off and push across ${nameOf(road)} to the bikeway on the other side, at the mapped crossing`, turn: side, push: 'yes' as const } : !beside ? { text: `Get off and push across to ${path ? 'the bikeway' : 'the street'}${shown?.crossing === 'street' ? ' at the mapped crossing' : ''}`, turn: side, push: 'yes' as const }
              // On the right no lane is crossed.
              : path ? { text: onRight(shown, !!this.city.data.onto?.some((o) => o.bikeway === m)), turn: 'right' as const, walk: true as const } : { text: 'Leave the bikeway for the street. Give way to traffic, and get off if there is a kerb', turn: side, walk: true as const }) })
          }
          else if (other && home) { turns.length = home.turns; turns.push({ at: home.end, text: `Get off and push across to the other side of ${name}${other === 'yes' ? ': the law bans this U-turn from the saddle' : ': the law bans riding it if two lanes go your way'}`, turn: 'left', street: name, push: other }) }
          else if (off === 'over') {
            const join = farSide(g, e, r.dir), same = name === last.name, at = last.end, green = g.junctions[g.junctionOf[g.end(last.edge, last.run.dir)]]?.signal ? ' while the cars are held' : '' // it is their street one crosses, before the line goes over
            turns.push({ at, street: name, ...push, ...(way === 'right' ? { turn: way, text: `Get off and push across${green}, then right on ${name}${join ? '. Its bikeway is on the far side' : ''}` }
              : join ? { turn: 'left' as const, text: `Get off and push across to the bikeway on the left${same ? '' : ` of ${name}`}` } : { turn: 'right' as const, text: `Get off and push across${green} to the right side of ${same ? 'the street' : name}` }) })
          }
          else if (back) {
            turns.push({ at, text: off ? `${foot} ${round ? `back along ${name}` : `sharp left onto ${name}`}${why}` : round ? `U-turn to the ${way}, back along ${name}${cond}` : `Sharp ${soft ? 'left' : way} onto ${name}${cond}`, turn: (off || soft) && !round ? 'left' : way, street: name, ...push })
            if (round && !off) note('turn', `u${at}`, Math.max(0, last.end - 40), `U-turn to the other side of ${name}. Look for traffic from every side, or walk the bike over at the crosswalk`)
          } else if (name !== last.name) turns.push({ at, text: way === 'right' && law?.useBikeway && farSide(g, e, r.dir) && !farSide(g, last.edge, last.run.dir) ? `Cross at the lights, then right on ${name}. Its bikeway is on the far side` : off ? `${foot} left on ${name}${why}` : soft ? `Turn left on ${name}${cond}` : way === 'on' ? `Continue on ${name}${keep}` : `Turn ${way} on ${name}${keep}`, turn: off || soft ? 'left' : way, street: name, ...push })
          else if (keep) turns.push({ at, text: `Keep left on ${name}${keep}`, turn: 'left', street: name })
          else if (way !== 'on' || ((off || soft) && !step)) turns.push({ at, text: off ? `${foot} left to stay on ${name}${why}` : `${soft || way === 'left' ? 'Left' : 'Right'} to stay on ${name}${cond}`, turn: off || soft ? 'left' : way, street: name, ...push })
          else if (sidestep) {
            const s = sidestep, first = angleDiff(headingAt(s.edge, s.run.dir, s.edge.trimA, s.edge.line.length - s.edge.trimB, false), headingAt(last.edge, last.run.dir, last.edge.trimA, last.edge.line.length - last.edge.trimB, true))
            if (Math.abs(first) > 0.8) turns.push({ at: s.at, text: off ? (first > 0 ? `${foot} left and right across ${nameOf(s.edge)}${why}` : `Right on ${nameOf(s.edge)}, then get off and push across, then left${why}`) : `${first > 0 ? 'Left, then right,' : 'Right, then left,'} across ${nameOf(s.edge)}${cond}`, turn: first > 0 ? 'left' : 'right', street: name, ...push })
          }
          const t = turns.at(-1)
          if (t?.push && !t.over) { const from = Math.min(t.at, other && home ? home.end : last.end); t.over = { from, to: Math.max(length - (b - a), from + LANES, t.at) } }
          const wide = g.lanes(last.edge, last.run.dir).length
          if (!law?.pushLeft && !back && way === 'left' && wide > 1 && !(last.edge.src.oneway && last.edge.src.bikeLeft)) note('turn', `l${at}`, Math.max(0, last.end - 40), `Left from ${last.name}: ${wide} lanes to cross. Move over early when it is clear, or go straight over and turn from the far side`)
        }
        last = { edge: e, run: r, name, end: length, half: Math.min(14, (b - a) / 2), n: i }; sidestep = null
        if (law?.pushLeft && e.src.kind === 'street' && e.src.name) home = { edge: e, run: r, name, end: length, n: i, turns: turns.length }
      }
      // A bikeway of your own, and one that lets you ride against the cars of a one-way street. Said only in a city read from the map: the others have such bikeways too, and keep their words until the player decides (docs/backlog.md, 66).
      const bike = e.src.kind === 'street' ? g.bike(e, r.dir) : null, own = !!bike && bike.type !== 'shared' && bike.type !== 'none', painted = bike?.type === 'lane' || bike?.type === 'buffered', against = gaps(g) && own && !!e.src.bikeBoth && e.src.oneway && r.dir === -1
      const told = turns.at(-1), join = law?.useBikeway && !(told && /bikeway (is )?on the/.test(told.text)) ? '. Cross at the crossing to join it' : '' // where it is on the far side, and the last turn did not lead onto it
      if (e.src.turned && ridden > 5) note('oneway', `turned${name}`, Math.max(0, was - 40), `The direction of ${name} may have changed: the map says one-way, and a drive of ${e.src.turned} seems to have gone the other way. Look at the signs before you ride in. If they are against you, get off and push`)
      if (ridden > 15) {
        const first = watch.length // the notes of this piece
        const path = e.src.kind === 'path' ? g.bike(e, r.dir) : null
        if (path?.disputed && stress.level >= 3) scoredAs.set(was, `${open ? `. ${stressName(stress)}` : ''}${stress.reason.slice(notSettled(path).length)}`)
        if (stress.level >= 3) note('stress', `s${name}${stress.level}${open ? 'open' : ''}${e.src.kind === 'path' && g.bike(e, r.dir)?.unsaid ? 'unsaid' : ''}`, was, stress.low === undefined ? `${name}: ${stress.reason}` : `${name}. ${stressName(stress)}. ${stress.reason}`, { level: stress.level, ...(open ? { low: stress.low } : {}) })
        if (this.tracked.has(e.id)) note('tracks', `t${name}`, was, `Streetcar tracks along ${name}. Keep your wheels out of the grooves`)
        const lane = g.lanes(e, r.dir, 'bike').length > 0
        if (e.src.oneway && e.src.bikeBack && r.dir === -1) note('oneway', `o${name}`, was, against ? `${name} is one-way against you; its bikeway, on your ${e.src.bikeLeft ? 'right' : 'left'}, ${g.unstated.has(e.id) ? 'may run both ways' : 'runs both ways'}${e.src.bikeLeft ? '' : join}` : `${name} is one-way against you; bikes may go both ways${lane ? '' : ', but no lane for it is on record'}`, must)
        const which = unstated(g, e, r.dir), arrows = `The map does not say which way the bikeway on ${name} runs. `, ifNot = 'If its arrows point at you, do not ride it: get off and push'
        if (which) note('bikeway', `w${name}${which === 'against'}`, which === 'against' ? Math.max(0, was - 40) : was, which === 'against' ? `${arrows}Look for arrows before you ride against the cars. ${ifNot}` : arrows + ifNot, must)
        if (busLaneInTheWay(g, e, r.dir)) note('law', `bus${name}`, was, `Bus lane on ${name}: closed to bikes by law. The law does not say where to ride instead. Get off and push, or go another way`)
        const parked = map ? parkingBeside(e, r.dir) : true
        // The score has just said that cars park there: what to do about them ends the same note, which then is no mere score.
        const doored = (yes: boolean) => { const w = yes && map && !heard.has(`d${name}`) && watch.slice(first).find((x) => x.kind === 'stress' && /beside parked cars/.test(x.text)); if (w) { w.kind = 'doors'; w.text += '. Keep clear of opening doors' } return !!w }
        if (map && own && e.src.oneway && e.src.bikeLeft && r.dir === 1) {
          // One thing to read with the arrows, where both are told here for the first time.
          const w = watch.slice(first).find((x) => x.text === arrows + ifNot), doors = parked !== false && painted
          if (w && !heard.has(`b${name}${parked}`)) { heard.add(`b${name}${parked}`); w.text += `. It is on the left${join}. Watch for cars turning left across it${doors ? `, and for opening doors${parked ? '' : ' if cars park there'}` : ''}` }
          else note('bikeway', `b${name}${parked}`, was, `The bikeway on ${name} is on the left${join}. Watch for cars turning left across it${parked === false || !painted ? '' : `, and for doors on that side${parked ? '' : ': the map does not say whether cars park there'}`}`)
        }
        else if (doored(parked !== false && ridden > 30 && painted)) heard.add(`d${name}`)
        else if (parked === null && ridden > 30 && painted) note('doors', `d${name}`, was, `The bike lane on ${name} may run beside parked cars: the map does not say. Keep clear of opening doors`)
        else if (ridden > 30 && lane && e.section.strips.some((s) => s.kind === 'park' && g.lanes(e, r.dir, 'bike').some((l) => Math.abs(l.to - s.from) < 0.05 || Math.abs(l.from - s.to) < 0.05))) note('doors', `d${name}`, was, `The bike lane on ${name} runs beside parked cars. Keep to its outer edge, clear of opening doors`)
      }
      const goes = this.through(runs, i), cross = goes && !(!ends.has(i) && this.hop(r, runs[i + 1])) ? this.crossingOf(e, r.dir) : null
      if (cross) {
        if (isOpen(cross)) { if (!missing.crossing || cross.level > missing.crossing.level) missing.crossing = { ...cross, where: cross.street } }
        else if (!worst || cross.level > worst.level) worst = { ...cross, where: cross.street }
        atLeast ||= cross.atLeast
        if (cross.level >= 2 || cross.unknown.includes('who must stop')) note('crossing', `c${cross.street}${Math.round(length)}`, length, cross.reason, cross.short ? { short: cross.short, ...(cross.once ? { once: true } : {}) } : {})
      }
      const end = goes ? g.approachOf(e.id, r.dir) : undefined, arms = end ? g.junctions[end.junction].approaches : []
      if (arms.length > 2 && arms.some((a) => a.edge !== e.id && g.edges[a.edge].src.kind === 'street')) {
        missing.junctions++
        if (nobodyKnows(g, e, r.dir)) { missing.nobodyKnows++; missing.nobodyKnowsAt.push(length); if (!cross?.unknown.includes('who must stop')) { const who = whoFirst(g, e, r.dir); note('crossing', who === unsaid(g) ? 'unsaid' : `who${who}`, length, who) } } // once: the count tells the rest
        if (against && !(length - warned < AGAIN)) { warned = length; note('bikeway', `a${Math.round(length)}`, length, `You ride against the cars on ${name}. Drivers turning here may not look your way`, must) }
      }
    })
    if (pts.length < 2 || length < 2) return null
    const { more: longer, along } = law?.pushLeft ? this.onePush(turns, gone) : { more: 0, along: new Map<number, 1 | -1>() }
    if (along.size && !afoot) { const again = this.describe(legs, mode, stops, along); if (again && again.steps.length === turns.length + 1) return again }
    let walked = 0 // seconds that walking takes longer than riding
    for (const s of stretches) {
      if (s.metres <= 5) continue
      const by = bikewayAt(g, s.edge, s.dir), metres = Math.round(s.metres), pushing = s.metres <= SHORT
      if (pushing) walked += s.metres / WALK - s.ride
      note('law', `beside${Math.round(s.from)}`, s.from, pushing || !by ? `A bikeway runs beside this street. The law says to use it${pushing ? `. Get off and push ${metres} m` : ''}` : by.side === 'right' ? `The bikeway is on your right, about ${Math.round(by.metres)} m away. The map shows no way onto it here. Push across where you can, and ride it for ${metres} m` : 'The bikeway is on your left. Cross to it on foot at the next crossing. The map shows no way onto it here', pushing ? { over: { from: s.from, to: s.to } } : {})
    }
    for (const level of [3, 4] as Level[]) { const l = longest[level], w = worst as Route['worst']; if (l && (!w || w.level < level)) { worst = { ...l.stress, where: l.name }; atLeast ||= l.stress.atLeast; note('stress', `s${l.name}${level}`, 0, `${l.name}, for a few metres: ${l.stress.reason}`, { level }) } }
    this.railCrossings(pts, (at, square, street) => note('tracks', `x${Math.round(at)}`, Math.max(0, at - 15), square ? `Streetcar tracks to cross${street}. Take them square on` : `Streetcar tracks cut across your line${street}. Slow down and turn to meet them square on`))
    if (loose.metres > 30) note('surface', 'loose', loose.at, 'Unpaved path: earth or gravel, soft or slippery after rain')
    if (walkers.metres > 150) note('surface', 'foot', walkers.at, 'Path shared with people on foot. Ride slowly, pass wide, and walk the bike when it is crowded')
    const z0 = ground.on(runs[0].edge, pts[0]), profile = ground.profile(pts, z0, 5, spans), line = new Line(pts)
    let { steepest, descent } = profile
    if (hills.every((h) => h.known.how === 'measured')) {
      if (profile.steepest > 0.08) note('hill', 'up', profile.steepestAt, profile.steepest > STEEP ? `${nameAt(profile.steepestAt)} climbs ${Math.round(profile.steepest * 100)}%. Most riders walk this` : `Steepest climb: ${Math.round(profile.steepest * 100)}%`)
      if (profile.descent > 0.08) note('hill', 'down', profile.descentAt, profile.descent > STEEP ? `${nameAt(profile.descentAt)} drops ${Math.round(profile.descent * 100)}%. Slow down before the top, keep both brakes on all the way, or walk it` : `Steep way down: ${Math.round(profile.descent * 100)}%. Slow down before it`)
    } else {
      // Even numbers: an estimate to the point would look measured (docs/design/baku-unknown-and-estimated.md, section 2).
      const { up, down, known } = steepParts(profile, hills); ({ steepest, descent } = known)
      if (up) note('hill', 'up', up.at, up.band === null || up.band > VAGUE ? 'A climb: how steep is not known' : `Steepest climb: about ${2 * Math.round(up.grade * 50)}%`)
      if (down) note('hill', 'down', down.at, `May be a steep way down${down.band === null ? ': how steep is not known' : `, up to ${2 * Math.ceil((down.grade + down.band) * 50 - 1e-6)}%`}. Slow down before it`, must)
      for (const h of hills) { const m = Math.max(0, h.to - h.from); if (h.known.how === 'estimate') missing.climbBand += h.known.band * m; if (h.known.how === 'unknown' && m) { missing.noGrade += m; missing.noGradeAt.push([h.from, h.to]) } }
    }
    const mouths = mouthsOn(g, pts).filter((m) => !walks.some(([from, to]) => m.from > from - 5 && m.to < to + 5))
    pathWords(this.city, gone, mouths, (from, to) => { const on = profile.at.flatMap((s, i) => (s >= from && s <= to ? [i] : [])); return steepParts({ z: on.map((i) => profile.z[i]), at: on.map((i) => profile.at[i]) }, hills).known.steepest }).forEach((s, i) => {
      // What parts the rider from the cars, and how that is scored, is one thing to read.
      const same = s.open ? watch.findIndex((w) => w.kind === 'stress' && w.at === s.at && scoredAs.has(s.at)) : -1, { level, low } = watch[same] ?? {}
      const ranked = { ...(/both ways|towards you/.test(s.text) ? must : {}), ...(s.short ? { short: s.short, held: true as const } : {}) }
      if (same < 0) note(s.kind, `path${i}`, s.at, s.text, ranked); else watch[same] = { ...ranked, at: s.at, p: [0, 0], kind: s.kind, text: s.text + (/lanes? of cars/.test(s.text) ? scoredAs.get(s.at)!.replace(/(one lane|\d+ lanes) of cars( \(assumed\))?, /, '') : scoredAs.get(s.at)), level, ...(low === undefined ? {} : { low }) }
    })
    missing.open = missing.couldBe[1] + missing.couldBe[2] + missing.couldBe[3] + missing.couldBe[4]
    for (const w of watch) w.p = line.place(w.at).p
    watch.sort((a, b) => a.at - b.at)
    const steps: Step[] = [...turns.map((t) => { const p = line.place(t.at).p; return { ...t, p, ...(t.over ? { over: { from: t.over.from, to: Math.min(length, t.over.to) } } : {}), text: t.push && /push across/.test(t.text) && !/at the mapped crossing/.test(t.text) && !this.crossingNear(p) ? `${t.text}. The map shows no crossing here: use the nearest one you see` : t.text } }), { at: length, p: pts[pts.length - 1], text: 'You have arrived', turn: 'end', street: '' }]
    const why = map ? this.whyOf(gone) : undefined
    return { mode, stops, stopsAt, runs, pts, length, seconds: this.seconds(runs, this.pace()) + PUSH * (turns.filter((t) => t.push || t.walk).length - overs) + across + walked + longer, climb: profile.climb, steepest, descent, byLevel, atLeast, worst, steps, watch, missing, z0, ...(why ? { why } : {}) }
  }
  /** Getting off again and again tires riders into not doing it: pushes that lie close together become one walk, where that takes hardly longer. Changes `turns`, and gives the seconds this adds, and which pieces are walked along, on their left (1) or right (-1). By the safety critic's ruling, docs/critiques/baku-round-1.md. */
  private onePush(turns: Told[], gone: Ridden[]): { more: number; along: Map<number, 1 | -1> } {
    const along = new Map<number, 1 | -1>()
    let more = 0
    // The most that may be one, from each push on.
    for (let i = 0; i < turns.length; i++) for (let k = Math.min(turns.length - 1, i + 6); k > i; k--) {
      const list = turns.slice(i, k + 1), first = list[0], last = list[list.length - 1]
      if (!first.over || !last.over || last.over.from - first.over.from > ONE_WALK || list.some((t) => !t.over && !t.walk && t.turn !== 'on') || (first.street !== last.street && !/, then (left|right|sharp|across|to|ride)/.test(last.text) && !/^Get off and push across/.test(last.text))) continue
      const between = gone.flatMap((x) => { let m = x.to - x.from; for (const t of list) if (t.over) m -= Math.max(0, Math.min(x.to, t.over.to) - Math.max(x.from, t.over.from)); m = Math.min(m, Math.max(0, Math.min(x.to, last.over!.from) - Math.max(x.from, first.over!.to))); return m > 0 ? [{ m, name: x.edge.src.name || (x.edge.src.kind === 'path' ? 'the path' : 'the street'), ride: (this.ride(x.edge, x.dir, this.pace()) * m) / x.edge.line.length }] : [] })
      const on = between.reduce((t, x) => t + x.m / WALK - x.ride, 0), far = last.over.from - first.over.from
      if (far / WALK - far / (PUSH_METRES / PUSH) - PUSH * list.filter((t) => t.push).length > PATIENCE) continue
      const by = new Map<string, number>(); for (const x of between) by.set(x.name, (by.get(x.name) ?? 0) + x.m)
      gone.forEach((x, n) => { if (x.edge.src.kind === 'street' && x.from > first.over!.from - 1 && x.to < last.over!.to + 1 && x.to < last.over!.from + 12 && x.to - x.from > 1) along.set(n, last.turn === 'left' ? 1 : -1) })
      const names = [...by].filter(([, m]) => m > 15).map(([n]) => n), metres = Math.round(far / 10) * 10, rest = last.text.split(': the law')[0].replace(/^Get off and push( across)?( while the cars are held)?,? ?/, (_, a) => (a ? 'across ' : '')).replace(/^across then /, '')
      turns.splice(i, list.length, { at: first.at, text: `Get off and walk ${metres} m${names.length ? ` along ${names.join(' and ')}` : ''}, then ${rest}`, turn: last.turn, street: last.street, push: list.some((t) => t.push === 'yes') ? 'yes' : 'maybe', over: { from: first.over.from, to: last.over.to } })
      more += on; break
    }
    return { more, along }
  }
  /** A busy street with a bikeway of lower stress along it, which this way does not use: why not? Told only where the map shows it, by a bikeway that nothing leads onto at the one end or off at the other. */
  private whyOf(gone: Ridden[]): string | undefined {
    const g = this.city.graph, at = (o: Ridden, end: boolean) => g.nodes[end ? g.end(o.edge, o.dir) : g.start(o.edge, o.dir)]
    let best: { metres: number; text: string } | null = null
    for (let i = 0, j = 0; i < gone.length; i = Math.max(j, i + 1)) {
      const first = gone[i], own = first.edge.src
      for (j = i; j < gone.length && gone[j].edge.src.kind === 'street' && gone[j].edge.src.name === own.name && !this.beside.has(keyOf(gone[j].edge.id, gone[j].dir)) && this.stressOf(gone[j].edge, gone[j].dir).level >= 3; j++);
      if (j === i || !own.name) continue
      const part = gone.slice(i, j), metres = part[part.length - 1].to - first.from, level = Math.min(...part.map((o) => this.stressOf(o.edge, o.dir).level))
      if (metres < ASKS || (best && metres <= best.metres)) continue
      // The same bikeway, or one that carries on from it, along nearly all of it.
      let all = 0, near = 0, left = 0
      const ways = new Set<Edge>()
      for (const { edge: e, dir } of part) for (let s = 5; s < e.line.length; s += 10) {
        const q = e.line.place(s), h = dir === 1 ? q.heading : q.heading + Math.PI; all++
        const o = [...g.around(q.p, ALONG)].find((o) => { if (o.src.cls !== 'cycleway') return false; const n = o.line.nearest(q.p), cos = Math.cos(angleDiff(n.heading, h)), d: Dir = cos > 0 ? 1 : -1; return n.d < ALONG && Math.abs(cos) > 0.9 && g.bikeMay(o, d) && this.stressOf(o, d).level < level })
        if (o) { near++; ways.add(o); if (e.line.nearest(o.line.nearest(q.p).p).side * dir > 0) left++ }
      }
      if (near < all * MOST_OF) continue
      // A crossing or lights there may lead over to it, so then nothing is said.
      const reach = (p: Vec) => this.crossingNear(p) || [...ways].some((w) => [w.a, w.b].some((n) => dist(g.nodes[n], p) <= ALONG))
      const on = i === 0 || reach(at(first, false)), off = j === gone.length || reach(at(part[part.length - 1], true)), from = i ? gone[i - 1].edge.src.name : '', to = gone[j]?.edge.src.name
      if (on && off) continue
      const side = left * 2 > near ? 'left' : 'right', hardest = [...ways].map((w) => this.stressOf(w, 1)).sort((a, b) => b.level - a.level)[0]
      best = { metres, text: `A lower-stress bikeway (${stressName(hardest)}) runs along ${own.name}, on the ${side}, but the map shows no way ${off ? `onto it ${from ? `from ${from}` : 'where this route comes to the street'}` : `off it ${to ? `at ${to}` : 'where this route leaves the street'}`}` }
    }
    return best?.text
  }
  /** Does the map show lights or a crossing here? */
  private crossingNear(p: Vec): boolean {
    const { graph: g, data } = this.city, near = (q: Vec) => dist(p, q) < CROSSING
    return data.crosswalks.some(near) || g.junctions.some((j) => j.signal && near(j.p)) || [...g.around(p, CROSSING)].some((e) => e.src.crosses && e.line.nearest(p).d < CROSSING)
  }
  /** Where the line crosses rails, and whether it does so near a right angle. */
  private railCrossings(pts: Vec[], tell: (at: number, square: boolean, street: string) => void) {
    const hits: { at: number; sharp: number; p: Vec }[] = []
    let s = 0
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy)
      if (L > 0.01) for (const [c, d] of this.rails.near(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]))) {
        const ex = d[0] - c[0], ey = d[1] - c[1], cross = dx * ey - dy * ex, M = Math.hypot(ex, ey)
        if (Math.abs(cross) < 1e-9) continue
        const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / cross, u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / cross
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1) hits.push({ at: s + t * L, sharp: Math.abs(cross) / (L * M), p: [a[0] + dx * t, a[1] + dy * t] })
      }
      s += L
    }
    hits.sort((a, b) => a.at - b.at)
    for (let i = 0; i < hits.length;) {
      let j = i + 1, sharp = Math.min(1, hits[i].sharp) // always past this one, whatever the numbers are
      while (j < hits.length && hits[j].at - hits[i].at < 40) sharp = Math.min(sharp, hits[j++].sharp)
      const on = [...this.city.graph.around(hits[i].p, 8)].find((e) => this.tracked.has(e.id) && e.src.name)
      tell(hits[i].at, sharp > 0.85, on ? ` on ${on.src.name}` : ''); i = j
    }
  }
}
/** Metres within which two points are one. */
const SAME = 1e-9
/** The line a rider follows, drawn piece by piece. */
class Drawing {
  readonly pts: Vec[] = []
  length = 0
  /** Points before this one stay: a rider may turn back at a stop or after pushing over to the other side, and nowhere else. */
  fixed = 0
  private graph: LaneGraph
  constructor(graph: LaneGraph) { this.graph = graph }
  hold() { this.fixed = Math.max(0, this.pts.length - 1) }
  add(more: Vec[]) {
    const { pts } = this
    for (const p of more) {
      // Two equal points give a piece without a direction, and whoever asks for one divides by zero: a stop, or a place where a recorded ride turned round, can be both the end of one piece and the start of the next.
      if (pts.length && dist(pts[pts.length - 1], p) < SAME) continue
      // Pieces of street that overlap inside a junction would make the line double back on itself.
      while (pts.length - 1 > this.fixed && pts.length > 1 && doublesBack(pts[pts.length - 2], pts[pts.length - 1], p)) { const q = pts.pop()!, o = pts[pts.length - 1]; this.length -= Math.hypot(q[0] - o[0], q[1] - o[1]) }
      const q = pts[pts.length - 1]
      if (q) this.length += Math.hypot(p[0] - q[0], p[1] - q[1])
      pts.push(p)
    }
  }
  /** Where the riding place of a run begins and ends on its street, clear of the junctions. */
  ends(r: Run): [number, number] { const e = this.graph.edges[r.edge], lo = Math.min(r.s0, r.s1), hi = Math.max(r.s0, r.s1); return [Math.max(lo, Math.min(e.trimA, hi)), Math.min(hi, Math.max(e.line.length - e.trimB, lo))] }
  /** `at`: metres left of the street's line, where that is not where one rides. `foot`: one comes to it on foot, straight across. Drifting would lead along the sidewalk and into the cars parked there. */
  run(r: Run, a: number, b: number, foot: boolean, at?: number) {
    const g = this.graph, { pts } = this, e = g.edges[r.edge], side = at ?? g.rideSide(e, r.dir)
    const cut = (from: number, to: number) => { const l = e.line.offset(side, from, Math.max(to, from + 0.1), 12); return r.dir === -1 ? l.reverse() : l }
    let piece = cut(a, b)
    const corner = foot ? [] : bend(pts, piece), end = pts[pts.length - 1], next = piece[1]
    // Where the riding place shifts sideways from one street piece to the next, drift over instead of stepping across. Coming off a path in the middle of a two-way street, get out of the oncoming lane first.
    if (end && !foot && !corner.length && Math.abs((piece[0][0] - end[0]) * (next[1] - piece[0][1]) - (piece[0][1] - end[1]) * (next[0] - piece[0][0])) / Math.max(0.01, Math.hypot(next[0] - piece[0][0], next[1] - piece[0][1])) > 0.25) { const from = e.line.nearest(end).side, own = g.lanes(e, r.dir), against = !e.src.oneway && own.length > 0 && !own.some((l) => from > l.from - 0.2 && from < l.to + 0.2) && Math.abs(from) < e.section.left, drift = Math.min(against ? 4 : 10, (b - a) / 2); piece = r.dir === 1 ? cut(a + drift, b) : cut(a, b - drift) }
    this.add([...corner, ...piece])
  }
}
interface Hill { at: number; grade: number; /** Null: nobody knows the grade there. */ band: number | null }
const HILL = 0.08
/** Matching a track: how many earlier parts each part is tried from. */
const TRIES = 6
/** Metres within which a bikeway is one along the street, the share of the street it has to run along, and the least metres of busy street worth a word. Choices, not measured. */
const ALONG = 40, MOST_OF = 0.8, ASKS = 150
/** Metres of a way round, beyond three times the gap, that a recorded ride may be given where two parts of it have no short way between. ASSUMED. */
const ROUND_ABOUT = 1000
/** Metres to a crossing one would walk to rather than push over where one stands, and between the two halves of a street for a turn from one to the other. Both ASSUMED. */
const CROSSING = 30, LINK = 150
/** Metres from the first push to the last that may be one walk, and the seconds this may take longer than riding between them and getting off each time. The safety critic's choices, not measured, and counted as the critic did: from push to push, riding at 18 km/h. With the last push added, and at the pace of the route's own time, it was up to 46 s on 160 rides in Baku (2026-12-27). */
const ONE_WALK = 200, PATIENCE = 30
/** Metres from the edge of the road to where one walks along it. A choice. */
const KERBSIDE = 1.2
/** Metres pushed at least where the pieces of street meet with nothing between: a choice, about three lanes. */
const LANES = 10
/** Radians. Bearing left by 10 degrees or more crosses the lanes of cars that go on, within 60 degrees of straight ahead and at least 20 to the right of the rider: the safety critic's ruling, see docs/critiques/baku-round-1.md. */
const BEARS = 0.17, ONWARD = 1.05, APART_BY = 0.35
/** With a band wider than this, rise over run, no number is said for a climb. */
const VAGUE = 0.06
/** Metres before the same warning at the next junctions is worth saying again: a choice, not measured. */
const AGAIN = 150
/** Metres between two pieces beside a bikeway that still make them one stretch: the ruling's, untested. */
const APART = 50
/** Where hills are estimates: the steepest climb, by the estimate alone, and the steepest way down there may be, its band added, with the steepest `known` of each. All held over 25 m, as in `Ground.profile`. `up` and `down` are null where they do not pass 8%. */
function steepParts({ z, at }: { z: number[]; at: number[] }, hills: { from: number; to: number; known: GradeKnown }[]): { up: Hill | null; down: Hill | null; known: { steepest: number; descent: number } } {
  const known = { steepest: 0, descent: 0 }
  let up: Hill | null = null, down: Hill | null = null, most = HILL
  for (let i = 0, j = 0; i < z.length; i++) {
    while (at[i] - at[j] > 25) j++
    if (at[i] - at[j] <= 15 || z[i] === z[j]) continue
    const grade = (z[i] - z[j]) / (at[i] - at[j]), under = hills.filter((h) => h.to > at[j] && h.from < at[i]).map((h) => (h.known.how === 'unknown' ? null : h.known.how === 'estimate' ? h.known.band : 0)), band = under.includes(null) ? null : Math.max(0, ...(under as number[]))
    if (band !== null && band <= VAGUE) { known.steepest = Math.max(known.steepest, grade); known.descent = Math.max(known.descent, -grade) }
    if (grade > Math.max(HILL, up?.grade ?? 0)) up = { at: at[j], grade, band }
    if (grade < 0 && -grade + (band ?? 0) > most) { most = -grade + (band ?? 0); down = { at: at[j], grade: -grade, band } }
  }
  return { up, down, known }
}
/** Between metres (0) and seconds of calm riding (1), a second counting as 8 metres. */
const blend = (metres: number, seconds: number, calm: number) => (calm === 0 ? metres : calm === 1 ? seconds : (1 - calm) * metres + calm * 8 * seconds)
/** From here on, radians, it is a U-turn. */
const ROUND = 2.5
const doublesBack = (a: Vec, b: Vec, c: Vec) => {
  const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1], L = Math.hypot(ux, uy) * Math.hypot(vx, vy)
  return L < 1e-9 || (ux * vx + uy * vy) / L < -0.35
}
/** How far a line turns between two distances along it, radians, left positive, and where. More than half a turn keeps its side. */
function wound(pts: Vec[], from: number, to: number): { turn: number; at: number } {
  let s = 0, turn = 0, was: number | null = null
  const steps: { at: number; by: number }[] = []
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1], L = Math.hypot(dx, dy)
    if (L < 0.05) { s += L; continue }
    const h = Math.atan2(dy, dx)
    if (s + L > from && s < to) { if (was !== null) { const by = angleDiff(h, was); turn += by; steps.push({ at: s, by }) } was = h }
    s += L
  }
  let half = 0
  const mid = steps.find((x) => (half += x.by) / turn >= 0.5)
  return { turn, at: mid?.at ?? from }
}
/** What the map shows where one moves right onto a bikeway, and no more than that. `near`: it shows a way onto it here, but from another place of the street. */
function onRight(o: Onto | undefined, near: boolean): string {
  const kerb = o?.kerb === 'raised' ? 'get off, the map shows a raised kerb' : o?.kerb ? `the map shows a ${o.kerb} kerb` : 'get off if there is a kerb'
  if (!o) return `Move right onto the bikeway${near ? '' : '. The map shows no way onto it here'}: ${kerb}`
  return `Move right onto the bikeway ${o.crossing === 'street' ? 'at the mapped crossing' : o.by === 'driveway' ? 'by the mapped driveway' : 'by the mapped path'}: ${kerb}${o.reaches ? '' : '. On the map that way stops just short of the bikeway'}`
}
/** Heading of travel where a street's own stretch begins or ends, averaged over 12 m. */
function headingAt(e: Edge, dir: Dir, a: number, b: number, end: boolean): number {
  const span = Math.min(12, Math.max(1, b - a)), near = end === (dir === 1) ? b : a, far = near === b ? b - span : a + span
  const [from, to] = end ? [far, near] : [near, far], p = e.line.place(from).p, q = e.line.place(to).p
  return Math.atan2(q[1] - p[1], q[0] - p[0])
}

/** Carries a line round a corner the way a rider does: straight on, then a curve, not a cut across the kerb. */
function bend(from: Vec[], to: Vec[]): Vec[] {
  if (from.length < 2 || to.length < 2) return []
  const p = from[from.length - 1], o = from[from.length - 2], q = to[0], n = to[1], ax = p[0] - o[0], ay = p[1] - o[1], bx = n[0] - q[0], by = n[1] - q[1], cross = ax * by - ay * bx, A = Math.hypot(ax, ay), B = Math.hypot(bx, by)
  if (A < 1e-6 || B < 1e-6 || !(Math.abs(cross) >= 0.35 * A * B)) return [] // a line of no length has no direction to bend from
  const dx = q[0] - p[0], dy = q[1] - p[1], t = (dx * by - dy * bx) / cross, u = (dx * ay - dy * ax) / cross // where the two lines meet
  if (t * A < 0.5 || t * A > 40 || -u * B < 0.5 || -u * B > 40) return []
  const c: Vec = [p[0] + ax * t, p[1] + ay * t]
  return [0.17, 0.33, 0.5, 0.67, 0.83].map((k): Vec => [(1 - k) ** 2 * p[0] + 2 * k * (1 - k) * c[0] + k * k * q[0], (1 - k) ** 2 * p[1] + 2 * k * (1 - k) * c[1] + k * k * q[1]])
}
/** Streets with streetcar rails running along them within the roadway. */
function trackStreets(city: City): Set<number> {
  const out = new Set<number>()
  for (const track of city.streets.tracks) for (let i = 1; i < track.length; i++) {
    const [a, b] = [track[i - 1], track[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.atan2(b[1] - a[1], b[0] - a[0])
    for (let s = 0; s < L; s += 10) {
      const p: Vec = [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L]
      for (const e of city.graph.near(p[0], p[1], p[0], p[1])) { const q = e.line.nearest(p); if (q.d < e.section.left && Math.abs(Math.cos(q.heading - h)) > 0.9 && q.s > 2 && q.s < e.line.length - 2) out.add(e.id) }
    }
  }
  return out
}
function heapPush(h: [number, number][], x: [number, number]) {
  h.push(x)
  for (let i = h.length - 1; i > 0;) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p }
}
function heapPop(h: [number, number][]) {
  const top = h[0], end = h.pop()!
  if (h.length) { h[0] = end; for (let i = 0; ;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m } }
  return top
}
