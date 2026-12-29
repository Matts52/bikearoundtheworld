// Sights that can be seen from far away, so they stand from the start and not tile by tile. Where they stand, their outlines and heights are the pack's (streets.landmarks).
// The shapes above the outline are our own simplified models, made after looking at dated photos on Wikimedia Commons: the Flame Towers in flames.ts, the Maiden Tower 2014, 2016 and 2025. No photo is stored or copied.
// INVENTED: the Maiden Tower's low side wall and turret, which the map does not have.
import * as THREE from 'three/webgpu'
import type { Vec } from '../geo/coords.ts'
import { dist } from '../geo/polyline.ts'
import { hash, rng } from '../geo/random.ts'
import type { City } from '../world/city.ts'
import { outline, roofOf } from '../world/fronts.ts'
import { type Landmark, type PackTile, tileOf } from '../world/pack.ts'
import { rubber } from './bikeways.ts'
import { flame } from './flames.ts'
import { front } from './landmarks.ts'
import type { Model } from './model.ts'
import { quays } from './quay.ts'
import { rounded, Shell } from './shell.ts'
import { carpetMuseum, crescent, fourSeasons, governmentHouse, hilton, ismailiyya, juma, philharmonic, puppetTheatre, shirvanshahs, tazaPir } from './sights-baku.ts'
import { bridgeArch, chrysler, cityHall as newYorkCityHall, clocktower, condict, cooper, domino, eldridge, empireState, empireStores, graceChurch, jarmulowsky, liberty, municipal, oneWtc, park432, police, savingsBank, savingsBankDome, spruce, vanderbilt, washingtonArch, woolworth } from './sights-new-york.ts'
import { cityHall, coit, conservatory, ferry, salesforce, stMary, sutro, transamerica } from './sights-san-francisco.ts'
import { ghirardelli, grace as graceCathedral, oraclePark, peterPaul } from './sights-san-francisco-bay.ts'
import { beachChalet, deYoung, dutchWindmill, missionHigh, murphyWindmill, spreckels, stIgnatius } from './sights-san-francisco-west.ts'
import { bessborough, eastTower, nutrien } from './sights-saskatoon.ts'
import { knox, stJohn, stPaul, thirdAvenue } from './sights-saskatoon-churches.ts'
import { broadway, cityHall as saskatoonCityHall, cpStation, remai, senator, sturdyStone, vimy } from './sights-saskatoon-town.ts'
import { isWall, walls } from './walls.ts'

