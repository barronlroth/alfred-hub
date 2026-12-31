// Built with: esbuild src/app.js --bundle --minify --format=esm --outfile=app.js   (needs three)
import * as T from 'three';
import CIV from './civ.json';
T.ColorManagement.enabled = false;

const $ = id => document.getElementById(id), TAU = Math.PI * 2;
const RM = matchMedia('(prefers-reduced-motion:reduce)').matches, SMALL = Math.min(innerWidth, innerHeight) < 600;
const SPLIT = matchMedia('(orientation:landscape) and (max-width:1000px) and (max-height:700px)'); // must match the split layout in index.html
const N = (big, small) => SMALL ? small : big;
const C = { blue: '#2334A6', ink: '#1B1C5A', mustard: '#F5B82E', pink: '#F7A8B5', sky: '#A5D3F2', green: '#2FB98A', tomato: '#FF6243', white: '#ffffff', lilac: '#C9B6FF' };
const rgb = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r());
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const say = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
const press = (on, ...all) => all.forEach(b => b.setAttribute('aria-pressed', b === on));

/* ---------- shared shaders ---------- */
const U = { px: { value: 1 }, time: { value: 0 } };
const NOISE = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+11.7;a*=.5;}return s;}`;

const geo = o => { const g = new T.BufferGeometry(); for (const k in o) g.setAttribute(k, new T.BufferAttribute(o[k], o[k].length / o.n || 1)); return g; };
// Glowing points. `body` can move, recolor or resize each point; `ball` draws small lit spheres instead of glows.
function points(n, fill, { decl = '', body = '', uni = {}, ball = false, extra = {} } = {}) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
  for (let i = 0; i < n; i++) { const [x, y, z, s, c, l = 1] = fill(i); pos.set([x, y, z], i * 3); col.set([c[0] * l, c[1] * l, c[2] * l], i * 3); size[i] = s; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aCol', new T.BufferAttribute(col, 3)); g.setAttribute('aSize', new T.BufferAttribute(size, 1));
  for (const k in extra) g.setAttribute(k, new T.BufferAttribute(extra[k], extra[k].length / n));
  const m = new T.ShaderMaterial({
    uniforms: { px: U.px, time: U.time, uAlpha: { value: 1 }, ...uni }, transparent: true, depthWrite: ball, blending: ball ? T.NormalBlending : T.AdditiveBlending,
    vertexShader: `attribute vec3 aCol;attribute float aSize;uniform float px,time,uAlpha;varying vec3 vC;varying float vA;${decl}
