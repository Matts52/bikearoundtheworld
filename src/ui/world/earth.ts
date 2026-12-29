// Draws the earth: one picture by day, its lights by night, clouds that drift, and closer pictures of the city being flown to.
// Plain WebGL in one small file, so that the map is there long before three.js is. It runs in a worker where the browser can: loading a city keeps the page busy, and the flight goes on.
import { BOXES, type Cam, flight, sunAt, xOf } from './chart.ts'

/** Widths of the earth that the clouds drift in a second, and the frames a second drawn when nothing else moves. */
const DRIFT = 0.00022, IDLE = 10
const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`
const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 size; uniform vec3 cam; uniform float tilt, time, cover, ready, sharp, white; uniform vec2 sun; uniform vec4 pins[8];
uniform sampler2D day, fine, sky, box0, box1, box2, lights; uniform vec4 at0, at1, at2; uniform vec3 have;
out vec4 to;
const float PI = 3.14159265;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float puffs(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= .5; } return s; }
// A smooth picture where it is drawn larger than it is. The slopes are given: the seam at 180 degrees has none of its own.
vec4 soft(sampler2D t, vec2 uv, vec2 dx, vec2 dy) {
  vec2 n = vec2(textureSize(t, 0)); vec2 a = dx * n, b = dy * n;
  if (max(dot(a, a), dot(b, b)) > .7) return textureGrad(t, uv, dx, dy);
  vec2 p = uv * n - .5, f = fract(p); p -= f;
  vec2 f2 = f * f, f3 = f2 * f, w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, h0 = (p - .5 + w1 / g0) / n, h1 = (p + 1.5 + w3 / g1) / n;
  return (textureLod(t, h0, 0.) * g0.x + textureLod(t, vec2(h1.x, h0.y), 0.) * g1.x) * g0.y + (textureLod(t, vec2(h0.x, h1.y), 0.) * g0.x + textureLod(t, h1, 0.) * g1.x) * g1.y;
}
// at: middle in degrees, and half its size.
vec3 closer(vec3 under, sampler2D t, vec4 at, float have, vec2 deg) {
  vec2 q = (deg - at.xy) / at.zw, uv = vec2(q.x, -q.y) * .5 + .5, dx = dFdx(uv), dy = dFdy(uv); float edge = max(abs(q.x), abs(q.y));
  if (have <= 0. || edge >= 1.) return under;
  vec3 c = soft(t, uv, dx, dy).rgb; float grain = max(length(dx), length(dy)) * float(textureSize(t, 0).x);
  return mix(under, c, have * smoothstep(1., .72, edge) * smoothstep(9., 3., grain) * smoothstep(.0, .035, dot(c, vec3(.33))));
}
void main() {
  vec2 v = gl_FragCoord.xy / size - .5; v.y *= -size.y / size.x;
  float deep = 1. / max(.2, 1. + tilt * .95 * v.y); // the far side is at the top
  vec2 m = cam.xy + v * deep * cam.z;
  float lat = atan(sinh(PI * (1. - 2. * m.y))), lon = m.x * 360. - 180.; vec2 uv = vec2(m.x, .5 - lat / PI), dx = dFdx(uv), dy = dFdy(uv), deg = vec2(lon, degrees(lat));
  vec3 c = mix(soft(day, uv, dx, dy).rgb, soft(fine, uv, dx, dy).rgb, sharp);
  float mid = floor((lon - at0.x + 180.) / 360.) * 360.; vec2 d = vec2(lon - mid, deg.y);
  c = closer(c, box0, at0, have.x, d); c = closer(c, box1, at1, have.y, d); c = closer(c, box2, at2, have.z, d);
  c = pow(c, vec3(2.2));
  float water = smoothstep(.0, .05, c.b - max(c.r, c.g) * 1.05);
  // The sun, and how high it stands here.
  float sl = radians(sun.y), up = sin(lat) * sin(sl) + cos(lat) * cos(sl) * cos(radians(lon - sun.x)), light = smoothstep(-.16, .3, up), dusk = smoothstep(-.2, .02, up) * smoothstep(.34, .04, up);
  float far = smoothstep(.02, .16, cam.z); // clouds and night belong to the view from far away
  light = mix(1., light, far); dusk *= far; up = mix(.8, up, far);
  vec3 sunny = mix(vec3(1.2, .96, .78), vec3(1.16, 1.12, 1.05), smoothstep(.05, .5, up)) * (.62 + .75 * max(up, 0.));
  vec2 drift = vec2(-time * ${DRIFT}, 0.), lean = vec2(.0016 * sin(radians(lon - sun.x)), -.0008);
  float sees = soft(sky, uv + drift, dx, dy).r, lamps = soft(lights, uv, dx, dy).r;
  float low = smoothstep(-66., -48., deg.y) * smoothstep(78., 66., deg.y) * ready * far;
  float cloud = smoothstep(.3, 1., sees) * low, shade = smoothstep(.3, 1., soft(sky, uv + drift + lean, dx, dy).r) * low;
  // Clear air over the cities.
  for (int i = 0; i < 8; i++) { if (pins[i].z == 0.) break; vec2 q = vec2(mod(lon - pins[i].x + 180., 360.) - 180., (deg.y - pins[i].y) * 1.35) / 9.; float open = 1. - .92 * exp(-dot(q, q)); cloud *= open; shade *= open; }
  cloud *= .8;
  vec3 lit = c * sunny * (1. - .5 * shade * (1. - cloud));
  lit += water * vec3(.5, .42, .3) * pow(max(0., up), 24.) * .16 * far;
  lit = mix(lit, sunny * vec3(.86, .88, .92), cloud);
  vec3 night = (c * vec3(.12, .17, .29) + vec3(.0012, .0026, .007)) * (1. - .4 * cloud) + cloud * vec3(.018, .024, .042);
  night += vec3(1.25, .78, .36) * pow(lamps, 1.35) * 1.5 * ready * (1. - .8 * cloud);
  vec3 o = mix(night, lit, light) + dusk * vec3(.03, .013, .008) * (1. + cloud * 3.);
  // Down through a layer of cloud on the way.
  float height = log(cam.z) / log(10.), layer = exp(-pow((height + 1.95) / .26, 2.)) * cover;
  if (layer > .01) { float k = puffs(v * 3.2 * deep + vec2(time * .05, 0.) + m * 40.); o = mix(o, vec3(.80, .84, .90) * (.78 + .3 * k), smoothstep(.62 - .5 * layer, 1. - .32 * layer, k + layer * .22) * .93); }
  // Air: bluer and paler with distance, and towards the edges of a picture from far up.
  o = mix(o, vec3(.40, .53, .68), clamp((deep - 1.) * .75, 0., .85) * tilt);
  o = mix(o, o * vec3(.72, .8, .92), smoothstep(.35, .95, length(v * vec2(1., 1.2))) * .7);
  o = o * (1. + o * .18) / (1. + o * .42); o = pow(max(o, 0.), vec3(1. / 2.2));
  o = mix(o, vec3(.86, .90, .94), white);
  to = vec4(o + (hash(gl_FragCoord.xy) - .5) / 255., 1);
}`

