// Cars, buses and other cyclists near the rider. Kinematic, seeded, fixed step. Volumes are ASSUMED: the city publishes no turning counts here.
// Cars follow the one ahead (IDM), stop for signals and stop signs, wait their turn, and leave a rider room when they pass.
import type { Vec } from '../geo/coords.ts'
import { angleDiff, clamp, dist, Line, type Place } from '../geo/polyline.ts'
import { type Rng, rng } from '../geo/random.ts'
import type { Approach, Dir, Edge, Junction, LaneGraph } from '../world/graph.ts'
import { apart, type Ground } from '../world/ground.ts'
import { corner, exits, type Mouth, type Mouths, mouthsOf, noLight } from '../world/mouths.ts'
import { walksOf } from '../world/walks.ts'
import { Bag, type Coming, FADE, gapTo, Lists, People } from './people.ts'
import { held, light, TIMING } from './signals.ts'
import { type Town, townOf } from './town.ts'

export type Kind = 'car' | 'van' | 'bus' | 'bike'
/** Who asks where they may go: some streets take buses and no cars. */
type Who = 'bike' | 'bus' | 'car'
const whoIs = (kind: Kind): Who => (kind === 'van' ? 'car' : kind)
interface Run { edge: Edge; dir: Dir }
interface Turn extends Run { turn: number }
/** One stretch of path: along a lane, or across a junction. */
interface Leg {
  key: string; line: Line; run: Run | null; stopAt: number; limit: number; approach: Approach | undefined; to: Turn | null
  /** Across a junction: the lanes it joins. Null for a lane. */
  before: Leg | null; after: Leg | null
  /** Who is on it now, and, for a lane, who is on the way to it and who has just left it. Filled anew each step; the lists are kept, so that a step makes no garbage. */
  here: Bag<Vehicle>; into: Bag<Vehicle>; leaving: Bag<Vehicle>; /** For a lane: who drove along it a moment ago and is a street or more further. */ gone: Bag<Vehicle>
  /** For a lane: metres left of the centre line at which it runs, once worked out. */
  mid: number; /** The left edge of the lanes going its way, seen in the direction of travel. */ edge: number
  /** For a lane: how far to the left and right of it a car may go without leaving the road or meeting a parked one. */
  free: [number, number] | null
  /** For a way across: whether it touches others, once worked out. */
  clash: Map<Leg, boolean> | null
}
const newLeg = (key: string, line: Line, run: Run | null, rest: Pick<Leg, 'stopAt' | 'limit' | 'approach' | 'to' | 'before' | 'after'>): Leg => ({ key, line, run, stopAt: rest.stopAt, limit: rest.limit, approach: rest.approach, to: rest.to, before: rest.before, after: rest.after, here: new Bag(), into: new Bag(), leaving: new Bag(), gone: new Bag(), mid: NaN, edge: NaN, free: null, clash: null })
export interface Vehicle {
  id: number; kind: Kind; len: number; width: number; tint: number; bold: number
  leg: Leg; next: Leg | null; s: number; v: number; lat: number; latGoal: number
  waited: number; arrived: number; cleared: boolean; stuck: number
  /** Until this time, creep past people who are standing still: two cannot wait for each other for ever. */
  creep: number
  /** Seconds stopped because of someone on a bike, not a light or a queue. */
  held: number; byRider: boolean
  p: Vec; heading: number; was: Vec; wasHeading: number; braking: boolean; blink: -1 | 0 | 1; passing: boolean
  /** Height, in a city with bridges: someone below one is not in the way of someone on it. */
  z?: number
  /** 1 is fully there. `going` is on the way out. */
  fade: number; going: boolean
  /** At a junction without signs: when it last let a turn go by, so that the next in line goes instead, and when that was for want of room beyond or for people walking. */
  balked?: number; full?: number
  /** Seconds it has been kept waiting by the player, when it last used the horn, and how far to the side (left is more than 0) it drives to get round them. */
  vexed?: number; honked?: number; round?: number
  /** The lanes and ways across just behind it, the last one first. */
  past?: readonly Leg[]
  /** The crosswalks it is over or will come to. Found anew each step. */
  meets?: Meet[]
}
/** A crosswalk on a vehicle's way: `to` from its front to the near side, `at` where its path crosses. */
interface Meet extends Coming { key: string; at: Vec; half: number; entry: boolean; lit: boolean }
export interface Rider { p: Vec; heading: number; v: number; z?: number; /** Off the bike and pushing it: drivers treat them as a person on foot, where the city's setting `crossHeld` is on. */ walking?: boolean }
/** The next stretch of road that a rider crosses at lights, from a bikeway or pushing the bike. The map gives such a crossing no light, so what counts is whether the cars it crosses are held: the light is that of their street, never the rider's own. */
export interface Crossing {
  id: string
  /** The cars have red, and nobody is still driving over. `left`: for how many seconds more. `need`: how many this rider needs to be over, from where they are. Go only if there is time enough. */
  held: boolean; left: number; need: number
  /** Some of the cars crossed have green or yellow now. Neither this nor `held`: they have red, and some are still coming through. */
  green: boolean
  /** These cars are never all held, and none of them is near: the only moment there is to go. They wait for whoever is on the road. */
  gap: boolean
  street: string; lanes: number
  /** Metres to the place to wait. `on`: on the road already. */
  to: number; on: boolean
  /** Another road close behind it, where one has to wait again: `room` metres to stand between the two, `to` metres to the place to wait. Null where both can be crossed in one go. */
  next: { street: string; lanes: number; room: number; to: number } | null
}

export const SIZE: Record<Kind, [number, number]> = { car: [4.6, 1.8], van: [5.5, 2], bus: [12, 2.55], bike: [1.8, 0.6] }
/** How busy each class of street is, for each metre of lane. ASSUMED in every city: no count by class of street was found for San Francisco, Saskatoon or Baku. */
const BUSY: Record<string, number> = { trunk: 7, primary: 6, secondary: 5, tertiary: 3, residential: 1, unclassified: 1, living_street: 0.2, service: 0.05 }
/** Inside a walled old town, whatever the class. That most vehicles may not drive into Baku's is from the ministry of culture's page (docs/research/07-baku-data.md, answer 7); how few are left is ASSUMED. */
const WALLED = 0.01
/** Traffic on a street that takes buses and taxis but no private cars. Taxis are few, and are left out. */
const BUSES_ONLY = 0.6
const KEEP = 290
/** No vehicle appears nearer to the rider than this, metres, and none nearer than this goes without fading. */
export const NEAR = 130
/** A vehicle stuck this long, in seconds, is taken away. Longer than the longest red. */
const GIVE_UP = 90
/** Clear space a passing driver leaves beside a cyclist. California requires at least three feet (0.9 m). */
export const PASS_GAP = 1.2
// Junctions where nobody knows who must stop, in a city whose map cannot tell "no sign" from "not mapped". All four numbers are ASSUMED: no source was found for them.
/** Drivers come up to the line of such a junction at this speed, m/s, some a little faster than others, braking this hard, m/s2. From there an emergency stop still ends short of the crossing street. */
export const EASE = { line: 6, brake: 1.5 }
/** Seconds between two arrivals that nobody can tell apart. Then the one from the right goes first (Law on Road Traffic 517-IQ, Article 77, part III). */
export const TOGETHER = 1
/** Whoever has to give way goes if nobody is nearer than this, seconds: the same as at signs elsewhere. The longer a driver stands, the shorter a gap will do, down to the second number. */
const GAP = 5, SHORT_GAP = 3
/** How a slow rider gets over a street: seconds to set off, then metres a second, riding and pushing the bike. ASSUMED. */
export const SLOW = { start: 2, ride: 2, walk: 1.2 }
/** Someone who stands in the road for longer than this, seconds, is waving the drivers on. ASSUMED. */
const WAVE = 20
/** Two roads of a junction less far apart than this, metres, are one crossing with a wait in the middle. ASSUMED. */
const PART = 12
/** Is there no moment at which all these cars are held? Then every phase of the lights sends some of them. */
export const unheld = (m: Mouth) => m.groups.length >= m.junction.groups
/** Cars wait for whoever is this near to the middle of their path, metres: no gap is left between two lanes that are crossed in one go. */
const WIDE = 2.6
/** How many of those in a roundabout take the next way out. ASSUMED. */
const LEAVE = 0.4
/** Seconds at the line, about a whole turn of the lights, after which others let someone go first. ASSUMED. */
const PATIENCE = 50
/** As far as a driver looks over streets shorter than this, metres. ASSUMED. */
const SHORT = 60
/** Seconds at the line after which somebody on a bike no longer waits for a gap to turn left. ASSUMED. */
const TIRED = 40
/** Two arms that meet at more than this angle, in radians, face each other. */
const OPPOSITE = 2.6

/** Somebody used the horn at the player: where, when, and for how long they leaned on it. */
export interface Honk { id: number; t: number; p: Vec; long: boolean; kind: Kind }
/** Seconds a driver waits behind somebody who stands in the road before driving round them, and the room they then leave, at walking pace. ASSUMED. */
const ROUND = 5, SQUEEZE = 0.45
type Wheeled = Rider & { self?: Vehicle }
/** Answers of `lookahead` and of a glance along a line are written here: use one before asking for the next. */
const LOOK: Place = { p: [0, 0], heading: 0 }, GLANCE: Place = { p: [0, 0], heading: 0 }
const NOBODY: readonly never[] = []

const ahead = (rider: Rider, p: Vec) => Math.abs(angleDiff(Math.atan2(p[1] - rider.p[1], p[0] - rider.p[0]), rider.heading)) < 0.8
export class Traffic {
  readonly vehicles: Vehicle[] = []
  time = 0
  private graph: LaneGraph
  private chance: Rng
  private ids = 0
  private legs = new Map<string, Leg>()
  private exits = new Map<string, Turn[]>()
  /** Lanes and ways across with somebody in one of their lists. */
  private used: Leg[] = []
  private before: Leg[] = []
  private inside = new Lists<number, Vehicle>()
  private starts: { run: Run; weight: number }[] = []
  /** Those of them where a bike may ride. */
  private bikeStarts: { run: Run; weight: number }[] = []
  private startsAt: Vec = [Infinity, Infinity]
  private crosswalks = new Map<Leg, ReturnType<ReturnType<typeof walksOf>['over']>>()
  /** Records used again each step: crosswalks met, the same by crosswalk, everyone on a bike, and what each vehicle decides. */
  private spare: Meet[] = []
  private spent = 0
  private byCrossing = new Lists<string, Coming>()
  private riders: Wheeled[] = []
  private spareRiders: Wheeled[] = []
  private readonly alone: Wheeled[] = []
  private accel: number[] = []
  /** Who leans out of their lane to pass somebody. */
  private leaners: Vehicle[] = []
  private readonly lead = { gap: 0, v: 0 }
  /** The map cannot tell "no sign" from "not mapped" here. All below is only used in such a city. */
  private readonly silent: boolean
  /** The law here: of two who arrive together, the one from the right goes first. */
  private readonly rightFirst: boolean
  /** Junctions where nobody knows who must stop, and the ways into them that call for slowing down. */
  private readonly open = new Set<number>()
  /** Junctions with lights, in such a city. */
  private lit = new Set<number>()
  private readonly ease = new Set<Approach>()
  /** Who is at the front of each lane into such a junction, in the order they go. */
  private order = new Map<number, Vehicle[]>()
  /** Vehicles that have left it, with their tail still inside. */
  private tails = new Map<number, Vehicle[]>()
  /** Everyone in the lanes into it. */
  private close = new Map<number, Vehicle[]>()
  /** Vehicles that have yet to pass the junction before, on their way to this one: too close to leave out, too early to know where they turn. */
  private next = new Map<number, { v: Vehicle; ap: Approach; eta: number }[]>()
  private closest = new Map<string, number>()
  /** Where the rider is: inside such junctions, or on the way into them. `at` is when they got there, or will. */
  private me: { inside: Set<number>; arms: { ap: Approach; at: number; eta: number }[] } = { inside: new Set(), arms: [] }
  /** Since when: at the line of an arm, by its street and direction, and standing at all. */
  private stood = new Map<string, number>()
  /** Where bikes cross cars at lights without a light of their own, the arms whose cars wait for somebody on the road, and the last such junction the rider came to by bikeway or is pushing the bike at. */
  private readonly mouths: Mouths
  private road = new Set<Approach>()
  /** The junctions with lights close to where the rider was a moment ago. */
  private litNear: Junction[] = []
  private litFrom: Vec = [Infinity, Infinity]
  private readonly onFoot: boolean
  private came = -1
  private overs = new Map<string, { list: Mouth[]; tail: number }>()
  private player: Rider = { p: [Infinity, Infinity], heading: 0, v: 0 }
  /** How many there should be. These may change during a ride; the streets then fill or empty out of sight. */
  cars: number
  bikes: number
  readonly people: People
  /** Horns of the last second and a half, for the sound. */
  readonly honks: Honk[] = []
  private readonly town: Town