void main(){vec3 p=position,c=aCol;float s=aSize,a=1.;{${body}}
vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float z=max(-mv.z,.01),q=s*px*length(modelMatrix[0].xyz)/z;
gl_PointSize=clamp(q,1.4,700.);vA=a*uAlpha*min(1.,q/1.4)*smoothstep(.1,1.6,z);vC=c;}`,
    fragmentShader: ball ? `varying vec3 vC;varying float vA;void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);if(d>1.||vA<.02)discard;vec3 n=vec3(q.x,-q.y,sqrt(1.-d));float l=max(dot(n,normalize(vec3(-.5,.7,.6))),0.);gl_FragColor=vec4(vC*(.22+l)+pow(1.-n.z,3.)*.25,vA);}`
      : `varying vec3 vC;varying float vA;void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);if(d>1.)discard;float g=exp(-d*5.)*(1.-d),k=smoothstep(.1,0.,d);gl_FragColor=vec4(vC*(1.+k*.5)+k*.35*smoothstep(.45,1.,max(vC.r,max(vC.g,vC.b))),(g*.75+k*.5)*vA);}`
  });
  const o = new T.Points(g, m); o.frustumCulled = false; o.u = m.uniforms; return o;
}
const sphere = new T.SphereGeometry(1, SMALL ? 48 : 80, SMALL ? 32 : 56), low = new T.SphereGeometry(1, 28, 20);
const PV = `varying vec3 vN,vV,vP;varying float vS,vK;
#ifdef USE_INSTANCING
attribute float iSeed,iStage;
#endif
uniform float seed,stage;void main(){vP=position;vS=seed;vK=stage;mat4 m=modelViewMatrix;
#ifdef USE_INSTANCING
m=m*instanceMatrix;vS=iSeed;vK=iStage;
#endif
vec4 mv=m*vec4(position,1.);vN=normalize(mat3(m)*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`;
function shaderMesh(g, frag, uni = {}, opt = {}, count = 0) {
  const m = new T.ShaderMaterial({ uniforms: { time: U.time, uAlpha: { value: 1 }, seed: { value: 0 }, stage: { value: 0 }, ...uni }, vertexShader: PV, fragmentShader: `uniform float time,uAlpha;varying vec3 vN,vV,vP;varying float vS,vK;${NOISE}\n${frag}`, transparent: true, ...opt });
  const o = count ? new T.InstancedMesh(g, m, count) : new T.Mesh(g, m); o.frustumCulled = false; o.u = m.uniforms; return o;
}
const SUN = `vec3 L=normalize(vec3(-.55,.55,.65));float d=dot(vN,L),li=smoothstep(-.25,1.,d),rim=pow(1.-max(dot(vN,vV),0.),3.);`;
const EARTH = `void main(){${SUN}vec3 p=vP;float n=fbm(p*1.9+3.7+vS),land=smoothstep(.485,.505,n);
vec3 sea=mix(vec3(.05,.2,.62),vec3(.12,.5,.88),smoothstep(.3,.49,n)),ld=mix(vec3(.14,.56,.36),vec3(.93,.72,.28),smoothstep(.52,.66,fbm(p*3.+9.)));
vec3 c=mix(sea,ld,land);c=mix(c,vec3(1.),smoothstep(.8,.88,abs(p.y)+.1*(n-.5)));
float cl=smoothstep(.5,.68,fbm(p*2.6+vec3(time*.03,0,0)+20.));c=mix(c,vec3(1.),cl*.85);
float sp=pow(max(dot(reflect(-L,vN),vV),0.),28.)*(1.-land)*(1.-cl);
c=c*(.07+1.05*li)+sp*.5+rim*vec3(.35,.65,1.)*(.25+li);gl_FragColor=vec4(c,uAlpha);}`;
const SHELL = `uniform vec3 col;uniform float power;void main(){float f=pow(1.-abs(dot(normalize(vN),vV)),power);gl_FragColor=vec4(col,(f*.9+.035)*uAlpha);}`;
const shell = (c, power = 2.4) => shaderMesh(sphere, SHELL, { col: { value: new T.Color(c) }, power: { value: power } }, { blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
const glow = (x, y, z, s, c, l = 1) => points(1, () => [x, y, z, s, rgb(c), l]);

function galaxy(n, R, seed, tint = 1) {
  const r = rng(seed), W = rgb('#b9ccff'), core = rgb('#ffb14a'), blue = rgb('#4a86ff'), pink = rgb('#ff4f86'), g = new T.Group();
  const spot = spread => { const u = Math.pow(r(), .75), d = R * (.06 + .94 * u), a = (r() < .72 ? (r() < .5 ? 0 : Math.PI) : (r() < .5 ? 1.57 : 4.71)) + Math.log(d / R * 7 + 1) * 2.75 + gauss(r) * spread * (1.15 - .5 * u); return [Math.cos(a) * d, gauss(r) * R * .022 * (1.6 - u), Math.sin(a) * d, u]; };
  g.add(points(n, i => {
    if (i < n * .2) { const d = Math.abs(gauss(r)) * R * .13, a = r() * TAU, b = Math.acos(2 * r() - 1); return [Math.cos(a) * Math.sin(b) * d, Math.cos(b) * d * .6, Math.sin(a) * Math.sin(b) * d, R * (.005 + r() * .006), core, .13 * tint]; }
    const [x, y, z, u] = spot(.3), k = r(), c = k < .07 ? pink : k < .3 ? core : k < .62 ? blue : W; return [x, y, z, R * (.0045 + Math.pow(r(), 9) * .02), c, (k > .985 ? 1 : .24 + .1 * u) * tint];
  }));
  g.add(points(N(420, 150), () => { const [x, y, z, u] = spot(.2), c = r() < .3 ? pink : blue; return [x, y, z, R * (.16 + r() * .2), c, .06 * (1.2 - u) * tint * N(1, 2)]; }));
  g.add(points(3, i => [0, 0, 0, R * [.3, .7, 1.5][i], core, [.34, .2, .1][i] * tint]));
  g.fade = a => g.children.forEach(o => o.u.uAlpha.value = a); return g;
}
function web(n, dim, seed, nodesN = 90) { // galaxies strung along threads, the way they really clump
  const r = rng(seed), nd = [...Array(nodesN)].map(() => dim.map(d => (r() - .5) * d * 1.1)), ed = [];
  nd.forEach((a, i) => nd.map((b, j) => [Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), j]).sort((p, q) => p[0] - q[0]).slice(1, 4).forEach(([, j]) => ed.push([a, nd[j]])));
  const sp = Math.cbrt(dim[0] * dim[1] * dim[2] / nodesN) * .085, out = [];
  while (out.length < n) { const k = r(); let p; if (k < .14) p = dim.map(d => (r() - .5) * d); else if (k < .36) { const a = nd[r() * nodesN | 0]; p = a.map(v => v + gauss(r) * sp * 1.7); } else { const [a, b] = ed[r() * ed.length | 0], t = r(); p = a.map((v, i) => mix(v, b[i], t) + gauss(r) * sp); } if (p.every((v, i) => Math.abs(v) < dim[i] / 2)) out.push(p); }
  return out;
}

/* ---------- one renderer, shared by every scene ---------- */
const R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
R.autoClear = true; let quality = 1, slow = 0, rw = 0, rh = 0;
const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const live = new Set(); let last = 0, running = false;
function tick(n) {
  if (!live.size) { running = false; return; }
  const raw = (n - last) / 1000 || 0, dt = Math.min(.05, raw); last = n; if (!RM) U.time.value += dt;
  slow = raw > .03 && raw < .4 ? slow + 1 : Math.max(0, slow - .5); if (slow > 45 && quality > .5) { quality -= .2; slow = 0; }
  for (const s of live) s.render(dt); requestAnimationFrame(tick);
}
function stage(id, o) {
  const cv = $(id), g = cv.getContext('2d'), box = cv.parentElement; let w = 0, h = 0, d = 1, built = false, yaw = o.yaw || 0, dy = 0, drag = 0, vel = 0, free = [0, 0, 1, 1];
  const S = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, .05, 400), v = new T.Vector3();
  const self = {
    S, cam, focus: new T.Vector3(), zoom: 1, yaw: 0, project(x, y, z) { v.set(x, y, z).project(cam); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h, v.z < 1]; }, get w() { return w; }, get h() { return h; }, get free() { return free; },
    label(t, x, y, c = C.white, s = 16) { g.font = `700 ${s}px Atkinson,sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = 'rgba(5,6,28,.75)'; x = clamp(x, 44, w - 44); g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); },
    ring(x, y, r, c = C.white, lw = 2.5) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }, g
  };
  const build = () => {
    built = true;
    const quad = (uni, frag) => new T.Mesh(tri, new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: uni, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: 'varying vec2 p;' + frag }));
    const rt = new T.WebGLRenderTarget(1024, 512, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.MirroredRepeatWrapping }), once = new T.Scene(), q0 = quad({ k: { value: id.charCodeAt(2) * 1.7 + id.length } }, `uniform float k;${NOISE}void main(){vec3 q=vec3(p.x*2.6,p.y*1.3,k);gl_FragColor=vec4(fbm(q*1.3+fbm(q*2.1)*1.4));}`); q0.frustumCulled = false; once.add(q0); R.setRenderTarget(rt); R.render(once, cam); R.setRenderTarget(null); q0.material.dispose();
    const bg = quad({ a: { value: new T.Color(o.c1) }, b: { value: new T.Color(o.c2) }, k: { value: new T.Vector3() }, map: { value: rt.texture } }, 'uniform vec3 a,b,k;uniform sampler2D map;void main(){float m=smoothstep(.42,.95,texture2D(map,vec2(p.x*k.x*.2+.5+k.y,p.y*.5+.5)).r);vec3 c=mix(a,b,m*.85)*(1.-.28*dot(p*.7,p*.7));gl_FragColor=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/200.,1.);}');
    bg.frustumCulled = false; bg.renderOrder = -10; S.add(bg); self.bg = bg.material.uniforms;
    const r = rng(id.length * 77 + id.charCodeAt(3)); S.add(points(N(1100, 500), () => { const a = r() * TAU, b = Math.acos(2 * r() - 1), q = 90; return [Math.cos(a) * Math.sin(b) * q, Math.cos(b) * q, Math.sin(a) * Math.sin(b) * q, .22 + Math.pow(r(), 7) * 1.1, rgb([C.white, C.sky, C.pink, C.mustard][r() * 4 | 0]), .8]; }));
    o.build(self);
  };
  const size = () => {
    d = Math.min(devicePixelRatio || 1, 2); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0);
    const b = cv.getBoundingClientRect(), hd = box.querySelector('.over')?.getBoundingClientRect(), ct = box.querySelector('.ctl')?.getBoundingClientRect();
    if (SPLIT.matches) free = [14, 14, w - 14, h - 14]; else if (w > 900) free = [(hd ? Math.max(hd.right, ct ? ct.right : 0) - b.left : 0) + 10, 20, w - 20, h - 20]; else free = [8, hd ? hd.bottom - b.top : 0, w - 8, ct ? ct.top - b.top : h];
    if (o.region) free = o.region(w, h, free);
  };
  new ResizeObserver(size).observe(cv); SPLIT.addEventListener('change', size); document.fonts.ready.then(size); size();
  self.render = dt => {
    if (!built) build(); const b = cv.getBoundingClientRect(), enter = clamp(1 - b.top / innerHeight, 0, 1);
    if (!RM) { if (!drag) yaw += (o.spin ?? .04) * dt; yaw += vel; vel *= .93; }
    self.scroll = clamp(-b.top / h, 0, 1); self.yaw = yaw; o.frame(self, dt);
    const [x0, y0, x1, y1] = free, fw = Math.max(80, x1 - x0) / 2, fh = Math.max(80, y1 - y0) / 2, tan = Math.tan(cam.fov / 2 * Math.PI / 180), [rx, ry] = typeof o.fit === 'function' ? o.fit(w > 900 || w > h) : o.fit;
    const dist = Math.max(rx / fw, ry / fh) * (h / 2) / tan * self.zoom * (RM ? 1 : 1 + .55 * Math.pow(1 - enter, 2)), pt = clamp((o.pitch || .3) + dy, -.2, 1.45), fc = self.focus;
    cam.aspect = w / h; cam.position.set(fc.x + Math.sin(yaw) * Math.cos(pt) * dist, fc.y + Math.sin(pt) * dist, fc.z + Math.cos(yaw) * Math.cos(pt) * dist); cam.lookAt(fc); cam.setViewOffset(w, h, w / 2 - (x0 + x1) / 2, h / 2 - (y0 + y1) / 2, w, h); cam.updateMatrixWorld();
    self.bg.k.value.set(w / h, yaw * .08, 0);
    const D = Math.min(d, SMALL ? 1.75 : 1.6) * quality, W = Math.round(w * D), H = Math.round(h * D); if (W !== rw || H !== rh) { R.setSize(W, H, false); rw = W; rh = H; }
    U.px.value = H / 2 / tan; R.render(S, cam); g.clearRect(0, 0, w, h); g.drawImage(R.domElement, 0, 0, w, h); o.over?.(self, g, dt);
  };
  new IntersectionObserver(e => { if (e[e.length - 1].isIntersecting) { live.add(self); if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } } else live.delete(self); }).observe(cv);
  let sx, sy, lx, ly, moved;
  cv.addEventListener('pointerdown', e => { drag = 1; moved = 0; sx = lx = e.clientX; sy = ly = e.clientY; vel = 0; });
  addEventListener('pointermove', e => { if (!drag) return; const mx = e.clientX - lx, my = e.clientY - ly; lx = e.clientX; ly = e.clientY; moved = Math.max(moved, Math.hypot(lx - sx, ly - sy)); if (moved > 6 && !o.still) { yaw -= mx * .006; vel = RM ? 0 : -mx * .0012; if (e.pointerType === 'mouse') dy = clamp(dy + my * .004, -.6, .9); } });
  addEventListener('pointerup', e => { if (drag && moved < 7 && e.target === cv && o.tap) { const b = cv.getBoundingClientRect(); o.tap(self, e.clientX - b.left, e.clientY - b.top); } drag = 0; }); addEventListener('pointercancel', () => drag = 0);
  return self;
}