export type Ask =
  | { is: 'size'; w: number; h: number } | { is: 'see'; cam: Cam } | { is: 'sun'; lon: number; hour: number; now?: boolean } | { is: 'still'; on: boolean }
  | { is: 'near'; id: string; at: [number, number] } | { is: 'fly'; id: string; lon: number; lat: number; pictures: boolean } | { is: 'land' } | { is: 'stop' }
export type Told = { is: 'drawn' } | { is: 'failed'; why: string }
type Any = HTMLCanvasElement | OffscreenCanvas
/** `now` in milliseconds, from a clock that only this file reads. */
export class Earth {
  private gl: WebGL2RenderingContext; private at: Record<string, WebGLUniformLocation | null> = {}
  private cam: Cam = { x: 0.4, y: 0.35, w: 0.6 }; private from: Cam | null = null; private goal: { lon: number; lat: number; t: number } | null = null
  private sun = 0; private want = 0; private have = [0, 0, 0]; private got = [false, false, false]; private boxes = [[0, 0, 1, 1], [0, 0, 1, 1], [0, 0, 1, 1]]
  private sky = 0; private sharp = 0; private open = { sky: false, sharp: false, day: false }; private city = ''
  private began = performance.now(); private last = 0; private still = false; private landing = 0; private dirty = true; private stopped = false; private pins: Float32Array; private canvas: Any; private base: string; private tell: (t: Told) => void

