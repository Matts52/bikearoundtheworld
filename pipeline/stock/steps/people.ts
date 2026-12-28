// People: rigged figures and motion-captured moves, made into one file that the game can draw as a crowd (src/render/crew.ts).
// Every figure gets three levels of detail, 53 bones instead of 80, and one picture that holds body, head and hair.
import sharp from 'sharp'
import * as THREE from 'three'
import { MeshoptSimplifier } from 'meshoptimizer'
import type { Row } from '../ledger.ts'
import { raw, write } from '../tools.ts'

// three's FBX loader wants a page to make pictures in. It gets a dead one: the pictures are read here instead.
const page = globalThis as Record<string, unknown>
page.window ??= globalThis; page.document ??= { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(_: string) {} }) }
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js')

const SIDES = ['L', 'R'] as const, PRE = 'Bip01_'
/** The bones that are kept, parents first. Everything in the face moves with the head. */
export const BONES: [name: string, parent: string | null][] = [['Pelvis', null], ['Spine', 'Pelvis'], ['Spine1', 'Spine'], ['Spine2', 'Spine1'], ['Neck', 'Spine2'], ['Head', 'Neck'],
  ...SIDES.flatMap((s): [string, string][] => [[`${s}_Thigh`, 'Pelvis'], [`${s}_Calf`, `${s}_Thigh`], [`${s}_Foot`, `${s}_Calf`], [`${s}_Toe0`, `${s}_Foot`], [`${s}_Clavicle`, 'Spine2'], [`${s}_UpperArm`, `${s}_Clavicle`], [`${s}_Forearm`, `${s}_UpperArm`], [`${s}_Hand`, `${s}_Forearm`],
    ...[0, 1, 2, 3, 4].flatMap((f): [string, string][] => [[`${s}_Finger${f}`, `${s}_Hand`], [`${s}_Finger${f}1`, `${s}_Finger${f}`], [`${s}_Finger${f}2`, `${s}_Finger${f}1`]])]),
  // What the right hand holds. It is folded away unless a clip shows it.
  ['Phone', 'R_Hand']]
const INDEX = new Map(BONES.map(([n], i) => [n, i]))
/** Corners at each level: all there are, then about this many triangles. */
const LEVELS = [1, 2200, 560]
/** Where the three pictures go in the joined one, as parts of it: left, top, width, height. */
const PLACES = { body: [0, 0, 1, 0.5625], head: [0, 0.5625, 0.625, 0.4375], hair: [0.625, 0.5625, 0.375, 0.4375] } as const
const SIZE = 1024
/** Frames each second, seconds used at most, and whether it runs round. The others run forward and back. */
const CLIPS = { walk: [30, 9, true], stroll: [30, 9, true], stand: [6, 9, false], wait: [8, 9, false], phone: [6, 9, false] } as const

/** From centimetres, y up, facing z to metres, facing x, with z to the right. */
const TURN = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)), TURNED = new THREE.Quaternion().setFromRotationMatrix(TURN), BACK = TURNED.clone().invert()
const place = (v: THREE.Vector3) => v.applyMatrix4(TURN).multiplyScalar(0.01), twist = (q: THREE.Quaternion) => TURNED.clone().multiply(q).multiply(BACK)
const load = (id: string, name: string) => { const b = raw(id, name); return new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, '') }
const plain = (n: string) => n.replace(PRE, '')
const upTo = (b: THREE.Object3D | null): number => { for (; b; b = b.parent) { const i = INDEX.get(plain(b.name)); if (i !== undefined) return i } return 0 }

function tga(b: Buffer): { data: Buffer; w: number; h: number; d: number } {
  const w = b.readUInt16LE(12), h = b.readUInt16LE(14), d = b[16] / 8, from = 18 + b[0], top = b[17] & 32, out = Buffer.alloc(w * h * d)
  if (b[2] !== 2) throw new Error('packed TGA')
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = from + ((top ? y : h - 1 - y) * w + x) * d, t = (y * w + x) * d; out[t] = b[s + 2]; out[t + 1] = b[s + 1]; out[t + 2] = b[s]; if (d > 3) out[t + 3] = b[s + 3] }
  return { data: out, w, h, d }
}
const open = (id: string, name: string) => { const t = tga(raw(id, name)); return sharp(t.data, { raw: { width: t.w, height: t.h, channels: t.d as 3 | 4 } }) }