/* ---------- hero ---------- */
{
  const r = rng(12), stars = [...Array(70)].map(() => { const d = 1.6 + r() * 4.6, a = r() * TAU; return [Math.cos(a) * d, gauss(r) * .28, Math.sin(a) * d]; }); let call = null, calls = 0, wait = 1.4, G, tw;
  const go = s => { call = { s, p: 0 }; calls++; $('tally').textContent = `Stars called: ${calls}. Replies: 0.`; };
  const dish = s => { const Rr = Math.max(s.w * .8, 560); return { R: Rr, cy: s.h + Rr - N(118, 104), x: s.w * (SPLIT.matches ? .25 : .5), y: s.h - N(118, 104) - 44 }; };
  const copy = () => { const a = $('c-hero').getBoundingClientRect(), b = document.querySelector('.hero p').getBoundingClientRect(), t = document.querySelector('.hero h1').getBoundingClientRect(); return [Math.max(b.right, b.left + 420) - a.left, b.bottom - a.top, t.bottom - a.top]; };
  stage('c-hero', {
    c1: '#0b1250', c2: '#3a49d6', fit: b => b ? [6.6, 4.6] : [4.7, 4.7], pitch: .52, yaw: .5, spin: .035, region: (w, h) => SPLIT.matches ? [0, h * .02, w * .5, h * .8] : w > 900 ? [w * .3, h * .1, w * 1.02, h * .86] : [0, h * .42, w, h * .86],
    build(s) { G = galaxy(N(110000, 38000), 6.2, 4, 1); s.S.add(G); s.S.add(tw = points(70, i => [...stars[i], .2, rgb([C.white, C.mustard, C.sky, C.pink][i % 4]), 1], { body: 's*=1.+.35*sin(time*2.+position.x*9.);' })); },
    frame(s) { s.zoom = RM ? 1 : 1 - s.scroll * .72; },
    over(s, g, dt) {
      const D = dish(s); let a = -Math.PI / 2;
      if (call) {
        call.p += RM ? 1 : dt / 1.5; const [x, y] = s.project(...call.s), p = Math.min(1, call.p); a = Math.atan2(y - D.y, x - D.x);
        g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
        for (let k = 0; k < 5; k++) { const q = p - k * .055; if (q > 0 && q < 1) { const X = mix(D.x, x, q), Y = mix(D.y, y, q), sz = 24 - 12 * q; g.strokeStyle = `rgba(255,200,80,${1 - k * .17})`; g.lineWidth = 4.5 - 2 * q; g.beginPath(); g.arc(X - Math.cos(a) * sz, Y - Math.sin(a) * sz, sz, a - .65, a + .65); g.stroke(); } } g.restore();
        if (p >= 1) { const e = clamp((call.p - 1) * 2, 0, 1); s.ring(x, y, 12 + e * 10, `rgba(255,255,255,${1 - e * .45})`); s.label('No answer', x, y + 44, C.white, 18); }
        if (call.p > 2.5 && !RM) { call = null; wait = .7; }
      } else if (!RM && (wait -= dt) < 0) { const [cx, cb] = copy(), ok = stars.filter(q => { const [x, y] = s.project(...q); return x > 50 && x < s.w - 50 && y < D.y - 90 && y > 40 && (SPLIT.matches ? x < s.w * .5 - 60 : y > cb + 30 || x > cx + 60); }); if (ok.length) go(ok[Math.random() * ok.length | 0]); wait = 1; }
      const gr = g.createRadialGradient(D.x, D.cy, D.R - 4, D.x, D.cy, D.R + 70); gr.addColorStop(0, 'rgba(255,196,80,.5)'); gr.addColorStop(1, 'rgba(255,196,80,0)'); g.fillStyle = gr; g.beginPath(); g.arc(D.x, D.cy, D.R + 70, 0, TAU); g.fill();
      g.fillStyle = C.mustard; g.beginPath(); g.arc(D.x, D.cy, D.R, 0, TAU); g.fill();
      g.strokeStyle = C.white; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(D.x - 17, D.y + 48); g.lineTo(D.x, D.y + 14); g.lineTo(D.x + 17, D.y + 48); g.stroke();
      g.save(); g.translate(D.x, D.y); g.rotate(a + Math.PI / 2); g.fillStyle = C.white; g.beginPath(); g.arc(0, -14, 36, 0, Math.PI); g.fill(); g.lineWidth = 4; g.beginPath(); g.moveTo(0, -10); g.lineTo(0, -36); g.stroke(); g.fillStyle = C.tomato; g.beginPath(); g.arc(0, -38, 6.5, 0, TAU); g.fill(); g.restore();
    },
    tap(s, x, y) { let m, b = 1e9; for (const q of stars) { const [X, Y] = s.project(...q), e = Math.hypot(X - x, Y - y); if (e < b) { b = e; m = q; } } go(m); }
  });
}