  constructor(canvas: Any, base: string, pins: [number, number][], tell: (t: Told) => void) {
    this.canvas = canvas; this.base = base; this.tell = tell; this.pins = new Float32Array(32); pins.slice(0, 7).forEach((p, i) => this.pins.set([p[0], p[1], 1, 0], i * 4))
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }) as WebGL2RenderingContext | null
    if (!gl) throw new Error('no WebGL 2'); this.gl = gl
    const program = gl.createProgram()!
    for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader'); gl.attachShader(program, s) }
    gl.linkProgram(program); gl.useProgram(program); gl.bindVertexArray(gl.createVertexArray())
    for (const n of ['size', 'cam', 'tilt', 'time', 'cover', 'ready', 'sharp', 'white', 'sun', 'pins', 'have', 'at0', 'at1', 'at2']) this.at[n] = gl.getUniformLocation(program, n)
    ;['day', 'fine', 'sky', 'box0', 'box1', 'box2', 'lights'].forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.uniform1i(gl.getUniformLocation(program, n), i) })
    void this.start()
  }
  private async picture(slot: number, name: string, round: boolean) {
    const r = await fetch(`${this.base}stock/world/${name}.webp`); if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) throw new Error(`no ${name}`)
    const b = await createImageBitmap(await r.blob()), { gl } = this
    if (this.stopped) return
    gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, round ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const more = gl.getExtension('EXT_texture_filter_anisotropic'); if (more) gl.texParameteri(gl.TEXTURE_2D, more.TEXTURE_MAX_ANISOTROPY_EXT, 8)
    this.dirty = true
  }
  private async start() {
    try { await this.picture(0, 'earth', true); this.open.day = true } catch (e) { this.tell({ is: 'failed', why: (e as Error).message }); return }
    // The rest makes it better, and nothing waits for it.
    await Promise.all([this.picture(2, 'clouds', true), this.picture(6, 'lights', true)]).then(() => { this.open.sky = true }, () => {})
    await this.picture(1, 'earth-sharp', true).then(() => { this.open.sharp = true }, () => {})
  }
  ask(a: Ask) {
    this.dirty = true
    if (a.is === 'size') { this.canvas.width = a.w; this.canvas.height = a.h; this.gl.viewport(0, 0, a.w, a.h) }
    else if (a.is === 'see') { if (!this.goal) this.cam = a.cam }
    else if (a.is === 'sun') { this.want = sunAt(a.lon, a.hour); if (a.now) this.sun = this.want }
    else if (a.is === 'still') this.still = a.on
    else if (a.is === 'near') this.fetchCity(a.id, a.at)
    else if (a.is === 'fly') { if (a.pictures) this.fetchCity(a.id, [a.lon, a.lat]); this.from = this.cam; this.goal = { lon: a.lon, lat: a.lat, t: performance.now() } }
    else if (a.is === 'land') this.landing = performance.now()
    else { this.stopped = true; this.gl.getExtension('WEBGL_lose_context')?.loseContext() }
  }
  private fetchCity(id: string, [lon, lat]: [number, number]) {
    if (this.city === id) return
    this.city = id; this.have = [0, 0, 0]; this.got = [false, false, false]
    this.boxes = BOXES.map(([, w]) => [lon, lat, w / 2, (w / 2) * Math.cos((lat * Math.PI) / 180)])
    BOXES.forEach(([name], i) => { this.picture(3 + i, `${id}-${name}`, false).then(() => { if (this.city === id) this.got[i] = true }, () => {}) })
  }
  draw() {
    if (this.stopped || !this.open.day) return
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000), t = (now - this.began) / 1000, { gl, at } = this
    // Nothing moves with reduced motion: draw only what changed.
    const fade = (v: number, on: boolean) => (on ? Math.min(1, v + dt / 0.7) : v), old = [this.sky, this.sharp, ...this.have, this.sun].join()
    this.sky = fade(this.sky, this.open.sky); this.sharp = fade(this.sharp, this.open.sharp); this.have = this.have.map((v, i) => fade(v, this.got[i]))
    const turn = ((this.want - this.sun + 540) % 360) - 180; this.sun = this.still || Math.abs(turn) < 0.01 ? this.want : this.sun + turn * (1 - Math.exp(-dt * 3.2))
    // Otherwise only the clouds drift: so many frames that they move by a quarter of a dot in each, and at least a few.
    if (!this.dirty && !this.landing && old === [this.sky, this.sharp, ...this.have, this.sun].join()) {
      if (this.still) return
      if (!this.goal && now - this.last < 1000 / Math.max(IDLE, (DRIFT * this.canvas.width * 4) / this.cam.w) - 4) return
    }
    const first = !this.last; this.last = now; this.dirty = false
    let tilt = 0, cam = this.cam
    if (this.goal) { const f = this.still ? { x: xOf(this.goal.lon), y: flight(this.from!, this.goal.lon, this.goal.lat, 99).y, w: 1.4 / 360, tilt: 0 } : flight(this.from!, this.goal.lon, this.goal.lat, (now - this.goal.t) / 1000); cam = f; tilt = f.tilt }
    gl.uniform2f(at.size, this.canvas.width, this.canvas.height); gl.uniform3f(at.cam, cam.x, cam.y, cam.w); gl.uniform1f(at.tilt, tilt); gl.uniform1f(at.time, this.still ? 0 : t); gl.uniform1f(at.cover, this.goal && !this.still ? 1 : 0)
    gl.uniform1f(at.ready, this.sky); gl.uniform1f(at.sharp, this.sharp); gl.uniform2f(at.sun, this.sun, -10); gl.uniform4fv(at.pins, this.pins); gl.uniform3fv(at.have, this.have)
    gl.uniform1f(at.white, this.landing && !this.still ? Math.min(1, (now - this.landing) / 420) : 0);
    this.boxes.forEach((b, i) => gl.uniform4fv(at[`at${i}`], b))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (first) this.tell({ is: 'drawn' })
  }
}