interface Corner { p: THREE.Vector3; n: THREE.Vector3; u: number; v: number; bones: number[]; weights: number[] }
interface Rest { p: THREE.Vector3; q: THREE.Quaternion }
interface Figure { rest: Rest[]; levels: { corners: Corner[]; ids: Uint32Array }[]; /** Corners of the full model, body only, for finding the ground. */ soles: Corner[] }

function figure(id: string): Figure {
  const root = load(id, 'model.fbx'); root.updateMatrixWorld(true)
  let mesh!: THREE.SkinnedMesh; root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) mesh = o as THREE.SkinnedMesh })
  const g = mesh.geometry, at = g.attributes, bones = mesh.skeleton.bones, kept = bones.map(upTo), materials = [mesh.material].flat(), rest: Rest[] = []
  const M = new THREE.Matrix4(), S = new THREE.Vector3()
  bones.forEach((b, i) => { const k = INDEX.get(plain(b.name)); if (k === undefined) return; const p = new THREE.Vector3(), q = new THREE.Quaternion(); M.copy(mesh.skeleton.boneInverses[i]).invert().decompose(p, q, S); rest[k] = { p: place(p), q: twist(q) } })
  for (const [k, [n]] of BONES.entries()) if (!rest[k] && n !== 'Phone') throw new Error(`${id} has no ${n}`)
  // The phone lies in the palm, between the thumb and the fingers.
  const hand = rest[INDEX.get('R_Hand')!], thumb = rest[INDEX.get('R_Finger01')!].p, tip = rest[INDEX.get('R_Finger21')!].p, last = INDEX.get('Phone')!
  rest[last] = { p: thumb.clone().lerp(tip, 0.5), q: hand.q.clone() }
  const corners: Corner[] = [], ids: number[] = [], seen = new Map<string, number>(), soft: boolean[] = [], n = new THREE.Vector3()
  for (const part of g.groups) {
    const name = materials[part.materialIndex!].name, kind = /head/.test(name) ? 'head' : /opacity/.test(name) ? 'hair' : 'body', [l, t, w, h] = PLACES[kind]
    for (let i = part.start; i < part.start + part.count; i++) {
      const k = g.index ? g.index.getX(i) : i, p = place(new THREE.Vector3().fromBufferAttribute(at.position, k).applyMatrix4(mesh.bindMatrix)); n.fromBufferAttribute(at.normal, k).transformDirection(mesh.bindMatrix).applyMatrix4(TURN).normalize()
      const u = l + Math.min(1, Math.max(0, at.uv.getX(k))) * w, v = t + (1 - Math.min(1, Math.max(0, at.uv.getY(k)))) * h
      const share = new Map<number, number>(); for (let j = 0; j < 4; j++) { const x = at.skinWeight.getComponent(k, j); if (x > 0) { const b = kept[at.skinIndex.getComponent(k, j)]; share.set(b, (share.get(b) ?? 0) + x) } }
      const list = [...share].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = list.reduce((a, [, x]) => a + x, 0) || 1; while (list.length < 4) list.push([0, 0])
      const key = [p.x, p.y, p.z, n.x, n.y, n.z].map((x) => x.toFixed(4)).join() + [u, v].map((x) => x.toFixed(5)).join() + kind
      let c = seen.get(key); if (c === undefined) { seen.set(key, (c = corners.length)); corners.push({ p, n: n.clone(), u, v, bones: list.map(([b]) => b), weights: list.map(([, x]) => x / sum) }); soft.push(kind === 'hair') }
      ids.push(c)
    }
  }
  const soles = corners.slice()
  // Lashes are too fine to be seen from more than a few metres off: hair cards smaller than a thumbnail go in the lower levels.
  const lash = (a: number, b: number, c: number) => soft[a] && corners[a].p.distanceTo(corners[b].p) + corners[b].p.distanceTo(corners[c].p) + corners[c].p.distanceTo(corners[a].p) < 0.035
  const few: number[] = []; for (let i = 0; i < ids.length; i += 3) if (!lash(ids[i], ids[i + 1], ids[i + 2])) few.push(ids[i], ids[i + 1], ids[i + 2])
  const flat = new Float32Array(corners.flatMap((c) => c.p.toArray())), more = new Float32Array(corners.flatMap((c) => [...c.n.toArray(), c.u, c.v]))
  const levels = LEVELS.map((want) => {
    let list: Uint32Array = new Uint32Array(ids)
    if (want > 1) {
      ;[list] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(few), flat, 3, more, 5, [0.25, 0.25, 0.25, 1.2, 1.2], null, want * 3, 1, want < 1000 ? ['Permissive'] : [])
      if (list.length > want * 3 * 1.15) [list] = MeshoptSimplifier.simplifyWithAttributes(list, flat, 3, more, 5, [0.05, 0.05, 0.05, 0.3, 0.3], null, want * 3, 1, ['Permissive'])
    }
    const used = new Map<number, number>(), out: Corner[] = [], put = new Uint32Array(list.length); list.forEach((k, i) => { let c = used.get(k); if (c === undefined) { used.set(k, (c = out.length)); out.push(corners[k]) } put[i] = c })
    return { corners: out, ids: put }
  })
  // The phone itself: a dark slab with rounded corners is more than it needs, so a slab. It lies along the fingers.
  const along = new THREE.Vector3().subVectors(tip, hand.p).normalize(), wide = new THREE.Vector3().subVectors(rest[INDEX.get('R_Finger1')!].p, rest[INDEX.get('R_Finger4')!].p).normalize(), up = new THREE.Vector3().crossVectors(along, wide).normalize(); wide.crossVectors(up, along)
  const slab = new THREE.BoxGeometry(0.145, 0.009, 0.07), sp = slab.attributes.position, sn = slab.attributes.normal, B = new THREE.Matrix4().makeBasis(along, up, wide), base = rest[last].p
  for (const l of levels) { const from = l.corners.length; for (let i = 0; i < sp.count; i++) l.corners.push({ p: new THREE.Vector3().fromBufferAttribute(sp, i).applyMatrix4(B).add(base), n: new THREE.Vector3().fromBufferAttribute(sn, i).transformDirection(B), u: 0.9995, v: 0.9995, bones: [last, 0, 0, 0], weights: [1, 0, 0, 0] }); const j = new Uint32Array(l.ids.length + slab.index!.count); j.set(l.ids); slab.index!.array.forEach((k, i) => { j[l.ids.length + i] = from + k }); l.ids = j }
  return { rest, levels, soles }
}