/* ---------- zoom ---------- */
{
  const words = ["This is Earth. It's the only place where we know anything is alive.", "This is our solar system: the Sun and eight planets. The Sun is one star. Its light takes about 8 minutes to reach us.", "This is our galaxy, the Milky Way. It holds at least 100 billion stars and is about 100,000 light-years wide. Five of the six theories are mostly about this.", "This is the universe we can see. Every speck is a whole galaxy, and there are hundreds of billions of them, maybe trillions. Grabby aliens play on this board."];
  const K = 14, cen = [[0, 0, 0], [-1.75, 0, 0], [-2.7, 0, -1.2], [0, 0, 0]].map(a => new T.Vector3(...a)); let z = 0, goal = 0, gr = [], E, halo, sun, sunG, pl = [], orb = [], gal, uni, sl = $('r-zoom');
  const set = v => { goal = v; }; sl.oninput = () => { goal = z = +sl.value; };
  $('b-zoom').onclick = () => { const n = Math.round(goal) >= 3 ? 0 : Math.floor(goal + .001) + 1; set(n); if (RM) z = n; };
  stage('c-zoom', {
    c1: '#070a35', c2: '#2a3aa8', fit: b => b ? [5.6, 4.3] : [5.1, 4.2], pitch: .42, yaw: .3, spin: .03,
    build(s) {
      gr = [0, 1, 2, 3].map(() => { const g = new T.Group(); s.S.add(g); return g; });
      halo = points(1, () => [0, 0, 0, 9.6, rgb('#4d9dff'), .55]); E = shaderMesh(sphere, EARTH); E.scale.setScalar(3); gr[0].add(halo, E);
      const rad = [.8, 1.2, 1.75, 2.35, 3.2, 3.9, 4.5, 5.1], sz = [.07, .12, 0, .09, .33, .27, .18, .17], col = [C.pink, '#ffd27a', 0, C.tomato, '#f0b27a', '#f2dca0', C.sky, '#5d7dff'], solar = new T.Group(); solar.position.copy(cen[1]); gr[1].add(solar);
      sun = shaderMesh(sphere, `void main(){float n=fbm(vP*4.+time*.2);float f=max(dot(vN,vV),0.);gl_FragColor=vec4(mix(vec3(1.,.45,.1),vec3(1.,.93,.6),n*1.1*f+.25),uAlpha);}`); sun.scale.setScalar(.42); sunG = points(2, i => [0, 0, 0, [2.4, 6][i], rgb('#ffb347'), [.9, .35][i]]); solar.add(sun, sunG);
      rad.forEach((q, i) => {
        const L = new T.LineLoop(new T.BufferGeometry().setFromPoints([...Array(160)].map((_, k) => new T.Vector3(Math.cos(k / 160 * TAU) * q, 0, Math.sin(k / 160 * TAU) * q))), new T.LineBasicMaterial({ color: '#9db4ff', transparent: true, opacity: .35, blending: T.AdditiveBlending, depthWrite: false })); L.frustumCulled = false; orb.push(L); solar.add(L);
        if (i === 2) return; const m = shaderMesh(low, `uniform vec3 col;void main(){${SUN}float b=.8+.4*fbm(vec3(vP.y*7.+fbm(vP*2.),vS,0.));gl_FragColor=vec4(col*b*(.15+li)+rim*.3,uAlpha);}`, { col: { value: new T.Color(col[i]) }, seed: { value: i * 5 } }); m.scale.setScalar(sz[i]); m.q = q; m.k = i;
        if (i === 5) { const ring = new T.Mesh(new T.RingGeometry(1.4, 2.2, 60), new T.MeshBasicMaterial({ color: '#f2dca0', transparent: true, opacity: .6, side: T.DoubleSide, depthWrite: false })); ring.rotation.x = 1.25; m.add(ring); m.ring = ring; } pl.push(m); solar.add(m);
      });
      gal = galaxy(N(80000, 30000), 5.2, 9); gal.position.copy(cen[2]); gr[2].add(gal);
      const p = web(N(60000, 24000), [12, 10, 12], 6, 110), r = rng(3); uni = points(p.length, i => [...p[i], .02 + Math.pow(r(), 10) * .13, rgb([C.white, C.sky, C.mustard, C.pink, '#8ea4ff'][r() * 5 | 0]), .55]); gr[3].add(uni);
    },
    frame(s, dt) {
      const dd = goal - z; z = RM ? goal : z + Math.sign(dd) * Math.min(Math.abs(dd), dt * .62 * Math.max(.12, Math.min(1, Math.abs(dd) * 3))); if (Math.abs(dd) > .001) sl.value = z;
      const i = Math.min(2, Math.floor(z)), f = z - i, wt = f ** 4, a = k => k > z ? smooth(.92, .3, k - z) : smooth(1.1, .55, z - k);
      gr.forEach((g, k) => { const sc = Math.pow(K, k - z); g.scale.setScalar(sc); g.visible = k - z < .95 && z - k < 1.25; });
      s.focus.copy(cen[i]).multiplyScalar(Math.pow(K, -f) * (1 - wt)).addScaledVector(cen[i + 1], Math.pow(K, 1 - f) * wt);
      E.rotation.y = U.time.value * .09; E.visible = halo.visible = z < 1.45; const e = smooth(1.45, 1.1, z); E.u.uAlpha.value = e; halo.u.uAlpha.value = e;
      const b = a(1); sun.u.uAlpha.value = b; sunG.u.uAlpha.value = b; orb.forEach(o => o.material.opacity = b * .4); pl.forEach(m => { const t = U.time.value * .22 / Math.pow(m.q / 2, 1.5) + m.k * 2.1; m.position.set(Math.cos(t) * m.q, 0, Math.sin(t) * m.q); m.u.uAlpha.value = b; if (m.ring) m.ring.material.opacity = b * .6; });
      gal.fade(a(2)); uni.u.uAlpha.value = a(3) * 1.1; say('s-zoom', words[Math.round(z)]); const t = Math.round(goal) >= 3 ? 'Back to Earth' : 'Zoom out'; if ($('b-zoom').textContent !== t) $('b-zoom').textContent = t;
    },
    over(s) { const k = Math.round(z); if (k && Math.abs(z - k) < .3) { const [x, y] = s.project(0, 0, 0); s.ring(x, y, k === 1 ? 17 : 11, C.mustard); s.label(['', 'Earth', 'We are here', 'Our whole galaxy'][k], x, y + 34); } }
  });
}