  private ground: Ground | null
  constructor(graph: LaneGraph, seed: number, cars: number, bikes: number, people = 0, ground?: Ground) { this.town = townOf(graph.rules.id); this.ground = ground?.decks.size ? ground : null; this.graph = graph; this.chance = rng(seed); this.cars = cars; this.bikes = bikes; this.people = new People(graph, seed, people, this.ground)
    this.mouths = mouthsOf(graph); this.onFoot = !!graph.rules.crossHeld; this.silent = graph.rules.facts?.signs.silence === 'unknown'; this.rightFirst = !!graph.rules.law?.rules.rightFirst
    if (this.silent) for (const j of graph.junctions) if (j.signal && j.approaches.length > 2) this.lit.add(j.id)
    if (this.silent) for (const j of graph.junctions) if (j.approaches.length > 2 && j.approaches.some((a) => a.unsure)) {
      this.open.add(j.id)
      const comes = (a: Approach) => this.level(a) > 0 && (graph.carMay(graph.edges[a.edge], a.dir) || graph.bikeMay(graph.edges[a.edge], a.dir))
      for (const a of j.approaches) if (a.control !== 'stop' && this.level(a) < 2 && j.approaches.some((b) => b !== a && comes(b) && Math.abs(angleDiff(b.heading, a.heading)) < OPPOSITE)) this.ease.add(a)
    }
  }

  // ---------- Paths
  private side(run: Run, bike: boolean, lane: number, bus = false): number {
    if (bike) return this.graph.rideSide(run.edge, run.dir)
    const lanes = this.graph.lanes(run.edge, run.dir, bus ? 'bus' : 'drive'), l = lanes[clamp(lane, 0, lanes.length - 1)]
    return l ? (l.from + l.to) / 2 : 0
  }
  /** Metres left of the centre line at which this lane runs. */
  private middle(leg: Leg) { if (Number.isNaN(leg.mid)) leg.mid = this.side(leg.run!, false, Number(leg.key.split(':')[2]), leg.key[0] === 'u'); return leg.mid }
  private leftEdge(leg: Leg) { if (Number.isNaN(leg.edge)) { const { edge, dir } = leg.run!; leg.edge = Math.max(...this.graph.lanes(edge, dir).map((l) => (dir === 1 ? l.to : -l.from))) } return leg.edge }
  /** The lane for buses only on the right of travel, by its number, or -1. Cars never get one: they drive in `drive` strips. */
  private busLane(run: Run) { const n = this.silent ? this.graph.lanes(run.edge, run.dir, 'bus').length : 0; return n && run.dir === -1 ? 0 : n - 1 }
  /** Is this the lane furthest to the right, or a bus lane? */
  private atKerb(leg: Leg) { const { edge, dir } = leg.run!; return leg.key[0] === 'u' || Number(leg.key.split(':')[2]) === (dir === 1 ? this.graph.lanes(edge, dir).length - 1 : 0) }
  private shares(run: Run) { return this.graph.carMay(run.edge, run.dir) && !this.graph.lanes(run.edge, run.dir, 'bike').length }
  /** Lanes counted from the kerb on the right of travel. */
  private laneFor(run: Run, turn: number, from: Leg, bend: number): number {
    const lanes = this.graph.lanes(run.edge, run.dir), n = lanes.length // strips run left to right in the a-to-b direction
    if (from.key[0] === 'u') return run.dir === 1 ? n - 1 : 0 // out of a bus lane: the lane nearest to it
    if (this.silent) { // side by side through the junction, so that no two paths out of one street cross
      const m = this.graph.lanes(from.run!.edge, from.run!.dir).length, was = Number(from.key.split(':')[2]), k = from.run!.dir === 1 ? m - 1 - was : was
      const to = bend < -0.6 ? Math.min(k, n - 1) : bend > 0.6 ? Math.max(0, n - m + k) : k < m - 1 ? Math.min(k, n - 1) : Math.min(n - 1, k + Math.floor(this.chance() * Math.max(1, n - k)))
      return run.dir === 1 ? n - 1 - to : to
    }
    if (Math.abs(bend) < 0.5 && this.graph.lanes(from.run!.edge, from.run!.dir).length === n && from.run!.dir === run.dir) return Number(from.key.split(':')[2]) // going straight keeps the lane
    const fromRight = turn < -0.6 ? 0 : turn > 0.6 ? n - 1 : Math.floor(this.chance() * n)
    return run.dir === 1 ? n - 1 - fromRight : fromRight
  }
  private lane(run: Run, bike: boolean, lane: number, bus = false): Leg {
    if (bike && this.shares(run)) { bike = false; lane = run.dir === 1 ? this.graph.lanes(run.edge, run.dir).length - 1 : 0 } // no bike lane: ride in the right-hand lane
    const key = `${bike ? 'b' : bus ? 'u' : 'c'}${run.edge.id}:${run.dir}:${bike ? 0 : lane}`
    let leg = this.legs.get(key)
    if (!leg) {
      const { edge, dir } = run, side = this.side(run, bike, lane, bus), pts = edge.line.offset(side, edge.trimA, Math.max(edge.trimA + 0.5, edge.line.length - edge.trimB))
      if (dir === -1) pts.reverse()
      const line = new Line(pts), approach = this.graph.approachOf(edge.id, dir), j = approach && this.graph.junctions[approach.junction]
      const back = j && j.approaches.length > 2 ? (j.marked ? 4.6 : 1.6) : 0
      leg = newLeg(key, line, run, { stopAt: Math.max(0.2, line.length - (bike ? back : this.clearLine(line, back, approach))), limit: ((edge.speed?.mph ?? this.graph.rules.speed) * 0.447) * (edge.src.cls === 'service' ? 0.5 : 1), approach, to: null, before: null, after: null })
      if (this.round(edge)) leg.limit = Math.min(leg.limit, clamp(Math.sqrt(2.2 * (line.length / Math.max(0.05, Math.abs(angleDiff(line.place(line.length).heading, line.place(0).heading))))), 4, 14)) // as in any bend
      this.legs.set(key, leg)
    }
    return leg
  }
  /** Metres before the end of a lane at which to wait. Where streets meet at a sharp angle, that is before the lanes of the other one begin to overlap this one. */
  private clearLine(line: Line, back: number, ap: Approach | undefined): number {
    if (ap && this.mouths.at.length && this.graph.junctions[ap.junction].signal && this.graph.edges[ap.edge].src.kind === 'street') back = Math.max(back, this.mouths.back(this.graph.junctions[ap.junction], line))
    if (!ap || !this.open.has(ap.junction) || this.round(this.graph.edges[ap.edge])) return back
    const others: Line[] = []
    for (const o of this.graph.junctions[ap.junction].approaches) if (o.edge !== ap.edge) { const e = this.graph.edges[o.edge]; for (const l of this.graph.lanes(e, 1).concat(e.src.oneway ? [] : this.graph.lanes(e, -1))) others.push(new Line(e.line.offset((l.from + l.to) / 2, e.trimA, Math.max(e.trimA + 0.5, e.line.length - e.trimB)))) }
    for (let d = back; d < Math.min(20, line.length * 0.5); d += 0.5) { const p = line.place(line.length - d).p; if (!others.some((l) => l.nearest(p).d < 2.3)) return d }
    return back
  }
  private link(from: Leg, to: Leg, turn: Turn): Leg {
    const key = `${from.key}>${to.key}`
    let leg = this.legs.get(key)
    if (!leg) {
      const a = from.line.place(from.line.length), b = to.line.place(0), d = dist(a.p, b.p), bend = Math.abs(angleDiff(b.heading, a.heading))
      const line = new Line(corner(a, b))
      leg = newLeg(key, line, null, { stopAt: Infinity, limit: bend < 0.35 ? Math.min(from.limit, to.limit) : clamp(Math.sqrt(2.2 * (d / Math.max(0.5, bend))), 2.8, 8), approach: from.approach, to: turn, before: from, after: to })
      this.legs.set(key, leg)
    }
    return leg
  }
  /** Where a vehicle can go at the end of a street, looking through the short pieces inside a junction. */
  private exitsOf(run: Run, who: Who): Turn[] {
    const key = `${who}${run.edge.id}:${run.dir}`, bike = who === 'bike'
    let out = this.exits.get(key)
    if (out) return out
    const g = this.graph
    out = exits(g, run.edge, run.dir, (e, d) => (bike ? g.bikeMay(e, d) : who === 'bus' ? g.carMay(e, d) : g.privateMay(e, d)), bike)
    if (bike && this.mouths.at.length) out = out.filter((t) => !this.never(run, t))
    this.exits.set(key, out)
    return out
  }
  private choose(run: Run, who: Who, lane?: number, bus = false): Turn | null {
    const bike = who === 'bike'
    let all = this.exitsOf(run, who)
    if (!all.length) return null
    const n = this.graph.lanes(run.edge, run.dir).length
    if (bus) { const fits = all.filter((t) => t.turn < 0.5); if (fits.length) all = fits } // no left turn from a bus lane on the right
    else if (lane !== undefined && n > 1) { // turn right only from the right lane, left only from the left one
      const fromRight = run.dir === 1 ? n - 1 - lane : lane, fits = all.filter((t) => Math.abs(t.turn) < 0.5 || (t.turn < 0 ? fromRight === 0 : fromRight === n - 1))
      if (fits.length) all = fits
    }
    // Where the street splits, each lane has its own way on, or the paths of two lanes would cross. Shared out evenly, ASSUMED.
    const on = !bike && lane !== undefined && this.silent ? all.filter((t) => Math.abs(t.turn) < 0.5).sort((a, b) => a.turn - b.turn) : []
    if (on.length > 1 && n > 1) { const own = on[Math.min(on.length - 1, Math.floor(((run.dir === 1 ? n - 1 - lane! : lane!) * on.length) / n))]; all = all.filter((t) => t === own || !on.includes(t)) }
    // Nobody drives into a dead end or off the map if there is another way.
    const open = all.filter((t) => this.exitsOf(t, who).length)
    if (open.length) all = open
    if (this.round(run.edge)) { // nobody drives round and round
      const off = all.filter((t) => !this.round(t.edge))
      if (off.length && off.length < all.length) all = this.chance() < LEAVE ? off : all.filter((t) => this.round(t.edge))
    }
    const weigh = (t: Turn) => (Math.abs(t.turn) < 0.5 ? 6 : 1.3) * (!bike && this.gate(t) ? WALLED : 0.15 + (bike ? (this.graph.bike(t.edge, t.dir) ? 4 : 0.6) : this.busy(t.edge)))
    let r = this.chance() * all.reduce((s, t) => s + weigh(t), 0)
    for (const t of all) { r -= weigh(t); if (r <= 0) return t }
    return all[all.length - 1]
  }
  /** Inside a walled old town, or on a street that leads nowhere else. */
  private gate(run: Run) { if (!this.silent || run.edge.src.walled) return !!run.edge.src.walled; const on = this.exitsOf(run, 'car'); return on.length > 0 && on.every((t) => t.edge.src.walled) }
  private busy(e: Edge) { return BUSY[this.silent ? e.src.cls.replace('_link', '') : e.src.cls] ?? 1 }
  /** Plans the way out of the current lane: which street, and which of its lanes suits the turn after that. */
  private plan(v: Vehicle) {
    const run = v.leg.run!, who = whoIs(v.kind), bike = who === 'bike', turn = v.leg.approach || this.exitsOf(run, who).length ? this.choose(run, who, bike ? undefined : Number(v.leg.key.split(':')[2]), v.leg.key[0] === 'u') : null
    if (!turn) { v.next = null; v.blink = 0; return }
    const after = this.choose(turn, who), own = who === 'bus' && !((after?.turn ?? 0) > 0.6) && this.atKerb(v.leg) ? this.busLane(turn) : -1
    v.next = this.link(v.leg, own >= 0 ? this.lane(turn, false, own, true) : this.lane(turn, bike, bike ? 0 : this.laneFor(turn, after?.turn ?? 0, v.leg, turn.turn)), turn)
    v.blink = turn.turn > 0.6 ? 1 : turn.turn < -0.6 ? -1 : 0
  }