/** One move, as where the hips are and which way every bone points, frame by frame. */
interface Clip { frames: number; seconds: number; turns: THREE.Quaternion[][]; hips: THREE.Vector3[]; /** Height of the hips of whoever was filmed, standing. */ tall: number }
function clip(name: string, kind: keyof typeof CLIPS): Clip {
  const root = load('rocketbox-moves', `${name}.fbx`), take = root.animations[0], mixer = new THREE.AnimationMixer(root), [rate, most, round] = CLIPS[kind]; mixer.clipAction(take).play()
  const seconds = Math.min(most, take.duration), frames = Math.round(seconds * rate), found = BONES.map(([n]) => root.getObjectByName(PRE + n)), turns: THREE.Quaternion[][] = [], hips: THREE.Vector3[] = []
  const leg = ['L_Thigh', 'L_Calf', 'L_Foot'].map((n) => root.getObjectByName(PRE + n)!); let tall = 0
  for (let f = 0; f < frames; f++) {
    mixer.setTime(Math.min(take.duration - 1e-4, (f / (round ? frames : frames - 1)) * seconds)); root.updateMatrixWorld(true)
    turns.push(found.map((b) => twist(b ? b.getWorldQuaternion(new THREE.Quaternion()) : found[INDEX.get('R_Hand')!]!.getWorldQuaternion(new THREE.Quaternion())))); hips.push(place(found[0]!.getWorldPosition(new THREE.Vector3())))
    if (!f) { const [a, b, c] = leg.map((o) => o.getWorldPosition(new THREE.Vector3())); tall = (a.distanceTo(b) + b.distanceTo(c)) / 100 }
  }
  const mid = hips.reduce((a, h) => a.add(h), new THREE.Vector3()).divideScalar(frames); for (const h of hips) { h.x -= mid.x; h.z -= mid.z }
  return { frames, seconds, turns, hips, tall }
}
/** Where every bone of a figure is in one frame. The game does the same sum (src/render/crew.ts). */
function stand(rest: Rest[], turns: THREE.Quaternion[], hips: THREE.Vector3): THREE.Vector3[] {
  const at: THREE.Vector3[] = []
  BONES.forEach(([, parent], k) => { if (parent === null) { at[k] = hips; return } const j = INDEX.get(parent)!; at[k] = rest[k].p.clone().sub(rest[j].p).applyQuaternion(rest[j].q.clone().invert()).applyQuaternion(turns[j]).add(at[j]) })
  return at
}