const SAND = '#cdb48c', COURSE = 0.8
/** The outline drawn in or out by so many metres. */
const grown = (ring: Vec[], by: number): Vec[] => ring.map((p, i) => { const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length], L = dist(a, b) || 1; return [p[0] + ((b[1] - a[1]) / L) * by, p[1] - ((b[0] - a[0]) / L) * by] })
/** A wall round an outline between two heights, which may lean. */
const round = (s: Shell, a: Vec[], z0: number, b: Vec[], z1: number, colour: THREE.Color) => a.forEach((p, i) => { const j = (i + 1) % a.length; s.quad([...p, z0], [...a[j], z0], [...b[j], z1], [...b[i], z1], colour) })
/** The Maiden Tower: a round body and a narrow round-ended buttress. Courses of stone stand out from the upper part one over the other; below it is smooth and a little wider. */
function maiden(l: Landmark, city: City): THREE.Mesh {
  const s = new Shell(), base = outline(l.pts), { ring } = rounded(base, 1.05, 9), { low, top } = roofOf(city.ground, l.pts, l.h), z0 = low - 1, tall = top - low, ribs = low + tall * 0.44, rim = top - 1.7, chance = rng(hash(l.id)), sand = new THREE.Color(SAND), c = new THREE.Color(), dim = (k: number) => c.copy(sand).multiplyScalar(k)
  for (let z = z0; z < ribs - 0.01;) { const next = Math.min(ribs, z + 1.6), lean = (h: number) => grown(ring, 0.75 * Math.max(0, (ribs - h) / (ribs - low)) ** 1.5); round(s, lean(z), z, lean(next), next, dim(0.86 + chance() * 0.07)); z = next }
  for (let z = ribs, n = Math.round((rim - ribs) / COURSE), step = (rim - ribs) / n, k = 0; k < n; k++, z += step) { round(s, ring, z, grown(ring, 0.24), z + 0.02, dim(0.42)); round(s, grown(ring, 0.24), z + 0.02, ring, z + step, dim(0.9 + chance() * 0.1)) }
  round(s, ring, rim, ring, top - 0.4, dim(0.97)); round(s, ring, top - 0.4, grown(ring, 0.2), top - 0.35, dim(0.6)); round(s, grown(ring, 0.2), top - 0.35, grown(ring, 0.2), top, dim(1)); s.lid(grown(ring, 0.2), top, dim(0.8))
  // The round body by itself. The buttress leaves it to the east, so its west, north and south sides give the circle.
  const far = base.reduce((a, b) => (b[0] > a[0] ? b : a)), ys = base.map((p) => p[1]), R = (Math.max(...ys) - Math.min(...ys)) / 2, hub: Vec = [Math.min(...base.map((p) => p[0])) + R, (Math.max(...ys) + Math.min(...ys)) / 2]
  // Slits towards the sea and the door towards the Old City, where the photos have them.
  const slot = (deg: number, z: number, w: number, h: number) => { const a = (deg * Math.PI) / 180, n: Vec = [Math.cos(a), Math.sin(a)], at = (side: number, out: number): Vec => [hub[0] + n[0] * out - n[1] * side, hub[1] + n[1] * out + n[0] * side], r = R + (z < ribs - 3 ? 0.62 : 0.3), q = [at(-w / 2, r - 1.2), at(w / 2, r - 1.2), at(w / 2, r), at(-w / 2, r)].reverse(); round(s, outline(q), z, outline(q), z + h, dim(0.2)) }
  for (const [deg, share, w, h] of [[-2, 0.9, 0.35, 1], [2, 0.8, 0.35, 1.1], [13, 0.73, 0.35, 0.9], [21, 0.64, 0.35, 0.8], [-43, 0.57, 0.35, 0.9], [-43, 0.48, 0.35, 1.2]]) slot(deg, low + tall * share, w, h)
  const door = (171 * Math.PI) / 180; slot(171, city.ground.height(hub[0] + Math.cos(door) * (R + 1), hub[1] + Math.sin(door) * (R + 1)) - 0.4, 1.5, 2.7)
  // The buttress is thicker up to 0.58 of the height, and a low wall with a round end leaves it towards the north-east. Neither is on the map.
  const m = Math.atan2(far[1] - hub[1], far[0] - hub[0]), post = (at: Vec, turn: number, long: number, half: number, z1: number, k: number) => {
    const plan: Vec[] = [[-long / 2, -half], [long / 2 - half, -half], ...Array.from({ length: 9 }, (_, i): Vec => { const a = -Math.PI / 2 + ((i + 1) / 10) * Math.PI; return [long / 2 - half + Math.cos(a) * half, Math.sin(a) * half] }), [long / 2 - half, half], [-long / 2, half]]
    const put = (by: number) => grown(plan, by).map(([x, y]): Vec => [at[0] + x * Math.cos(turn) - y * Math.sin(turn), at[1] + x * Math.sin(turn) + y * Math.cos(turn)])
    for (let z = z0; z < z1 - 0.01;) { const next = Math.min(z1, z + 1.6), lean = (h: number) => 0.7 * Math.max(0, (z1 - h) / (z1 - low)) ** 1.5; round(s, put(lean(z)), z, put(lean(next)), next, dim(k + chance() * 0.08)); z = next }
    s.lid(put(0), z1, dim(0.75))
  }
  post([far[0] - Math.cos(m) * 2.6, far[1] - Math.sin(m) * 2.6], m, 6, 2.1, low + tall * 0.58, 0.9)
  post([far[0] + Math.cos(NNE) * 5 - Math.cos(m) * 4.2, far[1] + Math.sin(NNE) * 5 - Math.sin(m) * 4.2], NNE, 13, 2.5, low + tall * 0.42, 0.86)
  // A half-round turret against the north side, in photos of 2014 to 2025. Not on the map either.
  const north = (66 * Math.PI) / 180, flank = Math.max(...ring.filter((p) => Math.abs(Math.atan2(p[1] - hub[1], p[0] - hub[0]) - north) < 0.12).map((p) => dist(p, hub))); post([hub[0] + Math.cos(north) * (flank + 0.6), hub[1] + Math.sin(north) * (flank + 0.6)], north, 6, 2.3, low + tall * 0.36, 0.95)
  return s.mesh(l.name)
}
/** Which way the low wall leaves the Maiden Tower: the line of the quarter's edge on the map. */
const NNE = Math.PI / 3
const middle = (ring: Vec[]): Vec => [ring.reduce((t, p) => t + p[0], 0) / ring.length, ring.reduce((t, p) => t + p[1], 0) / ring.length]