  // ---------- Comings and goings
  private refreshStarts(at: Vec) {
    if (dist(at, this.startsAt) < 40) return
    this.startsAt = [at[0], at[1]]; this.starts = []
    for (const e of this.graph.near(at[0] - KEEP, at[1] - KEEP, at[0] + KEEP, at[1] + KEEP)) for (const dir of [1, -1] as Dir[]) {
      const L = e.line.length - e.trimA - e.trimB
      if (!e.inner && L > 25 && this.graph.carMay(e, dir)) this.starts.push({ run: { edge: e, dir }, weight: L * (this.gate({ edge: e, dir }) ? WALLED : e.src.noCars ? BUSES_ONLY : this.busy(e)) * this.graph.lanes(e, dir).length })
    }
    this.bikeStarts = this.starts.filter((s) => this.graph.bikeMay(s.run.edge, s.run.dir))
  }
  private spawn(rider: Rider, bike: boolean, minimum: number, seen: (p: Vec) => boolean) {
    const pool = bike ? this.bikeStarts : this.starts
    const weigh = (s: (typeof pool)[number]) => (bike ? s.run.edge.line.length * (this.graph.bike(s.run.edge, s.run.dir) ? 6 : 0.4) : s.weight)
    let r = this.chance() * pool.reduce((sum, x) => sum + weigh(x), 0)
    const pick = pool.find((x) => (r -= weigh(x)) <= 0)
    if (!pick) return
    const kindRoll = this.chance(), big = this.busy(pick.run.edge) >= 3
    const kind: Kind = bike ? 'bike' : pick.run.edge.src.noCars || (big && kindRoll < this.town.buses) ? 'bus' : kindRoll < this.town.vans ? 'van' : 'car'
    const lanes = this.graph.lanes(pick.run.edge, pick.run.dir).length, n = bike ? 0 : Math.floor(this.chance() * lanes)
    const own = kind === 'bus' ? this.busLane(pick.run) : -1, leg = own >= 0 ? this.lane(pick.run, false, own, true) : this.lane(pick.run, bike, n), [len, width] = SIZE[kind], s = len + this.chance() * Math.max(0, leg.stopAt - len - 6), at = leg.line.place(s)
    const d = dist(at.p, rider.p)
    if (d > KEEP - 10 || d < minimum || (d < 220 && seen(at.p))) return
    if (leg.here.list.some((o) => Math.abs(o.s - s) < (o.len + len) / 2 + 7 + (this.silent ? Math.max(0, o.s < s ? o.v * 1.5 : leg.limit - o.v) : 0))) return
    if (this.silent && this.vehicles.some((o) => gapTo(at.p, o.p, o.heading, o.len, o.width) < len / 2 + 6)) return // nor into someone who leans out to pass
    const v: Vehicle = {
      id: ++this.ids, kind, len, width, tint: this.chance(), bold: 0.85 + this.chance() * 0.25, leg, next: null, s, v: leg.limit * (bike ? 0.4 : 0.7), lat: 0, latGoal: 0,
      waited: 0, arrived: 0, cleared: false, stuck: 0, creep: -1, held: 0, byRider: false, p: at.p, heading: at.heading, was: at.p, wasHeading: at.heading, braking: false, blink: 0, passing: false, fade: 1, going: false,
      vexed: 0, honked: -99, round: undefined, balked: undefined, full: undefined, past: NOBODY, meets: [], ...(this.ground ? { z: this.ground.on(pick.run.edge.id, at.p) } : {}),
    }
    this.plan(v)
    if (this.silent && !bike) v.v = Math.min(v.v, this.easing(v, leg.limit))
    this.vehicles.push(v)
    this.on(leg, leg.here, v)
  }
  /** Fills the streets at the start of a ride, or after a jump. */
  fill(rider: Rider) {
    this.vehicles.length = 0; this.honks.length = 0; this.empty(); this.seal(); this.inside.clear(); this.inside.seal(); this.startsAt = [Infinity, Infinity]
    this.refreshStarts(rider.p)
    for (let i = 0; i < this.cars * 4 && this.vehicles.length < this.cars; i++) this.spawn(rider, false, 28, () => false)
    for (let i = 0; i < this.bikes * 6 && this.vehicles.length < this.cars + this.bikes; i++) this.spawn(rider, true, 28, () => false)
    this.people.fill(rider)
  }