export async function build(rows: Row[]): Promise<number> {
  await MeshoptSimplifier.ready
  const who = rows.filter((r) => r.id !== 'rocketbox-moves'), clips = new Map<string, Clip>(); for (const s of ['f', 'm']) for (const k of Object.keys(CLIPS) as (keyof typeof CLIPS)[]) clips.set(`${s}-${k}`, clip(`${s}-${k}`, k))
  const chunks: Buffer[] = []; let at = 0, bytes = 0
  const put = (a: Int16Array | Uint16Array | Uint8Array) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = Buffer.alloc((4 - (b.length % 4)) % 4), from = at; chunks.push(b, pad); at += b.length + pad.length; return from }
  const people = who.map((r) => {
    const f = figure(r.id), sex = /female/.test(r.id) ? 'f' : 'm', leg = (a: string, b: string) => f.rest[INDEX.get(a)!].p.distanceTo(f.rest[INDEX.get(b)!].p), long = leg('L_Thigh', 'L_Calf') + leg('L_Calf', 'L_Foot')
    const levels = f.levels.map(({ corners, ids }) => {
      const where = new Int16Array(corners.length * 3), slant = new Uint8Array(corners.length * 2), uv = new Uint16Array(corners.length * 2), bones = new Uint8Array(corners.length * 4), weights = new Uint8Array(corners.length * 4)
      corners.forEach((c, i) => {
        where.set(c.p.toArray().map((x) => Math.round(x * 14000)), i * 3)
        const l = Math.abs(c.n.x) + Math.abs(c.n.y) + Math.abs(c.n.z); let a = c.n.x / l, b = c.n.z / l; if (c.n.y < 0) [a, b] = [(1 - Math.abs(b)) * (a < 0 ? -1 : 1), (1 - Math.abs(a)) * (b < 0 ? -1 : 1)]
        slant.set([a, b].map((x) => Math.round((x * 0.5 + 0.5) * 255)), i * 2); uv.set([c.u, c.v].map((x) => Math.round(x * 65535)), i * 2); bones.set(c.bones, i * 4)
        const w = c.weights.map((x) => Math.round(x * 255)); w[0] += 255 - w.reduce((p, q) => p + q, 0); weights.set(w, i * 4)
      })
      return { corners: corners.length, triangles: ids.length / 3, where: put(where), slant: put(slant), uv: put(uv), bones: put(bones), weights: put(weights), ids: put(new Uint16Array(ids)) }
    })
    // How far to lift each move so that the lowest foot touches the ground, and how far one round of a walk goes when no foot slides.
    const low = f.soles.filter((c) => c.p.y < 0.12), v = new THREE.Vector3(), w = new THREE.Vector3(), moves: Record<string, { lift: number; stride: number }> = {}
    for (const k of Object.keys(CLIPS) as (keyof typeof CLIPS)[]) {
      const c = clips.get(`${sex}-${k}`)!, scale = long / c.tall, turn = f.rest.map((q, b) => c.turns.map((t) => t[b].clone().multiply(q.q.clone().invert()))), foot: { x: number; y: number }[][] = [[], []]; const lows: number[] = []
      for (let i = 0; i < c.frames; i++) {
        const joints = stand(f.rest, c.turns[i], c.hips[i].clone().multiplyScalar(scale)); let least = 9
        for (const s of low) { v.set(0, 0, 0); s.bones.forEach((b, j) => { if (s.weights[j]) v.addScaledVector(w.copy(s.p).sub(f.rest[b].p).applyQuaternion(turn[b][i]).add(joints[b]), s.weights[j]) }); least = Math.min(least, v.y) }
        lows.push(least); SIDES.forEach((s, j) => { const p = joints[INDEX.get(`${s}_Toe0`)!]; foot[j][i] = { x: p.x, y: p.y } })
      }
      let far = 0; if (CLIPS[k][2]) for (let i = 0; i < c.frames; i++) { const j = (i + 1) % c.frames, s = foot[0][i].y + foot[0][j].y < foot[1][i].y + foot[1][j].y ? 0 : 1; far += foot[s][i].x - foot[s][j].x }
      moves[k] = { lift: -lows.sort((a, b) => a - b)[Math.floor(lows.length * 0.2)], stride: far }
    }
    console.log(r.id.padEnd(20), levels.map((l) => l.triangles).join(' '), Object.entries(moves).map(([k, m]) => `${k} ${m.lift.toFixed(3)} ${m.stride.toFixed(2)}`).join('  '))
    return { id: r.id, sex, long, rest: f.rest.map((q) => [...q.p.toArray(), ...q.q.toArray()].map((x) => +x.toFixed(5))), levels, moves }
  })
  const moves = Object.fromEntries([...clips].map(([name, c]) => {
    const turns = new Int16Array(c.frames * BONES.length * 4); c.turns.forEach((f, i) => f.forEach((q, b) => turns.set(q.toArray().map((x) => Math.round(x * 32767)), (i * BONES.length + b) * 4)))
    return [name, { frames: c.frames, seconds: c.seconds, tall: c.tall, round: CLIPS[name.slice(2) as keyof typeof CLIPS][2], turns: put(turns), hips: c.hips.map((h) => h.toArray().map((x) => +x.toFixed(4))) }]
  }))
  bytes += write('people/people.bin', Buffer.concat(chunks)); bytes += write('people/people.json', JSON.stringify({ size: SIZE, bones: BONES, riders: who.flatMap((r, i) => ('body-slope.tga' in r.files ? [i] : [])), people, moves }))
  // One picture for each person, joined four and four. Holes in the hair cards are kept as a picture of their own.
  const box = (k: keyof typeof PLACES) => { const [l, t, w, h] = PLACES[k].map((x) => Math.round(x * SIZE)); return { left: l, top: t, width: w, height: h } }
  const sheets = await Promise.all(who.map(async (r) => {
    const fit = async (name: string, k: keyof typeof PLACES) => open(r.id, name).removeAlpha().resize(box(k).width, box(k).height, { fit: 'fill' }).png().toBuffer(), hair = 'hair.tga' in r.files
    const over = [{ input: await fit('body.tga', 'body'), ...box('body') }, { input: await fit('head.tga', 'head'), ...box('head') }, ...(hair ? [{ input: await fit('hair.tga', 'hair'), ...box('hair') }] : []), { input: { create: { width: 6, height: 6, channels: 3 as const, background: '#0b0c0e' } }, left: SIZE - 6, top: SIZE - 6 }]
    const holes = hair ? await open(r.id, 'hair.tga').extractChannel(3).resize(box('hair').width, box('hair').height, { fit: 'fill' }).raw().toBuffer() : null, solid = Buffer.alloc(SIZE * SIZE, 255), h = box('hair')
    if (holes) for (let y = 0; y < h.height; y++) for (let x = 0; x < h.width; x++) if (y < h.height - 6 || x < h.width - 6) solid[(h.top + y) * SIZE + h.left + x] = holes[y * h.width + x]
    return { colour: await sharp({ create: { width: SIZE, height: SIZE, channels: 3, background: '#3a3430' } }).composite(over).removeAlpha().raw().toBuffer(), solid }
  }))
  for (let i = 0; i < sheets.length; i += 4) {
    const few = sheets.slice(i, i + 4), tall = { width: SIZE, height: SIZE * few.length }
    bytes += write(`people/skins-${i / 4}.avif`, await sharp(Buffer.concat(few.map((s) => s.colour)), { raw: { ...tall, channels: 3 } }).avif({ quality: 60, effort: 2 }).toBuffer())
    bytes += write(`people/holes-${i / 4}.avif`, await sharp(Buffer.concat(few.map((s) => s.solid)), { raw: { ...tall, channels: 1 } }).avif({ quality: 50, effort: 2 }).toBuffer())
  }
  // The rider is always in the middle of the picture, so whoever can be the rider has a sharper one, and one of the folds in the cloth.
  for (const [i, r] of who.entries()) if ('body-slope.tga' in r.files) for (const [end, body, head, ground, quality] of [['', 'body.tga', 'head.tga', '#3a3430', 62], ['-slope', 'body-slope.tga', 'head-slope.tga', '#8080ff', 64]] as const) {
    const big = (k: keyof typeof PLACES) => { const b = box(k); return { left: b.left * 2, top: b.top * 2, width: b.width * 2, height: b.height * 2 } }, fit = (name: string, k: keyof typeof PLACES) => open(r.id, name).removeAlpha().resize(big(k).width, big(k).height, { fit: 'fill' }).png().toBuffer()
    const over = [{ input: await fit(body, 'body'), ...big('body') }, { input: await fit(head, 'head'), ...big('head') }, ...(!end && 'hair.tga' in r.files ? [{ input: await fit('hair.tga', 'hair'), ...big('hair') }] : [])]
    bytes += write(`people/rider-${i}${end}.avif`, await sharp({ create: { width: SIZE * 2, height: SIZE * 2, channels: 3, background: ground } }).composite(over).avif({ quality, chromaSubsampling: '4:4:4', effort: 2 }).toBuffer())
  }
  return bytes
}