/* ---------- grabby: space is 11 x 6.5 x 6.5 billion light-years, territory grows at 0.6 of light speed ---------- */
{
  const S = .6, NOW = 13.8, dim = [11, 6.5, 6.5], H = Math.hypot, sl = $('r-grab'), bt = $('b-grab'); let t = NOW, play = false, seen = 0, seenT = 0, cloud, sh = [];
  const pal = ['#ff5a3c', '#ffb62e', '#ff8fb0', '#4aa3ff', '#2fd39a', '#b18cff', '#ffe27a'].map(rgb);
  const own = p => { let b = 1e9, o = 0; CIV.forEach((q, i) => { const v = q[0] + H(p[0] - q[1], p[1] - q[2], p[2] - q[3]) / S; if (v < b) { b = v; o = i; } }); return [b, o]; };
  const land = Math.min(...CIV.map(q => q[0] + H(q[1], q[2], q[3]) / S)), glimpse = Math.min(...CIV.map(q => q[0] + H(q[1], q[2], q[3])));
  const rr = rng(5), A = [], B = []; for (let i = 0; i < 8000; i++) { const p = dim.map(d => (rr() - .5) * d), a = own(p)[0]; A.push(a); B.push(a + H(...p)); }
  const frac = L => L.reduce((n, v) => n + (v <= t), 0) / L.length, by = x => { const v = Math.abs(x); return v < .95 ? `${Math.max(1, Math.round(v * 10)) * 100} million` : `${v.toFixed(1)} billion`; };
  const stop = () => { play = false; bt.textContent = 'Play from the start'; }; let key = '';
  sl.oninput = () => { stop(); t = +sl.value; if (Math.abs(t - NOW) < .06) t = NOW; };
  bt.onclick = () => { if (play) return stop(); if (RM) { t = 17; sl.value = 17; } else { t = 8.4; play = true; bt.textContent = 'Pause'; } };
  $('v-real').onclick = e => { seenT = 0; press(e.currentTarget, $('v-real'), $('v-seen')); }; $('v-seen').onclick = e => { seenT = 1; press(e.currentTarget, $('v-real'), $('v-seen')); };
  stage('c-grab', {
    c1: '#06062a', c2: '#3b2a8c', fit: b => b ? [6, 4.1] : [4.1, 3.9], pitch: .3, yaw: .35, spin: .07,
    build(s) {
      const p = web(N(95000, 36000), dim, 17, 150), n = p.length, r = rng(8), aArr = new Float32Array(n), aSee = new Float32Array(n), aOwn = new Float32Array(n * 3), base = rgb('#8fa2e8');
      p.forEach((q, i) => { const [a, o] = own(q); aArr[i] = a; aSee[i] = a + H(...q); aOwn.set(pal[o % 7].map(v => v * (.75 + r() * .5)), i * 3); });
      cloud = points(n, i => [...p[i], .022 + Math.pow(r(), 12) * .07, base, .55], { extra: { aArr, aSee, aOwn }, uni: { uT: { value: t }, uSeen: { value: 0 } }, decl: 'attribute float aArr,aSee;attribute vec3 aOwn;uniform float uT,uSeen;', body: 'float q=mix(aArr,aSee,uSeen),k=smoothstep(0.,.14,uT-q),f=k*exp(-max(uT-q,0.)*3.2);c=mix(c,aOwn*.8,k)+f*vec3(.5,.45,.35);s*=1.+k*1.15+f*1.5;' }); s.S.add(cloud);
      CIV.forEach((q, i) => { const m = points(1, () => [q[1], q[2], q[3], 1, pal[i % 7], .9]); m.q = q; m.see = q[0] + H(q[1], q[2], q[3]); sh.push(m); s.S.add(m); });
      s.S.add(points(2, i => [0, 0, 0, [.34, 1.1][i], rgb(i ? '#4d9dff' : '#d8ecff'), [1.2, .5][i]]));
    },
    frame(s, dt) {
      if (play) { t += dt * .72; if (t >= 17) { t = 17; stop(); } sl.value = t; } seen += (seenT - seen) * (RM ? 1 : Math.min(1, dt * 4)); if (Math.abs(seenT - seen) < .002) seen = seenT; cloud.u.uT.value = t; cloud.u.uSeen.value = seen;
      for (const m of sh) { const a = t - mix(m.q[0], m.see, seen); m.visible = a > 0; if (a > 0) m.u.uAlpha.value = .35 + .9 * Math.exp(-a * 2.5), m.scale.setScalar(1); }
      const k = t.toFixed(3) + seenT; if (k === key) return; key = k; const f = frac(seenT ? B : A), pc = f > 0 && f < .01 ? 'under 1' : Math.round(f * 100), d = t - NOW, when = Math.abs(d) < .03 ? 'Today.' : d < 0 ? `${by(d)} years ago.` : `${by(d)} years from now.`;
      say('s-grab', when + ' ' + (seenT ? t < glimpse ? 'From Earth the sky looks empty. The light from their territory is still on its way.' : t < land ? `Now we can see them. They cover ${pc}% of this view, and they arrive in about ${by(land - t)} years.` : 'They have already reached us.'
        : t >= land ? `They've reached Earth. ${pc}% of this patch is taken.` : f === 0 ? 'Almost nobody has started spreading yet.' : `Grabby civilizations hold ${pc}% of this patch of space. Earth is still in a gap.`));
    },
    over(s) { const [x, y] = s.project(0, 0, 0); s.ring(x, y, 15, C.white, 3); s.label('Earth', x, y - 25, C.white, 18); }
  });
}

/* ---------- hard steps ---------- */
{
  const names = ['Life', 'Oxygen', 'Cells', 'Animals', 'Us'], open = [.8, 2.2, 3.4, 4.6, 5.6], M = 60, X = k => -3.7 + k * 2.05; let mode, t = 0, pl = [], done = false, G, inst, gates = [], halo, m4 = new T.Matrix4(), q4 = new T.Quaternion(), ax = new T.Vector3(.2, 1, .1).normalize(), vv = new T.Vector3(), ss = new T.Vector3();
  const start = m => { mode = m; t = 0; done = false; pl = [...Array(M)].map((_, i) => { let a = 0; const slowP = Math.random(), f = slowP < .35 ? 1.9 + Math.random() * .9 : .9 + Math.random() * .5, an = i * 2.39996, d = .24 + .98 * Math.sqrt((i + .5) / M); return { y: Math.cos(an) * d, z: Math.sin(an) * d, x: -5.6 - Math.random() * 2, j: Math.random(), k: 0, t: open.map(o => m === 'dice' ? (a += -Math.log(1 - Math.random()) * 5) : o * f + Math.random() * .25) }; }); press(m === 'dice' ? $('m-dice') : $('m-door'), $('m-dice'), $('m-door')); };
  $('m-dice').onclick = () => start('dice'); $('m-door').onclick = () => start('door'); start('dice');
  stage('c-step', {
    c1: '#25082a', c2: '#a8381f', fit: b => b ? [6.3, 2.6] : [2.5, 6.3], pitch: .24, yaw: -.5, spin: 0,
    build(s) {
      G = new T.Group(); s.S.add(G);
      inst = shaderMesh(low, `void main(){${SUN}float n=fbm(vP*2.2+vS*7.),k=vK;vec3 c=mix(vec3(.45,.38,.42),vec3(.7,.58,.55),n);c=mix(c,mix(vec3(.08,.3,.6),vec3(.25,.6,.8),n),smoothstep(.3,1.,k));c=mix(c,mix(vec3(.1,.5,.75),vec3(.55,.85,.8),n),smoothstep(1.3,2.,k));float l=smoothstep(.47,.5,n);c=mix(c,vec3(.2,.7,.42),l*smoothstep(2.3,3.,k));c=mix(c,vec3(.45,.82,.3),l*.6*smoothstep(3.3,4.,k));
float w=smoothstep(4.3,5.,k);c=c*(.16+li)+rim*mix(vec3(.5,.35,.4),vec3(.4,.8,1.),clamp(k*.4,0.,1.))*(.4+li);c+=w*l*step(.62,vn(vP*13.))*vec3(1.,.8,.3)*1.1+w*rim*vec3(1.,.75,.2);gl_FragColor=vec4(c,1.);}`, {}, { transparent: false }, M);
      inst.geometry = low.clone(); inst.geometry.setAttribute('iSeed', new T.InstancedBufferAttribute(Float32Array.from({ length: M }, (_, i) => i * .37), 1)); inst.geometry.setAttribute('iStage', new T.InstancedBufferAttribute(new Float32Array(M), 1)); G.add(inst);
      names.forEach((_, k) => {
        const g = new T.Group(); g.position.x = X(k); g.rotation.y = Math.PI / 2; const col = new T.Color(k === 4 ? '#4dffb0' : '#ff7a45');
        const ring = shaderMesh(new T.TorusGeometry(1.54, .075, 14, 90), 'uniform vec3 col;void main(){gl_FragColor=vec4(col*1.1+.25*pow(max(dot(vN,vV),0.),2.),1.);}', { col: { value: col } }, { transparent: false });
        const mem = shaderMesh(new T.CircleGeometry(1.5, 72), `uniform vec3 col;uniform float iris;void main(){float r=length(vP.xy)/1.5,a=atan(vP.y,vP.x),e=iris*1.12+.05*sin(a*6.+time*2.)*step(.01,iris);if(r<e)discard;float n=fbm(vec3(vP.xy*2.2,time*.35+vS));float ed=exp(-(r-e)*9.)*step(.01,iris);gl_FragColor=vec4(col*(1.+ed),.1+.38*smoothstep(.4,.75,n)+.35*pow(r,8.)+ed*.7);}`, { col: { value: col }, iris: { value: 0 }, seed: { value: k * 9 } }, { side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending });
        g.add(ring, mem); g.mem = mem; gates.push(g); G.add(g);
      });
      halo = points(M, () => [0, 0, 0, 1.15, rgb('#ffd257'), .55], { extra: { aOn: new Float32Array(M) }, decl: 'attribute float aOn;', body: 'a=aOn;' }); G.add(halo);
    },
    frame(s, dt) {
      if (!done) { t += RM ? 20 : dt * 1.05; if (t >= 10) { t = 10; done = true; } } const port = !(s.w > 900 || s.w > s.h); G.rotation.z = port ? Math.PI / 2 : 0;
      gates.forEach((g, k) => { g.mem.u.iris.value = mode === 'door' ? smooth(open[k] * .9, open[k] * .9 + .7, t) : 0; });
      let won = 0; const hp = halo.geometry.attributes.position, on = halo.geometry.attributes.aOn, st = inst.geometry.attributes.iStage;
      pl.forEach((p, i) => { let k = 0; while (k < 5 && p.t[k] <= t) k++; if (k === 5) won++; const goal = k === 5 ? 5.15 + p.j * .75 : X(k) - .32 - p.j * 1.05; p.x += (goal - p.x) * (RM ? 1 : Math.min(1, dt * 3.2)); let pass = 0; while (pass < 5 && p.x > X(pass)) pass++; p.k += (pass - p.k) * (RM ? 1 : Math.min(1, dt * 4)); const bob = Math.sin(U.time.value * 1.1 + i) * .035, sz = .125 + .035 * p.k / 5 + p.j * .025; m4.compose(vv.set(p.x, p.y + bob, p.z), q4.setFromAxisAngle(ax, U.time.value * .5 + i), ss.setScalar(sz)); inst.setMatrixAt(i, m4); st.setX(i, p.k); hp.setXYZ(i, p.x, p.y + bob, p.z); on.setX(i, smooth(4.2, 5, p.k)); });
      inst.instanceMatrix.needsUpdate = st.needsUpdate = hp.needsUpdate = on.needsUpdate = true;
      say('s-step', done ? `Time's up. ${won} of ${M} planets got all the way to someone like us. ${mode === 'dice' ? 'Now try it on waiting.' : 'The rest changed too slowly.'}` : `${t.toFixed(0)} billion years in. ${mode === 'dice' ? 'Every stage is a lucky roll.' : 'Each stage opens when the planet is ready.'} ${won} of ${M} have made it.`);
    },
    over(s) { const port = !(s.w > 900 || s.w > s.h); names.forEach((n, k) => { const [x, y] = port ? s.project(-1.75, X(k), 0) : s.project(X(k), 1.75, 0); s.label(n, port ? x - 14 : x, port ? y + 5 : y - 4, C.white, port ? 14 : 18); }); }
  });
}