  /** Changes how full the streets are, at once, also while the ride is paused. The farthest go first; new ones come in where the rider is not looking. */
  setLevel(cars: number, bikes: number, people: number, rider: Rider) {
    this.cars = cars; this.bikes = bikes
    this.thin(rider, false, cars); this.thin(rider, true, bikes)
    this.empty()
    for (const v of this.vehicles) this.on(v.leg, v.leg.here, v)
    this.seal()
    this.refreshStarts(rider.p)
    for (let i = 0; i < cars * 4 && this.count(false) < cars; i++) this.spawn(rider, false, NEAR, (p) => ahead(rider, p))
    for (let i = 0; i < bikes * 6 && this.count(true) < bikes; i++) this.spawn(rider, true, NEAR, (p) => ahead(rider, p))
    this.people.setLevel(people, rider)
  }
  /** Lets whoever is leaving fade, and takes away whoever has. Part of every step, and all that happens while paused. */
  fade(dt: number, rider: Rider) {
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i], d = dist(v.p, rider.p)
      if (v.going) v.fade = Math.max(0, v.fade - dt / FADE)
      if (d > KEEP + 30 || (v.going && (d > NEAR || v.fade === 0))) this.vehicles.splice(i, 1)
    }
    this.people.fade(dt, rider)
  }

  /** Someone is still coming or going, also while paused. */
  get fading() { return this.vehicles.some((v) => v.going) || this.people.list.some((w) => w.going || w.fade < 1) }

  /** A copy of the traffic for rewinding after a crash. */
  save() { return { time: this.time, vehicles: this.vehicles.map((v) => ({ ...v, meets: undefined })), people: this.people.save(), ...(this.silent || this.onFoot ? { stood: [...this.stood], came: this.came } : {}) } }
  restore(was: ReturnType<Traffic['save']>) { this.honks.length = 0; this.time = was.time; this.vehicles.splice(0, this.vehicles.length, ...was.vehicles.map((v) => ({ ...v, meets: undefined }))); this.people.restore(was.people); this.stood = new Map(was.stood); this.came = was.came ?? -1 }

  remove(id: number) { const i = this.vehicles.findIndex((v) => v.id === id); if (i >= 0) this.vehicles.splice(i, 1) }

  // ---------- One step
  step(dt: number, rider: Rider) {
    this.time += dt
    while (this.honks.length && this.honks[0].t < this.time - 1.5) this.honks.shift()
    this.refreshStarts(rider.p)
    // Two people waiting for each other: the driver finds another way. And nobody stands for ever, or at the edge of the map.
    for (const v of this.vehicles) if (v.held > 45 || (v.stuck > GIVE_UP && (dist(v.p, rider.p) > 60 || (!v.next && v.leg.run) || v.stuck > GIVE_UP + 30))) v.going = true
    this.fade(dt, rider)
    this.thin(rider, false, this.cars); this.thin(rider, true, this.bikes)
    this.empty(); this.inside.clear()
    for (const v of this.vehicles) {
      const leg = v.leg, link = leg.run ? v.next : leg
      this.on(leg, leg.here, v)
      if (link) this.on(link.after!, link.after!.into, v)
      if (!leg.run) { this.on(leg.before!, leg.before!.leaving, v); if (leg.approach) this.inside.put(leg.approach.junction, v) }
      if (v.kind !== 'bike' && v.past) for (const was of v.past) if (was.run && was !== leg.before) this.on(was, was.gone, v)
    }
    this.seal(); this.inside.seal()
    if (this.silent) { this.find(rider); this.queue() } else if (this.onFoot) this.stands(rider)
    this.cross(rider)
    const seen = (p: Vec) => ahead(rider, p)
    this.meet()
    this.people.step(dt, this.time, rider, this.coming(), this.vehicles)
    const wheels = this.count(true)
    if (this.count(false) < this.cars) this.spawn(rider, false, NEAR, seen)
    if (wheels < this.bikes) this.spawn(rider, true, NEAR, seen)

    const riders = this.riders
    let wheeled = 1
    riders[0] = this.alone[0] = rider
    for (const v of this.vehicles) if (v.kind === 'bike') {
      const r = (this.spareRiders[wheeled] ??= { p: v.p, heading: 0, v: 0 })
      r.p = v.p; r.heading = v.heading; r.v = v.v; r.z = v.z; r.self = v; riders[wheeled++] = r
    }
    if (riders.length !== wheeled) riders.length = wheeled
    for (const v of this.vehicles) { v.was = v.p; v.wasHeading = v.heading }
    const { vehicles, accel, leaners } = this
    let out = 0; for (const v of vehicles) if (v.lat >= 0.3 && v.kind !== 'bike' && v.leg.run) leaners[out++] = v
    if (leaners.length !== out) leaners.length = out
    for (let i = 0; i < vehicles.length; i++) accel[i] = this.decide(vehicles[i], riders, rider)
    for (let i = 0; i < vehicles.length; i++) this.move(vehicles[i], accel[i], dt)
  }
  private on(leg: Leg, bag: Bag<Vehicle>, v: Vehicle) { if (!leg.here.n && !leg.into.n && !leg.leaving.n && !leg.gone.n) this.used.push(leg); bag.add(v) }
  /** Starts the lists of who is where again. `seal` when everyone is in them. */
  private empty() {
    for (const l of this.used) l.here.n = l.into.n = l.leaving.n = l.gone.n = 0
    const was = this.before; this.before = this.used; this.used = was; was.length = 0
  }
  private seal() { for (const list of [this.before, this.used]) for (const l of list) { l.here.seal(); l.into.seal(); l.leaving.seal(); l.gone.seal() } }
  private count(bikes: boolean) { let n = 0; for (const v of this.vehicles) if (!v.going && (v.kind === 'bike') === bikes) n++; return n }
  /** Turned down during a ride: the farthest go first, so the ones close by mostly drive on. */
  private thin(rider: Rider, bikes: boolean, want: number) {
    const over = this.count(bikes) - want
    if (over <= 0) return
    const far = this.vehicles.filter((v) => !v.going && (v.kind === 'bike') === bikes).map((v) => ({ v, d: dist(v.p, rider.p) })).sort((a, b) => b.d - a.d || a.v.id - b.v.id).slice(0, over)
    for (const { v } of far) v.going = true
    const gone = new Set(far.filter((x) => x.d > NEAR).map((x) => x.v))
    if (gone.size) this.vehicles.splice(0, this.vehicles.length, ...this.vehicles.filter((v) => !gone.has(v)))
  }

  // ---------- People on foot
  /** Finds the crosswalks each vehicle is over or will come to. */
  private meet() {
    this.spent = 0
    const none = !this.people.list.length && !this.people.want
    for (const v of this.vehicles) {
      const list = (v.meets ??= []), leg = v.leg, link = leg.run ? v.next : leg
      let n = 0
      if (!none) {
        n = this.meetOn(v, list, 0, leg, 0)
        if (link !== leg && link) n = this.meetOn(v, list, n, link, leg.line.length)
        if (link) n = this.meetOn(v, list, n, link.after!, (leg.run ? leg.line.length : 0) + link.line.length)
      }
      if (list.length !== n) list.length = n
    }
  }
  /** Adds the crosswalks on one stretch of a vehicle's way that begins `before` metres after its own to the first `n` of the list. Returns how many there are then. */
  private meetOn(v: Vehicle, list: Meet[], n: number, leg: Leg, before: number): number {
    if (before - v.s > 60) return n
    let over = this.crosswalks.get(leg)
    if (!over) this.crosswalks.set(leg, (over = walksOf(this.graph).over(leg.line)))
    next: for (const { cross, s, at, square } of over) { // a slanting path is over the crosswalk for longer
      const half = Math.min(6, (cross.half + (v.width / 2) * Math.sqrt(1 - square * square)) / Math.max(0.2, square)), to = before + s - half - v.s - v.len / 2
      if (!(to < 60 && to + 2 * half + v.len > 0)) continue
      for (let i = 0; i < n; i++) if (list[i].key === cross.key) continue next
      const m = (this.spare[this.spent] ??= { key: '', at, to: 0, half: 0, lit: false, entry: false, p: v.p, heading: 0, v: 0, len: 0, width: 0 }); this.spent++
      m.key = cross.key; m.at = at; m.to = to; m.half = half; m.lit = !!cross.signal; m.entry = leg.run !== null && before === 0; m.p = v.p; m.heading = v.heading; m.v = v.v; m.len = v.len; m.width = v.width
      list[n++] = m
    }
    return n
  }
  private coming(): Lists<string, Coming> {
    this.byCrossing.clear()
    for (const v of this.vehicles) for (const m of v.meets!) this.byCrossing.put(m.key, m)
    this.byCrossing.seal()
    return this.byCrossing
  }
  private walked(v: Vehicle, m: Meet) { const pace = Math.max(v.v, 2.5); return this.people.inWay(m.key, m.at, v.width / 2 + 0.9, Math.max(0, m.to) / pace, (m.to + 2 * m.half + v.len) / pace) }
  /** Metres from this driver's front to where the player, pushing the bike, is in the way or will be by the time they get there; null if nowhere. At a crosswalk without lights those who wait at the side count too, for a while: the same as for anyone on foot. */
  private pushed(v: Vehicle): number | null {
    const r = this.player, reach = dist(r.p, v.p)
    if (!r.walking || !this.onFoot || reach > 50 || apart(r.z, v.z)) return null
    const waits = r.v < 0.3 && this.time - (this.stood.get('still') ?? this.time) < 8 && (v.meets ?? NOBODY).some((m) => { const dx = m.at[0] - r.p[0], dy = m.at[1] - r.p[1], fore = dx * Math.cos(r.heading) + dy * Math.sin(r.heading); return !m.lit && fore > 0 && fore < 9 && Math.abs(-dx * Math.sin(r.heading) + dy * Math.cos(r.heading)) < 2 })
    const pace = r.v < 0.3 ? (waits ? SLOW.walk : 0) : Math.max(r.v, 0.8)
    // Who stands beside the way for long is letting them by: then slowly, with as much room as beside a rider who stands.
    const clear = v.width / 2 + (this.time < v.creep && r.v < 0.3 ? 0.47 : 0.9)
    for (let d = 0; d <= Math.min(45, reach + 4); d += 0.75) {
      const q = this.lookahead(v, d + v.len / 2)
      if (!q) break
      const dx = r.p[0] - q.p[0], dy = r.p[1] - q.p[1], x = dx * Math.cos(q.heading) + dy * Math.sin(q.heading), y = -dx * Math.sin(q.heading) + dy * Math.cos(q.heading), off = angleDiff(r.heading, q.heading)
      if (Math.abs(x) > 1.2 || Math.abs(off) < 0.5) continue // along the street, the same way: passed with room, like anyone on a bike
      if (Math.abs(y) < clear) return d
      const go = -Math.sign(y) * Math.sin(off) * pace, car = Math.max(v.v, 2.5) // towards this driver's path, metres a second
      if (go > 0.3 && (Math.abs(y) - clear) / go < Math.min(4, (d + v.len) / car + 0.6) && (Math.abs(y) + clear) / go > d / car - 0.3) return d
    }
    return null
  }
  /** Stop before a crosswalk while someone is in the way, and never drive at anyone. */
  private footRule(v: Vehicle, top: number): number {
    let a = 9
    const by = this.pushed(v)
    if (by !== null) a = by < 1 ? -7 : idm(v.v, top, Math.max(0.05, by - 0.6), 0, false)
    for (const m of v.meets ?? NOBODY) {
      const near = this.people.on.get(m.key)
      if (!near.length) continue
      if (m.to > -0.3 && m.to < 45 && this.walked(v, m)) a = Math.min(a, idm(v.v, top, Math.max(0.05, m.to + 1.3), 0, false))
      if (m.to < 12) for (const w of near) {
        if (dist(w.p, v.p) > v.len / 2 + 10) continue
        for (let d = 0; d <= Math.max(1.5, v.v * 1.6); d += 0.75) {
          const q = this.lookahead(v, d + v.len / 2)
          if (!q) break
          const dx = w.p[0] - q.p[0], dy = w.p[1] - q.p[1]
          if (Math.abs(dx * Math.cos(q.heading) + dy * Math.sin(q.heading)) < 0.6 && Math.abs(-dx * Math.sin(q.heading) + dy * Math.cos(q.heading)) < v.width / 2 + 0.45) { a = Math.min(a, d < 1 ? -7 : idm(v.v, top, Math.max(0.1, d), 0, false)); break }
        }
      }
    }
    return a
  }
  private decide(v: Vehicle, riders: readonly Wheeled[], player: Rider): number {
    const bike = v.kind === 'bike', want = bike ? 5.2 * v.bold : v.leg.limit * v.bold
    let top = v.next && v.leg.run ? Math.min(want, Math.sqrt(v.next.limit ** 2 + 2 * 1.4 * Math.max(0, v.leg.line.length - v.s))) : want
    const calm = this.silent && !bike ? this.easing(v, want) : Infinity
    top = Math.min(top, calm)
    let a = idm(v.v, top, Infinity, 0, bike)
    if (v.v > calm) a = Math.min(a, Math.max(-3, (calm - v.v) * 4))
    // The one ahead: on this leg, then through the junction, then on the next lane.
    if (this.leader(v)) a = Math.min(a, idm(v.v, top, this.lead.gap, this.lead.v, bike))
    // The line at the end of the street.
    // Let through, but still waiting behind the line for the queue ahead: ask again, the light may have changed.
    if (v.leg.run && v.cleared && v.v < 0.5 && v.leg.stopAt - v.s - v.len / 2 > 0) v.cleared = false
    if (v.leg.run && !v.cleared) {
      const to = v.leg.stopAt - v.s - v.len / 2 // front bumper to stop line
      if (v.next && to < 45) { if (this.mayGo(v, to)) { if (to < 1.5) v.cleared = true } else a = Math.min(a, idm(v.v, top, Math.max(0.05, to + 1.6), 0, bike)) }
    }
    // Where streets are short, the next light is close behind this one: brake for it before reaching its street.
    const link = v.leg.run ? v.next : v.leg
    if (link) {
      const on = link.after!, ap = on.approach, j = ap && this.graph.junctions[ap.junction], to = (v.leg.run ? v.leg.line.length + link.line.length : link.line.length) - v.s + on.stopAt - v.len / 2
      if (ap && j && to < 45 && j.approaches.length > 2 && ap.control === 'signal') {
        const l = light(j, ap.group, this.time).light
        if (l === 'red' || (l === 'yellow' && to > (v.v * v.v) / 6.4)) a = Math.min(a, idm(v.v, top, Math.max(0.05, to + 1.6), 0, bike))
      }
    }
    if (bike && link && this.mouths.at.length) a = Math.min(a, this.crossRule(v, link, top))
    if (!bike) a = Math.min(a, this.riderRule(v, riders, top))
    else if (dist(v.p, player.p) < 25) a = Math.min(a, this.riderRule(v, this.alone, top))
    a = Math.min(a, this.footRule(v, top))
    if (this.silent) a = Math.min(a, this.clearWay(v, top))
    if (!bike) a = Math.min(a, this.leaning(v, top))
    v.braking = a < -0.6 || v.v < 0.2
    return a
  }
  /** Drivers handle cyclists in riderRule, which can pass them; in `leader` they only see other vehicles. */
  private see(v: Vehicle, o: Vehicle, gap: number) { if (o !== v && (o.kind !== 'bike' || v.kind === 'bike') && gap < this.lead.gap) { this.lead.gap = gap; this.lead.v = o.v } }
  /** Metres from the end of a lane to somebody who drove along it a moment ago. */
  private beyond(o: Vehicle, lane: Leg) { let d = o.s; for (const was of o.past!) { if (was === lane) break; d += was.line.length } return d }
  /** What lies less than SHORT metres behind a vehicle that leaves this stretch. A new list, as a saved copy may hold the old one. */
  private trail(v: Vehicle) { const past = [v.leg]; let d = v.leg.line.length; for (const was of v.past ?? NOBODY) { if (d > SHORT) break; past.push(was); d += was.line.length } v.past = past }
  /** The one ahead, in `lead`. False if the way is free. */
  private leader(v: Vehicle): boolean {
    const lead = this.lead, link = v.leg.run ? v.next : v.leg
    lead.gap = Infinity
    for (const o of v.leg.here.list) if (o.s > v.s || (o.s === v.s && o.id < v.id)) this.see(v, o, o.s - v.s - (o.len + v.len) / 2)
    if (!link) return lead.gap < Infinity
    const target = link.after!, rest = (v.leg.run ? v.leg.line.length + link.line.length : link.line.length) - v.s
    if (rest > 60) return lead.gap < Infinity
    for (const o of target.here.list) this.see(v, o, rest + o.s - (o.len + v.len) / 2)
    // A short street: also whoever has just left it, or the one after it. Where they turn off, this one may still drive up behind them.
    const reach = rest + target.line.length
    if (reach < SHORT) {
      if (v.kind !== 'bike') { for (const o of target.leaving.list) this.see(v, o, reach + o.s - (o.len + v.len) / 2); for (const o of target.gone.list) this.see(v, o, reach + this.beyond(o, target) - (o.len + v.len) / 2) }
      else if (this.silent) for (const o of target.leaving.list) if (o.s < 5 + o.len) this.see(v, o, reach + o.s - (o.len + v.len) / 2)
    }
    // Zip with everyone heading into the same lane: whoever is nearer to it goes first.
    for (const o of target.into.list) {
      if (o === v) continue
      const theirs = (o.leg.run ? o.leg.line.length + o.next!.line.length : o.leg.line.length) - o.s
      if (o.leg.run && (o.leg === v.leg || !(this.plain(o) || (this.silent && o.cleared && o.leg.approach === v.leg.approach && this.lit.has(v.leg.approach!.junction))))) continue // waiting at a junction: not yet in the way
      if (theirs < rest || (theirs === rest && o.id < v.id)) this.see(v, o, Math.max(0.3, rest - theirs - (o.len + v.len) / 2))
    }
    if (v.leg.run && v.next && v.leg.line.length - v.s < 30) for (const o of v.leg.leaving.list) // still leaving the same lane
      if (o.leg !== v.next && o.s < (this.silent ? 5 + o.len : 7)) this.see(v, o, v.leg.line.length - v.s + o.s - (o.len + v.len) / 2)
    return lead.gap < Infinity
  }
  /** At a join of two streets with nothing to control, not a junction. */
  private plain(v: Vehicle) { return !v.leg.approach || this.graph.junctions[v.leg.approach.junction].approaches.length <= 2 }
  /** Do two ways across a junction touch? */
  private clash(a: Leg, b: Leg): boolean {
    if (a === b || a.before === b.before) return false
    if (a.after === b.after) return true
    let hit = a.clash?.get(b)
    if (hit === undefined) {
      hit = false
      for (let s = 0; s <= a.line.length && !hit; s += 1.2) if (b.line.nearest(a.line.place(s, 0, GLANCE).p).d < 2.3) hit = true
      ;(a.clash ??= new Map()).set(b, hit); (b.clash ??= new Map()).set(a, hit)
    }
    return hit
  }
  private mayGo(v: Vehicle, to: number): boolean {
    const ap = v.leg.approach, next = v.next!
    if (!ap) return true
    const j = this.graph.junctions[ap.junction]
    if (j.approaches.length <= 2) return true
    if (to < 12) { const by = this.pushed(v); if (by !== null && by > to) return false } // wait at the line, not half way round
    if (to > 1.5 && v.arrived === 0) { /* still coming */ } else if (v.arrived === 0) v.arrived = this.time
    const brake = (v.v * v.v) / (2 * 3.2)
    if (v.kind === 'bike' && !this.silent && v.arrived && this.time - v.arrived > TIRED && next.to!.turn > 0.6 && this.straight(v)) return false
    const free = v.kind === 'bike' && noLight(this.graph, ap) // goes by the cars it crosses: see crossRule
    if (ap.control === 'signal' && !free) {
      if (this.road.has(ap) || (to < 12 && this.crossed(v))) return false
      const l = light(j, ap.group, this.time)
      if (l.light === 'red') return false
      if (l.light === 'yellow' && to > brake) return false
      // Turning right over the bus lane beside this one: the bus goes first.
      if (this.silent && next.to!.turn < -0.6 && to < 12 && this.vehicles.some((o) => o.leg.key[0] === 'u' && o.leg.approach === ap && o.next && o.next.to!.turn > -0.6 && (o.leg.stopAt - o.s - o.len / 2) / Math.max(2, o.v) < 4 && o.stuck < 40)) return false
    }
    if (ap.control === 'stop') {
      if (v.v > 0.4 || to > 1.6) { if (v.waited === 0) return false } else v.waited += 1 / 30
      if (v.waited < 0.7) return false
    }
    if (this.open.has(j.id)) return this.myTurn(v, ap, to)
    if (this.silent && ap.control === 'signal' && !free && to < 12 && this.givesWay(v, ap)) return false
    // Do not enter unless there is room to leave.
    for (const o of next.after!.here.list) if (o.s - o.len / 2 < v.len + 1.5 && o.v < 1.5) return false
    for (const o of this.inside.get(j.id)) if (o !== v && !this.waits(o) && this.clash(next, o.leg) && !(this.silent && this.zips(v, o))) return false
    // Wait here, not half way round the corner, while people cross the street this one turns into.
    if (to < 12) for (const m of v.meets ?? NOBODY) if (!m.entry && m.to > to && this.walked(v, m)) return false
    if (free || to > Math.max(12, brake + 4)) return true
    const mine = { rank: this.rank(ap), at: v.arrived || this.time + to / Math.max(1, v.v) }
    for (const b of j.approaches) {
      if (b === ap && (this.silent || v.kind !== 'bike' || ap.control !== 'signal')) continue // on a bike, turning left from the right: over the other lanes of one's own street as well
      if (ap.control === 'signal' && (b.group !== ap.group || (next.to!.turn < 0.6))) continue // With a green light only left turns give way.
      for (const o of this.vehicles) {
        if (o.leg.approach !== b || !o.leg.run || !o.next || o === v) continue
        const far = o.leg.stopAt - o.s - o.len / 2
        if (far > 40 || !this.clash(next, o.next)) continue
        const eta = far / Math.max(0.5, o.v)
        if (ap.control === 'signal') { if (o.next.to!.turn < 0.6 && (o.v > 1 ? eta < 5 : b === ap && far < 3)) return false; continue }
        const theirs = { rank: this.rank(b), at: o.arrived || this.time + eta }
        if (theirs.rank > mine.rank ? eta < 5 : theirs.rank === mine.rank && (theirs.at < mine.at - 0.05 || (Math.abs(theirs.at - mine.at) <= 0.05 && o.id < v.id)) && eta < 4) return false
      }
    }
    return true
  }

  /** No gap for a left turn: whoever rides a bike gives it up and goes straight on, where there is a way. */
  private straight(v: Vehicle): boolean {
    const on = this.exitsOf(v.leg.run!, 'bike').find((t) => Math.abs(t.turn) < 0.6 && this.exitsOf(t, 'bike').length)
    if (on) { v.next = this.link(v.leg, this.lane(on, true, 0), on); v.blink = 0 }
    return !!on
  }
  /** With the same green light: does someone go before this one? Those going straight on, then those turning right, then left (Article 75, part I, and 77, part IV);
   * of two alike, whoever rides a bike, then of two lanes of one street the one nearer to the line, then the one from the right, where that is the rule. Cycleways of their own are streets of their own here, so this is also how a turning driver waits for whoever rides on beside the street. */
  private givesWay(v: Vehicle, ap: Approach): boolean {
    const next = v.next!, rank = (x: Vehicle) => { const t = x.next!.to!.turn; return (x.arrived && this.time - x.arrived > PATIENCE ? -9 : 0) + (Math.abs(t) < 0.6 ? 0 : t < 0 ? 2 : 4) + (x.kind === 'bike' ? 0 : 1) }
    if (this.inside.get(ap.junction).some((o) => o !== v && !this.waits(o) && this.touch(v, next, o, o.leg) && !this.zips(v, o))) return true
    for (const o of this.vehicles) {
      const b = o.leg.approach
      if (o === v || !o.leg.run || !o.next || b?.junction !== ap.junction || b.group !== ap.group || o.leg === v.leg || this.waits(o)) continue
      const far = o.leg.stopAt - o.s - o.len / 2
      if (far > 40 || !this.touch(v, next, o, o.next)) continue
      if (o.cleared) { if (this.zips(v, o)) continue; return true }
      const level = b === ap ? far - (v.leg.stopAt - v.s - v.len / 2) : 0
      const mine = rank(v), theirs = rank(o), side = angleDiff(ap.heading, b.heading)
      if (theirs > mine || (theirs === mine && (Math.abs(level) > 0.05 ? level > 0 : this.rightFirst && Math.abs(side) > 0.35 && Math.abs(side) < OPPOSITE ? side < 0 : o.id > v.id))) continue
      if (o.v > 1 ? far / o.v < 4 : far < 3 && light(this.graph.junctions[ap.junction], ap.group, this.time).left > TIMING.green - 2.5) return true // coming, or about to set off as the light turns green
    }
    return false
  }

  /** Two lanes of one street that become one: is the other far enough ahead to drive in behind it? */
  private zips(v: Vehicle, o: Vehicle) {
    const way = (x: Vehicle) => (x.leg.run ? x.next! : x.leg), left = (x: Vehicle) => x.leg.line.length - x.s + (x.leg.run ? x.next!.line.length : 0)
    return o.leg.approach === v.leg.approach && way(o).after === way(v).after && left(v) - left(o) > (v.len + o.len) / 2 + 0.5
  }

  // ---------- Junctions where nobody knows who must stop
  /** Part of a roundabout, as the map says. A circle that it does not call one gets no priority: whether it has any is not known. */
  private round(e: Edge) { return this.silent && !!e.src.roundabout }
  /** 2 in a roundabout, which goes before those entering (Article 42, part XV) unless a sign says otherwise. 0 at a sign. All others are equal, however busy the street. */
  private level(a: Approach) { return a.control === 'stop' || a.control === 'yield' ? 0 : this.round(this.graph.edges[a.edge]) ? 2 : 1 }
  private eta(v: Vehicle) { return Math.max(0, v.leg.stopAt - v.s - v.len / 2) / Math.max(1, v.v) }
  /** As fast as a driver goes on the way to a junction where nobody knows who must stop, also one that is close behind this one: they can always stop at its line. */
  private easing(v: Vehicle, want: number): number {
    const slow = (leg: Leg, to: number) => (this.ease.has(leg.approach!) ? Math.sqrt(Math.min(want, EASE.line * v.bold, Math.sqrt(4 * Math.max(1, leg.stopAt - v.len / 2))) ** 2 + 2 * EASE.brake * Math.max(0, to)) : Infinity)
    const link = v.leg.run ? v.next : v.leg, here = v.leg.run && !v.cleared ? slow(v.leg, v.leg.stopAt - v.s - v.len / 2) : Infinity
    if (!link) return here
    const on = link.after!
    return Math.min(here, slow(on, (v.leg.run ? v.leg.line.length : 0) + link.line.length - v.s + on.stopAt - v.len / 2))
  }
  /** Metres along this way at which another body stands in it, from `s` on; null if the way is clear. */
  private body(line: Line, s: number, reach: number, v: Vehicle, o: Vehicle): number | null {
    for (let d = 0; d <= reach && s + d <= line.length; d += 0.8) {
      const q = line.place(s + d), back = v.len / 2 - 0.5
      if (gapTo(q.p, o.p, o.heading, o.len, o.width) < v.width / 2 + 0.25) return d
      if (v.len > 8 && gapTo([q.p[0] - Math.cos(q.heading) * back, q.p[1] - Math.sin(q.heading) * back], o.p, o.heading, o.len, o.width) < v.width / 2 + 0.15) return d // the tail of a bus swings out
    }
    return null
  }
  /** Someone further along this street, or the one this vehicle turns into, who leans out of their own lane into this one to pass a rider: brake for them. */
  private leaning(v: Vehicle, top: number): number {
    if (v.lat < 0.3 && !this.leaners.length) return 9
    const leg = v.leg.run ? v.leg : v.leg.after!, { edge, dir } = leg.run!, L = edge.line.length
    const along = (x: Vehicle, d: Dir) => (d === 1 ? edge.trimA + x.s : L - edge.trimB - x.s), at = v.leg.run ? along(v, dir) : (dir === 1 ? edge.trimA : L - edge.trimB) - dir * (v.leg.line.length - v.s), out = this.middle(leg) + dir * v.lat
    let a = 9
    for (const o of v.lat < 0.3 ? this.leaners : this.vehicles) {
      if (o === v || o.kind === 'bike' || o.leg === leg || o.leg.run?.edge !== edge) continue
      const way = o.leg.run.dir, gap = dir * (along(o, way) - at) - (o.len + v.len) / 2
      if (gap < -1 || gap > 60 || Math.abs(this.middle(o.leg) + way * o.lat - out) > (v.width + o.width) / 2 + 0.3) continue
      a = Math.min(a, way === dir ? idm(v.v, top, Math.max(0.1, gap), o.v, false) : gap < (v.v + o.v) * 2.5 + 6 ? idm(v.v, top, Math.max(0.1, gap / 2), 0, false) : 9)
    }
    return a
  }
  /** How far along a lane into a junction one can come before a bus on this way across would touch: its ends swing out as it turns. Infinity: all the way. */
  private swept(way: Leg, leg: Leg): number {
    const key = `${way.key}|${leg.key}|bus`
    let at = this.closest.get(key)
    if (at === undefined) {
      at = Infinity
      const [len, width] = SIZE.bus
      for (let t = 0; t <= way.line.length; t += 1) { const q = way.line.place(t); for (let s = leg.line.length; s > Math.max(0, leg.line.length - 22); s -= 0.7) if (gapTo(leg.line.place(s).p, q.p, q.heading, len, width) < 1.35) at = Math.min(at, s) }
      this.closest.set(key, at)
    }
    return at - 0.5
  }
  /** Half way over such a junction: never into another body, whoever should have gone first. */
  private clearWay(v: Vehicle, top: number): number {
    const link = v.leg.run ? v.next : v.leg, j = v.leg.approach?.junction
    if (!link) return 9
    // Inside a wide junction the pieces of a roundabout have no line and no light of their own: there it is only those who left the same lane another way.
    const plain = j === undefined
    if (!plain && !(this.open.has(j) || this.lit.has(j))) return 9
    let a = 9
    if (!plain && v.leg.run && !v.cleared) { // still in the lane: leave room for a bus to turn
      const front = v.s + v.len / 2, left = v.leg.line.length - front
      // Of two buses that would each sweep the other's lane, the one further back stays back, or neither could ever turn.
      const over = (o: Vehicle) => this.level(o.leg.approach!) - this.level(v.leg.approach!)
      const ahead = (o: Vehicle) => { const d = left - (o.leg.line.length - o.s - o.len / 2); return v.len > 8 && (over(o) > 0 || (over(o) === 0 && (d > 0.01 || (d > -0.01 && o.id < v.id)))) }
      if (v.leg.line.length - v.s < 45) for (const o of [...this.inside.get(j), ...(this.order.get(j) ?? [])]) {
        if (o === v || o.len < 8 || o.leg === v.leg || (o.leg.run && !o.cleared && !(o.arrived && this.time - o.arrived > 8 && over(o) >= 0) && !ahead(o))) continue // one that has waited a while is let out, though not into a roundabout
        const at = this.swept(o.leg.run ? o.next! : o.leg, v.leg)
        if (front <= at && at < v.leg.line.length) a = Math.min(a, idm(v.v, top, Math.max(0.05, at - front + 1.2), 0, false)) // stops clear of it, or each would wait for the other
      }
      return a
    }
    const from = v.leg.run ? 0 : v.s + v.len / 2, before = v.leg.run ? v.leg.line.length - v.s - v.len / 2 : 0
    for (const list of plain ? [link.before!.leaving.list] : [this.inside.get(j), this.tails.get(j)]) for (const o of list ?? []) {
      if (o === v || o.leg === v.leg || o.kind === 'bike' || dist(o.p, v.p) > (v.len + o.len) / 2 + 14) continue
      const d = this.body(link.line, from, 12, v, o)
      if (d !== null && d + before > 0.1) a = Math.min(a, idm(v.v, top, Math.max(0.1, d + before + 0.8), Math.max(0, o.v * Math.cos(angleDiff(o.heading, v.heading))), false))
    }
    return a
  }
  /** Do two ways across come too close for these two bodies? */
  private touch(v: Vehicle, a: Leg, o: Vehicle, b: Leg): boolean {
    if (a.before === b.before) return false
    if (a.after === b.after) return true
    const flip = a.key > b.key, [p, q, pl, ql] = flip ? [b, a, o.len, v.len] : [a, b, v.len, o.len], key = `${p.key}|${q.key}|${pl}|${ql}`
    let d = this.closest.get(key)
    if (d === undefined) {
      d = Infinity
      // The middle of a car stays close to its path. The ends of a van or a bus do not, nor those of a car in a sharp turn, so they are looked at too.
      const along = (x: Leg, len: number, y: Leg) => { for (let s = 0; s <= x.line.length + 0.6; s += 0.6) { const at = x.line.place(Math.min(s, x.line.length)); for (const k of ends(len, x) ? [0, len / 2 - 0.5, 0.5 - len / 2, len / 4, -len / 4] : [0]) d = Math.min(d!, y.line.nearest([at.p[0] + Math.cos(at.heading) * k, at.p[1] + Math.sin(at.heading) * k]).d) } }
      const ends = (len: number, x: Leg) => len > 5 || (len > 4 && Math.abs(x.to!.turn) > 0.6)
      along(p, pl, q); if (ends(ql, q)) along(q, ql, p)
      this.closest.set(key, d)
    }
    return d < (v.width + o.width) / 2 + 0.5
  }
  /** Of two that arrive together: does x go before o? From the right, by Article 77, part III; coming the other way, before a left turn, by part IV. */
  private first(x: Vehicle, o: Vehicle) {
    const side = angleDiff(x.leg.approach!.heading, o.leg.approach!.heading), xs = x.next!.to!.turn, os = o.next!.to!.turn
    return Math.abs(side) >= OPPOSITE ? os > 0.6 && xs <= 0.6 : (side > 0.35 && this.rightFirst) || (side > -0.35 && os < -0.6 && xs > os + 0.5) // side by side on one street: a right turn waits for whoever is on its right
  }
  /** Puts those at the front of each lane in one order, so that no two can wait for each other. */
  private queue() {
    this.order.clear(); this.tails.clear(); this.next.clear(); this.close.clear()
    const front = new Map<string, Vehicle>(), at = new Map<number, Vehicle[]>(), put = (map: Map<number, Vehicle[]>, k: number, v: Vehicle) => { const l = map.get(k); if (l) l.push(v); else map.set(k, [v]) }
    for (const v of this.vehicles) {
      const { run, approach: ap } = v.leg
      const link = run ? v.next : v.leg
      if (link) {
        const on = link.after!, to = (run ? v.leg.line.length : 0) + link.line.length - v.s + on.stopAt - v.len / 2
        if (on.approach && this.open.has(on.approach.junction) && to < 45) { const x = { v, ap: on.approach, eta: to / Math.max(1, v.v) }, l = this.next.get(x.ap.junction); if (l) l.push(x); else this.next.set(x.ap.junction, [x]) }
      }
      if (!run) continue
      if (v.s < v.len / 2 + 0.3) { const j = this.graph.junctionOf[this.graph.start(run.edge, run.dir)]; if (this.open.has(j) || this.lit.has(j)) put(this.tails, j, v) }
      if (!ap || !v.next || !this.open.has(ap.junction)) continue
      const to = v.leg.stopAt - v.s - v.len / 2, key = `${v.leg.key}${v.kind === 'bike'}`, first = front.get(key)
      if (to > 45) continue
      if (to <= 1.5 && !v.arrived) v.arrived = this.time
      put(this.close, ap.junction, v)
      if (!first || first.s < v.s) front.set(key, v)
    }
    for (const v of front.values()) put(at, v.leg.approach!.junction, v)
    for (const [j, list] of at) {
      // Whoever has no room, or has stood a while behind someone on a bike, lets the others go.
      const stage = (v: Vehicle) => (v.byRider && v.stuck > 8 && v.leg.stopAt > v.s + v.len / 2 ? -1 : v.cleared ? 3 : v.v < 0.5 && this.time - (v.balked ?? -9) < 0.1 ? -1 : this.level(v.leg.approach!)), when = (v: Vehicle) => v.arrived || this.time + this.eta(v)
      const all = list.map((v) => ({ v, stage: stage(v), when: when(v) })).sort((a, b) => b.stage - a.stage || a.when - b.when || a.v.id - b.v.id), out: Vehicle[] = []
      while (all.length) {
        const f = all[0], tied = all.filter((o) => o.stage === f.stage && o.when - f.when <= TOGETHER)
        // All of them waiting for the one on their right, as four can: somebody goes, here the first by a hair.
        const pick = f.stage === 3 ? f : tied.find((o) => !tied.some((x) => x !== o && this.touch(o.v, o.v.next!, x.v, x.v.next!) && this.first(x.v, o.v))) ?? f
        all.splice(all.indexOf(pick), 1); out.push(pick.v)
      }
      // Turning over a bikeway: whoever rides straight on along it goes first (Article 75, part I).
      for (const b of out.filter((v) => v.kind === 'bike' && v.leg.key[0] === 'b' && Math.abs(v.next!.to!.turn) < 0.5 && this.eta(v) < 4)) {
        const i = out.findIndex((c) => c === b || (c.kind !== 'bike' && !c.cleared && Math.abs(c.next!.to!.turn) > 0.6 && this.touch(c, c.next!, b, b.next!)))
        if (out[i] !== b) { out.splice(out.indexOf(b), 1); out.splice(i, 0, b) }
      }
      this.order.set(j, out)
    }
  }
  // ---------- Bikeways that cross at lights, in a city where riders go while the cars are held
  /** On its way over from such a bikeway, perhaps waiting half way. */
  private byMouths(o: Vehicle) { return o.kind === 'bike' && !o.leg.run && !!o.leg.approach && noLight(this.graph, o.leg.approach) }
  /** Stands beside such a road until its cars are held, before it or half way: whoever turns need not wait for them, as they do for one who rides over. */
  private waits(o: Vehicle) { return o.kind === 'bike' && o.v < 0.5 && !!o.leg.approach && noLight(this.graph, o.leg.approach) }
  /** The road that a way out of a bikeway goes over, measured from `tail` metres before its end. */
  private over(from: Leg, link: Leg): { list: Mouth[]; tail: number } {
    let o = this.overs.get(link.key)
    if (!o) {
      const to = link.after!, tail = Math.min(12, from.line.length), pts: Vec[] = []
      for (let s = from.line.length - tail; s < from.line.length - 0.3; s += 1) pts.push(from.line.place(s).p)
      pts.push(...link.line.pts); for (let s = 1; s < Math.min(14, to.line.length); s += 1) pts.push(to.line.place(s).p)
      this.overs.set(link.key, (o = { list: this.mouths.cut(new Line(pts), this.graph.junctions[from.approach!.junction], 0), tail }))
    }
    return o
  }
  /** Does this way out go over cars that are never held together? Nobody can wait for that to end. */
  private never(run: Run, t: Turn) {
    const ap = this.graph.approachOf(run.edge.id, run.dir)
    if (!ap || !noLight(this.graph, ap)) return false
    const from = this.lane(run, true, 0)
    return this.over(from, this.link(from, this.lane(t, true, 0), t)).list.some(unheld)
  }
  /** Whose cars wait because somebody is on the road in front of them, whether or not they should be. */
  private cross(rider: Rider) {
    this.road.clear()
    if (!this.mouths.at.length) return
    let near: Junction | undefined, far = Infinity
    const there = rider.v > 0.5 || this.time - (this.stood.get('still') ?? this.time) < WAVE
    if (dist(rider.p, this.litFrom) > 20) { this.litFrom = [rider.p[0], rider.p[1]]; this.litNear = this.mouths.lit.filter((j) => dist(j.p, rider.p) - j.radius < 24 + 21) }
    for (const j of this.litNear) { const d = dist(j.p, rider.p) - j.radius; if (d >= 24) continue; if (there) this.mouths.mark(this.road, rider.p, rider.heading, WIDE, j); if (d < far) { near = j; far = d } }
    if (!near) this.came = -1
    else {
      let by: Approach | undefined
      for (const a of near.approaches) { const e = this.graph.edges[a.edge], h = e.line.nearest(rider.p); if (h.d < e.section.left + 0.5 && Math.cos(h.heading - rider.heading) * a.dir > 0.5 && (a.dir === 1 ? h.s < e.line.length - e.trimB : h.s > e.trimA)) { by = a; if (noLight(this.graph, a)) break } }
      if (rider.walking || (by && noLight(this.graph, by))) this.came = near.id
      else if (by || this.came !== near.id) this.came = -1
    }
    for (const v of this.vehicles) if (v.kind === 'bike' && v.v > 0.3 && (v.leg.run ? v.s < 14 : this.byMouths(v))) {
      const j = this.graph.junctions[v.leg.run ? this.graph.junctionOf[this.graph.start(v.leg.run.edge, v.leg.run.dir)] : v.leg.approach!.junction]
      if (j && j.signal && this.mouths.at.includes(j)) this.mouths.mark(this.road, v.p, v.heading, WIDE, j)
    }
  }
  /** Is the player on foot or on such a crossing, and about to be where this driver wants to turn? */
  private crossed(v: Vehicle) {
    const r = this.player, turn = Math.abs(v.next!.to!.turn) >= 0.6
    if (!turn || this.came !== v.leg.approach!.junction || r.v < 0.5) return false
    for (let d = 0; d <= Math.max(4, r.v * 3); d += 1) if (v.next!.line.nearest([r.p[0] + Math.cos(r.heading) * d, r.p[1] + Math.sin(r.heading) * d]).d < v.width / 2 + 0.9) return true
    return false
  }
  /** Someone on a bike waits at the side, or half way, until the cars are held for long enough. */
  private crossRule(v: Vehicle, link: Leg, top: number): number {
    const from = v.leg.run ? v.leg : link.before!, ap = from.approach
    if (!ap || !noLight(this.graph, ap) || (v.leg.run && v.leg.line.length - v.s > 45)) return 9
    const { list, tail } = this.over(from, link), at = tail + (v.leg.run ? v.s - v.leg.line.length : v.s) + v.len / 2, pace = Math.max(SLOW.ride, v.v)
    for (const m of list) {
      const gap = m.from - at
      if (gap < -0.4) continue
      const h = held(m.junction, m.groups, this.time)
      if (!h.held || h.left < (v.v < 1 ? SLOW.start : 0) + (gap + m.to - m.from + v.len) / pace) return idm(v.v, top, Math.max(0.05, gap + 0.6), 0, true) // comes to rest a little before it
    }
    return 9
  }
  /** The road that this rider crosses next, or null: in a city without the setting always null. With a route, give its line, how far along it they are, and the crossings it tells of; without those, the ones from bikeways are found here, and those of a rider who pushes. Never null at or on one of them. */
  crossing(rider: Rider, line?: Line, s?: number, crosses?: Mouth[]): Crossing | null { return this.crossings(rider, line, s, crosses)[0] ?? null }
  /** All of them within 70 m, in order: the second may begin where there is little room to stop. */
  crossings(rider: Rider, line?: Line, s?: number, crosses?: Mouth[]): Crossing[] {
    if (!this.mouths.lit.length) return []
    let list: Mouth[] = [], at = 0, way = line
    if (line) { const h = line.nearest(rider.p, s === undefined ? 0 : s - 15, s === undefined ? Infinity : s + 25); if (h.d < 6) { list = crosses ?? this.found(rider, line, h.s); at = h.s } else way = undefined }
    if (!way) { const f = this.free(rider); if (!f) return []; way = f.line; list = this.mouths.cut(way, f.j, 0) }
    const half = SIZE.bike[0] / 2, pace = (m: Mouth) => (rider.walking || m.foot ? SLOW.walk : SLOW.ride)
    const out = list.filter((m) => m.to + half > at && m.from - at < 70).map((m) => {
      const to = m.from - half - at, on = to < -0.6, h = held(m.junction, m.groups, this.time), mid = way!.place((m.from + m.to) / 2).p
      // Someone may still be driving over, or stand there and be about to go on.
      const clear = !h.held || !this.vehicles.some((v) => v.kind !== 'bike' && v.v > 0.5 && (!v.leg.run || v.cleared) && v.leg.approach && m.arms.includes(v.leg.approach) && (mid[0] - v.p[0]) * Math.cos(v.heading) + (mid[1] - v.p[1]) * Math.sin(v.heading) > -v.len / 2 - 1)
      return { id: m.id, gap: unheld(m) && !this.vehicles.some((v) => v.kind !== 'bike' && v.v > 0.5 && v.leg.approach && m.arms.includes(v.leg.approach) && (v.leg.run ? light(m.junction, v.leg.approach.group, this.time).light !== 'red' && this.eta(v) < GAP : (mid[0] - v.p[0]) * Math.cos(v.heading) + (mid[1] - v.p[1]) * Math.sin(v.heading) > -v.len / 2 - 1)), held: h.held && clear, left: h.left, green: m.groups.some((g) => light(m.junction, g, this.time).light !== 'red'), need: on ? (m.to + half - at) / pace(m) : Math.max(0, to) / Math.max(rider.walking ? SLOW.walk : SLOW.ride, rider.v) + (rider.v < 1 || to > 1 ? SLOW.start : 0) + (m.to - m.from + 2 * half) / pace(m), street: m.street, lanes: m.lanes, to, on, next: null as Crossing['next'], m }
    })
    return out.map(({ m, ...c }, i) => {
      const n = out[i + 1]
      if (n && n.m.junction === m.junction && n.m.from - m.to < PART && !(n.held && n.left >= c.need + (n.m.to - m.to) / pace(n.m))) c.next = { street: n.street, lanes: n.lanes, room: n.m.from - m.to, to: n.to }
      return c
    })
  }
  /** For a route that does not tell of its crossings: those from bikeways, and for who pushes the bike the roads of the junction they are at. */
  private found(rider: Rider, line: Line, at: number): Mouth[] {
    const list = this.mouths.on(line)
    if (!rider.walking || this.came < 0) return list
    return [...list, ...this.mouths.cut(line, this.graph.junctions[this.came], Math.max(0, at - 25)).filter((m) => !list.some((o) => o.id === m.id && Math.abs(o.from - m.from) < 1))].sort((a, b) => a.from - b.from)
  }
  /** Without a route: along the bikeway to its end and straight on, or, once there, the way the bike points. */
  private free(rider: Rider): { line: Line; j: Junction } | null {
    const reach = 40, on = this.graph.locate(rider.p, rider.heading, (e) => e.src.kind === 'path' && e.src.bikeOk)
    if (on && on.d < on.edge.section.left + 1) {
      const e = on.edge, dir: Dir = Math.cos(on.heading - rider.heading) > 0 ? 1 : -1, ap = this.graph.approachOf(e.id, dir), end = dir === 1 ? e.line.length - e.trimB : e.trimA
      if (ap && noLight(this.graph, ap) && (end - on.s) * dir > 1 && (end - on.s) * dir < 70) {
        const pts = e.line.offset(0, Math.min(on.s, end), Math.max(on.s, end)); if (dir === -1) pts.reverse()
        const z = pts[pts.length - 1], y = pts[pts.length - 2], l = dist(z, y); pts.push([z[0] + ((z[0] - y[0]) / l) * reach, z[1] + ((z[1] - y[1]) / l) * reach])
        return { line: new Line(pts), j: this.graph.junctions[ap.junction] }
      }
    }
    return this.came < 0 ? null : { line: new Line([rider.p, [rider.p[0] + Math.cos(rider.heading) * reach, rider.p[1] + Math.sin(rider.heading) * reach]]), j: this.graph.junctions[this.came] }
  }

  /** The rider, and since when they have stood still: all that a city whose signs are known has to remember of them. */
  private stands(rider: Rider) { this.player = rider; if (rider.v >= 0.5) this.stood.delete('still'); else if (!this.stood.has('still')) this.stood.set('still', this.time) }
  /** Finds the rider at the junctions close by, and remembers when they got there. */
  private find(rider: Rider) {
    const inside = new Set<number>(), arms: Traffic['me']['arms'] = [], here = new Set<string>()
    for (const e of this.graph.around(rider.p, 2)) {
      if (e.src.kind === 'freeway' || (this.ground && apart(rider.z, this.ground.on(e.id, rider.p)))) continue
      const h = e.line.nearest(rider.p), cos = Math.cos(angleDiff(h.heading, rider.heading))
      if (h.d > e.section.left + 0.5) continue
      for (const dir of [1, -1] as Dir[]) {
        const ap = this.graph.approachOf(e.id, dir)
        if (!ap || !this.open.has(ap.junction)) { if (e.inner && this.open.has(this.graph.junctionOf[e.a])) inside.add(this.graph.junctionOf[e.a]); continue }
        const rest = dir === 1 ? e.line.length - e.trimB - h.s : h.s - e.trimA, to = rest - (this.graph.junctions[ap.junction].marked ? 4.6 : 1.6) - 0.9
        if (rest > 0 && cos * dir < -0.5) continue // riding away from it
        if (rest <= 0 || to < -1) { inside.add(ap.junction); continue }
        if (cos * dir < 0.5 || to > 45) continue
        const key = `${e.id}:${dir}`, eta = Math.max(0, to) / Math.max(1, rider.v)
        // Nobody stops with their wheel on the line: a few metres back is there too.
        if (to < 1.5 || (to < 5 && rider.v < 0.7)) { here.add(key); if (!this.stood.has(key)) this.stood.set(key, this.time) }
        arms.push({ ap, at: here.has(key) ? this.stood.get(key)! : this.time + eta, eta })
      }
    }
    if (rider.v < 0.5) { here.add('still'); if (!this.stood.has('still')) this.stood.set('still', this.time) }
    for (const k of this.stood.keys()) if (!here.has(k)) this.stood.delete(k)
    if (rider.walking && this.onFoot) arms.length = 0 // somebody on foot is in no queue of vehicles
    this.me = { inside, arms }; this.player = rider
  }
  /** Has the rider the right to go before this driver? Always when they are in the junction, whichever side they came from. */
  private riderFirst(v: Vehicle, ap: Approach, rider: Rider): boolean {
    const still = rider.v < 0.5, next = v.next!, both = still && v.arrived ? this.time - Math.max(v.arrived, this.stood.get('still') ?? this.time) : 0 // seconds the two have stood there, also while this one inches forward
    // Two who are both standing: after a moment the driver goes. How long differs from one to the next, ASSUMED.
    if (this.me.inside.has(ap.junction)) {
      if (still && next.line.nearest(rider.p).d < v.width / 2 + 0.9) { if (both > 6) v.balked = this.time; return true } // in the way: stay behind the line, and let the others go
      if (still && both <= 6 + (v.id % 4)) return true
      if (!still && !(Math.abs(angleDiff(rider.heading, v.heading)) < 0.5 && Math.abs(next.to!.turn) < 0.5)) // the same way as this driver: follow, as on the street
        for (const bend of [0, -0.6, 0.6]) for (let d = 0; d <= 14; d += 2) if (next.line.nearest([rider.p[0] + Math.cos(rider.heading + bend) * d, rider.p[1] + Math.sin(rider.heading + bend) * d]).d < v.width / 2 + 1.4) return true
    }
    const mine = v.arrived || this.time + this.eta(v), own = this.level(ap)
    for (const r of this.me.arms) {
      if (r.ap.junction !== ap.junction || r.ap === ap) continue
      const lv = this.level(r.ap), first = mine - r.at
      if (lv !== own) { if (lv > own && r.eta < GAP && !still) return true; continue }
      if (still && (both > 3 + (v.id % 4) * 0.7 || this.time - r.at > 15)) continue // not going, or waving the driver on
      const side = angleDiff(ap.heading, r.ap.heading), fromRight = this.rightFirst && side > 0.35 && side < OPPOSITE
      if (first > TOGETHER || (first >= -TOGETHER && !fromRight)) return true
    }
    return false
  }
  /** The first to arrive goes. Nobody drives in without room to leave, or while someone is in the way. */
  private myTurn(v: Vehicle, ap: Approach, to: number): boolean {
    if (to > Math.max(12, (v.v * v.v) / 4 + 6)) return true // far enough to stop gently later
    const next = v.next!, j = ap.junction, own = this.level(ap), gap = Math.max(SHORT_GAP, GAP - (v.arrived ? (this.time - v.arrived) / 15 : 0))
    if (next.after!.here.list.some((o) => o.s - o.len / 2 < v.len + 1.5 && o.v < 1.5) || (v.meets ?? NOBODY).some((m) => !m.entry && m.to > to && this.walked(v, m))) { v.balked = v.full = this.time; return false }
    if ((this.order.get(j) ?? []).some((o) => o !== v && o.kind !== 'bike' && o.leg !== v.leg && o.v < 0.5 && this.body(next.line, 0, 99, v, o) !== null)) { v.balked = this.time; return false } // someone waiting beside this lane has to go first
    // Whoever has waited longest for room in the same lane gets it, or a bus would never go in a queue.
    if ((this.order.get(j) ?? []).some((o) => o !== v && o.arrived && o.arrived < (v.arrived || this.time) && this.time - o.arrived > 15 && this.time - (o.full ?? -9) < 0.1 && o.next!.after === next.after)) return false
    if (v.len > 8 && (this.close.get(j) ?? []).some((o) => o !== v && o.leg !== v.leg && o.s + o.len / 2 > this.swept(next, o.leg))) { v.balked = this.time; return false }
    if (this.inside.get(j).some((o) => o !== v && (this.touch(v, next, o, o.leg) || (o.len > 8 && this.swept(o.leg, v.leg) < v.leg.line.length)))) return false
    if ((this.order.get(j) ?? []).some((o) => o !== v && o.cleared && o.len > 8 && o.leg !== v.leg && this.swept(o.next!, v.leg) < v.leg.line.length)) return false
    for (const o of this.tails.get(j) ?? []) for (const k of [0, 0.25, 0.5]) if (o !== v && next.line.nearest([o.p[0] - Math.cos(o.heading) * o.len * k, o.p[1] - Math.sin(o.heading) * o.len * k]).d < (v.width + o.width) / 2 + 0.4) return false
    if (this.riderFirst(v, ap, this.player)) return false
    if ((this.next.get(j) ?? []).some((o) => o.v !== v && o.ap !== ap && this.level(o.ap) > own && o.eta < gap)) return false
    for (const o of this.order.get(j) ?? []) {
      if (o === v) break
      if (this.touch(v, next, o, o.next!) && (o.cleared || this.level(o.leg.approach!) === own || this.eta(o) < gap)) return false
    }
    return true
  }
  private rank(a: Approach) { return a.control === 'stop' || a.control === 'yield' ? 0 : BUSY[this.graph.edges[a.edge].src.cls] >= 3 ? 2 : 1 }

  /** Never drive into someone on a bike: follow them, wait for them to cross, or pass with room. */
  private riderRule(v: Vehicle, riders: readonly Wheeled[], top: number): number {
    let a = 9, goal = 0, passing = false, mine = false, round: number | undefined
    const reach = Math.max(12, v.v * 3.2)
    // About to bear right: anyone riding on that side goes first. Follow them to the corner instead of cutting across.
    const hook = v.kind !== 'bike' && v.leg.run && v.next && v.leg.line.length - v.s < 32 && angleDiff(v.next.line.place(v.next.line.length, 0, GLANCE).heading, v.leg.line.place(v.leg.line.length, 0, GLANCE).heading) < -0.2
    // The same on the left, where a bikeway lies on that side.
    const hookLeft = this.silent && v.kind !== 'bike' && v.leg.run && v.next && v.leg.line.length - v.s < 32 && v.next.to!.turn > 0.6 && this.bikesLeft(v.leg)
    if (v.held > 14) v.creep = this.time + 7
    const cos = Math.cos(v.heading), sin = Math.sin(v.heading), slow = Math.max(v.v, 2.5)
    for (const r of riders) {
      if (r.self === v || apart(r.z, v.z)) continue
      const dx = r.p[0] - v.p[0], dy = r.p[1] - v.p[1]
      if (dx * dx + dy * dy > 45 * 45) continue
      const fore = dx * cos + dy * sin
      if (fore < -v.len / 2 - 3) continue
      const before = a
      if (!r.self && v.kind !== 'bike') round = this.goRound(v, r, fore, riders)
      const foot = !!r.walking && this.onFoot, tight = this.time < v.creep && r.v < 0.5
      if (hook && r.v > 1 && Math.abs(angleDiff(r.heading, v.heading)) < 0.6 && fore > -v.len / 2 && fore < 25) {
        const right = dx * sin - dy * cos
        if (right > 0.5 && right < 6) a = Math.min(a, fore > v.len / 2 ? idm(v.v, top, Math.max(0.1, fore - v.len / 2 - 0.5), r.v, false) : v.v > r.v - 1 ? -2.5 : 0)
      }
      if (hookLeft && r.v > 1 && Math.abs(Math.sin(angleDiff(r.heading, v.heading))) < 0.6) { // riding either way: such a bikeway often serves both
        const left = -dx * sin + dy * cos, along = Math.cos(angleDiff(r.heading, v.heading)) > 0
        if (left > 0.5 && left < 7 && (along ? fore > -v.len / 2 - r.v * 2.5 && fore < 25 : fore > -2 && fore < 8 + r.v * 4)) a = Math.min(a, idm(v.v, top, Math.max(0.1, v.leg.stopAt - v.s - v.len / 2 + 1.6), 0, false))
      }
      const same = Math.abs(angleDiff(r.heading, v.heading)) < 0.7 || (r.v < 0.4 && !foot)
      // Whatever the rules above allow, a slow vehicle stops before its body reaches someone: long ones swing wide as they turn.
      if (v.kind !== 'bike' && v.v < 3.5 && r.v < 2 && dx * dx + dy * dy < (v.len / 2 + 3) ** 2) {
        const q = this.lookahead(v, 0.15 + v.v * 0.5), now = gapTo(r.p, v.p, v.heading, v.len, v.width)
        if (q) { const then = Math.min(gapTo(r.p, q.p, q.heading, v.len, v.width), gapTo(r.p, q.p, v.heading, v.len, v.width)); if (then < 0.55 && then < now - 0.01) a = Math.min(a, v.v > 0.05 ? -7 : -0.1) }
      }
      if (tight && fore < v.len / 2 + 8) a = Math.min(a, idm(v.v, 1.2, Infinity, 0, false))
      // Going by someone with less than three feet, where there is no room to give more: at walking pace.
      if (v.kind !== 'bike' && same && (!v.passing || round !== undefined) && Math.abs(-dx * sin + dy * cos) < v.width / 2 + 0.3 + 0.95) {
        const most = Math.sqrt(Math.max(1.8, r.v) ** 2 + 2 * 2 * Math.max(0, fore - v.len / 2 - 1.5))
        if (v.v > most) a = Math.min(a, Math.max(-5, (most - v.v) * 4))
        else a = Math.min(a, (most - v.v) * 2)
      }
      // Nobody is reached who is further off than both of them get in the time looked at.
      const far = reach + v.len / 2 + (Math.max(0, r.v) * reach) / slow + 6
      if (dx * dx + dy * dy < far * far) for (let d = 0; d <= reach; d += 1.5) {
        const q = round === undefined ? this.lookahead(v, d + v.len / 2) : this.veer(v, d, round)
        if (!q) break
        const c = Math.cos(q.heading), n = Math.sin(q.heading), side = -(r.p[0] - q.p[0]) * n + (r.p[1] - q.p[1]) * c, along = (r.p[0] - q.p[0]) * c + (r.p[1] - q.p[1]) * n
        if (Math.abs(along) < 1 && Math.abs(side - 0) < v.width / 2 + 0.35 + (tight ? 0.12 : v.kind === 'bike' ? 0.1 : round !== undefined ? 0.3 : 0.55)) {
          a = Math.min(a, idm(v.v, top, Math.max(0.1, d - 1.4), same ? Math.max(0, r.v * Math.cos(angleDiff(r.heading, q.heading))) : 0, false))
          break
        }
        const t = d / slow
        if (r.v > 0.7 && Math.abs(angleDiff(r.heading, q.heading)) > 0.3) { // someone who will cross or cut in front
          const fx = r.p[0] + Math.cos(r.heading) * r.v * t - q.p[0], fy = r.p[1] + Math.sin(r.heading) * r.v * t - q.p[1]
          if (fx * fx + fy * fy < (v.width / 2 + 1.5) ** 2) { a = Math.min(a, idm(v.v, top, Math.max(0.1, d - 2.5), 0, false)); break }
        }
        if ((!v.leg.run || v.s + v.len / 2 + d > v.leg.line.length) && r.v > 0.7 && same && d < Math.max(14, v.v * 2.4)) { // turning across someone going straight on (the right hook), or two lanes becoming one past the junction
          const fx = r.p[0] + Math.cos(r.heading) * r.v * t - q.p[0], fy = r.p[1] + Math.sin(r.heading) * r.v * t - q.p[1]
          if (fx * fx + fy * fy < (v.width / 2 + 1.2) ** 2) { a = Math.min(a, idm(v.v, top, Math.max(0.1, d - 2.5), 0, false)); break }
        }
      }
      // Someone level with this vehicle: where lanes merge or bend toward them, let them go first.
      if (!tight && Math.abs(fore) < v.len / 2 + 1.5 && Math.cos(angleDiff(r.heading, v.heading)) > 0.3) for (let t = 0.4; t <= 2.4; t += 0.4) {
        const q = this.lookahead(v, Math.max(v.v, 1) * t)
        if (!q) break
        const go = Math.max(r.v, 0), px = r.p[0] + Math.cos(r.heading) * go * t - q.p[0], py = r.p[1] + Math.sin(r.heading) * go * t - q.p[1], x = px * Math.cos(q.heading) + py * Math.sin(q.heading), y = -px * Math.sin(q.heading) + py * Math.cos(q.heading), now = Math.abs(-dx * sin + dy * cos)
        if (Math.abs(x) < v.len / 2 + 0.6 && Math.abs(y) < v.width / 2 + 0.8 && Math.abs(y) < (now < v.width / 2 + 0.8 ? now - 0.02 : now - 0.3)) { a = Math.min(a, v.v > 0.2 ? -3.5 : -0.5); break }
      }
      // Crossing a junction beside a rider: hold the line until clear of them.
      if (v.kind !== 'bike' && !v.leg.run && same && v.lat > 0.2 && Math.abs(fore) < v.len / 2 + 2.5) goal = Math.max(goal, v.lat)
      // Passing: move over only when there is room, no junction close by and nobody coming.
      if (v.kind !== 'bike' && v.leg.run && same && round === undefined && fore > -v.len / 2 - 2 && fore < 32) {
        const { edge, dir } = v.leg.run, q = v.leg.line.nearest(r.p), riderSide = q.side
        const need = riderSide + 0.35 + PASS_GAP + v.width / 2
        if (riderSide < 1.2 && need > 0 && q.d < 4) {
          const base = this.middle(v.leg), own = dir * base + need + v.width / 2 // metres left of the centre line, seen in the direction of travel
          const over = own - this.leftEdge(v.leg), speed = clamp(v.v + 2, r.v + 1.5, Math.max(r.v + 1.5, top)), rest = fore + v.len / 2 + 3
          // Start only what can be finished: past the rider and back in before the junction.
          const room = v.leg.stopAt - v.s > (rest * speed) / (speed - r.v) + (this.silent && this.ease.has(v.leg.approach!) ? 30 : 8) // slowing down for the junction takes room as well
          if ((room || need < 0.6) && over < 0.1 ? this.freeBeside(v, need) : room && !edge.src.oneway && over < 2.4 && this.oncomingClear(v, riders)) { goal = Math.max(goal, need); passing = true }
          else if (v.passing && (fore < v.len / 2 + 1.5 || (fore < 6 && this.oncomingClear(v, riders)))) // never cut back in while alongside
            { goal = Math.max(goal, v.latGoal); passing = true }
          else if (v.lat <= 0.3 && need > 0.2 && fore > v.len / 2 && !tight) a = Math.min(a, idm(v.v, top, Math.max(0.1, fore - v.len / 2 - 1.6), r.v, false)) // no room to give them three feet: stay behind
          else if (v.lat > 0.3 && fore > 0) { // gave up: drop back behind the rider first, then move in
            a = Math.min(a, idm(v.v, top, Math.max(0.1, fore - v.len / 2 - 1.6), r.v, false))
            if (this.silent && v.v < 0.3 && r.v < 0.3 && fore > v.len / 2 + 1.2) { /* both stand, and there is room behind the rider: back into the lane, out of the way of others */ }
            else if (v.v > r.v - 0.3 || fore < v.len / 2 + 1.5) goal = Math.max(goal, v.lat)
          }
        }
      }
      if (!r.self && a < before && a < 0.05) mine = true
    }
    if (v.kind !== 'bike') { v.latGoal = round ?? goal; v.passing = passing || round !== undefined; v.round = round }
    // Past the line the light holds nobody. Elsewhere it still counts there as waiting, as it always did.
    const ap = v.leg.approach, waiting = ap?.control === 'signal' && (!!v.leg.run || !this.onFoot) && light(this.graph.junctions[ap.junction], ap.group, this.time).light !== 'green'
    v.byRider = a < 0.05 && !waiting
    if (v.kind !== 'bike') this.horn(v, a, mine && !waiting)
    return a
  }
  /** Kept waiting by the player, or made to brake hard for them: sooner or later the horn. Never at somebody on foot. */
  private horn(v: Vehicle, a: number, mine: boolean) {
    const fast = mine && a < -4 && v.v > 4
    v.vexed = mine && v.v < 1.2 ? (v.vexed ?? 0) + 1 / 30 : Math.max(0, (v.vexed ?? 0) - 1 / 60)
    if (!mine || this.player.walking) return
    const last = this.time - (v.honked ?? -99), { horn } = this.town
    if (fast ? last < 4 : v.vexed < horn + (v.id % 4) * 0.8 || last < horn + 2 + (v.id % 5)) return
    v.honked = this.time
    this.honks.push({ id: v.id, t: this.time, p: v.p, long: !fast && v.vexed > horn * 2.5, kind: v.kind })
  }
  /** Strips without parked cars, either side of a lane. A way across a junction has some room on both. */
  private freeOf(leg: Leg): [number, number] {
    if (!leg.free) {
      if (!leg.run) leg.free = [2.2, 2.2]
      else {
        const { edge, dir } = leg.run, mid = this.middle(leg)
        let lo = mid, hi = mid
        for (const s of edge.section.strips) if (s.kind !== 'park') { lo = Math.min(lo, s.from); hi = Math.max(hi, s.to) }
        leg.free = dir === 1 ? [hi - mid, mid - lo] : [mid - lo, hi - mid]
      }
    }
    return leg.free
  }
  /** The player has stood, or dawdled, in the way for a while, wherever they choose to stop: drive round them at walking pace, on the side with room, when nobody comes the other way. Undefined: not now. */
  private goRound(v: Vehicle, r: Rider, fore: number, riders: readonly Wheeled[]): number | undefined {
    if (fore < -v.len / 2 - 1.5 || fore > 25 || r.v > 1.2) return undefined
    if (v.round === undefined && (v.vexed ?? 0) < ROUND + (v.id % 3)) return undefined
    const leg = v.leg, h = leg.line.nearest(r.p), half = v.width / 2 + 0.35 + SQUEEZE, [left, right] = this.freeOf(leg)
    if (h.d > 6) return undefined
    const options = [h.side + half, h.side - half].filter((g) => (g > 0 ? g + v.width / 2 <= left : -g + v.width / 2 <= right)).sort((a, b) => Math.abs(a - (v.round ?? a)) - Math.abs(b - (v.round ?? b)) || Math.abs(a) - Math.abs(b))
    if (v.round !== undefined && options.length) return options[0] // begun: go through with it
    for (const g of options) if (Math.abs(g) < 0.5 || !leg.run || (this.freeBeside(v, 1) && (g < 0 || leg.run.edge.src.oneway || g + v.width / 2 <= this.leftEdge(leg) - leg.run.dir * this.middle(leg) || this.oncomingClear(v, riders)))) return g
    return undefined
  }
  private bikesLeft(leg: Leg) { const { edge, dir } = leg.run!, mid = this.middle(leg); return edge.section.strips.some((s) => s.kind === 'bike' && dir * ((s.from + s.to) / 2 - mid) > 0) && edge.src.oneway }
  private freeBeside(v: Vehicle, need: number) {
    if (need < 0.7) return true
    const { edge, dir } = v.leg.run!
    return !this.vehicles.some((o) => o !== v && o.kind !== 'bike' && o.leg.run?.edge === edge && o.leg.run.dir === dir && o.leg !== v.leg && Math.abs(o.s - v.s) < 14)
  }
  private oncomingClear(v: Vehicle, riders: readonly Rider[]) {
    const { edge, dir } = v.leg.run!, mine = v.s + (dir === 1 ? edge.trimA : edge.trimB)
    for (const r of riders) { // someone on a bike coming the other way has the same right to the lane
      if (apart(r.z, v.z)) continue
      const dx = r.p[0] - v.p[0], dy = r.p[1] - v.p[1], fore = dx * Math.cos(v.heading) + dy * Math.sin(v.heading), side = Math.abs(-dx * Math.sin(v.heading) + dy * Math.cos(v.heading))
      if (fore > -4 && fore < 75 && side < 7 && Math.cos(angleDiff(r.heading, v.heading)) < -0.5) return false
    }
    return !this.vehicles.some((o) => {
      if (o === v || o.kind === 'bike') return false
      if (o.leg.run?.edge === edge && o.leg.run.dir !== dir) { const theirs = edge.line.length - (o.s + (dir === 1 ? edge.trimB : edge.trimA)); return theirs > mine - 8 && theirs < mine + 70 }
      return !o.leg.run && o.leg.to?.edge === edge && o.leg.to.dir !== dir && edge.line.length - mine < 60
    })
  }
  /** Where a vehicle will be after so many metres, round the corner it is taking. */
  later(v: Vehicle, metres: number): Place { const q = this.lookahead(v, metres); return q ? { p: [q.p[0], q.p[1]], heading: q.heading } : { p: v.p, heading: v.heading } }
  /** The same for a front that moves over to `round` on the way there. */
  private veer(v: Vehicle, d: number, round: number): Place | null { const s = v.s + d + v.len / 2; return s <= v.leg.line.length ? v.leg.line.place(s, v.lat + clamp(round - v.lat, -0.6 * d, 0.6 * d), LOOK) : this.lookahead(v, d + v.len / 2) }
  /** The answer is LOOK itself: it holds until the next question. */
  private lookahead(v: Vehicle, d: number): Place | null {
    const s = v.s + d, leg = v.leg
    if (s <= leg.line.length) return leg.line.place(s, v.lat, LOOK)
    const over = s - leg.line.length
    if (leg.run) return v.next && over <= v.next.line.length ? v.next.line.place(over, 0, LOOK) : null
    const out = leg.after!
    return out.line.place(Math.min(over, out.line.length), 0, LOOK)
  }
  /** How far left a vehicle can lean before its side meets the kerb. */
  private roomLeft(v: Vehicle): number {
    const leg = v.leg.run ? v.leg : v.leg.after!, { edge, dir } = leg.run!
    return Math.max(0, (dir === 1 ? edge.section.left : edge.section.right) - dir * this.middle(leg) - v.width / 2 - 0.2)
  }
  private move(v: Vehicle, a: number, dt: number) {
    v.v = Math.max(0, v.v + clamp(a, -7, 2.5) * dt)
    v.s += v.v * dt
    v.stuck = v.v < 0.1 ? v.stuck + dt : 0; v.held = v.v < 0.1 && v.byRider ? v.held + dt : 0
    if (v.kind !== 'bike' && v.latGoal > 0) v.latGoal = Math.min(v.latGoal, this.roomLeft(v))
    if (v.round !== undefined && v.v > 0.05) v.lat += clamp(v.latGoal - v.lat, -0.7 * v.v * dt, 0.7 * v.v * dt)
    else v.lat += clamp(v.latGoal - v.lat, -1.3 * dt, 1.3 * dt) * Math.max(Math.abs(v.latGoal) < Math.abs(v.lat) ? 0.3 : 0, Math.min(1, v.v / 2)) // a stopped driver can still tuck back in
    while (v.s > v.leg.line.length) {
      if (v.leg.run) {
        if (!v.next) { v.s = v.leg.line.length; v.v = 0; v.stuck = Math.max(v.stuck, GIVE_UP + 1); break } // edge of the map
        this.trail(v); v.s -= v.leg.line.length; v.leg = v.next; v.next = null
      } else {
        this.trail(v); v.s -= v.leg.line.length
        v.leg = v.leg.after!
        v.cleared = false; v.waited = 0; v.arrived = 0
        this.plan(v)
      }
    }
    if (v.kind === 'bike') v.latGoal = v.leg.key[0] === 'c' ? -0.35 : 0
    const q = v.leg.line.place(v.s, v.lat, LOOK)
    v.p = [q.p[0], q.p[1]]
    if (this.ground) v.z = v.leg.run ? this.ground.on(v.leg.run.edge.id, v.p) : this.ground.height(v.p[0], v.p[1], v.z) // whose bridge it is is known on a street, and need not be looked for
    // Turn smoothly over corners in the path.
    v.heading = angleDiff(v.heading + clamp(angleDiff(q.heading, v.heading), -2.5 * dt, 2.5 * dt), 0)
  }
}

/** Intelligent Driver Model: speed up towards `top`, keep a gap that grows with speed. */
export function idm(v: number, top: number, gap: number, lead: number, bike: boolean): number {
  const A = bike ? 0.9 : 1.6, B = bike ? 1.8 : 2.2, s0 = bike ? 1 : 2, T = 1.2
  const free = 1 - (v / Math.max(0.1, top)) ** 4
  if (gap === Infinity) return A * Math.max(-2, free)
  const want = s0 + Math.max(0, v * T + (v * (v - lead)) / (2 * Math.sqrt(A * B)))
  return A * (Math.max(-2, free) - (want / Math.max(0.05, gap)) ** 2)
}
