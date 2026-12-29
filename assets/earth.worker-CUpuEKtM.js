(function(){let e=e=>e/360+.5,t=e=>.5-Math.log(Math.tan(Math.PI/4+e*Math.PI/360))/(2*Math.PI),n=[[`wide`,36],[`near`,6],[`close`,.8]];t(80),t(-62);let r=(e,t)=>((e-(t-12)*15+180)%360+360)%360-180,i=e=>e<=0?0:e>=1?1:e*e*e*(e*(e*6-15)+10);function a(n,r,a,o){let s=.93*i(o/5.2)+.07*(1-Math.exp(-Math.max(0,o-5.2*.7)/9)),c=Math.exp(Math.log(n.w)+(Math.log(.0011666666666666665)-Math.log(n.w))*s),l=c/n.w*(1-i(o/3.224)),u=n.x-e(r);return u-=Math.round(u),{x:e(r)+u*l,y:t(a)+(n.y-t(a))*l,w:c,tilt:i((s-.45)/.55)}}var o=class{gl;at={};cam={x:.4,y:.35,w:.6};from=null;goal=null;sun=0;want=0;have=[0,0,0];got=[!1,!1,!1];boxes=[[0,0,1,1],[0,0,1,1],[0,0,1,1]];sky=0;sharp=0;open={sky:!1,sharp:!1,day:!1};city=``;began=performance.now();last=0;still=!1;landing=0;dirty=!0;stopped=!1;pins;canvas;base;tell;constructor(e,t,n,r){this.canvas=e,this.base=t,this.tell=r,this.pins=/* @__PURE__ */ new Float32Array(32),n.slice(0,7).forEach((e,t)=>this.pins.set([e[0],e[1],1,0],t*4));let i=e.getContext(`webgl2`,{alpha:!1,antialias:!1,depth:!1,powerPreference:`high-performance`});if(!i)throw Error(`no WebGL 2`);this.gl=i;let a=i.createProgram();for(let[e,t]of[[i.VERTEX_SHADER,`#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`],[i.FRAGMENT_SHADER,`#version 300 es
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
  vec2 drift = vec2(-time * 0.00022, 0.), lean = vec2(.0016 * sin(radians(lon - sun.x)), -.0008);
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
}`]]){let n=i.createShader(e);if(i.shaderSource(n,t),i.compileShader(n),!i.getShaderParameter(n,i.COMPILE_STATUS)&&!i.isContextLost())throw Error(i.getShaderInfoLog(n)??`shader`);i.attachShader(a,n)}i.linkProgram(a),i.useProgram(a),i.bindVertexArray(i.createVertexArray());for(let e of[`size`,`cam`,`tilt`,`time`,`cover`,`ready`,`sharp`,`white`,`sun`,`pins`,`have`,`at0`,`at1`,`at2`])this.at[e]=i.getUniformLocation(a,e);[`day`,`fine`,`sky`,`box0`,`box1`,`box2`,`lights`].forEach((e,t)=>{i.activeTexture(i.TEXTURE0+t),i.bindTexture(i.TEXTURE_2D,i.createTexture()),i.texImage2D(i.TEXTURE_2D,0,i.RGBA,1,1,0,i.RGBA,i.UNSIGNED_BYTE,/* @__PURE__ */ new Uint8Array(4)),i.uniform1i(i.getUniformLocation(a,e),t)}),this.start()}async picture(e,t,n){let r=await fetch(`${this.base}stock/world/${t}.webp`);if(!r.ok||/html/.test(r.headers.get(`content-type`)??``))throw Error(`no ${t}`);let i=await createImageBitmap(await r.blob()),{gl:a}=this;if(this.stopped)return;a.activeTexture(a.TEXTURE0+e),a.bindTexture(a.TEXTURE_2D,a.createTexture()),a.texImage2D(a.TEXTURE_2D,0,a.RGBA,a.RGBA,a.UNSIGNED_BYTE,i),i.close(),a.generateMipmap(a.TEXTURE_2D),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MIN_FILTER,a.LINEAR_MIPMAP_LINEAR),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_S,n?a.REPEAT:a.CLAMP_TO_EDGE),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_T,a.CLAMP_TO_EDGE);let o=a.getExtension(`EXT_texture_filter_anisotropic`);o&&a.texParameteri(a.TEXTURE_2D,o.TEXTURE_MAX_ANISOTROPY_EXT,8),this.dirty=!0}async start(){try{await this.picture(0,`earth`,!0),this.open.day=!0}catch(e){this.tell({is:`failed`,why:e.message});return}await Promise.all([this.picture(2,`clouds`,!0),this.picture(6,`lights`,!0)]).then(()=>{this.open.sky=!0},()=>{}),await this.picture(1,`earth-sharp`,!0).then(()=>{this.open.sharp=!0},()=>{})}ask(e){this.dirty=!0,e.is===`size`?(this.canvas.width=e.w,this.canvas.height=e.h,this.gl.viewport(0,0,e.w,e.h)):e.is===`see`?this.goal||(this.cam=e.cam):e.is===`sun`?(this.want=r(e.lon,e.hour),e.now&&(this.sun=this.want)):e.is===`still`?this.still=e.on:e.is===`near`?this.fetchCity(e.id,e.at):e.is===`fly`?(e.pictures&&this.fetchCity(e.id,[e.lon,e.lat]),this.from=this.cam,this.goal={lon:e.lon,lat:e.lat,t:performance.now()}):e.is===`land`?this.landing=performance.now():(this.stopped=!0,this.gl.getExtension(`WEBGL_lose_context`)?.loseContext())}fetchCity(e,[t,r]){this.city!==e&&(this.city=e,this.have=[0,0,0],this.got=[!1,!1,!1],this.boxes=n.map(([,e])=>[t,r,e/2,e/2*Math.cos(r*Math.PI/180)]),n.forEach(([t],n)=>{this.picture(3+n,`${e}-${t}`,!1).then(()=>{this.city===e&&(this.got[n]=!0)},()=>{})}))}draw(){if(this.stopped||!this.open.day)return;let t=performance.now(),n=Math.min(.1,(t-this.last)/1e3),r=(t-this.began)/1e3,{gl:i,at:o}=this,s=(e,t)=>t?Math.min(1,e+n/.7):e,c=[this.sky,this.sharp,...this.have,this.sun].join();this.sky=s(this.sky,this.open.sky),this.sharp=s(this.sharp,this.open.sharp),this.have=this.have.map((e,t)=>s(e,this.got[t]));let l=(this.want-this.sun+540)%360-180;if(this.sun=this.still||Math.abs(l)<.01?this.want:this.sun+l*(1-Math.exp(-n*3.2)),!this.dirty&&!this.landing&&c===[this.sky,this.sharp,...this.have,this.sun].join()&&(this.still||!this.goal&&t-this.last<1e3/Math.max(10,22e-5*this.canvas.width*4/this.cam.w)-4))return;let u=!this.last;this.last=t,this.dirty=!1;let d=0,f=this.cam;if(this.goal){let n=this.still?{x:e(this.goal.lon),y:a(this.from,this.goal.lon,this.goal.lat,99).y,w:1.4/360,tilt:0}:a(this.from,this.goal.lon,this.goal.lat,(t-this.goal.t)/1e3);f=n,d=n.tilt}i.uniform2f(o.size,this.canvas.width,this.canvas.height),i.uniform3f(o.cam,f.x,f.y,f.w),i.uniform1f(o.tilt,d),i.uniform1f(o.time,this.still?0:r),i.uniform1f(o.cover,this.goal&&!this.still?1:0),i.uniform1f(o.ready,this.sky),i.uniform1f(o.sharp,this.sharp),i.uniform2f(o.sun,this.sun,-10),i.uniform4fv(o.pins,this.pins),i.uniform3fv(o.have,this.have),i.uniform1f(o.white,this.landing&&!this.still?Math.min(1,(t-this.landing)/420):0),this.boxes.forEach((e,t)=>i.uniform4fv(o[`at${t}`],e)),i.drawArrays(i.TRIANGLES,0,3),u&&this.tell({is:`drawn`})}};let s=null;self.onmessage=({data:e})=>{if(e.is!==`open`){s?.ask(e);return}try{s=new o(e.canvas,e.base,e.pins,e=>self.postMessage(e))}catch(e){self.postMessage({is:`failed`,why:e.message});return}let t=self.requestAnimationFrame?.bind(self)??(e=>setTimeout(e,16)),n=()=>{s.draw(),t(n)};t(n)}})();