/* ---------- plates: 10,000 worlds, 100 keep land and sea (1%), 17 of those keep plates (17%) ---------- */
{
  const n = 10000, r = rng(21), b = document.querySelectorAll('[data-p]'); let st = 0, a1 = 0, a2 = 0, cl, inst, ha, home = [], tgt = [], m4 = new T.Matrix4(), q4 = new T.Quaternion(), ax = new T.Vector3(.15, 1, 0).normalize(), v = new T.Vector3(), ss = new T.Vector3();
  const words = ['Imagine 10,000 planets that have simple life, like germs. Each ball is one of them.', 'About 100 are left. Most planets end up with too much water or too little, so they never have both oceans and dry land.', "17 are left out of 10,000, and that's the generous estimate. The gloomy one leaves fewer than 1."];
  say('s-plate', words[0]); b.forEach(x => x.onclick = () => { st = +x.dataset.p; press(x, ...b); say('s-plate', words[st]); });
  stage('c-plate', {
    c1: '#03201c', c2: '#0f6b52', fit: [4.3, 4.3], pitch: .22, yaw: 0, spin: .1,
    build(s) {
      const aKeep = new Float32Array(n), aDel = Float32Array.from({ length: n }, () => r()), pal = ['#7fd6b1', '#b9ecd4', '#58b893', '#e6d9a8', '#93b8a8'].map(rgb);
      cl = points(n, i => { const u = r() * 2 - 1, a = r() * TAU, d = 4.1 * Math.cbrt(.04 + .96 * r()), q = Math.sqrt(1 - u * u), p = [Math.cos(a) * q * d, u * d, Math.sin(a) * q * d]; aKeep[i] = i < 17 ? 2 : i < 100 ? 1 : 0; if (i < 17) home.push(p); return [...p, .075 + r() * .06, pal[r() * 5 | 0], 1]; }, { ball: true, extra: { aKeep, aDel }, uni: { uA: { value: 0 }, uB: { value: 0 } }, decl: 'attribute float aKeep,aDel;uniform float uA,uB;', body: 'float k=aKeep<.5?clamp(uA*2.-aDel,0.,1.):aKeep<1.5?clamp(uB*2.-aDel,0.,1.):0.;p+=normalize(position)*k*k*3.5+vec3(0.,-k*k*2.5,0.);a*=1.-smoothstep(.35,1.,k);s*=1.-.6*k;if(aKeep>.5){c=mix(c,vec3(.4,.78,1.),uA);s*=1.+uA*2.2;}if(aKeep>1.5)s*=1.-smoothstep(0.,.25,uB);' }); s.S.add(cl);
      for (let i = 0; i < 17; i++) { const y = 1 - 2 * (i + .5) / 17, q = Math.sqrt(1 - y * y), a = i * 2.39996; tgt.push([Math.cos(a) * q * 3, y * 3, Math.sin(a) * q * 3]); }
      inst = shaderMesh(sphere.clone(), `vec3 hh(float i){return normalize(vec3(h3(vec3(i,1.3,vS)),h3(vec3(i,7.1,vS)),h3(vec3(i,3.7,vS)))-.5+.001);}
void main(){${SUN}vec3 p=normalize(vP);float n=fbm(p*2.3+vS*3.),land=smoothstep(.48,.5,n);vec3 c=mix(mix(vec3(.04,.2,.55),vec3(.12,.52,.85),smoothstep(.3,.48,n)),mix(vec3(.15,.58,.35),vec3(.9,.7,.3),smoothstep(.54,.66,n)),land);
float d1=9.,d2=9.;vec3 w=p+.12*(vec3(vn(p*4.),vn(p*4.+9.),vn(p*4.+21.))-.5);for(int i=0;i<9;i++){vec3 q=hh(float(i)+1.);q=normalize(q+.35*vec3(sin(time*.25+float(i)*2.),cos(time*.2+float(i)*3.),sin(time*.22+float(i))));float e=distance(w,q);if(e<d1){d2=d1;d1=e;}else d2=min(d2,e);}
float ed=1.-smoothstep(0.,.055,d2-d1);c=c*(.12+li)+rim*vec3(.4,.75,1.)*(.3+li)+ed*vec3(1.,.42,.1)*.85+exp(-(d2-d1)*18.)*vec3(.3,.08,.01);gl_FragColor=vec4(c,1.);}`, {}, { transparent: false }, 17);
      inst.geometry.setAttribute('iSeed', new T.InstancedBufferAttribute(Float32Array.from({ length: 17 }, (_, i) => i * 1.7), 1)); inst.geometry.setAttribute('iStage', new T.InstancedBufferAttribute(new Float32Array(17), 1)); s.S.add(inst);
      ha = points(17, () => [0, 0, 0, 2.3, rgb('#58c8ff'), .4]); s.S.add(ha);
    },
    frame(s, dt) {
      const go = (x, g) => RM ? g : x + clamp(g - x, -dt / 1.7, dt / 1.7); a1 = go(a1, st > 0 ? 1 : 0); a2 = go(a2, st > 1 ? 1 : 0); cl.u.uA.value = a1; cl.u.uB.value = a2; const e = smooth(.05, 1, a2), hp = ha.geometry.attributes.position; inst.visible = ha.visible = a2 > .01; ha.u.uAlpha.value = e;
      for (let i = 0; i < 17; i++) { v.set(...home[i]).lerp(ss.set(...tgt[i]), e); hp.setXYZ(i, v.x, v.y, v.z); m4.compose(v, q4.setFromAxisAngle(ax, U.time.value * .25 + i), ss.setScalar(.1 + .66 * e)); inst.setMatrixAt(i, m4); } inst.instanceMatrix.needsUpdate = hp.needsUpdate = true;
    }
  });
}