/** The models built of walls and solid pieces, by the pack's name for each. */
export const MODELS: Record<string, (l: Landmark, city: City) => Model> = {
  transamerica, coit, salesforce, ferry, 'city-hall': cityHall, sutro, 'st-mary': stMary, conservatory,
  woolworth, spruce, arch: washingtonArch, 'ny-city-hall': newYorkCityHall, 'one-wtc': oneWtc, 'empire-state': empireState, chrysler, liberty, 'savings-bank': savingsBank,
  bessborough, nutrien, 'river-landing-east': eastTower,
  municipal, 'bridge-arch': bridgeArch, clocktower, 'empire-stores': empireStores, domino, 'savings-bank-dome': savingsBankDome, eldridge, jarmulowsky, grace: graceChurch, cooper, condict, police, vanderbilt, 'park-432': park432,
  'government-house': governmentHouse, 'carpet-museum': carpetMuseum, shirvanshahs, juma, ismailiyya, philharmonic, 'taza-pir': tazaPir, puppet: puppetTheatre, 'four-seasons': fourSeasons, hilton, crescent,
  'dutch-windmill': dutchWindmill, 'murphy-windmill': murphyWindmill, 'st-ignatius': stIgnatius, 'de-young': deYoung, 'mission-high': missionHigh, spreckels, 'beach-chalet': beachChalet, 'peter-paul': peterPaul, 'grace-cathedral': graceCathedral, 'oracle-park': oraclePark, 'ghirardelli-sign': ghirardelli,
  'st-paul': stPaul, 'st-john': stJohn, knox, vimy, 'saskatoon-city-hall': saskatoonCityHall, 'third-avenue': thirdAvenue, senator, 'sturdy-stone': sturdyStone, 'remai-modern': remai, 'broadway-theatre': broadway, 'cp-station': cpStation,
}
/** Those too low to be seen from across the city: built with the tile they stand on, and a plain block from afar, as every house is. */
const WITH_TILE = new Set(['dutch-windmill', 'murphy-windmill', 'spreckels', 'beach-chalet', 'grace-cathedral', 'oracle-park', 'ghirardelli-sign', 'knox', 'vimy', 'saskatoon-city-hall', 'third-avenue', 'senator', 'sturdy-stone', 'remai-modern', 'broadway-theatre', 'cp-station',
  'eldridge', 'jarmulowsky', 'grace', 'cooper', 'condict', 'police', 'juma', 'ismailiyya', 'philharmonic', 'puppet'])
/** Those with a shape of another kind, by the map's own record. A sight without a model is drawn in its tile like any building. */
const FLAMES = ['w253081850', 'w253082095', 'w253081914'], MAIDEN = 'w299418016'
/** `skip` are the buildings they take the place of, `outlines` where those stand and where a sight beyond the riding area does: the city as drawn from afar has no block there. `late`: sights that come with a tile, by its key; their buildings are in `skip`, and their blocks stay in the city as drawn from afar. */
export interface Sights { meshes: THREE.Mesh[]; skip: Set<number>; outlines: Vec[][]; late: Map<string, Landmark[]> }
/** Builds them a piece at a time, so the caller can let the page breathe in between. `all`: those that come with their tile too. */
export function* sights(city: City, all = false): Generator<void, Sights> {
  const marks = city.streets.landmarks ?? [], flames = marks.filter((l) => FLAMES.includes(l.id)), hub = middle(flames.map((l) => middle(l.pts))), meshes: THREE.Mesh[] = [], skip = new Set<number>(), outlines: Vec[][] = [], late: Sights['late'] = new Map()
  for (const l of marks) {
    if (!all && WITH_TILE.has(l.id)) { const key = tileOf(l.pts[0], city.info.tiles.size); late.set(key, [...(late.get(key) ?? []), l]); for (const b of [l, ...(l.also ?? [])]) if (b.building !== undefined) skip.add(b.building); continue }
    const made = FLAMES.includes(l.id) ? [flame(l, city, hub)] : l.id === MAIDEN ? [maiden(l, city)] : MODELS[l.id]?.(l, city).meshes() ?? front(l, city)
    if (!made) continue
    meshes.push(...made); for (const b of [l, ...(l.also ?? [])]) { outlines.push(b.pts); if (b.building !== undefined) skip.add(b.building) }
    yield
  }
  meshes.push(...(yield* walls(city)))
  const low = rubber(city); if (low) meshes.push(low)
  meshes.push(...(yield* quays(city)))
  return { meshes, skip, outlines, late }
}
/** Builds the sights that come with a tile, one in each step. */
export function* lateSights(city: City, list: Landmark[] = []): Generator<void, THREE.Mesh[]> { const out: THREE.Mesh[] = []; for (const l of list) { out.push(...(MODELS[l.id]?.(l, city).meshes() ?? [])); yield } return out }
/** All of them at once, without waiting for a tile. */
export function monuments(city: City): Sights { const work = sights(city, true); for (;;) { const s = work.next(); if (s.done) return s.value } }
/** The buildings of a tile that are not drawn with it: those with a model of their own, and the walls of an old city. */
export function elsewhere(city: City, buildings: PackTile['buildings'], own: Set<number>): Set<number> { const out = new Set(own); for (const b of buildings) if (isWall(city, b.ring)) out.add(b.id); return out }