/* ---------- boring aliens ---------- */
{
  const r = rng(35), E = [.38, .3], ci = []; while (ci.length < 14) { const d = Math.sqrt(r()) * .92, a = r() * TAU, p = [Math.cos(a) * d, Math.sin(a) * d, r()]; if ([E, ...ci].every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > .24)) ci.push(p); }
  const sl = $('r-mun'), Q = 5; let v = 12, G, L = [];
  stage('c-mun', {
    c1: '#1d0630', c2: '#8c2a6b', fit: b => b ? [5.7, 4] : [5, 4], pitch: .62, yaw: .2, spin: .04,
    build(s) {
      G = galaxy(N(70000, 26000), 5.4, 14, 1.1); s.S.add(G);
      ci.forEach((c, i) => { const g = new T.Group(); g.position.set(c[0] * Q, 0, c[1] * Q); const a = shell(C.pink, 2.6), b = shell(C.pink, 3.2), core = points(2, k => [0, 0, 0, [.42, 1.5][k], rgb(k ? '#ff8fb0' : '#ffffff'), [1, .5][k]]), rings = new T.Group(); for (let k = 0; k < 3; k++) { const m = new T.Mesh(new T.TorusGeometry(.34 + k * .07, .013, 8, 60), new T.MeshBasicMaterial({ color: C.mustard, transparent: true, blending: T.AdditiveBlending })); m.rotation.set(k * 1.1 + i, k * .8, 0); rings.add(m); } g.add(a, b, core, rings); g.o = { a, b, core, rings, c }; L.push(g); s.S.add(g); });
      s.S.add(points(2, i => [E[0] * Q, 0, E[1] * Q, [.4, 1.4][i], rgb(i ? '#4d9dff' : '#e4f2ff'), [1.3, .7][i]]));
    },
    frame(s, dt) {
      G.fade(1 - .45 * smooth(30, 90, v)); v += (+sl.value - v) * (RM ? 1 : Math.min(1, dt * 7)); const reach = .05 + 1.75 * Math.pow(v / 100, 1.7), big = smooth(45, 100, v); let n = 0;
      for (const { o } of L) { const hit = Math.hypot(o.c[0] - E[0], o.c[1] - E[1]) < reach; n += hit; const col = hit ? '#ffc23d' : '#ff9fbc', f = (U.time.value * .35 + o.c[2]) % 1, al = .95 / (1 + reach * 7); o.a.scale.setScalar(reach * Q); o.b.scale.setScalar(Math.max(.01, reach * Q * f)); o.a.u.col.value.set(col); o.b.u.col.value.set(col); o.a.u.uAlpha.value = al; o.b.u.uAlpha.value = al * (1 - f); o.core.scale.setScalar(1 + big * 1.6); o.rings.visible = big > .02; o.rings.scale.setScalar(.4 + big * 1.1); o.rings.rotation.y = U.time.value * .6 + o.c[2] * 9; o.rings.children.forEach(m => m.material.opacity = big); }
      say('s-mun', n === 0 && v > 25 ? 'Their signals reach further now, but still not as far as us.' : n === 0 ? 'There are 14 civilizations here, and none of their signals reach us. This is where the theory says the slider gets stuck.' : n < 14 ? `We'd notice ${n} of the 14 by now. We haven't noticed any, so maybe nobody gets this far.` : 'Everyone is impossible to miss. Since we see nothing like this, Corbet suspects nobody ever gets here.');
    },
    over(s) { const [x, y] = s.project(E[0] * Q, 0, E[1] * Q); s.ring(x, y, 13); s.label('Us', x, y - 22, C.white, 18); }
  });
}

/* ---------- quiet spread ---------- */
{
  const r = rng(50), M = 420, st = []; let guard = 0; while (st.length < M && guard++ < 2e5) { const d = Math.pow(r(), .62) * 5, a = (r() < .5 ? 0 : Math.PI) + Math.log(d * 1.4 + 1) * 2.4 + gauss(r) * .55, p = [Math.cos(a) * d, gauss(r) * .22, Math.sin(a) * d]; if (st.every(q => Math.hypot(q[0] - p[0], q[2] - p[2]) > .17)) st.push(p); }
  const n = st.length, D = (a, b) => Math.hypot(st[a][0] - st[b][0], st[a][1] - st[b][1], st[a][2] - st[b][2]); let ei = 0, bd = 9; st.forEach((p, i) => { const d = Math.hypot(p[0] - 2.2, p[2] - 1.4); if (d < bd) { bd = d; ei = i; } });
  const SEG = 16; let at = null, src = -1, t = 0, stars, trail;
  const go = s => {
    const ok = new Uint8Array(n), par = new Int16Array(n).fill(-1); at = new Float64Array(n).fill(1e9); at[s] = 0; src = s;
    for (let k = 0; k < n; k++) { let u = -1; for (let i = 0; i < n; i++) if (!ok[i] && (u < 0 || at[i] < at[u])) u = i; ok[u] = 1; for (let i = 0; i < n; i++) if (!ok[i]) { const c = at[u] + Math.pow(D(u, i), 1.8) + .012; if (c < at[i]) { at[i] = c; par[i] = u; } } }
    const m = Math.max(...at), P = trail.geometry.attributes.position, A = trail.geometry.attributes.aAt, B = stars.geometry.attributes.aAt; for (let i = 0; i < n; i++) at[i] *= 10 / m;
    for (let i = 0; i < n; i++) { B.setX(i, at[i]); const q = par[i] < 0 ? i : par[i], L = D(q, i); for (let k = 0; k < SEG; k++) { const f = (k + .5) / SEG; P.setXYZ(i * SEG + k, mix(st[q][0], st[i][0], f), mix(st[q][1], st[i][1], f) + Math.sin(f * Math.PI) * L * .22, mix(st[q][2], st[i][2], f)); A.setX(i * SEG + k, par[i] < 0 ? 99 : mix(at[q], at[i], f)); } } P.needsUpdate = A.needsUpdate = B.needsUpdate = true; t = RM ? 10 : 0;
  };
  const S = stage('c-quiet', {
    c1: '#02162f', c2: '#0f5f86', fit: b => b ? [5.6, 3.9] : [4.9, 3.9], pitch: .68, yaw: .1, spin: .045,
    build(s) {
      s.S.add(galaxy(N(45000, 18000), 5.4, 23, .95)); const cs = [C.sky, C.white, '#8ec5ff'].map(rgb), body = 'float k=smoothstep(0.,.05,uT-aAt),f=k*exp(-max(uT-aAt,0.)*2.2);';
      stars = points(n, i => [...st[i], .17 + r() * .1, cs[i % 3], .75], { extra: { aAt: new Float32Array(n).fill(99) }, uni: { uT: { value: 0 } }, decl: 'attribute float aAt;uniform float uT;', body: body + 'c=mix(c,vec3(1.,.72,.2),k)+f*.5;s*=1.+k*.35+f*2.4;' });
      trail = points(n * SEG, () => [0, 0, 0, .075, rgb('#ffb62e'), .8], { extra: { aAt: new Float32Array(n * SEG).fill(99) }, uni: { uT: { value: 0 } }, decl: 'attribute float aAt;uniform float uT;', body: body + 'a=k*.6+f;c+=f*.6;s*=1.+f*1.6;' });
      s.S.add(trail, stars, points(2, i => [...st[ei], [.42, 1.3][i], rgb(i ? '#4d9dff' : '#e4f2ff'), [1.3, .7][i]]));
    },
    frame(s, dt) {
      if (at) t = Math.min(10, t + dt * 1.1); stars.u.uT.value = trail.u.uT.value = at ? t : 0; let k = 0; if (at) for (const a of at) k += a <= t;
      say('s-quiet', !at ? 'Tap any star to give it robots, then watch how far they get.' : t < 10 ? `${t.toFixed(1)} million years. Robots at ${k} of ${n} stars${at[ei] <= t ? ', including ours' : ''}.` : "Every star reached in about 10 million years. The galaxy has had time for that roughly 1,000 times over, and we've found no robots.");
    },
    over(s) { const [x, y] = s.project(...st[ei]); s.ring(x, y, 13); s.label('Us', x, y - 22, C.white, 18); if (src >= 0) { const [a, b] = s.project(...st[src]); s.ring(a, b, 14, C.tomato, 3); s.label('Start', a, b - 22, C.white, 15); } },
    tap(s, x, y) { let m = 0, d = 1e9; st.forEach((p, i) => { const [a, b] = s.project(...p), q = Math.hypot(a - x, b - y); if (q < d && i !== ei) { d = q; m = i; } }); go(m); }
  });
  $('b-quiet').onclick = () => { if (!trail) return; let i; do i = Math.random() * n | 0; while (i === ei); go(i); };
}

/* ---------- missed calls: disk radius 50,000 light-years, link when distance < lifetime in light-years ---------- */
{
  const r = rng(8), Q = 5, all = [...Array(300)].map(() => { const d = Math.sqrt(r()), a = r() * TAU; return [Math.cos(a) * d, Math.sin(a) * d, r()]; }), Li = $('r-life'), Mi = $('r-num'), CAP = 2600, SG = 12; let links = [], big = new Set(), n = 75, key = '', dirty = true, arcs, dots;
  const calc = () => {
    const raw = 100 * Math.pow(400, Li.value / 100), life = raw < 1000 ? Math.round(raw / 50) * 50 : raw < 10000 ? Math.round(raw / 100) * 100 : Math.round(raw / 1000) * 1000; n = +Mi.value; const k = life + '/' + n; if (k === key) return; key = k; dirty = true;
    const reach = life / 50000, f = [...Array(n).keys()], root = i => f[i] === i ? i : f[i] = root(f[i]), has = new Uint8Array(n); links = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const d = Math.hypot(all[i][0] - all[j][0], all[i][1] - all[j][1]); if (d < reach) { has[i] = has[j] = 1; f[root(i)] = root(j); links.push([i, j, d]); } }
    const c = {}; for (let i = 0; i < n; i++) (c[root(i)] ??= []).push(i); const top = Object.values(c).sort((a, b) => b.length - a.length)[0]; big = new Set(top.length > 2 ? top : []); const alone = n - has.reduce((a, b) => a + b, 0), eta = n * reach * reach;
    $('o-life').textContent = life.toLocaleString('en-US') + ' years'; $('o-num').textContent = n;
    say('s-web', alone === n ? `All ${n} are alone. Nobody lasts long enough for a signal to reach anyone else.` : eta < 1 ? `${alone} of ${n} are alone. A few lucky pairs can reach each other.` : eta < 4.33 ? `${n - alone} of ${n} can reach a neighbor. There are groups, but not one big network.` : `The galaxy is linking up. The biggest group has ${top.length} of the ${n} civilizations.`);
  }; Li.oninput = Mi.oninput = calc; calc();
  const sync = () => {
    dirty = false; const P = arcs.geometry.attributes.position, A = arcs.geometry.attributes.aU, K = arcs.geometry.attributes.aCol, L = links.length > CAP ? links.filter((_, i) => i % Math.ceil(links.length / CAP) === 0) : links, y = rgb('#ffb62e'), p = rgb('#ff9fbc'); let v = 0;
    for (const [i, j, d] of L) { const c = big.has(i) ? y : p, q = u => [mix(all[i][0], all[j][0], u) * Q, Math.sin(u * Math.PI) * d * Q * .3, mix(all[i][1], all[j][1], u) * Q]; for (let k = 0; k < SG; k++) for (const u of [k / SG, (k + 1) / SG]) { P.setXYZ(v, ...q(u)); A.setXY(v, u, all[i][2] + all[j][2]); K.setXYZ(v++, ...c); } }
    arcs.geometry.setDrawRange(0, v); arcs.material.uniforms.gain.value = clamp(260 / L.length, .13, 1); P.needsUpdate = A.needsUpdate = K.needsUpdate = true; const S = dots.geometry.attributes.aOn; for (let i = 0; i < 300; i++) S.setX(i, i >= n ? 0 : big.has(i) ? 2 : 1); S.needsUpdate = true;
  };
  stage('c-web', {
    c1: '#070d3f', c2: '#3345d8', fit: b => b ? [5.7, 4] : [5, 4], pitch: .6, yaw: .3, spin: .05,
    build(s) {
      s.S.add(galaxy(N(60000, 24000), 5.5, 31, 1)); const V = CAP * SG * 2, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(V * 3), 3)); g.setAttribute('aCol', new T.BufferAttribute(new Float32Array(V * 3), 3)); g.setAttribute('aU', new T.BufferAttribute(new Float32Array(V * 2), 2));
      arcs = new T.LineSegments(g, new T.ShaderMaterial({ uniforms: { time: U.time, gain: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec2 aU;attribute vec3 aCol;varying vec2 u;varying vec3 c;void main(){u=aU;c=aCol;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float time,gain;varying vec2 u;varying vec3 c;void main(){float f=fract(time*.45+u.y),d=abs(u.x-f),p=exp(-d*d*160.);gl_FragColor=vec4(c+p*.7,(.6+p*.9)*gain);}' })); arcs.frustumCulled = false; s.S.add(arcs);
      dots = points(600, i => [all[i % 300][0] * Q, 0, all[i % 300][1] * Q, i < 300 ? .3 : 1, rgb('#ffffff'), i < 300 ? 1 : .55], { extra: { aOn: new Float32Array(600) }, decl: 'attribute float aOn;', body: 'a=min(aOn,1.);c*=aOn>1.5?vec3(1.,.74,.22):vec3(1.,.62,.74);' }); s.S.add(dots);
    },
    frame() { if (dirty) { sync(); const S = dots.geometry.attributes.aOn; for (let i = 0; i < 300; i++) S.setX(i + 300, S.getX(i)); } }
  });
}
document.documentElement.classList.add('gl');
