/* Feza Futbol — ONAYLI modeller (değiştirilmeden kopya): ../feza-kayip-isiklar/src/ 00_core.js (yalnız yardımcılar), 04_feza.js, 04_bilbo.js,
   04_piril.js, 04_baba.js (yalnız model), 04_hala.js. Tek kapsam içinde: global ad sızmaz. Dışa: window.KK_ONAYLI = { FEZA, BILBO, PIRIL, BABA, HALA }.
   Sahibi: KARAKTER. Futbol forması/animasyon src/karakterler.js'dedir. */
(function () {
'use strict';
const ICON = true, SILENT = true, DEBUG = false, BASIC = false, ANISO = 4;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const smooth01 = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const dampAngle = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
const dist2 = (ax, az, bx, bz) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz);
const $ = id => document.getElementById(id);

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Seeded randomness for level generation (RNG.seed(n) first). Math.random-based frand/fpick are for effects.
const RNG = {
  _r: Math.random,
  seed(s) { this._r = mulberry32(s >>> 0); },
  r() { return this._r(); },
  range(a, b) { return a + this._r() * (b - a); },
  int(a, b) { return a + Math.floor(this._r() * (b - a + 1)); },
  pick(arr) { return arr[Math.floor(this._r() * arr.length)]; },
  chance(p) { return this._r() < p; },
};
const frand = (a = 0, b = 1) => a + Math.random() * (b - a);
const fpick = arr => arr[Math.floor(Math.random() * arr.length)];

const TIME = { t: 0, dt: 0, u: { value: 0 } };   // TIME.u: shared shader uniform (seconds), updated by the main loop
const UP = new THREE.Vector3(0, 1, 0), ZERO3 = new THREE.Vector3();
const GC = {};
function gcache(key, make) { let g = GC[key]; if (!g) { g = GC[key] = make(); g.userData.cached = true; } return g; }
const G = {
  sphere: (w = 20, h) => gcache(`s${w}_${h}`, () => new THREE.SphereGeometry(1, w, h ?? Math.max(6, Math.round(w * 0.7)))),
  hemi: (w = 20) => gcache(`hs${w}`, () => new THREE.SphereGeometry(1, w, Math.max(4, w >> 1), 0, TAU, 0, Math.PI / 2)),
  cyl: (rt = 1, rb = 1, seg = 16, open = false) => gcache(`c${rt}_${rb}_${seg}_${open}`, () => new THREE.CylinderGeometry(rt, rb, 1, seg, 1, open)),
  cone: (seg = 12) => gcache(`k${seg}`, () => new THREE.ConeGeometry(1, 1, seg)),
  box: () => gcache('b', () => new THREE.BoxGeometry(1, 1, 1)),
  rbox: (seg = 2) => gcache(`rb${seg}`, () => roundedBox(seg)),
  torus: (arc = TAU, tube = 0.25, seg = 16) => gcache(`t${arc.toFixed(3)}_${tube}_${seg}`, () => new THREE.TorusGeometry(1, tube, 8, seg, arc)),
  capsule: (len = 1, seg = 12) => gcache(`cp${len}_${seg}`, () => new THREE.CapsuleGeometry(1, len, 4, seg)),
  ico: (detail = 1) => gcache(`i${detail}`, () => new THREE.IcosahedronGeometry(1, detail)),
  dodeca: () => gcache('d', () => new THREE.DodecahedronGeometry(1, 0)),
  octa: () => gcache('o', () => new THREE.OctahedronGeometry(1, 0)),
};
// Unit cube with softly bevelled edges (sphere-projected corners) – nicer highlights than a hard box.
function roundedBox(seg) {
  const g = new THREE.BoxGeometry(1, 1, 1, seg * 2 + 1, seg * 2 + 1, seg * 2 + 1);
  const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3(), r = 0.12;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(clamp(v.x, -0.5 + r, 0.5 - r), clamp(v.y, -0.5 + r, 0.5 - r), clamp(v.z, -0.5 + r, 0.5 - r));
    const d = v.clone().sub(c);
    if (d.lengthSq() > 1e-8) { d.normalize(); v.copy(c).addScaledVector(d, r); p.setXYZ(i, v.x, v.y, v.z); n.setXYZ(i, d.x, d.y, d.z); }
  }
  return g;
}

// ── Kit: renkli ilkel parçaları tek bir geometride birleştirir (az çizim çağrısı) ──
// k.add(geo, color, pos, rot, scale): color = hex | THREE.Color | (x,y,z)=>THREE.Color (per-vertex, x/y/z = final position)
// rot = [x,y,z] Euler | THREE.Quaternion; scale = number | [x,y,z]. k.push()/k.pop() nest transforms.
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s3 = new THREE.Vector3(), _p3 = new THREE.Vector3();
function tmat(pos, rot, scl) {
  const m = new THREE.Matrix4();
  _p3.set(pos ? pos[0] : 0, pos ? pos[1] : 0, pos ? pos[2] : 0);
  if (rot && rot.isQuaternion) _q.copy(rot); else if (rot) _q.setFromEuler(_e.set(rot[0] || 0, rot[1] || 0, rot[2] || 0)); else _q.identity();
  if (scl === undefined || scl === null) _s3.set(1, 1, 1); else if (typeof scl === 'number') _s3.set(scl, scl, scl); else _s3.set(scl[0], scl[1], scl[2]);
  return m.compose(_p3, _q, _s3);
}
class Kit {
  constructor() { this.parts = []; this.stack = [new THREE.Matrix4()]; }
  top() { return this.stack[this.stack.length - 1]; }
  push(pos, rot, scl) { this.stack.push(this.top().clone().multiply(tmat(pos, rot, scl))); return this; }
  pop() { if (this.stack.length > 1) this.stack.pop(); return this; }
  add(geo, color, pos, rot, scl) {
    const c = typeof color === 'function' ? color : (color && color.isColor ? color.clone() : new THREE.Color(color ?? 0xffffff));
    this.parts.push({ geo, color: c, m: this.top().clone().multiply(tmat(pos, rot, scl)) });
    return this;
  }
  // Cylinder segment from p0 to p1 (arrays [x,y,z]) with radius r (r1 = end radius), e.g. limbs/legs.
  seg(p0, p1, r, color, r1 = r, sides = 10) {
    const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1), d = b.clone().sub(a), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
    const mid = a.clone().add(b).multiplyScalar(0.5);
    return this.add(G.cyl(r1 / r, 1, sides), color, [mid.x, mid.y, mid.z], q, [r, len, r]);
  }
  build() { return mergeParts(this.parts); }
}
function mergeParts(parts) {
  let nv = 0, ni = 0;
  for (const p of parts) { const P = p.geo.attributes.position; nv += P.count; ni += p.geo.index ? p.geo.index.count : P.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let vo = 0, io = 0;
  for (const p of parts) {
    const g = p.geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    nm.getNormalMatrix(p.m);
    const fn = typeof p.color === 'function' ? p.color : null;
    for (let i = 0; i < P.count; i++) {
      const o = (vo + i) * 3;
      v.fromBufferAttribute(P, i).applyMatrix4(p.m);
      pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
      const c = fn ? fn(v.x, v.y, v.z) : p.color;
      col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
      if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[o] = v.x; nor[o + 1] = v.y; nor[o + 2] = v.z; }
      if (U) { uv[(vo + i) * 2] = U.getX(i); uv[(vo + i) * 2 + 1] = U.getY(i); }
    }
    if (g.index) { const I = g.index; for (let i = 0; i < I.count; i++) idx[io + i] = I.getX(i) + vo; io += I.count; }
    else { for (let i = 0; i < P.count; i++) idx[io + i] = vo + i; io += P.count; }
    vo += P.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}
const col3 = hex => new THREE.Color(hex);
const mixCol = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

// Place an object on a sphere of radius R (e.g. eyes on a head): local (x, y) on the face, returns [pos, quaternion].
function onSphere(x, y, R, inset = 0) {
  const z = Math.sqrt(Math.max(1e-4, R * R - x * x - y * y)) - inset;
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.asin(clamp(y / R, -1, 1)), Math.atan2(x, z), 0, 'YXZ'));
  return [[x, y, z], q];
}

// ── Malzemeler ──
function stdMat(o = {}) { return new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.6, metalness: 0 }, o)); }
function vcMat(o = {}) { return stdMat(Object.assign({ vertexColors: true }, o)); }
// Unlit HDR colour (> 1 blooms): glowing blades, crystals, flames, eyes.
function glowMat(color, intensity = 2.5, o = {}) { return new THREE.MeshBasicMaterial(Object.assign({ color: new THREE.Color(color).multiplyScalar(intensity) }, o)); }
// Inject GLSL into a built-in material. o: {uniforms, vDecl, vBegin, fDecl, fMap, fNormal:[search, replace], fOut, key}
function patchMat(mat, o) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (o.uniforms) Object.assign(sh.uniforms, o.uniforms);
    if (o.vDecl) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + o.vDecl);
    if (o.vBegin) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + o.vBegin);
    if (o.fDecl) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + o.fDecl);
    if (o.fMap) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', o.fMap);
    if (o.fNormal) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(o.fNormal[0], o.fNormal[1]));
    if (o.fOut) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', o.fOut + '\n#include <opaque_fragment>');
    prev.call(mat, sh, r);
  };
  const k = (mat.userData.pkey || '') + '|' + (o.key || 'p');
  mat.userData.pkey = k;
  mat.customProgramCacheKey = () => k;
  return mat;
}
// Soft coloured edge light – makes characters pop off the ground (stylised, "premium" look).
function rimify(mat, color = 0xffffff, strength = 0.22, power = 2.8) {
  return patchMat(mat, {
    uniforms: { rimColor: { value: new THREE.Color(color).multiplyScalar(strength) }, rimPow: { value: power } },
    fDecl: 'uniform vec3 rimColor; uniform float rimPow;',
    fOut: 'outgoingLight += rimColor * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), rimPow);',
    key: 'rim',
  });
}
// Free GPU memory of an object tree (cached geometries and materials flagged userData.keep are kept).
function disposeTree(obj) {
  obj.traverse(o => {
    if (o.geometry && !o.geometry.userData.cached && !o.geometry.userData.keep) o.geometry.dispose();
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) if (!m.userData.keep) m.dispose();
  });
  if (obj.parent) obj.parent.remove(obj);
}
// Mark an object and its meshes as shadow casters/receivers.
function shadows(obj, cast = true, receive = false) { obj.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; } }); return obj; }
const COMPANION = { register() {} }; const BILBO_FOLLOW = { create() { return {}; } };
/* ==== 04_feza.js ==== */
/* ── Feza: kahraman modeli + canlı animasyon, ekipman modelleri (ışın kılıcı / şapka / pelerin), eşya tanımları, küçük resimler ──
   FEZA.create() → H · FEZA.portrait(H) → dataURL · ITEMS (bkz. src/SPEC.md "FEZA + ITEMS").
   Warriors carry lightsabers; wizards carry wooden wands: ITEMS.bladeColor(item), H.ignite(), H.bladeOn; the blade retracts while
   he sleeps and re-ignites when he wakes. Extra: H.retract(), ITEMS.nameOf(item) (current name, for old saves).
   Body = one skeleton + three SkinnedMeshes (skin, clothes, shoes) with rigid + blended weights, so knees, elbows, waist and
   neck bend smoothly; hair sits on the head bone. Eyes, lashes, brows, mouth and blush are drawn by the skin shader from a
   per-vertex (yaw, pitch) head coordinate: crisp at any zoom, animated by uniforms, no extra draw call.
   Extras beyond the SPEC: FEZA.warm() / ITEMS.prebake(n) (shader warm-up + thumbnail/portrait pre-rendering, also driven
   automatically from the first hero's update), FEZA.portrait(H, hatItem?), ITEMS.thumb(item, lazy?). */
'use strict';

const { FEZA, ITEMS } = (function () {
  // ── (G4) Yeni görünüm anahtarı: adres ?eskifeza ile eski yüz/saç/gölge ──
  const V2ON = !(typeof location !== 'undefined' && /eskifeza/.test(location.search));
  // ── Helpers ──
  const sq = x => x * x;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeIO = t => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const wrapPI = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  const keep = o => { o.userData.keep = true; return o; };   // shared: disposeTree() leaves it alone
  const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const V2 = (x, y = x) => new THREE.Vector2(x, y);
  const canvasEl = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function tex(n) {
    if (typeof TEX === 'undefined') return null;
    if (!TEX.ready && !TEX[n] && TEX.init) { try { TEX.init(); } catch (e) { return null; } }
    return TEX[n] && TEX[n].map ? TEX[n] : null;
  }
  // Every Feza/equipment material writes stencil 1 where it is visible; the x-ray pass only draws where it is not.
  function stencil(m) {
    m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.AlwaysStencilFunc;
    m.stencilZPass = THREE.ReplaceStencilOp; m.stencilFail = THREE.KeepStencilOp; m.stencilZFail = THREE.KeepStencilOp;
    return m;
  }
  const RARITY = [{ ad: 'Sıradan', color: '#f4f4f4' }, { ad: 'Sihirli', color: '#5aa8ff' }, { ad: 'Nadir', color: '#ffd23f' }, { ad: 'Efsane', color: '#ff8a1c' }];
  const rarCol = r => (RARITY[r] || RARITY[0]).color;
  const baseId = it => (it && it.base && it.base.id) ? it.base.id : (it ? it.base : null);
  const itemKey = it => it.slot + ':' + baseId(it) + ':' + (it.rarity | 0);

  // ── Geometry builders ──
  // Grid surface fn(u, v, out) for u, v in [0,1]; normals by central differences, oriented away from `ctr`.
  function paramGeo(fn, nu, nv, ctr, wrapU) {
    const n1 = nu + 1, nV = n1 * (nv + 1);
    const pos = new Float32Array(nV * 3), nor = new Float32Array(nV * 3), uv = new Float32Array(nV * 2);
    const p = v3(), a = v3(), b = v3(), c = v3(), d = v3(), n = v3(), e = 1e-3;
    for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
      const u = i / nu, v = j / nv;
      fn(u, v, p);
      fn(wrapU ? u + e : Math.min(1, u + e), v, a); fn(wrapU ? u - e : Math.max(0, u - e), v, b); a.sub(b);
      fn(u, Math.min(1, v + e), c); fn(u, Math.max(0, v - e), d); c.sub(d);
      n.crossVectors(a, c);
      if (n.lengthSq() < 1e-14) n.copy(p).sub(ctr);
      n.normalize();
      if (n.dot(d.copy(p).sub(ctr)) < 0) n.negate();
      pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z;
      nor[k * 3] = n.x; nor[k * 3 + 1] = n.y; nor[k * 3 + 2] = n.z;
      uv[k * 2] = u; uv[k * 2 + 1] = v;
    }
    const idx = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * n1 + i; idx.push(q, q + 1, q + n1 + 1, q, q + n1 + 1, q + n1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    fixWinding(g);
    return g;
  }
  // Make triangle winding agree with the vertex normals (front faces outward).
  function fixWinding(g) {
    const I = g.index.array, P = g.attributes.position, N = g.attributes.normal, a = v3(), b = v3(), c = v3(), n = v3();
    let s = 0;
    for (let t = 0; t < I.length; t += 3 * Math.max(1, (I.length / 3 / 60) | 0)) {
      a.fromBufferAttribute(P, I[t]); b.fromBufferAttribute(P, I[t + 1]).sub(a); c.fromBufferAttribute(P, I[t + 2]).sub(a);
      n.crossVectors(b, c); if (n.lengthSq() < 1e-16) continue;
      a.fromBufferAttribute(N, I[t]); s += n.dot(a) > 0 ? 1 : -1;
    }
    if (s < 0) for (let t = 0; t < I.length; t += 3) { const x = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = x; }
  }
  // Lathe (profile bottom → top as [r, y]) with the seam at the back, elliptic (sx, sz), UVs in texture tiles if `tile`.
  function lathe(prof, seg, cx, cz, sx, sz, tile) {
    const pts = prof.map(p => V2(p[0], p[1]));
    const g = new THREE.LatheGeometry(pts, seg, Math.PI, TAU);
    g.applyMatrix4(new THREE.Matrix4().makeScale(sx, 1, sz));
    g.translate(cx, 0, cz);
    if (tile) {
      const uv = g.attributes.uv, n = pts.length, L = [0];
      let rMax = 0;
      for (let j = 0; j < n; j++) { rMax = Math.max(rMax, pts[j].x); if (j) L[j] = L[j - 1] + pts[j].distanceTo(pts[j - 1]); }
      const C = TAU * rMax * (sx + sz) / 2;
      for (let i = 0; i <= seg; i++) for (let j = 0; j < n; j++) uv.setXY(i * n + j, i / seg * C / tile, L[j] / tile);
    }
    return g;
  }
  // Sweep an elliptic cross-section along points P[i] with up vectors U[i]. wf/tf(t) half width/thickness,
  // flat squashes the underside, colf(t, color), flexf(t). Returns indexed geometry with color + aFlex.
  function sweep(P, U, wf, tf, M, flat, colf, flexf) {
    const N = P.length - 1, nv = (N + 1) * (M + 1);
    const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3), fl = new Float32Array(nv);
    const T = v3(), Nn = v3(), B = v3(), q = v3(), c = new THREE.Color();
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      T.subVectors(P[Math.min(N, i + 1)], P[Math.max(0, i - 1)]).normalize();
      Nn.copy(U[i]).addScaledVector(T, -U[i].dot(T)).normalize();
      B.crossVectors(T, Nn).normalize();
      const w = wf(t), th = tf(t), f = flexf ? flexf(t) : 0;
      colf(t, c);
      for (let k = 0; k <= M; k++) {
        const a = k / M * TAU, ca = Math.cos(a), sa = Math.sin(a), o = i * (M + 1) + k;
        q.copy(P[i]).addScaledVector(B, ca * w).addScaledVector(Nn, sa < 0 ? sa * th * flat : sa * th);
        pos[o * 3] = q.x; pos[o * 3 + 1] = q.y; pos[o * 3 + 2] = q.z;
        uv[o * 2] = k / M; uv[o * 2 + 1] = t;
        col[o * 3] = c.r; col[o * 3 + 1] = c.g; col[o * 3 + 2] = c.b;
        fl[o] = f;
      }
    }
    const idx = [];
    for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const a = i * (M + 1) + k, b = a + M + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aFlex', new THREE.BufferAttribute(fl, 1));
    g.setIndex(idx);
    g.computeVertexNormals();
    // outward check: the top of the ring (k = M/4) must face +up
    const k4 = Math.round(M / 4), mid = Math.floor(N / 2) * (M + 1), nA = g.attributes.normal;
    T.subVectors(P[Math.min(N, Math.floor(N / 2) + 1)], P[Math.max(0, Math.floor(N / 2) - 1)]).normalize();
    Nn.copy(U[Math.floor(N / 2)]).addScaledVector(T, -U[Math.floor(N / 2)].dot(T)).normalize();
    if (q.fromBufferAttribute(nA, mid + k4).dot(Nn) < 0) {
      const I = g.index.array; for (let t = 0; t < I.length; t += 3) { const x = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = x; }
      g.computeVertexNormals();
    }
    return g;
  }
  // Catmull-Rom through 3D points, returns N+1 samples.
  const curvePts = (pts, N) => new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(N);
  // Concatenate geometries that share the same attribute set.
  function concat(geos) {
    const names = Object.keys(geos[0].attributes);
    let nv = 0, ni = 0;
    for (const g of geos) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const out = new THREE.BufferGeometry(), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    for (const n of names) {
      const s = geos[0].attributes[n].itemSize, arr = new Float32Array(nv * s);
      let vo = 0;
      for (const g of geos) { const a = g.attributes[n]; for (let i = 0; i < a.count * s; i++) arr[vo * s + i] = a.array[i]; vo += g.attributes.position.count; }
      out.setAttribute(n, new THREE.BufferAttribute(arr, s));
    }
    let vo = 0, io = 0;
    for (const g of geos) {
      const c = g.attributes.position.count;
      if (g.index) { const I = g.index.array; for (let i = 0; i < I.length; i++) idx[io + i] = I[i] + vo; io += I.length; }
      else { for (let i = 0; i < c; i++) idx[io + i] = vo + i; io += c; }
      vo += c;
    }
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    out.computeBoundingSphere();
    return out;
  }
  // Kit-like merge with skin weights. part: {geo, bone} or {geo, w(x,y,z) → [bone0, bone1, weight1]}, color hex|fn, face?
  function mergeSkinned(parts, withFace) {
    let nv = 0, ni = 0;
    for (const p of parts) { nv += p.geo.attributes.position.count; ni += p.geo.index ? p.geo.index.count : p.geo.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3);
    const si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), face = withFace ? new Float32Array(nv * 2).fill(-10) : null;
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0;
    const cc = new THREE.Color();
    for (const p of parts) {
      const g = p.geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, F = g.attributes.aFace, C = g.attributes.color;
      const cfn = typeof p.color === 'function' ? p.color : null, cfix = cfn ? null : new THREE.Color(p.color ?? 0xffffff);
      for (let i = 0; i < P.count; i++) {
        const o = vo + i, x = P.getX(i), y = P.getY(i), z = P.getZ(i);
        pos[o * 3] = x; pos[o * 3 + 1] = y; pos[o * 3 + 2] = z;
        nor[o * 3] = N.getX(i); nor[o * 3 + 1] = N.getY(i); nor[o * 3 + 2] = N.getZ(i);
        if (U) { uv[o * 2] = U.getX(i); uv[o * 2 + 1] = U.getY(i); }
        const c = cfn ? cfn(x, y, z) : C ? cc.setRGB(C.getX(i), C.getY(i), C.getZ(i)).multiply(cfix) : cfix;
        col[o * 3] = c.r; col[o * 3 + 1] = c.g; col[o * 3 + 2] = c.b;
        if (p.w) { const w = p.w(x, y, z); si[o * 4] = w[0]; si[o * 4 + 1] = w[1]; sw[o * 4] = 1 - w[2]; sw[o * 4 + 1] = w[2]; }
        else { si[o * 4] = p.bone; sw[o * 4] = 1; }
        if (face && F) { face[o * 2] = F.getX(i); face[o * 2 + 1] = F.getY(i); }
      }
      if (g.index) { const I = g.index.array; for (let i = 0; i < I.length; i++) idx[io + i] = I[i] + vo; io += I.length; }
      else { for (let i = 0; i < P.count; i++) idx[io + i] = vo + i; io += P.count; }
      vo += P.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    out.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    if (face) out.setAttribute('aFace', new THREE.BufferAttribute(face, 2));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    out.computeBoundingSphere();
    return keep(out);
  }
  const kitGeo = f => { const k = new Kit(); f(k); return k.build(); };

  // ── Head shape (head-bone space; bone sits at the neck base, world y = HB in bind pose) ──
  const HB = 0.84, HC = v3(0, 0.24, 0.012);
  function headSurf(th, ph, o) {
    const cp = Math.cos(ph), dx = Math.sin(th) * cp, dy = Math.sin(ph), dz = Math.cos(th) * cp;
    let x = dx * 0.272, y = dy * lerp(0.198, 0.262, sstep(-0.35, 0.35, dy)), z = dz * lerp(0.27, 0.258, sstep(-0.35, 0.35, dz));
    const jaw = sstep(0.3, 1.25, -ph);                                                     // narrower jaw, short soft chin
    x *= 1 - 0.22 * jaw; z *= 1 - 0.16 * jaw;
    const at = Math.abs(th), front = sstep(-0.1, 0.4, dz);
    let b = 0.022 * Math.exp(-sq((at - 0.5) / 0.33) - sq((ph + 0.35) / 0.27)) * front;      // round cheeks
    b += 0.013 * Math.exp(-sq(th / 0.08) - sq((ph + 0.262) / 0.065));                      // button nose
    b += 0.006 * Math.exp(-sq(th / 0.3) - sq((ph + 0.92) / 0.2));                          // chin
    o.set(HC.x + x + dx * b, HC.y + y + dy * b, HC.z + z + dz * b);
    return o;
  }
  const _ha = v3(), _hb = v3(), _hc = v3(), _hd = v3();
  function headNormal(th, ph, o) {
    const e = 1e-3;
    headSurf(th + e, ph, _ha); headSurf(th - e, ph, _hb); _ha.sub(_hb);
    headSurf(th, Math.min(ph + e, 1.5707), _hc); headSurf(th, Math.max(ph - e, -1.5707), _hd); _hc.sub(_hd);
    o.crossVectors(_ha, _hc);
    if (o.lengthSq() < 1e-12) { headSurf(th, ph, o); o.sub(HC); }
    return o.normalize();
  }
  // Non-uniform head grid: dense over the face, sparse at the back and top (under the hair) → a third of the triangles.
  const headTh = u => { const s = 2 * u - 1; return Math.PI * s * (0.38 + 0.62 * s * s); };
  const PH_CDF = (() => {
    const N = 256, d = ph => 1 + 1.4 * Math.exp(-sq((ph + 0.3) / 0.6)), c = [0];
    for (let i = 1; i <= N; i++) c.push(c[i - 1] + d(-Math.PI / 2 + (i - 0.5) / N * Math.PI));
    return c.map(x => x / c[N]);
  })();
  function headPh(v) {
    v = clamp(v, 0, 1);
    let lo = 0, hi = PH_CDF.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (PH_CDF[m] <= v) lo = m; else hi = m; }
    const f = (v - PH_CDF[lo]) / Math.max(1e-9, PH_CDF[hi] - PH_CDF[lo]);
    return -Math.PI / 2 + (lo + f) / (PH_CDF.length - 1) * Math.PI;
  }
  function headGeo() {
    const NU = 64, NV = 40, ctr = v3(0, HB + HC.y, HC.z);
    const g = paramGeo((u, v, o) => { headSurf(headTh(u), headPh(v), o); o.y += HB; }, NU, NV, ctr, true);
    const f = new Float32Array((NU + 1) * (NV + 1) * 2);
    for (let j = 0, k = 0; j <= NV; j++) for (let i = 0; i <= NU; i++, k++) { f[k * 2] = headTh(i / NU); f[k * 2 + 1] = headPh(j / NV); }
    g.setAttribute('aFace', new THREE.BufferAttribute(f, 2));
    return g;
  }
  // Ears (half covered by the side hair, like in the photo): a thin plate with a rolled rim, tilted back a little.
  const EAR = { th: 1.6, ph: -0.19 };
  function earGeo(s) {
    const th = s * EAR.th, p = headSurf(th, EAR.ph, v3()), n = headNormal(th, EAR.ph, v3());
    const X = n.clone(), Y = v3(0, 1, 0).addScaledVector(X, -X.y).normalize().applyAxisAngle(X, -0.22 * s), Z = v3().crossVectors(X, Y);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    const c = p.clone().addScaledVector(n, 0.004); c.y += HB;
    const o = c.clone().addScaledVector(X, 0.008), inner = new THREE.Color(0xe9a390), outer = new THREE.Color(0xf6cdb8), tmp = new THREE.Color(), w = v3();
    const col = (x, y, z) => { w.set(x, y, z).sub(o); return tmp.copy(inner).lerp(outer, sstep(0.008, 0.022, Math.hypot(w.dot(Y), w.dot(Z) * 1.3))); };
    return kitGeo(k => {
      k.add(G.sphere(12, 8), col, [c.x, c.y, c.z], q, [0.009, 0.034, 0.024]);
      k.push([o.x, o.y, o.z], q).add(G.torus(TAU, 0.34, 18), 0xf6cdb8, [0, 0.002, 0], [0, Math.PI / 2, 0], [0.018, 0.026, 0.02]).pop();
    });
  }

  // ── Hair: a shell over the scalp plus ~75 short, tousled locks (a boy's shaggy cut: nape at the top of the neck,
  // ears half covered, fringe swept diagonally so one corner of the forehead shows) and a few cowlicks ──
  const HAIR_D = new THREE.Color(0x352010), HAIR_L = new THREE.Color(0x56351c), HAIR_H = new THREE.Color(0x7d532d);
  function hairline(th) {
    const a = Math.abs(th), saw = th * 2.3 + 0.35 - Math.floor(th * 2.3 + 0.35);
    const front = 0.46 + 0.06 * th + (V2ON ? 0.022 : 0.06) * Math.pow(saw, 1.7);                              // the locks make the fringe edge
    let h = lerp(front, -0.3, sstep(0.6, 1.25, a));                                          // temples → sideburns
    h = lerp(h, -0.28, sstep(1.75, 2.2, a));                                                 // behind the ears
    h = lerp(h, -0.34, sstep(2.4, 2.9, a));                                                  // nape (the idle head tilt lowers it)
    h = lerp(h, -0.04, sstep(1.28, 1.46, a) * (1 - sstep(1.76, 1.96, a)));                   // around the ear
    return h + (V2ON ? 0.012 : 0.03) * Math.sin(th * 11 + 0.7) * sstep(0.5, 1.2, a);
  }
  function hairThick(th, ph) {
    const a = Math.abs(th);
    return (0.016 + 0.034 * sstep(-0.1, 1.1, ph) + 0.006 * sstep(1.9, 2.8, a) * sstep(-0.6, 0.3, ph)) * (V2ON ? 1 + 0.4 * sstep(0.7, 1.3, ph) : 1);
  }
  const capLift = (th, ph) => { const hl = hairline(th); return hairThick(th, ph) * sstep(hl - 0.1, hl + 0.06, ph); };
  const dirOf = (th, ph) => v3(Math.sin(th) * Math.cos(ph), Math.sin(ph), Math.cos(th) * Math.cos(ph));
  function hairCapGeo() {
    const NU = 128, NV = 16, n = v3(), ctr = HC.clone();
    const g = paramGeo((u, v, o) => {
      const th = -Math.PI + u * TAU, hl = hairline(th), s = Math.pow(v, 0.85), ph = lerp(hl, Math.PI / 2 - 1e-3, s);
      headSurf(th, ph, o); headNormal(th, ph, n);
      o.addScaledVector(n, hairThick(th, ph) * (0.18 + 0.82 * sstep(0, 0.16, v)));
    }, NU, NV, ctr, true);
    const cnt = g.attributes.position.count, col = new Float32Array(cnt * 3), fl = new Float32Array(cnt), uv = g.attributes.uv, c = new THREE.Color();
    for (let i = 0; i < cnt; i++) {
      const u = uv.getX(i), v = uv.getY(i), th = -Math.PI + u * TAU;
      const streak = 0.5 + 0.5 * Math.sin(th * 23 + Math.sin(th * 7) * 2) * Math.sin(th * 9 + 1);
      c.copy(HAIR_D).lerp(HAIR_L, 0.3 + 0.25 * streak * sstep(0.1, 0.8, v)).multiplyScalar(0.8 + 0.2 * sstep(0, 0.3, v));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      uv.setXY(i, u * 10, v * 2.2);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aFlex', new THREE.BufferAttribute(fl, 1));
    return g;
  }
  function hairLocks() {
    const R = mulberry32(20190612), r = (a, b) => a + R() * (b - a), L = [];
    const add = (pts, w, t, tone, flex, tuft) => L.push({ pts, w, t, tone, flex, tuft: !!tuft });
    const P = (th, ph, lift) => [dirOf(th, ph), lift];
    const lock4 = (th0, ph0, th1, ph1, lifts, w, t, tone, flex, bulge = 0) => add([P(th0, ph0, lifts[0]), P(lerp(th0, th1, 0.4) + bulge, lerp(ph0, ph1, 0.42), lifts[1]),
      P(lerp(th0, th1, 0.78), lerp(ph0, ph1, 0.8), lifts[2]), P(th1, ph1, lifts[3])], w, t, tone, flex);
    // fringe: swept diagonally to Feza's right (th < 0) — short on his left so that corner of the forehead shows,
    // down to the right brow; some tips flick up
    for (let i = 0; i < 12; i++) {
      const f = i / 11, th0 = 0.8 - i * 0.125 + r(-0.03, 0.03), ph0 = 0.8 + r(-0.04, 0.05);
      const th1 = th0 - 0.3 - r(0, 0.14), ph1 = lerp(0.37, 0.15, f) + r(-0.03, 0.03) - Math.max(0, -th1 - 0.5) * 0.2;
      lock4(th0, ph0, th1, ph1, [0, 0.017, 0.013, 0.011 + 0.012 * R()], r(0.05, 0.064), r(0.018, 0.022), r(0.05, 0.75), 0.8, 0.02);
    }
    for (let i = 0; i < 5; i++) {   // shorter top layer so the fringe root is not a flat line
      const th0 = 0.62 - i * 0.3 + r(-0.05, 0.05), ph0 = 1.0 + r(0, 0.08);
      lock4(th0, ph0, th0 - 0.3 - r(0, 0.1), 0.5 + r(0, 0.08), [0, 0.018, 0.017, 0.014], r(0.055, 0.07), 0.02, r(0.4, 1), 0.7, 0.03);
    }
    lock4(0.1, 0.74, 0.36, 0.44, [0, 0.015, 0.017, 0.022], 0.044, 0.017, 0.85, 0.8);          // one rebel the other way
    // sides: shaggy, ear-lobe length in front of and behind the ear, short over it; tips flick outward
    for (const s of [1, -1]) {
      for (let i = 0; i < 3; i++) {   // temples / sideburns
        const th0 = s * (0.8 + i * 0.16 + r(-0.03, 0.03)), ph0 = 0.5 + r(-0.03, 0.06);
        lock4(th0, ph0, th0 + s * (0.14 + r(0, 0.08)), -0.06 - r(0, 0.05), [0, 0.018, 0.022, 0.03], r(0.056, 0.068), 0.021, r(0.1, 0.9), 1, s * 0.04);
      }
      for (let i = 0; i < 3; i++) {   // over the ear: covers its top half
        const th0 = s * (1.36 + i * 0.17 + r(-0.03, 0.03)), ph0 = 0.56 + r(-0.03, 0.06);
        lock4(th0, ph0, th0 + s * r(0.04, 0.14), 0.1 - r(0, 0.05), [0, 0.02, 0.026, 0.032], r(0.06, 0.072), 0.022, r(0, 1), 1);
      }
      for (let i = 0; i < 3; i++) {   // behind the ear
        const th0 = s * (1.95 + i * 0.2 + r(-0.04, 0.04)), ph0 = 0.62 + r(-0.03, 0.08);
        lock4(th0, ph0, th0 + s * r(0.04, 0.16), -0.02 - r(0, 0.06), [0, 0.02, 0.025, 0.03], r(0.064, 0.076), 0.023, r(0, 1), 1);
      }
      for (let i = 0; i < 4; i++) {   // short upper-side layer (volume seen from above)
        const th0 = s * (0.8 + i * 0.42 + r(-0.05, 0.05)), ph0 = 1.02 + r(0, 0.1);
        lock4(th0, ph0, th0 + s * r(0.04, 0.16), 0.26 + r(-0.08, 0.08), [0, 0.021, 0.026, 0.028], r(0.068, 0.082), 0.024, r(0.3, 1), 0.8);
      }
    }
    // nape: uneven tips at the top of the neck, flicking out
    for (let i = 0; i < 9; i++) {
      const th0 = Math.PI + (i - 4) * 0.22 + r(-0.04, 0.04), ph0 = 0.72 + r(0, 0.1), th1 = th0 + r(-0.12, 0.12), ph1 = 0.04 - r(0, 0.08) + (i & 1) * 0.05;
      lock4(th0, ph0, th1, ph1, [0, 0.02, 0.026, 0.03 + r(0, 0.012)], r(0.068, 0.082), 0.024, r(0, 0.9), 1);
    }
    // shorter layer over the back of the head, so the back reads layered and tousled, not as one straight curtain
    for (let i = 0; i < 7; i++) {
      const th0 = Math.PI + (i - 3) * 0.3 + r(-0.06, 0.06), ph0 = 0.95 + r(0, 0.1);
      lock4(th0, ph0, th0 + r(-0.2, 0.2), 0.3 + r(-0.08, 0.1), [0, 0.024, 0.028, 0.034 + r(0, 0.012)], r(0.07, 0.085), 0.024, r(0.3, 1), 0.8);
    }
    // crown: short tousled clumps swirling out of a whorl a little behind the top (very visible from the game camera)
    const Cw = dirOf(Math.PI * 0.92, 1.18), e1 = v3().crossVectors(Cw, v3(1, 0, 0)).normalize(), e2 = v3().crossVectors(Cw, e1);
    const at = (a, d) => Cw.clone().multiplyScalar(Math.cos(d)).addScaledVector(e1, Math.cos(a) * Math.sin(d)).addScaledVector(e2, Math.sin(a) * Math.sin(d)).normalize();
    const clump = (a, tw, d0, d1, l0, l1, l2, l3, w, t, tone, flex) => add([[at(a, d0), l0], [at(a + tw * 0.4, lerp(d0, d1, 0.4)), l1], [at(a + tw * 0.8, lerp(d0, d1, 0.78)), l2], [at(a + tw, d1), l3]], w, t, tone, flex);
    for (let i = 0; i < 8; i++) clump(i / 8 * TAU + r(-0.2, 0.2), 0.35 + r(-0.1, 0.15), 0.03, r(0.3, 0.4), 0.004, 0.02, 0.022, 0.02 + r(0, 0.012), r(0.068, 0.082), r(0.018, 0.022), r(0.3, 1), 0.5);
    for (let i = 0; i < 12; i++) { const d0 = r(0.26, 0.34); clump(i / 12 * TAU + r(-0.15, 0.15), r(-0.45, 0.45), d0, d0 + r(0.32, 0.44), 0.006, 0.022, 0.02, 0.017 + r(0, 0.016), r(0.07, 0.086), r(0.018, 0.023), r(0.2, 1), 0.6); }
    // cowlicks (collapsed under hats)
    // (cila) kısa ve dolgun perçemler: yukarıdan bakınca tel / anten gibi değil, kabarık saç tutamı gibi
    const cw = [[0.5, 0.075, 0.06], [-0.3, 0.085, 0.08], [0.15, 0.055, 0.05], [1.4, 0.05, 0.035]];
    for (const [a, h, len] of cw) {
      const b = dirOf(Math.PI * 0.9 + a * 0.25, 1.22), m = dirOf(Math.PI * 0.9 + a * 0.4, 1.05 + len), e = dirOf(Math.PI * 0.95 + a * 0.6, 0.9 + len);
      add([[b, 0.01], [m, h * 0.6], [e, h]], 0.04, 0.016, 0.7, 1.4, true);
    }
    return L;
  }
  function lockGeo(L) {
    const N = V2ON ? 16 : 8, dirs = curvePts(L.pts.map(p => p[0]), N), n1 = L.pts.length - 1;
    const liftAt = t => { const f = t * n1, i = Math.min(n1 - 1, Math.floor(f)), u = f - i, a = L.pts[i][1], b = L.pts[i + 1][1]; return a + (b - a) * u * u * (3 - 2 * u); };
    const P = [], U = [], n = v3();
    for (let i = 0; i <= N; i++) {
      const d = dirs[i].normalize(), th = Math.atan2(d.x, d.z), ph = Math.asin(clamp(d.y, -1, 1));
      const p = headSurf(th, ph, v3()); headNormal(th, ph, n);
      p.addScaledVector(n, capLift(th, ph) + liftAt(i / N) + L.t * 0.35);
      P.push(p); U.push(n.clone());
    }
    const base = HAIR_D.clone().lerp(HAIR_L, L.tone);
    // aFlex < 0 marks cowlick vertices (the hair shader collapses them under a hat)
    return sweep(P, U, t => L.w * (0.7 + 0.3 * Math.sin(Math.min(1, t * 2.2) * Math.PI / 2)) * Math.pow(1 - t, 0.9),
      t => L.t * (1 - 0.75 * t), V2ON ? 8 : 6, 0.5,
      (t, c) => { c.copy(base).multiplyScalar(0.86 + 0.26 * t); if (L.tone > 0.75 && t > 0.3) c.lerp(HAIR_H, 0.3); },
      t => L.tuft ? -(Math.pow(t, 1.5) * L.flex + 0.01) : Math.pow(t, 1.5) * L.flex);
  }
  // Low-poly outer hull of head + hair (for the x-ray silhouette proxy), head-bone space shifted to bind pose (y + HB).
  function headHullGeo() {
    const n = v3();
    return paramGeo((u, v, o) => {
      const th = -Math.PI + u * TAU, ph = -Math.PI / 2 + v * Math.PI, hl = hairline(th);
      headSurf(th, ph, o); headNormal(th, ph, n);
      o.addScaledVector(n, capLift(th, ph) + 0.028 * sstep(hl - 0.05, hl + 0.12, ph)); o.y += HB;
    }, 20, 14, v3(0, HB + HC.y, HC.z), true);
  }

  // ── Strand normal map for the hair (generated once, 128²) ──
  let STRAND = null;
  function strandTex() {
    if (STRAND) return STRAND;
    const S = 128, D = new Uint8Array(S * S * 4), H = new Float32Array(S * S), R = mulberry32(77);
    const ph = [], fr = [2, 5, 9, 14, 23, 31, 47], am = [0.3, 0.25, 0.22, 0.18, 0.12, 0.1, 0.06];
    for (let i = 0; i < fr.length; i++) ph.push(R() * TAU);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let h = 0; const u = x / S, v = y / S;
      for (let i = 0; i < fr.length; i++) h += am[i] * Math.sin(TAU * fr[i] * u + ph[i] + 0.6 * Math.sin(TAU * v + i));
      H[y * S + x] = h;
    }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = H[y * S + (x + 1) % S] - H[y * S + (x + S - 1) % S], dy = H[((y + 1) % S) * S + x] - H[((y + S - 1) % S) * S + x];
      const nx = -dx * 2.2, ny = -dy * 2.2, l = Math.hypot(nx, ny, 1), o = (y * S + x) * 4;
      D[o] = (nx / l * 0.5 + 0.5) * 255; D[o + 1] = (ny / l * 0.5 + 0.5) * 255; D[o + 2] = (1 / l * 0.5 + 0.5) * 255; D[o + 3] = 255;
    }
    const t = new THREE.DataTexture(D, S, S, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = ANISO; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
    return (STRAND = keep(t));
  }

  // ── Body geometry (built once, shared by every Feza) ──
  // Bones: 0 root, 1 hips, 2 chest, 3 head, 4 armL, 5 foreL, 6 armR, 7 foreR, 8 thighL, 9 shinL, 10 thighR, 11 shinR.
  // Feza faces +z, so his right side is −x (sword arm = armR).
  const SKIN = 0xf2cbb5, TILE = 0.4;
  const BONES = [['root', -1, 0, 0, 0], ['hips', 0, 0, 0.47, 0], ['chest', 1, 0, 0.13, 0], ['head', 2, 0, 0.24, 0],
    ['armL', 2, 0.175, 0.16, -0.005], ['foreL', 4, 0, -0.155, 0], ['armR', 2, -0.175, 0.16, -0.005], ['foreR', 6, 0, -0.155, 0],
    ['thighL', 1, 0.088, -0.03, 0], ['shinL', 8, 0, -0.195, 0], ['thighR', 1, -0.088, -0.03, 0], ['shinR', 10, 0, -0.195, 0]];
  // Lathe profiles [r, y] (bind pose, metres). SHIRT_P / SHORTS_P are also used to keep the cape off the back.
  const NECK_P = [[0, 0.76], [0.06, 0.765], [0.058, 0.84], [0.06, 0.92], [0, 0.95]];
  const ARM_P = [[0, 0.455], [0.03, 0.458], [0.041, 0.47], [0.043, 0.5], [0.046, 0.56], [0.047, 0.605], [0.05, 0.65], [0.053, 0.7], [0.054, 0.74], [0.05, 0.775], [0.035, 0.79], [0, 0.795]];
  const LEG_P = [[0, 0.06], [0.03, 0.063], [0.043, 0.08], [0.046, 0.11], [0.057, 0.17], [0.059, 0.2], [0.056, 0.245], [0.06, 0.29], [0.068, 0.35], [0.072, 0.4], [0.07, 0.45], [0.05, 0.48], [0, 0.49]];
  const SLEEVE_P = [[0.055, 0.628], [0.064, 0.632], [0.066, 0.66], [0.065, 0.71], [0.058, 0.745], [0.044, 0.766], [0.024, 0.777], [0, 0.78]];   // (x-ışını gölgesi; yeni alçak omuzla aynı)
  // uzun eşofman paçası (bilekte lastik), uzun kol, çorap
  const PANTLEG_P = [[0.042, 0.158], [0.057, 0.161], [0.062, 0.172], [0.064, 0.186], [0.07, 0.21], [0.075, 0.24], [0.077, 0.27], [0.08, 0.3], [0.087, 0.34],
    [0.09, 0.38], [0.093, 0.41], [0.091, 0.44], [0.07, 0.455], [0, 0.46]];
  // (cila) ince üst kol, alçak omuz başı: kollar balon gibi kabarık değil, omuz çizgisi boyundan kola yumuşakça iner
  const LSLEEVE_P = [[0.036, 0.462], [0.054, 0.465], [0.058, 0.48], [0.057, 0.51], [0.058, 0.56], [0.06, 0.605], [0.062, 0.65], [0.063, 0.695], [0.061, 0.727], [0.055, 0.75],
    [0.043, 0.767], [0.023, 0.777], [0, 0.78]];
  const SOCK_P = (() => { const P = [[0.03, 0.085]]; for (let y = 0.09; y <= 0.181; y += 0.006) P.push([y < 0.1 ? 0.049 : y > 0.165 ? 0.056 : 0.051 + (y - 0.1) * 0.06, y]); P.push([0.044, 0.184], [0, 0.185]); return P; })();
  const sockCol = (() => { const A = new THREE.Color(0xff8a3d), B = new THREE.Color(0x35b8a8), Y = new THREE.Color(0xffd84a), c = new THREE.Color();
    return (x, y) => { const k = Math.floor((y - 0.085) / 0.012); return c.copy(y > 0.165 ? Y : k % 2 ? B : A); }; })();
  const SHIRT_P = [[0, 0.425], [0.14, 0.423], [0.186, 0.432], [0.196, 0.452], [0.195, 0.48], [0.191, 0.52], [0.187, 0.55], [0.178, 0.61], [0.17, 0.67], [0.164, 0.72],
    [0.156, 0.755], [0.138, 0.785], [0.108, 0.806], [0.074, 0.82], [0.056, 0.826], [0, 0.827]];
  const SHORTS_P = [[0, 0.375], [0.1, 0.378], [0.155, 0.398], [0.178, 0.43], [0.187, 0.47], [0.186, 0.5], [0.18, 0.52], [0, 0.525]];
  let BODY = null;
  function buildBody() {
    if (BODY) return BODY;
    const t0 = performance.now();
    const skin = [], cloth = [], shoe = [], pants = [];
    // Dev Ev kıyafeti: uzun kollu çizgili tişört, koyu gri eşofman altı (lastikli paça), renkli çizgili çoraplar
    const capCream = (g, y0) => { const u = g.attributes.uv, P = g.attributes.position; for (let i = 0; i < u.count; i++) if (P.getY(i) > y0) u.setXY(i, 0.5, 0.968); return g; };   // omuz tepesi: halka yerine düz krem
    const cream = g => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.5, 0.968); return g; };   // ribanalar: çizgisiz krem
    // (cila) omuz başının dış yanı aşağı eğilir (yuvarlak top değil, boyundan kola inen omuz çizgisi)
    const slope = (g, cx, s) => {
      const P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { const o = (P.getX(i) - cx) * s, y = P.getY(i); if (o > 0 && y > 0.68) P.setY(i, y - 0.4 * o * sstep(0.68, 0.77, y)); }
      g.computeVertexNormals();
      // dikiş ve tepe noktasında aynı yerdeki köşelerin normallerini ortala (çizgi / yıldız gölgesi olmasın)
      const N = g.attributes.normal, grp = new Map(), n = v3();
      for (let i = 0; i < P.count; i++) { const k = Math.round(P.getX(i) * 1e4) + ',' + Math.round(P.getY(i) * 1e4) + ',' + Math.round(P.getZ(i) * 1e4); (grp.get(k) || grp.set(k, []).get(k)).push(i); }
      for (const ids of grp.values()) if (ids.length > 1) { n.set(0, 0, 0); for (const i of ids) n.x += N.getX(i), n.y += N.getY(i), n.z += N.getZ(i); n.normalize(); for (const i of ids) N.setXYZ(i, n.x, n.y, n.z); }
      return g;
    };
    const PANT = 0x474b54, PANT_D = 0x3a3d45;
    // (cila) yumuşak gölge: perçemin altında alın, saçın altında şakaklar, çene altında boyun biraz koyu ve sıcak tonlu
    // (saç başın üstüne oturur, baş boyundan ayrılır; yüz düz bir disk gibi görünmez). Köşe rengi: ek çizim yok.
    const aoC = new THREE.Color(), warmAO = a => aoC.setRGB(a, Math.pow(a, 1.3), Math.pow(a, 1.45));
    const headAO = (x, y, z) => {
      const dx = x - HC.x, dy = y - HB - HC.y, dz = z - HC.z, ph = Math.asin(clamp(dy / Math.max(1e-6, Math.hypot(dx, dy, dz)), -1, 1)), at = Math.abs(Math.atan2(dx, dz));
      let a = 1 - 0.2 * sstep(0.14, 0.42, ph) * (1 - sstep(1.0, 1.5, at));                                    // alın, perçemin altı
      a *= 1 - 0.1 * sstep(0.75, 1.15, at) * (1 - sstep(2.1, 2.5, at)) * sstep(-0.45, -0.05, ph);            // şakaklar / kulak çevresi
      a *= 1 - 0.14 * sstep(-0.85, -1.3, ph);                                                                 // çene altı
      return warmAO(a);
    };
    skin.push({ geo: headGeo(), bone: 3, color: headAO });
    for (const s of [1, -1]) skin.push({ geo: earGeo(s), bone: 3 });
    skin.push({ geo: lathe(NECK_P, 16, 0, 0.004, 1, 0.92), w: (x, y) => [2, 3, sstep(0.8, 0.87, y)], color: (x, y) => warmAO(1 - 0.26 * sstep(0.805, 0.885, y)) });
    for (const s of [1, -1]) {
      const up = s > 0 ? 4 : 6, fo = up + 1, th = s > 0 ? 8 : 10, sh = th + 1, ax = 0.175 * s;
      skin.push({ geo: lathe(ARM_P.filter(p => p[1] < 0.5), 12, ax, -0.005, 1, 0.95), bone: fo });   // bilek (kolun gerisi kolluğun içinde)
      skin.push({ geo: kitGeo(k => {
        k.add(G.sphere(14), 0xffffff, [ax, 0.42, 0.002], 0, [0.046, 0.052, 0.048]);
        k.add(G.sphere(10), 0xffffff, [ax - 0.034 * s, 0.432, 0.026], [0, 0, 0.5 * s], [0.017, 0.026, 0.018]);
        for (let i = 0; i < 4; i++) k.add(G.sphere(8), 0xffffff, [ax + (i - 1.5) * 0.0165 * s * -1 + 0.004 * s, 0.395 - (i === 1 || i === 2 ? 0.004 : 0), 0.034 - Math.abs(i - 1.5) * 0.004], [0, 0, 0], [0.0125, 0.02, 0.0135]);   // (G4) parmak ucu kabarcıkları
      }), bone: fo, color: 0xfff0ea });
      cloth.push({ geo: capCream(slope(lathe(LSLEEVE_P, 18, ax * 0.985, -0.005, 1, 0.95, TILE), ax * 0.985, s), 0.762), w: (x, y) => y > 0.66 ? [2, up, sstep(0.8, 0.72, y)] : [up, fo, sstep(0.64, 0.57, y)], color: 0xffffff });
      cloth.push({ geo: cream(kitGeo(k => k.add(G.torus(TAU, 0.2, 20), 0xffffff, [ax, 0.468, -0.005], [Math.PI / 2, 0, 0], [0.054, 0.051, 0.054]))), bone: fo, color: 0xf6f0e6 });   // kol ağzı ribanası
      pants.push({ geo: lathe(PANTLEG_P, 18, 0.09 * s, 0, 1, 0.95, TILE), w: (x, y) => y > 0.37 ? [1, th, sstep(0.43, 0.37, y)] : [th, sh, sstep(0.28, 0.21, y)],
        color: (x, y, z) => new THREE.Color(PANT).lerp(new THREE.Color(PANT_D), 0.5 * Math.exp(-sq((y - 0.27) / 0.03)) + 0.35 * sstep(0.2, 0.16, y)) });
      pants.push({ geo: kitGeo(k => k.add(G.torus(TAU, 0.3, 18), 0xffffff, [0.09 * s, 0.172, 0], [Math.PI / 2, 0, 0], [0.058, 0.055, 0.057])), bone: sh, color: PANT_D });   // lastikli paça
      shoe.push({ geo: shoeGeo(s), bone: sh });
      shoe.push({ geo: lathe(SOCK_P, 16, 0.088 * s, 0.004, 1, 1), bone: sh, color: sockCol });
    }
    cloth.push({ geo: lathe(SHIRT_P, 32, 0, 0, 1, 0.8, TILE), w: (x, y) => [1, 2, sstep(0.5, 0.6, y)], color: 0xffffff });
    cloth.push({ geo: cream(kitGeo(k => k.add(G.torus(TAU, 0.2, 24), 0xffffff, [0, 0.821, 0.002], [Math.PI / 2, 0, 0], [0.064, 0.052, 0.064]))), bone: 2, color: 0xf6f0e6 });
    cloth.push({ geo: kitGeo(k => k.add(G.torus(TAU, 0.05, 32), 0xffffff, [0, 0.432, 0], [Math.PI / 2, 0, 0], [0.19, 0.152, 0.19])), bone: 1, color: 0xf3ecdf });
    pants.push({ geo: lathe(SHORTS_P, 28, 0, 0, 1, 0.82, TILE), bone: 1, color: PANT });
    // hair: shell + locks + cowlicks in ONE mesh (cowlicks are collapsed in the shader under a hat)
    const hair = [hairCapGeo()];
    for (const L of hairLocks()) hair.push(lockGeo(L));
    BODY = { skin: mergeSkinned(skin, true), cloth: mergeSkinned(cloth), pants: mergeSkinned(pants), shoe: mergeSkinned(shoe), hair: keep(concat(hair)), xray: xrayBodyGeo() };
    BODY.ms = Math.round(performance.now() - t0);
    return BODY;
  }
  // Low-poly skinned stand-in (~2k triangles) that draws the x-ray silhouette for the whole body + hair in one call.
  function xrayBodyGeo() {
    const P = [];
    P.push({ geo: headHullGeo(), bone: 3 });
    P.push({ geo: lathe(NECK_P, 8, 0, 0.004, 1, 0.92), w: (x, y) => [2, 3, sstep(0.8, 0.87, y)] });
    for (const s of [1, -1]) {
      const up = s > 0 ? 4 : 6, fo = up + 1, th = s > 0 ? 8 : 10, sh = th + 1, ax = 0.175 * s;
      P.push({ geo: lathe(ARM_P, 8, ax, -0.005, 1, 0.95), w: (x, y) => [up, fo, sstep(0.64, 0.57, y)] });
      P.push({ geo: kitGeo(k => k.add(G.sphere(8), 0xffffff, [ax, 0.42, 0.002], 0, [0.05, 0.056, 0.052])), bone: fo });
      P.push({ geo: lathe(LEG_P, 8, 0.088 * s, 0, 1, 1), w: (x, y) => [th, sh, sstep(0.28, 0.21, y)] });
      P.push({ geo: lathe(SLEEVE_P, 10, ax * 0.97, -0.005, 1, 0.95), w: (x, y) => [2, up, sstep(0.8, 0.72, y)] });
      P.push({ geo: lathe(PANTLEG_P, 10, 0.09 * s, 0, 1, 0.95), w: (x, y) => [1, th, sstep(0.43, 0.37, y)] });
    }
    P.push({ geo: lathe(SHIRT_P, 16, 0, 0, 1, 0.8), w: (x, y) => [1, 2, sstep(0.5, 0.6, y)] });
    P.push({ geo: lathe(SHORTS_P, 14, 0, 0, 1, 0.82), bone: 1 });
    return mergeSkinned(P);
  }
  function shoeGeo(s) {
    const x0 = 0.088 * s, W = 0xe6e4df, B = 0x3a78e0, NV = 0x24407a, RD = 0xf0604c;
    return kitGeo(k => {
      k.add(G.rbox(2), W, [x0, 0.018, 0.028], 0, [0.1, 0.036, 0.21]);
      k.add(G.sphere(14), B, [x0, 0.052, 0.026], 0, [0.05, 0.046, 0.098]);
      k.add(G.sphere(12), W, [x0, 0.043, 0.09], 0, [0.047, 0.033, 0.05]);
      k.add(G.sphere(12), B, [x0, 0.062, -0.03], 0, [0.047, 0.052, 0.046]);
      k.add(G.rbox(1), RD, [x0, 0.08, -0.071], [0.25, 0, 0], [0.026, 0.045, 0.014]);
      k.add(G.torus(TAU, 0.26, 12), NV, [x0, 0.094, -0.006], [Math.PI / 2, 0, 0], 0.045);
      k.add(G.cyl(1, 1, 10), W, [x0, 0.108, -0.004], 0, [0.047, 0.03, 0.047]);
      for (let i = 0; i < 3; i++) k.add(G.rbox(1), W, [x0, 0.086 - i * 0.009, 0.03 + i * 0.02], [-0.55, 0, 0], [0.042, 0.007, 0.011]);
      k.add(G.rbox(1), W, [x0 + 0.048 * s, 0.05, 0.018], [0.25, 0, 0], [0.006, 0.016, 0.075]);
    });
  }

  // ── The face, drawn inside the skin shader ──
  const FACE_GLSL = `
    uniform vec4 fzEye; uniform float fzWink; uniform vec3 fzEyeW; uniform vec4 fzMouth; uniform vec3 fzBrow;
    varying vec2 vFace;
    #define SRGB(r, g, b) pow(vec3(r, g, b), vec3(2.2))
    float fzSq(float x) { return x * x; }
    float fzSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
    float fzLine(float d, float w, float aa) { return 1.0 - smoothstep(w - aa, w + aa, d); }
    void fzFace(inout vec3 col, inout float gloss, inout vec3 emis, vec2 q, float aa) {
      // cheeks + nose tip
      float bl = exp(-fzSq((abs(q.x) - 0.34) / 0.115) - fzSq((q.y + 0.325) / 0.07)) * (0.4 + 0.4 * fzBrow.z);
      col = mix(col, SRGB(0.99, 0.55, 0.53), bl);
      col = mix(col, SRGB(0.97, 0.66, 0.6), 0.22 * exp(-fzSq(q.x / 0.04) - fzSq((q.y + 0.252) / 0.035)));
      // eyes (e: eye-local, +x = outer corner)
      float side = q.x < 0.0 ? -1.0 : 1.0;
      float fzBk = max(fzEye.x, side > 0.0 ? fzWink : 0.0);   // göz kırpma: yalnız sol göz
      vec2 ec = vec2(0.252 * side, -0.11), er = vec2(0.138, 0.158);
      vec2 e = vec2((q.x - ec.x) * side, q.y - ec.y) / er;
      float aE = aa / er.y;
      float xx = clamp(e.x, -1.0, 1.0), cx = sqrt(max(0.0, 1.0 - xx * xx));
      float top = pow(cx, 0.75) * 0.84, bot = -cx * 0.92;
      // going to happy ^ / wince >: both lids squeeze shut onto that curve (the lid line becomes the ^), so an in-between
      // frame is a smiling squint, never a see-through pale ghost eye
      float hx = clamp(e.x, -0.95, 0.95), hy = -0.08 + 0.62 * (1.0 - hx * hx);
      float sq = clamp(1.0 - fzEyeW.x, 0.0, 1.0), tgt = mix(0.04, hy, fzEyeW.y / max(fzEyeW.y + fzEyeW.z, 1e-3));
      float lid = mix(mix(top, tgt + 0.03, sq), bot * 0.9 + 0.06, fzBk);
      lid = min(lid, top - fzEye.w * 0.6 * cx);
      float rr = length(vec2(e.x, e.y > 0.0 ? e.y / max(0.05, top / max(cx, 0.05)) : e.y / 0.92));
      float lidL = mix(-1.6, tgt - 0.03, sq);
      float vis = (1.0 - smoothstep(1.0 - aE, 1.0 + aE, rr)) * (1.0 - smoothstep(-aE, aE, e.y - lid)) * smoothstep(-aE, aE, e.y - lidL);
      vec2 ic = ec + vec2(fzEye.y * 0.03, fzEye.z * 0.024 + 0.002);
      vec2 di = q - ic; float ir = 0.12, dr = length(di) / ir, aI = aa / ir;
      vec3 iris = mix(SRGB(0.36, 0.2, 0.1), SRGB(0.72, 0.46, 0.22), smoothstep(0.2, -0.95, di.y / ir));
      iris *= 0.86 + 0.14 * sin(atan(di.y, di.x) * 15.0 + dr * 5.0);
      iris = mix(iris, SRGB(0.16, 0.08, 0.04), smoothstep(0.68, 0.98, dr));
      iris = mix(iris, SRGB(0.06, 0.03, 0.02), 1.0 - smoothstep(0.43 - aI, 0.43 + aI, dr));
      vec3 scl = SRGB(0.97, 0.965, 0.99) * (1.0 - 0.1 * smoothstep(0.6, 1.0, rr));
      vec3 eye = mix(scl, iris, 1.0 - smoothstep(1.0 - aI, 1.0 + aI, dr));
      eye *= 1.0 - 0.45 * smoothstep(lid - 0.62, lid, e.y);
      float c1 = 1.0 - smoothstep(0.27 - aI, 0.27 + aI, length(di / ir - vec2(-0.33, 0.36)));
      float c2 = 1.0 - smoothstep(0.13 - aI, 0.13 + aI, length(di / ir - vec2(0.38, -0.36)));
      float cl = max(c1, c2 * 0.9);
      eye = mix(eye, vec3(1.0), cl);
      // thin, even upper lid line (no outer flick: a boy, not mascara)
      float lw = (0.12 + 0.08 * fzBk) * mix(0.8, 1.0, smoothstep(-1.0, 0.3, e.x));
      float ly = e.y - lid;
      float lash = smoothstep(-0.05 - aE, -0.05 + aE, ly) * (1.0 - smoothstep(lw - aE, lw + aE, ly)) * (1.0 - smoothstep(0.88, 1.02, abs(e.x)));
      // closed variants: happy ^ and wince >
      float happy = fzLine(abs(e.y - hy) / sqrt(1.0 + fzSq(1.24 * hx)), 0.17, aE) * (1.0 - smoothstep(0.9, 1.02, abs(e.x)));
      float wd = min(fzSeg(e, vec2(0.95, 0.5), vec2(-0.5, 0.02)), fzSeg(e, vec2(-0.5, 0.02), vec2(0.95, -0.42)));
      float wince = fzLine(wd, 0.16, aE);
      vec3 lashC = SRGB(0.17, 0.09, 0.06);
      float lower = fzLine(abs(e.y - max(bot, lidL) - 0.05), 0.045, aE) * smoothstep(0.95, 0.4, abs(e.x - 0.1)) * (1.0 - max(fzBk, sq));
      float ow = smoothstep(0.05, 0.35, fzEyeW.x), cw = smoothstep(0.45, 0.9, sq);   // open eye fades only once nearly shut
      col = mix(col, col * SRGB(0.8, 0.62, 0.58), lower * 0.7 * ow);
      col = mix(col, eye, vis * ow);
      col = mix(col, lashC, lash * ow);
      col = mix(col, lashC, happy * fzEyeW.y * cw);
      col = mix(col, lashC, wince * fzEyeW.z * cw);
      gloss = max(gloss, vis * ow);
      emis += vec3(0.55) * cl * vis * ow;
      // brows
      float bx = e.x;
      float by = ec.y + er.y + 0.06 + fzBrow.x * 0.035 + 0.02 * (1.0 - bx * bx) - fzBrow.y * 0.03 * bx;
      float bw = 0.017 * (1.15 - 0.2 * (bx + 1.0));
      float brow = fzLine(abs(q.y - by), bw, aa) * (1.0 - smoothstep(0.85, 1.0, abs(bx - 0.05)));
      col = mix(col, SRGB(0.24, 0.13, 0.07), brow * 0.92);
      // mouth
      vec2 m = q - vec2(0.012, -0.44);
      vec3 mline = SRGB(0.5, 0.22, 0.19), minner = SRGB(0.45, 0.1, 0.13), medge = SRGB(0.4, 0.12, 0.12);
      // cheeky closed-lip smirk: thick lip line with the corner on Feza's left pushed up into a cheek bulge + dimple
      float sx = clamp(m.x, -0.074, 0.088), sk = max(0.0, sx - 0.02);
      float sy = 1.4 * sx * sx + 0.12 * sx + 6.5 * sk * sk - 0.004;
      float sd = abs(m.y - sy) / sqrt(1.0 + fzSq(2.8 * sx + 0.12 + 13.0 * sk));
      float sw = 0.0125 * (0.72 + 0.6 * smoothstep(-0.08, 0.07, m.x));
      float inX = smoothstep(-0.088, -0.068, m.x) * (1.0 - smoothstep(0.084, 0.1, m.x));
      float smirk = fzLine(sd, sw, aa) * inX;
      float lipLo = exp(-fzSq((m.x + 0.004) / 0.052) - fzSq((m.y - sy + 0.021) / 0.014));                // fuller lower lip
      float lipUp = exp(-fzSq((m.x - 0.004) / 0.05) - fzSq((m.y - sy - 0.011) / 0.008));
      float bulge = exp(-fzSq((m.x - 0.112) / 0.045) - fzSq((m.y - 0.05) / 0.042));                        // pushed-up cheek
      float dimple = fzLine(fzSeg(m, vec2(0.094, 0.036), vec2(0.108, 0.066)), 0.0065, aa) * smoothstep(0.03, 0.05, m.y);
      float tuck = exp(-fzSq((m.x + 0.079) / 0.009) - fzSq((m.y - sy + 0.002) / 0.009));                  // other corner
      col *= 1.0 + 0.09 * bulge * fzMouth.x;
      col = mix(col, SRGB(0.9, 0.5, 0.46), (0.62 * lipLo + 0.35 * lipUp) * inX * fzMouth.x);
      col = mix(col, col * SRGB(1.0, 1.08, 1.08), 0.35 * exp(-fzSq((m.x + 0.01) / 0.025) - fzSq((m.y - sy + 0.024) / 0.006)) * fzMouth.x);
      col = mix(col, col * SRGB(0.8, 0.6, 0.56), (0.75 * dimple + 0.5 * tuck) * fzMouth.x);
      col = mix(col, mline, smirk * fzMouth.x);
      // open grin and "o" grow open as they blend in (solid colour at every weight, no pale see-through mouth)
      float gk = mix(0.3, 1.0, fzMouth.y), ga = smoothstep(0.0, 0.3, fzMouth.y);
      float gx = m.x / (0.105 * mix(0.8, 1.0, fzMouth.y)), gt = 0.016 + 1.2 * m.x * m.x, gb = gt - 0.1 * gk * sqrt(max(0.0, 1.0 - gx * gx));
      float gin = min(min(gt - m.y, m.y - gb), (1.0 - abs(gx)) * 0.03);
      float gI = smoothstep(-aa, aa, gin), gE = smoothstep(-aa, aa, gin + 0.006) - gI;
      vec3 gc = mix(minner, SRGB(0.95, 0.46, 0.52), 1.0 - smoothstep(0.045 * gk - aa, 0.045 * gk + aa, length(m - vec2(0.0, gt - 0.09 * gk))));
      float gty = gt - 0.017 * mix(0.6, 1.0, fzMouth.y);                                        // teeth
      gc = mix(gc, vec3(0.98), smoothstep(gty - aa, gty + aa, m.y));
      col = mix(col, medge, gE * ga); col = mix(col, gc, gI * ga);
      float ok = mix(0.4, 1.0, fzMouth.z), oa = smoothstep(0.0, 0.3, fzMouth.z);
      vec2 om = (m - vec2(0.0, -0.014)) / (vec2(0.033, 0.04) * ok);                              // "o"
      float od = (length(om) - 1.0) * 0.033 * ok, oI = 1.0 - smoothstep(-aa, aa, od), oE = (1.0 - smoothstep(-aa, aa, od - 0.006)) - oI;
      col = mix(col, medge, oE * oa); col = mix(col, mix(minner, SRGB(0.9, 0.42, 0.48), smoothstep(-0.2, -0.9, om.y)), oI * oa);
      float kx = clamp(m.x, -0.034, 0.034), ky = 2.4 * kx * kx - 0.004;                          // small relaxed line
      float small = fzLine(abs(m.y - ky) / sqrt(1.0 + fzSq(4.8 * kx)), 0.0058, aa) * (1.0 - smoothstep(0.032, 0.042, abs(m.x)));
      col = mix(col, mline, small * fzMouth.w);
      gloss = max(gloss, (gI * ga + oI * oa) * 0.6);
    }`;

  const FACE_GLSL2 = V2ON ? FACE_GLSL
    .replace('er = vec2(0.138, 0.158)', 'er = vec2(0.158, 0.184)').replace('ec = vec2(0.252 * side, -0.11)', 'ec = vec2(0.25 * side, -0.1)')
    .replace('float ir = 0.12,', 'float ir = 0.142,')
    .replace('top = pow(cx, 0.75) * 0.84', 'top = pow(cx, 0.75) * 0.99')
    .replace('length(di / ir - vec2(-0.33, 0.36))', 'length(di / ir - vec2(-0.3, 0.34))').replace('smoothstep(0.27 - aI, 0.27 + aI,', 'smoothstep(0.31 - aI, 0.31 + aI,')
    .replace('float lw = (0.12 + 0.08 * fzBk)', 'float lw = (0.19 + 0.08 * fzBk)')
    .replace('float bw = 0.017 * (1.15 - 0.2 * (bx + 1.0));', 'float bw = 0.023 * (1.15 - 0.25 * (bx + 1.0));')
    .replace('fzBrow.x * 0.035 + 0.02 * (1.0 - bx * bx) - fzBrow.y * 0.03 * bx', 'fzBrow.x * 0.055 + 0.026 * (1.0 - bx * bx) - fzBrow.y * 0.05 * bx')
    .replace('* (0.4 + 0.4 * fzBrow.z);', '* (0.55 + 0.45 * fzBrow.z);')
    .replace('float sy = 1.4 * sx * sx + 0.12 * sx + 6.5 * sk * sk - 0.004;', 'float sy = 3.4 * sx * sx + 0.1 * sx + 6.5 * sk * sk - 0.004;')
    .replace('float sw = 0.0125 *', 'float sw = 0.0165 *')
    .replace('float gx = m.x / (0.105 * mix(0.8, 1.0, fzMouth.y)), gt = 0.016 + 1.2 * m.x * m.x, gb = gt - 0.1 * gk', 'float gx = m.x / (0.125 * mix(0.8, 1.0, fzMouth.y)), gt = 0.018 + 1.0 * m.x * m.x, gb = gt - 0.135 * gk')
    .replace('      // mouth\n', '      col = mix(col, col * SRGB(0.78, 0.5, 0.46), 0.5 * (exp(-fzSq((abs(q.x) - 0.024) / 0.011) - fzSq((q.y + 0.296) / 0.009))));   // burun delikleri\n      col += SRGB(1.0, 0.9, 0.85) * 0.07 * exp(-fzSq((q.x + 0.012) / 0.03) - fzSq((q.y + 0.24) / 0.03));   // burun ucu parlaması\n      // mouth\n')
  : FACE_GLSL;
  // Soft highlight knee just below the bloom threshold: skin, clothes and hair never glow, magic items still do.
  const KNEE = 'outgoingLight = mix(outgoingLight, 1.0 + (outgoingLight - 1.0) / (1.0 + (outgoingLight - 1.0) * 5.0), step(1.0, outgoingLight));';
const EDGE = V2ON ? 'outgoingLight *= 1.0 - 0.2 * smoothstep(0.68, 1.0, 1.0 - saturate(dot(normal, normalize(vViewPosition))));' : '';
  const knee = m => patchMat(m, { fOut: EDGE + KNEE, key: 'knee' + (V2ON ? 'b' : '') });
  function makeSkinMat() {
    const m = stencil(vcMat({ color: SKIN, roughness: 0.55, envMapIntensity: 0.75 }));
    const U = { fzEye: { value: new THREE.Vector4(0, 0, 0, 0) }, fzWink: { value: 0 }, fzEyeW: { value: v3(1, 0, 0) }, fzMouth: { value: new THREE.Vector4(1, 0, 0, 0) }, fzBrow: { value: v3() } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aFace; varying vec2 vFace;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = aFace;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FACE_GLSL2)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float fzGloss = 0.0; vec3 fzEmis = vec3(0.0);
          vec2 fzQ = vec2(vFace.x * cos(vFace.y), vFace.y); float fzAA = max(length(fwidth(fzQ)) * 0.7, 1e-4);
          if (vFace.x > -9.0 && abs(vFace.x) < 1.2) fzFace(diffuseColor.rgb, fzGloss, fzEmis, fzQ, fzAA);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.32, fzGloss);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += fzEmis;')
        .replace('#include <opaque_fragment>', `float fzF = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
          outgoingLight += diffuseColor.rgb * vec3(0.6, 0.2, 0.12) * fzF * fzF * 0.38 + vec3(1.0, 0.74, 0.56) * pow(fzF, 3.0) * 0.12 * (1.0 - fzGloss);
          ${EDGE}
          // fake subsurface: warm wrap light past the terminator (the lower face no longer goes dark / grey-tan under an
          // overhead light) + a little warm bounce under the chin
          vec3 fzWrap = vec3(0.0); float fzNL;
          #if NUM_POINT_LIGHTS > 0
          #pragma unroll_loop_start
          for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
            getPointLightInfo( pointLights[ i ], geometryPosition, directLight );
            fzNL = dot( geometryNormal, directLight.direction );
            fzWrap += directLight.color * ( 0.5 * fzNL + 0.5 - saturate( fzNL ) );
          }
          #pragma unroll_loop_end
          #endif
          #if NUM_DIR_LIGHTS > 0
          #pragma unroll_loop_start
          for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
            getDirectionalLightInfo( directionalLights[ i ], directLight );
            fzNL = dot( geometryNormal, directLight.direction );
            fzWrap += directLight.color * ( 0.5 * fzNL + 0.5 - saturate( fzNL ) );
          }
          #pragma unroll_loop_end
          #endif
          float fzLow = (vFace.x > -9.0 && abs(vFace.x) < 1.6) ? smoothstep(-0.12, -0.6, vFace.y) : 0.0;
          outgoingLight += (BRDF_Lambert(diffuseColor.rgb) * fzWrap * vec3(0.62, 0.36, 0.28) + reflectedLight.indirectDiffuse * vec3(0.25, 0.1, 0.04) * fzLow) * (1.0 - fzGloss);
          ${KNEE}
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'fezaSkin4' + (V2ON ? 'b' : '');
    m.userData.fz = U;
    return m;
  }
  // Hair vertex motion: spring offset + spin puff (aFlex), cowlicks collapse (aFlex < 0) and, under a hat, every vertex
  // outside the hat's inner ellipsoid (fzHatM: head space → unit sphere) and above its band is pulled inside it.
  const HAIR_V = `
    float fzFl = aFlex < 0.0 ? -aFlex - 0.01 : aFlex;
    transformed += (fzHOff + normalize(transformed - vec3(0.0, 0.24, 0.012)) * fzHExp) * fzFl;
    if (aFlex < 0.0 && fzHat.w < 0.5) transformed = vec3(0.0, 0.24, 0.012);
    if (fzHat.x > 0.5) {
      vec3 fzQ = (fzHatM * vec4(transformed, 1.0)).xyz;
      float fzL = length(fzQ), fzK = smoothstep(fzHat.y - fzHat.z, fzHat.y, fzQ.y);
      if (fzL > 0.93 && fzK > 0.0) transformed = (fzHatI * vec4(fzQ * mix(1.0, 0.93 / fzL, fzK), 1.0)).xyz;
    }`;
  const HAIR_VD = 'attribute float aFlex; uniform vec3 fzHOff; uniform float fzHExp; uniform vec4 fzHat; uniform mat4 fzHatM, fzHatI;';
  function makeHairMat() {
    const m = stencil(vcMat({ roughness: 0.5, normalMap: strandTex(), normalScale: V2(0.32, 0.32), envMapIntensity: 0.55 }));
    const U = { fzHOff: { value: v3() }, fzHExp: { value: 0 }, fzHat: { value: new THREE.Vector4(0, 0, 0.3, 1) }, fzHatM: { value: new THREE.Matrix4() }, fzHatI: { value: new THREE.Matrix4() } };
    const vpatch = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + HAIR_VD).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + HAIR_V);
    };
    m.onBeforeCompile = sh => {
      vpatch(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float fzF = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
          outgoingLight += vec3(1.0, 0.8, 0.6) * pow(fzF, 3.0) * 0.12;
          ${V2ON ? 'outgoingLight += vec3(1.0, 0.82, 0.62) * (pow(fzF, 2.4) * 0.3 + 0.2 * smoothstep(0.5, 0.92, normal.y) * smoothstep(0.35, 0.0, abs(fract(vColor.r * 6.0 + normal.x * 2.0) - 0.5) - 0.12)); outgoingLight *= 1.0 - 0.16 * smoothstep(0.78, 1.0, 1.0 - fzF);' : ''}
          ${KNEE}
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'fezaHair2' + (V2ON ? 'b' : '');
    // shadow caster with the same vertex motion (hidden cowlicks cast no shadow)
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    d.onBeforeCompile = vpatch; d.customProgramCacheKey = () => 'fezaHairD';
    m.userData.fz = U; m.userData.depth = d;
    return m;
  }
  // Dev Ev: Feza'nın gerçek tişörtü — krem zemin üstünde ince lacivert ve açık mavi yatay çizgiler (örgü dokulu).
  // Bir doku tekrarı = TILE (0,4 m); 14 çizgi çifti → ~2,9 cm aralık. v yukarı (lathe yay uzunluğu), u çevre boyunca.
  let STRIPE = null;
  function stripeTex() {
    if (STRIPE) return STRIPE;
    const W = 128, H = 448, cv = canvasEl(W, H), g = cv.getContext('2d'), R = mulberry32(4242), N = 14, per = H / N;
    g.fillStyle = '#f3ecdf'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < N; i++) {
      const y = i * per;
      g.fillStyle = '#26365f'; g.fillRect(0, y + per * 0.12, W, per * 0.2);      // lacivert
      g.fillStyle = '#7fb0e0'; g.fillRect(0, y + per * 0.58, W, per * 0.16);     // açık mavi
    }
    // örgü: küçük ilmek gölgeleri ve hafif ton dalgası (düz renk görünmesin)
    const img = g.getImageData(0, 0, W, H), D = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4, k = 0.94 + 0.05 * Math.sin(x * 1.57) * Math.sin(y * 1.2) + 0.03 * (R() - 0.5) + 0.02 * Math.sin(y * 0.07 + x * 0.02);
      D[o] = Math.min(255, D[o] * k); D[o + 1] = Math.min(255, D[o + 1] * k); D[o + 2] = Math.min(255, D[o + 2] * k);
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO;
    return (STRIPE = keep(t));
  }
  let SHARED = null;
  function sharedMats() {
    if (SHARED) return SHARED;
    const t = tex('shirt'), f = tex('fabric') ? TEX.rep('fabric', 4, 4) : null;
    SHARED = {
      cloth: keep(stencil(rimify(knee(vcMat({ roughness: 0.86, envMapIntensity: 0.55, map: stripeTex(), normalMap: t ? t.normalMap : null, normalScale: V2(0.7, 0.7) })), 0xfff2e6, 0.07))),
      // koyu gri pamuklu eşofman altı (yumuşak, mat; kumaş dokusu)
      pants: keep(stencil(rimify(knee(vcMat({ roughness: 0.95, envMapIntensity: 0.45, normalMap: f ? f.normalMap : null, normalScale: V2(0.35, 0.35) })), 0xc8d0e0, 0.12))),
      shoe: keep(stencil(rimify(knee(vcMat({ roughness: 0.5, envMapIntensity: 0.7 })), 0xffffff, 0.08))),
    };
    return SHARED;
  }

  // ── Item materials (shared, cached) ──
  const MC = {};
  function mat(key, make) { return MC[key] || (MC[key] = keep(stencil(make()))); }
  function metalMat(key, color, rough, r) {
    return mat(key + '|' + (r >= 2 ? r : 0), () => {
      const t = tex('metal'), m = stdMat({ color, metalness: 1, roughness: rough, map: t ? t.map : null, normalMap: t ? t.normalMap : null, normalScale: V2(0.6, 0.6), envMapIntensity: 0.8 });
      return r >= 2 ? rimify(m, rarCol(r), r === 3 ? 0.75 : 0.5, 2.2) : rimify(m, 0xffffff, 0.12);
    });
  }
  const steelM = r => metalMat('steel', 0xd0d6e0, 0.5, r), goldM = r => metalMat('gold', 0xffc84a, 0.28, r);
  const vcM = (key, o, rim) => mat(key, () => rimify(vcMat(o), rim ?? 0xffffff, 0.14));
  // Emissive from vertex colours (glowing blades, gems).
  function glowVC(key, k, o = {}) {
    return mat(key, () => {
      const m = vcMat(Object.assign({ roughness: 0.25 }, o));
      patchMat(m, { uniforms: { fzGlowK: { value: k } }, fDecl: 'uniform float fzGlowK;', fOut: 'outgoingLight += vColor * fzGlowK;', key: 'glowvc' });
      return m;
    });
  }
  function feltMat(key, color, r) {
    return mat(key + '|' + (r >= 2 ? r : 0), () => {
      const t = tex('fabric') ? TEX.rep('fabric', 3, 3) : null;
      const m = knee(stdMat({ color, roughness: 0.88, normalMap: t ? t.normalMap : null, normalScale: V2(0.7, 0.7), envMapIntensity: 0.7 }));
      return r >= 2 ? rimify(m, rarCol(r), r === 3 ? 0.7 : 0.45, 2.2) : rimify(m, 0xffffff, 0.08);
    });
  }

  function starShape(R, r, n = 5) {
    const s = new THREE.Shape();
    for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + i * Math.PI / n, rr = i & 1 ? r : R; i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    return s;
  }
  function starGeo(R, depth = 0.012) {
    const g = new THREE.ExtrudeGeometry(starShape(R, R * 0.48), { depth, bevelEnabled: true, bevelThickness: depth * 0.5, bevelSize: R * 0.12, bevelSegments: 2 });
    g.translate(0, 0, -depth / 2); g.deleteAttribute('uv'); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    return g;
  }
  function heartShape(w) {   // point down at −w/2, cleft at 0.3 w
    const s = new THREE.Shape();
    s.moveTo(0, -0.5 * w);
    s.bezierCurveTo(0.14 * w, -0.32 * w, 0.52 * w, -0.08 * w, 0.5 * w, 0.18 * w);
    s.bezierCurveTo(0.48 * w, 0.46 * w, 0.16 * w, 0.56 * w, 0, 0.3 * w);
    s.bezierCurveTo(-0.16 * w, 0.56 * w, -0.48 * w, 0.46 * w, -0.5 * w, 0.18 * w);
    s.bezierCurveTo(-0.52 * w, -0.08 * w, -0.14 * w, -0.32 * w, 0, -0.5 * w);
    return s;
  }
  function flatGeo(shape, depth, bevel) {   // extruded, centred on z, with a zero uv (Kit-mergeable)
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 14 });
    g.translate(0, 0, -depth / 2); g.deleteAttribute('uv'); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    return g;
  }
  const GEO = {};   // cached item geometries
  const geoC = (k, f) => GEO[k] || (GEO[k] = keep(f()));

  // ── Lightsabers (Feza's request: every weapon is an "ışın kılıcı"; the base ids stay, so old saves keep working) ──
  // Grip centre at the slot origin, blade along +y (the slash poses were made for that). Hilt ≈ 0.26 m: pommel at −0.105,
  // ribbed grip, collar, control box with a glowing button, emitter shroud up to HILT_TOP. The blade comes out of the emitter:
  // a white-hot opaque core (unlit HDR with a coloured rim) inside an additive glow shell with a soft fresnel edge and a faint
  // wide halo, all flickering gently with TIME.u. The rainbow blade's hue drifts with time (same formula as ITEMS.bladeColor).
  // The blade group (obj.fzBlade) is scaled along y by the hero for the ignite / retract animation; templates stay ignited.
  const HILT_TOP = 0.155;
  const SABER = {
    tahta: { col: '#94e6ff', L: 0.55, metal: 0xdfe3ea, grip: 0x3d4a5c, shroud: 'plain', core: 1.4, shell: 1.5, halo: 0.42, btn: '#6fe0ff' },
    demir: { col: '#2f7bff', L: 0.75, metal: 0xe8ebf0, grip: 0x1b1d22, shroud: 'classic', core: 1.7, shell: 2.3, halo: 0.6, btn: '#ff4a4a' },
    kristal: { col: '#22ee4c', L: 0.75, metal: 0xd6dbe2, grip: 0x21302a, shroud: 'round', core: 1.6, shell: 1.9, halo: 0.5, btn: '#5dff7a' },
    ates: { col: '#ff2a22', L: 0.75, metal: 0x4b4f5a, grip: 0x141518, shroud: 'classic', core: 1.7, shell: 2.3, halo: 0.6, btn: '#ff6a3a' },
    yildiz: { col: '#9b45ff', L: 0.75, metal: 0xe4e0ea, grip: 0x251d31, shroud: 'crown', core: 1.7, shell: 2.3, halo: 0.6, btn: '#d49bff' },
    gokkusagi: { col: '#ff5fd0', L: 0.78, metal: 0xf6f2ff, grip: 0x6f5fa6, shroud: 'crown', rainbow: true, core: 1.7, shell: 2.1, halo: 0.55, btn: '#ffffff' },
  };
  SABER.lavkilic = { col: '#ff762b', L: 0.78, metal: 0x302d38, grip: 0x201f2b, shroud: 'round', core: 1.7, shell: 2.1, halo: 0.55, btn: '#ffbc49' };
  SABER.ejderkilic = { col: '#c77aff', L: 0.82, metal: 0xe7bd59, grip: 0x3d2355, shroud: 'crown', core: 1.7, shell: 2.1, halo: 0.55, btn: '#e4beff' };
  // (Round 5) the Huysuz Şövalye's tournament sword: red / white jousting-lance spiral grip, golden crossguard (guard)
  SABER.sovalyeikiz = { ...SABER.demir, col: '#ffc81e', haloCol: '#ffb62a', L: 0.8, metal: 0xeef1f6, grip: 0xfff4e6, shroud: 'round', btn: '#ff5b6b', guard: true };   // rich warm gold (more saturated than guniskilic / lavikiz), amber halo
  const GUARD_Y = 0.085;
  for (const [id, col, shroud, metal, motif] of [
    ['buzkilic', '#7defff', 'round', 0xb1d9ed, 'ice'], ['guniskilic', '#ffd651', 'crown', 0xe4b95c, 'sun'],
    ['dalga', '#41e8cb', 'classic', 0x84d6c8, 'wave'], ['joleikiz', '#b0ff76', 'round', 0xdab750, 'jelly'],
    ['lavikiz', '#ffac4e', 'crown', 0x4b435b, 'lava'],
  ]) SABER[id] = { ...SABER.demir, col, shroud, metal, L: 0.78, motif };
  // (Round 6) boss rewards told apart at a glance: the knight's sword is a red / white-gold jousting lance (3 turns),
  // the turtle's lava blade runs sun-yellow → lava-red (+ the lava shell grip), the Güneş blade keeps its sun (bigger).
  Object.assign(SABER.sovalyeikiz, { fx: 'stripe', col: '#fff0b8', col2: '#ff2438', halo2: '#ff4556', haloCol: '#ffd27a', sn: 6, sk: 2, trail: '#ff5b6b' });
  Object.assign(SABER.lavikiz, { fx: 'grad', col: '#ffd23f', col2: '#ff4a1c', haloCol: '#ff6a2a', trail: '#ff8a2a', bossGrip: true });
  // (Round 6) new ordinary lightsabers (fx: blade shader variant; motif: hilt ornament; col2: ramp tip colour)
  Object.assign(SABER, {
    pamukseker: { ...SABER.demir, fx: 'grad', col: '#ff8fd0', col2: '#8fd8ff', coreCol: '#ffe9f6', coreCol2: '#e6f7ff', L: 0.76, metal: 0xfbe6f1, grip: 0xffc6e2, shroud: 'round', btn: '#8fd8ff', motif: 'cotton' },
    kalp: { ...SABER.demir, col: '#ff4fa0', haloCol: '#ffb3d9', L: 0.76, metal: 0xf4e7c8, grip: 0xfff4ea, shroud: 'plain', btn: '#ffd1e6', motif: 'heart', btnPos: [0, 0.119, 0.03] },
    uzay: { ...SABER.demir, fx: 'stars', col: '#3b5bff', col2: '#b46bff', L: 0.78, metal: 0xf1f3f8, grip: 0x2b3352, shroud: 'nose', nose: '#ff4a4a', btn: '#7ff3ff', motif: 'rocket', porthole: true },
    kuyruklu: { ...SABER.demir, fx: 'stars', col: '#ffc53a', col2: '#ffeaa0', haloCol: '#c9a8ff', L: 0.8, metal: 0xece4ff, grip: 0x3a2c5c, shroud: 'crown', btn: '#fff6c8', motif: 'star', btnPos: [0, 0.1, 0.029], trail: '#ffe38a' },
  });
  Object.assign(SABER, {
    sabun: { ...SABER.demir, col: '#67e8df', col2: '#ffb5df', fx: 'grad', metal: 0xd5fff8, grip: 0x7cc6be, shroud: 'round', motif: 'bubble', btn: '#fff5bc' },
    ayisik: { ...SABER.demir, col: '#c4bcff', haloCol: '#b5efff', metal: 0xe3e8ff, grip: 0x6467ad, shroud: 'crown', motif: 'moon', btn: '#f9e295' },
    kopukkilic: { ...SABER.demir, col: '#7affdb', col2: '#ffc9ed', fx: 'grad', metal: 0xfff2d5, grip: 0x54bda9, shroud: 'round', motif: 'bubble', btn: '#fff3a5', L: .72 },
    kopukikiz: { ...SABER.demir, col: '#ffbeed', col2: '#83fff3', fx: 'grad', metal: 0xf7c9e8, grip: 0x9a75aa, shroud: 'round', motif: 'bubble', btn: '#fff6bc', L: .73 },
    aytavsankilic: { ...SABER.demir, col: '#e2ddff', col2: '#87deff', fx: 'stars', metal: 0xf4ecce, grip: 0x6663a2, shroud: 'crown', motif: 'moon', btn: '#ffc95c', L: .77 },
    aytavsanikiz: { ...SABER.demir, col: '#ffcde9', col2: '#d4bcff', fx: 'stars', metal: 0xe9dbff, grip: 0x776cb1, shroud: 'crown', motif: 'moon', btn: '#9ff6ff', L: .77 },
  });
  const WAND = {
    findik: { wood: '#855137', col: '#a1cfff', L: 0.48, band: '#c9a16b' },
    mese: { wood: '#533c2c', col: '#79dbbd', L: 0.53, band: '#b8ca9b' },
    ay: { wood: '#6d506d', col: '#bfa7ff', L: 0.56, band: '#dfe6fa' },
    kor: { wood: '#472b2b', col: '#ff9a54', L: 0.56, band: '#d79657' },
    yildizdegnek: { wood: '#443c67', col: '#efbcff', L: 0.59, band: '#ffe4a1' },
    gokdegnek: { wood: '#ddd1ba', col: '#ff93dc', L: 0.61, band: '#e2bc65' },
    lavdegnek: { wood: '#322c36', col: '#ff762b', L: 0.6, band: '#ffad46', boss: 'lava' },
    ejderdegnek: { wood: '#472645', col: '#c77aff', L: 0.64, band: '#e7bd59', boss: 'dragon' },
  };
  Object.assign(WAND, {
    mercan: { wood: '#935149', col: '#ffb6b3', L: 0.63, band: '#ffd6ad', motif: 'coral' },
    bulut: { wood: '#b8a17c', col: '#aeefff', L: 0.65, band: '#eefaff', motif: 'cloud' },
    cicek: { wood: '#53643c', col: '#ff9dd5', L: 0.64, band: '#dbce77', motif: 'flower' },
    jolesihir: { wood: '#594676', col: '#c29aff', L: 0.67, band: '#b5ff82', motif: 'jelly' },
    kefirikiz: { wood: '#438677', col: '#c4fff1', L: 0.69, band: '#fff2bb', motif: 'cloud' },
    magaraikiz: { wood: '#584474', col: '#8bdcff', L: 0.7, band: '#e2b569', motif: 'ice' },
    ejderikiz: { wood: '#315665', col: '#62ffda', L: 0.73, band: '#f4cf71', boss: 'dragon', motif: 'dragon' },
  });
  // (Round 6) new ordinary wands. tipP / tipS: the tip light's position / size (default: an egg on the stick's end)
  Object.assign(WAND, {
    lolipop: { wood: '#fff7fb', col: '#ff6fb5', L: 0.5, band: '#ff8fc8', stripe: '#ff5aa6', motif: 'lollipop', tipP: [0, 0.53, 0.026], tipS: [0.021, 0.021, 0.012], tipI: 2.0 },
    kedipati: { wood: '#f1dfc1', col: '#ffc2de', L: 0.55, band: '#ffb0d2', motif: 'paw', tipP: [0, 0.543, 0.03], tipS: [0.025, 0.021, 0.011], tipI: 1.9 },
    gezegen: { wood: '#1f2a5c', col: '#ffa24a', L: 0.6, band: '#f2c45a', motif: 'planet', tipP: [0, 0.605, 0], tipS: [0.036, 0.036, 0.036], tipI: 1.7 },
  });
  Object.assign(WAND, {
    damla: { wood: '#72bdb4', col: '#9cffff', L: .51, band: '#ffdfb6', motif: 'bubble' },
    yildiztozu: { wood: '#59518e', col: '#d0baff', L: .54, band: '#fff0aa', motif: 'moon' },
    kopukdegnek: { wood: '#58ad9c', col: '#c6fff4', L: .58, band: '#ffc6e8', motif: 'bubble' },
    aytavsandegnek: { wood: '#625495', col: '#e7d6ff', L: .61, band: '#ffd36b', motif: 'moon' },
  });
  const saberDef = id => SABER[id] || SABER.demir;
  // rainbow blade: hue = fract(t * RB_SPEED + y * RB_GRAD) (y along the blade in metres), HSV saturation RB_SAT
  const RB_SPEED = 0.11, RB_GRAD = 0.3, RB_SAT = 0.8, RB_Y = 0.35;
  const fract = x => x - Math.floor(x);
  function hsvHex(h, s, v) {
    const f = k => { const p = Math.abs(fract(h + k) * 6 - 3); return v * (1 + (clamp(p - 1, 0, 1) - 1) * s); };
    const hx = x => Math.round(clamp(x, 0, 1) * 255).toString(16).padStart(2, '0');
    return '#' + hx(f(0)) + hx(f(2 / 3)) + hx(f(1 / 3));
  }
  const nowT = () => (typeof TIME !== 'undefined' && TIME.u ? TIME.u.value : performance.now() / 1000);
  // ITEMS.bladeColor(item | baseId) → '#rrggbb' (the rainbow blade: its colour right now, at mid-blade)
  function bladeColor(item) {
    const id = typeof item === 'string' ? item : item ? baseId(item) : 'tahta', cu = CUSTOM['weapon:' + id];
    if (cu && cu.def.col && !cu.reuse) return cu.def.col;   // Dev Ev eşyası: vuruş izi rengi
    const d = WAND[(cu && cu.reuse) || id] || saberDef((cu && cu.reuse) || id);
    return d.rainbow ? hsvHex(fract(nowT() * RB_SPEED + RB_Y * RB_GRAD), RB_SAT, 1) : d.trail || d.col;
  }
  // (Round 6) blade variants (glow shell + halo only, one program each): SB_GRAD colour ramp hilt → tip (uCol → uCol2),
  // SB_STRIPE barber-pole ribbons in uCol2 (uSN stripes along the blade, uSK ribbons around it), SB_STARS twinkling star dots
  // drifting up the blade (the stars program ramps uCol → uCol2 too). The angle around the blade is taken per fragment from the
  // interpolated local position (no seam streak). The core ramps uCol → uCol2 with plain uniforms (uCol2 = uCol: no ramp).
  const SABER_VS = `varying vec3 vN; varying vec3 vV; varying float vY;
    #if defined(SB_STRIPE) || defined(SB_STARS)
    varying vec2 vXZ;
    #endif
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal); vV = -mv.xyz; vY = position.y;
      #if defined(SB_STRIPE) || defined(SB_STARS)
      vXZ = position.xz;
      #endif
      gl_Position = projectionMatrix * mv;
    }`;
  // SB_U: shared by every blade. Thumbnails render without tone mapping, so they dim the blades (k) to keep the hues
  // (HDR blue clipped per channel turns cyan, purple turns pink) and spread the rainbow over the whole blade (grad).
  const SB_U = { k: { value: 1 }, grad: { value: RB_GRAD }, ramp: { value: 1 } };   // ramp: colour ramp stretch (thumbnails: the lower 60 % shows it all)
  const SABER_FS = `uniform vec3 uCol, uCol2; uniform float uI, uRb, uT, uPow, uOcc, uK, uGrad, uGL, uRamp;
    #if defined(SB_STRIPE) || defined(SB_STARS)
    uniform float uSN, uSK, uSt;
    varying vec2 vXZ;
    #endif
    varying vec3 vN; varying vec3 vV; varying float vY;
    vec3 sbCol() {
    #if defined(SB_GRAD) || defined(SB_STARS) || defined(SABER_CORE)
      if (uRb < 0.5) return mix(uCol, uCol2, smoothstep(0.0, 1.0, clamp(vY * uGL * uRamp, 0.0, 1.0)));
    #else
      if (uRb < 0.5) return uCol;
    #endif
      vec3 p = abs(fract(fract(uT * ${RB_SPEED.toFixed(4)} + vY * uGrad) + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
      return pow(mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), ${RB_SAT.toFixed(4)}), vec3(2.2));
    }
    float sbFlick() { float t = mod(uT, 600.0); return 1.0 + 0.045 * sin(t * 47.0) + 0.03 * sin(t * 113.0 + vY * 9.0) + 0.02 * sin(t * 7.3); }
    float sbNV() { return abs(dot(normalize(vN), normalize(vV))); }
    #ifdef SB_STARS
    float sbHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    #endif
    void main() {
    #ifdef SABER_CORE
      vec3 k = sbCol();
      vec3 c = mix(k * 1.5, mix(k, vec3(1.0), 0.8), smoothstep(0.12, 0.72, sbNV())) * uI * uK * sbFlick();
      gl_FragColor = vec4(c, 1.0);
    #else
      float a = pow(sbNV(), uPow) * sbFlick();
      vec3 col = sbCol();
      #if defined(SB_STRIPE) || defined(SB_STARS)
      float ang = atan(vXZ.x, vXZ.y) * ${(1 / TAU).toFixed(6)} + 0.5;
      #endif
      #ifdef SB_STRIPE
      float s = abs(fract(vY * uSN + ang * uSK) - 0.5), w = clamp(fwidth(vY * uSN + ang * uSK), 0.02, 0.2);
      col = mix(col, uCol2, clamp((s - 0.25) / w + 0.5, 0.0, 1.0) * uSt);
      #endif
      #ifdef SB_STARS
      vec2 q = vec2(vY * uSN - uT * 0.35, ang * uSK), cell = floor(q), f = fract(q) - 0.5;
      float h = sbHash(cell), tw = 0.55 + 0.45 * sin(uT * (2.0 + 3.0 * h) + h * 40.0);
      vec2 o = (vec2(sbHash(cell + 17.0), sbHash(cell + 31.0)) - 0.5) * 0.4;
      float st = step(0.45, h) * smoothstep(0.3, 0.06, length(f - o)) * tw;
      col += vec3(1.0, 0.97, 0.9) * st * uSt * 2.2;
      a = max(a, st * uSt * 0.8);
      #endif
      gl_FragColor = vec4(col * uI * uK * a, min(1.0, a * uOcc));
    #endif
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  // part: 'core' (opaque) | 'shell' | 'halo'. Glow parts are premultiplied "light over" blending: they add their light and
  // cover a little of what is behind (uOcc), so the colour still reads on the bright forest grass, and in dark caves it is
  // plain additive glow. The alpha channel accumulates the same way, so thumbnails keep a soft transparent glow.
  function saberMat(id, part, r) {
    const d = saberDef(id);
    return mat('sb:' + part + ':' + id + '|' + r, () => {
      const glow = part !== 'core', boost = 1 + 0.06 * r, fx = glow ? d.fx || '' : '';   // fx: 'grad' | 'stripe' | 'stars'
      // uCol2: the ramp's tip colour (grad / stars; the core ramps along) or the stripe colour (shell + halo only)
      const c1 = part === 'halo' && d.haloCol ? d.haloCol : part === 'core' && d.coreCol ? d.coreCol : d.col;
      const c2 = part === 'core' ? (d.coreCol ? d.coreCol2 || c1 : d.fx === 'grad' || d.fx === 'stars' ? d.col2 || c1 : c1)
        : part === 'halo' && (d.haloCol || d.halo2) ? d.halo2 || c1 : d.col2 || c1;
      const m = new THREE.ShaderMaterial({
        uniforms: { uCol: { value: new THREE.Color(c1) }, uCol2: { value: new THREE.Color(c2) }, uGL: { value: 1 / d.L }, uRamp: SB_U.ramp,
          uI: { value: d[part] * boost }, uRb: { value: d.rainbow ? 1 : 0 }, uT: TIME.u,
          uPow: { value: part === 'halo' ? 2.4 : 1.25 }, uOcc: { value: part === 'halo' ? 0.22 : 0.6 }, uK: SB_U.k, uGrad: SB_U.grad,
          uSN: { value: fx === 'stars' ? 40 : (d.sn || 6) / d.L }, uSK: { value: fx === 'stars' ? 8 : d.sk || 2 }, uSt: { value: part === 'halo' ? (fx === 'stars' ? 0.25 : 0.45) : 1 } },
        vertexShader: SABER_VS, fragmentShader: SABER_FS, defines: glow ? (fx ? { ['SB_' + fx.toUpperCase()]: 1 } : {}) : { SABER_CORE: 1 },
      });
      if (glow) Object.assign(m, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
      m.customProgramCacheKey = () => 'saber' + (glow ? 'G' + fx : 'C');
      return m;
    });
  }
  // Capsule-ish lathe profile (bottom pole → tip): radius r, rounded bottom cap of height capB (0 = open), top cap capT.
  function capsuleGeo(r, y0, y1, capB, capT, seg) {
    const P = [], n = 6;
    if (capB > 0) for (let i = 0; i < n; i++) { const a = i / n * Math.PI / 2; P.push(V2(Math.max(1e-4, r * Math.sin(a)), y0 + capB * (1 - Math.cos(a)))); }
    else P.push(V2(r, y0));
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; P.push(V2(Math.max(1e-4, r * Math.cos(a)), y1 - capT + capT * Math.sin(a))); }
    const g = new THREE.LatheGeometry(P, seg);
    g.deleteAttribute('uv'); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    return g;
  }
  const bladeParts = L => ({
    core: geoC('sbCore:' + L, () => capsuleGeo(0.0105, 0, L, 0, 0.012, 10)),
    shell: geoC('sbShell:' + L, () => capsuleGeo(0.027, -0.004, L + 0.014, 0.012, 0.03, 14)),
    halo: geoC('sbHalo:' + L, () => capsuleGeo(0.064, -0.03, L + 0.05, 0.05, 0.075, 14)),
  });
  // y0 → y1 cylinder with bottom radius r0 and top radius r1
  const kcyl = (k, y0, y1, r0, r1, col, seg = 24) => k.add(G.cyl(r1 / r0, 1, seg), col, [0, (y0 + y1) / 2, 0], 0, [r0, y1 - y0, r0]);
  function hiltGeo(id) {
    const d = saberDef(id), M = d.metal, D = 0x15171b, DK = mixCol(d.metal, '#101216', 0.55);
    return kitGeo(k => {
      // pommel
      k.add(G.sphere(20), M, [0, -0.093, 0], 0, [0.0195, 0.013, 0.0195]);
      kcyl(k, -0.094, -0.079, 0.0205, 0.0205, M);
      kcyl(k, -0.079, -0.075, 0.0185, 0.0185, M);
      if (d.guard) {   // the knight's: the long spiral grip ends in a collar, a short neck through the crossguard
        kcyl(k, 0.062, 0.07, 0.0196, 0.0196, M);
        kcyl(k, 0.07, 0.121, 0.0166, 0.0176, M);
        kcyl(k, 0.108, 0.111, 0.018, 0.018, DK);
      } else {   // collar, upper body with the control box, upper collar
        kcyl(k, 0.049, 0.053, 0.0185, 0.0185, M);
        kcyl(k, 0.053, 0.066, 0.0198, 0.0198, M);
        kcyl(k, 0.066, 0.113, 0.0172, 0.0172, M);
        for (const y of [0.074, 0.105]) kcyl(k, y - 0.0015, y + 0.0015, 0.0178, 0.0178, DK);
        if (!d.porthole) k.add(G.rbox(2), D, [0, 0.089, 0.0158], 0, [0.016, 0.028, 0.009]);
      }
      kcyl(k, 0.113, 0.121, 0.0196, 0.0196, M);
      // emitter shroud (the blade starts inside it) + dark emitter disc
      if (d.shroud === 'crown') {
        kcyl(k, 0.121, 0.147, 0.0182, 0.0222, M, 28);
        for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; k.add(G.cone(10), M, [Math.sin(a) * 0.0195, 0.153, Math.cos(a) * 0.0195], [Math.cos(a) * 0.18, 0, -Math.sin(a) * 0.18], [0.0048, 0.017, 0.0048]); }
        kcyl(k, 0.145, 0.149, 0.0185, 0.0185, D);
      } else if (d.shroud === 'round') {
        k.add(G.sphere(24), M, [0, 0.134, 0], 0, [0.0232, 0.019, 0.0232]);
        kcyl(k, 0.14, 0.155, 0.0198, 0.0186, M);
        kcyl(k, 0.1515, 0.1555, 0.0158, 0.0158, D);
      } else if (d.shroud === 'nose') {   // (Round 6) the rocket's red nose cone, the blade shoots out of its tip
        kcyl(k, 0.121, 0.129, 0.0206, 0.0206, M, 28);   // (the red cone itself is part of the rocket ornament: painted, not metal)
        kcyl(k, 0.1575, 0.1605, 0.0098, 0.0098, D);
      } else if (d.shroud === 'plain') {
        kcyl(k, 0.121, 0.155, 0.0205, 0.0205, M);
        kcyl(k, 0.134, 0.139, 0.0212, 0.0212, DK);
        kcyl(k, 0.1515, 0.1555, 0.0172, 0.0172, D);
      } else {   // classic: flared shroud with three little vents
        kcyl(k, 0.121, 0.155, 0.0183, 0.0236, M, 28);
        for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; k.add(G.rbox(2), D, [Math.sin(a) * 0.0205, 0.136, Math.cos(a) * 0.0205], [0, a, 0], [0.007, 0.016, 0.004]); }
        kcyl(k, 0.1515, 0.1555, 0.0196, 0.0196, D);
      }
    });
  }
  function gripGeo(id) {
    const c = saberDef(id).grip, ridge = mixCol(c, '#000000', 0.25);
    if (saberDef(id).guard) return kitGeo(k => {   // white lance grip wound with two red ribbons (barber-pole spiral)
      const rad = y => lerp(0.0164, 0.0178, (y + 0.075) / 0.137);
      kcyl(k, -0.075, 0.062, rad(-0.075), rad(0.062), c, 28);
      for (const a0 of [0, Math.PI]) {
        const P = [], U = [];
        for (let i = 0; i <= 48; i++) { const y = -0.073 + i / 48 * 0.133, a = a0 + i / 48 * 2.3 * TAU, rr = rad(y) + 0.0004; P.push(v3(Math.sin(a) * rr, y, Math.cos(a) * rr)); U.push(v3(Math.sin(a), 0, Math.cos(a))); }
        k.add(sweep(P, U, () => 0.0085, () => 0.0016, 6, 0.2, () => {}, null), '#e8323c');
      }
    });
    return kitGeo(k => {
      kcyl(k, -0.075, 0.049, 0.0162, 0.0162, c, 20);
      for (let i = 0; i < 6; i++) { const y = -0.064 + i * 0.0205; kcyl(k, y - 0.0048, y + 0.0048, 0.0186, 0.0186, ridge, 20); }
    });
  }
  function accentGeo(r, guard) {   // gold rings (rarity ≥ 2), a gold pommel cap for legendaries; the knight's crossguard
    return kitGeo(k => {
      if (r >= 2) for (const [y, rad] of [[-0.079, 0.0206], [guard ? 0.066 : 0.059, 0.0201], [0.117, 0.0198], [0.1545, 0.0232]]) k.add(G.torus(TAU, 0.16, 32), 0xffffff, [0, y, 0], [Math.PI / 2, 0, 0], [rad, rad, rad]);
      if (r >= 3 || guard) k.add(G.sphere(16), 0xffffff, [0, -0.104, 0], 0, [0.011, 0.006, 0.011]);
      if (!guard) return;
      // quillons curling up toward the blade with ball tips, and a sun medallion in the middle (its gem = the button)
      const Y = GUARD_Y;
      for (const s of [-1, 1]) {
        k.seg([0, Y, 0], [s * 0.055, Y + 0.004, 0], 0.0115, 0xffffff, 0.0085, 12);
        k.seg([s * 0.055, Y + 0.004, 0], [s * 0.08, Y + 0.02, 0], 0.0085, 0xffffff, 0.007, 12);
        k.add(G.sphere(14), 0xffffff, [s * 0.083, Y + 0.024, 0], 0, 0.0118);
      }
      k.add(G.cyl(1, 1, 28), 0xffffff, [0, Y, 0], [Math.PI / 2, 0, 0], [0.027, 0.03, 0.027]);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.add(G.cone(8), 0xffffff, [Math.sin(a) * 0.033, Y + Math.cos(a) * 0.033, 0], [0, 0, -a], [0.0072, 0.014, 0.004]); }
    });
  }
  // Small wooden wands share the hand socket with sabers, but never grow a luminous blade.
  function bossGrip(id) {
    const lava = id === 'lavkilic' || id === 'lavdegnek' || id === 'lavikiz';
    return geoC('bossGrip:' + (lava ? 'lava' : 'dragon'), () => kitGeo(k => {
      if (lava) {
        k.add(G.sphere(12), '#302d38', [0, 0.1, 0], 0, [0.068, 0.074, 0.045]);
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.seg([0, 0.1, 0.046], [Math.sin(a) * 0.06, 0.1 + Math.cos(a) * 0.065, 0.022], 0.004, '#ff9e36', 0.003, 6); }
      } else {
        for (const side of [-1, 1]) {
          k.seg([0, 0.07, 0], [side * 0.105, 0.17, 0], 0.012, '#e7bd59', 0.007, 8);
          for (let i = 0; i < 3; i++) k.seg([side * 0.025, 0.08, 0], [side * (0.05 + i * 0.028), 0.17 - i * 0.026, 0], 0.019, '#9358b6', 0.004, 8);
        }
        k.add(G.sphere(12), '#d3a1ff', [0, 0.08, 0.03], 0, [0.017, 0.026, 0.012]);
      }
    }));
  }
  // Decorations are merged into one mesh, keeping even the dual-wielding hero inexpensive.
  function weaponOrnament(motif, band, col, y) {
    return geoC('ornament:' + motif + ':' + band + ':' + col + ':' + y, () => kitGeo(k => {
      if (motif === 'bubble') {
        for (const [x, yy, z, rr] of [[-.04, -.015, 0, .033], [.04, .01, .006, .028], [0, .046, 0, .026], [.005, -.027, .023, .021]]) {
          k.add(G.sphere(14), col, [x, y + yy, z], 0, rr);
          k.add(G.sphere(8), '#ffffff', [x - rr * .28, y + yy + rr * .28, z + rr * .78], 0, rr * .20);
        }
      } else if (motif === 'moon') {
        const moon = new THREE.Shape();
        moon.moveTo(.035, .061); moon.bezierCurveTo(-.075, .085, -.083, -.065, .034, -.055);
        moon.bezierCurveTo(-.022, -.025, -.02, .029, .035, .061);
        k.add(geoC('moonOrnament', () => flatGeo(moon, .018, .003)), band, [0, y + .016, 0]);
        k.add(geoC('moonStar', () => starGeo(.022, .005)), col, [.06, y + .042, .01]);
        k.add(G.sphere(10), '#ffffff', [.05, y - .031, .004], 0, .010);
      } else if (motif === 'cloud' || motif === 'jelly') {
        for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; k.add(G.sphere(12), i & 1 ? band : col, [Math.sin(a) * 0.045, y + Math.cos(a) * 0.042, 0], 0, [0.035, 0.039, 0.027]); }
      } else if (motif === 'ice') {
        for (const side of [-1, 1]) k.add(G.cone(5), col, [side * 0.044, y, 0], [0, 0, side * -0.32], [0.024, 0.13, 0.024]);
      } else if (motif === 'sun' || motif === 'flower') {   // (Round 6) the Güneş blade's sun is bigger (rays at 0.075)
        const sun = motif === 'sun', R = sun ? 0.075 : 0.06, S = sun ? 1.2 : 1;
        for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; k.add(G.sphere(10), col, [Math.sin(a) * R, y + Math.cos(a) * R, 0], [0, 0, -a], [0.021 * S, 0.035 * S, 0.013 * S]); }
        k.add(G.sphere(12), band, [0, y, 0.015], 0, [0.033 * S, 0.033 * S, 0.015 * S]);
      } else if (motif === 'cotton') {   // (Round 6) a fluffy cotton-candy cloud round the emitter: pink, sky and white puffs
        const R = mulberry32(31), C = ['#ff9ad4', '#ffc4e6', '#9fdcff', '#ffffff', '#ff86c8'];
        for (let i = 0; i < 30; i++) {
          const a = i * 2.39996 + R() * 0.3, h = i / 29, rr = 0.027 + 0.014 * Math.sin(h * Math.PI) + R() * 0.004, s = 0.011 + R() * 0.007;
          k.add(G.sphere(10), C[i % 5], [Math.sin(a) * rr, 0.094 + h * 0.056, Math.cos(a) * rr], 0, [s, s * 0.85, s]);
        }
      } else if (motif === 'heart') {   // (Round 6) a heart crossguard (the blade comes out of its cleft), a pale inner heart on each face
        k.add(geoC('heart:0.1', () => flatGeo(heartShape(0.1), 0.03, 0.006)), col, [0, 0.122, 0]);
        for (const z of [1, -1]) k.add(geoC('heart:0.056', () => flatGeo(heartShape(0.056), 0.006, 0.003)), '#ffd6ea', [0, 0.122, z * 0.0205], [0, z < 0 ? Math.PI : 0, 0]);
        for (const sd of [-1, 1]) k.add(G.sphere(10), '#fff1c4', [sd * 0.055, 0.14, 0], 0, 0.0075);
      } else if (motif === 'rocket') {   // (Round 6) rocket: three red fins at the pommel, a ring round the porthole window
        const fin = new THREE.Shape();
        fin.moveTo(0, 0.05); fin.quadraticCurveTo(0.012, 0.012, 0.034, -0.012); fin.lineTo(0.036, -0.036); fin.quadraticCurveTo(0.018, -0.03, 0, -0.022); fin.closePath();
        const fg = geoC('rocketFin', () => flatGeo(fin, 0.004, 0.0018));
        for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + Math.PI / 6; k.add(fg, '#ff4a4a', [Math.sin(a) * 0.016, -0.07, Math.cos(a) * 0.016], [0, a - Math.PI / 2, 0]); }
        k.add(G.torus(TAU, 0.22, 24), band, [0, 0.089, 0.0172], 0, 0.0118);
        k.add(lathe([[0.0212, 0], [0.021, 0.008], [0.0194, 0.016], [0.0162, 0.023], [0.0124, 0.029], [0.0106, 0.0315]], 28, 0, 0, 1, 1), '#ff4a4a', [0, 0.1285, 0]);
        k.add(G.torus(TAU, 0.2, 28), '#ffffff', [0, 0.1295, 0], [Math.PI / 2, 0, 0], 0.0212);
        k.add(G.sphere(10), '#ffd23f', [0, -0.112, 0], 0, [0.012, 0.008, 0.012]);   // a little flame glow under the pommel
      } else if (motif === 'star') {   // (Round 6) comet: a big golden star on the guard with a swooping three-strand tail
        k.add(geoC('cometStar', () => flatGeo(starShape(0.05, 0.023), 0.026, 0.006)), '#ffd64a', [0, 0.1, 0]);
        const T = [['#c9a8ff', 0.0068, 0], ['#ffb3e0', 0.0056, 0.35], ['#fff1a8', 0.005, -0.35]];
        for (const [c, r0, o] of T) {
          const P = [];
          for (let i = 0; i <= 8; i++) { const t = i / 8; P.push([-0.02 - t * 0.085, 0.092 - t * 0.02 + Math.sin(t * Math.PI) * (0.012 + o * 0.03) - t * t * 0.03 + o * t * 0.02, -0.004 - t * 0.01]); }
          for (let i = 0; i < 8; i++) { const t = i / 8; k.seg(P[i], P[i + 1], r0 * (1 - t * 0.8), c, r0 * (1 - (t + 0.125) * 0.8), 8); k.add(G.sphere(8), c, P[i + 1], 0, r0 * (1 - (t + 0.125) * 0.8)); }
        }
      } else if (motif === 'lollipop') {   // (Round 6) a round lollipop behind the tip light: white disc, pink + sky swirl on both faces
        const cy = y + 0.075;
        k.add(G.cyl(1, 1, 36), '#fff6fb', [0, cy, 0], [Math.PI / 2, 0, 0], [0.074, 0.02, 0.074]);
        k.add(G.torus(TAU, 0.1, 40), '#ff8fc8', [0, cy, 0], 0, 0.074);
        for (const zs of [1, -1]) for (const [c, a0] of [['#ff4f9e', 0], ['#7fd0ff', Math.PI]]) {
          let prev = null;
          for (let i = 0; i <= 40; i++) {
            const th = a0 + i / 40 * 2.6 * TAU, rr = 0.006 + i / 40 * 0.058, p = [Math.sin(th) * rr * zs, cy + Math.cos(th) * rr, zs * 0.0102];
            if (prev) k.seg(prev, p, 0.0068, c, 0.0068, 6);
            k.add(G.sphere(6), c, p, 0, [0.0068, 0.0068, 0.0045]); prev = p;
          }
        }
      } else if (motif === 'paw') {   // (Round 6) a cat's paw: a soft cream mitten, four pink toe beans round the glowing pad
        const cy = y + 0.05;
        k.add(G.sphere(20), '#fff4e2', [0, cy, 0], 0, [0.062, 0.06, 0.03]);
        for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 0.66, p = [Math.sin(a) * 0.043, cy + 0.006 + Math.cos(a) * 0.041]; k.add(G.sphere(14), col, [p[0], p[1], 0.024 - Math.abs(i - 1.5) * 0.003], [0, 0, -a], [0.0125, 0.0145, 0.008]); }
        for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 0.66; k.add(G.sphere(14), col, [Math.sin(a) * 0.043, cy + 0.006 + Math.cos(a) * 0.041, -0.024 + Math.abs(i - 1.5) * 0.003], [0, 0, -a], [0.0125, 0.0145, 0.008]); }
        k.add(G.sphere(16), col, [0, cy - 0.012, -0.022], 0, [0.024, 0.02, 0.009]);
      } else if (motif === 'planet') {   // (Round 6) a tilted glowing ring and a tiny moon round the planet tip; gold star studs on the stick
        const cy = y + 0.05;
        k.push([0, cy, 0], [1.18, 0, 0.42]);
        k.add(G.torus(TAU, 0.07, 48), '#6fe8ff', [0, 0, 0], 0, 0.074);
        k.add(G.torus(TAU, 0.05, 48), '#c4f6ff', [0, 0, 0], 0, 0.086);
        k.pop();
        k.add(G.sphere(12), '#f4f0ff', [0.066, cy + 0.052, 0.018], 0, 0.0145);
        for (const [yy, a] of [[0.16, 0.3], [0.27, -0.9], [0.38, 1.9]]) { const rr = lerp(0.029, 0.013, (yy - 0.055) / (y + 0.045 - 0.055)) + 0.003; k.add(geoC('wandStud', () => starGeo(0.013, 0.004)), band, [Math.sin(a) * rr, yy, Math.cos(a) * rr], [0, a, 0]); }
      } else {
        for (const side of [-1, 1]) {
          k.seg([0, y - 0.11, 0], [side * 0.057, y - 0.01, 0], 0.012, band, 0.009, 8);
          k.seg([side * 0.057, y - 0.01, 0], [side * 0.035, y + 0.047, 0], 0.009, band, 0.004, 8);
          if (motif === 'coral' || motif === 'dragon') k.seg([side * 0.05, y - 0.02, 0], [side * 0.09, y + 0.025, 0], 0.01, col, 0.005, 8);
        }
      }
    }));
  }
  function buildWand(id, r) {
    const d = WAND[id], g = new THREE.Group();
    const wood = geoC('wand:' + id, () => kitGeo(k => {
      kcyl(k, -0.085, 0.055, 0.038, 0.032, d.wood, 12);
      kcyl(k, 0.055, d.L, 0.029, 0.013, d.wood, 12);
      k.add(G.sphere(12), d.wood, [0, -0.081, 0], 0, [0.038, 0.022, 0.038]);
      for (let i = 0; i < 4; i++) kcyl(k, -0.065 + i * 0.027, -0.06 + i * 0.027, 0.039, 0.039, d.band, 12);
      if (d.stripe) for (const a0 of [0, Math.PI]) {   // (Round 6) candy stick: two ribbons wound round the stick
        const P = [], U = [], rad = y => lerp(0.029, 0.013, (y - 0.055) / (d.L - 0.055)) + 0.0006;
        for (let i = 0; i <= 64; i++) { const y = 0.058 + i / 64 * (d.L - 0.066), a = a0 + i / 64 * 4.5 * TAU, rr = rad(y); P.push(v3(Math.sin(a) * rr, y, Math.cos(a) * rr)); U.push(v3(Math.sin(a), 0, Math.cos(a))); }
        k.add(sweep(P, U, t => lerp(0.011, 0.006, t), () => 0.0014, 6, 0.2, () => {}, null), d.stripe);
      } else for (let i = 0; i < 3; i++) k.seg([0.012, 0.1 + i * 0.1, 0.008], [-0.009, 0.14 + i * 0.1, 0.01], 0.003, d.band, 0.002, 6);
    }));
    g.add(new THREE.Mesh(wood, vcM('wandWood', { roughness: 0.65, metalness: 0.05 })));
    if (d.boss) g.add(new THREE.Mesh(bossGrip(id), glowVC('bossGrip', 0.25, { roughness: 0.38, metalness: 0.45 })));
    const light = new THREE.Mesh(G.sphere(d.tipS ? 20 : 12), mat('wandTip:' + id, () => glowMat(d.col, d.tipI || 1.8))), tp = d.tipP || [0, d.L, 0];
    light.position.set(...tp); light.userData.noShadow = true; g.add(light);
    if (d.tipS) light.scale.set(d.tipS[0] + r * 0.002, d.tipS[1] + r * 0.002, d.tipS[2]); else light.scale.set(0.031 + r * 0.002, 0.063, 0.031 + r * 0.002);
    if (d.motif !== 'none') g.add(new THREE.Mesh(weaponOrnament(d.motif || 'vine', d.band, d.col, d.L - 0.045), glowVC('wandInlay', 0.3, { roughness: 0.45, metalness: 0.2 })));
    const tip = new THREE.Object3D(); tip.position.set(...tp); g.add(tip); g.fzTip = tip;
    return g;
  }
  // (Round 6) ornament finishes for the new hilts (same shader program as saberInlay): [key, glow, roughness, metalness]
  const INLAY = { cotton: ['saberFluff', 0.3, 0.85, 0], heart: ['saberGem', 0.4, 0.22, 0.12], rocket: ['saberRocket', 0.16, 0.38, 0.25], star: ['saberStar', 0.45, 0.3, 0.4] };
  function buildSword(id, r) {   // (name kept: "sword" = the weapon slot's model)
    if (WAND[id]) return buildWand(id, r);
    const d = saberDef(id), L = d.L, g = new THREE.Group(), inl = INLAY[d.motif];
    if (d.motif) g.add(new THREE.Mesh(weaponOrnament(d.motif, '#' + d.metal.toString(16).padStart(6, '0'), d.col, 0.1),
      inl ? glowVC(inl[0], inl[1], { roughness: inl[2], metalness: inl[3] }) : glowVC('saberInlay', 0.2, { roughness: 0.35, metalness: 0.6 })));
    if (id === 'lavkilic' || id === 'ejderkilic' || d.bossGrip) g.add(new THREE.Mesh(bossGrip(id), glowVC('bossGrip', 0.25, { roughness: 0.38, metalness: 0.45 })));
    g.add(new THREE.Mesh(geoC('sbHilt:' + id, () => hiltGeo(id)), mat('sbMetal|' + (r >= 2 ? r : 0), () => {
      const t = tex('metal'), m = vcMat({ metalness: 1, roughness: 0.26, map: t ? t.map : null, normalMap: t ? t.normalMap : null, normalScale: V2(0.35, 0.35), envMapIntensity: 1.0 });
      return r >= 2 ? rimify(m, rarCol(r), r === 3 ? 0.55 : 0.4, 2.4) : rimify(m, 0xffffff, 0.14);
    })));
    g.add(new THREE.Mesh(geoC('sbGrip:' + id, () => gripGeo(id)), vcM('sbGrip', { roughness: 0.62, metalness: 0.1 })));
    const rk = r >= 3 ? 3 : r >= 2 ? 2 : 0;
    if (rk || d.guard) g.add(new THREE.Mesh(geoC('sbGold:' + (d.guard ? 'guard' : '') + rk, () => accentGeo(r, d.guard)), goldM(r)));
    const btn = new THREE.Mesh(G.sphere(12), mat('sbBtn:' + d.btn, () => glowMat(d.btn, 2.6)));
    btn.scale.setScalar(0.0052); btn.position.set(0, 0.096, 0.0214); btn.userData.noShadow = true; g.add(btn);
    if (d.guard) { btn.scale.set(0.0105, 0.0105, 0.005); btn.position.set(0, GUARD_Y, 0.0152); }
    if (d.porthole) { btn.scale.set(0.0102, 0.0102, 0.0042); btn.position.set(0, 0.089, 0.0166); }   // the rocket's round window
    if (d.btnPos) { btn.scale.set(0.0085, 0.0085, 0.004); btn.position.set(...d.btnPos); }
    // blade (ignited): core + glow shell + halo; the tip marker rides at the end of the blade
    const blade = new THREE.Group(), P = bladeParts(L);
    blade.name = 'fzBlade'; blade.position.y = HILT_TOP - 0.004;
    const part = (geo, p) => { const m = new THREE.Mesh(geo, saberMat(id, p, r)); m.userData.noShadow = true; m.userData.noXray = true; blade.add(m); return m; };
    part(P.core, 'core'); const shell = part(P.shell, 'shell'), halo = part(P.halo, 'halo');
    g.add(blade);
    const tip = new THREE.Object3D(); tip.position.y = L; blade.add(tip);
    g.fzTip = tip; g.fzBlade = blade; g.fzShell = shell; g.fzHalo = halo;
    return g;
  }

  // ── Hats (origin = head centre; the hair reaches ~0.31 m above it) ──
  function plume(pts, w, colA, colB, n, spread, seed) {
    const R = mulberry32(seed), geos = [];
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * spread, P = curvePts(pts.map((p, j) => v3(p[0] + o * (0.3 + j * 0.5), p[1] + (R() - 0.5) * 0.02 * j, p[2] + Math.abs(o) * j * 0.2)), 14);
      const U = P.map(() => v3(0, 1, 0.2).normalize());
      geos.push(sweep(P, U, t => w * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) * (1 - 0.3 * t), t => w * 0.25 * (1 - t), 8, 0.6,
        (t, c) => c.copy(mixCol(colA, colB, sstep(0.55, 1, t))), null));
    }
    return concat(geos);
  }
  function brimRing(r0, r1, seg, fold) {   // flat ring (with thickness) bent by fold(angle, radialFrac) → [dy, dr]
    const prof = [[r0, -0.006], [r1 - 0.008, -0.01], [r1, -0.002], [r1 - 0.004, 0.006], [r0, 0.008]];
    const pts = []; for (const p of prof) pts.push(V2(p[0], p[1]));
    const g = new THREE.LatheGeometry(pts, seg, Math.PI, TAU), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = Math.hypot(x, z), a = Math.atan2(x, z), f = clamp((r - r0) / (r1 - r0), 0, 1), d = fold(a, f);
      const k = (r + d[1]) / (r || 1);
      P.setXYZ(i, x * k, y + d[0], z * k);
    }
    g.computeVertexNormals();
    return g;
  }
  const knightSteelM = r => mat('knightSteel|' + (r >= 2 ? r : 0), () => {
    const t = tex('metal'), m = vcMat({ metalness: 1, roughness: 0.34, map: t ? t.map : null, normalMap: t ? t.normalMap : null, normalScale: V2(0.3, 0.3), envMapIntensity: 0.95, side: THREE.DoubleSide });
    return r >= 2 ? rimify(m, rarCol(r), r === 3 ? 0.6 : 0.42, 2.3) : rimify(m, 0xffffff, 0.14);
  });
  function buildHat(id, r) {
    const g = new THREE.Group(), h = new THREE.Group(); g.add(h);
    const add = (geo, m, pos, rot) => { const o = new THREE.Mesh(geo, m); if (pos) o.position.set(...pos); if (rot) o.rotation.set(...rot); h.add(o); return o; };
    if (id === 'bulutbere' || id === 'yaprakbaslik' || id === 'magarasihir') {
      h.position.set(0, 0.19, 0);
      const cloud = id === 'bulutbere', crystal = id === 'magarasihir', col = cloud ? '#c1e9ff' : crystal ? '#7764c7' : '#67aa68';
      add(geoC('newHat:' + id, () => kitGeo(k => {
        k.add(G.sphere(20), col, [0, 0.02, -0.01], 0, [0.29, 0.12, 0.29]);
        k.add(G.torus(TAU, 0.1, 40), crystal ? '#e5c46c' : '#fff2c4', [0, -0.015, 0], [Math.PI / 2, 0, 0], 0.28);
        if (cloud) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; k.add(G.sphere(12), '#eefbff', [Math.sin(a) * 0.23, 0.07, Math.cos(a) * 0.23], 0, [0.1, 0.08, 0.09]); }
        else if (crystal) for (let i = -2; i <= 2; i++) k.add(G.cone(5), '#a0edff', [i * 0.088, 0.1 + (2 - Math.abs(i)) * 0.04, 0.21], [0, 0, -i * 0.2], [0.045, 0.19, 0.045]);
        else for (const side of [-1, 1]) for (let i = 0; i < 3; i++) k.add(G.sphere(12), i & 1 ? '#a5db6c' : '#3b8854', [side * (0.15 + i * 0.03), 0.09 + i * 0.05, 0.02], [0, 0, side * -0.6], [0.05, 0.14, 0.024]);
      })), glowVC('newHat', 0.13, { roughness: 0.65 }));
    } else if (id === 'joletac') {
      h.position.set(0, 0.24, 0); h.rotation.z = -0.08;
      add(geoC('jellyCrown', () => kitGeo(k => {
        k.add(G.torus(TAU, 0.18, 40), '#73d84e', [0, 0.015, 0], [Math.PI / 2, 0, 0], 0.225);
        for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; k.add(G.sphere(16), '#8aef67', [Math.sin(a) * 0.2, 0.095, Math.cos(a) * 0.2], 0, [0.057, 0.115, 0.057]); }
      })), glowVC('jellyCrown', 0.24, { roughness: 0.12, metalness: 0.12 }));
      add(geoC('jellyGem', () => starGeo(0.058, 0.018)), goldM(r), [0, 0.08, 0.239]);
    } else if (id === 'kostebekfener') {
      h.position.set(0, 0.1, -0.02);
      add(geoC('minerDome', () => { const o = new THREE.SphereGeometry(1, 32, 16, 0, TAU, 0, Math.PI * 0.53); o.scale(0.33, 0.28, 0.34); return o; }), metalMat('minerCopper', 0xc47e45, 0.5, r));
      add(geoC('minerRim', () => kitGeo(k => {
        k.add(G.torus(TAU, 0.09, 40), '#5a4031', [0, -0.025, 0], [Math.PI / 2, 0, 0], [0.345, 0.355, 0.3]);
        k.add(G.cyl(1, 1, 20), '#564739', [0, 0.12, 0.315], [Math.PI / 2, 0, 0], [0.077, 0.065, 0.077]);
        for (const side of [-1, 1]) k.add(G.sphere(12), '#9cc5df', [side * 0.19, 0.2, 0.1], 0, [0.035, 0.07, 0.035]);
      })), vcM('minerParts', { roughness: 0.4, metalness: 0.5 }));
      const lamp = add(G.sphere(20), mat('minerLamp', () => glowMat('#fff3ac', 1.6)), [0, 0.12, 0.354]); lamp.scale.set(0.059, 0.059, 0.017);
    } else if (id === 'migfer') {
      h.position.set(0, 0.075, -0.03); h.rotation.x = -0.3;
      add(geoC('helm', () => { const s = new THREE.SphereGeometry(1, 44, 22, 0, TAU, 0, Math.PI * 0.56); s.scale(0.335, 0.31, 0.345); return s; }), steelM(r));
      add(geoC('helmGold', () => kitGeo(k => {
        k.add(G.torus(TAU, 0.07, 56), 0xffffff, [0, -0.058, 0], [Math.PI / 2, 0, 0], [0.332, 0.342, 0.3]);
        k.add(G.torus(Math.PI, 0.09, 32), 0xffffff, [0, 0, 0], [0, Math.PI / 2, 0], [0.33, 0.325, 0.33]);
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.add(G.sphere(8), 0xffffff, [Math.sin(a) * 0.335, -0.035, Math.cos(a) * 0.345], 0, 0.012); }
        for (const s of [-1, 1]) k.add(G.sphere(20), 0xffffff, [s * 0.305, -0.12, 0.05], [0.22, 0, s * 0.15], [0.03, 0.1, 0.075]);
      })), goldM(0));
      add(geoC('helmPlume', () => plume([[0, 0.3, -0.02], [0, 0.42, -0.1], [0, 0.44, -0.26], [0, 0.34, -0.4]], 0.045, '#ff4a4a', '#ffd0d0', 5, 0.03, 11)),
        vcM('plume', { roughness: 0.75 }));
    } else if (id === 'sovalyemigfer') {   // (Round 5) the Huysuz Şövalye's helmet: visor up, so Feza's face shows
      h.position.set(0, 0.07, -0.03); h.rotation.x = -0.26;
      const SV = '#dce3ee', GD = '#ffc94a', DK = '#39405a', lift = 0.98;
      add(geoC('knightHelm', () => kitGeo(k => {
        // dome: open over the face, reaching down over the ears and the nape like a real knight's helmet; a gold rolled rim
        const HR = [0.345, 0.335, 0.355], edge = a => Math.PI * (0.57 + 0.13 * sstep(0.95, 1.5, a) - 0.06 * sstep(2.1, 2.9, a));
        const hp = (ph, t, d, o) => o.set(Math.sin(ph) * Math.sin(t) * (HR[0] + d), Math.cos(t) * (HR[1] + d), Math.cos(ph) * Math.sin(t) * (HR[2] + d));
        const tube = (pts, w, c) => k.add(sweep(pts, pts.map(p => p.clone().normalize()), () => w, () => w, 6, 1, () => {}, null), c);
        k.add(paramGeo((u, v, o) => { const ph = u * TAU - Math.PI; return hp(ph, v * edge(Math.abs(ph)), 0, o); }, 56, 20, v3(0, 0, 0), true), SV);
        const rimP = []; for (let i = 0; i <= 72; i++) { const ph = i / 72 * TAU - Math.PI; rimP.push(hp(ph, edge(Math.abs(ph)) - 0.012, 0.004, v3())); }
        tube(rimP, 0.019, GD);
        for (let i = 0; i < 16; i++) { const ph = (i + 0.5) / 16 * TAU - Math.PI; if (Math.abs(ph) > 0.6) { const p = hp(ph, edge(Math.abs(ph)) - 0.075, 0.004, v3()); k.add(G.sphere(6), GD, [p.x, p.y, p.z], 0, 0.011); } }
        const combP = []; for (let i = 0; i <= 24; i++) combP.push(hp(Math.PI, lerp(0.62 * Math.PI, 0.1, i / 24), 0.003, v3()));
        tube(combP, 0.021, GD);                                                                                     // comb: back → visor
        for (const s of [-1, 1]) {   // visor hinges on the temples
          k.add(G.cyl(1, 1, 20), GD, [s * 0.36, 0.0, 0.0], [0, 0, Math.PI / 2], [0.032, 0.022, 0.032]);
          k.add(G.sphere(12), SV, [s * 0.373, 0.0, 0.0], 0, [0.01, 0.017, 0.017]);
        }
        // the raised visor: a lens-shaped plate from hinge to hinge (upper + lower part, a dark eye slit between, rolled
        // edges) just outside the dome, turned up about the hinge axis (x) so it rests on the forehead
        const VS = [0.366, 0.355, 0.376], th = (U, v) => Math.PI * lerp(0.5 - 0.04 * (1 - U * U), 0.5 + 0.25 * Math.pow(1 - U * U, 0.55), v);
        const vp = (U, v, d, o) => { const ph = U * Math.PI / 2, t = th(U, v); return o.set(Math.sin(ph) * Math.sin(t) * (VS[0] + d), Math.cos(t) * (VS[1] + d), Math.cos(ph) * Math.sin(t) * (VS[2] + d)); };
        const plate = (v0, v1, d, c) => k.add(paramGeo((u, v, o) => vp(u * 2 - 1, lerp(v0, v1, v), d, o), 40, 4, v3(0, 0, 0), false), c);
        const rim = (v, d, w, c) => { const P = []; for (let i = 0; i <= 28; i++) P.push(vp(i / 14 - 1, v, d, v3())); tube(P, w, c); };
        k.push([0, 0, 0], [-lift, 0, 0]);
        plate(0, 0.4, 0, SV); plate(0.56, 1, 0, SV); plate(0.36, 0.6, -0.006, DK);
        rim(1, 0.002, 0.0105, GD); rim(0, 0.001, 0.007, SV); rim(0.4, 0.001, 0.005, SV); rim(0.56, 0.001, 0.005, SV);
        { const p = vp(0, 0.78, 0.004, v3()); k.add(G.sphere(16), GD, [p.x, p.y, p.z], [-0.62, 0, 0], [0.026, 0.026, 0.012]); }   // a gold stud under the slit
        k.pop();
        k.add(G.cyl(0.8, 1, 20), GD, [0, 0.335, -0.075], [-0.25, 0, 0], [0.036, 0.06, 0.036]);                  // plume holder
      })), knightSteelM(r));
      // tall rainbow plume: six fluffy, round-tipped feathers rising out of the holder, fanning out and curling back
      add(geoC('knightPlume', () => {
        const RB = ['#ff4f6a', '#ff9a3c', '#ffd84a', '#5fd86a', '#48b6ff', '#9a6bff'], geos = [];
        RB.forEach((c, i) => {
          const f = (i - 2.5) / 2.5, dz = -(i & 1) * 0.016, lo = 0.08 * f * f, a = mixCol(c, '#ffffff', 0.02), b = mixCol(c, '#ffffff', 0.32);
          const P = curvePts([v3(f * 0.01, 0.36, -0.08 + dz), v3(f * 0.06, 0.57, -0.07 + dz), v3(f * 0.14, 0.77 - lo, -0.1 + dz), v3(f * 0.2, 0.86 - lo * 1.4, -0.2 + dz), v3(f * 0.23, 0.82 - lo * 1.6, -0.32 + dz)], 28);
          const U = P.map(() => v3(f * 0.3, 0.3, 1).normalize());
          geos.push(sweep(P, U, t => 0.062 * (0.5 + 0.5 * sstep(0, 0.45, t)) * Math.sqrt(Math.max(0, 1 - sq(Math.max(0, t - 0.72) / 0.28))) * (1 + 0.07 * Math.sin(t * 26 + i)), t => 0.016 * (1 - 0.6 * t), 6, 0.6,
            (t, cc) => cc.copy(a).lerp(b, sstep(0.45, 1, t)), null));
        });
        return concat(geos);
      }), glowVC('knightPlume', 0.1, { roughness: 0.7 }));
    } else if (id === 'sihirbaz') {
      h.position.set(0, 0.19, 0); h.rotation.set(-0.16, 0, 0.1);
      const felt = feltMat('wiz', 0x3b5fe0, r);
      const P = curvePts([v3(0, 0.01, 0), v3(0, 0.22, -0.01), v3(0, 0.4, -0.05), v3(0.02, 0.52, -0.15), v3(0.04, 0.54, -0.26)], 24);
      const rad = t => 0.215 * (1 - t * 0.93);
      add(geoC('wizBrim', () => brimRing(0.2, 0.44, 64, (a, f) => [-0.035 * f * f + 0.012 * Math.sin(a * 5) * f, 0])), felt);
      add(geoC('wizCone', () => {
        const geo = sweep(P, P.map(() => v3(0, 0, 1)), rad, rad, 28, 1, (t, c) => c.setRGB(1, 1, 1), null);
        geo.deleteAttribute('aFlex'); geo.deleteAttribute('color');
        return geo;
      }), felt);
      add(geoC('wizBand', () => kitGeo(k => k.add(G.torus(TAU, 0.11, 48), 0xffffff, [0, 0.035, 0], [Math.PI / 2, 0, 0], [0.212, 0.212, 0.2]))), goldM(r));
      add(geoC('wizStars', () => {
        const k = new Kit(), sg = starGeo(1, 0.4), q = new THREE.Quaternion();
        for (const [t, a, s] of [[0.2, 0.5, 0.034], [0.34, -0.7, 0.03], [0.5, 0.15, 0.024], [0.13, -0.25, 0.022]]) {
          const i = Math.round(t * 24), n = v3(Math.sin(a), 0.25, Math.cos(a)).normalize(), rr = rad(i / 24) + 0.004;
          k.add(sg, 0xffffff, [P[i].x + Math.sin(a) * rr, P[i].y, P[i].z + Math.cos(a) * rr], q.clone().setFromUnitVectors(v3(0, 0, 1), n), s);
        }
        for (const [a, rr, s] of [[0.9, 0.33, 0.03], [-0.5, 0.36, 0.026], [2.6, 0.32, 0.028]]) k.add(sg, 0xffffff, [Math.sin(a) * rr, 0.004, Math.cos(a) * rr], [-Math.PI / 2, 0, a], s);
        // crescent moon
        const moon = new THREE.Shape(); moon.absarc(0, 0, 1, 0.5, TAU - 0.5, false); moon.absarc(0.45, 0, 0.8, TAU - 0.9, 0.9, true);
        const mg = new THREE.ExtrudeGeometry(moon, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 2 });
        mg.deleteAttribute('uv'); mg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(mg.attributes.position.count * 2), 2));
        const i = 7, a = 1.9, rr = rad(i / 24) + 0.004;
        k.add(mg, 0xffffff, [P[i].x + Math.sin(a) * rr, P[i].y, P[i].z + Math.cos(a) * rr], q.clone().setFromUnitVectors(v3(0, 0, 1), v3(Math.sin(a), 0.2, Math.cos(a)).normalize()), 0.04);
        return k.build();
      }), mat('wizStar|' + r, () => stdMat({ color: 0xffe070, emissive: 0xffc830, emissiveIntensity: 0.55 + 0.35 * r, roughness: 0.3 })));
    } else if (id === 'kovboy') {
      h.position.set(0, 0.2, -0.01); h.rotation.x = -0.18;
      const felt = feltMat('cow', 0xb0743d, r);
      add(geoC('cowCrown', () => {
        const geo = lathe([[0.205, 0], [0.206, 0.05], [0.198, 0.15], [0.182, 0.205], [0.13, 0.228], [0, 0.222]], 40, 0, 0, 1, 1.08);
        const P = geo.attributes.position;
        for (let i = 0; i < P.count; i++) {
          const x = P.getX(i), y = P.getY(i), z = P.getZ(i), top = sstep(0.12, 0.228, y);
          P.setY(i, y - 0.03 * Math.exp(-sq(x / 0.075)) * top * sstep(-0.25, 0.0, z));
          if (z > 0.1) P.setX(i, x * (1 - 0.12 * top));
        }
        geo.computeVertexNormals();
        return geo;
      }), felt);
      add(geoC('cowBrim', () => brimRing(0.195, 0.43, 72, (a, f) => { const sx = Math.abs(Math.sin(a)); return [0.15 * Math.pow(sx, 2.2) * f * f - 0.03 * sq(Math.cos(a)) * f, -0.07 * sx * sx * f * f]; })), felt);
      add(geoC('cowBand', () => kitGeo(k => k.add(G.cyl(1, 1, 40, true), 0x4a2a1a, [0, 0.03, 0], 0, [0.208, 0.036, 0.224]))), vcM('band', { roughness: 0.7, side: THREE.DoubleSide }));
      add(geoC('sheriff', () => starGeo(0.032, 0.008)), goldM(r), [0, 0.03, 0.226]);
    } else if (id === 'korsan') {
      h.position.set(0, 0.2, -0.01); h.rotation.x = -0.12;
      const felt = feltMat('pir', 0x2a2638, r);
      const corner = a => { let m = 0; for (const c of [0, TAU / 3, -TAU / 3]) m = Math.max(m, Math.exp(-sq(wrapPI(a - c) / 0.42))); return m; };
      const fold = (a, f) => { const up = (1 - corner(a)) * sstep(0.1, 1, f); return [0.17 * up * f + 0.01 * f, -0.13 * up * f]; };
      add(geoC('pirCrown', () => lathe([[0.205, 0], [0.2, 0.08], [0.16, 0.14], [0, 0.155]], 36, 0, 0, 1, 1.05)), felt);
      add(geoC('pirBrim', () => brimRing(0.195, 0.43, 90, fold)), felt);
      add(geoC('pirTrim', () => {
        const P = [], U = [];
        for (let i = 0; i <= 96; i++) { const a = -Math.PI + i / 96 * TAU, d = fold(a, 1), rr = 0.43 + d[1]; P.push(v3(Math.sin(a) * rr, d[0] + 0.004, Math.cos(a) * rr)); U.push(v3(0, 1, 0)); }
        const geo = sweep(P, U, () => 0.009, () => 0.009, 8, 1, (t, c) => c.setRGB(1, 1, 1), null); geo.deleteAttribute('aFlex'); geo.deleteAttribute('color');
        return geo;
      }), goldM(r));
      add(geoC('pirCoin', () => kitGeo(k => k.add(G.cyl(1, 1, 24), 0xffffff, [0, 0, 0], [Math.PI / 2, 0, 0], [0.036, 0.008, 0.036]))), goldM(r), [0, 0.075, 0.212], [-0.1, 0, 0]);
      add(geoC('pirStar', () => starGeo(0.026, 0.006)), mat('pirStarW', () => stdMat({ color: 0xfff6e0, roughness: 0.4 })), [0, 0.075, 0.222], [-0.1, 0, 0]);
      add(geoC('pirFeather', () => plume([[0.13, 0.12, 0.03], [0.22, 0.24, -0.05], [0.26, 0.3, -0.19], [0.22, 0.26, -0.35]], 0.05, '#ff5a6a', '#ffffff', 2, 0.03, 5)),
        vcM('plume', { roughness: 0.75 }));
    } else if (id === 'kedikulak') {   // (Round 6) pink knit beanie pulled down to the forehead, two cat ears, a small pompom
      h.position.set(0, 0.085, -0.02); h.rotation.x = -0.2;
      const DR = [0.33, 0.3, 0.34], EAR = sd => [[sd * 0.175, 0.27, 0.03], [0.05, 0, sd * -0.45]];
      add(geoC('kittyDome', () => {
        const g = new THREE.SphereGeometry(1, 64, 24, 0, TAU, 0, Math.PI * 0.55), P = g.attributes.position;
        for (let i = 0; i < P.count; i++) {   // soft knitted ribs running up the dome
          const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + 0.016 * Math.pow(Math.abs(Math.cos(Math.atan2(x, z) * 16)), 0.6) * sstep(1, 0.3, y);
          P.setXYZ(i, x * DR[0] * k, y * DR[1], z * DR[2] * k);
        }
        g.computeVertexNormals();
        return kitGeo(k => {
          k.add(g, 0xffffff);
          for (const sd of [-1, 1]) { const [p, rt] = EAR(sd); k.add(G.cone(20), 0xffffff, p, rt, [0.1, 0.19, 0.054]); }
        });
      }), feltMat('kitty', 0xff93c4, r));
      add(geoC('kittyCuff', () => {
        const g = new THREE.TorusGeometry(1, 0.062, 10, 128), P = g.attributes.position, c = v3(), q = v3();
        for (let i = 0; i < P.count; i++) {   // ribbed cuff
          q.fromBufferAttribute(P, i); const a = Math.atan2(q.y, q.x); c.set(Math.cos(a), Math.sin(a), 0);
          q.sub(c).multiplyScalar(1 + 0.2 * Math.pow(Math.abs(Math.cos(a * 36)), 0.5)).add(c); P.setXYZ(i, q.x, q.y, q.z);
        }
        g.computeVertexNormals();
        return kitGeo(k => k.add(g, 0xffffff, [0, -0.03, 0], [Math.PI / 2, 0, 0], [0.334, 0.344, 0.55]));
      }), feltMat('kittyCuff', 0xffc3de, r));
      add(geoC('kittyBits', () => kitGeo(k => {
        for (const sd of [-1, 1]) { const [p, rt] = EAR(sd); k.push(p, rt); k.add(G.cone(20), '#ffe3f0', [0, -0.012, 0.036], [0.1, 0, 0], [0.058, 0.125, 0.012]); k.pop(); }   // inner ears
        const R = mulberry32(5);
        for (let i = 0; i < 12; i++) { const a = i * 2.4, b = R() * 1.3, s = 0.02 + R() * 0.009; k.add(G.sphere(10), i & 1 ? '#fff4fa' : '#ffd6ea', [Math.sin(a) * Math.sin(b) * 0.026, 0.3 + Math.cos(b) * 0.024, Math.cos(a) * Math.sin(b) * 0.026 - 0.06], 0, s); }
      })), glowVC('kittyBits', 0.12, { roughness: 0.8 }));
    } else if (id === 'dondurma') {   // (Round 6) triple scoop: strawberry, vanilla, mint, a cherry and sprinkles on a waffle-cone band
      h.position.set(0, 0.215, -0.012); h.rotation.set(-0.12, 0, 0.07);
      add(geoC('waffle', () => kitGeo(k => {
        k.add(lathe([[0.196, -0.012], [0.206, -0.014], [0.226, 0.058], [0.222, 0.066], [0.2, 0.066], [0.186, -0.004]], 56, 0, 0, 1, 1), '#e4a95e');
        for (let i = 0; i < 18; i++) for (const sd of [-1, 1]) {   // criss-cross waffle ridges
          const a0 = i / 18 * TAU, a1 = a0 + sd * 0.42, r0 = 0.208, r1 = 0.229;
          k.seg([Math.sin(a0) * r0, -0.006, Math.cos(a0) * r0], [Math.sin(a1) * r1, 0.058, Math.cos(a1) * r1], 0.0042, '#b8733a', 0.0042, 5);
        }
        k.add(G.torus(TAU, 0.07, 56), '#c98a4a', [0, 0.064, 0], [Math.PI / 2, 0, 0], 0.216);
      })), vcM('waffle', { roughness: 0.78 }));
      add(geoC('scoops', () => kitGeo(k => {
        const S = [['#ff9fc2', [0, 0.1, 0], [0.24, 0.12, 0.24]], ['#ffe8b6', [-0.012, 0.2, -0.008], [0.17, 0.1, 0.17]], ['#9fe6c4', [0.012, 0.283, 0], [0.12, 0.078, 0.12]]];
        S.forEach(([c, p, sc], j) => {
          k.add(G.sphere(40), c, p, 0, sc);
          const n = [9, 7, 6][j];   // drippy scalloped rim
          for (let i = 0; i < n; i++) { const a = (i + j * 0.37) / n * TAU; k.add(G.sphere(14), c, [p[0] + Math.sin(a) * sc[0] * 0.93, p[1] - sc[1] * 0.42 - (i % 3 === 0 ? 0.012 : 0), p[2] + Math.cos(a) * sc[2] * 0.93], 0, [sc[0] * 0.2, sc[1] * (i % 3 === 0 ? 0.52 : 0.36), sc[0] * 0.2]); }
        });
        k.add(G.sphere(24), '#ff2f4a', [0.02, 0.385, 0.012], 0, 0.036);   // cherry + stem
        k.seg([0.024, 0.415, 0.012], [0.05, 0.47, -0.012], 0.0045, '#5b8a2a', 0.0035, 6);
        const R = mulberry32(77), SP = ['#ff5a7a', '#ffd23f', '#5ac8ff', '#7be07a', '#b27bff', '#ffffff'];
        for (let i = 0; i < 46; i++) {   // sprinkles on the upper half of each scoop
          const j = i % 3, [, p, sc] = S[j], th = R() * 1.15, ph = R() * TAU;
          const x = Math.sin(th) * Math.sin(ph), y = Math.cos(th), z = Math.sin(th) * Math.cos(ph);
          k.add(G.capsule(1, 6), SP[i % 6], [p[0] + x * sc[0] * 1.0, p[1] + y * sc[1] * 1.0, p[2] + z * sc[2] * 1.0], [R() * 3, R() * 3, R() * 3], [0.0048, 0.006, 0.0048]);
        }
      })), glowVC('scoops', 0.04, { roughness: 0.42 }));
    } else if (id === 'yunikorn') {   // (Round 6) unicorn headband: pearly spiral horn, two little ears, flowers, a rainbow mane tuft
      h.position.set(0, 0.02, -0.02); h.rotation.x = -0.06;
      const BR = [0.35, 0.345];
      add(geoC('uniBand', () => kitGeo(k => {
        k.add(G.torus(Math.PI, 0.075, 56), '#d6b6ff', [0, 0, 0], 0, [BR[0], BR[1], 0.36]);
        for (let i = 0; i < 9; i++) { const a = 0.35 + i / 8 * (Math.PI - 0.7); k.add(G.sphere(8), '#fff8ff', [Math.cos(a) * BR[0], Math.sin(a) * BR[1], 0.024], 0, 0.0085); }   // pearls
        for (const sd of [-1, 1]) {
          const a = Math.PI / 2 - sd * 0.62, x = Math.cos(a) * BR[0], y = Math.sin(a) * BR[1];
          k.add(G.cone(16), '#fffafc', [x, y + 0.04, -0.012], [0.12, 0, sd * -0.45], [0.048, 0.105, 0.03]);
          k.add(G.cone(16), '#ffc2dc', [x - sd * 0.002, y + 0.034, 0.012], [0.12, 0, sd * -0.45], [0.028, 0.072, 0.01]);
          const fa = Math.PI / 2 - sd * 1.02, fx = Math.cos(fa) * BR[0], fy = Math.sin(fa) * BR[1], fc = sd < 0 ? '#ff9fcf' : '#ffe07a';   // a flower by each ear
          for (let i = 0; i < 5; i++) { const b = i / 5 * TAU; k.add(G.sphere(10), fc, [fx + Math.sin(b) * 0.022, fy + Math.cos(b) * 0.022, 0.03], 0, [0.016, 0.016, 0.009]); }
          k.add(G.sphere(10), sd < 0 ? '#ffe07a' : '#ff9fcf', [fx, fy, 0.036], 0, [0.011, 0.011, 0.007]);
        }
      })), vcM('uniBand', { roughness: 0.5 }));
      add(geoC('uniHorn', () => {
        const prof = []; for (let i = 0; i <= 28; i++) { const t = i / 28; prof.push(V2(Math.max(0.002, 0.054 * Math.pow(1 - t, 0.85)), t * 0.27)); }
        const g = new THREE.LatheGeometry(prof, 32), P = g.attributes.position, C = new Float32Array(P.count * 3), c = new THREE.Color(), A = new THREE.Color('#fffaf0'), Bc = new THREE.Color('#ffc4e4'), T = new THREE.Color('#ffe6a0');
        for (let i = 0; i < P.count; i++) {
          const x = P.getX(i), y = P.getY(i), z = P.getZ(i), t = y / 0.27, a = Math.atan2(x, z), w = 0.5 + 0.5 * Math.sin(2 * a - t * TAU * 3.2), k = 1 + 0.2 * w * (1 - t * 0.5);
          P.setXYZ(i, x * k, y, z * k);
          c.copy(A).lerp(Bc, (1 - w) * 0.85).lerp(T, sstep(0.55, 1, t) * 0.7); c.toArray(C, i * 3);
        }
        g.setAttribute('color', new THREE.BufferAttribute(C, 3));
        g.computeVertexNormals();
        g.rotateX(0.28); g.translate(0, BR[1] + 0.005, 0.03);
        return g;
      }), glowVC('uniHorn', 0.22, { roughness: 0.18, metalness: 0.15 }));
      add(geoC('uniMane', () => {
        const RB = ['#ff8fb0', '#ffb36b', '#ffe07a', '#8ee89a', '#7cc8ff', '#b99bff'], geos = [];
        RB.forEach((c, i) => {
          const f = (i - 2.5) / 2.5, a = mixCol(c, '#ffffff', 0.05), b = mixCol(c, '#ffffff', 0.4);
          const P = curvePts([v3(f * 0.03, BR[1] + 0.005, -0.012), v3(f * 0.075, BR[1] + 0.085, -0.045), v3(f * 0.12, BR[1] + 0.095, -0.13), v3(f * 0.145, BR[1] + 0.03, -0.2), v3(f * 0.13, BR[1] - 0.02, -0.19)], 26);
          const U = P.map(() => v3(f * 0.3, 1, 0.15).normalize());
          geos.push(sweep(P, U, t => 0.034 * (0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, 0.25 + t))) * (1 - 0.45 * t * t), t => 0.014 * (1 - 0.5 * t), 6, 0.6,
            (t, cc) => cc.copy(a).lerp(b, sstep(0.3, 1, t)), null));
        });
        return concat(geos);
      }), glowVC('knightPlume', 0.1, { roughness: 0.7 }));
    } else if (id === 'astronot') {   // (Round 6) astronaut helmet: white, gold visor raised on top (face shows), antenna with a star
      h.position.set(0, 0.07, -0.03); h.rotation.x = -0.26;
      const HR = [0.345, 0.335, 0.355], edge = a => Math.PI * (0.57 + 0.13 * sstep(0.95, 1.5, a) - 0.06 * sstep(2.1, 2.9, a));
      const hp = (ph, t, d, o) => o.set(Math.sin(ph) * Math.sin(t) * (HR[0] + d), Math.cos(t) * (HR[1] + d), Math.cos(ph) * Math.sin(t) * (HR[2] + d));
      add(geoC('astroShell', () => kitGeo(k => {
        const tube = (pts, w, c) => k.add(sweep(pts, pts.map(p => p.clone().normalize()), () => w, () => w, 8, 1, () => {}, null), c);
        k.add(paramGeo((u, v, o) => { const ph = u * TAU - Math.PI; return hp(ph, v * edge(Math.abs(ph)), 0.006, o); }, 56, 20, v3(0, 0, 0), true), '#f6f8fc');
        const rimP = []; for (let i = 0; i <= 72; i++) { const ph = i / 72 * TAU - Math.PI; rimP.push(hp(ph, edge(Math.abs(ph)) - 0.01, 0.01, v3())); }
        tube(rimP, 0.024, '#9db7e6');
        const combP = []; for (let i = 0; i <= 24; i++) combP.push(hp(Math.PI, lerp(0.6 * Math.PI, 0.16, i / 24), 0.008, v3()));
        tube(combP, 0.017, '#ff6b6b');                                                                         // a red racing stripe
        for (const sd of [-1, 1]) {   // round ear pods (the visor hinges)
          k.add(G.cyl(1, 1, 24), '#b9cdf0', [sd * 0.362, 0.0, 0.0], [0, 0, Math.PI / 2], [0.052, 0.036, 0.052]);
          k.add(G.cyl(1, 1, 24), '#6f95db', [sd * 0.382, 0.0, 0.0], [0, 0, Math.PI / 2], [0.036, 0.012, 0.036]);
        }
        k.seg([0.2, 0.275, -0.12], [0.255, 0.47, -0.16], 0.0055, '#c8d2e4', 0.004, 8);                          // antenna
        k.add(G.sphere(10), '#c8d2e4', [0.2, 0.275, -0.12], 0, 0.016);
      })), mat('astroShell|' + (r >= 2 ? r : 0), () => {
        const t = tex('metal'), m = vcMat({ metalness: 0.05, roughness: 0.3, map: t ? t.map : null, normalMap: t ? t.normalMap : null, normalScale: V2(0.12, 0.12), envMapIntensity: 0.9, side: THREE.DoubleSide });
        return r >= 2 ? rimify(m, rarCol(r), r === 3 ? 0.6 : 0.42, 2.3) : rimify(m, 0xffffff, 0.16);
      }));
      add(geoC('astroVisor', () => kitGeo(k => {   // the raised gold visor (knight's visor shape, one smooth lens)
        const VS = [0.372, 0.36, 0.382], th = (U, v) => Math.PI * lerp(0.5 - 0.04 * (1 - U * U), 0.5 + 0.25 * Math.pow(1 - U * U, 0.55), v);
        const vp = (U, v, d, o) => { const ph = U * Math.PI / 2, t = th(U, v); return o.set(Math.sin(ph) * Math.sin(t) * (VS[0] + d), Math.cos(t) * (VS[1] + d), Math.cos(ph) * Math.sin(t) * (VS[2] + d)); };
        const tube = (pts, w, c) => k.add(sweep(pts, pts.map(p => p.clone().normalize()), () => w, () => w, 6, 1, () => {}, null), c);
        const UW = 0.8, VL = 0.62;   // a smaller lens than the knight's: the white shell shows all round it
        k.push([0, 0, 0], [-0.9, 0, 0]);
        k.add(paramGeo((u, v, o) => vp((u * 2 - 1) * UW, v * VL, 0, o), 40, 6, v3(0, 0, 0), false), '#ffc24a');
        for (const v of [0, VL]) { const P = []; for (let i = 0; i <= 28; i++) P.push(vp((i / 14 - 1) * UW, v, 0.002, v3())); tube(P, 0.009, '#e7eefa'); }
        for (const sd of [-1, 1]) { const P = []; for (let i = 0; i <= 8; i++) P.push(vp(sd * UW, i / 8 * VL, 0.002, v3())); tube(P, 0.009, '#e7eefa'); }
        k.pop();
      })), knightSteelM(r));
      add(geoC('astroStar', () => starGeo(0.036, 0.012)), mat('astroStar', () => glowMat('#ffe36a', 1.7)), [0.258, 0.49, -0.162], [-0.26, 0, 0]);
    } else {   // tac: golden crown with gems, perched on the hair
      h.position.set(0.015, 0.27, -0.03); h.rotation.set(-0.12, 0, 0.14);
      add(geoC('tacBand', () => kitGeo(k => {
        k.add(G.cyl(1, 1.04, 44, true), 0xffffff, [0, 0.035, 0], 0, [0.19, 0.07, 0.19]);
        k.add(G.torus(TAU, 0.06, 48), 0xffffff, [0, 0.0, 0], [Math.PI / 2, 0, 0], 0.197);
        k.add(G.torus(TAU, 0.05, 48), 0xffffff, [0, 0.07, 0], [Math.PI / 2, 0, 0], 0.19);
        for (let i = 0; i < 5; i++) {
          const a = i / 5 * TAU;
          k.add(G.cone(4), 0xffffff, [Math.sin(a) * 0.19, 0.115, Math.cos(a) * 0.19], [0, a + Math.PI / 4, 0], [0.05, 0.09, 0.05]);
          k.add(G.sphere(10), 0xffffff, [Math.sin(a) * 0.19, 0.168, Math.cos(a) * 0.19], 0, 0.016);
        }
      })), mat('tacGold|' + r, () => { const t = tex('metal'); return rimify(stdMat({ color: 0xffcc40, metalness: 1, roughness: 0.25, side: THREE.DoubleSide, map: t ? t.map : null, emissive: 0x402000, emissiveIntensity: 0.3 }), '#ffb030', 0.6 + 0.1 * r, 2); }));
      add(geoC('tacGems', () => kitGeo(k => {
        const cols = ['#ff3a5a', '#3aa0ff', '#3ee07a', '#c45cff', '#ffe23a'];
        for (let i = 0; i < 5; i++) { const a = (i + 0.5) / 5 * TAU; k.add(G.sphere(12), cols[i], [Math.sin(a) * 0.196, 0.036, Math.cos(a) * 0.196], [0, a, 0], [0.022, 0.022, 0.012]); }
      })), glowVC('gems', 0.9, { roughness: 0.08, metalness: 0.1 }));
    }
    // inner volume (ellipsoid centre, radii, band height, fade — hat-local metres): hair above the band is kept inside it
    const IN = { kostebekfener: [[0, 0, 0], [0.33, 0.28, 0.34], -0.025, 0.08], migfer: [[0, 0, 0], [0.335, 0.31, 0.345], -0.035, 0.09], sihirbaz: [[0, -0.01, 0], [0.2, 0.24, 0.2], 0, 0.06],
      sovalyemigfer: [[0, 0, 0], [0.345, 0.335, 0.355], -0.2, 0.08], astronot: [[0, 0, 0], [0.345, 0.335, 0.355], -0.2, 0.08], kedikulak: [[0, 0, 0], [0.33, 0.3, 0.34], -0.04, 0.07],
      kovboy: [[0, 0, 0], [0.195, 0.21, 0.21], 0, 0.06], korsan: [[0, 0, 0], [0.195, 0.15, 0.205], 0, 0.06] }[id];
    if (IN) g.fzHatIn = { h, c: IN[0], r: IN[1], y0: IN[2], fade: IN[3] };
    return g;
  }

  // ── Capes: hanging cloth sheet bent in the vertex shader (flows back when running, ripples, flares in the spin) ──
  const CAPE_DEF = {
    kefirkopuk: { base: '#fff9dd', dark: '#9edfd2', trim: '#40baaa', edge: 'wave' },
    kirmizi: { base: '#dc3b3b', dark: '#961d2a', trim: '#ffcf4a', edge: 'straight' },
    mavi: { base: '#3266dc', dark: '#1a348c', trim: '#e2ebff', edge: 'wave' },
    yesil: { base: '#46b24d', dark: '#23772f', trim: '#b5e86a', edge: 'leaf' },
    mor: { base: '#8a47d6', dark: '#4a1f8e', trim: '#ffcf4a', edge: 'points' },
    gokkusagi: { base: '#ffffff', dark: '#ffffff', trim: '#ffffff', edge: 'straight' },
  };
  Object.assign(CAPE_DEF, {
    deniz: { base: '#43babc', dark: '#216292', trim: '#d1fff3', edge: 'wave', motif: 'wave' },
    gunes: { base: '#ffa348', dark: '#a74243', trim: '#ffe7a0', edge: 'points', motif: 'sun' },
    kefirsihir: { base: '#8b7bc9', dark: '#544790', trim: '#fff0bb', edge: 'wave', motif: 'foam' },
    sovalyesihir: { base: '#3068ea', dark: '#1b2f96', trim: '#ffd24a', edge: 'scallop', check: '#fff4d2' },   // (Round 5) the knight's arms
    // (Round 6) new ordinary capes (their own painters below)
    sekerpelerin: { base: '#ff9fd0', dark: '#b08bff', trim: '#9ff0cf', edge: 'scallop' },
    panda: { base: '#eceef3', dark: '#c4cad6', trim: '#74c663', edge: 'leaf' },
    galaksi: { base: '#4b2a92', dark: '#0f1a4e', trim: '#ffcf4a', edge: 'points' },
    sabunkopugu: { base: '#b9fff0', dark: '#65bcca', trim: '#fff3cc', edge: 'wave', motif: 'foam' },
    aygezgini: { base: '#b6baff', dark: '#464d95', trim: '#fff1b3', edge: 'points', motif: 'moon' },
  });
  const CAPE_TEX = {};
  function capeTex(id) {
    if (CAPE_TEX[id]) return CAPE_TEX[id];
    if (CAPE_PAINT[id]) {   // Dev Ev: kayıtlı pelerin boyacısı painter(g, S, ge, R): g renk, ge parlama (siyah = parlamaz), S = 256
      const S = 256, cv = canvasEl(S, S), g = cv.getContext('2d'), ev = canvasEl(S, S), ge = ev.getContext('2d');
      ge.fillStyle = '#000'; ge.fillRect(0, 0, S, S);
      try { CAPE_PAINT[id](g, S, ge, mulberry32(id.length * 97 + 5)); } catch (e) { console.warn('cape paint ' + id, e); }
      const mk = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return keep(t); };
      return (CAPE_TEX[id] = { map: mk(cv), emissiveMap: mk(ev) });
    }
    const d = CAPE_DEF[id] || CAPE_DEF.kirmizi, S = 256, cv = canvasEl(S, S), g = cv.getContext('2d'), ev = canvasEl(S, S), ge = ev.getContext('2d'), R = mulberry32(id.length * 97 + 5);
    ge.fillStyle = '#000'; ge.fillRect(0, 0, S, S);
    const edge = x => {
      const u = x / S;
      if (d.edge === 'wave') return S * (0.92 + 0.035 * Math.sin(u * TAU * 3));
      if (d.edge === 'leaf') { const f = (u * 7) % 1; return S * (0.86 + 0.11 * Math.pow(Math.sin(f * Math.PI), 0.7)); }
      if (d.edge === 'points') { const f = (u * 5) % 1; return S * (0.85 + 0.13 * (1 - Math.abs(f * 2 - 1))); }
      if (d.edge === 'scallop') { const f = (u * 6) % 1; return S * (0.875 + 0.085 * Math.sqrt(Math.max(0, 1 - sq(f * 2 - 1)))); }   // tournament-tent valance
      return S * 0.95;
    };
    const path = c => { c.beginPath(); c.moveTo(0, 0); c.lineTo(S, 0); for (let x = S; x >= 0; x -= 2) c.lineTo(x, edge(x)); c.closePath(); };
    const edgeLine = c => { c.beginPath(); for (let x = 0; x <= S; x += 2) x ? c.lineTo(x, edge(x)) : c.moveTo(x, edge(x)); };
    const star = (c, x, y, rr, a) => { c.beginPath(); for (let i = 0; i < 10; i++) { const b = a - Math.PI / 2 + i * Math.PI / 5, q = i & 1 ? rr * 0.45 : rr; c.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q); } c.closePath(); c.fill(); };
    g.save(); path(g); g.clip();
    if (id === 'gokkusagi') {
      const RB = ['#ff5d73', '#ff9a3c', '#ffd23f', '#72e06a', '#4fc3ff', '#8f7bff'];
      RB.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * S / 6, S, S / 6 + 1); });
      ge.globalAlpha = 0.45; RB.forEach((c, i) => { ge.fillStyle = c; ge.fillRect(0, i * S / 6, S, S / 6 + 1); }); ge.globalAlpha = 1;
      for (let i = 0; i < 26; i++) { const x = R() * S, y = R() * S * 0.9; g.fillStyle = '#fff'; star(g, x, y, 3 + R() * 4, R()); ge.fillStyle = '#fff'; star(ge, x, y, 3 + R() * 4, R()); }
    } else {
      const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, d.base); gr.addColorStop(1, d.dark); g.fillStyle = gr; g.fillRect(0, 0, S, S);
      if (d.motif) {
        for (const c of [g, ge]) {
          c.strokeStyle = d.trim; c.fillStyle = d.trim; c.lineWidth = 4;
          if (d.motif === 'wave') for (let row = 0; row < 6; row++) { c.beginPath(); for (let x = 0; x <= S; x += 3) c.lineTo(x, 32 + row * 31 + Math.sin(x / 27) * 10); c.stroke(); }
          else if (d.motif === 'sun') { c.beginPath(); c.arc(128, 107, 30, 0, TAU); c.fill(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.beginPath(); c.moveTo(128 + Math.sin(a) * 40, 107 + Math.cos(a) * 40); c.lineTo(128 + Math.sin(a) * 62, 107 + Math.cos(a) * 62); c.stroke(); } }
          else if (d.motif === 'moon') {
            c.beginPath(); c.moveTo(154, 59); c.bezierCurveTo(65, 46, 63, 169, 156, 158); c.bezierCurveTo(104, 138, 105, 86, 154, 59); c.fill();
            for (const [xx, yy, rr] of [[58, 61, 9], [183, 91, 13], [69, 178, 11], [192, 183, 8]]) star(c, xx, yy, rr, .15);
          } else { for (let i = 0; i < 15; i++) { const a = i * 2.4, rr = 14 + i * 4; c.beginPath(); c.arc(128 + Math.cos(a) * rr, 120 + Math.sin(a) * rr, 6 + i % 4, 0, TAU); c.stroke(); } star(c, 128, 120, 23, 0); }
        }
      } else if (id === 'kefirkopuk') {
        for (let i = 0; i < 22; i++) { const x = 12 + R() * 232, y = 12 + R() * 208, rr = 5 + R() * 14; g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.stroke(); }
        // A turquoise cup and creamy foam make the giant's gift recognisable even on the small card.
        g.fillStyle = '#2ba795'; g.fillRect(89, 77, 78, 94); g.fillStyle = '#e7fff4'; g.fillRect(100, 86, 56, 73);
        g.strokeStyle = '#2ba795'; g.lineWidth = 10; g.beginPath(); g.arc(169, 117, 24, -Math.PI / 2, Math.PI / 2); g.stroke();
        for (let i = 0; i < 5; i++) { g.fillStyle = '#fffdf0'; g.beginPath(); g.arc(97 + i * 16, 80, 13, 0, TAU); g.fill(); }
      } else if (id === 'mavi') {
        for (let i = 0; i < 30; i++) {
          const x = R() * S, y = 12 + R() * S * 0.8, rr = 4 + R() * 7, a = R();
          g.fillStyle = '#ffe066'; star(g, x, y, rr, a); ge.fillStyle = '#ffd84a'; star(ge, x, y, rr, a);
        }
        for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(R() * S, R() * S, 2, 2); }
      } else if (id === 'yesil') {
        for (let i = 0; i < 46; i++) {
          const x = R() * S, y = R() * S, a = R() * TAU, l = 10 + R() * 12;
          g.save(); g.translate(x, y); g.rotate(a);
          g.fillStyle = R() < 0.5 ? '#6fd14f' : '#2f8f3a'; g.beginPath(); g.ellipse(0, 0, l, l * 0.42, 0, 0, TAU); g.fill();
          g.strokeStyle = 'rgba(20,80,20,0.6)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore();
        }
      } else if (id === 'mor') {
        g.lineCap = 'round'; ge.lineCap = 'round';
        for (let i = 0; i < 9; i++) {
          const x = 20 + R() * (S - 40), y = 20 + R() * S * 0.7, rr = 9 + R() * 8, col = R() < 0.5 ? '#ff9af0' : '#8ff4ff';
          for (const c of [g, ge]) { c.strokeStyle = col; c.lineWidth = 2.2; c.beginPath(); c.arc(x, y, rr, 0, Math.PI * 1.5); c.stroke(); c.beginPath(); c.arc(x, y, rr * 0.45, Math.PI, TAU * 0.9); c.stroke(); }
        }
        for (let i = 0; i < 24; i++) { const x = R() * S, y = R() * S * 0.85, col = R() < 0.5 ? '#ffe3ff' : '#c8fbff'; g.fillStyle = col; star(g, x, y, 2 + R() * 4, 0); ge.fillStyle = col; star(ge, x, y, 2 + R() * 4, 0); }
      } else if (id === 'sovalyesihir') {
        // a faint diamond lattice with tiny stars, and the town's arms: a gold-edged shield with the smiling sun
        g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 2;
        for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + S, S); g.moveTo(i * 32 + S, 0); g.lineTo(i * 32, S); g.stroke(); }
        for (let i = 0; i < 40; i++) {
          const x = 10 + R() * 236, y = 8 + R() * 186, rr = 2.5 + R() * 3, a = R();
          if (x > 56 && x < 200 && y > 34 && y < 194) continue;
          const c = R() < 0.5 ? '#ffffff' : '#ffe89a'; g.fillStyle = c; star(g, x, y, rr, a); ge.fillStyle = c; star(ge, x, y, rr, a);
        }
        for (const c of [g, ge]) { c.save(); c.translate(128, 112); c.scale(1.1, 1.1); c.translate(-128, -114); }
        const shield = (c, k) => { c.beginPath(); c.moveTo(128 - 52 * k, 48 + 6 * (1 - k)); c.lineTo(128 + 52 * k, 48 + 6 * (1 - k)); c.lineTo(128 + 52 * k, 118);
          c.quadraticCurveTo(128 + 50 * k, 158 - 10 * (1 - k), 128, 178 - 12 * (1 - k)); c.quadraticCurveTo(128 - 50 * k, 158 - 10 * (1 - k), 128 - 52 * k, 118); c.closePath(); };
        g.fillStyle = '#9a6a12'; shield(g, 1.06); g.fill(); g.fillStyle = '#ffd24a'; shield(g, 1); g.fill();
        const sg = g.createLinearGradient(0, 56, 0, 170); sg.addColorStop(0, '#4f8cff'); sg.addColorStop(1, '#2a55cf'); g.fillStyle = sg; shield(g, 0.86); g.fill();
        ge.fillStyle = '#5a4000'; shield(ge, 1); ge.fill(); ge.fillStyle = '#000'; shield(ge, 0.86); ge.fill();
        const cx = 128, cy = 110;
        for (const c of [g, ge]) {   // wavy rays + the sun disc
          c.fillStyle = c === g ? '#ffc42e' : '#7a5500';
          c.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, rr = i & 1 ? 31 : 44 - (i & 2 ? 5 : 0); c.lineTo(cx + Math.sin(a) * rr, cy - Math.cos(a) * rr); } c.closePath(); c.fill();
          const sd = c.createRadialGradient(cx - 7, cy - 8, 4, cx, cy, 29); sd.addColorStop(0, c === g ? '#fff3a8' : '#8a6a10'); sd.addColorStop(1, c === g ? '#ffcf3a' : '#6a4c00');
          c.fillStyle = sd; c.beginPath(); c.arc(cx, cy, 28, 0, TAU); c.fill();
        }
        g.strokeStyle = '#d88a1c'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, 28, 0, TAU); g.stroke();
        g.fillStyle = 'rgba(255,120,130,0.55)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 16, cy + 6, 6, 4, 0, 0, TAU); g.fill(); }
        g.fillStyle = '#5a2f14'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 9, cy - 5, 3.4, 4.6, 0, 0, TAU); g.fill(); }
        g.fillStyle = '#ffffff'; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * 9 + 1.2, cy - 6.6, 1.4, 0, TAU); g.fill(); }
        g.strokeStyle = '#5a2f14'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy + 2, 10, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
        g.restore(); ge.restore();
      } else if (id === 'sekerpelerin') {   // (Round 6) candy: swirl lollipops and sprinkles on pink → lilac
        const pop = (x, y, rr, c1, c2, a0) => {
          g.strokeStyle = '#fff8fc'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y + rr * 0.8); g.lineTo(x + rr * 0.35, y + rr * 2.1); g.stroke();
          g.fillStyle = c1; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill();
          g.strokeStyle = c2; g.lineWidth = rr * 0.28; g.beginPath();
          for (let i = 0; i <= 60; i++) { const t = i / 60, a = a0 + t * 2.4 * TAU, q = rr * 0.86 * t; i ? g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : g.moveTo(x, y); }
          g.stroke();
          g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, rr - 1, 0, TAU); g.stroke();
          ge.fillStyle = mixCol(c1, '#000000', 0.55).getStyle(); ge.beginPath(); ge.arc(x, y, rr, 0, TAU); ge.fill();
        };
        const SP = ['#ff5a8a', '#ffe066', '#5ac8ff', '#7be07a', '#ffffff', '#b27bff'];
        for (let i = 0; i < 90; i++) {   // sprinkles
          const x = R() * S, y = 6 + R() * 210, a = R() * Math.PI;
          g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = SP[i % 6]; g.beginPath(); g.ellipse(0, 0, 5, 1.8, 0, 0, TAU); g.fill(); g.restore();
        }
        pop(128, 92, 34, '#ff78b8', '#ffffff', 0);
        for (const [x, y, rr, c1, c2, a] of [[48, 54, 17, '#8fdcff', '#ffffff', 1], [210, 58, 17, '#b58cff', '#ffffff', 2], [58, 168, 19, '#7fe3b6', '#ffffff', 3], [200, 166, 19, '#ffd46b', '#ff6fae', 4]]) pop(x, y, rr, c1, c2, a);
      } else if (id === 'panda') {   // (Round 6) panda: black paw prints on white → grey, a round panda face, bamboo leaves by the hem
        const paw = (x, y, sc, a) => {
          g.save(); g.translate(x, y); g.rotate(a); g.scale(sc, sc); g.fillStyle = 'rgba(40,40,48,0.9)';
          g.beginPath(); g.ellipse(0, 4, 8, 6.5, 0, 0, TAU); g.fill();
          for (let i = 0; i < 4; i++) { const b = (i - 1.5) * 0.62; g.beginPath(); g.ellipse(Math.sin(b) * 11, -4 - Math.cos(b) * 7, 3.2, 3.8, b, 0, TAU); g.fill(); }
          g.restore();
        };
        for (const [x, y, sc, a] of [[34, 30, 1, -0.3], [222, 36, 1, 0.4], [30, 118, 0.95, 0.2], [226, 124, 0.95, -0.25], [58, 196, 1, -0.5], [196, 200, 1, 0.5], [128, 196, 0.9, 0.05], [92, 22, 0.8, 0.15], [166, 22, 0.8, -0.15]]) paw(x, y, sc, a);
        const cx = 128, cy = 102;
        g.fillStyle = '#26262e'; for (const sd of [-1, 1]) { g.beginPath(); g.arc(cx + sd * 34, cy - 34, 17, 0, TAU); g.fill(); }
        g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx, cy, 50, 44, 0, 0, TAU); g.fill();
        g.strokeStyle = '#26262e'; g.lineWidth = 4; g.stroke();
        g.fillStyle = '#26262e'; for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(cx + sd * 19, cy - 3, 11, 15, sd * -0.5, 0, TAU); g.fill(); }
        g.fillStyle = '#ffffff'; for (const sd of [-1, 1]) { g.beginPath(); g.arc(cx + sd * 18, cy - 5, 4.5, 0, TAU); g.fill(); }
        g.fillStyle = '#26262e'; g.beginPath(); g.ellipse(cx, cy + 14, 7, 5, 0, 0, TAU); g.fill();
        g.strokeStyle = '#26262e'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.arc(cx - 5, cy + 19, 5, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke(); g.beginPath(); g.arc(cx + 5, cy + 19, 5, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
        g.fillStyle = 'rgba(255,130,160,0.6)'; for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(cx + sd * 33, cy + 14, 8, 5, 0, 0, TAU); g.fill(); }
        for (let i = 0; i < 9; i++) {   // bamboo leaves just above the green hem
          const x = 12 + i * 29 + R() * 6, y = 206 + R() * 8, a = -0.6 + R() * 1.2;
          for (const c of [g, ge]) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = c === g ? (i & 1 ? '#5fb454' : '#8fd66e') : '#10300c'; c.beginPath(); c.ellipse(0, 0, 13, 4.5, 0, 0, TAU); c.fill(); c.restore(); }
        }
      } else if (id === 'galaksi') {   // (Round 6) galaxy: a glowing spiral galaxy, stars and a ringed planet on violet → navy
        for (let i = 0; i < 70; i++) { const x = R() * S, y = R() * 220, c = R() < 0.3 ? '#ffe9a8' : '#ffffff', q = 0.6 + R() * 1.4; g.fillStyle = c; g.fillRect(x, y, q, q); ge.fillStyle = c; ge.fillRect(x, y, q * 0.8, q * 0.8); }
        const cx = 128, cy = 98;
        for (const c of [g, ge]) {
          const rg = c.createRadialGradient(cx, cy, 2, cx, cy, 70); rg.addColorStop(0, 'rgba(255,240,255,0.95)'); rg.addColorStop(0.25, 'rgba(255,140,230,0.55)'); rg.addColorStop(0.6, 'rgba(120,120,255,0.22)'); rg.addColorStop(1, 'rgba(60,40,160,0)');
          c.fillStyle = rg; c.beginPath(); c.ellipse(cx, cy, 72, 60, 0, 0, TAU); c.fill();
          for (const arm of [0, Math.PI]) for (let i = 0; i < 70; i++) {
            const t = i / 70, a = arm + t * 3.4, rr = 6 + t * 62, jx = (R() - 0.5) * 8 * t, jy = (R() - 0.5) * 8 * t;
            c.fillStyle = t < 0.45 ? '#ffd6f6' : i & 1 ? '#8fe6ff' : '#ff9ae6';
            c.beginPath(); c.arc(cx + Math.cos(a) * rr + jx, cy + Math.sin(a) * rr * 0.8 + jy, 3.4 * (1 - t * 0.6), 0, TAU); c.fill();
          }
        }
        for (let i = 0; i < 14; i++) { const x = 10 + R() * 236, y = 8 + R() * 205, rr = 3 + R() * 4.5, a = R(); if (Math.hypot(x - cx, (y - cy) * 1.2) < 80) continue; g.fillStyle = '#fff4c2'; star(g, x, y, rr, a); ge.fillStyle = '#fff0b0'; star(ge, x, y, rr, a); }
        const px = 58, py = 180;   // the ringed planet
        g.strokeStyle = '#ffd9a0'; g.lineWidth = 4; g.beginPath(); g.ellipse(px, py, 30, 9, -0.35, Math.PI, TAU); g.stroke();
        const pg = g.createRadialGradient(px - 6, py - 6, 2, px, py, 18); pg.addColorStop(0, '#ffd08a'); pg.addColorStop(1, '#ff7a45'); g.fillStyle = pg; g.beginPath(); g.arc(px, py, 17, 0, TAU); g.fill();
        g.strokeStyle = '#ffd9a0'; g.beginPath(); g.ellipse(px, py, 30, 9, -0.35, 0, Math.PI); g.stroke();
        ge.strokeStyle = '#7a4a20'; ge.lineWidth = 4; ge.beginPath(); ge.ellipse(px, py, 30, 9, -0.35, 0, TAU); ge.stroke();
        g.fillStyle = '#dfe8ff'; g.beginPath(); g.arc(206, 176, 9, 0, TAU); g.fill(); g.fillStyle = '#b9c6ee'; g.beginPath(); g.arc(203, 174, 2.4, 0, TAU); g.arc(209, 180, 1.8, 0, TAU); g.fill();   // a little moon
      } else {   // kirmizi: golden star emblem
        g.fillStyle = '#ffcf4a'; star(g, S / 2, S * 0.3, 26, 0); g.fillStyle = '#ffe79a'; star(g, S / 2, S * 0.3, 14, 0);
        ge.fillStyle = '#6a4a00'; star(ge, S / 2, S * 0.3, 26, 0);
      }
    }
    // trim along the bottom edge and the sides
    if (d.check) {   // checkered: gold scallops under two rows of gold / cream squares, one row down each side
      const q = S / 24, y0 = S * 0.875 - 2 * q;
      g.fillStyle = d.trim; g.fillRect(0, S * 0.875, S, S * 0.13); ge.fillStyle = '#302000'; ge.fillRect(0, S * 0.875, S, S * 0.13);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 24; i++) { g.fillStyle = (i + j) & 1 ? d.trim : d.check; g.fillRect(i * q, y0 + j * q, q + 0.5, q + 0.5); }
      for (let j = 0; j * q < y0; j++) { g.fillStyle = j & 1 ? d.trim : d.check; g.fillRect(0, j * q, 8, q + 0.5); g.fillRect(S - 8, j * q, 8, q + 0.5); }
      g.fillStyle = '#9a6a12'; g.fillRect(8, y0 - 2, S - 16, 2); g.fillRect(0, S * 0.875 - 1, S, 2);
      g.strokeStyle = '#b77d16'; g.lineWidth = 3; edgeLine(g); g.stroke();
    } else {
      g.strokeStyle = d.trim; g.lineWidth = 18; edgeLine(g); g.stroke();
      g.fillStyle = d.trim; g.fillRect(0, 0, 7, S); g.fillRect(S - 7, 0, 7, S);
      g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 2; g.save(); g.translate(0, -9); edgeLine(g); g.stroke(); g.restore();
    }
    if (d.trim === '#ffcf4a') { ge.strokeStyle = '#4a3200'; ge.lineWidth = 18; edgeLine(ge); ge.stroke(); }
    g.restore();
    const mk = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return keep(t); };
    return (CAPE_TEX[id] = { map: mk(cv), emissiveMap: mk(ev) });
  }
  const CAPE_LEN = 0.6;
  // Half-depth of the torso (shirt / shorts lathes, z-scaled) at bind height y and lateral offset x.
  function profR(P, y) {
    let r = 0;
    for (let i = 0; i + 1 < P.length; i++) {
      const a = P[i], b = P[i + 1];
      if ((y - a[1]) * (y - b[1]) <= 0 && a[1] !== b[1]) r = Math.max(r, lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])));
    }
    return r;
  }
  const backDepth = (x, y) => Math.max(0.8 * Math.sqrt(Math.max(0, sq(profR(SHIRT_P, y)) - x * x)), 0.82 * Math.sqrt(Math.max(0, sq(profR(SHORTS_P, y)) - x * x)));
  const CAPE_Y0 = 0.805, CAPE_Z0 = -0.01;   // cape slot in bind pose (chest bone 0.6 + 0.205, z −0.01)
  function capeGeo() {
    const NX = 16, NY = 18, pos = [], uv = [], idx = [];
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const u = i / NX, v = j / NY, a = (u - 0.5) * lerp(2.7, 1.5, Math.pow(v, 0.6)), R = lerp(0.158, 0.3, Math.pow(v, 0.7)), D = lerp(0.115, 0.06, v);
      const fold = 0.014 * Math.sin(u * Math.PI * 6) * sstep(0.1, 1, v);
      const x = Math.sin(a) * R, y = -v * CAPE_LEN;
      let z = -Math.cos(a) * D - 0.012 - v * 0.03 - fold;
      // stay clear of the back (shoulder blades, bottom of the shirt): clearance grows toward the hem, soft min
      const zb = -backDepth(x, CAPE_Y0 + y) - CAPE_Z0 - (0.022 + 0.03 * v), k = 0.02, hh = Math.max(k - Math.abs(z - zb), 0) / k;
      z = Math.min(z, zb) - hh * hh * k * 0.25;
      pos.push(x, y, z);
      uv.push(u, 1 - v);
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i; idx.push(a, a + NX + 1, a + 1, a + 1, a + NX + 1, a + NX + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.computeVertexNormals();
    const n = v3().fromBufferAttribute(g.attributes.normal, Math.floor(NY / 2) * (NX + 1) + NX / 2);
    if (n.z > 0) { const I = g.index.array; for (let t = 0; t < I.length; t += 3) { const x = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = x; } g.computeVertexNormals(); }
    return keep(g);
  }
  const CAPE_V = `
    float fzV = clamp(-transformed.y / ${CAPE_LEN.toFixed(3)}, 0.0, 1.2);
    float fzA = cpFlow * 0.95 * pow(fzV, 0.9) + 0.2 * fzV;
    float fzW = (sin(cpTime * (4.0 + 5.0 * cpFlow) - fzV * 5.5 + transformed.x * 7.0) - 1.0) * (0.3 + cpFlow) * 0.0225 * fzV;   // ripples only backward
    float fzY = transformed.y, fzZ = transformed.z, fzC = cos(fzA), fzS = sin(fzA);
    transformed.y = fzY * fzC - fzZ * fzS;
    transformed.z = fzY * fzS + fzZ * fzC + fzW;
    transformed.x += (cpSide * 0.14 + sin(cpTime * 6.0 - fzV * 4.0) * 0.012 * cpFlow) * fzV;`;
  const CAPE_N = `
    vec3 fzN = objectNormal; fzN = vec3(fzN.x, fzN.y * fzC - fzN.z * fzS, fzN.y * fzS + fzN.z * fzC);
    vNormal = normalize(normalMatrix * fzN);`;
  function capeUniforms() { return { cpFlow: { value: 0 }, cpSide: { value: 0 }, cpTime: TIME.u }; }
  function capePatch(m, U, withNormal, key) {
    return patchMat(m, { uniforms: U, vDecl: 'uniform float cpFlow, cpSide, cpTime;', vBegin: CAPE_V + (withNormal ? CAPE_N : ''), key: 'cape' + key });
  }
  function buildCape(id, r, own) {
    const g = new THREE.Group(), T = capeTex(id), U = capeUniforms();
    if (own) U.cpTime = { value: 0 };
    const t = tex('fabric') ? TEX.rep('fabric', 4, 4) : null;
    const m = stencil(stdMat({ map: T.map, emissiveMap: T.emissiveMap, emissive: 0xffffff, emissiveIntensity: id === 'kirmizi' ? (r >= 2 ? 0.6 : 0) : 0.7 + 0.35 * r,
      normalMap: t ? t.normalMap : null, normalScale: V2(0.6, 0.6), roughness: 0.8, side: THREE.DoubleSide, alphaTest: 0.5,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
    capePatch(m, U, true, 'm');
    patchMat(m, { fDecl: '', fOut: 'outgoingLight *= gl_FrontFacing ? 1.0 : 0.62;', key: 'capeIn' });
    if (r >= 2) rimify(m, rarCol(r), r === 3 ? 0.55 : 0.35, 2.4); else rimify(m, 0xffffff, 0.1);
    const mesh = new THREE.Mesh(capeGeo(), m);
    const dm = capePatch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: T.map, alphaTest: 0.5 }), U, false, 'd');
    mesh.customDepthMaterial = dm; mesh.name = 'fzCape';
    mesh.fzXrayPatch = mm => capePatch(mm, U, true, 'x');
    if (!own) { keep(m); keep(dm); }
    g.add(mesh);
    const clasp = new THREE.Mesh(geoC('clasp', () => kitGeo(k => {
      k.add(G.sphere(16), 0xffffff, [0, -0.004, 0.108], 0, [0.024, 0.024, 0.014]);
      for (const s of [-1, 1]) k.seg([s * 0.152, 0.002, -0.03], [s * 0.03, 0.0, 0.1], 0.006, 0xffffff, 0.006, 8);
    })), goldM(r));
    clasp.userData.noShadow = true; clasp.userData.noXray = true; g.add(clasp);
    g.fzCapeU = U; g.fzDepth = dm;
    return g;
  }

  // ── Item templates (for ground display, thumbnails) ──
  const TPL = {};
  // Dev Ev: dışarıdan kaydedilen eşyalar (src/04_esyalar.js → ITEMS.register). CUSTOM['slot:id'] = { def, build?, reuse? }
  const CUSTOM = {}, CAPE_PAINT = {};
  function buildItem(slot, id, r, own) {
    const cu = CUSTOM[slot + ':' + id];
    if (cu && cu.reuse) id = cu.reuse;   // eski bir modeli yeni adla kullan
    let o = null;
    if (cu && cu.build) { try { o = cu.build(r, own, ITEM_KIT); } catch (e) { console.warn('ITEMS build ' + slot + ':' + id, e); o = null; } }
    if (o && slot === 'cape' && !o.fzCapeU) o = null;
    if (!o) o = slot === 'weapon' ? buildSword(id, r) : slot === 'hat' ? buildHat(id, r) : buildCape(id, r, own);
    o.traverse(m => {
      if (!m.isMesh) return;
      // only parts big enough to make a visible shadow cast one (gems, small stars, the cape clasp don't)
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      const rad = m.geometry.boundingSphere.radius * Math.max(m.scale.x, m.scale.y, m.scale.z);
      m.castShadow = rad > 0.07 && !m.userData.noShadow; m.receiveShadow = false;
    });
    o.userData.slot = slot; o.userData.id = id; o.userData.rarity = r;
    return o;
  }
  const tplKey = (slot, id, r) => slot + ':' + id + ':' + r;
  const template = (slot, id, r) => { const k = tplKey(slot, id, r); return TPL[k] || (TPL[k] = buildItem(slot, id, r, false)); };

  // ── X-ray silhouette (stencil technique) ──
  // Opaque objects are sorted by material before depth, so Feza draws after the level (renderOrder) — otherwise he would
  // mark the stencil before the walls in front of him have written their depth. The body + hair use ONE low-poly skinned
  // stand-in; each equipment piece gets ONE merged twin (the cape cloth its own, it bends in the vertex shader).
  const HERO_ORDER = 5;
  let XRAY = null;
  function xrayMat(patch) {
    const m = new THREE.MeshLambertMaterial({ color: 0x8fd0ff, transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
    m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.NotEqualStencilFunc;
    m.stencilZPass = THREE.ReplaceStencilOp; m.stencilFail = THREE.KeepStencilOp; m.stencilZFail = THREE.KeepStencilOp;
    if (patch) patch(m);
    // Two-tone so it reads on ANY occluder: a deep royal-blue fill (lighter towards the top) stands out on bright / turquoise
    // things (Kral Jöle, lava, leaves), a cream rim that gently breathes stands out on dark ones (cave, basalt, castle walls).
    patchMat(m, { uniforms: { fzXT: TIME.u }, fDecl: 'uniform float fzXT;', fOut: `float fzX = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      float fzRim = smoothstep(0.3, 0.8, fzX * fzX * (3.0 - 2.0 * fzX));
      vec3 fzFill = mix(vec3(0.02, 0.05, 0.42), vec3(0.08, 0.2, 0.95), clamp(normal.y * 0.55 + 0.5, 0.0, 1.0));
      outgoingLight = mix(fzFill, vec3(1.0, 0.94, 0.78) * (0.95 + 0.2 * sin(fzXT * 4.5)), fzRim);
      diffuseColor.a = mix(0.72, 0.97, fzRim);`, key: 'xray' });
    return keep(m);
  }
  const xrayBase = () => XRAY || (XRAY = xrayMat(null));
  function xrayTwin(geo, mat, parent) {
    const t = new THREE.Mesh(geo, mat);
    t.renderOrder = 20; t.frustumCulled = false; t.castShadow = false; t.userData.xrayTwin = true;
    parent.add(t); return t;
  }
  // All meshes of an item (minus the cape cloth and flagged parts) merged into one position+normal geometry in item space.
  const XGEO = {};
  function mergedXrayGeo(obj, key) {
    if (XGEO[key]) return XGEO[key];
    const parts = [];
    obj.traverse(o => { if (o.isMesh && !o.userData.xrayTwin && !o.userData.noXray && o.name !== 'fzCape') parts.push(o); });
    let nv = 0, ni = 0;
    for (const o of parts) { const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    const m4 = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = v3();
    let vo = 0, io = 0;
    for (const o of parts) {
      o.updateMatrix(); m4.copy(o.matrix);
      for (let p = o.parent; p && p !== obj; p = p.parent) { p.updateMatrix(); m4.premultiply(p.matrix); }
      nm.getNormalMatrix(m4);
      const g = o.geometry, P = g.attributes.position, N = g.attributes.normal;
      for (let i = 0; i < P.count; i++) {
        const k = (vo + i) * 3;
        v.fromBufferAttribute(P, i).applyMatrix4(m4); pos[k] = v.x; pos[k + 1] = v.y; pos[k + 2] = v.z;
        if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[k] = v.x; nor[k + 1] = v.y; nor[k + 2] = v.z; }
      }
      if (g.index) { const I = g.index; for (let i = 0; i < I.count; i++) idx[io + i] = I.getX(i) + vo; io += I.count; }
      else { for (let i = 0; i < P.count; i++) idx[io + i] = vo + i; io += P.count; }
      vo += P.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setIndex(new THREE.BufferAttribute(idx, 1)); out.computeBoundingSphere();
    return (XGEO[key] = keep(out));
  }
  // capePatch: the cape's own vertex bend (clones of templates lose it, so it can be passed in)
  function addXrayItem(obj, key, capePatch, capeHolder) {
    if (obj.userData.xrayDone) return;
    obj.userData.xrayDone = true;
    let cape = null;
    obj.traverse(o => { if (o.isMesh && o.name === 'fzCape') cape = o; });
    if (cape) {
      const patch = capePatch || cape.fzXrayPatch, holder = capeHolder || cape;
      if (patch) xrayTwin(cape.geometry, holder.fzXrayM || (holder.fzXrayM = xrayMat(patch)), cape);
    }
    const g = mergedXrayGeo(obj, key);
    if (g.attributes.position.count) xrayTwin(g, xrayBase(), obj);
  }

  // ── Offscreen renderer for thumbnails and portraits ──
  // The mini scene mirrors the main scene's light counts (and fog type) so the same shader programs are reused — no compile
  // hitch when the bag opens. Output goes into an sRGB render target, i.e. it is encoded like the screen.
  const OFF = { rt: null, scene: null, cam: null, buf: null, cv: null, tc: null, pc: null, sig: '', busy: false };
  function offSetup() {
    if (!OFF.rt) {
      OFF.rt = new THREE.WebGLRenderTarget(256, 256, { samples: 4, colorSpace: THREE.SRGBColorSpace, depthBuffer: true });
      OFF.scene = new THREE.Scene(); OFF.cam = new THREE.PerspectiveCamera(28, 1, 0.05, 20);
      OFF.buf = new Uint8Array(256 * 256 * 4); OFF.cv = canvasEl(256, 256);
      OFF.lights = new THREE.Group(); OFF.scene.add(OFF.lights);
    }
    let p = 0, d = 0, ds = 0, h = 0, s = 0;
    scene.traverseVisible(o => { if (!o.isLight) return; if (o.isPointLight) p++; else if (o.isDirectionalLight) { d++; if (o.castShadow) ds++; } else if (o.isHemisphereLight) h++; else if (o.isSpotLight) s++; });
    const sig = [p, d, ds, h, s].join(',');
    if (sig !== OFF.sig) {
      OFF.sig = sig;
      for (const l of OFF.lights.children.slice()) { OFF.lights.remove(l); if (l.dispose) l.dispose(); }
      const add = l => { OFF.lights.add(l); return l; };
      const hemi = add(new THREE.HemisphereLight(0xeaf4ff, 0x8a6a55, h ? 1.1 : 0)); hemi.visible = h > 0;
      // Shadowed lights stay shadowed (same shader programs as the game), but their shadow map is drawn only ONCE, now, while
      // the mini scene is still empty, so it stays blank. Hero and item meshes don't receive shadows anyway (same pictures),
      // but a shadow pass per card/portrait used to compile depth shaders mid-game (three.js picks the shared depth shader
      // by draw order; cape cards lost their custom one in clone()) and cost an extra pass.
      let shadowed = 0;
      for (let i = 0; i < d; i++) {
        const k = add(new THREE.DirectionalLight(0xfff2de, i === 0 ? 2.6 : 0)); k.position.set(-1.6, 3, 2.6); k.target.position.set(0, 0, 0); OFF.lights.add(k.target);
        if (i < ds) { k.castShadow = true; k.shadow.mapSize.set(16, 16); k.shadow.autoUpdate = false; k.shadow.needsUpdate = true; shadowed++; }
      }
      for (let i = 0; i < p; i++) { const l = add(new THREE.PointLight(0xbfe2ff, i === 0 ? 3.5 : 0, 8, 1.5)); l.position.set(1.8, 1.5, -1.6); }
      for (let i = 0; i < s; i++) add(new THREE.SpotLight(0xffffff, 0));
      if (!d) { const k = add(new THREE.DirectionalLight(0xfff2de, 2.6)); k.position.set(-1.6, 3, 2.6); }
      if (!p) { const l = add(new THREE.PointLight(0xbfe2ff, 3.5, 8, 1.5)); l.position.set(1.8, 1.5, -1.6); }
      if (shadowed) {
        const prevRT = renderer.getRenderTarget();
        renderer.setRenderTarget(OFF.rt);
        const sm = renderer.shadowMap, au = sm.autoUpdate; sm.autoUpdate = true;
        try { renderer.render(OFF.scene, OFF.cam); } finally { sm.autoUpdate = au; renderer.setRenderTarget(prevRT); }
      }
    }
    OFF.scene.fog = scene.fog ? (scene.fog.isFogExp2 ? new THREE.FogExp2(0, 0) : new THREE.Fog(0, 1e4, 2e4)) : null;
    OFF.scene.environment = scene.environment; OFF.scene.environmentIntensity = 1;
  }
  if (typeof CTX_HOOKS !== 'undefined') CTX_HOOKS.push(() => { OFF.sig = ''; rbLost(); });   // WebGL context restored: rebuild the lights + blank shadow map
  // Render obj (already placed in OFF.scene) framed on the sphere (c, rad) viewed from dir into OFF.rt (no read-back yet).
  function offDraw(c, rad, dir, fov) {
    const cam = OFF.cam; cam.fov = fov || 28; cam.updateProjectionMatrix();
    const dist = rad / Math.sin(cam.fov * Math.PI / 360);
    cam.position.copy(c).addScaledVector(dir.clone().normalize(), dist); cam.near = dist * 0.3; cam.far = dist * 3; cam.updateProjectionMatrix(); cam.lookAt(c);
    // keep the key light relative to the camera
    for (const l of OFF.lights.children) if (l.isDirectionalLight && l.intensity > 0) { l.position.copy(c).add(v3(-1.4, 2.6, 1.2).applyQuaternion(cam.quaternion)); l.target.position.copy(c); l.target.updateMatrixWorld(); }
      else if (l.isPointLight && l.intensity > 0) l.position.copy(c).add(v3(1.3, 0.9, -1.5).applyQuaternion(cam.quaternion).multiplyScalar(rad * 2.2));
    const prevRT = renderer.getRenderTarget(), prevCol = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha(), prevBg = OFF.scene.background;
    renderer.setRenderTarget(OFF.rt); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, true);
    OFF.busy = true;
    try { renderer.render(OFF.scene, cam); } finally { OFF.busy = false; renderer.setRenderTarget(prevRT); renderer.setClearColor(prevCol, prevA); OFF.scene.background = prevBg; }
  }
  // OFF.rt pixels (bottom-up rows, premultiplied alpha) → OFF.cv (256², top-down, straight alpha)
  function offDecode(B) {
    const g = OFF.cv.getContext('2d'), id = g.createImageData(256, 256), D = id.data;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const s = ((255 - y) * 256 + x) * 4, d = (y * 256 + x) * 4, a = B[s + 3];
      const k = a > 0 && a < 255 ? 255 / a : 1;
      D[d] = Math.min(255, B[s] * k); D[d + 1] = Math.min(255, B[s + 1] * k); D[d + 2] = Math.min(255, B[s + 2] * k); D[d + 3] = a;
    }
    g.putImageData(id, 0, 0);
    return OFF.cv;
  }
  // Synchronous read-back (waits for the GPU to finish everything so far): direct ITEMS.thumb / FEZA.portrait calls, prebake.
  function offRead() { renderer.readRenderTargetPixels(OFF.rt, 0, 0, 256, 256, OFF.buf); return offDecode(OFF.buf); }
  // A picture = { draw() → renders it into OFF.rt, finish(canvas) → composes + caches its dataURL }. picNow does both now.
  function picNow(pic, what) {
    if (!pic || renderer.getContext().isContextLost()) return null;   // (a lost context would give a blank picture)
    try { pic.draw(); return pic.finish(offRead()); } catch (e) { console.warn(what, e); return null; }
  }

  // ── Asynchronous read-back for the background pictures (see BAKE below) ──
  // A synchronous readRenderTargetPixels waits until the GPU has finished the whole frame so far (on the iPad: often most of a
  // frame), and the bake used to do that every other frame in the first seconds of play. Instead the pixels are copied into a
  // pixel-pack buffer with a fence behind them; the fence is looked at once per drawn frame (no waiting) and the picture is
  // finished (decode + compose + PNG) in a later frame, when the copy is long done. One picture in flight at a time. Same
  // GL calls as three's renderer.readRenderTargetPixelsAsync, but polled from the game loop instead of 250 timer calls per
  // second, and given up after ~1.5 s (then that picture is made the old synchronous way; after 2 misses always).
  const RB = { pic: null, job: null, pbo: null, sync: null, at: 0, fails: 0, off: false };
  function rbStart(pic, job) {
    const gl = renderer.getContext(), P = renderer.properties.get(OFF.rt), fb = P && P.__webglFramebuffer;
    if (RB.off || RB.pic || !fb || !renderer.capabilities.isWebGL2 || typeof gl.fenceSync !== 'function' || gl.isContextLost()) return false;
    const pbo = gl.createBuffer(); if (!pbo) return false;
    renderer.state.bindFramebuffer(gl.FRAMEBUFFER, fb);
    try {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, OFF.buf.byteLength, gl.STREAM_READ);
      gl.readPixels(0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    } finally {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      renderer.setRenderTarget(renderer.getRenderTarget(), renderer.getActiveCubeFace(), renderer.getActiveMipmapLevel());   // three's framebuffer again
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) { gl.deleteBuffer(pbo); return false; }
    gl.flush();
    Object.assign(RB, { pic, job, pbo, sync, at: BAKE.drawn });
    return true;
  }
  // Stop waiting for the picture in flight; its job goes back to the front of the queue. miss: the read-back did not come
  // back, so that picture is made synchronously next time (and after 2 misses in a row the bake stays synchronous).
  function rbDrop(miss) {
    const j = RB.job, gl = renderer.getContext();
    if (!gl.isContextLost()) { if (RB.sync) gl.deleteSync(RB.sync); if (RB.pbo) gl.deleteBuffer(RB.pbo); }
    RB.pic = RB.job = RB.sync = RB.pbo = null;
    if (miss && ++RB.fails >= 2) RB.off = true;
    if (j) { if (miss) j.sync = true; if (!BAKE.keys.has(j.k)) { BAKE.keys.add(j.k); BAKE.q.unshift(j); } }
  }
  function rbLost() { RB.sync = RB.pbo = null; rbDrop(false); }   // context restored: the old GL objects are gone with the old context
  // → 0 still on its way, 1 ready to finish, -1 given up (job re-queued)
  function rbPoll() {
    const gl = renderer.getContext();
    if (gl.isContextLost()) { rbDrop(false); return -1; }
    const s = gl.clientWaitSync(RB.sync, 0, 0);
    if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED) return 1;
    if (s === gl.WAIT_FAILED || BAKE.drawn - RB.at > 90) { rbDrop(true); return -1; }
    return 0;
  }
  function rbFinish() {
    const gl = renderer.getContext(), pic = RB.pic;
    try {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, RB.pbo);
      try { gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, OFF.buf); } finally { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); }
      const B = OFF.buf; let ink = false;
      for (let i = 3; i < B.length; i += 4) if (B[i]) { ink = true; break; }
      if (!ink) {   // an empty picture came back (a driver quirk?): never cache a blank card — synchronous from now on
        console.warn('FEZA bake: empty asynchronous read-back, using synchronous ones'); RB.off = true; rbDrop(true); return;
      }
      RB.job = null; rbDrop(false); RB.fails = 0;
      pic.finish(offDecode(B));
    } catch (e) { console.warn('FEZA bake read', e); if (RB.pic) rbDrop(true); }
  }

  // ── Pose channels ──
  const CHN = ['bX', 'bY', 'bZ', 'bRX', 'bRY', 'bRZ', 'hRX', 'hRY', 'hRZ', 'cRX', 'cRY', 'cRZ', 'kRX', 'kRY', 'kRZ',
    'aLX', 'aLY', 'aLZ', 'fL', 'fLZ', 'aRX', 'aRY', 'aRZ', 'fR', 'fRZ', 'wX', 'wY', 'wZ', 'tLX', 'tLZ', 'sL', 'tRX', 'tRZ', 'sR'];
  const C = {}; CHN.forEach((n, i) => { C[n] = i; });
  const NCH = CHN.length;
  const LEGS = [C.tLX, C.tLZ, C.sL, C.tRX, C.tRZ, C.sR];
  const BASE = new Float32Array(NCH);
  Object.entries({ cRX: 0.02, kRX: -0.3, kRZ: 0.07, aLX: 0.06, aLZ: 0.17, fL: -0.3, aRX: -0.15, aRY: 0.25, aRZ: -0.2, fR: -0.95,
    wX: 2.8, wY: 0, wZ: 0.3, tLZ: 0.035, sL: 0.03, tRZ: -0.035, sR: 0.03 }).forEach(([k, v]) => { BASE[C[k]] = v; });
  const K = o => { const a = {}; for (const k in o) a[C[k]] = o[k]; return a; };
  // Horizontal slash keyframes: B = wind-up, C = end of the strike, D = follow-through. dir 1 sweeps right → left.
  const SLASH = {
    1: {
      B: K({ cRY: -0.7, hRY: -0.25, bRX: -0.05, bY: -0.035, aRX: -1.15, aRY: -1.9, aRZ: 0, fR: -0.15, fRZ: 0.35, wX: 2.78, wY: 0, wZ: 0.2, aLX: -0.6, aLY: 0.55, aLZ: 0.3, fL: -1.0, kRY: 0.35, kRX: -0.2, tLX: -0.35, sL: 0.3, tRX: 0.25, sR: 0.35 }),
      C: K({ cRY: 0.62, hRY: 0.25, bRX: 0.14, bZ: 0.07, bY: -0.02, aRX: -1.22, aRY: 0.8, aRZ: 0, fR: -0.05, fRZ: -0.1, wX: 2.82, wY: 0, wZ: -0.15, aLX: 0.55, aLY: -0.3, aLZ: 0.35, fL: -0.6, kRY: -0.3, kRX: -0.18, tLX: -0.42, sL: 0.25, tRX: 0.32, sR: 0.3 }),
      D: K({ cRY: 0.74, hRY: 0.3, bRX: 0.1, bZ: 0.06, bY: -0.02, aRX: -1.18, aRY: 1.05, aRZ: 0, fR: -0.2, fRZ: -0.35, wX: 2.78, wY: 0, wZ: -0.3, aLX: 0.45, aLY: -0.3, aLZ: 0.3, fL: -0.6, kRY: -0.35, kRX: -0.18, tLX: -0.42, sL: 0.25, tRX: 0.32, sR: 0.3 }),
    },
    '-1': {
      B: K({ cRY: 0.65, hRY: 0.22, bRX: -0.04, bY: -0.035, aRX: -1.15, aRY: 0.7, aRZ: 0, fR: -0.15, fRZ: 1.1, wX: 2.78, wY: 0, wZ: 0.35, aLX: 0.35, aLY: -0.3, aLZ: 0.35, fL: -0.7, kRY: -0.3, kRX: -0.2, tLX: -0.3, sL: 0.3, tRX: 0.25, sR: 0.3 }),
      C: K({ cRY: -0.55, hRY: -0.22, bRX: 0.14, bZ: 0.07, bY: -0.02, aRX: -1.22, aRY: -1.55, aRZ: 0, fR: -0.05, fRZ: 0.1, wX: 2.82, wY: 0, wZ: 0.15, aLX: -0.4, aLY: 0.4, aLZ: 0.3, fL: -0.9, kRY: 0.28, kRX: -0.18, tLX: -0.4, sL: 0.25, tRX: 0.32, sR: 0.3 }),
      D: K({ cRY: -0.66, hRY: -0.26, bRX: 0.1, bZ: 0.06, bY: -0.02, aRX: -1.18, aRY: -1.85, aRZ: 0, fR: -0.2, fRZ: 0.3, wX: 2.78, wY: 0, wZ: 0.3, aLX: -0.35, aLY: 0.4, aLZ: 0.3, fL: -0.9, kRY: 0.32, kRX: -0.18, tLX: -0.4, sL: 0.25, tRX: 0.32, sR: 0.3 }),
    },
  };
  // Dev Ev: serinin 3. vuruşu — iki elle yukarı kaldırıp zıplar, yukarıdan aşağı indirir (yere dalga)
  const OVERHEAD = {
    B: K({ bY: -0.06, bRX: -0.16, cRX: -0.1, cRY: 0, hRY: 0, kRX: -0.25, kRY: 0, aRX: -2.95, aRY: -0.2, aRZ: 0.12, fR: -0.35, fRZ: 0, aLX: -2.85, aLY: 0.2, aLZ: -0.1, fL: -0.45,
      wX: 2.9, wY: 0, wZ: 0, tLX: -0.35, tRX: -0.35, sL: 0.75, sR: 0.75, tLZ: 0.08, tRZ: -0.08 }),
    C: K({ bY: 0.04, bZ: 0.12, bRX: 0.34, cRX: 0.12, cRY: 0, hRY: 0, kRX: 0.05, kRY: 0, aRX: -0.75, aRY: -0.25, aRZ: 0.1, fR: -0.15, fRZ: 0, aLX: -0.8, aLY: 0.25, aLZ: -0.1, fL: -0.25,
      wX: 2.75, wY: 0, wZ: 0, tLX: -0.55, tRX: 0.25, sL: 0.55, sR: 0.45, tLZ: 0.1, tRZ: -0.1 }),
    D: K({ bY: -0.05, bZ: 0.1, bRX: 0.3, cRX: 0.1, cRY: 0, hRY: 0, kRX: 0.0, kRY: 0, aRX: -0.7, aRY: -0.25, aRZ: 0.1, fR: -0.2, fRZ: 0, aLX: -0.75, aLY: 0.25, aLZ: -0.1, fL: -0.3,
      wX: 2.7, wY: 0, wZ: 0, tLX: -0.7, tRX: 0.3, sL: 0.9, sR: 0.6, tLZ: 0.12, tRZ: -0.12 }),
  };
  // döndürerek savrulan silahlar (oklava, kepçe…): elde fırıl fırıl döner
  const SPIN_W = { oklava: 1, kepce: 1, pastakurek: 1, gokkusagiseker: 1 };
  // uzun beklemede Feza'nın kendi kendine yaptığı tatlı şeyler (FIDGETS'ten sonra, idleT > 9 s)
  const HAPPY = ['wavePiril', 'hops', 'yawn', 'swordShow'];   // (Pırıl) Pırıl'a el sallama, sevinç zıplaması, esneme, kılıç gösterisi
  const CAST = {   // gather → both hands thrust forward, the sword pointed at the target like a magic wand
    G: K({ aLX: 0.45, aRX: 0.35, aLY: 0, aRY: 0, aLZ: 0.45, aRZ: -0.45, fL: -1.4, fR: -1.5, fLZ: 0, fRZ: 0, bY: -0.045, bRX: -0.1, kRX: -0.2, cRX: -0.06, wX: 2.2, wZ: 0 }),
    T: K({ aLX: -1.5, aLY: -0.5, aLZ: 0.05, aRX: -1.55, aRY: 0.12, aRZ: -0.05, fL: -0.2, fR: -0.06, fLZ: 0, fRZ: 0, bRX: 0.15, bZ: 0.05, bY: 0, kRX: -0.22, cRX: 0.06, wX: 3.05, wZ: 0, tLX: -0.3, sL: 0.2, tRX: 0.2, sR: 0.1 }),
  };
  const SPIN = K({ aLX: -1.5, aLY: 1.5, aLZ: 0, fL: -0.15, aRX: -1.5, aRY: -1.5, aRZ: 0, fR: -0.06, wX: 3.05, wY: 0, wZ: 0, bRX: -0.04, tLZ: 0.2, tRZ: -0.2, sL: 0.25, sR: 0.25, tLX: -0.1, tRX: -0.1, kRX: -0.1, cRY: 0, hRY: 0, cRX: 0 });
  const CHEER = K({ aLX: -2.75, aLZ: 0.38, aLY: 0, fL: -0.35, aRX: -2.8, aRZ: -0.32, aRY: 0, fR: -0.25, wX: 3.0, wY: 0, wZ: 0, kRX: -0.28, cRX: -0.08, kRZ: 0.0 });
  const SLEEP = { bRZ: Math.PI / 2, bRX: -0.35, bY: 0.2, bX: 0.62, bZ: 0,
    P: K({ cRX: 0.12, cRY: 0, kRX: 0.2, kRY: 0.3, kRZ: 0.22, aLX: -1.9, aLY: 0.1, aLZ: 0.1, fL: -1.9, aRX: -1.35, aRY: 0.1, aRZ: 0.25, fR: -0.35, wX: 2.9, wY: 0, wZ: -0.7,
      tLX: -1.15, tLZ: 0.05, sL: 1.5, tRX: -0.75, tRZ: -0.02, sR: 1.2, hRX: 0.1 }) };
  const FIDGETS = ['look', 'bounce', 'sword', 'wave', 'stretch', 'scratch'];
  const LEGSET = new Uint8Array(NCH); for (const i of LEGS) LEGSET[i] = 1;
  function lerpInto(P, Q, w, legW) {
    const lw = legW === undefined ? w : legW;
    if (w <= 0 && lw <= 0) return;
    for (let i = 0; i < NCH; i++) P[i] += (Q[i] - P[i]) * (LEGSET[i] ? lw : w);
  }
  function keysBetween(out, base, A, B, t) { for (let i = 0; i < NCH; i++) { const a = A[i] ?? base[i], b = B[i] ?? base[i]; out[i] = a + (b - a) * t; } }

  let SPARK = null;
  function sparkTex() {
    if (SPARK) return SPARK;
    const S = 64, cv = canvasEl(S, S), g = cv.getContext('2d'), c = S / 2;
    const gr = g.createRadialGradient(c, c, 0, c, c, c); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i & 1 ? 4 : 30; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } g.closePath(); g.fill();
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return (SPARK = keep(t));
  }
  // ── Dev Ev: KOSTÜMLER (Aytuğ Hala'nın gardırobu) — eşyalardan ayrı katman; kemiklere takılan parçalar ──
  // id → { ad, artı (küçük yetenek), bonus {hp, dmg, armor, speed} (GAME.recalcStats okur), hat: başlığı var mı (eşya şapkasını gizler),
  // cape: pelerini var mı / sırt dolu mu (eşya pelerinini gizler) }
  // (Pırıl) Gardırop kostümleri. Sıra önemli: 07_game her ejderha ışığında sıradakini açar (1 ejderha … 5 bulut prensi);
  // pijama 6.: yeni oyunda açık gelir (CORE). shirt: KOST_SHIRT deseni, pants: eşofman rengi; hat / cape: eşya şapkasını / pelerinini gizler.
  // (Fener) 10 bölüm = 10 kostüm, bölüm sırasıyla (sıra önemli: sıradaki kostüm bölüm bitince açılır). taban: parçaları (başlık, aksesuar,
  // pelerin) hangi mevcut kostümden aldığı; shirt: tişört deseni (KOST_SHIRT), pants: eşofman rengi. pijama: açık gelir (sondan bir önce değil, en sonda).
  const COSTUMES = {
    gunluk: { ad: 'Günlük Feza', arti: 'Kendi çizgili tişörtü', bonus: {} },
    mantarkasifi: { ad: 'Mantar Kaşifi Feza', arti: 'Biraz daha hızlı', bonus: { speed: 0.06 }, taban: 'colgezgini', hat: true, shirt: true, pants: 0x7a5a3c, bolum: 1 },
    denizkasifi: { ad: 'Deniz Kaşifi Feza', arti: 'Biraz daha dayanıklı', bonus: { armor: 8 }, hat: true, shirt: true, pants: 0x34508a, bolum: 2 },
    ormankorucusu: { ad: 'Orman Korucusu Feza', arti: 'Biraz daha fazla can', bonus: { hp: 0.08 }, taban: 'colgezgini', hat: true, shirt: true, pants: 0x4a6a3a, bolum: 3 },
    degirmenci: { ad: 'Değirmenci Feza', arti: 'Biraz daha güçlü vuruş', bonus: { dmg: 0.07 }, taban: 'saatci', hat: false, shirt: true, pants: 0x8a6a48, bolum: 4 },
    madenci: { ad: 'Madenci Feza', arti: 'Biraz daha dayanıklı', bonus: { armor: 6, speed: 0.03 }, taban: 'saatci', hat: false, shirt: true, pants: 0x4a4e5a, bolum: 5 },
    yildizbekcisi: { ad: 'Yıldız Bekçisi Feza', arti: 'Hafif adımlar, biraz koruma', bonus: { speed: 0.05, armor: 4 }, taban: 'bulutprensi', hat: true, cape: true, shirt: true, pants: 0x2c3a78, bolum: 6 },
    atesgezgini: { ad: 'Ateş Gezgini Feza', arti: 'Biraz daha hızlı', bonus: { speed: 0.1 }, taban: 'colgezgini', hat: true, shirt: true, pants: 0x5a3a30, bolum: 7 },
    sehirnobetcisi: { ad: 'Şehir Nöbetçisi Feza', arti: 'Biraz daha dayanıklı', bonus: { armor: 8 }, taban: 'denizkasifi', hat: true, shirt: true, pants: 0x5a6a88, bolum: 8 },
    ejderha: { ad: 'Ejderha Dostu Feza', arti: 'Biraz daha fazla can', bonus: { hp: 0.12 }, hat: true, cape: true, shirt: true, pants: 0xe8806a, bolum: 9 },
    fenerbekcisi: { ad: 'Fener Bekçisi Feza', arti: 'Biraz her şey', bonus: { hp: 0.05, dmg: 0.04, speed: 0.04 }, taban: 'bulutprensi', hat: true, cape: true, shirt: true, pants: 0x3a3a52, bolum: 10 },
    pijama: { ad: 'Pijamalı Feza', arti: 'Tatlı rüyalar, biraz can', bonus: { hp: 0.06 }, hat: true, shirt: true, pants: 0x8fb0f0 },
  };
  const BONE_AT = { hips: [0, 0.47, 0], chest: [0, 0.6, 0], head: [0, 0.84, 0], armL: [0.175, 0.76, -0.005], armR: [-0.175, 0.76, -0.005],
    foreL: [0.175, 0.605, -0.005], foreR: [-0.175, 0.605, -0.005] };
  // gövde yüzeyi (bağlama duruşu): tişört / eşofman belinin önü-arkası
  const torsoR = y => y >= 0.44 ? profR(SHIRT_P, y) : profR(SHORTS_P, y);
  const torsoZ = (x, y) => (y >= 0.44 ? 0.8 : 0.82) * Math.sqrt(Math.max(0, sq(torsoR(y)) - x * x));
  // gövdeye oturan plaka (önlük, zırh): u → x (genişlik w(v)), v → y; side +1 ön, −1 arka; lift = yüzeyden uzaklık
  function bodyPlate(y0, y1, wf, lift, side, nu = 16, nv = 14, bend = 0) {
    return paramGeo((u, v, o) => {
      const y = lerp(y0, y1, v), w = wf(v), x = (u * 2 - 1) * w;
      const z = torsoZ(x * 0.97, y) + lift + bend * (1 - sq(u * 2 - 1));
      o.set(x, y, side * z);
    }, nu, nv, v3(0, (y0 + y1) / 2, -side * 0.4), false);
  }
  const ink = c => new THREE.Color(c);
  // maske: göz çevresinde yüze oturan halkalar (yüz koordinatı q = (th·cos ph, ph); göz merkezleri ±0,252, −0,11)
  function maskGeo() {
    const parts = [], n = v3();
    for (const sd of [-1, 1]) {
      const ec = [0.252 * sd, -0.11], er = [0.138, 0.158];
      parts.push(paramGeo((u, v, o) => {
        const a = u * TAU, ca = Math.cos(a), sa = Math.sin(a), out = Math.max(0, ca * sd);
        const k = lerp(1.1, 1.95 + 0.6 * Math.pow(out, 3) * sstep(-0.2, 0.6, sa + 0.3), v);
        const qx = ec[0] + ca * er[0] * k, qy = ec[1] + sa * er[1] * k * (sa > 0 ? 0.95 : 0.8);
        const ph = qy, th = qx / Math.max(0.3, Math.cos(ph));
        headSurf(th, ph, o); headNormal(th, ph, n); o.addScaledVector(n, 0.007 + 0.004 * Math.sin(v * Math.PI));
      }, 40, 4, HC, true));
    }
    return concat(parts);
  }
  const kitC = (key, f) => geoC('kost:' + key, () => kitGeo(f));
  function costumeParts(cid) {
    const id = (COSTUMES[cid] && COSTUMES[cid].taban) || cid;   // (Fener) yeni kostümler mevcut modellerin renk/aksesuar farkı
    // → { bones: { boneName: [Mesh…] }, hat: Object3D (baş merkezi, başlık), hatIn, cape: capeId }
    // (Pırıl) Gövde rengi COSTUMES[id].shirt / .pants ile (setCostume tişört/eşofman malzemesini değiştirir); burada eklenen parçalar.
    const out = { bones: {}, hat: null, hatIn: null, cape: null };
    const add = (bone, geo, m) => { const mesh = new THREE.Mesh(geo, m); const b = BONE_AT[bone]; mesh.position.set(-b[0], -b[1], -b[2]); (out.bones[bone] || (out.bones[bone] = [])).push(mesh); return mesh; };
    const cloth = (key, o) => vcM('kostK:' + key, Object.assign({ roughness: 0.85, side: THREE.DoubleSide }, o || {}));
    const soft = key => mat('kostSoft:' + key, () => rimify(vcMat({ roughness: 0.78, side: THREE.DoubleSide }), 0xffffff, 0.16));
    const gloss = key => mat('kostGloss:' + key, () => rimify(vcMat({ roughness: 0.3, envMapIntensity: 1.0 }), 0xffffff, 0.18));
    const hatMesh = (geo, m, pos, rot) => { const o = new THREE.Mesh(geo, m); if (pos) o.position.set(...pos); if (rot) o.rotation.set(...rot); return o; };
    // başlık üstü yüzey (baş merkezi, +z yüz): ön tarafta kısa (alın), yanlarda/arkada uzun (kapüşon)
    const hoodGeo = (R, front, back) => paramGeo((u, v, o) => {
      const a = u * TAU, f = sstep(0.15, 0.9, Math.abs(angDiff(0, a)) / Math.PI), th = v * lerp(front, back, f) * Math.PI;
      o.set(R[0] * Math.sin(th) * Math.sin(a), R[1] * Math.cos(th), R[2] * Math.sin(th) * Math.cos(a));
    }, 48, 16, v3(0, 0, 0), true);
    const hoodRim = (k, R, front, back, r, col) => {
      let prev = null;
      for (let i = 0; i <= 48; i++) {
        const a = i / 48 * TAU, f = sstep(0.15, 0.9, Math.abs(angDiff(0, a)) / Math.PI), th = lerp(front, back, f) * Math.PI;
        const p = [R[0] * Math.sin(th) * Math.sin(a) * 1.01, R[1] * Math.cos(th), R[2] * Math.sin(th) * Math.cos(a) * 1.01];
        if (prev) k.seg(prev, p, r, col, r, 8); k.add(G.sphere(8), col, p, 0, r); prev = p;
      }
    };
    const crest = (k, R, col0, col1, s = 1) => {   // Pırıl'ın üç dilimli yeşil ibiği (tepede, önden arkaya)
      for (const [th, h] of [[0.12, 0.1], [0.32, 0.085], [0.52, 0.07]]) {
        const y = R[1] * Math.cos(th * Math.PI), z = R[2] * Math.sin(th * Math.PI);
        k.add(G.sphere(18), (x, yy) => ink(col0).lerp(ink(col1), clamp((yy - y) / (h * s), 0, 1)), [0, y + h * 0.45 * s, z], [-th * Math.PI, 0, 0], [0.03 * s, h * s, 0.06 * s]);
      }
    };
    const LEY = ink(0xff9a7a), LEYD = ink(0xe8765a), MINT = ink(0xa8f0d0);
    if (id === 'ejderha') {
      // karın: nane yeşili, yatay çizgili yumuşak plaka
      add('chest', kitC('drBelly', k => {
        const wf = v => lerp(0.095, 0.12, Math.sin(v * Math.PI)) ;
        k.add(bodyPlate(0.43, 0.72, wf, 0.008, 1, 14, 14), (x, y) => (fract(y * 22) < 0.18 ? MINT.clone().multiplyScalar(0.86) : MINT));
      }), cloth('drBelly'));
      // sırtta minik kanatlar (leylak, nane zarlı) ve sırt pulları
      add('chest', kitC('drWings', k => {
        const wing = new THREE.Shape();
        wing.moveTo(0, 0); wing.quadraticCurveTo(0.04, 0.13, 0.15, 0.15); wing.quadraticCurveTo(0.13, 0.09, 0.16, 0.06);
        wing.quadraticCurveTo(0.11, 0.06, 0.12, 0.02); wing.quadraticCurveTo(0.07, 0.03, 0.06, -0.01); wing.quadraticCurveTo(0.03, 0.01, 0, 0);
        const wg = flatGeo(wing, 0.012, 0.004), z = -torsoZ(0, 0.66) - 0.02;
        for (const s of [-1, 1]) {
          k.push([s * 0.06, 0.68, z - 0.01], [0.2, s < 0 ? Math.PI - 0.75 : 0.75, 0], 1.7);
          k.add(wg, MINT); k.add(wg, LEY, [0, 0, -0.006], 0, [1.05, 1.05, 1]);
          for (const [x, y] of [[0.15, 0.15], [0.16, 0.06], [0.12, 0.02]]) k.seg([0, 0, 0.004], [x * 0.95, y * 0.95, 0.004], 0.008, LEYD, 0.004, 6);
          k.pop();
        }
        for (let i = 0; i < 4; i++) { const y = 0.76 - i * 0.075; k.add(G.cone(10), 0x5fd88a, [0, y, -torsoZ(0, y) - 0.012], [-1.9, 0, 0], [0.022, 0.04, 0.012]); }
      }), soft('drWings'));
      // kuyruk: kalçadan arkaya uzanan, sonunda kıvrılan; üstünde yeşil dikencikler, ucu kalp
      add('hips', kitC('drTail', k => {
        const P = [];
        for (let i = 0; i <= 14; i++) { const t = i / 14; P.push([0.02 * Math.sin(t * 5), 0.4 - t * 0.28 + Math.pow(t, 3) * 0.24, -0.15 - t * 0.36]); }
        for (let i = 0; i < 14; i++) { const r0 = lerp(0.075, 0.018, i / 14), r1 = lerp(0.075, 0.018, (i + 1) / 14); k.seg(P[i], P[i + 1], r0, LEY, r1, 14); k.add(G.sphere(12), LEY, P[i + 1], 0, r1); }
        for (let i = 2; i < 13; i += 2) { const p = P[i], r = lerp(0.075, 0.018, i / 14); k.add(G.cone(8), 0x5fd88a, [p[0], p[1] + r * 0.9, p[2]], [-0.4, 0, 0], [r * 0.45, r * 0.9, r * 0.45]); }
        const e = P[14]; k.add(flatGeo(heartShape(0.07), 0.02, 0.006), 0x5fd88a, [e[0], e[1] + 0.02, e[2] - 0.01], [0.3, Math.PI / 2, Math.PI], 1);
      }), soft('drTail'));
      // kapüşon: leylak, nane kenar, tepede ibik, önde iki sevimli göz ve minik boynuzlar
      const R = [0.37, 0.36, 0.385];
      const hood = kitC('drHood', k => {
        k.add(hoodGeo(R, 0.33, 0.8), LEY);
        hoodRim(k, R, 0.33, 0.8, 0.02, MINT);
        crest(k, R, 0x3fc070, 0xc4ffb0, 1.15);
        for (const s of [-1, 1]) {
          k.add(G.sphere(16), 0xffffff, [s * 0.11, R[1] * 0.86, R[2] * 0.48], [-0.5, 0, 0], [0.055, 0.06, 0.035]);
          k.add(G.sphere(12), 0x2a2440, [s * 0.11, R[1] * 0.86 + 0.002, R[2] * 0.48 + 0.03], [-0.5, 0, 0], [0.032, 0.036, 0.014]);
          k.add(G.sphere(8), 0xffffff, [s * 0.1, R[1] * 0.86 + 0.016, R[2] * 0.48 + 0.04], 0, 0.009);
          k.add(G.cone(10), 0xfff1c8, [s * 0.2, R[1] * 0.78, -0.02], [0, 0, -s * 0.4], [0.03, 0.07, 0.03]);
        }
      });
      out.hat = hatMesh(hood, soft('drHood'), [0, 0.02, -0.01], [-0.05, 0, 0]);
      out.hatIn = [[0, 0.02, 0], [0.34, 0.33, 0.35], -0.02, 0.07];
    } else if (id === 'pijama') {
      // gece takkesi: yıldızlı uzun mavi külah, yana sarkar, ucunda ponpon; kabarık beyaz bant
      const BL = ink(0x7fa0f0), YL = ink(0xffe27a);
      const cap = kitC('pjCap', k => {
        k.add(G.torus(TAU, 0.22, 40), 0xfdfcff, [0, 0.14, 0], [Math.PI / 2 + 0.1, 0, 0], [0.3, 0.315, 0.3]);
        const P = []; for (let i = 0; i <= 12; i++) { const t = i / 12; P.push([0.42 * t * t, 0.2 + t * 0.42 - t * t * 0.5, -0.03 - t * 0.1]); }
        const st = (x, y, z) => (fract(x * 9 + y * 6) < 0.22 && fract(z * 8 - y * 5) < 0.35 ? YL : BL);
        for (let i = 0; i < 12; i++) { const r0 = lerp(0.29, 0.035, Math.pow(i / 12, 0.7)), r1 = lerp(0.29, 0.035, Math.pow((i + 1) / 12, 0.7)); k.seg(P[i], P[i + 1], r0, st, r1, 24); k.add(G.sphere(18), st, P[i + 1], 0, r1); }
        k.add(G.sphere(16), 0xfdfcff, P[12], 0, 0.07);
      });
      out.hat = hatMesh(cap, soft('pjCap'), [0, 0.0, -0.01], [-0.1, 0, 0.05]);
      out.hatIn = [[0, 0.02, 0], [0.3, 0.3, 0.31], 0.06, 0.07];
      // göğüste gülen ay rozeti
      add('chest', kitC('pjMoon', k => {
        const m = new THREE.Shape(); m.moveTo(0.02, 0.035); m.bezierCurveTo(-0.04, 0.05, -0.045, -0.035, 0.02, -0.03); m.bezierCurveTo(-0.012, -0.012, -0.012, 0.016, 0.02, 0.035);
        k.add(flatGeo(m, 0.008, 0.003), YL, [-0.05, 0.66, torsoZ(-0.05, 0.66) + 0.006], [-0.1, -0.25, 0], 1.3);
      }), gloss('pjMoon'));
    } else if (id === 'denizkasifi') {
      const OR = ink(0xff8a3a), WH = ink(0xfdfcf8), NV = ink(0x2e4a8a);
      // turuncu can yeleği (önde iki şişkin yastık, arkada tek), beyaz kayışlar, deniz yıldızı rozeti
      add('chest', kitC('dkVest', k => {
        for (const s of [-1, 1]) k.add(bodyPlate(0.5, 0.78, v => 0.055 + 0.01 * Math.sin(v * Math.PI), 0.028, 1, 10, 10, 0.02), OR, [s * 0.07, 0, 0]);
        k.add(bodyPlate(0.5, 0.8, v => 0.15, 0.024, -1, 14, 10, 0.018), OR);
        // (cila) kayışlar yanlarda gövdeye sarılır (eskiden kolların içinden geçen beyaz halka gibi görünüyordu)
        for (const y of [0.56, 0.68]) k.add(G.torus(TAU, 0.06, 40), WH, [0, y, 0], [Math.PI / 2, 0, 0], [torsoR(y) + 0.012, torsoR(y) * 0.8 + 0.035, 0.2]);
        k.add(flatGeo(starShape(0.035, 0.016), 0.01, 0.004), 0xffd23f, [0.075, 0.72, torsoZ(0.075, 0.72) + 0.05], [-0.15, 0.2, 0.2], 1);
      }), gloss('dkVest'));
      // denizci şapkası (beyaz, lacivert bantlı, altın çapa) ve üstünde şnorkel maskesi
      const capG = kitC('dkCap', k => {
        k.add(G.cyl(0.98, 1, 40, false), WH, [0, 0.2, 0], [-0.08, 0, 0], [0.3, 0.16, 0.31]);
        k.add(G.cyl(1, 1, 40), WH, [0, 0.28, -0.005], [-0.08, 0, 0], [0.35, 0.03, 0.36]);
        k.add(G.torus(TAU, 0.12, 48), NV, [0, 0.14, 0], [Math.PI / 2 - 0.08, 0, 0], [0.305, 0.315, 0.3]);
        // çapa
        const z = 0.32;
        k.seg([0, 0.2, z], [0, 0.135, z], 0.008, 0xffcf5a, 0.008, 8);
        k.add(G.torus(Math.PI, 0.22, 16), 0xffcf5a, [0, 0.15, z], [0, 0, Math.PI], 0.03);
        k.add(G.torus(TAU, 0.3, 14), 0xffcf5a, [0, 0.215, z], 0, 0.012);
        k.seg([-0.022, 0.19, z], [0.022, 0.19, z], 0.006, 0xffcf5a, 0.006, 6);
        // şnorkel maskesi şapkanın önünde, yukarı itilmiş
        k.add(G.torus(TAU, 0.18, 32), OR, [0, 0.08, 0.31], [-0.5, 0, 0], [0.12, 0.07, 0.12]);
        k.add(G.sphere(20), 0xbfeaff, [0, 0.08, 0.305], [-0.5, 0, 0], [0.11, 0.06, 0.02]);
        k.seg([0.14, 0.02, 0.2], [0.17, 0.32, 0.16], 0.016, 0x4fd0e0, 0.016, 10);
        k.add(G.torus(Math.PI, 0.35, 12), OR, [0.17, 0.32, 0.12], [0, Math.PI / 2, 0], 0.04);
      });
      out.hat = hatMesh(capG, gloss('dkCap'), [0, 0, -0.01], [-0.06, 0, 0.04]);
      out.hatIn = [[0, 0.02, 0], [0.3, 0.3, 0.31], 0.06, 0.07];
    } else if (id === 'colgezgini') {
      const STR = ink(0xf2d690), STD = ink(0xd8b46a), ORN = ink(0xff7a3a);
      // geniş kenarlı hasır şapka, turuncu fular bant, yanında tüy
      const hatG = kitC('cgHat', k => {
        const straw = (x, y, z) => STR.clone().lerp(STD, 0.5 + 0.5 * Math.sin(Math.atan2(x, z) * 40 + Math.hypot(x, z) * 90));
        k.add(lathe([[0, 0.36], [0.12, 0.355], [0.22, 0.33], [0.28, 0.26], [0.3, 0.16], [0.305, 0.1], [0, 0.1]], 40, 0, 0, 1, 1.03), straw);
        k.add(lathe([[0.3, 0.115], [0.4, 0.1], [0.5, 0.075], [0.53, 0.06], [0.51, 0.05], [0.4, 0.085], [0.3, 0.1]], 48, 0, 0, 1, 1.03), straw);
        k.add(G.cyl(1, 1, 40, true), ORN, [0, 0.15, 0], 0, [0.305, 0.05, 0.315]);
        k.add(G.sphere(12), ORN, [-0.26, 0.15, 0.14], 0, [0.04, 0.03, 0.03]);
        k.add(G.capsule(1, 10), 0x3ec8c0, [-0.27, 0.24, 0.1], [0.2, 0, 0.45], [0.022, 0.09, 0.008]);
      });
      out.hat = hatMesh(hatG, soft('cgHat'), [0, 0, -0.01], [-0.1, 0.1, -0.04]);
      out.hatIn = [[0, 0.02, 0], [0.305, 0.3, 0.315], 0.06, 0.07];
      // boyunda turuncu fular, belde matara
      add('chest', kitC('cgScarf', k => {
        k.add(G.torus(TAU, 0.3, 32), ORN, [0, 0.8, 0.0], [Math.PI / 2 - 0.15, 0, 0], [0.13, 0.12, 0.13]);
        k.add(G.cone(10), ORN, [0.04, 0.73, torsoZ(0.04, 0.73) + 0.02], [0.2, 0, 0.3], [0.04, 0.07, 0.015]);
        const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10, x = lerp(-0.11, 0.165, t), y = lerp(0.79, 0.48, t); pts.push([x, y, torsoZ(x, y) + 0.009]); }
        for (let i = 0; i < 10; i++) k.seg(pts[i], pts[i + 1], 0.008, 0x8a5a30, 0.008, 5);
      }), cloth('cgScarf', { roughness: 0.75 }));
      add('hips', kitC('cgFlask', k => {
        k.add(G.cyl(1, 1, 24), 0x6fa06a, [0.2, 0.44, 0.03], [0, 0, Math.PI / 2], [0.07, 0.045, 0.07]);
        k.add(G.torus(TAU, 0.15, 24), 0xd8b46a, [0.2, 0.44, 0.03], [0, Math.PI / 2, 0], 0.07);
        k.add(G.cyl(1, 1, 10), 0x8a5a30, [0.2, 0.52, 0.03], 0, [0.015, 0.03, 0.015]);
      }), gloss('cgFlask'));
    } else if (id === 'saatci') {
      const LTH = ink(0x9a6438), LTD = ink(0x7a4a26);
      // deri önlük, cebinde tornavida ve çark
      add('chest', kitC('scApron', k => {
        const wf = v => lerp(0.17, 0.09, sstep(0.5, 1, v));
        k.add(bodyPlate(0.38, 0.75, wf, 0.014, 1, 16, 14), (x, y) => { const v = (y - 0.38) / 0.37, e = Math.min(wf(v) - Math.abs(x), y - 0.38, 0.75 - y); return e < 0.01 ? LTD : LTH.clone().multiplyScalar(0.95 + 0.05 * Math.sin(x * 90 + y * 40)); });
        const z = torsoZ(0, 0.5) + 0.03;
        k.add(G.rbox(2), LTD, [0, 0.5, z], 0, [0.14, 0.07, 0.014]);
        k.seg([-0.035, 0.52, z + 0.004], [-0.045, 0.6, z + 0.01], 0.008, 0xff5a5a, 0.008, 8);
        k.seg([-0.045, 0.6, z + 0.01], [-0.05, 0.64, z + 0.012], 0.003, 0xd8dde6, 0.002, 6);
        for (const s of [-1, 1]) { k.seg([s * 0.08, 0.745, torsoZ(0.08, 0.745) + 0.014], [s * 0.065, 0.815, 0.04], 0.008, LTD, 0.008, 6); k.seg([s * 0.065, 0.815, 0.04], [s * 0.05, 0.825, -0.05], 0.008, LTD, 0.008, 6); }
        k.add(G.torus(TAU, 0.3, 20), 0xffcf5a, [0.04, 0.55, z + 0.012], 0, 0.022);
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.add(G.box(), 0xffcf5a, [0.04 + Math.sin(a) * 0.03, 0.55 + Math.cos(a) * 0.03, z + 0.012], [0, 0, -a], [0.009, 0.012, 0.008]); }
      }), cloth('scApron', { roughness: 0.6 }));
      // yuvarlak gözlük + alında büyüteçli bant
      const gl = kitC('scGlasses', k => {
        for (const s of [-1, 1]) k.add(G.torus(TAU, 0.12, 32), 0xc8963a, [s * 0.085, -0.03, 0.33], [0, s * 0.18, 0], 0.052);
        k.seg([-0.035, -0.025, 0.345], [0.035, -0.025, 0.345], 0.006, 0xc8963a, 0.006, 6);
        k.add(G.torus(TAU, 0.07, 48), 0x5a3a24, [0, 0.12, -0.01], [Math.PI / 2 - 0.25, 0, 0], [0.315, 0.33, 0.3]);
        k.add(G.cyl(1, 1, 24), 0x3a3c42, [0.09, 0.2, 0.29], [-0.9, 0, 0], [0.05, 0.05, 0.05]);
        k.add(G.torus(TAU, 0.18, 24), 0xffcf5a, [0.09, 0.22, 0.31], [-0.9 + Math.PI / 2, 0, 0], 0.05);
      });
      out.hat = hatMesh(gl, gloss('scGlasses'));
      const lens = kitC('scLens', k => { for (const s of [-1, 1]) k.add(G.sphere(16), 0xdff4ff, [s * 0.085, -0.03, 0.33], [0, s * 0.18, 0], [0.048, 0.048, 0.008]); k.add(G.sphere(16), 0xdff4ff, [0.09, 0.222, 0.312], [-0.9 + Math.PI / 2, 0, 0], [0.045, 0.045, 0.008]); });
      const lm = new THREE.Mesh(lens, mat('kostLens', () => rimify(stdMat({ color: 0xdff4ff, transparent: true, opacity: 0.25, roughness: 0.05, depthWrite: false }), 0xffffff, 0.7, 2)));
      lm.userData.noShadow = true; lm.renderOrder = 30; out.hat.add(lm);
    } else if (id === 'bulutprensi') {
      // bulut taç: pofuduk bulut halkası, ortada altın küçük taç ve yıldız; sırtta bulut pelerini
      const crown = kitC('bpCrown', k => {
        const R = mulberry32(17);
        for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, s = 0.06 + R() * 0.03; k.add(G.sphere(16), (x, y) => ink(0xdfe9ff).lerp(ink(0xffffff), clamp(y / 0.2, 0, 1)), [Math.sin(a) * 0.3, 0.16 + R() * 0.03, Math.cos(a) * 0.31 - 0.02], 0, [s * 1.2, s * 0.9, s]); }
        k.add(G.cyl(1, 1, 32, true), 0xffcf5a, [0, 0.27, 0.0], 0, [0.15, 0.08, 0.15]);
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.add(G.cone(8), 0xffcf5a, [Math.sin(a) * 0.15, 0.34, Math.cos(a) * 0.15], 0, [0.025, 0.06, 0.025]); }
        k.add(flatGeo(starShape(0.055, 0.025), 0.018, 0.005), 0xffe14a, [0, 0.36, 0.16], [-0.1, 0, 0], 1);
        RBOW.forEach((c, i) => k.add(G.torus(Math.PI, 0.5, 32), c, [0, 0.2, 0.33], [-0.2, 0, 0], [0.13 - i * 0.012, 0.13 - i * 0.012, 0.011]));
      });
      out.hat = hatMesh(crown, gloss('bpCrown'), [0, 0.02, -0.02], [-0.15, 0, 0]);
      out.hatIn = [[0, 0.02, 0], [0.3, 0.3, 0.31], 0.08, 0.07];
      out.cape = 'kost_bulut';
    }
    // (Fener) küçük aksesuar farkları: madenci ve fener bekçisi belinde fener taşır
    if (cid === 'madenci' || cid === 'fenerbekcisi') {
      const gold = cid === 'fenerbekcisi';
      add('hips', kitC('kostFener:' + cid, k => {
        k.add(G.cyl(1, 1, 16), gold ? 0xd8b46a : 0x4a4e5a, [-0.2, 0.44, 0.04], 0, [0.04, 0.05, 0.04]);
        k.add(G.sphere(14), gold ? 0xfff0b0 : 0xffd27a, [-0.2, 0.44, 0.04], 0, [0.034, 0.036, 0.034]);
        k.add(G.torus(TAU, 0.2, 16), gold ? 0xd8b46a : 0x4a4e5a, [-0.2, 0.5, 0.04], [Math.PI / 2, 0, 0], 0.03);
      }), gloss('kostFener:' + cid));
    }
    return out;
  }
  const RBOW = [0xff5a6e, 0xffa040, 0xffe14a, 0x6fe07a, 0x5ab8ff, 0xa77bff];
  // (Pırıl) kostüm tişört desenleri (Feza'nın çizgili tişörtünün yerine; 128×448, tekrarlı)
  const KOST_SHIRT = {
    ejderha: g => { g.fillStyle = "#ffa98a"; g.fillRect(0, 0, 128, 448); g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 2; for (let y = 0; y < 448; y += 14) for (let x = (y / 14 & 1) * 8; x < 128; x += 16) { g.beginPath(); g.arc(x, y, 8, 0, Math.PI); g.stroke(); } },
    pijama: g => { g.fillStyle = '#a8c4ff'; g.fillRect(0, 0, 128, 448); const R = mulberry32(9); for (let i = 0; i < 40; i++) { const x = R() * 128, y = R() * 448; g.fillStyle = i % 4 ? '#ffe27a' : '#ffffff'; g.beginPath(); for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, q = j & 1 ? 4 : 9.5; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); } },
    denizkasifi: g => { g.fillStyle = '#5fd0d8'; g.fillRect(0, 0, 128, 448); g.fillStyle = '#ffffff'; for (let y = 0; y < 448; y += 32) g.fillRect(0, y, 128, 6); },
    colgezgini: g => { g.fillStyle = '#f0dca8'; g.fillRect(0, 0, 128, 448); g.fillStyle = 'rgba(200,150,80,0.25)'; for (let y = 0; y < 448; y += 16) g.fillRect(0, y, 128, 5); for (let x = 0; x < 128; x += 16) g.fillRect(x, 0, 5, 448); },
    saatci: g => { g.fillStyle = '#fbf3e4'; g.fillRect(0, 0, 128, 448); g.fillStyle = 'rgba(120,160,220,0.35)'; for (let y = 0; y < 448; y += 12) g.fillRect(0, y, 128, 3); for (let x = 0; x < 128; x += 12) g.fillRect(x, 0, 3, 448); },
    bulutprensi: g => { g.fillStyle = '#bfe2ff'; g.fillRect(0, 0, 128, 448); const R = mulberry32(3); g.fillStyle = '#ffffff'; for (let i = 0; i < 16; i++) { const x = R() * 128, y = R() * 448; for (const [dx, dy, r] of [[0, 0, 9], [10, 2, 7], [-10, 2, 7]]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, TAU); g.fill(); } } },
  };
  // (Fener) yeni bölüm kostümlerinin tişört desenleri
  const dots = (g, col, n, seed, r0, r1) => { const R = mulberry32(seed); g.fillStyle = col; for (let i = 0; i < n; i++) { g.beginPath(); g.arc(R() * 128, R() * 448, r0 + R() * (r1 - r0), 0, Math.PI * 2); g.fill(); } };
  Object.assign(KOST_SHIRT, {
    mantarkasifi: g => { g.fillStyle = '#ff6a6a'; g.fillRect(0, 0, 128, 448); dots(g, '#fff6e6', 26, 21, 4, 9); },
    ormankorucusu: g => { g.fillStyle = '#7fbf6a'; g.fillRect(0, 0, 128, 448); g.fillStyle = 'rgba(40,90,40,0.28)'; for (let y = 0; y < 448; y += 20) g.fillRect(0, y, 128, 7); },
    degirmenci: g => { g.fillStyle = '#f6ecd4'; g.fillRect(0, 0, 128, 448); dots(g, 'rgba(255,255,255,0.9)', 30, 5, 2, 5); g.fillStyle = 'rgba(200,160,90,0.3)'; for (let y = 0; y < 448; y += 28) g.fillRect(0, y, 128, 4); },
    madenci: g => { g.fillStyle = '#8a92a4'; g.fillRect(0, 0, 128, 448); g.fillStyle = '#ffd23f'; for (let y = 0; y < 448; y += 56) g.fillRect(0, y + 20, 128, 8); },
    yildizbekcisi: g => { g.fillStyle = '#3a4c9a'; g.fillRect(0, 0, 128, 448); const R = mulberry32(14); for (let i = 0; i < 26; i++) { const x = R() * 128, y = R() * 448; g.fillStyle = i % 3 ? '#ffe27a' : '#ffffff'; g.beginPath(); for (let j = 0; j < 10; j++) { const a = j * Math.PI / 5, r = j & 1 ? 3 : 7; g.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r); } g.closePath(); g.fill(); } },
    atesgezgini: g => { g.fillStyle = '#ffa54a'; g.fillRect(0, 0, 128, 448); g.strokeStyle = 'rgba(190,70,30,0.35)'; g.lineWidth = 5; for (let y = 8; y < 448; y += 26) { g.beginPath(); for (let x = 0; x <= 128; x += 8) g.lineTo(x, y + Math.sin(x / 10 + y) * 5); g.stroke(); } },
    sehirnobetcisi: g => { g.fillStyle = '#8fb4e8'; g.fillRect(0, 0, 128, 448); g.fillStyle = '#ffffff'; for (let y = 0; y < 448; y += 48) g.fillRect(0, y, 128, 10); g.fillStyle = '#ffd23f'; for (let y = 24; y < 448; y += 48) g.fillRect(0, y + 6, 128, 4); },
    fenerbekcisi: g => { g.fillStyle = '#fff1c4'; g.fillRect(0, 0, 128, 448); g.fillStyle = 'rgba(230,180,70,0.45)'; for (let y = 0; y < 448; y += 18) g.fillRect(0, y, 128, 5); dots(g, 'rgba(255,255,255,0.8)', 14, 8, 3, 6); },
  });
  const KOST_TEX = {};
  function kostShirtTex(id) {
    if (KOST_TEX[id]) return KOST_TEX[id];
    const cv = canvasEl(128, 448), g = cv.getContext('2d');
    KOST_SHIRT[id](g);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO;
    return (KOST_TEX[id] = keep(t));
  }
  function kostCloth(id) {
    if (!KOST_SHIRT[id]) return null;
    return mat('kostShirt:' + id, () => { const t = tex('shirt'); return rimify(knee(vcMat({ roughness: 0.86, envMapIntensity: 0.55, map: kostShirtTex(id), normalMap: t ? t.normalMap : null, normalScale: V2(0.7, 0.7) })), 0xfff2e6, 0.07); });
  }
  function kostPants(id) {
    const c = COSTUMES[id] && COSTUMES[id].pants;
    if (!c) return null;
    return mat('kostPants:' + id, () => { const f = tex('fabric') ? TEX.rep('fabric', 4, 4) : null; return rimify(knee(stdMat({ color: c, roughness: 0.92, envMapIntensity: 0.45, normalMap: f ? f.normalMap : null, normalScale: V2(0.35, 0.35) })), 0xc8d0e0, 0.12); });
  }
  // (Pırıl) Bulut Prensi pelerini: gök mavisi, pofuduk beyaz bulut kenar, gökkuşağı şeridi, altın yıldızlar
  CAPE_PAINT.kost_bulut = (g, S, ge) => {
    const edge = x => S * 0.86 + 12 * Math.sqrt(Math.max(0, 1 - (((x / S * 6) % 1) * 2 - 1) ** 2));
    g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(S, 0); for (let x = S; x >= 0; x -= 2) g.lineTo(x, edge(x)); g.closePath(); g.clip();
    const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, '#9fd4ff'); gr.addColorStop(1, '#6fb0f0'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
    ['#ff5a6e', '#ffa040', '#ffe14a', '#6fe07a', '#5ab8ff', '#a77bff'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, S * 0.66 + i * 6, S, 6); });
    g.fillStyle = '#ffffff'; for (let x = -10; x < S + 20; x += 32) for (const [dx, dy, r] of [[0, 0, 20], [16, 6, 16]]) { g.beginPath(); g.arc(x + dx, S * 0.84 + dy, r, 0, TAU); g.fill(); }
    for (const [x, y, r] of [[60, 60, 14], [190, 50, 12], [128, 120, 18], [40, 150, 10], [214, 140, 10]]) { g.fillStyle = '#ffe27a'; g.beginPath(); for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, q = j & 1 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); ge.fillStyle = '#7a6a20'; ge.beginPath(); ge.arc(x, y, r * 0.6, 0, TAU); ge.fill(); }
    g.restore();
  };
  // süper kahraman pelerini: kırmızı, sarı yıldızlı kenar
  CAPE_PAINT.kost_super = (g, S, ge) => {
    const edge = x => S * (0.9 + 0.05 * Math.cos((x / S) * TAU * 2.5));
    g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(S, 0); for (let x = S; x >= 0; x -= 2) g.lineTo(x, edge(x)); g.closePath(); g.clip();
    const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, '#e8323c'); gr.addColorStop(1, '#b8202e'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 9; i++) { g.strokeStyle = 'rgba(0,0,0,0.07)'; g.lineWidth = 3; g.beginPath(); g.moveTo(i * S / 8, 0); g.lineTo(i * S / 8 + (i - 4) * 6, S); g.stroke(); }
    g.strokeStyle = '#ffd23f'; g.lineWidth = 12; g.beginPath(); for (let x = 0; x <= S; x += 2) x ? g.lineTo(x, edge(x) - 4) : g.moveTo(x, edge(x) - 4); g.stroke();
    // büyük sarı F rozeti
    g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(S / 2, S * 0.42, 40, 0, TAU); g.fill();
    g.save(); g.translate(S, 0); g.scale(-1, 1); g.fillStyle = '#e8323c'; g.fillRect(S / 2 - 14, S * 0.42 - 26, 11, 52); g.fillRect(S / 2 - 14, S * 0.42 - 26, 34, 11); g.fillRect(S / 2 - 14, S * 0.42 - 4, 26, 10); g.restore();
    ge.fillStyle = '#3a2a00'; ge.beginPath(); ge.arc(S / 2, S * 0.42, 40, 0, TAU); ge.fill();
    g.restore();
  };

  // ── Hero ──
  function create() {
    const body = buildBody(), sh = sharedMats();
    const root = new THREE.Group(); root.name = 'feza';
    if (V2ON) root.scale.setScalar(1.15);   // (G4) ekranda daha büyük görünür (oyun baseScale'i buradan okur)
    const bones = BONES.map(b => { const o = new THREE.Bone(); o.name = b[0]; o.position.set(b[2], b[3], b[4]); o.rotation.order = 'YXZ'; return o; });
    BONES.forEach((b, i) => { if (b[1] >= 0) bones[b[1]].add(bones[i]); });
    root.add(bones[0]); root.updateMatrixWorld(true);
    const skel = new THREE.Skeleton(bones);
    const skinMat = makeSkinMat(), hairMat = makeHairMat();
    const sk = (geo, m) => { const o = new THREE.SkinnedMesh(geo, m); root.add(o); o.bind(skel); o.frustumCulled = false; o.castShadow = true; return o; };
    const skinMesh = sk(body.skin, skinMat), clothMesh = sk(body.cloth, sh.cloth), pantsMesh = sk(body.pants, sh.pants); sk(body.shoe, sh.shoe);
    if (V2ON) bones[3].scale.setScalar(1.1);   // (G4) büyük kafa: yüz uzaktan da okunur
    const B = { root: bones[0], hips: bones[1], chest: bones[2], head: bones[3], armL: bones[4], foreL: bones[5], armR: bones[6], foreR: bones[7], thighL: bones[8], shinL: bones[9], thighR: bones[10], shinR: bones[11] };
    const hairG = new THREE.Group(); B.head.add(hairG);
    const hair = new THREE.Mesh(body.hair, hairMat);
    hair.castShadow = true; hair.frustumCulled = false; hair.customDepthMaterial = hairMat.userData.depth; hairG.add(hair);
    const hatSlot = new THREE.Group(); hatSlot.position.copy(HC); hairG.add(hatSlot);
    const wSlot = new THREE.Group(); wSlot.position.set(0, -0.18, 0.012); wSlot.rotation.order = 'ZXY'; B.foreR.add(wSlot);
    const offSlot = new THREE.Group(); offSlot.position.set(0, -0.18, 0.012); offSlot.rotation.order = 'ZXY'; B.foreL.add(offSlot);
    const capeSlot = new THREE.Group(); capeSlot.position.set(0, 0.205, -0.01); B.chest.add(capeSlot);
    // kostüm katmanı (eşyalardan ayrı): başlık yuvası şapka yuvasıyla aynı yerde, pelerin yuvası pelerinle aynı yerde
    const kHat = new THREE.Group(); kHat.position.copy(HC); hairG.add(kHat);
    const kCape = new THREE.Group(); kCape.position.set(0, 0.205, -0.01); B.chest.add(kCape);
    const KOST = { id: null, list: [], hatE: null, capeU: null, cache: {} };
    // (Pırıl) su altı baloncuk kaskı: H.kask(true|false) — MERCAN bölümü takar/çıkarır. Başın çevresinde cam fanus, mercan
    // pembesi yaka ve deniz yıldızı, tepeden yükselen minik hava kabarcıkları. Takılıyken eşya şapkası ve kostüm başlığı gizlenir.
    const KASK = { on: false, g: null, bub: [] };
    function kaskBuild() {
      const g = new THREE.Group(); g.name = 'fzKask';
      const glass = new THREE.Mesh(G.sphere(40), mat('kaskGlass', () => rimify(stdMat({ color: 0xd8f4ff, transparent: true, opacity: 0.13, roughness: 0.06, metalness: 0, envMapIntensity: 1.0, depthWrite: false }), 0xbff0ff, 0.75, 2.2)));
      glass.scale.set(0.44, 0.44, 0.45); glass.position.set(0, 0.03, 0.015); glass.userData.noShadow = true; glass.renderOrder = 30; g.add(glass);
      // parlak yansıma şeridi (camın önünde, sol üstte)
      const shine = new THREE.Mesh(geoC('kaskShine', () => { const q = new THREE.SphereGeometry(1, 16, 8, -0.9, 0.5, 0.55, 0.5); return q; }),
        mat('kaskShine', () => glowMat('#ffffff', 1.1, { transparent: true, opacity: 0.35, depthWrite: false })));
      shine.scale.set(0.445, 0.445, 0.455); shine.position.copy(glass.position); shine.userData.noShadow = true; shine.renderOrder = 31; g.add(shine);
      // yaka: kalın mercan pembesi halka + altın perçinler + deniz yıldızı (başın altında, boyun hizasında)
      const collar = new THREE.Mesh(geoC('kaskCollar', () => kitGeo(k => {
        k.add(G.torus(TAU, 0.2, 48), '#ff8fa8', [0, -0.3, 0.01], [Math.PI / 2, 0, 0], [0.19, 0.2, 0.2]);
        k.add(G.torus(TAU, 0.1, 48), '#ffd6a0', [0, -0.272, 0.01], [Math.PI / 2, 0, 0], [0.205, 0.215, 0.2]);
        for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; k.add(G.sphere(10), '#ffd23f', [Math.sin(a) * 0.19, -0.285, 0.01 + Math.cos(a) * 0.2], 0, 0.011); }
        k.add(flatGeo(starShape(0.045, 0.022), 0.02, 0.008), '#ffb04a', [0.1, -0.29, 0.19], [0.25, 0.5, 0.3]);
        for (const [x, z] of [[0.09, 0.205], [0.112, 0.196]]) k.add(G.sphere(8), '#ffe6b0', [x, -0.285, z], 0, 0.005);
      })), vcM('kaskCollar', { roughness: 0.42, metalness: 0.08 }));
      collar.userData.noShadow = true; g.add(collar);
      // tepeden yükselen hava kabarcıkları (3 adet, döngüde)
      const bm = mat('kaskBub', () => rimify(stdMat({ color: 0xeafaff, transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false }), 0xffffff, 0.9, 1.8));
      for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(G.sphere(12), bm); b.userData.noShadow = true; b.renderOrder = 32; g.add(b); KASK.bub.push(b); }
      g.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; if (!o.renderOrder) o.renderOrder = HERO_ORDER; } });
      g.position.copy(HC); hairG.add(g);
      return g;
    }
    function kaskTick(t) {
      for (let i = 0; i < KASK.bub.length; i++) {
        const b = KASK.bub[i], f = (t * 0.45 + i / 3) % 1, s = 0.018 + 0.016 * f;
        b.position.set(0.06 * Math.sin(t * 2.3 + i * 2.1) + (i - 1) * 0.05, 0.45 + f * 0.55, 0.02 + 0.04 * Math.cos(t * 1.7 + i));
        b.scale.setScalar(s * (f > 0.9 ? (1 - f) * 10 : 1));
      }
    }
    const handR = new THREE.Object3D(); handR.position.set(0, -0.18, 0.01); B.foreR.add(handR);
    const tip0 = new THREE.Object3D(); tip0.position.set(0, 0.35, 0); wSlot.add(tip0);
    const headC = new THREE.Object3D(); headC.position.copy(HC); B.head.add(headC);
    // göğüsteki küçük etiket (Feza'nın tişörtündeki gibi): lacivert dikişli küçük kumaş etiket, üstünde minik yıldız
    const label = new THREE.Mesh(geoC('fzLabel', () => kitGeo(k => {
      k.add(G.rbox(2), 0x23345e, [0, 0, 0], 0, [0.042, 0.03, 0.006]);
      k.add(G.rbox(2), 0xf6efe2, [0, 0, 0.0022], 0, [0.034, 0.022, 0.003]);
      k.add(starGeo(0.0085, 0.002), 0xff6a4a, [0, 0, 0.0042], 0, 1);
    })), vcM('fzLabel', { roughness: 0.8 }));
    label.position.set(0.062, 0.1, 0.133); label.rotation.set(-0.12, 0.42, 0); label.userData.noShadow = true; B.chest.add(label);
    let readingBook = null;
    function makeReadingBook() {
      const book = new THREE.Group(); book.name = 'Feza open dream book';
      const material = color => new THREE.MeshStandardMaterial({ color, roughness: .76 });
      const cover = material('#387fb0'), paper = material('#fff3d3'), gold = material('#e8ba61'), ink = material('#83a5b0'), violet = material('#aa86d7'), pink = material('#ef94ac');
      const box = (parent, x, y, z, w, h, d, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); m.castShadow = true; parent.add(m); return m; };
      box(book,0,-.009,0,.018,.028,.276,gold);
      for(const side of [-1,1]) {
        const page = new THREE.Group(); page.rotation.z = side * .12; book.add(page);
        box(page,side*.112,-.005,0,.22,.021,.279,cover);
        box(page,side*.108,.014,0,.206,.017,.264,paper);
        // Layered cream pages, a gold border, rounded ink marks and a coloured story illustration.
        for(const zz of [-.119,.119]) box(page,side*.108,.024,zz,.19,.002,.003,gold);
        box(page,side*.202,.024,0,.003,.002,.24,gold);
        for(let i=0;i<4;i++) box(page,side*(.1+(i%2)*.013),.025,.032+i*.017,.127-(i%2)*.024,.0015,.0035,ink);
        if(side<0) {
          const star = new THREE.Mesh(flatGeo(starShape(.037,.017),.002,.001),gold); star.rotation.x=-Math.PI/2;star.position.set(-.108,.027,-.067);page.add(star);
          for(const x of [-.165,-.05]) { const dot = new THREE.Mesh(new THREE.SphereGeometry(1,10,8),pink);dot.position.set(x,.027,-.042);dot.scale.set(.011,.002,.011);page.add(dot); }
        } else {
          const planet = new THREE.Mesh(new THREE.SphereGeometry(1,16,10),violet);planet.position.set(.105,.027,-.064);planet.scale.set(.029,.004,.029);page.add(planet);
          const ring = new THREE.Mesh(new THREE.TorusGeometry(.042,.003,6,30),gold);ring.rotation.x=Math.PI/2;ring.position.set(.105,.029,-.064);page.add(ring);
          for(const x of [.046,.169]) {const dot=new THREE.Mesh(new THREE.SphereGeometry(.004,8,6),gold);dot.position.set(x,.028,-.10);page.add(dot);}
        }
      }
      box(book,.009,-.021,.129,.013,.003,.047,pink);
      book.position.set(0,.039,.30); book.rotation.x = -.08; B.chest.add(book);
      book.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.renderOrder=HERO_ORDER;}});
      return book;
    }

    const P = new Float32Array(NCH), Q = new Float32Array(NCH);
    const S = {
      t: 0, ph: 0, wRun: 0, atkK: -1, atkDir: 1, atkW: 0, castK: -1, castW: 0, wSpin: 0, spinA: 0, wCheer: 0, wKucak: 0, kucak: false, wDead: 0, hurt: 0,
      blinkT: 1.5, blink: 0, blinkDur: 0, sacT: 0, sacX: 0, sacY: 0, lookX: 0, lookY: 0,
      fidW: 0, fidI: -1, fidU: 0, zzzT: 0, prevYaw: null, yawRate: 0,
      eyeW: v3(1, 0, 0), mouth: new THREE.Vector4(1, 0, 0, 0), brow: v3(), squint: 0,
      hOff: v3(), hVel: v3(), hPrev: null, hPrevV: v3(), flow: 0, side: 0,
      eq: { weapon: null, offhand: null, hat: null, cape: null }, cache: {}, xray: false, capeU: null, fixed: null,
      bl: { e: 1, tgt: 1, t: 9, fx: false, sleep: false, dead: false },   // lightsaber blade: extension 0..1 → target
      expr: null, exprT: 0, exprD: 1, exprNext: null, winkT: 0, wRide: 0, sub: false, teamT: 0, teamD: 1, teamSide: 1, atkBig: false, fidSlot: -1, fidName: null, fidYaw: 0, fidFx: 0,
      re: { name: null, t: 0, d: 1, wait: 0, last: null }, joyCool: 0, oyCool: 0,
      yPrev: null, vy: 0, airW: 0, fallV: 0, landT: 0, landA: 0, wCarry: 0, knockT: 0, knockD: 1, pickT: 0, pickD: 1, lean: 0, ftN: 0, ftP: 0, sqv: 0, strv: 0, lastGround: 0,   // (Pırıl) kısa tepkiler
    };
    const SETG = { obj: null, mat: null, id: null };
    const U = skinMat.userData.fz, HU = hairMat.userData.fz;
    const _v = v3(), _w = v3(), _a = v3(), _q = new THREE.Quaternion(), MW = [1, 0, 0, 0];
    const face = { blink: 0, happy: 0, grin: 0, o: 0, small: 0, wince: 0, squint: 0, look: 0, lookX: 0, lookY: 0, browR: 0, browT: 0, blush: 0 };
    let snap = false, udt = 0;
    const dmp = (a, b, k) => snap ? b : damp(a, b, k, udt);

    function applyPose(p) {
      B.root.position.set(p[C.bX], p[C.bY], p[C.bZ]); B.root.rotation.set(p[C.bRX], p[C.bRY], p[C.bRZ]);
      B.hips.rotation.set(p[C.hRX], p[C.hRY], p[C.hRZ]);
      B.chest.rotation.set(p[C.cRX], p[C.cRY], p[C.cRZ]);
      B.head.rotation.set(p[C.kRX], p[C.kRY], p[C.kRZ]);
      B.armL.rotation.set(p[C.aLX], p[C.aLY], p[C.aLZ]); B.foreL.rotation.set(p[C.fL], 0, p[C.fLZ]);
      B.armR.rotation.set(p[C.aRX], p[C.aRY], p[C.aRZ]); B.foreR.rotation.set(p[C.fR], 0, p[C.fRZ]);
      wSlot.rotation.set(p[C.wX], p[C.wY], p[C.wZ]);
      offSlot.rotation.set(p[C.wX], -p[C.wY], -p[C.wZ]);
      B.thighL.rotation.set(p[C.tLX], 0, p[C.tLZ]); B.shinL.rotation.set(p[C.sL], 0, 0);
      B.thighR.rotation.set(p[C.tRX], 0, p[C.tRZ]); B.shinR.rotation.set(p[C.sR], 0, 0);
    }
    function idlePose(p, t) {
      p.set(BASE);
      const br = Math.sin(t * 2.3), sw = Math.sin(t * 0.9);
      p[C.cRX] += 0.025 * br; p[C.aLZ] += 0.02 * br; p[C.aRZ] -= 0.02 * br; p[C.bY] += 0.004 * br; p[C.kRX] -= 0.015 * br;
      p[C.hRZ] = 0.03 * sw; p[C.bX] = 0.008 * sw; p[C.kRZ] += 0.025 * Math.sin(t * 0.9 + 1); p[C.cRZ] = -0.02 * sw;
      p[C.tLZ] += 0.02 * sw; p[C.tRZ] += 0.02 * sw;
    }
    function runPose(p, ph, m) {
      p.set(BASE);
      const s = Math.sin(ph), c = Math.cos(ph);
      p[C.bY] = m * (0.05 * Math.abs(s) - 0.012); p[C.bRX] = 0.2 * m; p[C.hRY] = 0.16 * s * m; p[C.cRY] = -0.24 * s * m; p[C.hRZ] = 0.04 * c * m;
      p[C.kRX] = -0.3 - 0.1 * m; p[C.kRY] = 0.08 * s * m; p[C.kRZ] = 0.02;
      p[C.tLX] = -0.85 * s * m; p[C.tRX] = 0.85 * s * m;
      p[C.sL] = m * (0.2 + 1.35 * Math.pow(Math.max(0, c), 0.8)); p[C.sR] = m * (0.2 + 1.35 * Math.pow(Math.max(0, -c), 0.8));
      p[C.aLX] = 0.06 + 0.8 * s * m; p[C.aLZ] = 0.17 + 0.1 * m; p[C.fL] = -0.3 - 1.0 * m;
      p[C.aRX] = -0.15 - 0.5 * s * m; p[C.fR] = -0.95 - 0.35 * m; p[C.aRZ] = -0.2 - 0.08 * m;
      p[C.bRZ] = -0.03 * c * m;
    }
    function fidget(p, name, u, env, face) {
      const E = env, ss2 = Math.sin(u * TAU);
      if (name === 'petBilbo') {   // Bilbo'ya döner, çömelir, başını okşar
        const pet = sstep(0.15, 0.3, u) * (1 - sstep(0.85, 0.97, u)), rub = Math.sin(u * 40) * pet;
        p[C.bRY] += S.fidYaw * E; p[C.kRY] -= 0.15 * S.fidYaw * E;
        p[C.bY] += (-0.12 * pet) * E; p[C.sL] += 0.9 * pet * E; p[C.sR] += 0.9 * pet * E; p[C.tLX] -= 0.55 * pet * E; p[C.tRX] -= 0.55 * pet * E; p[C.bRX] += 0.3 * pet * E;
        p[C.aLX] += (-1.2 - p[C.aLX]) * pet * E; p[C.aLZ] += (0.15 + 0.08 * rub - p[C.aLZ]) * pet * E; p[C.fL] += (-0.25 + 0.15 * rub - p[C.fL]) * pet * E;
        p[C.kRX] += 0.25 * pet * E; face.happy = Math.max(face.happy, pet * E); face.grin = Math.max(face.grin, E); face.blush = Math.max(face.blush, 0.7 * E);
        if (pet > 0.5 && S.fidFx <= 0 && typeof GAME !== 'undefined' && GAME.Bilbo && typeof FX !== 'undefined' && FX.burst) {
          S.fidFx = 0.7; GAME.Bilbo.root.getWorldPosition(_w); try { FX.burst('cheer', _w.x, _w.y + 0.95, _w.z, { count: 4 }); } catch (e) { /* isteğe bağlı */ }
        }
        return;
      }
      if (name === 'hops') {   // sevinçten üç zıplama, kollar havada
        const h = Math.abs(Math.sin(u * Math.PI * 3)), up = sstep(0.05, 0.15, u) * (1 - sstep(0.88, 1, u));
        p[C.bY] += 0.16 * h * up * E; p[C.sL] += 0.5 * (1 - h) * up * E; p[C.sR] += 0.5 * (1 - h) * up * E; p[C.tLX] -= 0.25 * (1 - h) * up * E; p[C.tRX] -= 0.25 * (1 - h) * up * E;
        p[C.aLX] += (-2.6 - p[C.aLX]) * up * E; p[C.aRX] += (-2.5 - p[C.aRX]) * up * E; p[C.aLZ] += 0.35 * up * E; p[C.aRZ] -= 0.35 * up * E; p[C.bRY] += 0.5 * Math.sin(u * Math.PI * 3) * up * E;
        face.happy = Math.max(face.happy, E); face.grin = Math.max(face.grin, E); face.blush = Math.max(face.blush, 0.6 * E);
        return;
      }
      if (name === 'yawn') {   // (Pırıl) uykulu esneme: kollar yukarı gerinir, baş geriye, ağız kocaman açılır, gözler kısılır; sonunda küçük silkinme
        const k = sstep(0.05, 0.4, u) * (1 - sstep(0.72, 0.92, u)), shk = sstep(0.8, 0.88, u) * (1 - sstep(0.9, 1, u));
        p[C.aLX] += (-2.75 - p[C.aLX]) * k * E; p[C.aRX] += (-2.6 - p[C.aRX]) * k * E; p[C.aLZ] += 0.45 * k * E; p[C.aRZ] -= 0.45 * k * E;
        p[C.fL] += (-0.9 - p[C.fL]) * k * E; p[C.fR] += (-0.8 - p[C.fR]) * k * E; p[C.kRX] -= 0.1 * k * E; p[C.cRX] -= 0.14 * k * E; p[C.bY] += 0.02 * k * E;   // baş az geriye (taç/kask yüze inmesin)
        p[C.kRZ] += 0.12 * Math.sin(u * TAU * 6) * shk * E; p[C.bY] += 0.02 * shk * E;
        face.o = Math.max(face.o, k * E); face.squint = Math.max(face.squint, k * E); face.blush = Math.max(face.blush, 0.4 * E);
        if (shk > 0.3) face.happy = Math.max(face.happy, E);
        return;
      }
      if (name === 'wavePiril') {   // (Pırıl) uçan Pırıl'a döner, yukarı bakıp kocaman el sallar
        p[C.bRY] += S.fidYaw * E; p[C.kRX] -= 0.08 * E; face.lookY = 0.75 * E; face.look = E; p[C.aLX] += (-2.75 - p[C.aLX]) * E; p[C.aLZ] += (0.45 + 0.35 * Math.sin(u * Math.PI * 9) - p[C.aLZ]) * E; p[C.fL] += (-0.35 - p[C.fL]) * E;
        p[C.bY] += 0.025 * Math.abs(Math.sin(u * Math.PI * 4)) * E; p[C.kRZ] += 0.12 * E;
        face.grin = Math.max(face.grin, E); face.happy = Math.max(face.happy, 0.6 * E); face.blush = Math.max(face.blush, 0.5 * E);
        return;
      }
      if (name === 'swordShow') {   // kılıcıyla gösteri: başının üstünde iki tur döndürür, sonra kahraman pozu
        const tw = sstep(0.1, 0.25, u) * (1 - sstep(0.62, 0.72, u)), pose = sstep(0.68, 0.78, u) * (1 - sstep(0.92, 1, u));
        p[C.aRX] += (-2.9 - p[C.aRX]) * tw * E; p[C.fR] += (-0.2 - p[C.fR]) * tw * E; p[C.wY] += u * TAU * 3 * tw * E; p[C.kRX] -= 0.2 * tw * E;
        p[C.aRX] += (-2.4 - p[C.aRX]) * pose * E; p[C.aRZ] += (-0.5 - p[C.aRZ]) * pose * E; p[C.aLX] += (-0.2 - p[C.aLX]) * pose * E; p[C.aLZ] += (1.0 - p[C.aLZ]) * pose * E; p[C.fL] += (-1.6 - p[C.fL]) * pose * E;
        p[C.tLX] -= 0.3 * pose * E; p[C.sL] += 0.2 * pose * E; p[C.bRY] += 0.35 * pose * E; p[C.cRX] -= 0.08 * pose * E;
        face.lookY = 0.8 * tw; face.lookX = -0.3 * tw; face.look = tw * E; face.grin = Math.max(face.grin, E); face.browR = Math.max(face.browR, 0.6 * pose * E);
        if (pose > 0.5 && S.fidFx <= 0 && typeof FX !== 'undefined' && FX.burst) { S.fidFx = 3; try { FX.burst('sparkle', H.tip.x, H.tip.y, H.tip.z, { count: 12 }); } catch (e) { /* isteğe bağlı */ } }
        return;
      }
      if (name === 'look') { p[C.kRY] += 0.55 * ss2 * E; p[C.kRX] += 0.05 * E; face.lookX = ss2 * 1.2 * E; face.look = E; }
      else if (name === 'bounce') { const h = Math.abs(Math.sin(u * Math.PI * 6)); p[C.bY] += 0.035 * h * E; p[C.sL] += 0.25 * (1 - h) * E; p[C.sR] += 0.25 * (1 - h) * E; p[C.aLZ] += 0.25 * h * E; p[C.aRZ] -= 0.15 * h * E; face.happy = E; }   // full ^ (a held partial blend reads as grey, half-shut eyes)
      else if (name === 'sword') { p[C.aRX] += (-1.05 - p[C.aRX]) * E; p[C.aRY] += (0.35 - p[C.aRY]) * E; p[C.fR] += (-1.45 - p[C.fR]) * E; p[C.wX] += (0.3 + 0.25 * Math.sin(u * 14) - p[C.wX]) * E; p[C.wY] += 0.6 * Math.sin(u * 9) * E; p[C.kRX] += 0.2 * E; p[C.kRY] -= 0.2 * E; face.lookX = -0.6 * E; face.lookY = -0.6 * E; face.look = E; face.grin = 0.6 * E; }
      else if (name === 'wave') { p[C.aLX] += (-2.45 - p[C.aLX]) * E; p[C.aLZ] += (0.55 - p[C.aLZ]) * E; p[C.fL] += (-0.55 + 0.45 * Math.sin(u * Math.PI * 10) - p[C.fL]) * E; p[C.kRZ] += 0.1 * E; face.happy = E; face.grin = E; }
      else if (name === 'stretch') { const k = sstep(0, 0.35, u) * (1 - sstep(0.75, 1, u)); p[C.aLX] += (-2.8 - p[C.aLX]) * k; p[C.aRX] += (-2.7 - p[C.aRX]) * k; p[C.aLZ] += 0.3 * k; p[C.aRZ] -= 0.3 * k; p[C.fL] += (-0.2 - p[C.fL]) * k; p[C.fR] += (-0.3 - p[C.fR]) * k; p[C.kRX] -= 0.25 * k; p[C.bY] += 0.02 * k; p[C.cRX] -= 0.1 * k; face.blink = 0.85 * k; face.o = k; }
      else if (name === 'scratch') { p[C.aLX] += (-2.3 - p[C.aLX]) * E; p[C.aLY] += (0.5 - p[C.aLY]) * E; p[C.aLZ] += (0.35 - p[C.aLZ]) * E; p[C.fL] += (-2.1 + 0.18 * Math.sin(u * 60) - p[C.fL]) * E; p[C.kRZ] -= 0.14 * E; p[C.kRX] += 0.04 * E; face.squint = 0.4 * E; face.lookY = 0.7 * E; face.lookX = -0.4 * E; face.look = E; }
    }

    // (Pırıl) kısa tepkiler — tek yuva, öncelik: oy (3) > tada (2) > joy (1). u: 0..1 ilerleme; env: yumuşak giriş/çıkış.
    const RE_PRI = { oy: 3, tada: 2, zafer: 2, fist: 1, hop: 1, twirl: 1, dusun: 1, bak: 1, omuz: 1 };
    function react(name, d, wait) {
      const R = S.re;
      if (R.name && (RE_PRI[R.name] || 0) > (RE_PRI[name] || 0)) return false;
      R.name = name; R.t = 0; R.d = d; R.wait = wait || 0; R.fx = false; R.q = 0;
      return true;
    }
    function reactPose(p, name, u, face) {
      const env = sstep(0, 0.15, u) * (1 - sstep(0.8, 1, u));
      if (name === 'oy') {   // "oyy": küçük geri sekme, sol el başına gider, baş iki kez sallanır, sonunda "iyiyim" gülümsemesi
        const hand = sstep(0.05, 0.25, u) * (1 - sstep(0.7, 0.95, u));
        p[C.bZ] -= 0.04 * Math.sin(Math.PI * clamp(u / 0.35, 0, 1)); p[C.bY] -= 0.03 * env; p[C.sL] += 0.2 * env; p[C.sR] += 0.2 * env; p[C.tLX] -= 0.1 * env; p[C.tRX] -= 0.1 * env;
        p[C.aLX] += (-2.5 - p[C.aLX]) * hand; p[C.aLY] += (0.55 - p[C.aLY]) * hand; p[C.aLZ] += (0.25 - p[C.aLZ]) * hand; p[C.fL] += (-2.05 - p[C.fL]) * hand;
        p[C.kRZ] += 0.14 * Math.sin(u * TAU * 2) * (1 - u) * env; p[C.kRX] += 0.08 * env;
        if (u < 0.6) { face.wince = Math.max(face.wince, env); face.o = Math.max(face.o, 0.7 * env); face.blush = Math.max(face.blush, 0.6 * env); }
        else { face.grin = Math.max(face.grin, env); face.happy = Math.max(face.happy, 0.6 * env); }
      } else if (name === 'tada') {   // "ta-da": zıplayarak bir tur döner, sonra kollar açık gösteri pozu
        const sp = clamp(u / 0.55, 0, 1), pose = sstep(0.5, 0.65, u) * (1 - sstep(0.88, 1, u));
        p[C.bRY] += TAU * easeIO(sp); p[C.bY] += 0.14 * Math.sin(Math.PI * sp) * (u < 0.55 ? 1 : 0);
        p[C.aLX] += (-1.9 - p[C.aLX]) * Math.max(pose, 0.5 * env); p[C.aLZ] += (1.05 - p[C.aLZ]) * Math.max(pose, 0.4 * env);
        p[C.aRX] += (-1.7 - p[C.aRX]) * pose; p[C.aRZ] += (-0.9 - p[C.aRZ]) * pose; p[C.fL] += (-0.2 - p[C.fL]) * pose; p[C.fR] += (-0.3 - p[C.fR]) * pose;
        p[C.kRX] -= 0.1 * pose; p[C.tLX] -= 0.15 * pose; p[C.sL] += 0.15 * pose;
        face.grin = Math.max(face.grin, env); face.happy = Math.max(face.happy, env); face.blush = Math.max(face.blush, 0.7 * env); face.browR = Math.max(face.browR, 0.5 * pose);
        if (pose > 0.5 && !S.re.fx && typeof FX !== 'undefined' && FX.burst) { S.re.fx = true; headC.getWorldPosition(_w); try { FX.burst('sparkle', _w.x, _w.y + 0.25, _w.z, { count: 6 }); } catch (e) { /* isteğe bağlı */ } }
      } else if (name === 'fist') {   // sol yumruk havaya iki kez: "yaşasın!"
        const pump = Math.abs(Math.sin(u * Math.PI * 2));
        p[C.aLX] += (-2.6 - p[C.aLX]) * env; p[C.aLZ] += (0.35 - p[C.aLZ]) * env; p[C.fL] += (-0.9 + 0.7 * pump - p[C.fL]) * env;
        p[C.bY] += 0.03 * pump * env; p[C.kRX] -= 0.08 * env;
        face.grin = Math.max(face.grin, env); face.happy = Math.max(face.happy, env); face.browR = Math.max(face.browR, 0.5 * env);
      } else if (name === 'hop') {   // küçük sevinç zıplaması, kollar yarım havada
        const hp = Math.sin(Math.PI * clamp((u - 0.1) / 0.6, 0, 1));
        p[C.bY] += 0.12 * hp; p[C.sL] += 0.35 * (env - hp) * 0.8; p[C.sR] += 0.35 * (env - hp) * 0.8;
        p[C.aLX] += (-2.2 - p[C.aLX]) * env; p[C.aLZ] += 0.4 * env; p[C.aRZ] -= 0.25 * env;
        face.happy = Math.max(face.happy, env); face.grin = Math.max(face.grin, env); face.blush = Math.max(face.blush, 0.5 * env);
      } else if (name === 'twirl') {   // yerinde mutlu bir fırıl dönüş
        p[C.bRY] += TAU * easeIO(clamp((u - 0.05) / 0.75, 0, 1)); p[C.bY] += 0.04 * Math.sin(u * Math.PI * 4) * env;
        p[C.aLZ] += 0.7 * env; p[C.aRZ] -= 0.5 * env; p[C.kRX] -= 0.06 * env;
        face.happy = Math.max(face.happy, env); face.grin = Math.max(face.grin, env);
      } else if (name === 'dusun') {   // (G4) düşünür: sağ el çenede, baş yana yatık, gözler yukarı-yana, kaşlar kalkık
        const nod = sstep(0.55, 0.65, u) * (1 - sstep(0.68, 0.8, u));
        p[C.aRX] += (-1.55 - p[C.aRX]) * env; p[C.aRY] += (0.55 - p[C.aRY]) * env; p[C.aRZ] += (-0.1 - p[C.aRZ]) * env; p[C.fR] += (-2.15 - p[C.fR]) * env;
        p[C.kRZ] += 0.2 * env; p[C.kRX] -= 0.05 * env + 0.1 * nod; p[C.cRZ] -= 0.04 * env; p[C.bRY] += 0.12 * env;
        p[C.hRZ] += 0.05 * env; p[C.tRX] -= 0.06 * env; p[C.sR] += 0.1 * env;
        face.look = env; face.lookX = -0.7; face.lookY = 0.75; face.small = Math.max(face.small, env * (1 - nod)); face.browR = Math.max(face.browR, 0.7 * env);
        if (nod > 0.2) { face.grin = Math.max(face.grin, nod); face.happy = Math.max(face.happy, 0.6 * nod); }
      } else if (name === 'bak') {   // (G4) "bak bak!": gövde ve baş yana döner, sağ kol uzanıp işaret eder, hafif ayak ucuna kalkar
        const pt = sstep(0.1, 0.3, u) * (1 - sstep(0.75, 0.95, u)), jig = Math.sin(u * 30) * 0.03 * pt;
        p[C.bRY] += 0.3 * pt; p[C.kRY] += 0.35 * pt; p[C.cRY] += 0.12 * pt;
        p[C.aRX] += (-1.5 - p[C.aRX]) * pt; p[C.aRY] += (-0.35 - p[C.aRY]) * pt; p[C.aRZ] += (-0.2 - p[C.aRZ]) * pt; p[C.fR] += (-0.12 + jig * 4 - p[C.fR]) * pt;
        p[C.aLZ] += 0.12 * pt; p[C.bY] += 0.015 * pt; p[C.kRX] -= 0.08 * pt; p[C.cRX] -= 0.04 * pt;
        face.look = pt; face.lookX = -0.9; face.lookY = 0.1; face.o = Math.max(face.o, 0.6 * pt); face.browR = Math.max(face.browR, 0.8 * pt);
      } else if (name === 'omuz') {   // (G4) omuz silker: kollar yana açık, omuzlar kalkık, baş yana, "bilmem"
        const sh = Math.sin(Math.PI * clamp((u - 0.15) / 0.5, 0, 1)), shake = Math.sin(u * TAU * 2.5) * env;
        p[C.aLZ] += 0.55 * sh; p[C.aRZ] -= 0.55 * sh; p[C.aLX] -= 0.25 * sh; p[C.aRX] -= 0.25 * sh; p[C.fL] -= 0.7 * sh; p[C.fR] -= 0.7 * sh;
        p[C.cRX] -= 0.05 * sh; p[C.bY] += 0.012 * sh; p[C.kRZ] += 0.18 * shake; p[C.kRX] += 0.04 * sh; p[C.cRZ] += 0.03 * shake;
        face.o = Math.max(face.o, 0.4 * sh); face.browR = Math.max(face.browR, 0.9 * sh); face.small = Math.max(face.small, 0.5 * sh * (1 - face.o));
      } else if (name === 'zafer') {   // (G4) zafer: çömelip yaylanır, iki kol havada zıplar, havada yıldız, iner ve kahraman pozu
        const cr = sstep(0, 0.16, u) * (1 - sstep(0.16, 0.26, u)), air = Math.sin(Math.PI * clamp((u - 0.22) / 0.4, 0, 1)), ld = sstep(0.62, 0.7, u) * (1 - sstep(0.7, 0.85, u)), hero = sstep(0.7, 0.8, u) * (1 - sstep(0.9, 1, u));
        p[C.bY] += -0.07 * cr + 0.34 * air - 0.05 * ld; p[C.sL] += 0.9 * cr + 0.5 * ld; p[C.sR] += 0.9 * cr + 0.5 * ld; p[C.tLX] -= 0.5 * cr + 0.3 * ld; p[C.tRX] -= 0.5 * cr + 0.3 * ld; p[C.bRX] += 0.25 * cr;
        const up = Math.max(air, 0.6 * hero);
        p[C.aLX] += (-2.8 - p[C.aLX]) * up; p[C.aRX] += (-2.8 - p[C.aRX]) * up; p[C.aLZ] += 0.4 * up; p[C.aRZ] -= 0.4 * up; p[C.fL] += (-0.15 - p[C.fL]) * up; p[C.fR] += (-0.15 - p[C.fR]) * up;
        p[C.aLX] += 0.9 * cr; p[C.aRX] += 0.9 * cr; p[C.kRX] -= 0.12 * up; p[C.cRX] -= 0.1 * up; p[C.bRY] += 0.35 * hero;
        face.happy = Math.max(face.happy, env); face.grin = Math.max(face.grin, env); face.blush = Math.max(face.blush, 0.8 * env);
        if (air > 0.8 && !S.re.fx && typeof FX !== 'undefined' && FX.burst) { S.re.fx = true; headC.getWorldPosition(_w); try { FX.burst('sparkle', _w.x, _w.y + 0.3, _w.z, { count: 8 }); } catch (e) { /* isteğe bağlı */ } }
      }
    }
    const JOYS = ['fist', 'hop', 'twirl'];
    function joy(big) {   // huysuz neşelenince: ara sıra (bossta her zaman), çeşitli, art arda aynısı değil
      if (!big && (S.joyCool > 0 || Math.random() > 0.3)) return;
      let n = JOYS[Math.floor(Math.random() * JOYS.length)];
      if (n === S.re.last) n = JOYS[(JOYS.indexOf(n) + 1) % JOYS.length];
      if (react(big ? 'hop' : n, big ? 0.9 : 0.75, big ? 0.9 : 0.3)) { S.re.last = n; S.joyCool = 5 + Math.random() * 4; }
    }

    function update(dt, st) {
      st = st || {};
      dt = Math.min(Math.max(dt || 0, 0), 0.1);
      snap = dt < 1e-6; udt = dt;   // update(0, st) = settled pose for st (all blends jump to their targets)
      const t = (S.t += dt);
      if (KASK.on) kaskTick(t);
      const move = clamp(st.move || 0, 0, 1), dead = !!st.dead, spin = !!st.spin && !dead, cheer = !!st.cheer && !dead;
      const idleT = st.idleT || 0;
      S.wRun = dmp(S.wRun, dead ? 0 : move, 12);
      // (cila) adım sıklığı gerçek yer hızından: adım boyu × sıklık = hız, yere basan ayak kaymaz (eskiden tam hızda
      // ayaklar yerden hızlı geri kayıyordu, yavaşta öne kayıyordu). Duvara dayanınca yerinde yavaşça koşar.
      { const rx = root.position.x, rz = root.position.z, d = S.pxPrev === undefined ? 1e9 : Math.hypot(rx - S.pxPrev, rz - S.pzPrev);
        if (dt <= 0 || d > 2.5) S.gv = move;
        else S.gv = damp(S.gv === undefined ? move : S.gv, Math.min(1.6, d / dt / (5.2 * (root.scale.x || 1.15) / 1.15)), 10, dt);
        S.pxPrev = rx; S.pzPrev = rz; }
      S.ph += dt * 12.8 * clamp(Math.max(S.gv, 0.6 * move) / Math.max(S.wRun, 0.35), 0.45, 1.35) * (S.wRun > 0.02 ? 1 : 0);
      S.wDead = dmp(S.wDead, dead ? 1 : 0, dead ? 4.5 : 7);
      if ((S.wDead > 0.3) !== !!S.hatNap) { S.hatNap = S.wDead > 0.3; kostVis(); }
      S.wSpin = dmp(S.wSpin, spin ? 1 : 0, 12);
      S.wCheer = dmp(S.wCheer, cheer ? 1 : 0, 9);
      S.wKucak = dmp(S.wKucak, S.kucak && !dead ? 1 : 0, 6);
      S.hurt = Math.max(clamp(st.hurt || 0, 0, 1), S.hurt - dt * 4);
      // spin angle: keeps turning until the revolution is complete
      if (spin) S.spinA += dt * 19;
      else if (S.spinA > 0) { const nx = Math.ceil(S.spinA / TAU - 1e-4) * TAU; S.spinA = Math.min(nx, S.spinA + dt * 17); if (S.spinA >= nx - 1e-4) S.spinA = 0; }
      if (S.spinA > TAU * 50) S.spinA -= TAU * 40;

      // ── body pose ──
      idlePose(P, t);
      if (S.wRun > 0.001) { runPose(Q, S.ph, Math.max(S.wRun, 0.35)); lerpInto(P, Q, Math.min(1, S.wRun * 2.5)); }
      for (const k in face) face[k] = 0;
      // idle fidgets
      let fidTarget = 0;
      if (idleT > 2.5 && S.wRun < 0.05 && !dead && !spin && !cheer) {
        const ft = idleT - 2.5, per = 4.4, act = 2.6, i = Math.floor(ft / per), u = (ft - i * per) / act;
        if (u < 1) {
          const happy = ft > 6.5 && (i & 1), name = S.fidForce || (happy ? HAPPY[(i >> 1) % HAPPY.length] : FIDGETS[i % FIDGETS.length]);
          if (S.fidSlot !== i) { S.fidSlot = i; S.fidName = name; S.fidYaw = 0; S.fidFx = 0;
            const tgt = name === 'wavePiril' && typeof GAME !== 'undefined' && GAME.Bilbo && GAME.Bilbo.root ? GAME.Bilbo.root : null;   // (Pırıl: motorda Bilbo adıyla)
            if (tgt) {   // hedefe dönme açısı (gövde, köke göre)
              tgt.getWorldPosition(_w); root.getWorldPosition(_a);
              if (Number.isFinite(_w.x)) S.fidYaw = clamp(wrapPI(Math.atan2(_w.x - _a.x, _w.z - _a.z) - root.rotation.y), -1.6, 1.6);
            } else if (name === 'wavePiril') S.fidName = 'hops';
          }
          S.fidI = 0; S.fidU = u; fidTarget = 1;
        }
      }
      S.fidW = dmp(S.fidW, fidTarget, fidTarget ? 6 : 10);
      S.fidFx = (S.fidFx || 0) - dt;
      if (S.fidW > 0.01 && S.fidName) { const u = S.fidU; fidget(P, S.fidName, u, S.fidW * sstep(0, 0.18, u) * (1 - sstep(0.82, 1, u)), face); }
      // attack (horizontal slash, alternating direction)
      if (st.attack >= 0 && !dead) { S.atkK = st.attack; S.atkDir = st.swingDir < 0 ? -1 : 1; S.atkW = 1; }
      else S.atkW = dmp(S.atkW, 0, 14);
      if (S.atkW > 0.01 && S.atkK >= 0) {
        if (st.attack >= 0) S.atkBig = !!st.big;
        const k = S.atkK, A = S.atkBig ? OVERHEAD : SLASH[S.atkDir > 0 ? 1 : '-1'];
        // (Pırıl) daha akıcı ve okunur: kısa hazırlık (0–0,18), yumuşak hızlanan vuruş (0,18–0,48), uzun yavaşlayan devam (0,48–0,72),
        // sonra dinlenme pozuna yumuşak dönüş
        if (k < 0.18) keysBetween(Q, P, {}, A.B, sstep(0, 1, k / 0.18));
        else if (k < 0.48) { keysBetween(Q, P, A.B, A.C, easeIO((k - 0.18) / 0.3)); }
        else if (k < 0.72) { keysBetween(Q, P, A.C, A.D, sstep(0, 1, (k - 0.48) / 0.24)); }
        else keysBetween(Q, P, A.D, A.D, 0);
        const w = S.atkW * (1 - sstep(0.66, 1, k));
        lerpInto(P, Q, w, w * (1 - (S.atkBig ? 0.35 : 0.7) * S.wRun));
        if (S.atkBig) P[C.bY] += 0.2 * Math.sin(Math.PI * clamp((k - 0.06) / 0.42, 0, 1)) * w;   // zıplama: yukarıda kaldırır, inerken vurur
        else P[C.bZ] += 0.06 * Math.sin(Math.PI * clamp((k - 0.12) / 0.5, 0, 1)) * w;            // vuruş anında gövde öne atılır
        const wid = S.eq.weapon ? baseId(S.eq.weapon.item) : null;
        if (wid && SPIN_W[wid]) P[C.wY] += TAU * 2 * easeOut(clamp((k - 0.1) / 0.6, 0, 1)) * w;   // oklava elde döner
        if (k > 0.1 && k < 0.7) { face.grin = Math.max(face.grin, w); face.browT = -0.8 * w; face.squint = 0.25 * w; if (S.atkBig) face.o = Math.max(face.o, sstep(0.3, 0.45, k) * w); }
      }
      // cast (both hands forward)
      if (st.cast >= 0 && !dead) { S.castK = st.cast; S.castW = 1; } else S.castW = dmp(S.castW, 0, 12);
      if (S.castW > 0.01 && S.castK >= 0) {
        const k = S.castK;
        if (k < 0.28) { keysBetween(Q, P, {}, CAST.G, easeOut(k / 0.28)); }
        else if (k < 0.48) keysBetween(Q, P, CAST.G, CAST.T, easeOut((k - 0.28) / 0.2));
        else keysBetween(Q, P, CAST.T, CAST.T, 0);
        const w = S.castW * (1 - sstep(0.72, 1, k));
        lerpInto(P, Q, w, w * (1 - 0.7 * S.wRun));
        face.o = Math.max(face.o, w * sstep(0.2, 0.4, k)); face.browR = 0.7 * w;
      }
      // whirlwind
      if (S.wSpin > 0.01) {
        Q.set(P); for (const k in SPIN) Q[k] = SPIN[k];
        Q[C.bY] = -0.02 + 0.015 * Math.sin(t * 22);
        lerpInto(P, Q, S.wSpin);
        face.happy = Math.max(face.happy, S.wSpin); face.grin = Math.max(face.grin, S.wSpin); face.blush = S.wSpin * 0.5;
      }
      P[C.bRY] += S.spinA;
      // cheer: hop with both arms up
      if (S.wCheer > 0.01) {
        const j = Math.abs(Math.sin(t * 7.5));
        Q.set(P); for (const k in CHEER) Q[k] = CHEER[k];
        Q[C.bY] = 0.13 * j; Q[C.sL] = 0.2 + 0.6 * (1 - j); Q[C.sR] = 0.2 + 0.6 * (1 - j); Q[C.tLX] = -0.2 * (1 - j); Q[C.tRX] = -0.2 * (1 - j);
        Q[C.bRX] = 0; Q[C.bZ] = 0;
        lerpInto(P, Q, S.wCheer, S.wCheer);
        face.happy = Math.max(face.happy, S.wCheer); face.grin = Math.max(face.grin, S.wCheer); face.browR = 0.6 * S.wCheer; face.blush = Math.max(face.blush, 0.7 * S.wCheer);
      }
      // (Fener) kucak pozu: kollar aşağıda, öne uzanıp Pırıl'ı alttan taşır (Pırıl'ı örtmez); bakış hafif aşağı. H.kucak(true) ile
      if (S.wKucak > 0.01) {
        Q.set(P);
        Q[C.aLX] = -0.55; Q[C.aRX] = -0.55; Q[C.aLY] = -0.1; Q[C.aRY] = 0.1; Q[C.aLZ] = 0.1; Q[C.aRZ] = -0.1; Q[C.fL] = -1.15; Q[C.fR] = -1.15; Q[C.fLZ] = 0.12; Q[C.fRZ] = -0.12;
        Q[C.kRX] = -0.1; Q[C.cRX] = 0.04;
        lerpInto(P, Q, S.wKucak, S.wKucak);
        face.happy = Math.max(face.happy, 0.5 * S.wKucak);
      }
      // hurt recoil (additive)
      const h = S.hurt * (1 - S.wDead);
      if (h > 0.001) {
        P[C.bRX] -= 0.3 * h; P[C.bZ] -= 0.05 * h; P[C.bY] -= 0.02 * h; P[C.kRX] -= 0.12 * h; P[C.cRX] -= 0.12 * h;
        P[C.aLX] -= 0.7 * h; P[C.aLZ] += 0.5 * h; P[C.aRX] -= 0.35 * h; P[C.aRZ] -= 0.35 * h; P[C.fL] -= 0.4 * h;
        P[C.kRZ] += 0.04 * Math.sin(t * 16) * h;   // (Pırıl) yumuşak sallanma (sert titreme değil)
        if (S.hurt > 0.25) { face.wince = 1; face.o = Math.max(face.o, 1); face.browT = 1; face.blush = 0.6; }
      }
      // (Pırıl) kısa tepkiler (oy / ta-da / sevinç); saldırı, büyü, kasırga, binme, uyku sırasında bekler ("oy" hariç)
      S.joyCool -= dt; S.oyCool -= dt;
      { const R = S.re;
        if (R.name) {
          const busy = (R.name !== 'oy' && (st.attack >= 0 || st.cast >= 0 || S.atkW > 0.3 || S.castW > 0.3)) || ((R.name === 'tada' || R.name === 'twirl') && S.wRun > 0.3) || spin || dead || S.wRide > 0.3 || S.teamT > 0;
          if (R.wait > 0) R.wait -= dt;
          else if (!busy) { R.t += dt; const u = R.t / R.d; if (u >= 1) R.name = null; else reactPose(P, R.name, u, face); }
          else if (R.name === 'tada' && R.t === 0 && (R.q = (R.q || 0) + dt) < 3) { /* ta-da kuyrukta: Feza durunca (≤ 3 s) oynar */ }
          else R.name = null;   // yarıda kesilen ya da bekleyip süresi dolan tepki atlanır
        } }
      // asleep: curled up on his side, lying left-right on screen (head west) with the face turned to the camera
      if (S.wDead > 0.001) {
        const ry = root.rotation.y, br = Math.sin(t * 1.6), c = Math.cos(ry), s = Math.sin(ry);
        Q.set(BASE);
        Q[C.bRY] = wrapPI(-ry); Q[C.bRZ] = SLEEP.bRZ; Q[C.bRX] = SLEEP.bRX; Q[C.bY] = SLEEP.bY;
        Q[C.bX] = SLEEP.bX * c - SLEEP.bZ * s; Q[C.bZ] = SLEEP.bX * s + SLEEP.bZ * c;
        for (const k in SLEEP.P) Q[k] = SLEEP.P[k];
        Q[C.cRX] += 0.035 * br;
        const w = sstep(0, 1, S.wDead);
        P[C.bRY] = wrapPI(P[C.bRY]);
        lerpInto(P, Q, w);
        face.blink = Math.max(face.blink, w); face.small = w; face.blush = Math.max(face.blush, 0.4 * w);
        S.zzzT -= dt;
        if (dead && S.wDead > 0.85 && S.zzzT <= 0) {
          S.zzzT = 1.3;
          if (typeof FX !== 'undefined' && FX.burst) { headC.getWorldPosition(_v); try { FX.burst('zzz', _v.x, _v.y + 0.25, _v.z, {}); } catch (e) { /* optional */ } }
        }
      }
      // The spellblade casts with his left hand; the sword stays ready at his right side.
      if (S.eq.offhand && S.castW > 0.01 && !dead) {
        const w = S.castW * (1 - sstep(0.72, 1, S.castK));
        P[C.aLX] = lerp(P[C.aLX], -1.55, w); P[C.aLY] = lerp(P[C.aLY], -0.12, w); P[C.fL] = lerp(P[C.fL], -0.08, w);
        P[C.aRX] = lerp(P[C.aRX], -0.15, w); P[C.aRY] = lerp(P[C.aRY], 0, w); P[C.fR] = lerp(P[C.fR], -0.35, w);
      }
      // Bilbo'ya binme (st.ride 0..1): bacaklar iki yana açık, dizler bükük, eller öne (Bilbo'nun boynuna), gövde öne eğik.
      // Oyun H.root'u eyerin yüksekliğine koyar; kasık (eşofmanın ağı) kökte durur.
      S.wRide = dmp(S.wRide || 0, dead ? 0 : clamp(st.ride || H._rideTest || 0, 0, 1), 8);
      if (S.wRide > 0.001) {
        const w = S.wRide, bob = Math.sin(t * 13), arms = w * (1 - Math.max(S.atkW, S.castW, S.wSpin));
        const L = (i, v, k = w) => { P[i] += (v - P[i]) * k; };
        L(C.bY, -0.355 + 0.012 * bob); L(C.bX, 0); L(C.bZ, 0); L(C.bRX, 0.2 + 0.03 * bob); L(C.bRZ, 0);
        L(C.hRX, 0); L(C.hRY, 0); L(C.hRZ, 0);
        L(C.tLX, -0.5); L(C.tRX, -0.5); L(C.tLZ, 1.05); L(C.tRZ, -1.05); L(C.sL, 1.0 + 0.08 * bob); L(C.sR, 1.0 + 0.08 * bob);
        L(C.aLX, -1.0, arms); L(C.aRX, -1.0, arms); L(C.aLZ, 0.22, arms); L(C.aRZ, -0.22, arms); L(C.aLY, 0, arms); L(C.aRY, 0, arms);
        L(C.fL, -0.5, arms); L(C.fR, -0.5, arms); L(C.kRX, -0.22 - 0.03 * bob); L(C.cRX, 0.05);
        face.happy = Math.max(face.happy, w * (0.5 + 0.5 * (bob > 0.3 ? 1 : 0))); face.grin = Math.max(face.grin, w); face.blush = Math.max(face.blush, 0.6 * w);
      }
      // Takım Hamlesi: Aytuğ Hala ile el ele zıplama (H.teamJump(süre, taraf): taraf +1 = Hala Feza'nın solunda)
      if (S.teamT > 0) {
        S.teamT = Math.max(0, S.teamT - dt);
        const u = 1 - S.teamT / S.teamD, sd = S.teamSide, crouch = sstep(0, 0.2, u) * (1 - sstep(0.2, 0.3, u)), air = Math.sin(Math.PI * clamp((u - 0.22) / 0.6, 0, 1)), land = sstep(0.8, 0.88, u) * (1 - sstep(0.9, 1, u));
        const w = Math.min(1, u / 0.12, (1 - u) / 0.1 + 0.01);
        P[C.bY] += (-0.08 * crouch + 0.42 * air - 0.05 * land) * w; P[C.sL] += (0.8 * crouch + 0.6 * air * 0.5 + 0.7 * land) * w; P[C.sR] += (0.8 * crouch + 0.3 * air + 0.7 * land) * w;
        P[C.tLX] -= (0.4 * crouch + 0.35 * air + 0.4 * land) * w; P[C.tRX] -= (0.4 * crouch + 0.2 * air + 0.4 * land) * w;
        // Hala tarafındaki el yana-aşağı uzanır (el ele), öbür kol havada
        const hand = sd > 0 ? 'L' : 'R', free = sd > 0 ? 'R' : 'L', sg = sd > 0 ? 1 : -1;
        P[C['a' + hand + 'X']] += (-0.35 - P[C['a' + hand + 'X']]) * w; P[C['a' + hand + 'Z']] += (sg * 0.85 - P[C['a' + hand + 'Z']]) * w; P[C['f' + hand]] += (-0.15 - P[C['f' + hand]]) * w;
        P[C['a' + free + 'X']] += (-2.7 - P[C['a' + free + 'X']]) * air * w; P[C['a' + free + 'Z']] += (-sg * 0.3 - P[C['a' + free + 'Z']]) * air * w;
        P[C.bRY] += sd * 0.35 * (1 - air) * w; P[C.kRY] += sd * 0.3 * w;
        face.happy = Math.max(face.happy, air * w); face.grin = Math.max(face.grin, w); face.blush = Math.max(face.blush, 0.8 * w);
      }
      // ifadeler: sevinç, şaşkınlık, kararlılık (H.express) + göz kırpma
      if (S.exprT > 0 && !dead) {
        S.exprT -= dt;
        const e = Math.min(1, S.exprT / 0.25, (S.exprD - S.exprT) / 0.12 + 0.01);
        if (S.expr === 'sevinc') { face.happy = Math.max(face.happy, e); face.grin = Math.max(face.grin, e); face.blush = Math.max(face.blush, 0.8 * e); face.browR = Math.max(face.browR, 0.6 * e); P[C.kRZ] += 0.08 * e * Math.sin(t * 9); }
        else if (S.expr === 'saskin') { face.o = Math.max(face.o, e); face.browR = Math.max(face.browR, e); face.grin *= 1 - e; face.happy *= 1 - e; P[C.kRX] -= 0.08 * e; }
        else if (S.expr === 'kararli') { face.browT = Math.min(face.browT, -0.9 * e); face.squint = Math.max(face.squint, 0.35 * e); face.small = Math.max(face.small, e * (1 - face.grin)); P[C.kRX] += 0.06 * e; P[C.cRX] -= 0.04 * e; }
      }
      if (S.winkT > 0) { S.winkT = Math.max(0, S.winkT - dt); const u = 1 - S.winkT / 0.42; U.fzWink.value = Math.sin(Math.PI * clamp(u * 1.15, 0, 1)); face.grin = Math.max(face.grin, 0.8); }
      else U.fzWink.value = 0;
      // ── (G4) havada / iniş / taşıma / kapı çalma / eğilip alma / koşuda öne yaslanma ──
      {
        const ry = root.position.y;
        if (S.yPrev === null || dt <= 0 || Math.abs(ry - S.yPrev) > 2.5) { S.yPrev = ry; S.vy = 0; }
        else { S.vy = damp(S.vy, (ry - S.yPrev) / dt, 20, dt); S.yPrev = ry; }
        const inAir = !dead && S.wRide < 0.05 && !S.kucak && (Math.abs(S.vy) > 0.9 || (S.airW > 0.5 && Math.abs(S.vy) > 0.25));
        S.airW = dmp(S.airW, inAir ? 1 : 0, inAir ? 16 : 12);
        if (inAir) { S.fallV = Math.min(S.fallV, S.vy); S.wasAir = true; }
        else if (S.wasAir) {   // iniş: çömelir, yaylanır, minik toz
          S.wasAir = false; const f = -S.fallV; S.fallV = 0;
          if (f > 1.6) {
            S.landT = 0.36; S.landA = clamp(f / 5.5, 0.4, 1);
            if (typeof FX !== 'undefined' && FX.burst) { root.getWorldPosition(_w); try { FX.burst('step', _w.x, _w.y + 0.02, _w.z, { count: 3, scale: 1.2 }); } catch (e) { /* isteğe bağlı */ } }
          }
        }
        // havada
        const aw = S.airW;
        if (aw > 0.01) {
          const up = clamp(S.vy / 3.5, 0, 1), dn = clamp(-S.vy / 3.5, 0, 1), mid = 1 - Math.max(up, dn) * 0.6, L = (i, v, k) => { P[i] += (v - P[i]) * k; };
          L(C.aLX, -2.3 * up - 0.5 * (1 - up), aw); L(C.aRX, -2.0 * up - 0.4 * (1 - up), aw); L(C.aLZ, 0.55 + 0.5 * dn, aw); L(C.aRZ, -0.55 - 0.5 * dn, aw);
          L(C.fL, -0.3 - 0.4 * dn, aw); L(C.fR, -0.3 - 0.4 * dn, aw);
          L(C.tLX, -0.75 * up - 0.28 * (1 - up), aw); L(C.tRX, 0.25 * up - 0.15 * dn, aw); L(C.sL, 1.1 * up + 0.5 * (1 - up), aw); L(C.sR, 0.7 * up + 0.35 * dn + 0.2, aw);
          L(C.bRX, 0.06 * up - 0.06 * dn, aw); L(C.kRX, -0.12 * up + 0.08 * dn, aw); L(C.cRX, -0.05 * up, aw); L(C.tLZ, 0.1 * dn, aw); L(C.tRZ, -0.1 * dn, aw);
          face.o = Math.max(face.o, aw * (up * 0.9 + dn * 0.5) * mid); face.browR = Math.max(face.browR, aw * (0.7 * up + 0.5 * dn)); face.grin = Math.max(face.grin, aw * up * 0.6);
        }
        // iniş çömelmesi
        if (S.landT > 0) {
          S.landT = Math.max(0, S.landT - dt);
          const u = 1 - S.landT / 0.36, e = sstep(0, 0.22, u) * (1 - sstep(0.22, 1, u)), A = S.landA * (1 - 0.55 * S.wRun) * (S.wDead > 0.5 ? 0 : 1);
          P[C.bY] -= 0.075 * A * e; P[C.sL] += 0.95 * A * e; P[C.sR] += 0.95 * A * e; P[C.tLX] -= 0.55 * A * e; P[C.tRX] -= 0.55 * A * e; P[C.bRX] += 0.14 * A * e;
          P[C.aLZ] += 0.3 * A * e; P[C.aRZ] -= 0.3 * A * e; P[C.aLX] -= 0.3 * A * e; P[C.aRX] -= 0.3 * A * e; P[C.kRX] -= 0.05 * A * e; face.small = Math.max(face.small, 0.5 * A * e);
          S.sqv = Math.max(S.sqv, 0.1 * A * e);
        }
        // taşıma (st.carry): iki kol önde, göğüs hizasında; hafif geriye yaslanır
        const carryNow = st.carry !== undefined ? st.carry : (typeof GAME !== 'undefined' && GAME && GAME.nesne && GAME.nesne.tasinan && GAME.H === H ? 1 : 0);
        S.wCarry = dmp(S.wCarry, carryNow && !dead ? clamp(carryNow, 0, 1) : 0, 9);
        if (S.wCarry > 0.01) {
          const w = S.wCarry * (1 - Math.max(S.atkW, S.castW, S.wSpin)), bob = Math.sin(S.ph * 2) * S.wRun, L = (i, v, k) => { P[i] += (v - P[i]) * k; };
          L(C.aLX, -1.0 + 0.04 * bob, w); L(C.aRX, -1.0 + 0.04 * bob, w); L(C.aLZ, 0.1, w); L(C.aRZ, -0.1, w); L(C.aLY, -0.12, w); L(C.aRY, 0.12, w);
          L(C.fL, -1.35, w); L(C.fR, -1.35, w); L(C.fLZ, 0.14, w); L(C.fRZ, -0.14, w); P[C.bRX] -= 0.07 * w; P[C.cRX] -= 0.04 * w; P[C.bY] += 0.012 * bob * w;
          face.grin = Math.max(face.grin, 0.35 * w);
        }
        // kapı çalma (H.knock() / st.knock 0..1): sağ yumruk iki kez tok tok
        if (S.knockT > 0 || st.knock > 0) {
          let u; if (st.knock > 0) u = clamp(st.knock, 0, 1); else { S.knockT = Math.max(0, S.knockT - dt); u = 1 - S.knockT / S.knockD; }
          const env = sstep(0, 0.12, u) * (1 - sstep(0.88, 1, u)), hit = Math.pow(Math.max(0, Math.sin(u * Math.PI * 4 + 0.6)), 3) * env, w = env * (1 - S.wRun * 0.7);
          P[C.aRX] += (-1.5 - P[C.aRX]) * w; P[C.aRZ] += (-0.12 - P[C.aRZ]) * w; P[C.aRY] += (0.15 - P[C.aRY]) * w; P[C.fR] += (-1.25 - 0.45 * (1 - hit) - P[C.fR]) * w;
          P[C.bRX] += 0.06 * w + 0.05 * hit; P[C.kRX] += 0.05 * w; P[C.kRZ] += 0.04 * w; P[C.bZ] += 0.015 * hit;
          face.grin = Math.max(face.grin, 0.4 * w); face.browR = Math.max(face.browR, 0.4 * w);
        }
        // eğilip alma (H.pickup() / st.pickup 0..1): çömelir, uzanır, kaldırır, zafer gibi havaya tutar
        if (S.pickT > 0 || st.pickup > 0) {
          let u; if (st.pickup > 0) u = clamp(st.pickup, 0, 1); else { S.pickT = Math.max(0, S.pickT - dt); u = 1 - S.pickT / S.pickD; }
          const dn = sstep(0, 0.28, u) * (1 - sstep(0.48, 0.66, u)), hold = sstep(0.55, 0.72, u) * (1 - sstep(0.88, 1, u)), w = (1 - S.wRun * 0.6);
          P[C.bY] -= 0.1 * dn * w; P[C.sL] += 0.9 * dn * w; P[C.sR] += 0.75 * dn * w; P[C.tLX] -= 0.55 * dn * w; P[C.tRX] -= 0.45 * dn * w; P[C.bRX] += 0.5 * dn * w; P[C.kRX] -= 0.28 * dn * w;
          P[C.aLX] += (-0.55 - P[C.aLX]) * dn * w; P[C.aRX] += (-0.6 - P[C.aRX]) * dn * w; P[C.fL] += (-0.4 - P[C.fL]) * dn * w; P[C.fR] += (-0.4 - P[C.fR]) * dn * w;
          P[C.aRX] += (-2.45 - P[C.aRX]) * hold * w; P[C.aRZ] += (-0.28 - P[C.aRZ]) * hold * w; P[C.fR] += (-0.3 - P[C.fR]) * hold * w; P[C.cRX] -= 0.06 * hold * w; P[C.kRX] -= 0.1 * hold * w;
          face.look = Math.max(face.look, 0.7 * dn); face.lookY = -0.7; face.happy = Math.max(face.happy, hold * w); face.grin = Math.max(face.grin, hold * w);
        }
        // koşuya başlarken / dururken öne-geriye yaslanma (yaylı), her adımda hafif çöküp toparlanma
        { const tgt = clamp((clamp(st.move || 0, 0, 1) - S.wRun) * 1.6, -1, 1) * (dead ? 0 : 1);
          S.lean = dmp(S.lean, tgt, 7); P[C.bRX] += 0.16 * S.lean * (1 - S.airW); P[C.bZ] += 0.01 * S.lean; P[C.kRX] -= 0.07 * S.lean; }
        // (cila) dönüşler: koşarken dönüşün içine yatar (bisikletçi gibi), baş ve gövde dönüşe önden bakar; baş dik kalır.
        // Yerinde dönerken minik adımlar atar (ayaklar yerde kaymaz).
        { const free = (1 - Math.max(S.atkW, S.castW, S.wSpin, S.wCheer, S.wKucak)) * (1 - S.wDead) * (1 - (S.wRide || 0)) * (st.sitRead ? 0 : 1);
          const yr = clamp(S.yawRate || 0, -9, 9), runK = sstep(0.15, 0.6, S.wRun) * (1 - S.airW) * free;
          S.bank = dmp(S.bank || 0, clamp(-yr * 0.032, -0.2, 0.2) * runK, 9);
          P[C.bRZ] += S.bank; P[C.hRZ] -= 0.25 * S.bank; P[C.kRZ] -= 0.55 * S.bank;
          const lead = clamp(yr * 0.05, -0.32, 0.32) * free * (0.5 + 0.5 * runK);
          P[C.kRY] += lead; P[C.cRY] += 0.35 * lead;
          const tk = sstep(0.7, 1.8, Math.abs(yr)) * (1 - sstep(0.05, 0.35, S.wRun)) * free * (1 - S.airW);
          S.turnK = dmp(S.turnK || 0, tk, tk > (S.turnK || 0) ? 14 : 6);
          if (S.turnK > 0.01) {
            S.turnPh = (S.turnPh || 0) + dt * (7 + 1.6 * Math.abs(yr));
            const a = Math.max(0, Math.sin(S.turnPh)) * S.turnK, b = Math.max(0, -Math.sin(S.turnPh)) * S.turnK;
            P[C.tLX] -= 0.38 * a; P[C.sL] += 0.7 * a; P[C.tRX] -= 0.38 * b; P[C.sR] += 0.7 * b;
            P[C.bY] += 0.012 * (a + b) - 0.008 * S.turnK; P[C.bRZ] += 0.03 * (b - a);
          } else S.turnPh = 0;
        }
        // adım: ayak yere basınca (her yarım döngüde bir) minik toz + kısa çömelme
        if (S.wRun > 0.55 && S.airW < 0.3 && !dead) {
          const n = Math.floor((S.ph - Math.PI / 2) / Math.PI);
          if (n !== S.ftN) {
            S.ftN = n; S.ftP = 1;
            if (typeof FX !== 'undefined' && FX.burst && S.wRun > 0.8 && !(n & 1)) { root.getWorldPosition(_w); try { FX.burst('step', _w.x, _w.y + 0.02, _w.z, { count: 1, scale: 0.8 }); } catch (e) { /* isteğe bağlı */ } }
          }
        } else S.ftN = Math.floor((S.ph - Math.PI / 2) / Math.PI);
        S.ftP = dmp(S.ftP, 0, 14);
        S.strv = dmp(S.strv, 0.045 * Math.max(0, S.vy) / 3.5 * S.airW, 12);
        S.sqv = dmp(S.sqv, 0, 9) + 0 * 0; S.sqv = Math.max(S.sqv, 0.02 * S.ftP * S.wRun * (1 - S.airW));
      }
      if (S.fixed) S.fixed(P, face);
      const reading = !!st.sitRead && !dead;
      if (reading) {
        // The actual game skeleton sits on the seat: thighs forward, knees bent, hands round the book.
        P.set(BASE);
        P[C.bY] = -.025; P[C.bX] = 0; P[C.bZ] = 0;
        P[C.bRX] = 0; P[C.bRY] = 0; P[C.bRZ] = 0;
        P[C.hRX] = 0; P[C.hRY] = 0; P[C.hRZ] = 0;
        P[C.cRX] = .045 + Math.sin(t*1.8)*.008; P[C.cRY] = 0; P[C.cRZ] = 0;
        P[C.tLX] = P[C.tRX] = -Math.PI/2; P[C.tLZ] = .08; P[C.tRZ] = -.08;
        P[C.sL] = P[C.sR] = Math.PI/2;
        P[C.aLX] = P[C.aRX] = -.65; P[C.aLY] = .03; P[C.aRY] = -.03;
        P[C.aLZ] = .03; P[C.aRZ] = -.03; P[C.fL] = P[C.fR] = -1.1; P[C.fLZ] = P[C.fRZ] = 0;
        P[C.kRX] = .22 + Math.sin(t*.9)*.015; P[C.kRY] = Math.sin(t*.65)*.025; P[C.kRZ] = .025;
        for (const k in face) face[k] = 0;
        face.grin = .3; face.blush = .25; face.look = 1; face.lookX = Math.sin(t*.65)*.06; face.lookY = -.65;
        if (!readingBook) readingBook = makeReadingBook();
        readingBook.rotation.x = -.08 + Math.sin(t*1.8)*.008;
      }
      if(readingBook) readingBook.visible = reading;
      wSlot.visible = offSlot.visible = capeSlot.visible = !reading;
      applyPose(P);
      { const sy = 1 - S.sqv + S.strv, sx = 1 / Math.sqrt(Math.max(0.5, sy)); B.root.scale.set(sx, sy, sx); }   // (G4) ezilme / uzama

      // ── face ──
      S.blinkT -= dt;
      if (S.blinkT <= 0) { S.blinkDur = 0.17; S.blinkT = Math.random() < 0.18 ? 0.25 : 1.8 + Math.random() * 3.2; }
      let bl = 0;
      if (S.blinkDur > 0) { S.blinkDur -= dt; const u = 1 - S.blinkDur / 0.17; bl = u < 0.35 ? u / 0.35 : u < 0.5 ? 1 : 1 - (u - 0.5) / 0.5; }
      // (G4) varsayılan yüz (tüm durumlar): geniş açık gözler, yumuşak gülümseme, hafif kalkık kaşlar; kapak yalnız göz kırpınca / acı-sevinç kısılmasında kapanır.
      // Başka ifade (sevinç, acı, şaşkınlık, uyku, küçük ağız) yokken uygulanır; başlık ekranı biraz daha neşeli.
      { const other = Math.max(face.happy, face.wince, face.o, face.small, face.blink, face.squint);
        if (other < 0.15 && !dead) {
          const title = typeof GAME !== 'undefined' && GAME.state === 'title';
          if (title) face.grin = Math.max(face.grin, 0.6); face.browR = Math.max(face.browR, title ? 0.5 : 0.4); face.blush = Math.max(face.blush, 0.4); face.squint = 0;
        }
        if (typeof GAME !== 'undefined' && GAME.state === 'title' && S.blinkT < 2.5 && S.blinkDur <= 0) S.blinkT += 2.5; }
      const blink = Math.max(bl * (1 - face.happy) * (1 - face.wince), face.blink);
      const wOpen = clamp(1 - face.happy - face.wince, 0, 1);
      const k = snap ? 1 : 1 - Math.exp(-22 * dt);
      S.eyeW.x += (wOpen - S.eyeW.x) * k; S.eyeW.y += (clamp(face.happy * (1 - face.wince), 0, 1) - S.eyeW.y) * k; S.eyeW.z += (face.wince - S.eyeW.z) * k;
      const grin = clamp(face.grin, 0, 1), o = clamp(face.o * (1 - grin), 0, 1), small = clamp(face.small * (1 - grin - o), 0, 1);
      MW[0] = clamp(1 - grin - o - small, 0, 1); MW[1] = grin; MW[2] = o; MW[3] = small;
      S.mouth.x += (MW[0] - S.mouth.x) * k; S.mouth.y += (MW[1] - S.mouth.y) * k; S.mouth.z += (MW[2] - S.mouth.z) * k; S.mouth.w += (MW[3] - S.mouth.w) * k;
      S.brow.x += (face.browR - S.brow.x) * k; S.brow.y += (face.browT - S.brow.y) * k; S.brow.z += (face.blush - S.brow.z) * k;
      S.squint += (face.squint - S.squint) * k;
      // gaze: at the camera when idle (feels like he looks at the player), forward while busy, little saccades
      S.sacT -= dt;
      if (S.sacT <= 0) { S.sacT = 0.7 + Math.random() * 2.2; S.sacX = (Math.random() - 0.5) * 0.5; S.sacY = (Math.random() - 0.5) * 0.3; }
      let lx = 0, ly = 0.1;
      if (typeof camera !== 'undefined') {
        _v.copy(camera.position); headC.worldToLocal(_v);
        if (_v.z > 0.05) { lx = clamp(Math.atan2(_v.x, _v.z) / 0.55, -1, 1); ly = clamp(Math.atan2(_v.y, Math.hypot(_v.x, _v.z)) / 0.7, -1, 1); }
      }
      const busy = clamp(S.wRun * 1.5 + S.atkW + S.castW + S.wSpin, 0, 1);
      lx = lerp(lx * 0.85, 0, busy) + S.sacX * (1 - busy); ly = lerp(ly * 0.85, 0.1, busy) + S.sacY * (1 - busy); ly = Math.min(ly, 0.12);   // (G4) yukarı bakınca iris kapağın altına girip uykulu göstermesin
      if (face.look) { lx = lerp(lx, face.lookX, face.look); ly = lerp(ly, face.lookY, face.look); }
      S.lookX = dmp(S.lookX, clamp(lx, -1, 1), 18); S.lookY = dmp(S.lookY, clamp(ly, -1, 1), 18);
      U.fzEye.value.set(blink, S.lookX, S.lookY, S.squint);
      U.fzEyeW.value.copy(S.eyeW); U.fzMouth.value.copy(S.mouth); U.fzBrow.value.copy(S.brow);

      // ── lightsaber: retracts while asleep, re-ignites on waking up ──
      const sb = S.bl;
      sb.dead = dead;
      if (dead && !sb.sleep) { retract(); sb.sleep = true; }
      else if (!dead && sb.sleep) { sb.sleep = false; ignite(); }
      sb.t += dt;
      sb.e = sb.tgt ? Math.min(1, sb.e + dt / 0.3) : Math.max(0, sb.e - dt / 0.22);
      applyBlade();

      root.updateMatrixWorld(true);

      // ── hair spring: tips lag behind head motion, blow back when running, fly out in the spin ──
      headC.getWorldPosition(_v);
      if (!S.hPrev || dt <= 0) { S.hPrev = (S.hPrev || v3()).copy(_v); S.hPrevV.set(0, 0, 0); }
      else {
        _w.copy(_v).sub(S.hPrev).divideScalar(dt);                 // head velocity
        const acc = _a.copy(_w).sub(S.hPrevV).divideScalar(dt); S.hPrevV.copy(_w); S.hPrev.copy(_v);
        if (acc.lengthSq() > 900) acc.setLength(30);
        B.head.getWorldQuaternion(_q).invert(); acc.applyQuaternion(_q);
        const tx = 0, ty = 0.006 * S.wRun, tz = -0.02 * S.wRun - 0.01 * S.wSpin;
        S.hVel.x += (-(S.hOff.x - tx) * 160 - S.hVel.x * 9 - acc.x * 0.3) * dt;
        S.hVel.y += (-(S.hOff.y - ty) * 160 - S.hVel.y * 9 - acc.y * 0.3) * dt;
        S.hVel.z += (-(S.hOff.z - tz) * 160 - S.hVel.z * 9 - acc.z * 0.3) * dt;
        S.hOff.addScaledVector(S.hVel, dt);
        if (S.hOff.length() > 0.035) S.hOff.setLength(0.035);
      }
      HU.fzHOff.value.copy(S.hOff); HU.fzHExp.value = 0.028 * S.wSpin;

      // ── cape ──
      if (S.prevYaw === null) S.prevYaw = root.rotation.y;
      const yr = dt > 0 ? angDiff(S.prevYaw, root.rotation.y) / dt : 0; S.prevYaw = root.rotation.y;
      S.yawRate = damp(S.yawRate, clamp(yr, -12, 12), 6, dt);
      const jump = S.wCheer * Math.abs(Math.sin(t * 7.5));
      S.flow = dmp(S.flow, Math.max(S.wRun * 1.05, S.wSpin * 1.35, S.atkW * 0.3, jump * 0.7, S.hurt * 0.4, S.castW * 0.25), 4.5);
      S.side = dmp(S.side, clamp(-S.yawRate * 0.06, -0.7, 0.7) - 0.5 * S.wSpin, 5);
      if (S.capeU) { S.capeU.cpFlow.value = S.flow; S.capeU.cpSide.value = S.side; S.capeU.cpTime.value = t; }
      if (S.xray) proxy.visible = S.wRide < 0.3;
      if (KOST.capeU) { KOST.capeU.cpFlow.value = S.flow; KOST.capeU.cpSide.value = S.side; KOST.capeU.cpTime.value = t; }
      if (SETG.obj && SETG.obj.visible) { SETG.obj.rotation.y = t * 1.6; SETG.obj.position.y = 0.05 * Math.sin(t * 2.2); SETG.mat.opacity = 0.75 + 0.25 * Math.sin(t * 5); }
      // oyun olaylarına yüz tepkisi (bir kez abone olunur)
      if (!S.sub && typeof GAME !== 'undefined' && GAME && GAME.on && GAME.H === H) {
        S.sub = true;
        GAME.on('happy', d => { if (Math.random() < 0.35) H.express('sevinc', 0.9); joy(!!(d && d.boss)); });
        GAME.on('hurt', () => { if (S.oyCool <= 0) { S.oyCool = 1.2; react('oy', 0.65, 0); } });
        GAME.on('boss', () => H.express('kararli', 2.2));
        for (const ev of ['item', 'lostItem', 'ingredient', 'goldSugar']) GAME.on(ev, () => H.express('saskin', 0.9, 'sevinc'));
        GAME.on('levelup', () => H.wink());
        // (G4) yeni hareketler oyun olaylarına bağlı (oyun kodu değişmeden)
        GAME.on('nesne', d => { if (!d) return; if (d.olay === 'bas' || d.olay === 'cevir') H.knock(0.9); else if (d.olay === 'al') H.pickup(1.2); });
        GAME.on('yerlesti', () => H.emote('zafer', 1.7));
        GAME.on('victory', () => H.emote('zafer', 1.9));
        GAME.on('station', () => H.emote('bak', 1.3));
        GAME.on('portal', () => H.emote('tada', 1.5));
        GAME.on('costume', d => { H.express('sevinc', 1.2); hsay('kostum_' + ((d && d.id) || 'gunluk'), { interrupt: true }); });
      }
      if (S.exprT <= 0 && S.exprNext) { const n = S.exprNext; S.exprNext = null; H.express(n, 1.1); }
      // ara sıra (boştayken) göz kırpar
      if (idleT > 4 && S.winkT <= 0 && !dead && Math.random() < dt * 0.04) H.wink();

      handR.getWorldPosition(H.hand);
      (S.eq.offhand && S.eq.offhand.tip ? S.eq.offhand.tip : S.eq.weapon && S.eq.weapon.tip ? S.eq.weapon.tip : tip0).getWorldPosition(H.wandTip);
      (S.eq.weapon && S.eq.weapon.tip ? S.eq.weapon.tip : tip0).getWorldPosition(H.tip);
      if (sb.fx && dt > 0) {   // ignition flash: a few sparkles in the blade's colour at the emitter
        sb.fx = false;
        const w = S.eq.weapon;
        if (w && w.obj.fzBlade && typeof FX !== 'undefined' && FX.burst) {
          w.obj.fzBlade.getWorldPosition(_v);
          try { FX.burst('sparkle', _v.x, _v.y, _v.z, { color: bladeColor(w.item), count: 7 }); } catch (e) { /* optional */ }
        }
      }

      // shader warm-up / thumbnail + portrait pre-rendering (first hero only, real frames only)
      if (BAKE.host === H && !snap && !(typeof ICON !== 'undefined' && ICON)) {
        try { bakeTick(H, st); } catch (e) { if (!BAKE.warned) { BAKE.warned = true; console.warn('FEZA bake', e); } }
      }
    }

    // Lightsaber ignition: the blade grows out of the hilt in 0.3 s (the halo swells for a moment = small flash).
    function ignite() {
      const bl = S.bl;
      if (bl.dead) { bl.sleep = true; H.bladeOn = false; return; }   // asleep: it ignites when he wakes up
      if (bl.tgt === 1 && bl.t < 0.12 && bl.e < 0.6) return;         // already igniting (setEquip and GAME both asked)
      bl.e = 0; bl.tgt = 1; bl.t = 0; bl.fx = true; H.bladeOn = !!S.eq.weapon;
      applyBlade();
    }
    function retract() { const bl = S.bl; bl.tgt = 0; bl.t = 0; bl.fx = false; H.bladeOn = false; }
    function applyBlade() {
      const w = S.eq.weapon, o = w && w.obj, b = o && o.fzBlade;
      if (!b) return;
      const bl = S.bl, x = bl.tgt ? easeOut(bl.e) : sstep(0, 1, bl.e), fl = bl.tgt ? Math.max(0, 1 - bl.t / 0.4) : 0;
      b.visible = x > 0.004; b.scale.set(1, Math.max(0.004, x), 1);
      if (o.fzHalo) { const k = 1 + 1.2 * fl * fl; o.fzHalo.scale.set(k, 1, k); }
      if (o.fzShell) { const k = 1 + 0.4 * fl * fl; o.fzShell.scale.set(k, 1, k); }
    }
    function equipObj(slot, item) {
      const key = itemKey(item);
      let e = S.cache[key];
      if (!e) {
        const obj = buildItem(slot === 'offhand' ? 'weapon' : slot, baseId(item), item.rarity | 0, true);
        obj.traverse(o => { if (o.isMesh) { o.renderOrder = HERO_ORDER; o.frustumCulled = false; } });
        e = S.cache[key] = { key, xkey: slot + ':' + baseId(item), item: plainItem(slot === 'offhand' ? 'weapon' : slot, baseId(item), item.rarity | 0), obj, tip: obj.fzTip || null, capeU: obj.fzCapeU || null };
      }
      return e;
    }
    // Hair under a hat: pull it inside the hat's inner volume; cowlicks only bare-headed.
    const _hm = new THREE.Matrix4();
    function hatUniforms(e) {
      const inn = e && e.obj.fzHatIn, hv = HU.fzHat.value;
      hv.w = e ? 0 : 1;
      if (!inn) { hv.x = 0; return; }
      e.obj.updateMatrix(); inn.h.updateMatrix();
      const m = HU.fzHatI.value.makeTranslation(HC.x, HC.y, HC.z).multiply(e.obj.matrix).multiply(inn.h.matrix)
        .multiply(_hm.compose(v3(...inn.c), new THREE.Quaternion(), v3(...inn.r)));
      HU.fzHatM.value.copy(m).invert();
      hv.set(1, (inn.y0 - inn.c[1]) / inn.r[1], inn.fade / inn.r[1], 0);
    }
    function wearHat(e) {   // visual only (portraits of other hats)
      for (const c of hatSlot.children.slice()) hatSlot.remove(c);
      if (e) hatSlot.add(e.obj);
      hatUniforms(e);
    }
    function swap(slot, item, parent) {
      const key = item ? itemKey(item) : null, cur = S.eq[slot];
      if (cur && cur.key === key) return;
      if (cur) parent.remove(cur.obj);
      S.eq[slot] = null;
      if (!key) return;
      const e = equipObj(slot, item);
      parent.add(e.obj); S.eq[slot] = e;
      if (S.xray) addXrayItem(e.obj, e.xkey);
      setTwins(e.obj, S.xray);
      if (slot === 'weapon') { ignite(); applyBlade(); }   // a new lightsaber in hand ignites (asleep: blade stays in)
      tadaMaybe();
    }
    // (Pırıl) oyundaki Feza yeni eşya / kostüm giyince "ta-da" (yükleme, portre, gardırop resmi sırasında değil)
    function tadaMaybe() { if (S.t > 1.5 && typeof GAME !== 'undefined' && GAME && GAME.H === H && GAME.state === 'play') react('tada', 1.0, 0.05); }
    function setTwins(obj, on) { obj.traverse(o => { if (o.userData.xrayTwin) o.visible = on; }); }
    // kostümün başlığı / sırtı eşya şapkasını / pelerinini gizler (iki katman çakışmaz); saç, takılı olan başlığın içine toplanır
    const hairHat = () => KOST.hatE || S.eq.hat;
    const hsay = (k, o) => { try { const a = GAME.halaApi; if (a && a.hasLine && a.hasLine(k)) a.say(k, 2, o); } catch (e) { /* isteğe bağlı */ } };
    function kostVis() {
      const d = KOST.id ? COSTUMES[KOST.id] : null;
      const nap = S.hatNap || S.hatOff;   // (Pırıl) uyurken / yatarken ya da sinematik isteyince başlık gizli (taç yastığa, kafaya girmesin)
      hatSlot.visible = !(d && d.hat) && !KASK.on && !nap; capeSlot.visible = !(d && d.cape);
      kHat.visible = !KASK.on && !nap;
    }
    // set tamamlanınca: Feza'nın çevresinde dönen, setin renginde parıltılar
    function setGlow() {
      let id = null;
      if (typeof ITEMS !== 'undefined' && ITEMS.setOf && S.eq.weapon && S.eq.hat && S.eq.cape) {
        const a = ITEMS.setOf(S.eq.weapon.item), b = ITEMS.setOf(S.eq.hat.item), c = ITEMS.setOf(S.eq.cape.item);
        if (a && a === b && b === c) id = a;
      }
      const was = SETG.id; SETG.id = id; H.setComplete = id;
      if (id && id !== was && typeof GAME !== 'undefined' && GAME && GAME.H === H && GAME.state === 'play') { hsay('set_tamam'); H.express('sevinc', 1.5); }
      if (!id) { if (SETG.obj) SETG.obj.visible = false; return; }
      if (!SETG.obj) {
        const N = 18, pos = new Float32Array(N * 3);
        for (let i = 0; i < N; i++) { const a = i / N * TAU * 2, y = 0.15 + 1.2 * (i / N); pos[i * 3] = Math.sin(a) * 0.48; pos[i * 3 + 1] = y; pos[i * 3 + 2] = Math.cos(a) * 0.48; }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        SETG.mat = new THREE.PointsMaterial({ size: 0.19, map: sparkTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffffff });
        SETG.obj = new THREE.Points(g, SETG.mat); SETG.obj.frustumCulled = false; SETG.obj.renderOrder = HERO_ORDER + 2; root.add(SETG.obj);
      }
      const set = ITEMS.SETS && ITEMS.SETS[id];
      SETG.mat.color.set((set && set.renk) || '#ffd23f').multiplyScalar(1.6);
      SETG.obj.visible = true;
    }

    const H = {
      root, tip: v3(), wandTip: v3(), hand: v3(), bones: B, skeleton: skel, slots: { weapon: wSlot, offhand: offSlot, hat: hatSlot, cape: capeSlot, kHat, kCape },
      update, readSeatHeight: .40,
      bladeOn: true,       // lightsaber on (or igniting); false while retracted / asleep
      ignite,              // H.ignite(): blade grows out of the hilt (0 → full in 0.3 s) with a small flash
      retract,             // extra: H.retract() puts the blade away (update() re-ignites it only after sleeping)
      setEquip(eq) {
        eq = eq || {};
        swap('weapon', eq.weapon || null, wSlot);
        swap('offhand', eq.offhand || null, offSlot);
        if (!S.eq.weapon) H.bladeOn = false;
        swap('hat', eq.hat || null, hatSlot);
        swap('cape', eq.cape || null, capeSlot);
        hatUniforms(hairHat());
        S.capeU = S.eq.cape ? S.eq.cape.capeU : null;
        kostVis();
        setGlow();
      },
      // Dev Ev kostümü: id ('pastaci', 'superkahraman', 'sovalye', 'kasif', 'astronot'; null / 'gunluk' = kendi kıyafeti)
      setCostume(id) {
        id = id && COSTUMES[id] && id !== 'gunluk' ? id : null;
        if (KOST.id === id) return;
        for (const m of KOST.list) if (m.parent) m.parent.remove(m);
        KOST.list.length = 0; kHat.clear(); kCape.clear(); KOST.capeU = null; KOST.hatE = null; KOST.id = id;
        if (id) {
          let c = KOST.cache[id];
          if (!c) {
            const p = costumeParts(id), meshes = [];
            for (const bn in p.bones) for (const m of p.bones[bn]) { m.userData.bone = bn; meshes.push(m); }
            let capeObj = null;
            if (p.cape) capeObj = buildCape(p.cape, 0, true);
            if (p.hat && p.hatIn) p.hat.fzHatIn = { h: new THREE.Object3D(), c: p.hatIn[0], r: p.hatIn[1], y0: p.hatIn[2], fade: p.hatIn[3] };
            const all = [...meshes]; if (p.hat) all.push(p.hat); if (capeObj) all.push(capeObj);
            for (const o of all) o.traverse(q => { if (q.isMesh) { q.frustumCulled = false; if (!q.renderOrder || q.renderOrder < HERO_ORDER) q.renderOrder = HERO_ORDER; q.castShadow = !q.userData.noShadow; q.receiveShadow = false; } });
            // duvar arkasında da görünsün (x-ray ikizleri)
            for (const m of meshes) xrayTwin(m.geometry, xrayBase(), m);
            if (p.hat && !p.hat.material.transparent) xrayTwin(p.hat.geometry, xrayBase(), p.hat);
            if (capeObj) addXrayItem(capeObj, 'kost:cape:' + p.cape);
            for (const o of all) setTwins(o, false);
            c = KOST.cache[id] = { meshes, hat: p.hat, cape: capeObj };
          }
          for (const m of c.meshes) { B[m.userData.bone].add(m); KOST.list.push(m); }
          clothMesh.material = kostCloth(id) || sh.cloth; pantsMesh.material = kostPants(id) || sh.pants;   // (Pırıl) kostümün tişörtü / eşofmanı
          if (c.hat) { kHat.add(c.hat); KOST.hatE = { obj: c.hat }; }
          if (c.cape) { kCape.add(c.cape); KOST.capeU = c.cape.fzCapeU; }
          for (const m of c.meshes) setTwins(m, S.xray);
          if (c.hat) setTwins(c.hat, S.xray); if (c.cape) setTwins(c.cape, S.xray);
        }
        if (!id) { clothMesh.material = sh.cloth; pantsMesh.material = sh.pants; }
        tadaMaybe();
        kostVis();
        hatUniforms(hairHat());
      },
      get costume() { return KOST.id; },
      // (Pırıl) sinematik için: H.baslikGizle(true) taç/şapka/kostüm başlığını gizler, false geri getirir (uyurken zaten gizli)
      baslikGizle(on) { S.hatOff = !!on; kostVis(); },
      // (Pırıl) su altı baloncuk kaskı (MERCAN): H.kask(true) takar, H.kask(false) çıkarır; H.kask() → takılı mı
      // (Fener) kucak(true): Pırıl'ı kucağa alma pozu (PIRIL_TAKIP.durum('kucak') ile birlikte); kucak() → açık mı
      kucak(on) { if (on === undefined) return !!S.kucak; S.kucak = !!on; return S.kucak; },
      kask(on) {
        if (on === undefined) return KASK.on;
        on = !!on; if (on === KASK.on) return on;
        KASK.on = on;
        if (on && !KASK.g) KASK.g = kaskBuild();
        if (KASK.g) KASK.g.visible = on;
        kostVis(); hatUniforms(on ? null : hairHat());
        return on;
      },
      // yüz ifadesi: 'sevinc' | 'saskin' | 'kararli' (dur s); then: ardından gelecek ifade
      express(kind, dur = 1.2, then = null) { S.expr = kind; S.exprT = S.exprD = Math.max(0.2, dur); S.exprNext = then; },
      wink() { if (S.winkT <= 0) S.winkT = 0.42; },
      // (G4) yeni hareketler: H.emote('dusun'|'bak'|'omuz'|'zafer'|'tada'|'fist'|'hop'|'twirl', süre), H.knock(süre), H.pickup(süre); st.carry (0..1) taşıma pozu
      emote(name, dur = 1.6) { return react(name, Math.max(0.5, dur), 0); },
      knock(dur = 1.1) { S.knockT = S.knockD = Math.max(0.5, dur); },
      pickup(dur = 1.2) { S.pickT = S.pickD = Math.max(0.6, dur); },
      teamJump(dur = 0.95, side = 1) { if (S.teamT > 0.2) return; S.teamT = S.teamD = Math.max(0.4, dur); S.teamSide = side < 0 ? -1 : 1; },
      setXray(on) {
        S.xray = !!on;
        if (S.xray) for (const k of ['weapon', 'offhand', 'hat', 'cape']) { const e = S.eq[k]; if (e) addXrayItem(e.obj, e.xkey); }
        setTwins(root, S.xray);
      },
      _S: S, _U: U, _mats: { skin: skinMat, hair: hairMat },
      _react: (n, d) => react(n, d || 0.8, 0), _fidget: n => { S.fidForce = n || null; S.fidSlot = -1; },   // (Pırıl) QA: tepki / bekleme hareketi zorla
      _hatEntry: item => equipObj('hat', item),
      _hat(e) { const prev = S.eq.hat; wearHat(e); return () => wearHat(prev); },
      // portrait helpers: neutral pose + face looking at (lx, ly); returns a restore function
      _neutral(lx, ly) {
        const saved = { bookVisible: readingBook && readingBook.visible, bones: bones.map(b => [b.position.clone(), b.rotation.clone()]), w: wSlot.rotation.clone(), ow: offSlot.rotation.clone(), eye: U.fzEye.value.clone(), ew: U.fzEyeW.value.clone(),
          mo: U.fzMouth.value.clone(), br: U.fzBrow.value.clone(), ho: HU.fzHOff.value.clone(), he: HU.fzHExp.value, flow: S.capeU ? S.capeU.cpFlow.value : 0 };
        if(readingBook)readingBook.visible=false;
        const p = new Float32Array(NCH); idlePose(p, 0); p[C.kRX] = -0.12; p[C.kRZ] = 0.1; applyPose(p);
        U.fzEye.value.set(0, lx, ly, 0); U.fzEyeW.value.set(1, 0, 0); U.fzMouth.value.set(1, 0, 0, 0); U.fzBrow.value.set(0, 0, 0.3);
        HU.fzHOff.value.set(0, 0, 0); HU.fzHExp.value = 0; if (S.capeU) S.capeU.cpFlow.value = 0;
        return () => {
          if(readingBook)readingBook.visible=!!saved.bookVisible;
          bones.forEach((b, i) => { b.position.copy(saved.bones[i][0]); b.rotation.copy(saved.bones[i][1]); }); wSlot.rotation.copy(saved.w); offSlot.rotation.copy(saved.ow);
          U.fzEye.value.copy(saved.eye); U.fzEyeW.value.copy(saved.ew); U.fzMouth.value.copy(saved.mo); U.fzBrow.value.copy(saved.br);
          HU.fzHOff.value.copy(saved.ho); HU.fzHExp.value = saved.he; if (S.capeU) S.capeU.cpFlow.value = saved.flow;
        };
      },
    };
    shadows(root, true, false);
    root.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.renderOrder = HERO_ORDER; } });
    // x-ray: one low-poly skinned stand-in for body + hair (shown by setXray)
    const proxy = new THREE.SkinnedMesh(body.xray, xrayBase()); root.add(proxy); proxy.bind(skel, skinMesh.bindMatrix);
    proxy.frustumCulled = false; proxy.castShadow = false; proxy.renderOrder = 20; proxy.userData.xrayTwin = true; proxy.visible = false;
    if (!BAKE.host) {
      BAKE.host = H;
      skinMesh.onBeforeRender = () => { if (!OFF.busy) BAKE.drawn++; };
      queuePortraits(null, false);
    }
    update(0, {});
    return H;
  }

  // ── Portrait: face close-up with the current hat (256², round sky badge background) ──
  // Cached per hat (the cape and sword are hidden: they don't show in a face close-up). hatItem (optional) renders
  // another hat instead of the worn one (pre-rendering); null = bare-headed.
  const PORTRAITS = {};
  function portrait(H, hatItem) {
    if (!H || !H.root) return null;
    const pic = portraitPic(H, hatItem);
    return pic && pic.url ? pic.url : picNow(pic, 'FEZA.portrait');
  }
  // → { url } when it is cached, else a picture (draw / finish, see picNow) of that hat on Feza
  function portraitPic(H, hatItem) {
    const S = H._S, e = hatItem === undefined || !H._hat ? S.eq.hat : (hatItem ? H._hatEntry(hatItem) : null);
    const hk = (e ? e.key : '-') + (H.costume ? '|' + H.costume : '');
    if (PORTRAITS[hk]) return { url: PORTRAITS[hk] };
    return {
      draw() {
        offSetup();
        const root = H.root, parent = root.parent, pos = root.position.clone(), rot = root.rotation.clone(), sc = root.scale.clone();
        const unHat = e !== S.eq.hat ? H._hat(e) : null;
        const restore = H._neutral(0.35, 0.15);
        const hidden = [];
        root.traverse(o => { if (o.userData.xrayTwin && o.visible) { o.visible = false; hidden.push(o); } });
        const ws = H.slots.weapon, wv = ws.visible, cs = H.slots.cape, cvis = cs.visible; const os = H.slots.offhand, ov = os.visible; ws.visible = false; os.visible = false; cs.visible = false;
        try {
          OFF.scene.add(root); root.position.set(0, 0, 0); root.rotation.set(0, -0.32, 0); root.scale.set(1, 1, 1); root.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(H.slots.hat.visible ? H.slots.hat : H.slots.kHat || H.slots.hat), top = clamp(box.isEmpty() ? 0 : box.max.y, 1.42, 1.62), ex = (top - 1.42) * 0.5;
          offDraw(v3(0.0, 1.13 + ex, 0.03), 0.39 + ex, v3(-0.4, 0.1, 1), 24);
        } finally {   // always put Feza back where he was
          OFF.scene.remove(root);
          if (parent) parent.add(root);
          root.position.copy(pos); root.rotation.copy(rot); root.scale.copy(sc);
          ws.visible = wv; os.visible = ov; cs.visible = cvis; for (const o of hidden) o.visible = true;
          restore(); if (unHat) unHat(); root.updateMatrixWorld(true);
        }
      },
      finish(cv) {
        if (PORTRAITS[hk]) return PORTRAITS[hk];
        const out = OFF.pc || (OFF.pc = canvasEl(256, 256)), g = out.getContext('2d');   // one reused canvas (no canvas garbage on iPad)
        g.clearRect(0, 0, 256, 256); g.save();
        const gr = g.createRadialGradient(128, 96, 20, 128, 128, 128);
        gr.addColorStop(0, '#fff6d8'); gr.addColorStop(0.55, '#9fdcff'); gr.addColorStop(1, '#4aa3f0');
        g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 126, 0, TAU); g.fill();
        g.save(); g.beginPath(); g.arc(128, 128, 126, 0, TAU); g.clip();
        g.globalAlpha = 0.35; g.fillStyle = '#ffffff';
        for (const [x, y, r] of [[40, 190, 34], [74, 206, 30], [196, 200, 38], [226, 182, 26]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
        g.restore(); g.globalAlpha = 1;
        g.shadowColor = 'rgba(20,40,80,0.35)'; g.shadowBlur = 10; g.shadowOffsetY = 3;
        g.drawImage(cv, 0, 0);
        g.restore();
        return (PORTRAITS[hk] = out.toDataURL('image/png'));
      },
    };
  }

  // ── Warm-up + pre-rendering, so picking up / wearing a new item never freezes the game ──
  // 1) Shaders: every equipment template (all bases × rarities, incl. x-ray twins and cape shadow materials) rides along
  //    with Feza for one rendered frame as a tiny hidden copy — a few new shaders per frame, during the title screen.
  // 2) Thumbnails / portraits of what Feza owns (worn + bag: the bag/wardrobe and the hat portraits show only those) and of
  //    every item that appears on the ground (it jumps the queue, so its card and portrait are ready before Feza reaches it).
  //    One step per calm drawn frame (not mid-swing, no creature chasing him; ground cards also in a fight): draw one picture
  //    and start its asynchronous read-back (RB above), a frame or more later finish it. Anything else is made on demand
  //    (a direct ITEMS.thumb / FEZA.portrait call draws it right away).
  //    (Until Round 4 all 64 base × rarity cards were baked with synchronous read-backs every other frame for ~2 s, right when
  //    play began: GAME.update spikes of 3–15 ms, also after Devam Et into Kefir Vadisi.)
  // Driven from the first hero's update(); nothing happens at load time or on frames that are not drawn.
  const BAKE = { host: null, started: false, warmQ: [], cur: null, seen: false, sigs: new Set(), q: [], keys: new Set(), pend: [], drawn: 0, last: -9, scan: 0,
    bag: undefined, bagN: 0, wait: 0, warned: false };
  function queueJob(k, job, front) {
    if (job.kind === 'thumb' ? THUMBS[k.slice(2)] : PORTRAITS[k.slice(2)]) return;
    job.k = k;
    if (BAKE.keys.has(k)) {
      if (!front) return;
      const i = BAKE.q.findIndex(j => j.k === k); if (i >= 0) { BAKE.q.splice(i, 1); BAKE.q.unshift(job); }
      return;
    }
    BAKE.keys.add(k); if (front) BAKE.q.unshift(job); else BAKE.q.push(job);
  }
  const plainItem = (slot, id, r) => ({ slot, base: id, rarity: r });
  function bagNow() {   // defensive: GAME may not exist (test pages)
    try { const b = typeof GAME !== 'undefined' && GAME && GAME.P && GAME.P.bag; return Array.isArray(b) ? b : null; } catch (e) { return null; }
  }
  // urgent (front) jobs are cards/portraits of an item lying on the ground: they may run mid-swing (asynchronous only)
  function queueThumb(it, front) {
    const slot = BASES[it.slot] ? it.slot : 'weapon', id = baseId(it), r = clamp(it.rarity | 0, 0, 3);
    queueJob('t:' + tplKey(slot, id, r), { kind: 'thumb', item: plainItem(slot, id, r), urgent: !!front }, front);
  }
  // the worn hat (or bare head) + every hat in the bag
  function queuePortraits(hat, bag = true) {
    const add = it => queueJob('p:' + (it ? itemKey(it) : '-'), { kind: 'portrait', hat: it ? plainItem('hat', baseId(it), it.rarity | 0) : null });
    add(hat);
    const b = bag && bagNow();
    if (b) for (const it of b) if (it && it.slot === 'hat') add(it);
  }
  // what he wears + everything in his bag (cards first, then the hat portraits)
  function queueOwned(H) {
    const b = bagNow();
    BAKE.scan = BAKE.drawn; BAKE.bag = b; BAKE.bagN = b ? b.length : 0;
    for (const sl of ['weapon', 'offhand', 'hat', 'cape']) { const e = H._S.eq[sl]; if (e && e.item) queueThumb(e.item); }
    if (b) for (const it of b) if (it && it.slot) queueThumb(it);
    const e = H._S.eq.hat; queuePortraits(e ? e.item : null);
  }
  // Items handed out by ITEMS.model: once one is really lying in the scene (not a warm-up copy that was already removed),
  // its card picture — and a hat's portrait — jump the queue.
  function checkPending() {
    for (let i = BAKE.pend.length - 1; i >= 0; i--) {
      const p = BAKE.pend[i];
      let top = p.o; while (top.parent) top = top.parent;
      if (top === scene) {
        queueThumb(plainItem(p.slot, p.id, p.r), true);
        if (p.slot === 'hat') queueJob('p:' + tplKey(p.slot, p.id, p.r), { kind: 'portrait', hat: plainItem(p.slot, p.id, p.r), urgent: true }, true);
        BAKE.pend.splice(i, 1);
      } else if (++p.n > 3) BAKE.pend.splice(i, 1);
    }
  }
  const matSig = m => m.type + '|' + (m.customProgramCacheKey ? m.customProgramCacheKey() : '') + '|' + !!m.map + !!m.normalMap + !!m.emissiveMap +
    '|' + m.vertexColors + m.flatShading + m.side + (m.alphaTest > 0) + m.transparent;
  function warm() {
    if (BAKE.started) return;
    BAKE.started = true;
    const list = [];
    for (const slot of ['weapon', 'hat', 'cape']) for (const b of BASES[slot]) for (let r = 0; r < 4; r++) list.push({ slot, id: b.id, r, o: (b.legendary ? 20 : b.minLvl) * 4 + r });
    list.sort((x, y) => x.o - y.o);
    BAKE.warmQ = list;
  }
  function warmStep(H) {
    if (BAKE.cur) {
      if (!BAKE.seen && ++BAKE.wait < 40) return;   // not drawn yet (give up after a while: shaders then compile on first use)
      if (BAKE.cur.parent) BAKE.cur.parent.remove(BAKE.cur);
      BAKE.cur = null;
    }
    const grp = new THREE.Group(), t0 = performance.now();
    let fresh = 0, n = 0;
    while (BAKE.warmQ.length && fresh < 4 && n < 3 && performance.now() - t0 < 8) {
      const j = BAKE.warmQ.shift(), tpl = template(j.slot, j.id, j.r), xk = j.slot + ':' + j.id;
      let nf = 0, capeT = null;
      tpl.traverse(o => {
        if (!o.isMesh) return;
        if (o.name === 'fzCape') capeT = o;
        for (const m of [o.material, o.customDepthMaterial]) if (m) { const sg = matSig(m); if (!BAKE.sigs.has(sg)) { BAKE.sigs.add(sg); nf++; } }
      });
      if (!nf && XGEO[xk]) continue;   // nothing new to compile
      const c = tpl.clone();
      if (capeT) c.traverse(o => { if (o.name === 'fzCape') o.customDepthMaterial = capeT.customDepthMaterial; });
      addXrayItem(c, xk, capeT && capeT.fzXrayPatch, capeT);
      grp.add(c); fresh += nf; n++;
    }
    if (!n) return;
    let first = null;
    grp.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (!o.userData.xrayTwin) o.castShadow = true; if (!first) first = o; } });
    grp.scale.setScalar(1e-4); grp.position.set(0, 0.1, 0);   // inside the chest: never visible
    BAKE.seen = false; BAKE.wait = 0; first.onBeforeRender = () => { BAKE.seen = true; };
    H.bones.chest.add(grp); BAKE.cur = grp;
  }
  // The next queued picture that is still missing: drawn now and read back asynchronously, or made synchronously
  // (async false = prebake, or the job already missed its asynchronous read-back once).
  function bakeJob(H, async) {
    while (BAKE.q.length) {
      const j = BAKE.q.shift();
      BAKE.keys.delete(j.k);
      const pic = j.kind === 'thumb' ? thumbPic(j.item) : H ? portraitPic(H, j.hat) : null;
      if (!pic || pic.url) continue;   // made meanwhile
      if (!async || j.sync || RB.off || RB.pic) { picNow(pic, 'FEZA bake'); return; }
      try {
        pic.draw();
        let ok = false;
        try { ok = rbStart(pic, j); } catch (e) { RB.off = true; console.warn('FEZA bake async', e); }
        if (!ok) pic.finish(offRead());
      } catch (e) { console.warn('FEZA bake', e); }
      return;
    }
  }
  function bakeTick(H, st) {
    if (!BAKE.drawn) return;   // wait for the first real frame (no work in synchronous pre-rolls)
    if (!BAKE.started) warm();
    if (BAKE.pend.length) checkPending();
    // The loader drains shader/model warm-up. Never compile unseen equipment
    // in a combat frame; pictures of already prepared items still bake below.
    if (BAKE.warmQ.length || BAKE.cur) return;
    if (BAKE.drawn === BAKE.last || renderer.getContext().isContextLost()) return;   // one step per drawn frame
    // calm: not in the middle of a swing and no creature after him (a card for the ground may go on anyway: asynchronous only)
    const calm = () => !(st.attack >= 0 || st.cast >= 0 || st.spin || st.hurt > 0.05) && !chased();
    if (RB.pic) {   // a picture on its way back from the GPU
      if (rbPoll() === 1 && (RB.job.urgent || calm())) { BAKE.last = BAKE.drawn; rbFinish(); }
      return;
    }
    const b = bagNow();
    if (b !== BAKE.bag || (b && b.length !== BAKE.bagN) || BAKE.drawn - BAKE.scan > 120) queueOwned(H);
    const j = BAKE.q[0];
    if (!j || !((j.urgent && !j.sync && !RB.off) || calm())) return;
    BAKE.last = BAKE.drawn;
    bakeJob(H, true);
  }
  function chased() {   // defensive: GAME may not exist (test pages)
    try {
      const E = typeof GAME !== 'undefined' && GAME && GAME.enemies;
      if (Array.isArray(E)) for (const e of E) if (e && e.aggro && !e.dead) return true;
    } catch (e) { /* optional */ }
    return false;
  }
  function* warmSteps(H, async = true) {
    if (!H || !H.root) return;
    warm();
    const target = typeof POST !== 'undefined' && POST.on && typeof rtMain !== 'undefined' ? rtMain : null;
    while (BAKE.warmQ.length || BAKE.cur) {
      warmStep(H);
      if (!BAKE.cur) continue;
      yield 'equipment-model';
      const previous = renderer.getRenderTarget();
      let pending = null;
      try {
        renderer.setRenderTarget(target);
        if (async && renderer.compileAsync) pending = renderer.compileAsync(scene, camera);
        else renderer.compile(scene, camera);
      } finally { renderer.setRenderTarget(previous); }
      if (pending) yield pending;
      try { renderer.setRenderTarget(target); renderer.render(scene, camera); }
      finally { renderer.setRenderTarget(previous); }
      yield 'equipment-draw';
    }
  }
  // Explicit hooks: FEZA.warm() starts the warm-up early; ITEMS.prebake(n) makes up to n queued pictures right now
  // (e.g. when the bag opens) and returns how many are still waiting.
  function prebake(n = 1) {
    if (RB.pic && n > 0) rbDrop(false);   // the picture in flight: redo it now
    for (let i = 0; i < n && BAKE.q.length; i++) bakeJob(BAKE.host, false);
    return BAKE.q.length;
  }

  // ── ITEMS ──
  const BASES = {
    // Existing saber ids stay unchanged for old saves; wands are wizard-only and boss gifts never enter the random pool.
    weapon: [{ id: 'tahta', ad: 'Eğitim Işın Kılıcı', minLvl: 0 }, { id: 'demir', ad: 'Mavi Işın Kılıcı', minLvl: 1 }, { id: 'kristal', ad: 'Yeşil Işın Kılıcı', minLvl: 3 },
      { id: 'ates', ad: 'Kırmızı Işın Kılıcı', minLvl: 5 }, { id: 'yildiz', ad: 'Mor Işın Kılıcı', minLvl: 7 }, { id: 'gokkusagi', ad: 'Gökkuşağı Işın Kılıcı', minLvl: 0, legendary: true },
      { id: 'findik', ad: 'Fındık Değneği', minLvl: 0, heroClass: 'wizard' }, { id: 'mese', ad: 'Meşe Değneği', minLvl: 1, heroClass: 'wizard' },
      { id: 'ay', ad: 'Ay Işığı Değneği', minLvl: 3, heroClass: 'wizard' }, { id: 'kor', ad: 'Kor Değneği', minLvl: 5, heroClass: 'wizard' },
      { id: 'yildizdegnek', ad: 'Yıldız Değneği', minLvl: 7, heroClass: 'wizard' }, { id: 'gokdegnek', ad: 'Gökkuşağı Değneği', minLvl: 0, heroClass: 'wizard', legendary: true },
      { id: 'lavkilic', ad: 'Lav Kabuğu Işın Kılıcı', minLvl: 0, boss: true }, { id: 'lavdegnek', ad: 'Lav Kabuğu Değneği', minLvl: 0, boss: true, heroClass: 'wizard' },
      { id: 'ejderkilic', ad: 'Ejderha Kanadı Işın Kılıcı', minLvl: 0, boss: true }, { id: 'ejderdegnek', ad: 'Ejderha Kanadı Değneği', minLvl: 0, boss: true, heroClass: 'wizard' }],
    hat: [{ id: 'migfer', ad: 'Şövalye Miğferi', minLvl: 0 }, { id: 'sihirbaz', ad: 'Sihirbaz Şapkası', minLvl: 2 }, { id: 'kovboy', ad: 'Kovboy Şapkası', minLvl: 3 },
      { id: 'korsan', ad: 'Korsan Şapkası', minLvl: 4 }, { id: 'tac', ad: 'Altın Taç', minLvl: 0, legendary: true },
      { id: 'joletac', ad: 'Jöle Kralının Tacı', minLvl: 0, boss: true }, { id: 'kostebekfener', ad: 'Köstebek Ustanın Feneri', minLvl: 0, boss: true }],
    cape: [{ id: 'kirmizi', ad: 'Kırmızı Pelerin', minLvl: 0 }, { id: 'mavi', ad: 'Yıldızlı Pelerin', minLvl: 2 }, { id: 'yesil', ad: 'Yaprak Pelerin', minLvl: 3 },
      { id: 'mor', ad: 'Sihirli Pelerin', minLvl: 5 }, { id: 'gokkusagi', ad: 'Gökkuşağı Pelerini', minLvl: 0, legendary: true },
      { id: 'kefirkopuk', ad: 'Kefir Köpüğü Pelerini', minLvl: 0, boss: true }],
  };
  for (const [id, ad, minLvl] of [['buzkilic', 'Buz Kristali Işın Kılıcı', 2], ['guniskilic', 'Güneş Işın Kılıcı', 4], ['dalga', 'Dalga Işın Kılıcı', 6]]) BASES.weapon.push({ id, ad, minLvl });
  for (const [id, ad, minLvl] of [['mercan', 'Mercan Değneği', 2], ['bulut', 'Bulut Değneği', 4], ['cicek', 'Çiçek Değneği', 6]]) BASES.weapon.push({ id, ad, minLvl, heroClass: 'wizard' });
  BASES.hat.push({ id: 'bulutbere', ad: 'Bulut Beresi', minLvl: 1 }, { id: 'yaprakbaslik', ad: 'Orman Gezgini Başlığı', minLvl: 4 });
  BASES.cape.push({ id: 'deniz', ad: 'Deniz Dalgası Pelerini', minLvl: 1 }, { id: 'gunes', ad: 'Güneş Pelerini', minLvl: 4 });
  // (Round 6) 14 new ordinary looks (zone item levels: orman 1 · kefir 2 · mağara 4 · yanardağ 6 · şehir 7 · kale 8)
  for (const [id, ad, minLvl] of [['pamukseker', 'Pamuk Şeker Işın Kılıcı', 1], ['kalp', 'Kalpli Işın Kılıcı', 2], ['uzay', 'Uzay Roketi Işın Kılıcı', 5], ['kuyruklu', 'Kuyruklu Yıldız Işın Kılıcı', 8]]) BASES.weapon.push({ id, ad, minLvl });
  for (const [id, ad, minLvl] of [['lolipop', 'Lolipop Değneği', 1], ['kedipati', 'Kedi Patisi Değneği', 3], ['gezegen', 'Gezegen Değneği', 7]]) BASES.weapon.push({ id, ad, minLvl, heroClass: 'wizard' });
  for (const [id, ad, minLvl] of [['kedikulak', 'Kedi Kulaklı Bere', 1], ['dondurma', 'Dondurma Şapkası', 2], ['yunikorn', 'Yunikorn Tacı', 4], ['astronot', 'Astronot Kaskı', 6]]) BASES.hat.push({ id, ad, minLvl });
  for (const [id, ad, minLvl] of [['sekerpelerin', 'Şeker Pelerini', 2], ['panda', 'Panda Pelerini', 3], ['galaksi', 'Galaksi Pelerini', 7]]) BASES.cape.push({ id, ad, minLvl });
  BASES.weapon.push({ id: 'sabun', ad: 'Sabun Köpüğü Işın Kılıcı', minLvl: 0 }, { id: 'ayisik', ad: 'Ay Gezgini Işın Kılıcı', minLvl: 1 },
    { id: 'damla', ad: 'Çiş Damlası Değneği', minLvl: 0, heroClass: 'wizard' }, { id: 'yildiztozu', ad: 'Yıldız Tozu Değneği', minLvl: 1, heroClass: 'wizard' });
  BASES.cape.push({ id: 'sabunkopugu', ad: 'Sabun Köpüğü Pelerini', minLvl: 0 }, { id: 'aygezgini', ad: 'Ay Gezgini Pelerini', minLvl: 1 });
  for (const slot of Object.keys(BASES)) for (const b of BASES[slot]) if (b.boss) b.classLock = b.heroClass || 'warrior';
  for (const [slot, id, ad, classLock] of [
    ['weapon', 'jolesihir', 'Jöle Kralının Köpük Değneği', 'wizard'], ['cape', 'kefirsihir', 'Kefir Devinin Sihirli Pelerini', 'wizard'],
    ['hat', 'magarasihir', 'Köstebek Ustanın Kristal Tacı', 'wizard'],
    ['weapon', 'joleikiz', 'Jöle Kralının Neşe Kılıcı', 'hybrid'], ['weapon', 'kefirikiz', 'Kefir Devinin Köpük Dalı', 'hybrid'],
    ['weapon', 'magaraikiz', 'Köstebek Ustanın Kristal Dalı', 'hybrid'], ['weapon', 'lavikiz', 'Lav Kaplumbağasının Güneş Kılıcı', 'hybrid'],
    ['weapon', 'ejderikiz', 'Ejderhanın Dostluk Değneği', 'hybrid'],
    // (Round 5) the Huysuz Şövalye's treasures
    ['hat', 'sovalyemigfer', 'Şövalyenin Tüylü Miğferi', 'warrior'], ['cape', 'sovalyesihir', 'Şövalyenin Arma Pelerini', 'wizard'],
    ['weapon', 'sovalyeikiz', 'Şövalyenin Turnuva Kılıcı', 'hybrid'],
    ['weapon', 'kopukkilic', 'Köpük Ustanın Neşe Kılıcı', 'warrior'], ['weapon', 'kopukdegnek', 'Köpük Ustanın Baloncuk Değneği', 'wizard'],
    ['weapon', 'kopukikiz', 'Köpük Ustanın Gülümseme Kılıcı', 'hybrid'],
    ['weapon', 'aytavsankilic', 'Ay Tavşanının Hilal Kılıcı', 'warrior'], ['weapon', 'aytavsandegnek', 'Ay Tavşanının Yıldız Değneği', 'wizard'],
    ['weapon', 'aytavsanikiz', 'Ay Tavşanının Rüya Kılıcı', 'hybrid'],
  ]) BASES[slot].push({ id, ad, minLvl: 0, boss: true, classLock, ...(WAND[id] ? { heroClass: 'wizard' } : {}) });
  const MULT = [1, 1.35, 1.75, 2.3];
  let UID = (Date.now() % 1e9) * 10;
  function make(slot, id, rarity = 0, ilvl = 1) {
    if (!BASES[slot]) slot = 'weapon';
    const b = BASES[slot].find(q => q.id === id) || (LEGACY[slot] || []).find(q => q.id === id) || BASES[slot][0];
    rarity = clamp(rarity | 0, 0, 3); ilvl = Math.max(1, ilvl | 0);
    return { uid: ++UID, slot, base: b.id, rarity, ilvl, power: Math.round((ilvl * 2 + 4) * MULT[rarity]), ad: b.ad + (rarity >= 2 ? ' ✦' : '') };
  }
  // ITEMS.nameOf(item) → today's display name (old saves still carry e.g. 'Demir Kılıç ✦' in item.ad)
  function nameOf(it) {
    if (!it) return '';
    const L = BASES[it.slot], b = L && L.find(q => q.id === baseId(it));
    return b ? b.ad + ((it.rarity | 0) >= 2 ? ' ✦' : '') : (it.ad || '');
  }
  function allowed(item, heroClass = 'warrior') {
    if (!item) return false;
    const list = BASES[item.slot], base = list && list.find(q => q.id === baseId(item));
    return !!base && (!base.classLock || base.classLock === heroClass) && (item.slot !== 'weapon' || heroClass === 'hybrid' || (base.heroClass || 'warrior') === (heroClass === 'wizard' ? 'wizard' : 'warrior'));
  }
  function bossReward(type, heroClass = 'warrior', ilvl = 1) {
    const bg = ITEMS.BOSS_GIFT[type];   // Dev Ev bossları
    if (bg) { const gg = bg[heroClass] || bg.warrior; return gg ? make(gg[0], gg[1], 3, ilvl) : null; }
    const wizard = heroClass === 'wizard', gift = heroClass === 'hybrid' ? {
      kopukusta: ['weapon', 'kopukikiz'], aytavsan: ['weapon', 'aytavsanikiz'],
      kraljole: ['weapon', 'joleikiz'], kefirdev: ['weapon', 'kefirikiz'], kostebekusta: ['weapon', 'magaraikiz'],
      lavkaplumbaga: ['weapon', 'lavikiz'], sovalye: ['weapon', 'sovalyeikiz'], ejderha: ['weapon', 'ejderikiz'],
    }[type] : {
      kopukusta: ['weapon', wizard ? 'kopukdegnek' : 'kopukkilic'], aytavsan: ['weapon', wizard ? 'aytavsandegnek' : 'aytavsankilic'],
      kraljole: wizard ? ['weapon', 'jolesihir'] : ['hat', 'joletac'], kefirdev: ['cape', wizard ? 'kefirsihir' : 'kefirkopuk'], kostebekusta: ['hat', wizard ? 'magarasihir' : 'kostebekfener'],
      lavkaplumbaga: ['weapon', wizard ? 'lavdegnek' : 'lavkilic'], sovalye: wizard ? ['cape', 'sovalyesihir'] : ['hat', 'sovalyemigfer'],
      ejderha: ['weapon', wizard ? 'ejderdegnek' : 'ejderkilic'],
    }[type];
    return gift ? make(gift[0], gift[1], 3, ilvl) : null;
  }
  function roll(ilvl = 1, bias = 0, rnd = Math.random, heroClass = 'warrior') {
    ilvl = Math.max(1, ilvl | 0);
    const s = rnd(), slot = s < 0.4 ? 'weapon' : s < 0.7 ? 'hat' : 'cape', b = clamp(bias || 0, 0, 2);
    const w = [60, 28, 10, 2].map((v, i) => v * Math.pow(1 + b, i));
    let x = rnd() * (w[0] + w[1] + w[2] + w[3]), r = 0;
    while (r < 3 && x >= w[r]) { x -= w[r]; r++; }
    const list = BASES[slot].filter(q => !q.boss && allowed({ slot, base: q.id }, heroClass)), leg = list.filter(q => q.legendary), pool = list.filter(q => !q.legendary && q.minLvl <= ilvl);
    let base;
    if (r === 3 && leg.length && rnd() < 0.65) base = leg[Math.floor(rnd() * leg.length)];
    else {   // newer bases are a bit more likely, so progress shows new shiny things
      let tot = 0; for (const q of pool) tot += 1 + q.minLvl * 0.8;
      let y = rnd() * tot; base = pool[pool.length - 1];
      for (const q of pool) { y -= 1 + q.minLvl * 0.8; if (y <= 0) { base = q; break; } }
    }
    return make(slot, base.id, r, ilvl);
  }
  function model(item) {
    if (!item) return new THREE.Group();
    const slot = BASES[item.slot] ? item.slot : 'weapon', id = baseId(item), r = clamp(item.rarity | 0, 0, 3);
    const tpl = template(slot, id, r);
    const o = tpl.clone();
    if (tpl.fzDepth) o.traverse(m => { if (m.name === 'fzCape') m.customDepthMaterial = tpl.fzDepth; });
    if (BAKE.host && BAKE.pend.length < 32) BAKE.pend.push({ o, slot, id, r, n: 0 });   // see checkPending()
    return o;
  }
  // ITEMS.thumb(item) → dataURL (rendered now if needed). ITEMS.thumb(item, true) → cached dataURL or null (then queued).
  const THUMBS = {};
  function thumb(item, lazy) {
    if (!item) return null;
    const pic = thumbPic(item);
    if (pic.url) return pic.url;
    if (lazy) { queueThumb(item, true); return null; }
    return picNow(pic, 'ITEMS.thumb');
  }
  // → { url } when it is cached, else a picture (draw / finish, see picNow) of that base + rarity
  function thumbPic(item) {
    const slot = BASES[item.slot] ? item.slot : 'weapon', id = baseId(item), r = clamp(item.rarity | 0, 0, 3), k = tplKey(slot, id, r);
    if (THUMBS[k]) return { url: THUMBS[k] };
    return {
      draw() {
        offSetup();
        const o = template(slot, id, r).clone(), wrap = new THREE.Group(); wrap.add(o); OFF.scene.add(wrap);
        let dir = v3(0.25, 0.35, 1), fov = 28;
        const b = slot === 'weapon' ? o.getObjectByName('fzBlade') : null;
        if (slot === 'weapon') { o.rotation.set(0, 0.35, -Math.PI / 4); if (b) b.scale.set(1.5, 0.6, 1.5); }   // bolder blade on a small card
        else if (slot === 'hat') { o.rotation.set(0.06, 0.5, 0); dir = v3(0.1, 0.34, 1); }   // (Pırıl) taçlar: biraz daha önden (ibik, ay, kulaklar görünsün)
        else { o.rotation.set(0, Math.PI + 0.35, 0); dir = v3(0, 0.15, 1); }
        // (Round 6) a lightsaber card frames the hilt + the lower 60 % of the blade (bigger hilts: the looks tell apart), the blade
        // runs on out of the corner; its colour ramp is squeezed into that visible part
        wrap.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(wrap), c = v3(), sz = v3(); box.getCenter(c); box.getSize(sz);
        if (b) { b.scale.y = 1; wrap.updateMatrixWorld(true); }
        const wk = SB_U.k.value, wg = SB_U.grad.value, wr = SB_U.ramp.value;
        if (slot === 'weapon') { SB_U.k.value = 0.45; SB_U.grad.value = 1.15; SB_U.ramp.value = 1 / 0.6; }
        try { offDraw(c, Math.max(sz.x, sz.y, sz.z) * (slot === 'weapon' ? (b ? 0.46 : 0.5) : slot === 'hat' ? 0.39 : 0.56), dir, fov); }
        finally { SB_U.k.value = wk; SB_U.grad.value = wg; SB_U.ramp.value = wr; OFF.scene.remove(wrap); }
      },
      finish(cv) {
        if (THUMBS[k]) return THUMBS[k];
        const out = OFF.tc || (OFF.tc = canvasEl(128, 128)), g = out.getContext('2d');   // one reused canvas (no canvas garbage on iPad)
        g.clearRect(0, 0, 128, 128); g.save();
        g.imageSmoothingQuality = 'high';
        if (r >= 1) { g.shadowColor = rarCol(r); g.shadowBlur = r >= 2 ? 14 : 9; g.drawImage(cv, 4, 4, 120, 120); }
        g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 4; g.shadowOffsetY = 2;
        g.drawImage(cv, 4, 4, 120, 120);
        g.restore();
        if (slot === 'weapon' && template(slot, id, r).getObjectByName('fzBlade')) {   // (Pırıl) ışık ağzı olan her silah   // the blade fades out into the top-right corner (instead of a hard cut)
          g.save(); g.globalCompositeOperation = 'destination-out';
          const fd = g.createLinearGradient(96, 32, 124, 4); fd.addColorStop(0, 'rgba(0,0,0,0)'); fd.addColorStop(1, 'rgba(0,0,0,1)');
          g.fillStyle = fd; g.fillRect(64, 0, 64, 64); g.restore();
        }
        if (CREST_OF[id]) crest(g, CREST_OF[id], 110, 110, 15);
        return (THUMBS[k] = out.toDataURL('image/png'));
      },
    };
  }
  // (Round 6) boss treasures carry their boss's round crest in the card's corner (30 px on the 128 px card):
  // Kral Jöle crown · Kefir Devi bottle · Usta Köstebek drill hat · Lav Kaplumbağası hex shell · Şövalye horseshoe · Ejderha wing-heart
  const CREST_OF = {}, CREST_COL = { kopukusta: '#4cc7b1', aytavsan: '#8582de', kraljole: '#6fd84e', kefirdev: '#3fc0b0', kostebekusta: '#c47e45', lavkaplumbaga: '#ff6a2a', sovalye: '#3a6ee8', ejderha: '#a65cf0' };
  for (const id of ['kopukkilic', 'kopukdegnek', 'kopukikiz']) CREST_OF[id] = 'kopukusta';
  for (const id of ['aytavsankilic', 'aytavsandegnek', 'aytavsanikiz']) CREST_OF[id] = 'aytavsan';
  for (const [type, ids] of Object.entries({ kraljole: 'joletac jolesihir joleikiz', kefirdev: 'kefirkopuk kefirsihir kefirikiz', kostebekusta: 'kostebekfener magarasihir magaraikiz',
    lavkaplumbaga: 'lavkilic lavdegnek lavikiz', sovalye: 'sovalyemigfer sovalyesihir sovalyeikiz', ejderha: 'ejderkilic ejderdegnek ejderikiz' })) for (const id of ids.split(' ')) CREST_OF[id] = type;
  // (Pırıl) bölüm sonu ödülleri: bossun armasıyla (mantar · kirpi balık · bukalemun · ayıcık · bulut)
  Object.assign(CREST_COL, { kocaPofudukMantar: '#b05cf0', kocaKirpiBalik: '#ff7fa8', kocaBukalemun: '#4cc84a', kocaAyicik: '#c08040', kocaFirtinaBulutu: '#5a8ae8' });
  for (const [type, ids] of Object.entries({ kocaPofudukMantar: 'pofuduktac', kocaKirpiBalik: 'kirpipelerin', kocaBukalemun: 'bukalemunkilic bukalemundegnek',
    kocaAyicik: 'ayiciktac', kocaFirtinaBulutu: 'pirilkilic pirildegnek' })) for (const id of ids.split(' ')) CREST_OF[id] = type;
  function crest(g, type, x, y, R) {
    g.save(); g.translate(x, y);
    g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 3; g.shadowOffsetY = 1;
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.shadowColor = 'transparent';
    const bg = g.createRadialGradient(-R * 0.3, -R * 0.4, 1, 0, 0, R); bg.addColorStop(0, mixCol(CREST_COL[type], '#ffffff', 0.35).getStyle()); bg.addColorStop(1, CREST_COL[type]);
    g.fillStyle = bg; g.beginPath(); g.arc(0, 0, R - 2.2, 0, TAU); g.fill();
    const k = R / 15; g.scale(k, k); g.lineJoin = 'round'; g.lineCap = 'round';
    const W = '#ffffff';
    g.fillStyle = W; g.strokeStyle = W;
    if (type === 'kopukusta') {
      for (const [xx, yy, rr] of [[-4, 2, 4], [3, 0, 4.5], [0, -6, 3]]) { g.beginPath(); g.arc(xx, yy, rr, 0, TAU); g.fill(); }
    } else if (type === 'aytavsan') {
      g.beginPath(); g.ellipse(0, 3, 6.5, 5.5, 0, 0, TAU); g.fill();
      for (const xx of [-3, 3]) { g.beginPath(); g.ellipse(xx, -4.5, 2.1, 6, xx * -.05, 0, TAU); g.fill(); }
      g.fillStyle = CREST_COL[type]; for (const xx of [-2, 2]) { g.beginPath(); g.arc(xx, 2, .9, 0, TAU); g.fill(); }
    } else if (type === 'kraljole') {   // crown
      g.beginPath(); g.moveTo(-8, 5); g.lineTo(-8.5, -4); g.lineTo(-4, 0); g.lineTo(0, -7); g.lineTo(4, 0); g.lineTo(8.5, -4); g.lineTo(8, 5); g.closePath(); g.fill();
      g.fillStyle = CREST_COL[type]; for (const xx of [-4, 0, 4]) { g.beginPath(); g.arc(xx, 2.5, 1.3, 0, TAU); g.fill(); }
    } else if (type === 'kefirdev') {   // bottle
      g.beginPath(); g.moveTo(-2.5, -9); g.lineTo(2.5, -9); g.lineTo(2.5, -5); g.quadraticCurveTo(6.5, -3, 6.5, 1); g.lineTo(6.5, 7); g.quadraticCurveTo(6.5, 9, 4.5, 9);
      g.lineTo(-4.5, 9); g.quadraticCurveTo(-6.5, 9, -6.5, 7); g.lineTo(-6.5, 1); g.quadraticCurveTo(-6.5, -3, -2.5, -5); g.closePath(); g.fill();
      g.fillStyle = CREST_COL[type]; g.fillRect(-6.5, 1, 13, 4);
    } else if (type === 'kostebekusta') {   // miner's hat with a drill on top
      g.beginPath(); g.moveTo(-9, 6); g.quadraticCurveTo(-9, -3, 0, -3.5); g.quadraticCurveTo(9, -3, 9, 6); g.closePath(); g.fill();
      g.fillRect(-10.5, 5, 21, 2.6);
      g.beginPath(); g.moveTo(-2.4, -3.5); g.lineTo(0, -10.5); g.lineTo(2.4, -3.5); g.closePath(); g.fill();
      g.strokeStyle = CREST_COL[type]; g.lineWidth = 1; g.beginPath(); g.moveTo(-1.7, -5.5); g.lineTo(1.4, -6.6); g.moveTo(-1, -7.8); g.lineTo(0.9, -8.5); g.stroke();
      g.fillStyle = '#fff3a0'; g.beginPath(); g.arc(0, 1.5, 2.4, 0, TAU); g.fill();
    } else if (type === 'lavkaplumbaga') {   // hexagon shell
      const hex = (cx, cy, r) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.PI / 6; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.closePath(); };
      g.beginPath(); g.ellipse(0, 0.5, 10, 8, 0, 0, TAU); g.fill();
      g.fillStyle = CREST_COL[type]; hex(0, 0.5, 3.6); g.fill();
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; hex(Math.cos(a) * 6.2, 0.5 + Math.sin(a) * 5, 1.9); g.fill(); }
    } else if (type === 'sovalye') {   // horseshoe
      g.lineWidth = 4.2; g.beginPath(); g.arc(0, -1, 6.5, Math.PI * 0.82, Math.PI * 2.18, false); g.stroke();
      g.fillStyle = CREST_COL[type]; for (const a of [0.95, 1.3, 1.7, 2.05]) { g.beginPath(); g.arc(Math.cos(a * Math.PI) * 6.5, -1 + Math.sin(a * Math.PI) * 6.5, 0.9, 0, TAU); g.fill(); }
    } else if (type === 'kocaPofudukMantar') {   // mantar: kubbe şapka + sap
      g.beginPath(); g.moveTo(-10, 0); g.quadraticCurveTo(-10, -10, 0, -10); g.quadraticCurveTo(10, -10, 10, 0); g.closePath(); g.fill();
      g.fillRect(-3.5, 0, 7, 8);
      g.fillStyle = CREST_COL[type]; for (const [xx, yy] of [[-5, -4], [2, -6], [5, -2]]) { g.beginPath(); g.arc(xx, yy, 1.6, 0, TAU); g.fill(); }
    } else if (type === 'kocaKirpiBalik') {   // kirpi balık: yuvarlak gövde + dikenler
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(Math.cos(a - 0.2) * 6.5, Math.sin(a - 0.2) * 6.5); g.lineTo(Math.cos(a) * 10.5, Math.sin(a) * 10.5); g.lineTo(Math.cos(a + 0.2) * 6.5, Math.sin(a + 0.2) * 6.5); g.fill(); }
      g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill();
      g.fillStyle = CREST_COL[type]; for (const xx of [-2.6, 2.6]) { g.beginPath(); g.arc(xx, -1.2, 1.2, 0, TAU); g.fill(); }
    } else if (type === 'kocaBukalemun') {   // bukalemun: kıvrık kuyruk sarmalı
      g.lineWidth = 2.6; g.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * 2.2 * TAU, R = 9.5 * (1 - t * 0.85); const x = Math.cos(a) * R, y = Math.sin(a) * R; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    } else if (type === 'kocaAyicik') {   // ayıcık: yuvarlak baş + iki kulak
      for (const xx of [-6.5, 6.5]) { g.beginPath(); g.arc(xx, -6, 3.6, 0, TAU); g.fill(); }
      g.beginPath(); g.arc(0, 1, 8, 0, TAU); g.fill();
      g.fillStyle = CREST_COL[type]; for (const xx of [-3, 3]) { g.beginPath(); g.arc(xx, -0.5, 1.1, 0, TAU); g.fill(); } g.beginPath(); g.ellipse(0, 3.5, 2, 1.4, 0, 0, TAU); g.fill();
    } else if (type === 'kocaFirtinaBulutu') {   // bulut
      for (const [xx, yy, rr] of [[-5, 2, 5], [0, -2, 6.5], [5.5, 2, 4.8]]) { g.beginPath(); g.arc(xx, yy, rr, 0, TAU); g.fill(); }
      g.fillRect(-9, 2, 18, 5);
    } else {   // ejderha: heart with little wings
      for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * 3, -1); g.quadraticCurveTo(sd * 9, -9, sd * 11, -4); g.quadraticCurveTo(sd * 8, -4, sd * 9, 0); g.quadraticCurveTo(sd * 6, -1, sd * 5, 2); g.closePath(); g.fill(); }
      g.beginPath(); g.moveTo(0, 8); g.bezierCurveTo(-3, 5, -7, 2, -6.5, -1.5); g.bezierCurveTo(-6, -5, -1.5, -5, 0, -2); g.bezierCurveTo(1.5, -5, 6, -5, 6.5, -1.5); g.bezierCurveTo(7, 2, 3, 5, 0, 8); g.fill();
      g.fillStyle = '#ff7ab8'; g.beginPath(); g.arc(-2.2, -1.4, 1.2, 0, TAU); g.fill();
    }
    g.restore();
  }
  const STARTER = { warrior: 'tahta', wizard: 'findik' }, LEGACY = {};
  // Eşya modeli yapım takımı (src/04_esyalar.js kullanır). Hepsi 04_feza.js içindeki yardımcılar.
  const ITEM_KIT = { THREE, G, Kit, kitGeo, geoC, mat, vcM, vcMat, stdMat, glowMat, glowVC, metalMat, steelM, goldM, feltMat, rimify, patchMat, stencil, keep, tex,
    sweep, lathe, curvePts, kcyl, flatGeo, starShape, starGeo, heartShape, capsuleGeo, v3, V2, rarCol, mulberry32, buildCape: (id, r, own) => buildCape(id, r, own),
    buildHat: (id, r) => buildHat(id, r), buildSword: (id, r) => buildSword(id, r), canvasEl, TAU };
  const ITEMS = {
    RARITY, BASES,
    make, roll, model, thumb, prebake, nameOf, allowed, bossReward,
    adaptLegacy(item, heroClass) {
      if (!item || heroClass !== 'wizard') return item;
      const type = { joletac: 'kraljole', kefirkopuk: 'kefirdev', kostebekfener: 'kostebekusta' }[baseId(item)];
      if (!type) return item;
      const gift = bossReward(type, heroClass, item.ilvl);
      return { ...item, slot: gift.slot, base: gift.base, ad: nameOf({ ...gift, rarity: item.rarity }) };
    },
    isWand: item => { if (!item || item.slot !== 'weapon') return false; const id = baseId(item), cu = CUSTOM['weapon:' + id]; return cu ? (cu.def.heroClass === 'wizard' || !!WAND[cu.reuse]) : !!WAND[id]; },
    bladeColor,   // ITEMS.bladeColor(item | baseId) → '#rrggbb' (rainbow blade: its current colour)
    starter: (heroClass = 'warrior') => ({ weapon: make('weapon', heroClass === 'wizard' ? STARTER.wizard : STARTER.warrior, 0, 1), ...(heroClass === 'hybrid' ? { offhand: make('weapon', STARTER.wizard, 0, 1) } : {}), hat: null, cape: null }),
    // ── Dev Ev eşya kaydı (src/04_esyalar.js) ──
    // ITEMS.register(slot, def, build?) · def: { id, ad, minLvl, legendary?, boss?, heroClass?, set?, col? (vuruş izi), reuse? (eski model id) }
    //   build(r, own, KIT) → THREE.Group (silah: tutma yeri orijinde, +Y ucu, g.fzTip = uç Object3D; şapka: baş merkezi orijin,
    //   isteğe bağlı g.fzHatIn = {h, c, r, y0, fade}); pelerin için build yerine ITEMS.paintCape(id, painter) kullan.
    register(slot, def, build) {
      if (!BASES[slot] || !def || !def.id) return false;
      const L = BASES[slot], i = L.findIndex(q => q.id === def.id);
      if (i >= 0) L[i] = def; else L.push(def);
      if (def.boss && !def.classLock) def.classLock = def.heroClass || 'warrior';
      CUSTOM[slot + ':' + def.id] = { def, build: build || null, reuse: def.reuse || null };
      return true;
    },
    paintCape(id, painter) { CAPE_PAINT[id] = painter; delete CAPE_TEX[id]; },
    clearBases(keep) { for (const slot of Object.keys(BASES)) { LEGACY[slot] = BASES[slot].slice(); BASES[slot].length = 0; } if (keep) for (const [slot, id] of keep) { const b = LEGACY[slot].find(q => q.id === id); if (b) BASES[slot].push(b); } },
    setStarter(warrior, wizard) { if (warrior) STARTER.warrior = warrior; if (wizard) STARTER.wizard = wizard; },
    // (Pırıl) yeni ışık kılıcı / değnek tanımı: build içinde KIT.buildSword(id, r) ile ışık ağzı + sap kurulur (src/04_esyalar.js).
    //   defineSaber(id, { col, col2?, fx?: 'grad'|'stripe'|'stars', rainbow?, L, metal, grip, shroud, btn, haloCol?, trail?, motif? })
    //   defineWand(id, { wood, col, L, band, motif?: 'none'|…, tipP?, tipS?, tipI?, stripe? })
    defineSaber(id, d) { SABER[id] = Object.assign({}, SABER.demir, d); },
    defineWand(id, d) { WAND[id] = Object.assign({}, d); },
    BOSS_GIFT: {},     // ITEMS.BOSS_GIFT[bossType] = { warrior: [slot, id], wizard: [slot, id], hybrid: [slot, id] }
    SETS: {},          // ITEMS.SETS[setId] = { ad, renk, parca: ['weapon:id', 'hat:id', 'cape:id'] } (üçü takılınca parlak görünüm)
    setOf: it => { const cu = it && CUSTOM[it.slot + ':' + baseId(it)]; return cu ? cu.def.set || null : null; },
    get KIT() { return ITEM_KIT; },
    // Stars show only how strong a piece is (its power), never its rarity (that is the colour/glow): a stronger item
    // never shows fewer stars (parent: a stronger castle drop with fewer stars than a shiny forest one confused Feza).
    stars: it => { const p = it ? it.power || 0 : 0; return p >= 34 ? 5 : p >= 24 ? 4 : p >= 16 ? 3 : p >= 10 ? 2 : 1; },
  };
  const FEZA = { create, portrait, warm, warmSteps, COSTUMES,
    // (Pırıl) FEZA.kask(on): oyundaki Feza'ya (GAME.H) su altı baloncuk kaskını takar / çıkarır; on verilmezse durumu döner
    kucak(on) { const h = (typeof GAME !== 'undefined' && GAME && GAME.H) || BAKE.host; return h && h.kucak ? h.kucak(on) : false; },   // (Fener) Feza'yı kucak pozuna sokar / çıkarır
    kask(on) { const h = (typeof GAME !== 'undefined' && GAME && GAME.H) || BAKE.host; return h && h.kask ? h.kask(on) : false; }, costumeBonus: id => (id && COSTUMES[id] ? COSTUMES[id].bonus : null) || null,
    costumes: () => Object.keys(COSTUMES).map(id => ({ id, ad: COSTUMES[id].ad, arti: COSTUMES[id].arti })), bodyStats: () => BODY && { ms: BODY.ms, skinVerts: BODY.skin.attributes.position.count, clothVerts: BODY.cloth.attributes.position.count,
    hairVerts: BODY.hair.attributes.position.count, bake: { warm: BAKE.warmQ.length + (BAKE.cur ? 1 : 0), queue: BAKE.q.length + (RB.pic ? 1 : 0), reading: RB.pic ? 1 : 0, async: !RB.off, thumbs: Object.keys(THUMBS).length, portraits: Object.keys(PORTRAITS).length, portraitKeys: Object.keys(PORTRAITS) } } };
  return { FEZA, ITEMS };
})();

/* ==== 04_bilbo.js ==== */
/* Bilbo — sculpted Labrador, articulated skeleton, shared portrait and distance-driven gait. */
const BILBO = (() => {
  'use strict';
  const clamp01 = x => Math.max(0, Math.min(1, x));
  const smooth = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  // Velvety chocolate coat: a warm fresnel sheen (cheap rim term, no extra lights) keeps the vertex colours.
  function sheen(mat, rgb, k, p, key) {
    mat.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
        `{ float bRim = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
           outgoingLight += diffuseColor.rgb * vec3(${rgb}) * (pow(max(bRim, 0.0), ${p}) * ${k}); }
         #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => key;
    return mat;
  }
  const furMat = sheen(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 }), '1.30, 1.12, 0.98', '0.75', '2.8', 'bilboFur');
  const wetMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36 });
  const eyeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16 });
  const shineMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const sphere = new THREE.SphereGeometry(1, 16, 10);
  const detail = new THREE.SphereGeometry(1, 10, 7);
  const COAT = 0x67432f, EAR = 0x573929, MUZZLE = 0x704c36;

  // Continuous sculpted surfaces. Sections: z, horizontal radius, vertical radius, centre y.
  function loft(sections, rows = 26, sides = 18) {
    const pos = [], uv = [], idx = [];
    const sample = (t, k) => {
      const u = t * (sections.length - 1), i = Math.min(sections.length - 2, Math.floor(u)), f = u - i;
      const a = sections[Math.max(0, i - 1)][k], b = sections[i][k], c = sections[i + 1][k], d = sections[Math.min(sections.length - 1, i + 2)][k];
      return 0.5 * ((2 * b) + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f * f * f);
    };
    for (let i = 0; i <= rows; i++) {
      const t = i / rows, z = sample(t, 0), rx = Math.max(0.001, sample(t, 1)), ry = Math.max(0.001, sample(t, 2)), cy = sample(t, 3);
      for (let j = 0; j <= sides; j++) {
        const a = j / sides * Math.PI * 2;
        pos.push(Math.cos(a) * rx, cy + Math.sin(a) * ry, z); uv.push(j / sides, t);
        if (i < rows && j < sides) { const n = i * (sides + 1) + j; idx.push(n, n + 1, n + sides + 1, n + 1, n + sides + 2, n + sides + 1); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  const trunkGeo = loft([[-0.91, .001, .001, .72], [-.77, .23, .26, .73], [-.52, .32, .33, .75],
    [-.16, .32, .31, .77], [.18, .35, .37, .78], [.42, .33, .38, .83], [.59, .19, .27, .88], [.66, .001, .001, .89]]);
  const headGeo = loft([[-.29, .001, .001, .02], [-.23, .23, .24, .045], [-.08, .315, .29, .07],
    [.10, .31, .27, .07], [.25, .24, .20, .015], [.40, .235, .155, -.055], [.54, .215, .14, -.068], [.63, .13, .08, -.06], [.65, .001, .001, -.05]], 30, 24);
  { const p = headGeo.attributes.position; for (let i=0;i<p.count;i++) if(p.getY(i)>.20) p.setY(i,.20+(p.getY(i)-.20)*.55); headGeo.computeVertexNormals(); }
  function earGeo(side) {
    // A closed, rounded fold attached inside the skull; broad near the cheek, tucked-in at the tip.
    const g = loft([[0, .001, .001, 0], [.035, .064, .034, .012], [.12, .123, .046, .035],
      [.24, .125, .039, .075], [.35, .089, .030, .105], [.43, .039, .018, .11], [.46, .001, .001, .10]], 20, 14);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getZ(i), u = clamp01(t / .46);
      p.setXYZ(i, p.getX(i) + side * (.045 * Math.sin(u * Math.PI) - .014 * u), -t, p.getY(i));
    }
    g.computeVertexNormals(); return g;
  }
  const earL = earGeo(-1), earR = earGeo(1);
  const foreGeo = loft([[-.07,.065,.08,0],[.04,.127,.15,0],[.17,.118,.125,0],[.30,.099,.103,0],[.44,.085,.087,.015],[.60,.078,.08,.035],[.67,.068,.064,.04]],18,14);
  const hindGeo = loft([[-.09,.065,.09,0],[.02,.18,.21,0],[.15,.17,.185,0],[.29,.12,.13,-.035],[.43,.089,.095,-.02],[.59,.075,.08,.03],[.67,.068,.064,.04]],18,14);
  const tailGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, .03, -.22), new THREE.Vector3(0, .14, -.47), new THREE.Vector3(0, .20, -.73)
  ]), 24, .098, 12, false);
  { const p = tailGeo.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 13) / 24, k = 1 - .86 * t;
      const c = tailGeo.parameters.path.getPointAt(t);
      p.setXYZ(i, p.getX(i) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k); }
    tailGeo.computeVertexNormals(); }

  function create() {
    const root = new THREE.Group(); root.name = 'Bilbo';
    const bones = [], parts = [], owned = [];
    function joint(parent, name, x = 0, y = 0, z = 0) {
      const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); parent.add(b); bones.push(b); return b;
    }
    function part(bone, geo, color, pos = [0, 0, 0], scale = [1, 1, 1], mat = furMat, rot = [0, 0, 0]) {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale));
      const p = { bone, geo, color: new THREE.Color(color), m, mat }; parts.push(p); return p;
    }
    const ell = (b, col, p, s, mat = furMat, rot) => part(b, sphere, col, p, s, mat, rot);
    const small = (b, col, p, s, mat = wetMat) => part(b, detail, col, p, s, mat);
    function curve(b, pts, radius, color, mat = wetMat) {
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 8, radius, 5, false);
      owned.push(g); part(b, g, color, undefined, undefined, mat);
    }
    const body = joint(root, 'body'); part(body, trunkGeo, COAT);
    const neck = joint(body, 'neck', 0, .91, .38);
    ell(neck, COAT, [0, .06, .08], [.29, .32, .30], furMat, [-.25, 0, 0]);
    const head = joint(neck, 'head', 0, .18, .13);
    part(head, headGeo, COAT).muzzle = true;
    small(head, 0x563831, [0, -.022, .635], [.137, .073, .070]);
    curve(head, [[0,-.09,.645],[0,-.15,.622],[0,-.174,.598]], .006, 0x402b23);
    for (const side of [-1, 1]) {
      small(head, 0x241b19, [side * .066, -.017, .702], [.032, .023, .015]);
      curve(head, [[0,-.174,.598],[side*.11,-.193,.552],[side*.19,-.150,.43]], .006, 0x402b23);
      ell(head, 0x3b2a21, [side * .202, .131, .262], [.074, .060, .040]);
      const eye = joint(head, 'eye' + side, side * .202, .135, .294);
      small(eye, 0xc08f45, [0, 0, 0], [.061, .053, .020], eyeMat);
      small(eye, 0x171311, [0, .001, .016], [.040, .043, .011], eyeMat);
      small(eye, 0xffffff, [-.015, .020, .027], [.015, .014, .006], shineMat);
      small(eye, 0xfff1d6, [.017, -.017, .026], [.0065, .0065, .004], shineMat);
      ell(head, COAT, [side * .19, .168, .170], [.094, .040, .085]);
      // Soft, rounded cheeks give the long Labrador muzzle a friendlier, puppy-like smile.
      ell(head, MUZZLE, [side * .088, -.072, .500], [.105, .082, .118]);
    }
    const eyes = bones.filter(b => b.name.startsWith('eye')); eyes.forEach(b => b.scale.set(1.16, 1, 1.16));
    const ears = [-1, 1].map(side => {
      const b = joint(head, 'ear' + side, side * .268, .235, .015); part(b, side < 0 ? earL : earR, EAR).ear = true; return { b, side, z: 0 };
    });
    const jaw = joint(head, 'jaw', 0, -.12, .26);
    ell(jaw, 0x7a3a40, [0, -.062, .205], [.150, .028, .158], wetMat);   // inside the mouth, tucked inside the lower lip
    ell(jaw, MUZZLE, [0, -.093, .19], [.195, .055, .177]);
    const tongue = joint(jaw, 'tongue', 0, -.060, .25);
    small(tongue, 0xe07c86, [0, 0, .095], [.068, .020, .13]);
    small(tongue, 0xbd5a66, [0, .012, .11], [.008, .010, .10]);
    const mouthAnchor = new THREE.Object3D(); mouthAnchor.name = 'Bilbo mouth';
    mouthAnchor.position.set(0, -.025, .37); jaw.add(mouthAnchor);
    const legs = [];
    for (const front of [true, false]) for (const side of [-1, 1]) {
      const b = joint(body, (front ? 'fore' : 'hind') + side, side * .25, .75, front ? .33 : -.56);
      const shin = joint(b, 'shin', 0, -.30, front ? 0 : -.035);
      const limb = part(b, front ? foreGeo : hindGeo, COAT, [0,0,0], [1,1,1], furMat, [Math.PI/2,0,0]);
      limb.skin = z => { let w = clamp01((z-.20)/.20); w = w*w*(3-2*w); return { bone: shin, w }; };
      const foot = joint(shin, 'paw', 0, -.34, .035);
      ell(foot, COAT, [0, -.02, .075], [.135, .090, .204]);
      for (const x of [-.045, .045]) curve(foot, [[x, .025, .228], [x, .047, .17], [x, .055, .11]], .0035, 0x493023, furMat);
      legs.push({ b, shin, foot, front, side });
    }
    const tail = joint(body, 'tail', 0, .83, -.79); part(tail, tailGeo, COAT);
    // Riding seat: top of the back (world position = where Feza sits).
    const saddle = new THREE.Object3D(); saddle.name = 'Bilbo saddle'; saddle.position.set(0, 1.07, -.10); body.add(saddle);
    root.updateMatrixWorld(true);
    const skel = new THREE.Skeleton(bones), meshes = [];
    // All fur shares one skinned surface; the whole dog uses only four material draws.
    for (const mat of new Set(parts.map(p => p.mat))) {
      const list = parts.filter(p => p.mat === mat), positions = [], normals = [], colors = [], uvs = [], skinI = [], skinW = [], indices = [];
      const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
      const muzzleColor = new THREE.Color(MUZZLE), painted = new THREE.Color(), creamC = new THREE.Color(0xb98a62), sockC = new THREE.Color(0xc9a27a);
      let base = 0;
      for (const p of list) {
        const m = p.bone.matrixWorld.clone().multiply(p.m), a = p.geo.attributes, bi = bones.indexOf(p.bone);
        nm.getNormalMatrix(m);
        for (let i = 0; i < a.position.count; i++) {
          v.fromBufferAttribute(a.position, i).applyMatrix4(m); positions.push(v.x, v.y, v.z);
          n.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); normals.push(n.x, n.y, n.z);
          const shade = mat === furMat ? .91 + .09 * clamp01(n.y * .5 + .5) : 1;
          painted.copy(p.color);
          if (p.muzzle) painted.lerp(muzzleColor, clamp01((a.position.getZ(i)-.20)/.32) * clamp01((.20-a.position.getY(i))/.20));
          if (mat === furMat && !p.ear) {   // G5: boyama — karın/göğüs açık, patiler çorap gibi açık, sırt biraz koyu
            const bellyK = clamp01((.15 - n.y) / .7) * .55, chestK = (!p.muzzle && v.z > .22 && v.z < .95 && v.y > .5 && n.z > .25 && v.y < 1.05 ? clamp01((n.z - .25) / .5) * .5 : 0);
            const sockK = clamp01((.20 - v.y) / .12) * .65;
            painted.lerp(creamC, Math.max(bellyK, chestK)); painted.lerp(sockC, sockK);
            if (v.y > .78) painted.multiplyScalar(.96 + .04 * clamp01(n.y));
          }
          colors.push(painted.r * shade, painted.g * shade, painted.b * shade);
          uvs.push(a.uv ? a.uv.getX(i) : 0, a.uv ? a.uv.getY(i) : 0);
          const skin = p.skin ? p.skin(a.position.getZ(i)) : null;
          skinI.push(bi, skin ? bones.indexOf(skin.bone) : 0, 0, 0); skinW.push(skin ? 1-skin.w : 1, skin ? skin.w : 0, 0, 0);
        }
        const index = p.geo.index;
        for (let i = 0; i < (index ? index.count : a.position.count); i++) indices.push(base + (index ? index.getX(i) : i));
        base += a.position.count;
      }
      const g = new THREE.BufferGeometry();
      for (const [key, data, size] of [['position', positions, 3], ['normal', normals, 3], ['color', colors, 3], ['uv', uvs, 2], ['skinWeight', skinW, 4]]) g.setAttribute(key, new THREE.Float32BufferAttribute(data, size));
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinI, 4)); g.setIndex(indices); g.computeBoundingSphere();
      const mesh = new THREE.SkinnedMesh(g, mat); mesh.name = 'Bilbo surface'; mesh.castShadow = mat !== shineMat; mesh.receiveShadow = false;
      mesh.frustumCulled = false; root.add(mesh); mesh.bind(skel); meshes.push(mesh);
    }
    owned.forEach(g => g.dispose());
    let t = 0, stride = 0, run = 0, rest = 0, sit = 0, blinkAt = 2.8, blink = 0, fetch = null, chew = 0, fetchYaw = 0;
    let this_hy = 0, earLag = 0, curK = 0, wavK = 0, begK = 0; let happy = 0, sniff = 0, dig = 0, ride = 0, wagPh = 0, sneezeT = -1, sneezeCb = null;
    const SNEEZE = { wind: 1.05, total: 1.85 };
    const snacks = [], snackGeo = new THREE.SphereGeometry(1, 10, 8);
    const snackMat = new THREE.MeshStandardMaterial({ color: 0xf4b593, roughness: .65, emissive: 0x8b4730, emissiveIntensity: .28 });
    const boneGeo = new THREE.CylinderGeometry(.045, .045, .38, 10);
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xfff2d4, roughness: .65 });
    const FETCH = { fly: .85, catch: .60, chew: .40, sprayGap: .15 };
    function mouthWorld() { return mouthAnchor.getWorldPosition(new THREE.Vector3()); }
    function removeSnack(s) { if (s.mesh.parent) s.mesh.parent.remove(s.mesh); }
    function fetchBone(hero, targets = [], onHit, options = {}) {
      if (fetch || snacks.length || !root.parent || !hero || (options.canLaunch && !options.canLaunch())) return false;
      const bone = new THREE.Group();
      const shaft = new THREE.Mesh(boneGeo, boneMat); shaft.rotation.z = Math.PI / 2; bone.add(shaft);
      for (const side of [-1, 1]) for (const up of [-1, 1]) {
        const knob = new THREE.Mesh(snackGeo, boneMat); knob.scale.set(.072, .067, .058); knob.position.set(side * .19, up * .045, 0); bone.add(knob);
      }
      bone.name = 'Bilbo thrown bone';
      root.parent.add(bone);
      fetch = { age: 0, stage: 'flight', bone, from: new THREE.Vector3(hero.x, (hero.y || 0) + 1.1, hero.z), targets: targets.slice(0, 5), onHit, options, next: 0, emitted: 0, puff: 0 };
      bone.position.copy(fetch.from);
      return true;
    }
    function emitTreat(f, index) {
      const target = f.targets[index], origin = mouthWorld();
      const angle = root.rotation.y + (index - 1) * .22;
      const end = target && !target.dead ? new THREE.Vector3(target.x, (target.y || 0) + Math.max(.4, (target.height || 1) * .5), target.z) : origin.clone().add(new THREE.Vector3(Math.sin(angle) * 3, -.4, Math.cos(angle) * 3));
      const mesh = new THREE.Mesh(snackGeo, snackMat); mesh.name = 'Bilbo tiny meat treat';
      mesh.scale.set(.13, .09, .15); mesh.position.copy(origin); mesh.frustumCulled = false; root.parent.add(mesh);
      snacks.push({ mesh, from: origin, end, target, onHit: f.onHit, canLaunch: f.options.canLaunch, routeClear: f.options.routeClear, age: 0, duration: .52 + Math.min(8, origin.distanceTo(end)) * .055 });
      f.puff = .16;
    }
    function updateSnacks(dt) {
      chew = Math.max(0, chew - dt);
      for (let i = snacks.length - 1; i >= 0; i--) {
        const s = snacks[i];
        if (s.canLaunch && !s.canLaunch()) { removeSnack(s); snacks.splice(i, 1); continue; }
        s.age += dt;
        if (s.target && !s.target.dead) s.end.set(s.target.x, (s.target.y || 0) + Math.max(.4, (s.target.height || 1) * .5), s.target.z);
        const u = clamp01(s.age / s.duration), before = s.mesh.position.clone();
        s.mesh.position.lerpVectors(s.from, s.end, u); s.mesh.position.y += Math.sin(Math.PI * u) * .32;
        s.mesh.rotation.set(s.age * 7, s.age * 4, s.age * 8);
        if (s.routeClear && !s.routeClear(before.x, before.z, s.mesh.position.x, s.mesh.position.z)) { removeSnack(s); snacks.splice(i, 1); continue; }
        if (u >= 1) { removeSnack(s); snacks.splice(i, 1); if (s.target && !s.target.dead && s.onHit) s.onHit(s.target); }
      }
      if (fetch) {
        const f = fetch;
        if (!root.parent || (f.options.canLaunch && !f.options.canLaunch())) { clearActions(); return; }
        f.age += dt; f.puff = Math.max(0, f.puff - dt);
        if (f.stage === 'flight') {
          const u = clamp01(f.age / FETCH.fly), to = mouthWorld();
          f.bone.position.lerpVectors(f.from, to, u); f.bone.position.y += Math.sin(Math.PI * u) * .75;
          f.bone.rotation.set(f.age * 3, root.rotation.y + f.age * 4 * (1-u), .25 * Math.sin(u*Math.PI));
          f.bone.scale.setScalar(1 - u * .16);
          if (u >= 1) { f.stage = 'catch'; f.age -= FETCH.fly; }
        } else if (f.stage === 'catch' || f.stage === 'chew') {
          f.bone.position.copy(mouthWorld()); f.bone.quaternion.copy(root.quaternion); f.bone.rotateZ(.045 * Math.sin(t * 9));
          f.bone.scale.setScalar(f.stage === 'chew' ? .84 * (1 - clamp01(f.age / FETCH.chew) * .4) : .84);
          if (f.stage === 'catch' && f.age >= FETCH.catch) { f.stage = 'chew'; f.age -= FETCH.catch; chew = FETCH.chew; }
          else if (f.stage === 'chew' && f.age >= FETCH.chew) { f.stage = 'spray'; f.age -= FETCH.chew; if(f.bone.parent)f.bone.parent.remove(f.bone); }
        } else if (f.stage === 'spray') {
          while(f.age >= f.next && f.emitted < Math.max(3, f.targets.length)) {
            emitTreat(f, f.emitted++); f.next += FETCH.sprayGap;
          }
          if(f.emitted >= Math.max(3,f.targets.length) && f.puff <= 0)fetch = null;
        }
      }
    }
    function clearActions() {
      if (fetch) { if (fetch.bone.parent) fetch.bone.parent.remove(fetch.bone); fetch = null; }
      snacks.forEach(removeSnack); snacks.length = 0; chew = 0; fetchYaw = 0;
    }
    function fetchFacing() {
      if(!fetch || (fetch.stage!=='chew' && fetch.stage!=='spray'))return null;
      const target=fetch.targets.slice(Math.min(fetch.emitted,fetch.targets.length-1)).find(e=>!e.dead) || [...fetch.targets].reverse().find(e=>!e.dead);
      if(!target)return null;
      const origin=root.getWorldPosition(new THREE.Vector3());
      return Math.atan2(target.x-origin.x,target.z-origin.z);
    }
    function update(dt, state = {}) {
      dt = Math.min(Math.max(dt || 0, 0), .1); t += dt;
      const speed = Math.max(0, state.speed || 0), moving = speed > .10;
      run = smooth(run, clamp01(speed / 5.2), 10, dt);
      stride += speed * dt * 3.8;
      rest = moving || state.bark > 0 || state.pounce > 0 || fetch || chew > 0 || state.sniff || state.dig || state.ride || sneezeT >= 0 ? 0 : rest + dt;
      sit = smooth(sit, state.sit || state.selam || state.yalvar || rest > 7 ? 1 : 0, 4, dt);
      happy = smooth(happy, clamp01(state.happy || 0), 2.5, dt); sniff = smooth(sniff, state.sniff ? 1 : 0, 6, dt);
      dig = smooth(dig, state.dig ? 1 : 0, 8, dt); ride = smooth(ride, state.ride ? 1 : 0, 6, dt);
      const age = 1.30 - (state.bark || 0);
      const bark = state.bark > 0 ? Math.exp(-Math.pow((age - .13) / .11, 2)) + Math.exp(-Math.pow((age - .85) / .12, 2)) : 0;
      body.position.y = run * .018 * Math.cos(stride * 2) + .004 * Math.sin(t * 2.2) - sit * .13;
      body.rotation.set(-.09 * sit + .02 * run * Math.cos(stride), 0, .014 * run * Math.sin(stride));
      for (const { b, shin, foot, front, side } of legs) {
        const phase = stride + (front ? 0 : Math.PI) + (side > 0 ? Math.PI : 0), s = Math.sin(phase);
        b.position.y = .75 + (front ? .08 * sit : 0);
        b.rotation.x = .48 * run * s + (front ? -.10 : 1.03) * sit;
        shin.rotation.x = .60 * run * Math.max(0, -Math.cos(phase)) - (front ? 0 : 1.35) * sit;
        foot.rotation.x = -b.rotation.x * .30 - shin.rotation.x * .55;
      }
      neck.rotation.x = -.035 * run + .025 * bark;
      head.rotation.x = -.02 + .028 * (1 - run) * Math.sin(t * 1.4) - .11 * bark;
      head.rotation.y = state.portrait ? -.035 : .045 * (1 - run) * Math.sin(t * .63);
      head.rotation.z = state.portrait ? -.10 : .02 * (1 - run) * Math.sin(t * .7);
      // The smoothed ear angle lives in e.z, so layered offsets (ride flap, sneeze, catch) never accumulate.
      const hyv = head.rotation.y - (this_hy || 0); this_hy = head.rotation.y; earLag = smooth(earLag, Math.max(-.5, Math.min(.5, -hyv * 9)), 9, dt);
      for (const e of ears) { e.z = smooth(e.z, e.side * (.04 + .10 * run * Math.sin(stride - .6) + .10 * bark) + (e.side > 0 ? 1 : -1) * Math.abs(earLag) * .35 + earLag * .12, 12, dt); e.b.rotation.z = e.z; e.b.rotation.x = .05 * Math.sin(t * 1.3 + e.side) * (1 - run); }
      // Happy wag: a phase accumulator lets the tempo rise smoothly (no jump) when Feza is close or something smells good.
      const glee = Math.max(happy, sniff, dig, ride);
      wagPh += dt * (5.4 + 9.5 * glee);
      tail.rotation.y = (.18 + .25 * run + .42 * glee) * Math.sin(wagPh);
      tail.rotation.x = -.10 + .07 * Math.sin(t * 2.7) - sit * .18;
      jaw.rotation.x = (state.portrait ? .105 : .012) + .55 * bark;
      tongue.scale.setScalar(state.portrait ? .72 : bark > .1 ? .8 : .1);
      blinkAt -= dt;
      if (blinkAt <= 0) { blink = .18; blinkAt = 2.7 + Math.random() * 2.4; }
      blink = Math.max(0, blink - dt);
      const lid = state.portrait ? 1 : 1 - .92 * Math.sin(Math.PI * clamp01(blink / .18));
      eyes.forEach(b => { b.scale.set(1.16, lid * 1.16, 1.16); });   // (x/z her kare sıfırlanır: merak/yalvar gözleri sonsuza dek büyütmesin)
      // Anticipation, tucked paws, floppy ears and a soft landing make the playful leap readable.
      const leap = clamp01(state.pounce || 0), nibble = chew > 0 ? Math.sin(t * 25) * .07 + .12 : 0;
      body.rotation.x -= .16 * leap;
      for (const { b, shin, foot, front } of legs) {
        b.rotation.x += (front ? -.9 : .55) * leap;
        shin.rotation.x += (front ? .8 : -.6) * leap; foot.rotation.x -= .22 * leap;
      }
      ears.forEach(({ b, side }) => { b.rotation.x += -.22 * leap + .035 * run * Math.sin(stride + side); });
      head.rotation.x += .09 * nibble - .10 * leap;
      head.rotation.z += .055 * (1 - run) * Math.sin(t * .91) + .02 * nibble;
      jaw.rotation.x += nibble + (run > .45 ? .065 + .025 * Math.sin(t * 8) : 0);
      tongue.scale.setScalar(Math.max(state.portrait ? .72 : .1, run * .55, nibble > 0 ? .6 : 0, bark > .1 ? .8 : 0));
      tail.rotation.y += (fetch || chew > 0 ? .18 * Math.sin(t * 13) : 0);
      funPose(dt, state, bark);
      let actionYaw = 0;
      if (fetch) {
        const f = fetch, hold = f.stage === 'catch' || f.stage === 'chew';
        if (f.stage === 'flight') {
          const aim = root.worldToLocal(f.bone.position.clone());
          actionYaw = Math.max(-.75, Math.min(.75, Math.atan2(aim.x, Math.max(.25, aim.z - .5))));
          head.rotation.x -= .16 * Math.sin(Math.PI * clamp01(f.age / FETCH.fly));
          jaw.rotation.x = .04 + .31 * clamp01(f.age / FETCH.fly);
        } else if (hold) {
          head.rotation.x += .035 * Math.sin(t * 10);
          jaw.rotation.x = f.stage === 'catch' ? .24 : .18 + .045 * Math.sin(t * 18);
          tongue.scale.setScalar(.12); ears.forEach(({b,side})=>b.rotation.z+=side*.08);
        } else {
          const target=f.targets[Math.min(f.emitted,f.targets.length-1)];
          if(target&&!target.dead){const aim=root.worldToLocal(new THREE.Vector3(target.x,0,target.z));actionYaw=Math.max(-.8,Math.min(.8,Math.atan2(aim.x,Math.max(.3,aim.z-.5))));}
          const puff=clamp01(f.puff/.16);jaw.rotation.x=.12+.28*puff;head.rotation.x-=.09*puff;
        }
        tail.rotation.y += .23 * Math.sin(t * 11); eyes.forEach(b=>b.scale.y*=.93);
      }
      fetchYaw = smooth(fetchYaw, actionYaw, 10, dt); head.rotation.y += fetchYaw;
      // Update the geometry after posing so catch and every launch use the animated jaw in this very frame.
      root.updateMatrixWorld(true); updateSnacks(dt);
    }
    // ── Happy / sniff / dig / ride / sneeze poses (layered on the gait above) ──
    function funPose(dt, state, bark) {
      // G5 duygular: merak (başı yana eğer, kulaklar dikilir, gözler iri), selam (oturup ön patisini sallar), yalvar (sevimli yalvarış: baş eğik, iki patisi havada, kuyruk hızlı)
      curK = smooth(curK, state.merak ? 1 : 0, 5, dt); wavK = smooth(wavK, state.selam ? 1 : 0, 6, dt); begK = smooth(begK, state.yalvar ? 1 : 0, 6, dt);
      if (curK > .01) { head.rotation.z += .3 * curK; head.rotation.x -= .07 * curK; for (const e of ears) e.b.rotation.x -= .25 * curK; eyes.forEach(b => { b.scale.x *= 1 + .1 * curK; }); }
      if (wavK > .01) { body.rotation.x -= .42 * wavK; head.rotation.x += .2 * wavK; } if (wavK > .01) for (const L of legs) if (L.front && L.side > 0) { L.b.rotation.x = THREE.MathUtils.lerp(L.b.rotation.x, -1.7 + .4 * Math.sin(t * 9), wavK); L.shin.rotation.x = THREE.MathUtils.lerp(L.shin.rotation.x, .9, wavK); }
      if (begK > .01) { body.rotation.x -= .5 * begK; head.rotation.x += .1 * begK; head.rotation.z += .2 * begK; head.rotation.x += .12 * begK; for (const L of legs) if (L.front) { L.b.rotation.x = THREE.MathUtils.lerp(L.b.rotation.x, -1.5 + .15 * Math.sin(t * 6 + L.side), begK); L.shin.rotation.x = THREE.MathUtils.lerp(L.shin.rotation.x, .85, begK); } wagPh += dt * 6 * begK; eyes.forEach(b => { b.scale.x *= 1 + .18 * begK; b.scale.z *= 1 + .18 * begK; }); }
      const wig = Math.sin(wagPh);
      // Whole-rear wiggle with the wag; the neck counter-turns so the friendly face stays steady.
      const rear = .075 * Math.max(happy, sniff) * (1 - run) * (1 - sit) * wig;
      body.rotation.y += rear; neck.rotation.y = -rear;
      body.rotation.z += .02 * happy * (1 - run) * Math.sin(wagPh + .8);
      // Open, smiling mouth with the tongue out when he is happy, running or riding.
      const grin = Math.max(happy * (1 - sniff) * (1 - dig), ride);
      jaw.rotation.x += .15 * grin + .035 * grin * Math.sin(t * 9.5);
      tongue.rotation.x = .18 + .32 * grin + .05 * Math.sin(t * 9.5) * grin;
      tongue.scale.setScalar(Math.max(tongue.scale.x, .92 * grin));
      if (ride > .01) for (const { b, side } of ears) b.rotation.z += side * ride * (.10 + .12 * Math.sin(t * 15 + side));
      if (sniff > .01) {
        const burstOn = Math.sin(t * 3.1) > -.2 ? 1 : 0;
        neck.rotation.x += .66 * sniff; head.rotation.x += .26 * sniff + .05 * sniff * burstOn * Math.sin(t * 34);
        head.rotation.y += .22 * sniff * Math.sin(t * 1.7);
        body.rotation.x += .05 * sniff;
        for (const { b } of ears) b.rotation.x -= .2 * sniff;
        for (const e of eyes) e.scale.y *= 1 - .25 * sniff;
      }
      if (dig > .01) {
        body.rotation.x += .27 * dig; body.position.y -= .04 * dig;
        neck.rotation.x += .40 * dig; head.rotation.x += .16 * dig;
        for (const L of legs) {
          if (L.front) {
            const s = Math.sin(t * 17 + (L.side > 0 ? Math.PI : 0));
            L.b.rotation.x += (-.42 - .55 * s - L.b.rotation.x * .6) * dig;
            L.shin.rotation.x += (.75 * Math.max(0, s) + .15) * dig;
            L.foot.rotation.x += (-.35 * Math.max(0, -s)) * dig;
          } else L.b.rotation.x -= .25 * dig;
        }
        for (const e of eyes) e.scale.y *= 1 - .15 * dig;
      }
      if (sneezeT >= 0) sneezePose(dt);
      accPose();
    }
    function ease(u) { u = clamp01(u); return u * u * (3 - 2 * u); }
    function sneezePose(dt) {
      const before = sneezeT; sneezeT += dt;
      if (before < SNEEZE.wind && sneezeT >= SNEEZE.wind) {
        const cb = sneezeCb; sneezeCb = null;
        if (cb) { try { root.updateMatrixWorld(true); cb(mouthWorld()); } catch (err) { console.warn('Bilbo sneeze', err); } }
      }
      if (sneezeT < SNEEZE.wind) {
        // "ha… ha…": head tips back in two little bobs, eyes squeeze, nose wrinkles up.
        const u = sneezeT / SNEEZE.wind, k = ease(u / .85);
        const bob = Math.max(0, Math.sin(u * Math.PI * 2.2)) * (1 - u * .5);
        head.rotation.x -= .30 * k + .10 * bob; neck.rotation.x -= .16 * k;
        jaw.rotation.x += .10 * k;
        for (const e of eyes) e.scale.y *= 1 - .72 * k;
        for (const { b } of ears) b.rotation.x -= .12 * k;
        body.position.y += .015 * bob;
      } else {
        const a = sneezeT - SNEEZE.wind, snap = Math.exp(-9 * a), wob = Math.sin(a * 26) * Math.exp(-6 * a);
        head.rotation.x += .55 * snap - .08 * wob; neck.rotation.x += .32 * snap;
        body.rotation.x += .10 * snap; body.position.y += .07 * snap * Math.max(0, Math.cos(a * 12));
        jaw.rotation.x += .38 * snap;
        for (const e of eyes) e.scale.y *= a < .25 ? .08 : 1 - .6 * snap;
        for (const { b, side } of ears) { b.rotation.z += side * .9 * snap; b.rotation.x -= .5 * snap; }
        if (sneezeT >= SNEEZE.total) sneezeT = -1;
      }
    }
    function sneeze(onAchoo) {
      if (sneezeT >= 0) return false;
      sneezeT = 0; sneezeCb = typeof onAchoo === 'function' ? onAchoo : null; return true;
    }

    // ── Accessories: small meshes on the bones (they follow the skinned animation). Built lazily, cached. ──
    const accCache = {}, accOwned = [];
    let accId = null, acc = null;
    const own = x => { accOwned.push(x); return x; };
    function std(color, o) { return own(new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .55 }, o || {}))); }
    function add(parent, geo, mat, p, s, r) {
      const m = new THREE.Mesh(geo, mat); m.castShadow = true;
      if (p) m.position.set(p[0], p[1], p[2]);
      if (s) m.scale.set(s[0], s[1], s[2]);
      if (r) m.rotation.set(r[0], r[1], r[2]);
      parent.add(m); return m;
    }
    function canvasTex(w, h, draw) {
      const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
      const tx = own(new THREE.CanvasTexture(c)); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return tx;
    }
    function starShape(R, r, n = 5) {
      const s = new THREE.Shape();
      for (let i = 0; i <= n * 2; i++) {
        const a = Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r : R;
        if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q); else s.moveTo(Math.cos(a) * q, Math.sin(a) * q);
      }
      return s;
    }
    let sph = null;
    function ringOnNeck(g, color, tube, mat) {
      // A ring hugging the neck just behind the head (tilted along the neck).
      const ring = new THREE.Group(); ring.position.set(0, .04, .07); ring.rotation.x = -.95; g.add(ring);
      add(ring, own(new THREE.TorusGeometry(.305, tube, 12, 44)), mat || std(color, { roughness: .5 }), null, [1.08, 1, 1]);
      return ring;
    }
    const BUILD = {
      tasma() {
        const g = new THREE.Group(); neck.add(g);
        const ring = ringOnNeck(g, 0xe0303a, .042);
        const gold = std(0xffc53d, { metalness: .55, roughness: .3, emissive: 0x6b4a00, emissiveIntensity: .25 });
        add(ring, own(new THREE.TorusGeometry(.022, .007, 6, 14)), gold, [0, -.335, .02], null, [Math.PI / 2, 0, 0]);
        // Bone-shaped name tag.
        const tag = new THREE.Group(); tag.position.set(0, -.385, .03); tag.rotation.x = .2; ring.add(tag);
        add(tag, own(new THREE.CylinderGeometry(.017, .017, .085, 10)), gold, null, null, [0, 0, Math.PI / 2]);
        for (const x of [-.045, .045]) for (const y of [-.016, .016]) add(tag, sph, gold, [x, y, 0], [.024, .024, .016]);
        return { g, ring };
      },
      bandana() {
        const g = new THREE.Group(); neck.add(g);
        const tex = canvasTex(128, 128, (c, w, h) => {
          c.fillStyle = '#2f78e0'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff';
          for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.beginPath(); c.arc(x * 16 + (y % 2) * 8 + 4, y * 16 + 8, 3.6, 0, Math.PI * 2); c.fill(); }
        });
        const mat = std(0xffffff, { map: tex, roughness: .78, side: THREE.DoubleSide });
        ringOnNeck(g, 0x2f78e0, .036, mat);
        // Triangle cloth draped over the chest (curved around it).
        const W = .30, H = .34, geo = own(new THREE.PlaneGeometry(W * 2, H, 8, 6)), p = geo.attributes.position, uv = geo.attributes.uv;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), v = (y + H / 2) / H;   // v: 0 tip, 1 top
          const nx = x * v; p.setXYZ(i, nx, y, -2.2 * nx * nx - .10 * (1 - v) * (1 - v));
          uv.setXY(i, .5 + nx * 1.4, v);
        }
        geo.computeVertexNormals();
        const cloth = new THREE.Group(); cloth.position.set(0, -.10, .37); cloth.rotation.x = .30; g.add(cloth);
        add(cloth, geo, mat, [0, -H / 2 + .04, 0]);
        return { g, cloth };
      },
      sapka() {
        const g = new THREE.Group(); g.position.set(-.02, .255, -.01); g.rotation.set(-.12, 0, .26); head.add(g);
        const tex = canvasTex(64, 128, (c, w, h) => {
          c.fillStyle = '#ff5fa2'; c.fillRect(0, 0, w, h);
          const cols = ['#ffd84a', '#5fd3ff', '#ffffff'];
          for (let i = 0; i < 6; i++) { c.fillStyle = cols[i % 3]; c.fillRect(0, i * 22 + 6, w, 9); }
        });
        add(g, own(new THREE.ConeGeometry(.115, .30, 28, 1, true)), std(0xffffff, { map: tex, roughness: .6, side: THREE.DoubleSide }), [0, .15, 0]);
        add(g, own(new THREE.TorusGeometry(.112, .018, 8, 28)), std(0xffffff, { roughness: .9 }), [0, .005, 0], null, [Math.PI / 2, 0, 0]);
        const pom = add(g, sph, std(0xffe14d, { roughness: .95 }), [0, .31, 0], [.046, .046, .046]);
        // Thin elastic under the chin.
        const band = own(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
          new THREE.Vector3(-.10, .0, .03), new THREE.Vector3(-.21, -.20, .14), new THREE.Vector3(-.07, -.42, .27),
          new THREE.Vector3(.14, -.36, .26), new THREE.Vector3(.17, -.10, .09), new THREE.Vector3(.10, .0, .03)]), 24, .0055, 5, false));
        add(g, band, std(0xff4d8d, { roughness: .7 }));
        return { g, pom };
      },
      gozluk() {
        const g = new THREE.Group(); head.add(g);
        const frame = std(0x1d1f2a, { roughness: .35 });
        const lens = std(0x16224a, { roughness: .12, metalness: .3, emissive: 0x0a1030, emissiveIntensity: .4 });
        const glint = own(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75 }));
        const disc = own(new THREE.CylinderGeometry(1, 1, 1, 24)), rim = own(new THREE.TorusGeometry(1, .14, 6, 24));
        const arm = own(new THREE.BoxGeometry(.014, .016, .23));
        for (const side of [-1, 1]) {
          const l = new THREE.Group(); l.position.set(side * .192, .145, .338); l.rotation.set(0, side * .42, 0); g.add(l);
          add(l, disc, lens, null, [.080, .014, .068], [Math.PI / 2, 0, 0]);
          add(l, rim, frame, [0, 0, .004], [.082, .070, .10]);
          add(l, sph, glint, [-.024, .022, .012], [.016, .008, .003], [0, 0, .6]).castShadow = false;
          // Arm back toward the ear.
          add(g, arm, frame, [side * .262, .15, .19], null, [0, side * .32, 0]);
        }
        add(g, own(new THREE.TorusGeometry(.09, .011, 6, 16, Math.PI)), frame, [0, .16, .362], [1.05, .55, 1]);
        return { g };
      },
      pelerin() {
        const g = new THREE.Group(); g.position.set(0, 1.16, .24); body.add(g);   // pivot over the shoulders
        const red = std(0xe2343f, { roughness: .6, side: THREE.DoubleSide });
        // Cape surface: v runs shoulders → rump, u wraps down both flanks just outside the trunk; soft folds deepen toward the hem.
        const L = .70;
        const surf = (u, v, out, lift) => {
          const ang = (u * 2 - 1) * (.70 + .50 * v) * (1 - .15 * (1 - v));
          const fold = 1 + (.035 * Math.sin(u * Math.PI * 8 + .4) * v * v) + (out || 0);
          const rx = (.385 + .07 * v * v) * fold, ry = (.405 - .01 * v) * fold, cy = .80 - .03 * v;
          const hem = v > .999 ? .035 * Math.max(0, Math.cos(u * Math.PI * 8 + .4)) : 0;   // gently scalloped hem
          return new THREE.Vector3(Math.sin(ang) * rx, cy + Math.cos(ang) * ry - 1.16 + (lift || 0) - hem * Math.abs(Math.sin(ang)), -v * L);
        };
        const geo = own(new THREE.PlaneGeometry(1, 1, 24, 14)), p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) { const q = surf(p.getX(i) + .5, .5 - p.getY(i)); p.setXYZ(i, q.x, q.y, q.z); }
        geo.computeVertexNormals();
        const cape = new THREE.Group(); g.add(cape);
        add(cape, geo, red);
        // Golden trim along the shoulder edge and the hem (a hair outside the cloth so it always shows).
        const trim = std(0xffc93c, { roughness: .35, metalness: .35, emissive: 0x7a5200, emissiveIntensity: .35 });
        for (const v of [0, 1]) {
          const pts = [];
          for (let k = 0; k <= 24; k++) pts.push(surf(k / 24, v, .03, .006));
          add(cape, own(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .021, 6, false)), trim);
        }
        // Big yellow star with a white outline on the middle of the back.
        const mid = surf(.5, .48, .02, .01);
        const starG = new THREE.Group(); starG.position.copy(mid); starG.rotation.x = -Math.PI / 2 + .03; cape.add(starG);
        add(starG, own(new THREE.ShapeGeometry(starShape(.135, .062))), std(0xffffff, { roughness: .6, side: THREE.DoubleSide }), [0, 0, -.002]);
        add(starG, own(new THREE.ShapeGeometry(starShape(.11, .05))),
          std(0xffd23a, { roughness: .45, emissive: 0x8a6000, emissiveIntensity: .45, side: THREE.DoubleSide }), [0, 0, .004]);
        // Gold clasp at the shoulders.
        add(g, sph, trim, [0, .02, .01], [.05, .05, .035]);
        return { g, cape };
      },
    };
    function setAccessory(id) {
      id = id && BUILD[id] ? id : null;
      if (id === accId) return true;
      if (acc) acc.g.visible = false;
      accId = id; acc = null;
      if (!id) return true;
      if (!sph) sph = own(new THREE.SphereGeometry(1, 16, 12));
      if (!accCache[id]) accCache[id] = BUILD[id]();
      acc = accCache[id]; acc.g.visible = true;
      accPose(); return true;
    }
    function accPose() {
      if (!acc) return;
      if (accId === 'sapka') {
        acc.g.rotation.z = .26 + .07 * run * Math.sin(stride * 2) + .04 * Math.sin(wagPh * .5) * happy;
        acc.pom.position.x = -.02 * run * Math.sin(stride * 2 + 1);
      } else if (accId === 'pelerin') {
        acc.cape.rotation.x = -(.06 + .30 * run + .1 * ride) * (.8 + .2 * Math.sin(t * 11)) - .03 * Math.sin(t * 2.3);
        acc.cape.rotation.z = .05 * run * Math.sin(stride);
      } else if (accId === 'bandana') {
        acc.cloth.rotation.x = .30 + .2 * run + .12 * run * Math.max(0, Math.sin(stride * 2));
      }
    }
    update(0);
    function dispose() { clearActions(); meshes.forEach(m => m.geometry.dispose()); snackGeo.dispose(); snackMat.dispose(); boneGeo.dispose(); boneMat.dispose(); skel.dispose();
      for (const k in accCache) { const g = accCache[k].g; if (g.parent) g.parent.remove(g); } accOwned.forEach(x => x.dispose()); }
    return { root, update, dispose, bones, meshes, mouthAnchor, fetchBone, fetchFacing, clearActions, isFetching: () => !!fetch || snacks.length > 0,
      fetchStage: () => fetch ? fetch.stage : snacks.length ? 'spray' : 'idle',
      saddle, head, neck, body, setAccessory, accessory: () => accId, sneeze, isSneezing: () => sneezeT >= 0 };
  }

  let portraitUrl = null;
  function portrait() {
    if (portraitUrl) return portraitUrl;
    if (typeof renderer === 'undefined') return null;
    const N = 192, sc = new THREE.Scene(), m = create(); m.update(0, { portrait: true }); sc.add(m.root);
    sc.add(new THREE.HemisphereLight(0xfff3dd, 0x5f4b3d, 1.5));
    const key = new THREE.DirectionalLight(0xffe5c4, 3.1); key.position.set(-3, 4, 5); sc.add(key);
    const fill = new THREE.DirectionalLight(0xc5defb, 1.5); fill.position.set(3, 2, -1); sc.add(fill);
    const cam = new THREE.OrthographicCamera(-.54, .54, .54, -.54, .1, 10);
    cam.position.set(.10, 1.28, 4); cam.lookAt(0, 1.15, .55); cam.updateMatrixWorld();
    const rt = new THREE.WebGLRenderTarget(N, N, { samples: 4, colorSpace: THREE.SRGBColorSpace });
    const oldRT = renderer.getRenderTarget(), oldC = renderer.getClearColor(new THREE.Color()), oldA = renderer.getClearAlpha();
    try {
      renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sc, cam);
      const pixels = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(rt, 0, 0, N, N, pixels);
      const c = document.createElement('canvas'); c.width = c.height = N;
      const ctx = c.getContext('2d'), out = ctx.createImageData(N, N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const a = ((N - 1 - y) * N + x) * 4, b = (y * N + x) * 4, alpha = pixels[a + 3], k = alpha > 0 ? 255 / alpha : 0;
        for (let j = 0; j < 3; j++) out.data[b + j] = Math.min(255, pixels[a + j] * k);
        out.data[b + 3] = alpha;
      }
      ctx.putImageData(out, 0, 0); portraitUrl = c.toDataURL('image/png'); return portraitUrl;
    } finally { renderer.setRenderTarget(oldRT); renderer.setClearColor(oldC, oldA); rt.dispose(); m.dispose(); }
  }
  // Hub UI list (Bilbo'nun Köşesi): id → model.setAccessory(id); simge = emoji yer tutucu
  const ACCESSORIES = Object.freeze([
    { id: 'tasma', ad: 'Kırmızı Tasma', simge: '🦴' },
    { id: 'bandana', ad: 'Puantiyeli Bandana', simge: '🧣' },
    { id: 'sapka', ad: 'Parti Şapkası', simge: '🥳' },
    { id: 'gozluk', ad: 'Havalı Gözlük', simge: '🕶️' },
    { id: 'pelerin', ad: 'Süper Pelerin', simge: '🦸' },
  ]);
  return { create, portrait, ACCESSORIES };
})();

/* ==== 04_piril.js ==== */
/* Pırıl — Feza'nın peluş yavru ejderhası (3B). Klasik script; yalnız THREE gerekir (ev ekranı da bu dosyayı tek başına okur).
   Kaynak: ../feza-piril/src/piril.js (2B çizim: oranlar, renkler, göz/ibik/kuyruk/karın). Ölçek: 2B birim × 0,02 m.
   Yapı: kemik iskeleti + tek parça "yumuşak" yüzey (Bilbo gibi): tüm parçalar malzemeye göre birleştirilir →
   4 çizim çağrısı (peluş, göz, parıltı, ışık kanat), ~14,9k üçgen (takılı süs +1 çizim).

   Genel API:
     PIRIL.create()            → model m (BILBO.create ile aynı biçim: root, update(dt, durum), dispose, bones, meshes, mouthAnchor,
                                 fetchBone/fetchFacing/clearActions/isFetching/fetchStage (ışık nefesi atışı), saddle, head, neck, body,
                                 setAccessory/accessory (yok sayılır), sneeze/isSneezing)
     PIRIL.yap(opts)           → m (+ m.group = m.root, m.guncelle(dt) = m.update(dt, m.durum)); opts: { isik: 0..5, uyku, ucus }
     PIRIL.portrait()          → yüz resmi dataURL (renderer varsa)
     PIRIL.ACCESSORIES         → 5 süs (her ışıkla biri açılır): mantar şapka, inci kolye, güneş fuları, papyon, gökkuşağı tacı; m.setAccessory(id|null)
     m.isik(n)                 → ışık sayısı 0..5: kanatlar büyür ve parlar (0: sönük minik kanatlar)
     m.takla()                 → sevinç taklası (havada ters dönüş)
     m.nefes(sn)               → ışık nefesi pozu (yanak şişer, ağız "O", başı öne); ağzın dünya yeri: m.agiz()
     m.salla(sn)               → el/kanat sallama
     m.uyu(acik)               → uyuma (gözler kapalı, kıvrılır, kanatlar söner)
     m.bak(v3|null)            → başı bir dünya noktasına çevir (ör. Feza'nın başı)
     m.sevin(sn)               → mutlu gözler + kuyruk sallama
   update(dt, durum): durum = { speed, hop, pounce, bark, sit, happy, ride } (Bilbo ile aynı alanlar; bark → kısa nefes pozu,
   pounce → hızlı dalış, sit → yorgun/kıvrık, ride → sırtında Feza var (büyük Pırıl)). Model kendi havada durma yüksekliğini taşır
   (m.yukseklik, varsayılan 1.25 m: kökün altı yer). */
const PIRIL = (() => {
  'use strict';
  const clamp01 = x => Math.max(0, Math.min(1, x));
  const smooth = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  const S = 0.02;                       // 2B birim → metre
  const COL0 = {                        // piril.js DR_COL
    pur: 0xb28ae6, purL: 0xd2b6f7, purD: 0x8660c4, line: 0x52338c, lime: 0xbde43a, limeL: 0xd9f27e, limeD: 0x93bd28,
    crest: 0x2f8a2c, crestL: 0x55ad44, crestD: 0x1f5c1c, eye: 0x1c1228, lash: 0x3b2366, mouth: 0x4a1d4a, blush: 0xff8cc6, tongue: 0xff8fb8,
  };

  // ── Malzemeler (bir kez; bütün Pırıl'lar paylaşır) ──
  // Peluş: tepe ışığına yumuşak kadife parlaklığı (fresnel), ince kumaş pürüzü ve karında fıstık yeşili çizgiler (aPel maskesi).
  const LIN = h => { const c = new THREE.Color(h); return c.r.toFixed(4) + ',' + c.g.toFixed(4) + ',' + c.b.toFixed(4); };
  const MY = .1 - .162;   // ağız çizgisi (baş kemiğine göre y)
  function pelus(mat, COL = COL0, key = 'pirilPelus') {
    mat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', 'attribute float aPel; varying float vPel; varying vec3 vBind;\n#include <common>')
        .replace('#include <common>', 'varying vec3 vBN;\n#include <common>')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vPel = aPel; vBind = position; vBN = normal;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', 'varying float vPel; varying vec3 vBind; varying vec3 vBN;\n#include <common>')
        .replace('#include <color_fragment>', `#include <color_fragment>
          { // fıstık yeşili karın (vPel 1: gövde paneli) ve çene (vPel 2: ağız çizgisinin altı); keskin ama yumuşak kenar
            float m = 0.0;
            if (vPel > 0.5 && vPel < 1.5) {
              float e = (vBind.x / 0.118) * (vBind.x / 0.118) + ((vBind.y - 1.255) / 0.218) * ((vBind.y - 1.255) / 0.218);
              m = (1.0 - smoothstep(0.86, 1.0, e)) * smoothstep(0.0, 0.035, vBind.z);
            } else if (vPel > 1.5) {
              float ly = vBind.y - 1.47;
              m = (1.0 - smoothstep(${MY - .003}, ${MY + .009}, ly)) * smoothstep(0.07, 0.11, vBind.z) * (1.0 - smoothstep(0.13, 0.17, abs(vBind.x)));
            }
            vec3 lime = mix(vec3(${LIN(COL.limeD)}), vec3(${LIN(COL.lime)}), clamp(0.55 + vBN.y * 0.5 + vBN.z * 0.25, 0.0, 1.0));
            lime = mix(lime, vec3(${LIN(COL.limeL)}), clamp(vBN.y, 0.0, 1.0) * 0.6);
            diffuseColor.rgb = mix(diffuseColor.rgb, lime, m);
            if (vPel > 0.5 && vPel < 1.5) {   // karın panelinin çevresinde peluş dikiş izi (kesik çizgi)
              float e2 = (vBind.x / 0.118) * (vBind.x / 0.118) + ((vBind.y - 1.255) / 0.218) * ((vBind.y - 1.255) / 0.218);
              float band = smoothstep(1.03, 1.06, e2) * (1.0 - smoothstep(1.09, 1.12, e2)) * smoothstep(0.0, 0.03, vBind.z);
              float dash = step(0.45, fract(atan(vBind.y - 1.255, vBind.x) * 9.0));
              diffuseColor.rgb *= 1.0 - 0.28 * band * dash;
            }
            // karın çizgileri (dikiş gibi yumuşak, ~3 cm arayla) ve kumaş pürüzü
            float st = abs(sin(vBind.y * 101.0));
            diffuseColor.rgb *= 1.0 - m * 0.34 * smoothstep(0.62, 0.97, st);
            float n = fract(sin(dot(floor(vBind * 260.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
            diffuseColor.rgb *= 0.965 + 0.05 * n;
          }`)
        .replace('#include <opaque_fragment>', `{ float rim = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
            outgoingLight += diffuseColor.rgb * vec3(1.05, 0.98, 1.12) * (pow(rim, 2.4) * 0.62); }
          #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => key;
    return mat;
  }
  const furMat0 = pelus(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 }));
  const COL = COL0;
  const eyeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0 });
  const shineMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  // Işık kanat dokusu (atlas): sol yarı tüy (yumuşak elips, beyaz kenar, ince damar), sağ yarı yuvarlak parıltı.
  function wingTexture() {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
    // Tek parça EJDERHA (yarasa) kanadı, sol 256×256: kök (12,150), bilek W (118,52), uç T (246,22).
    // Kol + 3 parmak kemiği bilekten yuvarlak taraklı arka kenara uzanır; zar dolgun (az saydam), kemikler ve kenar ışıl ışıl.
    const R = [12, 150], W = [118, 52], T = [246, 22], F2 = [238, 118], F3 = [184, 196], F4 = [102, 226], B = [16, 190];
    const wingPath = () => {
      x.beginPath(); x.moveTo(...R);
      x.bezierCurveTo(40, 98, 80, 58, ...W);                // kol (ön kenar)
      x.bezierCurveTo(170, 30, 214, 16, ...T);              // el → uç
      x.quadraticCurveTo(204, 74, ...F2);                   // yuvarlak taraklar (içe kavisli)
      x.quadraticCurveTo(170, 142, ...F3);
      x.quadraticCurveTo(122, 168, ...F4);
      x.quadraticCurveTo(58, 178, ...B);
      x.quadraticCurveTo(4, 172, ...R); x.closePath();
    };
    // Zar: kökte sıcak leylak → ortada pembe-leylak → taraklı kenarda şeftali pembesi (2B Pırıl'ın kanadı gibi canlı, dolgun);
    // kenara doğru içten ışıyan yumuşak bir ışık bandı ve zarın üstünde birkaç minik ışık benekleri (tek doku: çizim yükü yok).
    x.save(); wingPath(); x.clip();
    let g = x.createRadialGradient(W[0] - 10, W[1] + 34, 8, W[0] + 30, W[1] + 50, 220);
    g.addColorStop(0, 'rgba(206,176,255,0.97)'); g.addColorStop(0.42, 'rgba(178,132,252,0.96)'); g.addColorStop(0.78, 'rgba(232,150,236,0.95)'); g.addColorStop(1, 'rgba(255,184,214,0.95)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.lineCap = 'round'; x.lineJoin = 'round';
    x.globalCompositeOperation = 'lighter';                     // kenardan içe yumuşak ışık (zarın kendisi ışıyormuş gibi)
    x.strokeStyle = 'rgba(255,214,246,0.30)'; x.lineWidth = 26; wingPath(); x.stroke();
    x.strokeStyle = 'rgba(255,226,250,0.30)'; x.lineWidth = 12; wingPath(); x.stroke();
    x.globalCompositeOperation = 'source-over';
    for (const [sx, sy, sr] of [[150, 64, 3.2], [196, 52, 2.4], [132, 112, 2.6], [178, 98, 2], [96, 150, 2.4], [60, 128, 1.8], [214, 86, 1.8], [118, 186, 1.8]]) {
      const sg = x.createRadialGradient(sx, sy, 0, sx, sy, sr * 3);
      sg.addColorStop(0, 'rgba(255,255,255,0.95)'); sg.addColorStop(.35, 'rgba(255,240,255,0.55)'); sg.addColorStop(1, 'rgba(255,240,255,0)');
      x.fillStyle = sg; x.beginPath(); x.arc(sx, sy, sr * 3, 0, 6.283); x.fill();
    }
    x.restore();
    x.lineCap = 'round'; x.lineJoin = 'round';
    x.shadowColor = 'rgba(255,236,252,0.85)'; x.shadowBlur = 7;
    x.strokeStyle = 'rgba(255,242,252,0.95)'; x.lineWidth = 5; wingPath(); x.stroke();     // ışıklı kenar (yumuşak)
    x.strokeStyle = 'rgba(255,236,250,0.9)'; x.lineWidth = 5; x.beginPath();               // kemikler: kol ve üç parmak (incecik: zar bütün görünsün)
    x.moveTo(...R); x.bezierCurveTo(40, 98, 80, 58, ...W);
    x.moveTo(...W); x.quadraticCurveTo(196, 60, ...F2);
    x.moveTo(...W); x.quadraticCurveTo(160, 120, ...F3);
    x.moveTo(...W); x.quadraticCurveTo(112, 140, ...F4);
    x.stroke();
    x.fillStyle = 'rgba(255,250,255,1)';
    for (const p of [W, T, F2, F3, F4]) { x.beginPath(); x.arc(p[0], p[1], p === W ? 7.5 : 5.5, 0, 6.283); x.fill(); }   // yuvarlak eklem/uçlar
    x.shadowBlur = 0;
    // yuvarlak parıltı (kuyruk ucu, nefes topları): sağ 256×256
    g = x.createRadialGradient(384, 128, 0, 384, 128, 124);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(256, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  const wingTex = wingTexture();
  // Kanat malzemesi her modelde ayrı (ışık sayısı modele göre değişir) ama aynı program.
  function makeWingMat() {
    return new THREE.MeshBasicMaterial({ map: wingTex, vertexColors: true, transparent: true, depthWrite: false,
      side: THREE.DoubleSide, toneMapped: false, opacity: 0.8 });
  }

  // Işık nefesi topları (paylaşılan): çekirdek renkleri + atlasın parıltı yarısından ışık halesi
  // yuvarlak gölge dokusu: atlasın parıltı yarısı (beyaz merkez → saydam kenar), renk malzemeden
  const GOLGE_TEX = (() => { if (!wingTex) return null; const tx = wingTex.clone(); tx.repeat.set(.5, 1); tx.offset.set(.5, 0); tx.needsUpdate = true; return tx; })();
  const SHOT_COLS = [0xfff2a8, 0xffd6f2, 0xd9c8ff, 0xc8f7e6];
  const SHOT_MATS = SHOT_COLS.map(c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
  const SHOT_HALO = (() => {
    if (!wingTex) return [];
    const tx = wingTex.clone(); tx.repeat.set(.5, 1); tx.offset.set(.5, 0); tx.needsUpdate = true;
    return SHOT_COLS.map(c => new THREE.SpriteMaterial({ map: tx, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: .9 }));
  })();
  // ── Geometriler (paylaşılan) ──
  const sphere = new THREE.SphereGeometry(1, 18, 12);
  const eyeSphere = new THREE.SphereGeometry(1, 20, 13);
  const headSphere = new THREE.SphereGeometry(1, 32, 22);
  const detail = new THREE.SphereGeometry(1, 12, 9);
  const tiny = new THREE.SphereGeometry(1, 8, 6);
  // Dikey loft: kesitler [y, yarıçap x, yarıçap z, merkez z] (Catmull-Rom ile yumuşatılır)
  function loftY(sections, rows, sides) {
    const pos = [], uv = [], idx = [];
    const sample = (t, k) => {
      const u = t * (sections.length - 1), i = Math.min(sections.length - 2, Math.floor(u)), f = u - i;
      const a = sections[Math.max(0, i - 1)][k], b = sections[i][k], c = sections[i + 1][k], d = sections[Math.min(sections.length - 1, i + 2)][k];
      return 0.5 * ((2 * b) + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f * f * f);
    };
    for (let i = 0; i <= rows; i++) {
      const t = i / rows, y = sample(t, 0), rx = Math.max(0.0008, sample(t, 1)), rz = Math.max(0.0008, sample(t, 2)), cz = sample(t, 3);
      for (let j = 0; j <= sides; j++) {
        const a = j / sides * Math.PI * 2;
        pos.push(Math.sin(a) * rx, y, cz + Math.cos(a) * rz); uv.push(j / sides, t);
        if (i < rows && j < sides) { const n = i * (sides + 1) + j; idx.push(n, n + sides + 1, n + 1, n + 1, n + sides + 1, n + sides + 2); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  // Gövde: armut (aşağısı geniş), 2B önden/yandan çizimden. y: kalça merkezi 0, boyun 0.22.
  const bodyGeo = loftY([[.232, .001, .001, .0], [.222, .06, .055, .0], [.18, .118, .108, .006], [.11, .162, .148, .012],
    [.03, .188, .172, .018], [-.05, .2, .184, .02], [-.13, .192, .178, .014], [-.185, .162, .152, .006], [-.215, .105, .1, 0], [-.226, .001, .001, 0]], 26, 26);
  // Kuyruk: -z yönünde, kökte kalın (r .11) uca doğru incelir (r .04); kemiklerle kıvrılır.
  function tailGeo() {
    const g = new THREE.BufferGeometry(), pos = [], uv = [], idx = [], rows = 22, sides = 12, L = .5;
    for (let i = 0; i <= rows; i++) {
      const t = i / rows, r = THREE.MathUtils.lerp(.105, .036, Math.pow(t, .75)) * (i === 0 ? .6 : 1);
      for (let j = 0; j <= sides; j++) {
        const a = j / sides * Math.PI * 2;
        pos.push(Math.sin(a) * r, Math.cos(a) * r * .92, -t * L); uv.push(j / sides, t);
        if (i < rows && j < sides) { const n = i * (sides + 1) + j; idx.push(n, n + 1, n + sides + 1, n + 1, n + sides + 2, n + sides + 1); }
      }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const tailG = tailGeo();
  // Yassı kürek kuyruk ucu (yaprak/maça): yandan görülen şekil, x yönünde ince.
  function spadeGeo() {
    const s = new THREE.Shape();
    s.moveTo(0, -1.4); s.bezierCurveTo(-0.4, -4.2, -3.4, -4.7, -5.2, -3.2); s.bezierCurveTo(-6.8, -1.9, -8.2, -0.6, -8.2, 0.2);
    s.bezierCurveTo(-8.2, 1, -6.8, 2.3, -5.2, 3.4); s.bezierCurveTo(-3.4, 4.8, -0.4, 4.3, 0, 1.4); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: true, bevelThickness: 0.9, bevelSize: 0.8, bevelSegments: 2, curveSegments: 6 });
    g.translate(0, 0, -0.3); g.scale(S * 1.25, S * 1.25, S * 1.25);
    g.rotateY(Math.PI / 2);   // şekil x → -z (kuyruk yönü), kalınlık x
    return g;
  }
  const spadeG = spadeGeo();
  // Yüzgeç kulak (drEar): kök (0,0), uç dışarı (+x), arkası taraklı (alt kenar).
  function earGeo() {
    const P = (ex, ey) => [-ey * S * .95, ex * S * .95];
    const s = new THREE.Shape(), q = (a, b, c, d) => s.quadraticCurveTo(...P(a, b), ...P(c, d));
    s.moveTo(...P(1.2, 1.4)); q(1.8, -5, 0.6, -10.6);
    q(-1.6, -9.4, -3, -7.4); q(-4.8, -6.6, -5.2, -4.2);
    q(-6.6, -3, -6.4, -0.6); q(-3, 0.6, 1.2, 1.4); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: .006, bevelEnabled: true, bevelThickness: .008, bevelSize: .007, bevelSegments: 2, curveSegments: 5 });
    g.translate(0, 0, -.003);
    const p = g.attributes.position;   // hafif kepçe: uçlar öne kıvrılır (yandan bakınca levha gibi durmasın)
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, p.getZ(i) + 1.6 * x * x + .5 * y * y); }
    g.computeVertexNormals(); return g;
  }
  const earG = earGeo();
  // Kalın kirpik çizgisi (göz üst kenarı, elipsin üst yarısı) ve mutlu göz kavisi "^"
  function arcTube(rx, ry, a0, a1, r, zb) {
    const pts = [];
    for (let i = 0; i <= 16; i++) { const a = a0 + (a1 - a0) * i / 16; pts.push(new THREE.Vector3(Math.cos(a) * rx, Math.sin(a) * ry, zb * Math.sin(Math.PI * i / 16))); }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, r, 5, false);
  }
  function curveTube(pts, r, seg) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg || 12, r, 5, false); }
  const lidG = arcTube(1.02, 1.02, Math.PI * 0.08, Math.PI * 0.94, .042, .02);       // göz ölçeğinde (sonra ölçeklenir)
  const happyG = curveTube([[-.06, -.012, 0], [-.03, .02, .006], [0, .03, .008], [.03, .02, .006], [.06, -.012, 0]], .011);
  const smileG = curveTube([[-.05, .012, -.02], [-.025, -.004, -.004], [0, -.009, 0], [.025, -.004, -.004], [.05, .012, -.02]], .0065);
  const fangG = new THREE.SphereGeometry(1, 10, 8);   // minik, kare-yuvarlak ön diş (peluş tavşan dişi gibi)
  { const p = fangG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 / Math.pow(Math.pow(Math.abs(x), 4) + Math.pow(Math.abs(y), 4) + Math.pow(Math.abs(z), 4), .25); p.setXYZ(i, x * k * .0105, y * k * .0125, z * k * .006); } fangG.computeVertexNormals(); }
  const quad = new THREE.PlaneGeometry(1, 1);
  const wingQuad = new THREE.PlaneGeometry(1, 1, 8, 1);

  // opts.palet: renk üzerine yazma (ör. { pur, purL, purD, lime, limeL, limeD, crest... }) → türemiş ejderhalar (Su/Toprak/Ateş Dede, anne ejderha).
  // opts.kanatRenk: kanat zarına renk çarpanı (hex). Palet verilirse bu modele özel peluş malzemesi kurulur (karın rengi dahil).
  let paletSay = 0;
  function create(opts = {}) {
    const COL = Object.assign({}, COL0, opts.palet || {});
    const ozelMat = true;   // her modelin kendi peluş malzemesi (ortak malzeme bazı sürücülerde görünmez kalıyordu); palet yoksa aynı program paylaşılır
    const furMat = pelus(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 }), COL, 'pirilPelus' + (++paletSay));
    const root = new THREE.Group(); root.name = 'Piril';
    const bones = [], parts = []; let bendNow = 0;
    function joint(parent, name, x = 0, y = 0, z = 0) {
      const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); parent.add(b); bones.push(b); return b;
    }
    function part(bone, geo, color, pos = [0, 0, 0], scale = [1, 1, 1], mat = furMat, rot = [0, 0, 0], opt) {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')), new THREE.Vector3(...scale));
      const p = Object.assign({ bone, geo, color: new THREE.Color(color), m, mat, bend: bendNow }, opt || {}); parts.push(p); return p;
    }

    // İskelet: kök (yer) → lift (havada durma) → body (kalça) → boyun → baş …
    const lift = joint(root, 'lift', 0, 1.25, 0);
    const body = joint(lift, 'body');
    // Gövde (fıstık yeşili karın paneli gölgelendiricide: aPel = 1)
    const C = n => new THREE.Color(n);
    const cPur = C(COL.pur), cPurL = C(COL.purL), cPurD = C(COL.purD), cLime = C(COL.lime), cLimeL = C(COL.limeL), cLimeD = C(COL.limeD);
    const shadeBody = (out, v, n) => {   // üstten aydınlık, altta koyu leylak (2B radyal gradyan gibi)
      const k = clamp01(n.y * .5 + .5);
      out.copy(cPurD).lerp(cPur, clamp01(k * 1.4)).lerp(cPurL, clamp01((k - .6) * 1.2) * .55);
    };
    part(body, bodyGeo, COL.pur, [0, 0, 0], [1, 1, 1], furMat, [0, 0, 0], {
      paint(out, v, n) { shadeBody(out, v, n); return 1; },
    });
    // Sırt dikenleri (koyu yeşil yuvarlak dilimler: DR_SPINE_S)
    for (const [y, z, r] of [[.155, -.128, .044], [.07, -.168, .04], [-.02, -.182, .034]]) part(body, detail, COL.crest, [0, y, z], [r * .7, r, r], furMat, [0, 0, 0], { paint: crestPaint });
    function crestPaint(out, v, n) { out.copy(C(COL.crestD)).lerp(C(COL.crest), clamp01(n.y * .6 + .55)).lerp(C(COL.crestL), clamp01(n.y - .3) * .7); return 0; }

    // Boyun ve baş (büyük, yuvarlak; gövdeyle aynı genişlikte)
    const neck = joint(body, 'neck', 0, .2, .02);
    const head = joint(neck, 'head', 0, .02, 0);
    const HC = [0, .1, .02];                // baş merkezi (head kemiğine göre) → dünya y ≈ 1.25+.32
    const HR = [.252, .232, .238];
    const MZ = [0, .1 - .118, .02 + .178];  // burun/ağız çıkıntısının merkezi
    const mouthY = HC[1] - .162;            // ağız çizgisi (2B y=-3.6)
    // yanak allığı + fıstık yeşili çene (karına bağlanır) + üstte açık leylak
    const blushC = C(COL.blush);
    const headPaint = (out, v, n) => {
      const lx = v.x, ly = v.y - (1.25 + .22), lz = v.z;   // baş kemiği bind konumuna göre (head bone dünya y = 1.25+.2+.02)
      const k = clamp01(n.y * .5 + .5);
      out.copy(cPurD).lerp(cPur, clamp01(k * 1.5)).lerp(cPurL, clamp01((k - .55) * 1.3) * .6);
      // çene: ağız çizgisinin altı, önde
      const pel = 2;   // çene gölgelendiricide
      // allık (2B: yanakta yatay pembe elips)
      for (const sd of [-1, 1]) {
        const dx = (lx - sd * .158) / .055, dy = (ly - (HC[1] - .105)) / .034, dz = lz - .12;
        const bl = clamp01(1 - Math.sqrt(dx * dx + dy * dy)) * clamp01(dz / .04);
        if (bl > 0) out.lerp(blushC, Math.min(.75, bl * 1.3));
      }
      return pel;
    };
    part(head, headSphere, COL.pur, HC, HR, furMat, [0, 0, 0], { paint: headPaint });
    // burun: küçük, açık leylak yuvarlak çıkıntı (alt yarısı yeşil çene)
    part(head, sphere, COL.purL, MZ, [.108, .082, .085], furMat, [0, 0, 0], {
      paint(out, v, n) {
        const ly = v.y - (1.25 + .22);
        out.copy(cPur).lerp(cPurL, clamp01(n.y * .7 + .55)).lerp(C(0xe8d4ff), clamp01(n.y + n.z - .9) * .5);
        return 2;
      },
    });
    // burun delikleri (minik, koyu leylak)
    for (const sd of [-1, 1]) part(head, tiny, COL.purD, [sd * .028, MZ[1] + .032, MZ[2] + .074], [.0065, .0045, .005]);
    // ağız: gülümseme çizgisi (smile kemiği), "O" ağız (agizO kemiği, normalde 0 ölçek), iki minik diş
    const smile = joint(head, 'smile', 0, mouthY + .004, MZ[2] + .07);
    part(smile, smileG, COL.eye);
    for (const sd of [-1, 1]) part(smile, fangG, 0xffffff, [sd * .0125, -.016, -.006], [1, 1, 1], eyeMat);
    const agizO = joint(head, 'agizO', 0, mouthY - .008, MZ[2] + .062);
    part(agizO, detail, COL.mouth, [0, 0, 0], [.03, .028, .02], eyeMat);
    part(agizO, detail, COL.tongue, [0, -.012, .006], [.018, .01, .016], eyeMat);
    const mouthAnchor = new THREE.Object3D(); mouthAnchor.name = 'Piril mouth'; mouthAnchor.position.set(0, mouthY - .01, MZ[2] + .11); head.add(mouthAnchor);
    // Gözler: kocaman yeşil; beyaz kenar, iris (koyudan açığa), siyah bebek, iki parıltı, kalın üst kirpik çizgisi
    const eyes = [], happies = [], closeds = [], cheeks = [];
    const irisTop = C(0x2b7a26), irisMid = C(0x4fae37), irisBot = C(0xa8e46e), irisRim = C(0x1d4f1a);
    for (const sd of [-1, 1]) {
      const a = sd * .45, ey = HC[1] + .03;
      const ex = Math.sin(a) * HR[0] * .93, ez = HC[2] + Math.cos(a) * HR[2] * .9;
      const eye = joint(head, 'eye' + sd, ex, ey, ez); eye.rotation.set(-.05, a * .9, 0, 'YXZ');
      const rx = .094, ry = .118; bendNow = .27;
      part(eye, eyeSphere, 0xffffff, [0, 0, -.006], [rx, ry, .045], eyeMat);
      part(eye, eyeSphere, 0x4fae37, [0, -.008, .016], [rx * .78, ry * .82, .036], eyeMat, [0, 0, 0], {
        paint(out, v, n, gv) { const t = clamp01((gv.y + 1) / 2), r = Math.hypot(gv.x, gv.y); out.copy(irisBot).lerp(irisMid, clamp01(t * 1.8)).lerp(irisTop, clamp01(t * 1.6 - .6)); out.lerp(irisRim, clamp01((r - .78) / .2) * .7); return 0; },   // kenarda koyu halka
      });
      part(eye, detail, 0x0d0a12, [sd * .004, -.006, .032], [rx * .4, ry * .5, .026], eyeMat);
      part(eye, tiny, 0xffffff, [-.022, .03, .052], [.024, .022, .008], shineMat);
      part(eye, tiny, 0xffffff, [.028, -.04, .05], [.01, .01, .006], shineMat);
      part(eye, lidG, COL.lash, [0, 0, .006], [rx, ry, .38]);
      // dış köşede minik kıvrık kirpik
      part(eye, curveTube([[sd * rx * .92, ry * .3, .022], [sd * rx * 1.1, ry * .42, .02], [sd * rx * 1.2, ry * .6, .016]], .005, 8), COL.lash);
      eyes.push(eye); bendNow = 0;
      const hp = joint(head, 'mutlu' + sd, ex, ey - .005, ez + .02); hp.rotation.set(-.05, a * .9, 0, 'YXZ');
      part(hp, happyG, COL.eye, [0, 0, 0], [1.3, 1.3, 1.3], furMat, [0, 0, 0], { bend: .27 });
      happies.push(hp);
      // uyku gözü: aşağı kavis "∪" + minik kirpik (2B drClosedEye)
      const cl = joint(head, 'kapali' + sd, ex, ey - .012, ez + .02); cl.rotation.set(-.05, a * .9, Math.PI, 'YXZ');
      part(cl, happyG, COL.eye, [0, 0, 0], [1.25, 1.1, 1.3], furMat, [0, 0, 0], { bend: .27 });
      closeds.push(cl);
      // şişkin yanak (ışık nefesinde): normalde gizli
      const ck = joint(head, 'yanak' + sd, sd * .14, HC[1] - .1, HC[2] + .15);
      part(ck, detail, COL.pur, [0, 0, 0], [.07, .06, .06], furMat, [0, 0, 0], { paint: (o, v, n) => { o.copy(cPur).lerp(blushC, clamp01(n.z * .8 + Math.abs(n.x) * .3 - .2) * .55); return 0; } });
      cheeks.push(ck);
    }
    // Kulaklar: açık yeşil yüzgeçler, başın yanlarından dışarı-geri
    const ears = [];
    for (const sd of [-1, 1]) {
      const eb = joint(head, 'ear' + sd, sd * .225, HC[1] - .06, HC[2] - .03);
      eb.rotation.set(-.45, -sd * .3, sd * .18, 'YXZ');
      part(eb, earG, COL.lime, [0, 0, 0], [sd, 1, 1], furMat, [0, 0, 0], {
        paint(out, v, n, gv) { out.copy(cLimeD).lerp(cLime, clamp01(Math.abs(gv.x) / .06)).lerp(cLimeL, clamp01(Math.abs(gv.x) / .19 - .3) * .8); return 0; },
      });
      ears.push({ b: eb, side: sd, base: eb.rotation.clone() });
    }
    // İbik: koyu yeşil, 3 dilim (başın orta çizgisi)
    const crest = joint(head, 'crest', 0, HC[1] + .06, HC[2] - .08);
    // üç belirgin yuvarlak dilim (önde, tepede en büyük, arkada) + ensede minik dilim; peluş yastık gibi kabarık
    const crestDark = C(COL.crestD), crestMid = C(COL.crest), crestLight = C(COL.crestL);
    const lobePaint = (out, v, n, gv) => { const k = clamp01(gv.y * .5 + .5); out.copy(crestDark).lerp(crestMid, clamp01(k * 1.7)).lerp(crestLight, clamp01(k * 1.8 - 1) * .8); return 0; };
    // dilimler başın tepesinden enseye bir yay üstünde (açı: tepeden geriye); yarısı başa gömülü → yuvarlak yarım ay dilimler
    for (const [ang, R0, r, th] of [[.55, .245, .078, .04], [-.1, .27, .1, .044], [-.78, .25, .085, .04], [-1.38, .215, .056, .032]]) {
      const y = Math.cos(ang) * R0, z = Math.sin(ang) * R0 * 1.05;
      part(crest, sphere, COL.crest, [0, y - .06, z + .08], [th, r, r * .92], furMat, [-ang, 0, 0], { paint: lobePaint });
    }
    // Kollar: kısa, tombul; açık leylak avuç
    const arms = [];
    for (const sd of [-1, 1]) {
      const ab = joint(body, 'arm' + sd, sd * .132, .1, .065);
      const hand = joint(ab, 'hand', 0, -.085, .0);
      part(ab, detail, COL.pur, [0, -.035, 0], [.05, .07, .052], furMat, [0, 0, 0], { paint: shadeLimb });
      part(hand, detail, COL.purL, [0, -.008, .004], [.042, .038, .042], furMat, [0, 0, 0], { paint: (o, v, n) => { o.copy(cPur).lerp(cPurL, clamp01(n.y + .8)); return 0; } });
      ab.rotation.set(-.25, 0, sd * .42); arms.push({ b: ab, hand, side: sd });
    }
    function shadeLimb(out, v, n) { out.copy(cPurD).lerp(cPur, clamp01(n.y * .7 + .8)); return 0; }
    // Bacaklar: tombul uyluk, iri yassı ayak (taban açık leylak)
    const legs = [];
    for (const sd of [-1, 1]) {
      const lb = joint(body, 'leg' + sd, sd * .112, -.12, .03);
      const foot = joint(lb, 'foot', sd * .006, -.075, .02);
      part(lb, sphere, COL.pur, [0, -.01, 0], [.088, .094, .092], furMat, [0, 0, 0], { paint: shadeLimb });
      part(foot, sphere, COL.purL, [0, -.012, .035], [.078, .048, .102], furMat, [0, 0, 0], { paint: (o, v, n) => { o.copy(cPur).lerp(cPurL, clamp01(-n.y * .8 + .5 + n.z * .3)); return 0; } });
      // ayak parmakları (üç minik tümsek)
      for (const t of [-1, 0, 1]) part(foot, tiny, COL.purL, [t * .03, -.008, .118], [.022, .022, .022], furMat, [0, 0, 0], { paint: (o) => { o.copy(cPurL); return 0; } });
      legs.push({ b: lb, foot, side: sd });
    }
    // Kuyruk: 4 kemik zinciri; tüp yüzeyi kemikler arasında yumuşakça bükülür; kürek uç
    const tail = [];
    let tp = joint(body, 'tail0', 0, -.12, -.13); tail.push(tp);
    for (let i = 1; i < 4; i++) { tp = joint(tp, 'tail' + i, 0, 0, -.125); tail.push(tp); }
    const tailRest = [[.42, 0], [-.28, 0], [-.32, 0], [-.3, 0]];
    tail.forEach((b, i) => { b.rotation.x = tailRest[i][0]; });
    part(tail[0], tailG, COL.pur, [0, 0, 0], [1, 1, 1], furMat, [0, 0, 0], {
      paint(out, v, n, gv) { const t = clamp01(-gv.z / .5); out.copy(cPurD).lerp(cPur, clamp01(n.y * .6 + .7)).lerp(cPurL, t * .55 * clamp01(n.y + .6)); return 0; },
      skin(gv) {   // kuyruk boyunca kemik ağırlıkları (her 0.125 m'de bir kemik)
        const u = clamp01(-gv.z / .125 / 3.999) * 3.999 + 0, i = Math.min(3, Math.floor(u)), f = u - i;
        const w = f * f * (3 - 2 * f);
        return i >= 3 ? [tail[3], 1, tail[3], 0] : [tail[i], 1 - w, tail[i + 1], w];
      },
      bindAt: 'tailStraight',
    });
    part(tail[3], spadeG, COL.purL, [0, 0, -.11], [1, 1, 1], furMat, [0, 0, 0], {
      paint(out, v, n) { out.copy(cPur).lerp(cPurL, clamp01(n.y * .5 + .6)); return 0; },
    });
    // kuyruk dikenleri (üstte, küçülerek)
    for (let i = 0; i < 6; i++) {
      const b = tail[Math.min(3, Math.floor(i / 2))], z = -(i % 2) * .062 - .02, r = THREE.MathUtils.lerp(.04, .02, i / 5);
      const rr = THREE.MathUtils.lerp(.1, .042, Math.pow((i * .0625 + .02) / .5, .75));
      part(b, tiny, COL.crest, [0, rr * .86, z], [r * .7, r, r], furMat, [0, 0, 0], { paint: crestPaint });
    }
    // Işık kanatlar: her kanatta üç tüy (yelpaze), kuyruk ucunda parıltı
    // Işıktan EJDERHA kanadı (yarasa/yelken biçimi; böcek kanadı DEĞİL): tek zar, parmak çizgileri, yuvarlak taraklı arka kenar.
    // Zar iki kemiğe yayılır (kök + uç): çırparken uç geriden gelir, kanat yumuşakça bükülür.
    const wings = [];
    const WL = .5;   // kanat boyu (ışık sayısıyla ölçeklenir)
    for (const sd of [-1, 1]) {
      const wb = joint(body, 'wing' + sd, sd * .09, .1, -.14);
      const tb = joint(wb, 'wingTip' + sd, sd * WL * .41, 0, 0);
      // kök dokuda (u .047, v .414); dörtgen kökten dışarı uzanır; renkler dokuda (köşe rengi beyaz)
      part(wb, wingQuad, 0xffffff, [sd * WL * (.5 - .047), (.5 - .414) * WL, 0], [sd * WL, WL, 1], null, [0, 0, 0], {
        wing: true, uvMap: (u, v) => [u * .5, v],
        paint(out) { out.set(0xffffff); return 0; },
        skin(gv) { const t = clamp01((gv.x + .5 - .36) / .32), w = t * t * (3 - 2 * t); return [wb, 1 - w, tb, w]; },
      });
      wings.push({ b: wb, tip: tb, side: sd });
    }
    const tipGlow = joint(tail[3], 'tipGlow', 0, .0, -.19);
    for (const r of [[0, 0, 0], [0, Math.PI / 2, 0], [Math.PI / 2, 0, 0]]) part(tipGlow, quad, 0xffffff, [0, 0, 0], [.2, .2, 1], null, r, {
      wing: true, uvMap: (u, v) => [.5 + u * .5, v], paint(out) { out.set(0xd9c2ff); return 0; },
    });
    // Binme yeri (büyük Pırıl): sırtın üstü
    // binişte gövde ~1.2 rad öne yatar: sırtın ortası (-z yüzü) üste gelir → Feza'nın kalçası buraya oturur
    const saddle = new THREE.Object3D(); saddle.name = 'Piril saddle'; saddle.position.set(0, -.05, -.205); body.add(saddle);

    // ── Birleştirme: malzeme başına tek SkinnedMesh ──
    const wingMat = makeWingMat(); const kanatTon = opts.kanatRenk != null ? new THREE.Color(opts.kanatRenk) : null;
    for (const p of parts) if (p.wing) p.mat = wingMat;
    // Kuyruk bind pozu: tüp geometrisi düz (-z) çizildi; kemikler bind anında düz olmalı
    tail.forEach(b => { b.rotation.x = 0; });
    root.updateMatrixWorld(true);
    const skel = new THREE.Skeleton(bones), meshes = [];
    const v = new THREE.Vector3(), n = new THREE.Vector3(), gv = new THREE.Vector3(), nm = new THREE.Matrix3(), col = new THREE.Color();
    for (const mat of [furMat, eyeMat, shineMat, wingMat]) {
      const list = parts.filter(p => p.mat === mat);
      if (!list.length) continue;
      const positions = [], normals = [], colors = [], uvs = [], pels = [], skinI = [], skinW = [], indices = [];
      let base = 0;
      for (const p of list) {
        const m = p.bone.matrixWorld.clone().multiply(p.m), a = p.geo.attributes, bi = bones.indexOf(p.bone);
        nm.getNormalMatrix(m);
        for (let i = 0; i < a.position.count; i++) {
          gv.fromBufferAttribute(a.position, i);
          if (p.bend) {   // göz parçaları başın küresine sarılır (kenarları başın içine kıvrılır)
            v.copy(gv).applyMatrix4(p.m); v.z -= (v.x * v.x + v.y * v.y * .6) / (2 * p.bend);
            v.applyMatrix4(p.bone.matrixWorld);
          } else v.copy(gv).applyMatrix4(m);
          positions.push(v.x, v.y, v.z);
          n.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); normals.push(n.x, n.y, n.z);
          col.copy(p.color);
          const pel = p.paint ? p.paint(col, v, n, gv) || 0 : 0;
          colors.push(col.r, col.g, col.b); pels.push(pel);
          let uu = a.uv ? a.uv.getX(i) : 0, vv = a.uv ? a.uv.getY(i) : 0;
          if (p.uvMap) [uu, vv] = p.uvMap(uu, vv);
          uvs.push(uu, vv);
          if (p.skin) { const s = p.skin(gv); skinI.push(bones.indexOf(s[0]), bones.indexOf(s[2]), 0, 0); skinW.push(s[1], s[3], 0, 0); }
          else { skinI.push(bi, 0, 0, 0); skinW.push(1, 0, 0, 0); }
        }
        const index = p.geo.index;
        for (let i = 0; i < (index ? index.count : a.position.count); i++) indices.push(base + (index ? index.getX(i) : i));
        base += a.position.count;
      }
      const g = new THREE.BufferGeometry();
      for (const [key, data, size] of [['position', positions, 3], ['normal', normals, 3], ['color', colors, 3], ['uv', uvs, 2], ['skinWeight', skinW, 4], ['aPel', pels, 1]]) g.setAttribute(key, new THREE.Float32BufferAttribute(data, size));
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinI, 4)); g.setIndex(indices); g.computeBoundingSphere();
      const mesh = new THREE.SkinnedMesh(g, mat); mesh.name = 'Piril ' + (mat === furMat ? 'pelus' : mat === eyeMat ? 'goz' : mat === shineMat ? 'parilti' : 'kanat');
      mesh.castShadow = mat === furMat; mesh.receiveShadow = false; mesh.frustumCulled = false;
      if (mat === wingMat) mesh.renderOrder = 2;
      root.add(mesh); mesh.bind(skel); meshes.push(mesh);
    }
    tail.forEach((b, i) => { b.rotation.x = tailRest[i][0]; });
    // yuvarlak gölge (tek küçük şeffaf dörtgen; peluşun gerçek gölgesi kapalı → gölge hep tam altında)
    const golgeMat = new THREE.MeshBasicMaterial({ map: GOLGE_TEX, color: 0x2a1840, transparent: true, depthWrite: false, opacity: .35, toneMapped: false });
    const golgeM = new THREE.Mesh(quad, golgeMat); golgeM.rotation.x = -Math.PI / 2; golgeM.renderOrder = 1; golgeM.name = 'Piril golge';
    root.add(golgeM); let golgeAcik = true;
    for (const ms of meshes) ms.castShadow = false;
    agizO.scale.setScalar(.001); for (const h of happies.concat(closeds, cheeks)) h.scale.setScalar(.001);   // bind'dan SONRA gizle

    // ── Animasyon durumu ──
    let t = Math.random() * 10, ph = 0, glide = 0, glideT = 3, run = 0, blinkAt = 2.2, blink = 0;
    let happy = 0, breath = 0, breathT = 0, waveT = 0, wave = 0, sleep = 0, sleepOn = false, flipT = -1, isikN = 3, isikV = 3;
    const tears = [];
    for (const hp of happies) { const m = new THREE.Mesh(detail, new THREE.MeshBasicMaterial({ color: 0xa8e4ff, transparent: true, opacity: .9, toneMapped: false })); m.scale.setScalar(.0001); m.visible = false; m.renderOrder = 3; m.frustumCulled = false; m.userData.sd = Math.sign(hp.position.x) || 1; head.add(m); tears.push(m); }
    function tearUpd(t) {
      const k = emoK.gozyasi;
      tears.forEach((m, i) => { const hp = happies[i], ph = ((t * .8 + i * .45) % 1);
        if (k < .02) { m.visible = false; return; }
        m.visible = true;
        m.position.set(hp.position.x + m.userData.sd * .012, hp.position.y - .04 - .13 * ph * ph, hp.position.z + .035);
        const s = .016 * k * (ph < .1 ? ph / .1 : 1 - ph * .5); m.scale.set(s, s * 1.5, s); m.material.opacity = .9 * (1 - ph * .6); });
    }
    const emo = { saskin: 0, sarilma: 0, gozyasi: 0, merak: 0, utan: 0 }, emoSn = { saskin: 1, sarilma: 1, gozyasi: 1, merak: 1, utan: 1 }; const emoK = { saskin: 0, sarilma: 0, gozyasi: 0, merak: 0, utan: 0 };
    let konK = 0, kucakK = 0, kovT = 0, alkisT = 0, kikirT = 0, hazirT = 0;
    let curl = 0, gerinT = 0, segT = 2.5, segK = 0, segTur = 0;   // uyku molası: kıvrılma, uyanınca esneyip gerinme, uykuda seğirme   // eğlence: başına konma, kuyruk kovalama, alkış, kıkırdama
    let big = 0, pounce = 0, tired = 0, ride = 0, sneezeT = -1, sneezeCb = null, cheerT = 0;
    let lookTarget = null, lookYaw = 0, lookPitch = 0, prevYaw = 0, yawVel = 0;
    const sp = { crest: { a: 0, v: 0 }, earL: { a: 0, v: 0 }, earR: { a: 0, v: 0 } };
    const spring = (s, target, w, z, dt) => { const acc = -w * w * (s.a - target) - 2 * z * w * s.v; s.v += acc * dt; s.a += s.v * dt; return s.a; };
    const wv = new THREE.Vector3(), hv = new THREE.Vector3(), qv = new THREE.Quaternion();
    const ease = u => { u = clamp01(u); return u * u * (3 - 2 * u); };

    // ── Işık nefesi atışı (BILBO.fetchBone yerine): parıltı topları hedeflere uçar ──
    const shots = [];
    const shotGeo = tiny, shotMats = SHOT_MATS;
    let volley = null;
    function mouthWorld() { root.updateMatrixWorld(true); return mouthAnchor.getWorldPosition(new THREE.Vector3()); }
    function fetchBone(hero, targets = [], onHit, options = {}) {
      if (volley || shots.length || !root.parent || (options.canLaunch && !options.canLaunch())) return false;
      volley = { age: 0, targets: targets.slice(0, 5), onHit, options, next: .35, emitted: 0 };
      nefes(1.1 + .16 * Math.max(2, volley.targets.length));
      return true;
    }
    function emitShot(f, index) {
      const target = f.targets[index], origin = mouthWorld();
      const ang = root.rotation.y + (index - 1) * .25;
      const end = target && !target.dead ? new THREE.Vector3(target.x, (target.y || 0) + Math.max(.4, (target.height || 1) * .5), target.z)
        : origin.clone().add(new THREE.Vector3(Math.sin(ang) * 3, -.6, Math.cos(ang) * 3));
      // parıltı topu: parlak çekirdek + yumuşak ışık halesi (sprite)
      const mesh = new THREE.Mesh(shotGeo, shotMats[index % shotMats.length]); mesh.name = 'Piril light puff';
      if (SHOT_HALO[index % SHOT_HALO.length]) { const h = new THREE.Sprite(SHOT_HALO[index % SHOT_HALO.length]); h.scale.setScalar(4); mesh.add(h); }
      mesh.scale.setScalar(.09); mesh.position.copy(origin); mesh.frustumCulled = false; root.parent.add(mesh);
      shots.push({ mesh, from: origin, end, target, onHit: f.onHit, canLaunch: f.options.canLaunch, routeClear: f.options.routeClear, age: 0, duration: .45 + Math.min(8, origin.distanceTo(end)) * .06 });
    }
    function removeShot(s) { if (s.mesh.parent) s.mesh.parent.remove(s.mesh); }
    function updateShots(dt) {
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i];
        if (s.canLaunch && !s.canLaunch()) { removeShot(s); shots.splice(i, 1); continue; }
        s.age += dt;
        if (s.target && !s.target.dead) s.end.set(s.target.x, (s.target.y || 0) + Math.max(.4, (s.target.height || 1) * .5), s.target.z);
        const u = clamp01(s.age / s.duration), bx = s.mesh.position.x, bz = s.mesh.position.z;
        s.mesh.position.lerpVectors(s.from, s.end, u); s.mesh.position.y += Math.sin(Math.PI * u) * .35;
        s.mesh.position.x += Math.sin(u * 9 + i) * .05 * (1 - u);
        s.mesh.scale.setScalar(.07 + .05 * Math.sin(s.age * 30) * .3 + .03 * (1 - u));
        if (s.routeClear && !s.routeClear(bx, bz, s.mesh.position.x, s.mesh.position.z)) { removeShot(s); shots.splice(i, 1); continue; }
        if (u >= 1) { removeShot(s); shots.splice(i, 1); if (s.target && !s.target.dead && s.onHit) s.onHit(s.target); }
      }
      if (volley) {
        const f = volley;
        if (!root.parent || (f.options.canLaunch && !f.options.canLaunch())) { clearActions(); return; }
        f.age += dt;
        while (f.age >= f.next && f.emitted < Math.max(2, f.targets.length)) { emitShot(f, f.emitted++); f.next += .16; }
        if (f.emitted >= Math.max(2, f.targets.length)) volley = null;
      }
    }
    function clearActions() { volley = null; shots.forEach(removeShot); shots.length = 0; }
    const _fv = new THREE.Vector3();
    function fetchFacing() {
      if (!volley) return null;
      const target = volley.targets.slice(Math.min(volley.emitted, volley.targets.length - 1)).find(e => !e.dead);
      if (!target) return null;
      const o = root.getWorldPosition(_fv);
      return Math.atan2(target.x - o.x, target.z - o.z);
    }

    // ── Eylemler ──
    let kovSure = 2.4, kovTur = 2;
    function kovala(sn, tur) { if (kovT <= 0 && flipT < 0) { kovT = kovSure = sn || 2.4; kovTur = tur || 2; } cheerT = Math.max(cheerT, kovT); return true; }   // kendi kuyruğunu kovalar (tur: kaç dönüş)
    function donus(sn) { return kovala(sn || 1.1, 1); }   // mutlu tek dönüş
    // kanatlar bir kez verilen renkte parlayıp söner (ışık alma anı)
    let flashT = 0; const flashC = new THREE.Color(), _fc = new THREE.Color();
    function kanatParla(renk, sn, guc) { flashC.set(renk); flashT = sn || 1.2; flashSure = flashT; flashGuc = guc || 1.7; return true; }
    let flashGuc = 1.7;
    let flashSure = 1.2;
    // büyüme (final): modelin içinde (lift ölçeği) yumuşak; kök ölçeğini dışarıdan büyüten varsa (eski STORY) kendisi geri çekilir
    // büyüme: k 0..1 (büyüme ilerlemesi), toplam: hedef MUTLAK ölçek (kök ölçeği × iç büyüme). Kök dışarıdan ne kadar ölçeklenirse
    // ölçeklensin (oyun 1,17 · STORY finali 2,03) Pırıl büyüyünce aynı mutlak boya varır → çift büyüme ya da iptal olmaz.
    let growK = 0, growV = 0, growTop = 1, gEff = 1;   // growV: modelin kendi yumuşattığı ilerleme (sinematikte de işler)
    function buyukluk(k, toplam) { growK = clamp01(+k || 0); growTop = Math.max(1, +toplam || 1); return true; }
    function gerin(sn) { gerinT = Math.max(gerinT, sn || 1.9); return true; }   // uyanış: esneme + gerinme
    function hazir(sn) { hazirT = Math.max(hazirT, sn || 1.8); cheerT = Math.max(cheerT, .4); return true; }   // boss girişi: 'hazırım!' (kanatlar açık, kollar yukarı)
    function alkis(sn) { alkisT = Math.max(alkisT, sn || 1.2); cheerT = Math.max(cheerT, alkisT); return true; }
    function kikir(sn) { kikirT = Math.max(kikirT, sn || 1.1); cheerT = Math.max(cheerT, kikirT); return true; }
    function takla() { if (flipT < 0) { flipT = 0; cheerT = Math.max(cheerT, 1.4); } return true; }
    function nefes(sn) { breathT = Math.max(breathT, sn || 1.2); return true; }
    function salla(sn) { waveT = Math.max(waveT, sn || 1.8); return true; }
    function uyu(on) { sleepOn = !!on; }
    function bak(p) { lookTarget = p ? (lookTarget || new THREE.Vector3()).copy(p) : null; }
    // G5 duygular: 'saskin' (kocaman gözler, ağız "o", kollar yanakta), 'sarilma' (koca sarılma), 'gozyasi' (mutluluktan ağlama: gülen göz + gözyaşı),
    // 'merak' (başı yana eğer), 'utan' (yanaklar pembe, başı eğer). m.duygu(ad, sn) / m.duyguDur(ad)
    function duygu(ad, sn) { if (!(ad in emo)) return false; emo[ad] = Math.max(emo[ad], emoSn[ad] = sn || 2); return true; }
    function duyguDur(ad) { if (ad) emo[ad] = 0; else for (const k in emo) emo[k] = 0; }
    // Duygu dizileri (bölümler çağırır): m.dizi('tanima'|'kralIsim'|'korku'|'bulus') — sırayla duygu + poz; m.diziDur()
    const DIZI = {
      tanima: [[0, 'saskin', 1.4], [1.3, 'merak', 1.2], [2.5, 'gozyasi', 4], [3.6, 'sarilma', 3.2]],
      kralIsim: [[0, 'merak', 1.2], [1.2, 'saskin', 1.2], [2.6, 'gozyasi', 3], [3.5, 'hazir', 1.8], [5.2, 'alkis', 1.4]],
      bulus: [[0, 'saskin', 1], [1, 'hazir', 1.5], [2.4, 'kikir', 1.2]],
      utan: [[0, 'utan', 2.5], [2.6, 'kikir', 1]],
    };
    let diziT = -1, diziAd = null, diziI = 0;
    function dizi(ad) { if (!DIZI[ad]) return false; diziAd = ad; diziT = 0; diziI = 0; return true; }
    function diziDur() { diziT = -1; diziAd = null; duyguDur(); }
    function diziUpd(dt) {
      if (diziT < 0) return; diziT += dt; const L = DIZI[diziAd];
      while (diziI < L.length && diziT >= L[diziI][0]) { const [, ad, sn] = L[diziI++]; if (ad in emo) duygu(ad, sn); else if (ad === 'hazir') hazir(sn); else if (ad === 'alkis') alkis(sn); else if (ad === 'kikir') kikir(sn); }
      if (diziI >= L.length && diziT > L[L.length - 1][0] + 6) diziT = -1;
    }
    function sevin(sn) { cheerT = Math.max(cheerT, sn || 1.5); }
    function isik(n) { isikN = Math.max(0, Math.min(5, +n || 0)); }   // ondalık olabilir (yumuşak büyüme)
    function sneeze(cb) { if (sneezeT >= 0) return false; sneezeT = 0; sneezeCb = typeof cb === 'function' ? cb : null; return true; }

    let kameraRef = null, standK = 0; const _lt = new THREE.Vector3();
    const _qb = new THREE.Quaternion(), _qbi = new THREE.Quaternion(), _qr = new THREE.Quaternion(), _qw = new THREE.Quaternion(), _M = new THREE.Matrix4();
    const _Fw = new THREE.Vector3(), _Rw = new THREE.Vector3(), _X = new THREE.Vector3(), _Xl = new THREE.Vector3(), _N = new THREE.Vector3(), _E = new THREE.Vector3(), _Z = new THREE.Vector3(), _UP = new THREE.Vector3(0, 1, 0);   // m.kamera: binişte kanatları bu kameraya çevir (yoksa oyunun genel 'camera'sı)
    // ── Kare güncellemesi ──
    function update(dt, state = {}) {
      dt = Math.min(Math.max(dt || 0, 0), .1); t += dt;
      const speed = Math.max(0, state.speed || 0);
      run = smooth(run, clamp01(speed / 4.5), 5, dt);
      pounce = smooth(pounce, clamp01(state.pounce || 0), 14, dt);
      tired = smooth(tired, state.sit ? 1 : 0, 3, dt);
      ride = smooth(ride, state.ride ? 1 : 0, 4, dt);
      konK = smooth(konK, state.kon || state.omuz ? 1 : 0, 6, dt); standK = smooth(standK, state.stand ? 1 : 0, 6, dt);
      kucakK = smooth(kucakK, state.kucak ? 1 : 0, 3, dt);   // kucakta taşınma: uykulu, ışığı sönük, yumuşak sallanır
      diziUpd(dt);
      for (const k in emo) { emo[k] = Math.max(0, emo[k] - dt); const u = emo[k] > 0 ? Math.min(1, emo[k] / .35, (emoSn[k] - emo[k]) / .3 + .02) : 0; emoK[k] = smooth(emoK[k], u, 14, dt); }
      kovT = Math.max(0, kovT - dt); alkisT = Math.max(0, alkisT - dt); hazirT = Math.max(0, hazirT - dt); kikirT = Math.max(0, kikirT - dt);
      // büyük Pırıl (final): kökün ölçeğinden anlaşılır (oyunda ~1.2, büyüyünce 2+); binilmemişse "sırtıma bin" daveti
      growV += (growK - growV) * (1 - Math.exp(-2.4 * dt)); if (Math.abs(growK - growV) < .002) growV = growK;
      const gs = growV * growV * (3 - 2 * growV);
      gEff = Math.max(1, THREE.MathUtils.lerp(1, growTop / Math.max(.05, root.scale.x), gs));
      big = smooth(big, Math.max(clamp01((root.scale.x - 1.5) / .5), clamp01((gEff - 1.3) / .5)), 3, dt);
      flashT = Math.max(0, flashT - dt);
      const davet = big * (1 - ride);
      if (state.bark > 1.1 && breathT <= 0) nefes(.9);
      cheerT = Math.max(0, cheerT - dt); breathT = Math.max(0, breathT - dt); waveT = Math.max(0, waveT - dt);
      happy = smooth(happy, Math.max(clamp01(state.happy || 0), cheerT > 0 ? 1 : 0, wave, state.kon ? 1 : 0), 6, dt);
      breath = smooth(breath, breathT > 0 ? 1 : 0, 10, dt);
      wave = smooth(wave, waveT > 0 ? 1 : 0, 7, dt);
      curl = smooth(curl, state.kivril ? 1 : 0, 2.4, dt);
      gerinT = Math.max(0, gerinT - dt);
      sleep = smooth(sleep, sleepOn || tired > .5 || state.kivril || state.kucak ? 1 : 0, 2.2, dt);
      isikV = smooth(isikV, isikN, 2, dt);
      // süzülme: arada kanatlar açık kalır (Ori'deki Sein gibi akıcı), hızlıyken daha sık
      glideT -= dt;
      if (glideT <= 0) glideT = glide > .5 ? 2 + Math.random() * 2.5 : .9 + Math.random() * .8;
      // dururken de arada kanatlarını açıp yavaşça süzülür (hep aynı hızda çırpmaz; sakin, akıcı havada durma)
      const wantGlide = ride > .5 ? 1 : (glideT < 1.1 && breath < .5 && wave < .5 && hazirT <= 0 ? (run > .25 ? 1 : .7) : 0);
      glide = smooth(glide, wantGlide * (1 - sleep), 4, dt);
      const flapHz = (2.1 + 1.6 * run + 1.4 * pounce) * (1 - .55 * sleep);
      ph += dt * Math.PI * 2 * flapHz * (1 - .85 * glide);
      const fl = Math.sin(ph);
      // havada durma: hafif inip kalkma (kanat vuruşuyla), uykuda daha alçak ve yavaş
      lift.position.y = 1.25 - .32 * sleep - .1 * tired - .62 * ride - .5 * davet + (.045 * Math.sin(t * 2.1) * (1 - sleep) + .022 * Math.sin(ph + 1.2) * (1 - glide)) * (1 - konK) * (1 - .8 * standK) + .015 * Math.sin(t * 2.4) * standK + .02 * Math.sin(t * .9) * sleep
        + (kikirT > 0 ? .06 * Math.abs(Math.sin(t * 9)) : 0);
      lift.position.z = .05 * pounce;
      // gövde: hızla öne eğilir; dalışta daha çok; uykuda kıvrılır
      const lean = (.32 * run + .45 * pounce - .1 * breath + .25 * sleep) * (1 - ride) * (1 - davet) + 1.2 * ride + .75 * davet;   // binişte sırt yataya yakın
      body.rotation.set(lean + .03 * Math.sin(ph + .5) * (1 - glide), 0, 0, 'YXZ');
      // dönüş hızına göre yatış (yaw farkı)
      const yaw = root.rotation.y; let dy = yaw - prevYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); prevYaw = yaw;
      yawVel = smooth(yawVel, dt > 0 ? dy / dt : 0, 6, dt);
      body.rotation.z = Math.max(-.45, Math.min(.45, -yawVel * .12)) + kucakK * .09 * Math.sin(t * 1.5);   // kucakta: yavaş, yumuşak sallanma
      lift.position.x = kucakK * .015 * Math.sin(t * 1.5 + .6);
      const br = 1 + .018 * Math.sin(t * (sleep > .5 ? 1.6 : 3.2));
      { const sq = .03 * fl * (1 - glide) * (1 - sleep) * Math.max(.35, run); body.scale.set(br * (1 + sq), (1 / Math.sqrt(br)) * (1 - sq * 1.3), br * (1 + sq)); }   // kanat vuruşunda yumuşak ez/uzat
      // takla (sevinç): öne tam dönüş, toparlanarak
      if (flipT >= 0) {
        flipT += dt; const u = clamp01(flipT / .95);
        body.rotation.x -= Math.PI * 2 * ease(u);
        lift.position.y += .28 * Math.sin(Math.PI * u);
        if (u >= 1) flipT = -1;
      }
      const tuck = flipT >= 0 ? Math.sin(Math.PI * clamp01(flipT / .95)) : 0;
      // baş: Feza'ya/hedefe bakma (sınırlı), merak dolu küçük eğilmeler
      let ty = 0, tp = 0;
      // büyükken (sırtıma bin daveti) hedef verilmemişse kameraya (çocuğa) bakıp gülümser
      const bakK = lookTarget || (big > .3 && ride < .5 ? (kameraRef || (typeof camera !== 'undefined' && camera && camera.isCamera ? camera : null)) : null);
      if (bakK) {
        const LT = bakK.isObject3D ? bakK.getWorldPosition(_lt) : bakK;
        root.updateMatrixWorld(true);
        head.getWorldPosition(hv); wv.copy(LT).sub(hv);
        qv.copy(root.getWorldQuaternion(qv)).invert(); wv.applyQuaternion(qv);
        ty = Math.max(-1.0, Math.min(1.0, Math.atan2(wv.x, wv.z)));
        tp = Math.max(-.5, Math.min(.5, -Math.atan2(wv.y, Math.hypot(wv.x, wv.z))));
        if (wv.z < -0.2) ty *= .6;
      }
      lookYaw = smooth(lookYaw, ty, 5, dt); lookPitch = smooth(lookPitch, tp, 5, dt);
      neck.rotation.set(-lean * .55 + .2 * sleep - .2 * ride, lookYaw * .35, 0, 'YXZ');
      head.rotation.set(lookPitch * .8 - .12 * breath + .06 * Math.sin(t * 1.3) * (1 - sleep) - .04 * fl * (1 - glide) * (1 - sleep) + .08 * sleep,
        lookYaw * .65 + .05 * Math.sin(t * .7) * (1 - sleep), .1 * Math.sin(t * .8) * (1 - run) * (1 - breath) + .18 * happy * Math.sin(t * 7) * .4 + .25 * sleep, 'YXZ');
      // kanatlar: çırpma (yukarı-aşağı), süzülmede açık ve hafif yukarı; tüyler yelpaze gibi açılır
      // Işık kanatlar: kök (wing) yukarı-aşağı çırpar, uç (wingTip) geriden gelir (bükülme); süzülmede açık, hafif yukarı.
      // Kanat hafifçe geriye süpürülür (yandan da görünsün). Işık sayısıyla büyür.
      const fold = Math.max(sleep, konK);
      const wScale = (.8 + .09 * isikV) * (1 - .35 * fold) * (1 + .3 * ride + .45 * davet);   // ilk bölümlerde de kanat seçilir; ışıkla yine büyür
      const up = fl * .5 + .5;
      const wAng = THREE.MathUtils.lerp(-.75 + 1.0 * up, -.05 + .05 * Math.sin(t * 3), glide);
      const tipLag = Math.sin(ph - 1.1) * .45 * (1 - glide);
      for (const w of wings) {
        const sd = w.side;
        const a = THREE.MathUtils.lerp(wAng, 1.1, fold) + .2 * breath + .5 * tuck + (wave > .01 ? .35 * wave * Math.sin(t * 9) * (sd > 0 ? 1 : .3) : 0);
        w.b.rotation.set(-.85 + .2 * up * (1 - glide) - .15 * run, sd * (.3 + .25 * run + .3 * fold), sd * a, 'YXZ');   // zar arkaya-yukarı yatık: üstten (oyun kamerası) de geniş görünür
        w.b.scale.setScalar(wScale);
        w.tip.rotation.set(0, sd * (.1 + .5 * fold + .15 * tuck), sd * (tipLag + .05 * Math.sin(t * 2.3) - .5 * fold), 'YXZ');
      }
      // kanat ışığı: ışık sayısıyla parlar, uykuda söner
      const glow = (.35 + .13 * isikV) * (1 - .6 * sleep) * (.9 + .1 * Math.sin(t * 5.3));
      wingMat.opacity = Math.min(.96, .56 + .62 * glow);   // zar her ışıkta dolgun görünür (0 ışıkta da seçilir)
      wingMat.color.setScalar(.82 + .28 * glow); if (kanatTon) wingMat.color.multiply(kanatTon);
      if (flashT > 0) {   // hızlı yanar, tutar, yumuşak söner; kanatlar o renkte güçlü parlar (ton eşlemesiz renk > 1)
        const u = 1 - flashT / flashSure, k = u < .15 ? u / .15 : u > .6 ? (1 - u) / .4 : 1;
        wingMat.color.lerp(_fc.copy(flashC).multiplyScalar(flashGuc), k); wingMat.opacity = Math.min(1, wingMat.opacity + .35 * k);
        tipGlow.scale.multiplyScalar(1 + .8 * k);
      }
      tipGlow.scale.setScalar(.4 + .15 * isikV + .1 * Math.sin(t * 6.5));
      // kuyruk: yılan gibi dalga (ikincil hareket), uçuşta arkaya uzar, mutluyken sallanır
      const wagA = .12 + .28 * happy;
      for (let i = 0; i < tail.length; i++) {
        const lag = i * .7;
        tail[i].rotation.x = tailRest[i][0] * (1 - .55 * run - .4 * glide) + .1 * Math.sin(ph - lag) * (1 - glide) + .05 * Math.sin(t * 1.7 - lag)
          + (i ? -.35 * tuck : .3 * tuck) + (i ? -.15 : .4) * sleep + .2 * pounce * (i ? -1 : 1);
        tail[i].rotation.y = wagA * Math.sin(t * (2.2 + 6 * happy) - lag) + (i ? .45 * sleep : 0) - .12 * yawVel * (i + 1) * .3;
      }
      // ibik ve kulaklar: yaylı gecikme (uçuşta geriye yatar, kanat vuruşunda titrer)
      const crA = spring(sp.crest, -.12 * run - .06 * pounce + .04 * fl * (1 - glide) - .2 * breath, 22, .32, dt);
      crest.rotation.x = crA; crest.rotation.z = .05 * Math.sin(t * 1.9) * (1 - sleep);
      for (const e of ears) {
        const s = e.side < 0 ? sp.earL : sp.earR;
        const a = spring(s, .12 * fl * (1 - glide) - .22 * run - .25 * sleep + .2 * happy * Math.sin(t * 9 + e.side) + .15 * breath, 28, .35, dt);
        e.b.rotation.set(e.base.x, e.base.y - e.side * .25 * run, e.base.z + e.side * a, 'YXZ');
      }
      // kollar: uçarken öne-aşağı sarkar, sallama/takla/nefes
      for (const A of arms) {
        const sd = A.side, stWv = standK * Math.max(0, Math.sin(t * 1.4 - .3)), wv = Math.max(wave, stWv);
        let rx = -.25 - .3 * run + .08 * Math.sin(ph + 1) * (1 - glide), rz = sd * (.42 - .1 * run);
        if (wv > .01 && sd > 0) { rx = THREE.MathUtils.lerp(rx, -2.35, wv); rz = THREE.MathUtils.lerp(rz, .32 + .42 * Math.sin(t * 8.5), wv); }
        rx = THREE.MathUtils.lerp(rx, -1.2, tuck); rz = THREE.MathUtils.lerp(rz, sd * .1, tuck);
        rx = THREE.MathUtils.lerp(rx, -.9, sleep * .8); rz = THREE.MathUtils.lerp(rz, -sd * .15, sleep * .8);
        rx = THREE.MathUtils.lerp(rx, -.6, breath * .7);
        A.b.rotation.set(rx, 0, rz, 'YXZ');
      }
      // bacaklar: havada sarkar ve hafifçe sallanır; hızlıyken geriye; taklada toplanır
      for (const L of legs) {
        const sw = .14 * Math.sin(ph * .5 + (L.side > 0 ? 0 : Math.PI)) * (1 - glide) * (1 - sleep);
        L.b.rotation.set((.15 + .9 * run + .3 * glide + sw) * (1 - standK) - 1.1 * tuck - .8 * sleep, 0, L.side * (.08 + .15 * sleep), 'YXZ');
        L.foot.rotation.set(.25 * run + .2 * Math.sin(ph * .5 + 1) * (1 - glide) - .5 * sleep, 0, 0, 'YXZ');
      }
      // yüz: göz kırpma, mutlu gözler, uyku gözü, ağız
      blinkAt -= dt;
      if (blinkAt <= 0) { blink = .16; blinkAt = 2.4 + Math.random() * 2.8; if (Math.random() < .15) blinkAt = .25; }
      blink = Math.max(0, blink - dt);
      const lidK = 1 - .93 * Math.sin(Math.PI * clamp01(blink / .16));
      const shut = Math.max(sleep, sneezeT >= 0 && sneezeT < 1 ? clamp01(sneezeT / .8) : 0);
      const hEye = Math.max(clamp01(happy * 1.4 - .2), emoK.sarilma, emoK.gozyasi * .95, emoK.utan * .5) * (1 - shut);
      for (const e of eyes) {
        const big = 1 + .08 * breath + .3 * emoK.saskin + .06 * emoK.merak;
        const op = (1 - hEye) * (shut > .6 ? 0 : 1);
        e.scale.set(big * op + .001, Math.max(.06, lidK * (1 - shut * .94)) * big * op + .001, big * op + .001);
      }
      for (const h of happies) h.scale.setScalar(Math.max(.001, hEye));
      for (const c of closeds) c.scale.setScalar(shut > .6 ? 1 : .001);
      for (const c of cheeks) c.scale.setScalar(.001 + breath * (1 + .08 * Math.sin(t * 18)));
      const mo = Math.max(breath, .5 * emoK.saskin, clamp01(sneezeT >= 0 ? 1 - Math.abs(sneezeT - 1) * 2 : 0), sleep > .5 ? .35 * Math.max(0, Math.sin(t * .5)) : 0);
      agizO.scale.set(.001 + (.9 + .3 * Math.sin(t * 20) * breath) * mo * (1 + .4 * breath), .001 + mo * (1 + .7 * breath), .001 + mo);
      smile.scale.setScalar(Math.max(.001, 1 - mo * .9) * (1 + .25 * happy));
      // hapşırma (BILBO.sneeze uyumu): başı geri, sonra öne + geri çağırma
      if (sneezeT >= 0) {
        const b4 = sneezeT; sneezeT += dt;
        if (b4 < 1 && sneezeT >= 1 && sneezeCb) { const cb = sneezeCb; sneezeCb = null; try { cb(mouthWorld()); } catch (err) { console.warn('Piril sneeze', err); } }
        if (sneezeT < 1) head.rotation.x -= .3 * ease(sneezeT);
        else { const a = sneezeT - 1; head.rotation.x += .45 * Math.exp(-8 * a); if (a > .8) sneezeT = -1; }
      }
      // ── eğlence pozları ──
      if (kovT > 0) {   // kendi kuyruğunu kovalar: gövde iki tur döner, baş ve kuyruk birbirine bakar
        const u = 1 - kovT / kovSure;
        body.rotation.y += Math.PI * 2 * kovTur * ease(clamp01(u));
        head.rotation.y += .7; neck.rotation.y += .3;
        for (let i = 0; i < tail.length; i++) tail[i].rotation.y += .45 + .1 * i;
      }
      if (alkisT > 0) for (const A of arms) {   // alkış: eller göğsün önünde buluşur
        const c = Math.abs(Math.sin(t * 13));
        A.b.rotation.set(-1.15, 0, A.side * (-.25 + .45 * c), 'YXZ');
      }
      if (emoK.saskin > .01) for (const A of arms) { const k = emoK.saskin; A.b.rotation.set(THREE.MathUtils.lerp(A.b.rotation.x, -2.0, k), 0, THREE.MathUtils.lerp(A.b.rotation.z, A.side * -.25, k), 'YXZ'); }
      if (emoK.sarilma > .01) { const k = emoK.sarilma, sw = Math.sin(t * 2.2) * .06;
        for (const A of arms) A.b.rotation.set(THREE.MathUtils.lerp(A.b.rotation.x, -1.55 + sw, k), 0, THREE.MathUtils.lerp(A.b.rotation.z, A.side * -.62, k), 'YXZ');
        body.rotation.x += .22 * k; head.rotation.z += .12 * k * Math.sin(t * 1.6); }
      if (emoK.gozyasi > .01) { const k = emoK.gozyasi; for (const A of arms) A.b.rotation.set(THREE.MathUtils.lerp(A.b.rotation.x, -1.0, k * .6), 0, THREE.MathUtils.lerp(A.b.rotation.z, A.side * -.15, k * .6), 'YXZ'); body.scale.y *= 1 + .02 * Math.sin(t * 9) * k; }
      if (emoK.merak > .01) { head.rotation.z += .26 * emoK.merak; head.rotation.x -= .05 * emoK.merak; }
      if (emoK.utan > .01) { const k = emoK.utan; head.rotation.x += .22 * k; head.rotation.z -= .12 * k; for (const A of arms) A.b.rotation.set(THREE.MathUtils.lerp(A.b.rotation.x, -.8, k), 0, THREE.MathUtils.lerp(A.b.rotation.z, A.side * -.3, k), 'YXZ'); }
      for (const c of cheeks) c.scale.setScalar(Math.max(c.scale.x, .001 + .3 * emoK.utan));
      tearUpd(t);
      if (hazirT > 0) {   // 'hazırım': dik durur, iki kol yukarı, kanatlar sonuna kadar açık, başı kalkık, kocaman gülümser
        const k = Math.min(1, hazirT / .3, (1.8 - hazirT) / .25 + .0001);
        for (const A of arms) A.b.rotation.set(THREE.MathUtils.lerp(A.b.rotation.x, -2.3, k), 0, THREE.MathUtils.lerp(A.b.rotation.z, A.side * .55, k), 'YXZ');
        for (const w of wings) { w.b.rotation.z = THREE.MathUtils.lerp(w.b.rotation.z, w.side * .55, k); w.tip.rotation.z = THREE.MathUtils.lerp(w.tip.rotation.z, 0, k); w.b.scale.multiplyScalar(1 + .15 * k); }
        body.rotation.x -= .15 * k; head.rotation.x -= .15 * k;
      }
      if (kikirT > 0) { body.rotation.z += .14 * Math.sin(t * 24); head.rotation.z += .1 * Math.sin(t * 24 + 1); }
      if (konK > .01) {   // Feza'nın başına konmuş: oturur (bacaklar önde), kanatlar katlı, gülümser
        for (const L of legs) { L.b.rotation.x = THREE.MathUtils.lerp(L.b.rotation.x, -1.25, konK); L.foot.rotation.x = THREE.MathUtils.lerp(L.foot.rotation.x, .9, konK); }
        body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, -.08, konK);
        for (let i = 0; i < tail.length; i++) tail[i].rotation.x = THREE.MathUtils.lerp(tail[i].rotation.x, i ? -.15 : -.2, konK);
      }
      if (davet > .01) {   // eğilip sırtını uzatır: baş yukarıda ve gülümser, kuyruk geride, bacaklar toplu
        neck.rotation.x -= .25 * davet; head.rotation.x -= .3 * davet; tail[0].rotation.x -= .7 * davet;
        for (const L of legs) L.b.rotation.x += .5 * davet;
      }
      if (ride > .01) { head.rotation.x -= .35 * ride; for (const L of legs) L.b.rotation.x += .6 * ride; tail[0].rotation.x -= 1.25 * ride; tail[1].rotation.x += .15 * ride; }
      // büyük Pırıl (binis): kanatlar geniş süzülür
      // binişte (gövde ~1,2 rad öne yatık): kanatlar yana açılır, zar yataya yakın; V (dihedral) ile süzülür, yavaş çırpar;
      // kuyruk gövdenin yatışını telafi edip geriye uzanır
      let wrx = .37, wdh = 0;
      if (ride > .01) {   // zarı kameraya çevir (sprite gibi): oyun üstten, ara sahne yandan bakar; ön kenar hep ileride kalır
        const cam = kameraRef || (typeof camera !== 'undefined' && camera && camera.isCamera ? camera : null);
        if (cam) {
          cam.getWorldPosition(wv); body.getWorldPosition(hv);
          const el = (wv.y - hv.y) / (wv.distanceTo(hv) || 1), wk = clamp01((.55 - el) / .35);   // üstten bakan oyun kamerasında 0 (yatay zar en iyisi)
          body.worldToLocal(wv);
          let ro = Math.atan2(-wv.y, wv.z);
          const fy = Math.sin(lean), fz = Math.cos(lean);   // gövde yerelinde dünya-ileri yönü
          if (Math.cos(ro) * fy + Math.sin(ro) * fz < 0) ro += Math.PI;
          const d = Math.atan2(Math.sin(ro - .37), Math.cos(ro - .37));
          wrx = .37 + Math.max(-1.1, Math.min(.12, d)) * .8 * wk;
          wdh = .5 * wk;   // alçak (yandan) kamerada kanatlar V biçiminde yukarı kalkar: yandan da görünür   // yalnız 'uç yukarı' yönde döner (aksi hâlde zar gövdenin altına kaçar)
        }
      }
      if (ride > .01) for (const w of wings) {
        const L = THREE.MathUtils.lerp, sd = w.side, f2 = Math.sin(t * 2.6);
        w.b.rotation.set(L(w.b.rotation.x, wrx, ride), L(w.b.rotation.y, sd * (.22 + wdh + .3 * f2), ride), L(w.b.rotation.z, sd * .3, ride), 'YXZ');   // gövde öne yatıkken y ekseni ≈ dünyada ileri: y açısı = V + çırpma
        w.tip.rotation.z = L(w.tip.rotation.z, sd * .25 * Math.sin(t * 2.6 - 1), ride);
      }
      // Kanatları kameraya göster (binilmediğinde): zar kanat açıklığı ekseni çevresinde kameraya döner, ön kenarı ileri-yukarı kalır.
      // Büyükken (davet) tamamen, oyunda küçükken kısmen (üstten bakan kamerada da ışık zarı hep geniş görünsün).
      const camW = Math.max(davet, .7 * (1 - fold) * (1 - ride) * (1 - big)) * (1 - tuck) * (kovT > 0 ? 0 : 1);
      const kam = kameraRef || (typeof camera !== 'undefined' && camera && camera.isCamera ? camera : null);
      if (camW > .01 && kam) {
        body.updateWorldMatrix(true, false); body.getWorldQuaternion(_qb); _qbi.copy(_qb).invert();
        root.getWorldQuaternion(_qr); _Fw.set(0, 0, 1).applyQuaternion(_qr); _Fw.y = 0; _Fw.normalize(); _Rw.set(_Fw.z, 0, -_Fw.x);
        kam.getWorldPosition(wv);
        const dih = THREE.MathUtils.lerp(-.3 + .95 * up, .3 + .04 * Math.sin(t * 3), glide) * (1 - davet) + (.45 + .35 * Math.sin(t * 2.2)) * davet + (hazirT > 0 ? .55 : 0);   // hazırım: kanatlar V'de yukarı
        for (const w of wings) {
          const sd = w.side;
          w.b.getWorldPosition(hv);
          _X.copy(_Rw).multiplyScalar(sd * Math.cos(dih)).addScaledVector(_UP, Math.sin(dih)).addScaledVector(_Fw, -.25).normalize();   // açıklık (dışarı, hafif geri)
          _N.copy(wv).sub(hv).normalize(); _N.addScaledVector(_X, -_N.dot(_X));
          if (_N.lengthSq() < 1e-4) _N.copy(_UP);
          _N.normalize();
          _E.crossVectors(_N, _X);                                           // ön kenar adayı (zar düzleminde, açıklığa dik)
          if (_E.dot(_Fw) + .6 * _E.y < 0) _E.negate();
          _Xl.copy(_X).multiplyScalar(sd); _Z.crossVectors(_Xl, _E);
          _M.makeBasis(_Xl, _E, _Z); _qw.setFromRotationMatrix(_M).premultiply(_qbi);
          w.b.quaternion.slerp(_qw, camW);
        }
      }
      // ── Uyku molası: kıvrılıp uyuyan yavru ejderha (karnının üstünde yatar, başı ön patilerinde, kuyruk gövdeye dolanmış,
      //    kanatlar battaniye gibi sırtında katlı; yavaş nefes; arada kulak/kanat seğirmesi) ──
      for (const w of wings) w.b.position.set(w.side * .09, THREE.MathUtils.lerp(.1, .0, curl), THREE.MathUtils.lerp(-.14, -.205, curl));
      if (curl > .005) {
        const L = THREE.MathUtils.lerp, c = curl;
        segT -= dt; if (segT <= 0) { segT = 2.2 + Math.random() * 3; segK = 1; segTur = Math.random() < .6 ? 0 : 1; }
        segK = Math.max(0, segK - dt * 4); const sg = Math.sin(segK * Math.PI * 3) * segK;
        lift.position.y = L(lift.position.y, .2, c);
        body.rotation.x = L(body.rotation.x, 1.42, c); body.rotation.z = L(body.rotation.z, .1, c); body.rotation.y = L(body.rotation.y, 0, c);
        const nf = 1 + .035 * Math.sin(t * 1.5);   // yavaş nefes: sırt hafifçe şişip iner
        body.scale.set(L(body.scale.x, nf, c), L(body.scale.y, 1, c), L(body.scale.z, nf * 1.02, c));
        neck.rotation.set(L(neck.rotation.x, -1.22, c), L(neck.rotation.y, .2, c), 0, 'YXZ');
        head.rotation.set(L(head.rotation.x, -.12, c), L(head.rotation.y, .12, c), L(head.rotation.z, .3, c), 'YXZ');
        for (const A of arms) A.b.rotation.set(L(A.b.rotation.x, .3, c), 0, L(A.b.rotation.z, A.side * .12, c), 'YXZ');
        for (const Lg of legs) { Lg.b.rotation.set(L(Lg.b.rotation.x, -1.0, c), 0, L(Lg.b.rotation.z, Lg.side * .35, c), 'YXZ'); Lg.foot.rotation.x = L(Lg.foot.rotation.x, .6, c); }
        tail[0].rotation.set(L(tail[0].rotation.x, -1.3, c), L(tail[0].rotation.y, .55, c), 0, 'YXZ');
        for (let i = 1; i < tail.length; i++) tail[i].rotation.set(L(tail[i].rotation.x, .05, c), L(tail[i].rotation.y, .78 + .03 * Math.sin(t * .8 + i), c), 0, 'YXZ');
        for (const w of wings) {
          const tw = segTur === 1 ? .12 * sg : 0;
          w.b.rotation.set(L(w.b.rotation.x, .0, c), L(w.b.rotation.y, -w.side * .55, c), L(w.b.rotation.z, w.side * (-1.62 + tw), c), 'YXZ');   // y: zar böğrüne doğru sarkar (battaniye)
          w.tip.rotation.set(0, L(w.tip.rotation.y, 0, c), L(w.tip.rotation.z, w.side * -.25, c), 'YXZ');
          w.b.scale.setScalar(L(w.b.scale.x, .85, c));
        }
        for (const e of ears) e.b.rotation.z += e.side * (L(0, -.35, c) + (segTur === 0 ? .45 * sg : 0));
      }
      if (gerinT > 0) {   // uyanış: önce kocaman esneme (gözler kapalı, ağız O), sonra kollar ve kanatlar yukarı gerinme
        const u = 1 - gerinT / 1.9, k = Math.sin(Math.PI * clamp01(u));
        for (const A of arms) A.b.rotation.set(THREE.MathUtils.lerp(A.b.rotation.x, -2.6, k), 0, THREE.MathUtils.lerp(A.b.rotation.z, A.side * .7, k), 'YXZ');
        for (const w of wings) w.b.rotation.z = THREE.MathUtils.lerp(w.b.rotation.z, w.side * 1.0, k);
        body.rotation.x -= .22 * k; head.rotation.x -= .3 * k;
        const yw = u < .6 ? Math.sin(Math.PI * u / .6) : 0;   // esneme
        agizO.scale.set(.001 + 1.3 * yw, .001 + 1.9 * yw, .001 + yw); smile.scale.setScalar(Math.max(.001, 1 - yw));
        for (const e of eyes) if (yw > .2) e.scale.set(.001, .001, .001);
        for (const c2 of closeds) c2.scale.setScalar(yw > .2 ? 1 : .001);
      }
      // büyüme: lift ölçeği (gövde merkezinde büyür); büyüdükçe havada durma yüksekliği de artar (yere gömülmesin)
      lift.scale.setScalar(gEff);
      if (gEff !== 1) lift.position.y += .34 * (gEff - 1);   // büyüyünce ayaklar yere gömülmesin (yalnız gereken kadar yükselir)
      // yumuşak yuvarlak gölge: tam altında, yükseldikçe küçülüp solar (ışığın açısından bağımsız; gerçek gölge kapalı)
      if (golgeAcik) {
        const rs = root.scale.x || 1, h = Math.max(0, root.position.y + lift.position.y * rs);
        const k = clamp01(h / (2.4 * Math.max(1, gEff)));
        golgeM.position.set(0, (.015 - root.position.y) / rs, 0);
        golgeM.scale.setScalar(THREE.MathUtils.lerp(.62, .34, k) * gEff * (1 - .35 * konK));
        golgeMat.opacity = THREE.MathUtils.lerp(.5, .2, k) * (1 - .8 * konK);
      }
      root.updateMatrixWorld(true);
      updateShots(dt);
    }
    update(0);
    // ── Süsler (Gardırop / Pırıl'ın Köşesi): kemiklere takılan tek parça (tek çizim) küçük modeller; tembel kurulur ──
    const accCache = {}; let accId = null;
    function setAccessory(id) {
      id = id && ACC_BUILD[id] ? id : null;
      if (id === accId) return true;
      if (accId && accCache[accId]) accCache[accId].visible = false;
      accId = id;
      if (!id) return true;
      if (!accCache[id]) { const r = ACC_BUILD[id](); const b = { head, neck, body }[r.bone]; r.mesh.position.fromArray(r.pos); r.mesh.rotation.fromArray(r.rot || [0, 0, 0]); r.mesh.scale.setScalar(r.sc || 1); b.add(r.mesh); accCache[id] = r.mesh; }
      accCache[id].visible = true; return true;
    }
    function dispose() { clearActions(); golgeMat.dispose(); for (const k in accCache) { const g = accCache[k]; if (g.parent) g.parent.remove(g); g.geometry.dispose(); } meshes.forEach(m => m.geometry.dispose()); wingMat.dispose(); if (ozelMat) furMat.dispose(); skel.dispose(); }
    const m = {
      root, update, dispose, bones, meshes, mouthAnchor, saddle, head, neck, body, lift,
      fetchBone, fetchFacing, clearActions, isFetching: () => !!volley || shots.length > 0, fetchStage: () => volley ? 'spray' : shots.length ? 'spray' : 'idle',
      setAccessory, accessory: () => accId, sneeze, isSneezing: () => sneezeT >= 0,
      takla, nefes, salla, uyu, bak, sevin, duygu, duyguDur, dizi, diziDur, duygular: () => emoK, isik, agiz: mouthWorld, kovala, alkis, kikir, hazir, gerin, donus, kanatParla, buyukluk, golge: on => { golgeAcik = !!on; golgeM.visible = golgeAcik; },
      haleMalzemesi: renk => new THREE.SpriteMaterial({ map: GOLGE_TEX, color: renk, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: .85 }), kivrik: () => curl > .5,
      kucakta: () => kucakK > .5, kuyrukKovaliyor: () => kovT > 0, kikirliyor: () => kikirT > 0, konmus: () => konK > .5, ayakYuksekligi: () => lift.position.y - .3,
      isikSayisi: () => isikN, uyuyor: () => sleep > .5, taklaAtiyor: () => flipT >= 0,
      get yukseklik() { return lift.position.y; },
      get kamera() { return kameraRef; }, set kamera(c) { kameraRef = c || null; },
    };
    return m;
  }

  // Bağımsız kullanım (ev ekranı / vitrin): PIRIL.yap({ isik, uyku, ucus }) → m.group + m.guncelle(dt)
  function yap(opts = {}) {
    const m = create(opts);
    m.group = m.root;
    m.durum = { speed: opts.ucus ? 2.5 : 0, happy: 0 };
    if (opts.isik != null) m.isik(opts.isik);
    if (opts.uyku) m.uyu(true);
    m.golge(!!opts.golge);   // bağımsız kullanımda (ev kapısı) yer yok: gölge kapalı (opts.golge: true açar)
    m.guncelle = dt => m.update(dt, m.durum);
    return m;
  }

  let portraitUrl = null;
  function portrait() {
    if (portraitUrl) return portraitUrl;
    if (typeof renderer === 'undefined') return null;
    const N = 192, sc = new THREE.Scene(), m = create(); m.update(0, {}); m.root.position.y = -1.25; m.root.rotation.y = -.32; sc.add(m.root);
    m.isik(5); for (let i = 0; i < 12; i++) m.update(.05, {});
    sc.add(new THREE.HemisphereLight(0xfff3ff, 0x6a5a8a, 1.6));
    const key = new THREE.DirectionalLight(0xfff0e0, 2.6); key.position.set(-3, 4, 5); sc.add(key);
    const cam = new THREE.OrthographicCamera(-.4, .4, .4, -.4, .1, 10);
    cam.position.set(.05, .5, 4); cam.lookAt(0, .4, 0); cam.updateMatrixWorld();
    const rt = new THREE.WebGLRenderTarget(N, N, { samples: 4, colorSpace: THREE.SRGBColorSpace });
    const oldRT = renderer.getRenderTarget(), oldC = renderer.getClearColor(new THREE.Color()), oldA = renderer.getClearAlpha();
    try {
      renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sc, cam);
      const pixels = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(rt, 0, 0, N, N, pixels);
      const c = document.createElement('canvas'); c.width = c.height = N;
      const ctx = c.getContext('2d'), out = ctx.createImageData(N, N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const a = ((N - 1 - y) * N + x) * 4, b = (y * N + x) * 4, alpha = pixels[a + 3], k = alpha > 0 ? 255 / alpha : 0;
        for (let j = 0; j < 3; j++) out.data[b + j] = Math.min(255, pixels[a + j] * k);
        out.data[b + 3] = alpha;
      }
      ctx.putImageData(out, 0, 0); portraitUrl = c.toDataURL('image/png'); return portraitUrl;
    } finally { renderer.setRenderTarget(oldRT); renderer.setClearColor(oldC, oldA); rt.dispose(); m.dispose(); }
  }
  // ── Süs modelleri: her biri tek BufferGeometry (köşe renkli) + paylaşılan malzeme ──
  const accMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .05 });
  const accShiny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .25, metalness: .45, emissive: 0x3a2a00, emissiveIntensity: .25 });
  function birlestir(list) {   // [geo, renk, [x,y,z], [sx,sy,sz], [rx,ry,rz]] → tek geometri (renkli)
    const pos = [], nor = [], col = [], idx = []; let base = 0;
    const m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3(), c = new THREE.Color();
    for (const [g, renk, p, sc, r] of list) {
      m.compose(new THREE.Vector3(...(p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r || [0, 0, 0]))), new THREE.Vector3(...(sc || [1, 1, 1])));
      nm.getNormalMatrix(m); c.set(renk);
      const a = g.attributes;
      for (let i = 0; i < a.position.count; i++) {
        v.fromBufferAttribute(a.position, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
        col.push(c.r, c.g, c.b);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (let i = 0; i < a.position.count; i++) idx.push(base + i);
      base += a.position.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); out.setIndex(idx); return out;
  }
  const accMesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat || accMat); m.castShadow = true; return m; };
  const capGeo = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const torus = (R, r) => new THREE.TorusGeometry(R, r, 8, 28);
  const ACC_BUILD = {
    // 1 · Işıklı Mantar Vadisi: pembe benekli minik mantar şapka (başın yanında, ibiğe değmez)
    mantar() {
      const L = [[capGeo, 0xff7fb8, [0, 0, 0], [.1, .075, .1]], [detail, 0xfff4ea, [0, -.004, 0], [.085, .018, .085]]];
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + .3, r = i % 2 ? .06 : .035; L.push([detail, 0xffffff, [Math.sin(a) * r, Math.sqrt(Math.max(0, 1 - (r / .1) ** 2)) * .075 - .004, Math.cos(a) * r], [.016, .008, .016]]); }
      return { mesh: accMesh(birlestir(L)), bone: 'head', pos: [.16, .28, .05], rot: [.1, 0, -.55], sc: 1.4 };
    },
    // 2 · Mercan Denizi: inci kolye
    inci() {
      const L = [];
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; L.push([detail, i % 6 === 0 ? 0xffd6ec : 0xfffaf2, [Math.sin(a) * .178, -.03 * Math.max(0, Math.cos(a)), Math.cos(a) * .17], [.024, .024, .024]]); }
      L.push([detail, 0xff9ccc, [0, -.055, .185], [.036, .036, .026]]);
      return { mesh: accMesh(birlestir(L), accShiny), bone: 'body', pos: [0, .1, .012], rot: [.12, 0, 0] };
    },
    // 3 · Güneş Fuları: turuncu-sarı fular (boyunda düğüm, ucu sallanır)
    fular() {
      const L = [[torus(.175, .034), 0xffb347, [0, 0, 0], [1, 1, .96], [Math.PI / 2, 0, 0]],
        [detail, 0xff9a2e, [.07, -.02, .165], [.045, .04, .035]],
        [detail, 0xffb347, [.1, -.09, .17], [.034, .07, .018], [0, 0, .4]], [detail, 0xffc76a, [.045, -.095, .175], [.03, .065, .018], [0, 0, -.2]]];
      return { mesh: accMesh(birlestir(L)), bone: 'body', pos: [0, .1, .012], rot: [.12, 0, 0] };
    },
    // 4 · Oyuncak Atölyesi: kırmızı puantiyeli papyon
    papyon() {
      const L = [[detail, 0xe8384f, [-.05, 0, 0], [.055, .04, .022], [0, 0, .25]], [detail, 0xe8384f, [.05, 0, 0], [.055, .04, .022], [0, 0, -.25]],
        [detail, 0xc42a40, [0, 0, .008], [.02, .022, .02]]];
      for (const [x, y] of [[-.06, .01], [-.035, -.015], [.06, .01], [.035, -.015]]) L.push([tiny, 0xffffff, [x, y, .018], [.008, .008, .004]]);
      return { mesh: accMesh(birlestir(L)), bone: 'body', pos: [0, .085, .19], rot: [-.25, 0, 0] };
    },
    // 5 · Gökkuşağı Adaları: yıldızlı altın taç, gökkuşağı taşlı
    tac() {
      const band = new THREE.CylinderGeometry(.075, .082, .04, 20, 1, true);
      const L = [[band, 0xffcf3f, [0, 0, 0]], [torus(.08, .008), 0xffe17a, [0, -.02, 0], [1, 1, 1], [Math.PI / 2, 0, 0]]];
      const gem = [0xff6b8a, 0xffa04d, 0x5fd27a, 0x4dabf7, 0xb98cff];
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2;
        L.push([detail, 0xffcf3f, [Math.sin(a) * .078, .035, Math.cos(a) * .078], [.018, .03, .018]]);
        L.push([detail, gem[i], [Math.sin(a) * .084, 0, Math.cos(a) * .084], [.013, .013, .008], [0, a, 0]]);
      }
      return { mesh: accMesh(birlestir(L), accShiny), bone: 'head', pos: [-.15, .3, .06], rot: [.05, 0, .5], sc: 1.35 };
    },
  };
  // Her ışıkla bir süs açılır (07: ACCESSORIES[ışık-1]); sıra bölümlerle aynı
  const ACCESSORIES = Object.freeze([
    { id: 'mantar', ad: 'Mantar Şapka', simge: '🍄' },
    { id: 'inci', ad: 'İnci Kolye', simge: '🦪' },
    { id: 'fular', ad: 'Güneş Fuları', simge: '🧣' },
    { id: 'papyon', ad: 'Papyon', simge: '🎀' },
    { id: 'tac', ad: 'Gökkuşağı Tacı', simge: '👑' },
  ]);
  // YOLDAS / ejderha ailesi için parçalar: PIRIL.parcalar.create({ palet, kanatRenk }) → Pırıl'dan türeyen model; geometri ve yardımcılar paylaşılır.
  const parcalar = Object.freeze({ COL: COL0, loftY, bodyGeo, tailG, spadeG, earG, wingTex, makeWingMat, arcTube, curveTube, birlestir, pelus, furMat: furMat0, eyeMat, shineMat, sphere, detail, tiny, quad, wingQuad });
  return { create, yap, portrait, ACCESSORIES, RENK: COL0, parcalar };
})();

/* ==== 04_baba.js (model) ==== */
/* Baba (Feza'nın babası): kamp babası, 19 kemikli iskelet, 4 çizim çağrısı. Kaynak: feza-bilbo/orman/04_forest_party_models.js.
   BABA.model() → { root, bones, meshes, dispose, ... }; BABA.builder(ad) paylaşılan yapıcı (KARTAL kullanır). */
'use strict';
const BABA = (() => {
  const TAU2 = Math.PI * 2, sat = x => Math.max(0, Math.min(1, x));
  function builder(name) {
    const root = new THREE.Group(); root.name = name;
    const bones = [], parts = [], owned = [], materials = [];
    const sphere = new THREE.SphereGeometry(1, 14, 10), detail = new THREE.SphereGeometry(1, 10, 8);
    const tiny = new THREE.SphereGeometry(1, 8, 6), mid = new THREE.SphereGeometry(1, 10, 8);
    owned.push(sphere, detail, tiny, mid);
    function material(roughness, metalness = 0) {
      const m = new THREE.MeshStandardMaterial({vertexColors:true, roughness, metalness}); materials.push(m); return m;
    }
    const soft = material(.79), cloth = material(.91), gloss = material(.23), trim = material(.42,.25);
    // G5: yumuşak kenar ışığı (ucuz fresnel): tüy/kumaş/ten kenarlarında sıcak parıltı; ek ışık yok.
    function rim(m, k, key) { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
      `{ float gRim = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
         outgoingLight += diffuseColor.rgb * vec3(1.25, 1.1, 0.95) * (pow(max(gRim, 0.0), 2.6) * ${k}); }
       #include <opaque_fragment>`); }; m.customProgramCacheKey = () => key; }
    rim(soft, '0.55', 'g5soft'); rim(cloth, '0.35', 'g5cloth');
    // Reuse the game's woven fabric detail; its shared texture stays owned by TEX.
    if(typeof TEX!=='undefined'&&TEX.fabric&&TEX.fabric.normalMap){cloth.normalMap=TEX.fabric.normalMap;cloth.normalScale=new THREE.Vector2(.16,.16);}
    function joint(parent,name,x=0,y=0,z=0) { const b=new THREE.Bone();b.name=name;b.position.set(x,y,z);parent.add(b);bones.push(b);return b; }
    function part(b,g,c,p=[0,0,0],s=[1,1,1],m=soft,r=[0,0,0]) {
      const item={b,g,c:new THREE.Color(c),m,transform:new THREE.Matrix4().compose(new THREE.Vector3(...p),new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),new THREE.Vector3(...s))};parts.push(item);return item;
    }
    const ell=(b,c,p,s,m=soft,r)=>{const k=Math.max(Math.abs(s[0]),Math.abs(s[1]),Math.abs(s[2]));return part(b,k<.045?tiny:k<.13?mid:sphere,c,p,s,m,r);};
    const dot=(b,c,p,s,m=gloss,r)=>part(b,detail,c,p,s,m,r);
    function tube(b,pts,r,c,m=soft) { const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),8,r,6,false);owned.push(g);part(b,g,c,undefined,undefined,m); }
    function capsule(b,c,p,rad,length,m=soft,r) { const g=new THREE.CapsuleGeometry(rad,length,3,8);owned.push(g);part(b,g,c,p,undefined,m,r); }
    function limb(b,c,sections,child,m=soft,uvs){const su=uvs?uvs[0]:1,sv=uvs?uvs[1]:1;
      const pos=[],uv=[],idx=[],rows=10,sides=8;
      for(let i=0;i<=rows;i++){const u=i/rows*(sections.length-1),n=Math.min(sections.length-2,Math.floor(u)),f=u-n,a=sections[n],d=sections[n+1],y=a[0]+(d[0]-a[0])*f,rx=a[1]+(d[1]-a[1])*f,rz=a[2]+(d[2]-a[2])*f;
        for(let j=0;j<=sides;j++){const v=j/sides*TAU2;pos.push(Math.cos(v)*rx,y,Math.sin(v)*rz);uv.push(j/sides*su,i/rows*sv);if(i<rows&&j<sides){const k=i*(sides+1)+j;idx.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1);}}}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();owned.push(g);const item=part(b,g,c,undefined,undefined,m);item.skin=y=>{let w=sat((-y+child.position.y+.11)/.22);w=w*w*(3-2*w);return {b:child,w};};
    }
    function custom(b,g,c,p,m){owned.push(g);part(b,g,c,p,undefined,m);}
    function feather(b,c,p,width,length,angle) {
      const pos=[],uv=[],idx=[],rows=8,sides=6;
      for(let i=0;i<=rows;i++){const u=i/rows,w=width*Math.pow(Math.max(0,Math.sin(Math.PI*(.08+.92*u))),.65);for(let j=0;j<=sides;j++){const a=j/sides*TAU2;pos.push(Math.cos(a)*w,Math.sin(a)*.015*Math.sin(Math.PI*u)+.040*u*u,-length*u);uv.push(j/sides,u);if(i<rows&&j<sides){const k=i*(sides+1)+j;idx.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1);}}}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();owned.push(g);part(b,g,c,p,undefined,cloth,[0,angle,0]);
    }
    function finish() {
      root.updateMatrixWorld(true); const skeleton=new THREE.Skeleton(bones), meshes=[];
      const v=new THREE.Vector3(),n=new THREE.Vector3(),mat=new THREE.Matrix4(),nm=new THREE.Matrix3();
      for(const material of materials) {
        const list=parts.filter(p=>p.m===material);if(!list.length)continue;
        const positions=[],normals=[],colors=[],uvs=[],indices=[],skinI=[],skinW=[];let base=0;
        for(const p of list) {
          mat.multiplyMatrices(p.b.matrixWorld,p.transform);nm.getNormalMatrix(mat);const a=p.g.attributes, bi=bones.indexOf(p.b);
          for(let i=0;i<a.position.count;i++) {
            v.fromBufferAttribute(a.position,i).applyMatrix4(mat);n.fromBufferAttribute(a.normal,i).applyMatrix3(nm).normalize();
            positions.push(v.x,v.y,v.z);normals.push(n.x,n.y,n.z);const shade=.93+.07*(n.y*.5+.5);
            const vc=a.color;colors.push((vc?vc.getX(i):1)*p.c.r*shade,(vc?vc.getY(i):1)*p.c.g*shade,(vc?vc.getZ(i):1)*p.c.b*shade);uvs.push(a.uv?a.uv.getX(i):0,a.uv?a.uv.getY(i):0);const sw=p.skin?p.skin(a.position.getY(i)):null,w=sw?sat(sw.w):0;skinI.push(bi,sw?bones.indexOf(sw.b):0,0,0);skinW.push(1-w,w,0,0);
          }
          const index=p.g.index;for(let i=0;i<(index?index.count:a.position.count);i++)indices.push(base+(index?index.getX(i):i));base+=a.position.count;
        }
        const g=new THREE.BufferGeometry();for(const [key,data,size]of[['position',positions,3],['normal',normals,3],['color',colors,3],['uv',uvs,2],['skinWeight',skinW,4]])g.setAttribute(key,new THREE.Float32BufferAttribute(data,size));
        g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinI,4));g.setIndex(indices);g.computeBoundingSphere();
        const mesh=new THREE.SkinnedMesh(g,material);mesh.name=name+' surface';mesh.castShadow=material!==gloss;mesh.receiveShadow=false;mesh.frustumCulled=false;root.add(mesh);mesh.bind(skeleton);meshes.push(mesh);
      }
      owned.forEach(g=>g.dispose());
      return {root,bones,meshes,dispose(){if(root.parent)root.parent.remove(root);meshes.forEach(m=>m.geometry.dispose());materials.forEach(m=>m.dispose());skeleton.dispose();}};
    }
    return {root,joint,ell,dot,tube,capsule,limb,custom,feather,part,material,sphere,soft,cloth,gloss,trim,finish};
  }
  // Red-green flannel check (one tile ≈ 13 cm) with a soft brushed twill grain; shared by every father instance.
  let PLAID=null;
  function plaidTexture(){
    if(PLAID)return PLAID;
    const N=256,cv=document.createElement('canvas');cv.width=cv.height=N;const c=cv.getContext('2d');
    c.fillStyle='#b8362c';c.fillRect(0,0,N,N);
    const band=(x,w,col,a)=>{c.globalAlpha=a;c.fillStyle=col;c.fillRect(x,0,w,N);c.fillRect(0,x,N,w);};
    band(20,68,'#2c4a3a',.6);band(156,36,'#2c4a3a',.6);band(128,10,'#1d1c1b',.55);band(208,7,'#f0c860',.5);band(104,5,'#f3e2c4',.32);
    c.globalAlpha=1;const img=c.getImageData(0,0,N,N),D=img.data;
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const o=(y*N+x)*4,tw=((x+y)&3)<2?1:0,k=.92+.05*tw+.035*Math.sin(x*.9+y*.3)*Math.sin(y*1.1)+.02*(Math.random()-.5);D[o]*=k;D[o+1]*=k;D[o+2]*=k;}
    c.putImageData(img,0,0);const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(THREE.SRGBColorSpace)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return (PLAID=t);
  }
  // Father's skin shader: the face (eyes, brows, smile), the very short salt-and-pepper buzz cut and the beard strands are painted
  // per pixel from the head's (azimuth, elevation) carried in uv, so skin, face, ears, hands and beard stay ONE draw call.
  //   uv.x in [6.8, 13.2] = head skin (azimuth + 10) · uv.x in [16.8, 23.2] = beard shell (azimuth + 20, vColor.r = edge mask) · else plain skin
  const FZ_GLSL=`
    uniform float fzBlink; varying vec2 vFz;
    #define FZRGB(r,g,b) pow(vec3(r,g,b),vec3(2.2))
    float fzSq(float x){return x*x;}
    float fzH(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
    float fzVN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(fzH(i),fzH(i+vec2(1.0,0.0)),f.x),mix(fzH(i+vec2(0.0,1.0)),fzH(i+vec2(1.0,1.0)),f.x),f.y);}
    float fzLine(float d,float w,float aa){return 1.0-smoothstep(w-aa,w+aa,d);}
    // short hair strands: cells stretched along dir; x = coverage, y = random per strand (fades to its mean when sub-pixel)
    vec2 fzStrand(vec2 q,vec2 dir,float nA,float nL,float px){
      vec2 p=vec2(dot(q,vec2(-dir.y,dir.x))*nA,dot(q,dir)*nL);float row=floor(p.y);p.x+=fzH(vec2(row,3.7))*7.0;
      vec2 c=vec2(floor(p.x),row),f=fract(p);float r=fzH(c),cx=.5+(fzH(c+11.3)-.5)*.5,hw=.2+.2*fzH(c+5.1);
      float tp=smoothstep(0.0,.3,f.y)*smoothstep(1.0,.55,f.y),w=px*nA;
      float cov=(1.0-smoothstep(hw-w,hw+w,abs(f.x-cx)))*tp;return vec2(mix(cov,.4,smoothstep(.3,.9,w)),r);
    }
    // Face layout (q = (azimuth·cos(elev)·0.78, elev) ≈ (x, y) / head radius; head height H = 2R): eyes on the middle line (y 0),
    // brows .17, nose bottom −.37, mouth −.6, beard tip −1. Hairline of the 1-3 mm buzz cut: forehead, temples, sideburn, ear, nape.
    float fzHL(float at){float hl=.62+.1*exp(-fzSq((at-.55)/.2));hl=mix(hl,.06,smoothstep(.8,1.35,at));hl=mix(hl,-.3,smoothstep(1.36,1.48,at));hl=mix(hl,.22,smoothstep(1.58,1.68,at));
      hl=mix(hl,-.62,smoothstep(1.72,1.98,at));return mix(hl,-1.3,smoothstep(2.1,2.6,at));}
    float fzHair(float th,float ph){float at=abs(th),hl=fzHL(at);
      float bk=smoothstep(1.8,2.6,at);return min(1.0,smoothstep(hl-.03-.06*bk,hl+.09+.12*bk,ph)*(.62+.36*smoothstep(.85,1.3,at)*(1.0-smoothstep(.9,1.3,ph))+.3*smoothstep(1.9,2.6,at)));}
    float fzGrey(vec2 q){float ax=abs(q.x);
      float g=.24+.1*smoothstep(-.3,-.6,q.y)*(1.0-smoothstep(.45,.7,ax))+.55*smoothstep(-.68,-.9,q.y)*(1.0-.9*smoothstep(.35,.62,ax))+.35*exp(-fzSq(q.x/.22)-fzSq((q.y+.88)/.16));
      g+=.12*smoothstep(.75,.95,ax)*smoothstep(.0,-.2,q.y);
      return clamp(g*(1.0-.75*exp(-fzSq(q.x/.24)-fzSq((q.y+.55)/.09))),0.0,.95);}
    void fzFace(inout vec3 col,inout float rough,inout float gloss,inout float hairK,inout vec3 emis,float th,float ph,float px){
      vec2 q=vec2(th*cos(ph)*.78,ph);float ax=abs(q.x),sx=q.x<0.0?-1.0:1.0,aa=px*.8;
      // buzz cut over the whole head: denser on the sides/back, a sparse dark shadow on the top; matte
      float hd=fzHair(th,ph);
      if(hd>.002){vec2 s=fzStrand(q,vec2(0.0,-1.0),250.0,64.0,px),s2=fzStrand(q+vec2(.021,.013),normalize(vec2(.35,-1.0)),205.0,52.0,px);
        float gH=.22+.18*smoothstep(.7,.95,ax)*smoothstep(.55,.1,ph);
        vec3 c1=s.y<gH?FZRGB(.46,.45,.43):FZRGB(.045,.04,.037),c2=s2.y<gH?FZRGB(.4,.39,.37):FZRGB(.06,.05,.045);
        col=mix(col,FZRGB(.1,.083,.072),hd*(.72+.2*smoothstep(1.1,1.5,abs(th))));col=mix(col,c1,s.x*hd*.9);col=mix(col,c2,s2.x*hd*.75);hairK=max(hairK,hd*.8);}
      rough=mix(rough,.8,smoothstep(.3,.7,ph));
      col=mix(col,FZRGB(.9,.56,.5),.16*exp(-fzSq((ax-.45)/.13)-fzSq((q.y+.25)/.11)));   // warm cheeks
      // eyebrows: dark, thick, straight, inner ends a touch lower
      float by=.17+.02*smoothstep(.08,.3,ax)-.012*smoothstep(.4,.52,ax),bw=mix(.036,.024,smoothstep(.1,.5,ax));
      float bIn=smoothstep(.07,.1,ax)*(1.0-smoothstep(.48,.53,ax)),dB=abs(q.y-by);
      vec2 sb=fzStrand(vec2(ax,q.y),normalize(vec2(1.0,.45-.6*smoothstep(.06,.25,ax))),270.0,26.0,px);
      float brow=max((1.0-smoothstep(bw-aa,bw+aa*1.5,dB))*(.9+.1*sb.x),(1.0-smoothstep(bw*.8,bw*1.5,dB))*sb.x)*bIn;
      col=mix(col,FZRGB(.06,.045,.036),brow);hairK=max(hairK,brow*.6);
      // eyes: big, dark brown, warm and calm (upper lid slightly heavy, lower lid lifted by the smile)
      vec2 ec=vec2(.28*sx,0.0),er=vec2(.14,.092);vec2 e=vec2((q.x-ec.x)*sx,q.y-ec.y)/er;float aE=aa/er.y;
      float xx=clamp(e.x,-1.0,1.0),cx=sqrt(max(0.0,1.0-xx*xx));
      float top=pow(max(cx,0.0),.58)*.86+.06*xx,bot=-pow(max(cx,0.0),.85)*.62+.12*xx+.12,lid=mix(top,bot+.03,fzBlink);
      float inX=1.0-smoothstep(1.0-aE*1.5,1.0+aE*1.5,abs(e.x)),vis=smoothstep(-aE,aE,lid-e.y)*smoothstep(-aE,aE,e.y-bot)*inX;
      col=mix(col,col*FZRGB(.84,.7,.66),.5*exp(-fzSq((e.y-top-.3)/.32))*exp(-fzSq(e.x/1.25)));
      col=mix(col,col*FZRGB(.72,.54,.5),.5*fzLine(abs(e.y-(top+.6+.04*xx)),.07,aE)*(1.0-smoothstep(.55,1.05,abs(e.x+.05))));
      col=mix(col,col*FZRGB(.84,.68,.64),.4*fzLine(abs(e.y-bot+.08),.07,aE)*smoothstep(1.05,.3,abs(e.x-.1)));
      vec2 ic=ec+vec2(-.004*sx,-.004),di=q-ic;float ir=.07,dr=length(di)/ir,aI=aa/ir;
      vec3 iris=mix(FZRGB(.13,.07,.035),FZRGB(.36,.21,.1),smoothstep(.3,-.95,di.y/ir));
      iris*=.86+.14*sin(atan(di.y,di.x)*15.0+dr*5.0);iris=mix(iris,FZRGB(.05,.03,.02),smoothstep(.72,.98,dr));
      iris=mix(iris,FZRGB(.02,.012,.01),1.0-smoothstep(.42-aI,.42+aI,dr));
      vec3 eye=mix(FZRGB(.94,.92,.89)*(1.0-.16*smoothstep(.45,1.0,length(e))),iris,1.0-smoothstep(1.0-aI,1.0+aI,dr));
      eye*=1.0-.45*smoothstep(lid-.55,lid,e.y);
      float cl=max(1.0-smoothstep(.22-aI,.22+aI,length(di/ir-vec2(-.3*sx,.3))),.7*(1.0-smoothstep(.1-aI,.1+aI,length(di/ir-vec2(.34*sx,-.32)))));
      eye=mix(eye,vec3(1.0),cl);
      float ly=e.y-lid,lw=mix(.12,.2,smoothstep(-.5,1.0,e.x));
      float lash=smoothstep(-.07-aE,-.07+aE,ly)*(1.0-smoothstep(lw-aE,lw+aE,ly))*(1.0-smoothstep(.96,1.1,abs(e.x)));
      col=mix(col,eye,vis);col=mix(col,FZRGB(.08,.05,.04),lash);
      gloss=max(gloss,vis);emis+=vec3(.4)*cl*vis;
      // nose: nostrils under the broad round tip
      col*=1.0-.42*exp(-fzSq((ax-.068)/.024)-fzSq((q.y+.355)/.013));
      // mouth: a wide warm smile with a hint of teeth under the moustache, full lower lip
      vec2 m=q-vec2(0.0,-.6);float W=.17,gx=m.x/W,gt=.003+.9*m.x*m.x+2.5*fzSq(max(0.0,abs(m.x)-.1)),gb=gt-.034*pow(max(0.0,1.0-gx*gx),.7)-.002;
      float gin=min(min(gt-m.y,m.y-gb),(1.0-abs(gx))*.04),gI=smoothstep(-aa,aa,gin),gL=smoothstep(-aa,aa,gin+.006)-gI;
      vec3 gc=mix(FZRGB(.28,.07,.07),FZRGB(.62,.28,.28),1.0-smoothstep(.016,.032,length((m-vec2(0.0,gb+.008))/vec2(2.0,1.0))));
      gc=mix(gc,FZRGB(.95,.93,.88),smoothstep(gt-.016-aa,gt-.016+aa,m.y)*(1.0-smoothstep(.75,.97,abs(gx))));
      float lipLo=exp(-fzSq(m.x/.11)-fzSq((m.y-gb+.026)/.02)),lipUp=exp(-fzSq(m.x/.12)-fzSq((m.y-gt-.01)/.008));
      col=mix(col,FZRGB(.68,.4,.36),clamp(.9*lipLo+.5*lipUp,0.0,1.0));
      col=mix(col,col*FZRGB(.82,.6,.56),.5*exp(-fzSq((m.y-gb+.055)/.012))*exp(-fzSq(m.x/.09)));
      float corner=fzLine(length(vec2(ax-W-.006,m.y-gt-.005)),.009,aa);
      col=mix(col,FZRGB(.36,.16,.14),max(gL*.9,corner*.75));col=mix(col,gc,gI);
      gloss=max(gloss,max(gI*.5,lipLo*.35));
    }`;
  function fatherSkinShader(m){
    const U={fzBlink:{value:0}};m.userData.fz=U;
    const WRAP=`vec3 fzWrap=vec3(0.0);float fzNL;
      #if NUM_POINT_LIGHTS > 0
      #pragma unroll_loop_start
      for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) { getPointLightInfo( pointLights[ i ], geometryPosition, directLight ); fzNL = dot( geometryNormal, directLight.direction ); fzWrap += directLight.color * ( 0.5 * fzNL + 0.5 - saturate( fzNL ) ); }
      #pragma unroll_loop_end
      #endif
      #if NUM_DIR_LIGHTS > 0
      #pragma unroll_loop_start
      for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) { getDirectionalLightInfo( directionalLights[ i ], directLight ); fzNL = dot( geometryNormal, directLight.direction ); fzWrap += directLight.color * ( 0.5 * fzNL + 0.5 - saturate( fzNL ) ); }
      #pragma unroll_loop_end
      #endif`;
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,U);
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vFz;').replace('#include <begin_vertex>','#include <begin_vertex>\nvFz=uv;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+FZ_GLSL)
        .replace('#include <color_fragment>',`#include <color_fragment>
          float fzRough=-1.0,fzGloss=0.0,fzHairK=0.0;vec3 fzEmis=vec3(0.0);
          if(vFz.x>15.0){   // beard / moustache strands, salt-and-pepper, ragged trimmed edge
            float th=vFz.x-20.0,ph=vFz.y;vec2 q=vec2(th*cos(ph)*.78,ph);float px=max(length(fwidth(q)),1e-5),ax=abs(q.x),sx=q.x<0.0?-1.0:1.0;
            float mw=smoothstep(-.62,-.54,q.y)*smoothstep(-.37,-.42,q.y)*(1.0-smoothstep(.22,.32,ax));
            vec2 dir=normalize(mix(vec2(-sx*.3*smoothstep(.1,.7,ax),-1.0),vec2(sx,-.5),mw));
            vec2 pr=vec2(dot(q,vec2(-dir.y,dir.x)),dot(q,dir)),s1=fzStrand(q,dir,160.0,34.0,px);
            float tfF=1.0-smoothstep(.004,.012,px),tf=mix(.5,fzVN(pr*vec2(44.0,13.0))*.62+fzVN(pr*vec2(98.0,27.0)+3.1)*.38,(1.0-smoothstep(.01,.03,px))*.7);
            float g=fzGrey(q)*(1.0-.7*mw),gl=smoothstep(0.0,1.0,g+(tf-.5)*.4+(s1.y-.5)*.35*s1.x*tfF);
            vec3 bc=mix(mix(FZRGB(.11,.085,.07),FZRGB(.22,.17,.13),.55*smoothstep(-.3,-.12,q.y)*(1.0-.5*mw)+.25*tf),FZRGB(.8,.78,.75),gl);
            bc*=(.82+.3*tf)*(.92+.18*s1.x*(s1.y>.5?1.0:.55));
            float edge=mix(.12+.62*s1.y*(1.0-.4*s1.x),.32,smoothstep(.3,.9,px*165.0));
            if(vColor.r<edge)discard;
            diffuseColor.rgb=bc;fzRough=.8;fzHairK=1.0;
          }else if(vFz.x>5.0){float r0=.6;fzFace(diffuseColor.rgb,r0,fzGloss,fzHairK,fzEmis,vFz.x-10.0,vFz.y,max(length(fwidth(vec2((vFz.x-10.0)*cos(vFz.y)*.78,vFz.y))),1e-5));fzRough=r0;}`)
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nif(fzRough>=0.0)roughnessFactor=fzRough;roughnessFactor=mix(roughnessFactor,.22,fzGloss);')
        .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=fzEmis;')
        .replace('#include <opaque_fragment>',`{float fzF=1.0-saturate(dot(normal,normalize(vViewPosition)));float fzS=(1.0-fzHairK)*(1.0-fzGloss);
          outgoingLight+=(diffuseColor.rgb*vec3(.6,.2,.12)*fzF*fzF*.35+vec3(1.0,.74,.56)*pow(max(fzF, 0.0),3.0)*.08)*fzS;
          ${WRAP}
          outgoingLight+=BRDF_Lambert(diffuseColor.rgb)*fzWrap*vec3(.55,.3,.22)*fzS;}
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey=()=>'fezaDadSkin1';
    return U;
  }
  function father() {
    const b=builder('Feza’s father'),{root,joint,ell,tube,capsule,limb,cloth,trim}=b;
    // A warm, friendly camp dad drawn from Feza's real father: very short salt-and-pepper buzz cut (bald-ish top), thick straight
    // dark brows, warm brown eyes, a full broad face, a neat full beard that greys at the chin, a dark moustache joined to it and a
    // warm smile. Red-green flannel shirt (sleeves rolled to the elbows) over a black tee, an olive camp vest with pockets, khaki
    // hiking trousers and brown boots. Same 19-bone rig, same grip points; skin+face+beard, cloth, flannel and trim = 4 draw calls.
    const plaid=b.material(.93);plaid.map=plaidTexture();if(cloth.normalMap){plaid.normalMap=cloth.normalMap;plaid.normalScale=new THREE.Vector2(.2,.2);}
    const skinM=b.material(.6),FZ=fatherSkinShader(skinM);
    const SKIN=0xe4b898,SKIN_D=0xd4927a,TEE=0x3a4150,VEST=0x6c6e3d,VEST_D=0x56582f,PANTS=0xa69872,PANTS_D=0x8b7e5a,BOOT=0x6e4a2f,SOLE=0x3b2d22,LEATHER=0x5c3d29,W=0xffffff;
    const sq=x=>x*x,sst=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t);};
    const S=(bn,c,p,s,r)=>ell(bn,c,p,s,skinM,r),C=(bn,c,p,s,r)=>ell(bn,c,p,s,cloth,r),T=(bn,c,p,s,r)=>ell(bn,c,p,s,trim,r);
    // flip a grid's winding if its normals point inwards (checked on one vertex against a known outward direction)
    function orient(g,k,out){g.computeVertexNormals();const n=g.attributes.normal;if(n.getX(k)*out[0]+n.getY(k)*out[1]+n.getZ(k)*out[2]<0){const ix=g.index.array;for(let i=0;i<ix.length;i+=3){const t=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=t;}g.computeVertexNormals();}}
    const eul=(q)=>{const e=new THREE.Euler().setFromQuaternion(q,'XYZ');return [e.x,e.y,e.z];};
    const hips=joint(root,'father hips',0,.98,0),waist=joint(hips,'father waist',0,.15,0),chest=joint(waist,'father chest',0,.25,0),head=joint(chest,'father head',0,.74,0);
    // ── Torso: smooth Catmull-Rom profile, squarer at the shoulders, a soft dad belly; shirt + open vest are shells of it ──
    const TS=[[-.40,.262,.205],[-.28,.278,.222],[-.14,.29,.232],[0,.295,.228],[.14,.30,.215],[.24,.305,.205],[.31,.305,.193],[.37,.29,.182],[.42,.25,.168],[.47,.21,.162],[.51,.178,.156],[.535,.16,.152]];
    function sec(y){let i=0;while(i<TS.length-2&&y>TS[i+1][0])i++;const p0=TS[Math.max(0,i-1)],p1=TS[i],p2=TS[i+1],p3=TS[Math.min(TS.length-1,i+2)],t=sat((y-p1[0])/(p2[0]-p1[0])),t2=t*t,t3=t2*t;
      const cr=k=>.5*(2*p1[k]+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t2+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t3);return [cr(1),cr(2)];}
    const sqN=y=>2+.55*Math.exp(-sq((y-.27)/.09)),shoulder=y=>.085*Math.exp(-sq((y-.285)/.085));
    const belly=(x,y)=>.034*Math.exp(-sq(x/.21)-sq((y+.13)/.15))+.009*Math.exp(-sq((Math.abs(x)-.13)/.10)-sq((y-.17)/.08));
    function tpt(a,y,sc,off){const [rx,rz]=sec(y),ex=2/sqN(y),c=Math.cos(a),s=Math.sin(a),cx=Math.pow(Math.abs(c),ex);let x=Math.sign(c)*cx*(rx+shoulder(y)*Math.pow(cx,6)),z=Math.sign(s)*Math.pow(Math.abs(s),ex)*rz*(s<0?.93:1);
      const fr=Math.max(0,s);z+=belly(x,y)*fr*fr;return [x*sc+c*off,y,z*sc+s*off];}
    const frontZ=(x,y,sc=1,off=0)=>{const [rx,rz]=sec(y),n=sqN(y),u=Math.min(.999,Math.abs(x)/(rx*sc));return rz*sc*Math.pow(1-Math.pow(u,n),1/n)+belly(x,y)+off;};
    function torsoShell(y0,y1,a0,a1,rows,sides,scFn,c,m,uvK){const pos=[],uv=[],idx=[];
      for(let r=0;r<=rows;r++){const y=y0+(y1-y0)*r/rows;for(let j=0;j<=sides;j++){const a=a0+(a1-a0)*j/sides,[sc,off]=scFn(a,y),p=tpt(a,y,sc,off);pos.push(...p);uv.push(j/sides*(a1-a0)*.30/uvK,y/uvK);
        if(r&&j<sides){const n=r*(sides+1)+j,q=n-sides-1;idx.push(q,n,q+1,q+1,n,n+1);}}}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();b.custom(chest,g,c,undefined,m);}
    // black tee (as in the photo) under an open red-green flannel shirt with rolled sleeves; the shirt hangs open down the front
    torsoShell(-.40,.535,0,TAU2,16,22,()=>[1,0],TEE,cloth,.2);
    {const pts=[];for(let i=0;i<=24;i++){const a=i/24*TAU2;pts.push([Math.cos(a)*.162,.532,Math.sin(a)*.154]);}tube(chest,pts,.012,0x2a2a2e,cloth);}
    const sa=.38,SS=(a,y)=>[1.035+.015*sst(-.1,-.38,y),.004];torsoShell(-.39,.51,Math.PI/2+sa,Math.PI/2+TAU2-sa,16,24,SS,W,plaid,.2);
    for(const s of[-1,1]){const pts=[];for(let i=0;i<=12;i++){const y=.46-i*.0705,p=tpt(Math.PI/2+s*sa,y,1.035+.015*sst(-.1,-.38,y),.008);pts.push(p);}tube(chest,pts,.012,0xd8cfc6,plaid);
      if(s<0)for(let i=0;i<5;i++){const p=pts[2+i*2];T(chest,0xe9e0cc,[p[0]-.012,p[1],p[2]+.012],[.011,.011,.005]);}
      const p=tpt(Math.PI/2+s*(sa+.12),.41,1.05,.01);ell(chest,W,[p[0],p[1],p[2]+.002],[.07,.03,.008],plaid,[.15,s*.45,s*-.95]);}
    {const pts=[];for(let i=0;i<=16;i++){const a=Math.PI/2+sa+.15+(TAU2-2*sa-.3)*i/16;pts.push([Math.cos(a)*.188,.512,Math.sin(a)*.17]);}tube(chest,pts,.015,W,plaid);}
    // neck (rides the chest, its top follows the head)
    // neck: thick, wide at the trapezius, leaning ~15° forward; its top flares into the nape and hides under the beard
    {const NA=32,NVn=12,pos=[],uv=[],idx=[];for(let r=0;r<=NVn;r++){const v=r/NVn,y=.44+.36*v,zc=.075*v-.01,rx=.15-.03*v;
        for(let i=0;i<=NA;i++){const a=i/NA*TAU2,ca=Math.cos(a),sa=Math.sin(a),rz=(.125-.012*v)+(sa<0?.03*sst(.5,.95,v):0);pos.push(ca*rx,y,zc+sa*rz);uv.push(0,0);
          if(r<NVn&&i<NA){const k=r*(NA+1)+i;idx.push(k,k+NA+1,k+1,k+1,k+NA+1,k+NA+2);}}}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);orient(g,6*(NA+1)+8,[0,0,1]);
      const it=b.part(chest,g,SKIN,[0,0,0],[1,1,1],skinM);it.skin=y=>({b:head,w:sst(.58,.72,y)});}
    // trousers, belt, small canteen pouch on the hip
    C(hips,0x9a8d68,[0,.01,0],[.272,.16,.212]);tube(hips,[[0,.06,.205],[0,-.03,.2],[.012,-.1,.17]],.007,PANTS_D,cloth);
    C(hips,LEATHER,[0,.082,0],[.29,.036,.226]);T(hips,0xc9b98e,[0,.082,.226],[.042,.032,.012]);C(hips,LEATHER,[0,.082,.236],[.026,.018,.006]);
    for(const s of[-1,1])C(hips,LEATHER,[s*.12,.082,.207],[.012,.04,.012]);
    C(hips,0x7d6a44,[-.285,-.02,.05],[.06,.075,.065]);C(hips,0x6b5838,[-.285,.035,.054],[.064,.026,.07]);
    // ── Head: ONE smooth sculpted surface (brow ridge, sockets, full cheeks, a round nose grown out of the face, lips, chin) on a
    // face-dense (azimuth, elevation) grid; the eyes, brows, smile and buzz cut are painted on it by the skin shader. The beard +
    // moustache is a shell lifted off the same surface whose edge sinks into the skin, so it melts in without a seam. ──
    // Proportions (head height H = 2R, top → beard tip): eyes at 50 %, brows 42 %, nose bottom 68 %, mouth 78 %, beard tip 100 %;
    // width ≈ 0.78 H, widest at the cheekbones, an oval egg-round skull. The head centre sits above the head bone so a short,
    // thick neck shows between the beard and the collar.
    const R=.25,KX=.78,HY=.012,HS=1;
    const browY=ax=>.17+.02*sst(.08,.3,ax)-.012*sst(.4,.52,ax);
    function hairJS(th,ph){const at=Math.abs(th);let hl=.62+.1*Math.exp(-sq((at-.55)/.2));hl+=(.06-hl)*sst(.8,1.35,at);hl+=(-.3-hl)*sst(1.36,1.48,at);hl+=(.22-hl)*sst(1.58,1.68,at);hl+=(-.62-hl)*sst(1.72,1.98,at);hl+=(-1.3-hl)*sst(2.1,2.6,at);const bk=sst(1.8,2.6,at);
      return Math.min(1,sst(hl-.03-.06*bk,hl+.09+.12*bk,ph)*(.62+.36*sst(.85,1.3,at)*(1-sst(.9,1.3,ph))+.3*sst(1.9,2.6,at)));}
    const G1=(a,b,sa,sb)=>Math.exp(-sq(a/sa)-sq(b/sb));
    function headPt(th,ph,o){
      // broad dome above the eyes (superellipse), oval below; deep skull (front→back ≈ 0.95 H)
      const cp=Math.cos(ph),sp=Math.sin(ph),w=ph>0?Math.pow(Math.max(0,1-Math.pow(sp,2.8)),1/2.8):Math.pow(cp,.6),ct=Math.cos(th);   // broad, blunt U jaw
      const dx=Math.sin(th)*w,dy=sp,dz=ct*w,at=Math.abs(th),qx=th*cp*KX,ax=Math.abs(qx);
      let x=dx*R*KX*(1+.035*Math.exp(-sq((ph+.1)/.3))),y=dy*R,z=dz*R*(ct>0?.94:.96);
      if(ph<0){y*=1-(.5*sst(.2,1.4,at)-.3*sst(1.9,2.8,at))*sst(-.25,-1.1,ph);   // jaw line rises from the chin to the angle under the ear
        if(ct<0)z*=1-.25*sst(-.1,-1.0,ph)*sst(0,-.6,ct);}                         // the skull curves down and in to the nape
      else z*=1-.07*sst(.3,1.0,ph)*Math.max(0,ct);                     // forehead leans back a little
      const fr=sst(-.1,.5,dz);
      let h=.03*G1(at-.32,ph-.2,.28,.07)*fr;                                         // brow ridge
      h-=.024*G1(at-.36,ph,.17,.1)*fr;                                              // soft eye sockets
      h+=.045*G1(at-.62,ph+.15,.26,.15)*fr+.03*G1(at-.5,ph+.36,.26,.18)*fr;         // cheekbones, full cheeks
      h+=.05*G1(th,ph+.08,.08,.2)+.13*G1(th,ph+.285,.135,.09);                      // straight bridge, big round tip
      h+=.045*G1(at-.17,ph+.33,.06,.05)-.02*G1(th,ph+.375,.07,.025);                // wings, under the nose
      h+=.03*G1(th,ph+.48,.22,.07)+.035*G1(th,ph+.67,.17,.045)-.015*G1(th,ph+.61,.15,.02);   // upper lip, full lower lip, mouth
      h+=.11*G1(th,ph+.9,.36,.22);                                                   // chin
      h+=.012*Math.exp(-sq((ph-browY(ax))/.04))*sst(.07,.1,ax)*sst(.53,.48,ax)*fr+.012*hairJS(th,ph);   // brows, buzz cut
      h*=R;let px=x+dx*h,py=y+dy*h,pz=z+dz*h;
      // below the jaw the head surface itself flows into a thick neck (wide at the base, leaning forward) — no ledge at the nape
      if(ph<-.5){const s=sat((-ph-1.0)/(Math.PI/2-1.0)),k=sst(-.55-.62*sst(-.4,.6,ct),-1.42,ph),nx=Math.sin(th)*(.13+.075*Math.pow(s,1.3)),nz=ct*(ct>0?.118:.122)*(1+.22*Math.pow(s,1.3))+.012,ny=-R*(.95+.3*s);
        px+=(nx-px)*k;py+=(ny-py)*k;pz+=(nz-pz)*k;}
      o[0]=px;o[1]=py+HY;o[2]=pz;return o;
    }
    const NU=28,NV=22,NU1=NU+1,NN=NU1*(NV+1);
    const hTh=u=>{const s=2*u-1;return Math.PI*s*(.38+.62*s*s);};
    const PHC=(()=>{const N=256,d=ph=>1+1.5*Math.exp(-sq((ph+.3)/.65)),c=[0];for(let i=1;i<=N;i++)c.push(c[i-1]+d(-Math.PI/2+(i-.5)/N*Math.PI));return c.map(x=>x/c[N]);})();
    const hPh=v=>{let lo=0,hi=PHC.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(PHC[m]<=v)lo=m;else hi=m;}return -Math.PI/2+(lo+(v-PHC[lo])/Math.max(1e-9,PHC[hi]-PHC[lo]))/(PHC.length-1)*Math.PI;};
    // beard: from the nose bottom on the cheeks up to the sideburns, along the jaw, under the chin to the neck
    const BT=[[0,-.39],[.2,-.4],[.35,-.41],[.55,-.37],[.8,-.27],[1.05,-.15],[1.3,-.02],[1.45,.08],[1.7,.12]];
    const beardTop=at=>{let i=0;while(i<BT.length-2&&at>BT[i+1][0])i++;const f=sst(BT[i][0],BT[i+1][0],at);return BT[i][1]+(BT[i+1][1]-BT[i][1])*(.5*f+.5*sat((at-BT[i][0])/(BT[i+1][0]-BT[i][0])));};
    function beardMask(th,ph,grow=0){const at=Math.abs(th),qx=th*Math.cos(ph)*KX,top=beardTop(at)+grow;
      let m=sst(top+.03,top-.1,ph)*Math.max(sst(1.78+grow,1.3+grow*.5,at),sst(-.45,-.8,ph)*sst(1.95,1.55,at))*(1-sst(-1.38,-1.52,ph)*sst(.4,1.3,at));
      const mb=-.545-.8*qx*qx+grow,lb=-.72+2.0*qx*qx-grow;m*=1-sst(mb+.012,mb-.01,ph)*sst(lb-.01,lb+.012,ph)*sst(.25+grow,.22+grow,Math.abs(qx));   // the lips stay free
      return m;}
    const mwJS=(qx,ph)=>sst(-.37,-.41,ph)*sst(-.57-.8*qx*qx,-.53-.8*qx*qx,ph)*(1-sst(.22,.32,Math.abs(qx)));
    const TH=new Float32Array(NN),PH=new Float32Array(NN),HP=[],HUV=[],HC=[],tp=[0,0,0];
    const skinC=new THREE.Color(SKIN),shadeC=new THREE.Color(0xc58c70),pinkC=new THREE.Color(0xf09c86),stubC=new THREE.Color(0x5a4a40),haloC=new THREE.Color(0x8a7468),tc=new THREE.Color();
    for(let j=0;j<=NV;j++){const ph=hPh(j/NV);for(let i=0;i<=NU;i++){const k=j*NU1+i,th=hTh(i/NU),at=Math.abs(th);TH[k]=th;PH[k]=ph;headPt(th,ph,tp);HP.push(tp[0],tp[1],tp[2]);HUV.push(th+10,ph);
      tc.copy(skinC).lerp(shadeC,.45*sst(-.45,-1.0,ph)*(.5+.5*sst(.3,1.2,at)));
      tc.lerp(pinkC,.24*Math.exp(-sq(th/.12)-sq((ph+.28)/.08))+.08*Math.exp(-sq((at-1.6)/.15)-sq((ph+.05)/.15)));
      const bm=beardMask(th,ph),halo=beardMask(th,ph,.035);tc.lerp(haloC,.45*Math.max(0,halo-bm)).lerp(stubC,Math.min(1,bm*1.5)*.92);HC.push(tc.r,tc.g,tc.b);}}
    const HI=[];for(let j=0;j<NV;j++)for(let i=0;i<NU;i++){const k=j*NU1+i;HI.push(k,k+1,k+NU1,k+1,k+NU1+1,k+NU1);}
    const headGeo=new THREE.BufferGeometry();headGeo.setAttribute('position',new THREE.Float32BufferAttribute(HP,3));headGeo.setAttribute('color',new THREE.Float32BufferAttribute(HC,3));
    headGeo.setAttribute('uv',new THREE.Float32BufferAttribute(HUV,2));headGeo.setIndex(HI);orient(headGeo,Math.round(NV*.55)*NU1+NU/2,[0,0,1]);
    {const n=headGeo.attributes.normal;   // seam at the back + the two poles: no creases, no pinches
      for(let j=0;j<=NV;j++){const a=j*NU1,c=a+NU;const x=n.getX(a)+n.getX(c),y=n.getY(a)+n.getY(c),z=n.getZ(a)+n.getZ(c),l=Math.hypot(x,y,z)||1;n.setXYZ(a,x/l,y/l,z/l);n.setXYZ(c,x/l,y/l,z/l);}
      for(let i=0;i<=NU;i++){n.setXYZ(i,0,-1,0);n.setXYZ(NV*NU1+i,0,1,0);}}
    b.part(head,headGeo,W,[0,0,0],[HS,HS,HS],skinM);
    const HN=headGeo.attributes.normal;
    // beard + moustache shell: full, neatly trimmed, a little longer at the chin; strands/greying/edge are drawn by the shader
    {const MK=new Float32Array(NN),map=new Int32Array(NN).fill(-1),pos=[],col=[],uv=[],idx=[];for(let k=0;k<NN;k++)MK[k]=beardMask(TH[k],PH[k]);
      for(let k=0;k<NN;k++){const j0=Math.floor(k/NU1),i0=k%NU1;let near=0;for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){const jj=j0+dj,ii=i0+di;if(jj>=0&&jj<=NV&&ii>=0&&ii<=NU)near=Math.max(near,MK[jj*NU1+ii]);}if(near<=.01)continue;
        const th=TH[k],ph=PH[k],mk=MK[k],qx=th*Math.cos(ph)*KX;
        let t=(.0032+.0018*sst(-.6,-.9,ph)+.003*Math.exp(-sq(qx/.3)-sq((ph+1.0)/.25)))*(1-.55*sst(.7,1.35,Math.abs(th)));
        t+=.004*mwJS(qx,ph)*(1-.4*Math.exp(-sq(qx/.022)));t=mk>.001?t*Math.sqrt(mk):-.003;
        const drop=0*Math.exp(-sq(qx/.2)-sq((ph+.62)/.2))*mk;
        map[k]=pos.length/3;pos.push(HP[k*3]+HN.getX(k)*t,HP[k*3+1]+HN.getY(k)*t-drop,HP[k*3+2]+HN.getZ(k)*t+drop*.25);col.push(mk,mk,mk);uv.push(th+20,ph);}
      for(let j=0;j<NV;j++)for(let i=0;i<NU;i++){const k=j*NU1+i,q=[k,k+1,k+NU1,k+NU1+1].map(v=>map[v]);if(q.some(v=>v<0))continue;idx.push(q[0],q[1],q[2],q[1],q[3],q[2]);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);
      let kf=0,best=-1;for(let k=0;k<NN;k++)if(map[k]>=0&&Math.abs(TH[k])<.06&&Math.abs(PH[k]+.85)<.08&&MK[k]>best){best=MK[k];kf=map[k];}orient(g,kf,[0,-.3,1]);b.part(head,g,W,[0,0,0],[HS,HS,HS],skinM);}
    // ears: a real ear shape (helix rim rolling back, antihelix ridge, deep concha, soft lobe), turned a little forward
    for(const s of[-1,1]){const al=.42,X=new THREE.Vector3(s*Math.cos(al),0,Math.sin(al)),Y=new THREE.Vector3(0,Math.cos(.16),-Math.sin(.16)),Z=new THREE.Vector3().crossVectors(X,Y);if(Z.z<0)Z.negate();Y.crossVectors(Z,X).normalize();
      const c=new THREE.Vector3(s*.19,HY-.032,-.032),NA=22,NR=12,pos=[],col=[],idx=[],cc=new THREE.Color(),inC=new THREE.Color(SKIN_D),p=new THREE.Vector3();
      for(let r=0;r<=NR;r++){const v=r/NR*1.85;for(let i=0;i<=NA;i++){const a=i/NA*TAU2,ca=Math.cos(a),sa=Math.sin(a);
        const R=1.25/Math.hypot(ca/.047,sa/((ca>0?.031:.024)-.004*sa))*(1-.12*sst(-.2,-.9,ca)*sst(-.2,.5,sa));
        let rr,h;if(v<=1){rr=v*R;h=.013-.012*Math.exp(-sq(v/.5))+.0045*Math.exp(-sq((v-.66)/.1))*(ca>-.4?1:.35)+.003*Math.exp(-sq((v-.93)/.06));}
        else{const w=(v-1)/.85,f=w*Math.PI;rr=R*(1+.06*Math.sin(f)-.3*w*w);h=.016+.004*Math.sin(f)-.03*w;}
        h*=1-.55*Math.max(0,sa)*sst(.3,1,v);h+=.012*Math.max(0,-sa)*sst(.2,1,Math.min(v,1));p.copy(c).addScaledVector(X,h).addScaledVector(Y,rr*ca).addScaledVector(Z,rr*sa);pos.push(p.x,p.y,p.z);
        cc.copy(skinC).lerp(inC,.55*sst(.85,.35,v));col.push(cc.r,cc.g,cc.b);
        if(r<NR&&i<NA){const k=r*(NA+1)+i;idx.push(k,k+1,k+NA+1,k+1,k+NA+2,k+NA+1);}}}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Array(pos.length/3*2).fill(0),2));g.setIndex(idx);
      orient(g,Math.round(NR*.25)*(NA+1)+5,[X.x,X.y,X.z]);b.part(head,g,W,[0,0,0],[HS,HS,HS],skinM);}
    // ── Limbs ──
    const legs=[],arms=[];
    for(const side of[-1,1]) {
      const thigh=joint(hips,'father thigh '+side,side*.17,-.14,0),shin=joint(thigh,'father shin '+side,0,-.40,0),foot=joint(shin,'father boot '+side,0,-.34,.01);
      limb(thigh,PANTS,[[.15,.12,.13],[.10,.15,.155],[0,.148,.153],[-.14,.143,.146],[-.30,.126,.128],[-.40,.116,.118],[-.52,.108,.11],[-.62,.106,.108],[-.70,.114,.116]],shin,cloth);
      C(thigh,PANTS_D,[side*.128,-.22,.012],[.032,.078,.072]);C(thigh,PANTS,[side*.136,-.16,.012],[.034,.02,.075]);T(thigh,0xc9b98e,[side*.162,-.165,.012],[.006,.008,.008]);
      C(shin,PANTS_D,[0,-.305,0],[.118,.026,.12]);
      // hiking boots: padded collar, rounded toe cap, lugged sole and cream laces
      C(foot,BOOT,[0,.03,0],[.098,.08,.10]);C(foot,BOOT,[0,-.028,.075],[.106,.078,.18]);C(foot,0x5c3c25,[0,-.036,.2],[.096,.058,.075]);
      C(foot,SOLE,[0,-.083,.08],[.116,.025,.212]);C(foot,0x8a6a48,[0,.09,-.005],[.104,.028,.108]);C(foot,0x4e3220,[0,-.05,-.075],[.1,.05,.06]);
      for(let i=0;i<3;i++)tube(foot,[[-.055,.04-i*.022,.07+i*.038],[0,.05-i*.02,.088+i*.038],[.055,.04-i*.022,.07+i*.038]],.0075,0xe8dcc0,cloth);
      legs.push({side,thigh,shin,foot});
      const clavicle=joint(chest,'father clavicle '+side,side*.21,.29,0),upper=joint(clavicle,'father upper arm '+side,side*.15,.01,0),fore=joint(upper,'father forearm '+side,side*.012,-.33,0),hand=joint(fore,'father hand '+side,0,-.28,0);
      // sleeve: a domed shoulder cap that grows out of the torso, down to the rolled cuff just above the elbow
      limb(upper,W,[[.03,.03,.03],[.015,.068,.068],[-.02,.088,.086],[-.08,.091,.088],[-.16,.089,.087],[-.25,.088,.086]],fore,plaid,[3,2.6]);
      {const g=new THREE.TorusGeometry(.088,.022,10,30);g.rotateX(Math.PI/2);b.custom(upper,g,0xd8c8c0,[0,-.258,0],plaid);}
      limb(upper,SKIN,[[-.24,.088,.086],[-.33,.083,.08],[-.43,.078,.075],[-.52,.072,.068]],fore,skinM);
      limb(fore,SKIN,[[-.10,.078,.073],[-.19,.068,.063],[-.26,.057,.052],[-.31,.053,.048]],hand,skinM);
      // hands: right one a fist around the tool grip (≈ hand-local [0,-.10,.05]); left one open and relaxed (waves, holds the lantern)
      const qa=new THREE.Quaternion(),qb=new THREE.Quaternion(),e3=new THREE.Euler();
      if(side>0){S(hand,SKIN,[0,-.065,.0],[.046,.072,.05]);S(hand,SKIN,[0,-.11,.012],[.044,.05,.05]);
        for(let i=0;i<4;i++){const y=-.072-i*.026,r=.036-.002*i,pts=[];for(let k=0;k<=6;k++){const a=-2.3+k/6*3.0;pts.push([Math.sin(a)*r*side,y-.004*k*(i===3?1:0),.048-Math.cos(a)*r]);}
          tube(hand,pts,.0165-.001*i,SKIN,skinM);S(hand,SKIN,pts[6],[.0165,.0165,.0165]);S(hand,0xf2cdb0,[pts[6][0]*1.05,pts[6][1],pts[6][2]+.006],[.008,.011,.004]);}
        tube(hand,[[-side*.03,-.045,.012],[-side*.04,-.062,.05],[-side*.02,-.07,.085],[side*.012,-.072,.094]],.0175,SKIN,skinM);S(hand,SKIN,[side*.012,-.072,.094],[.0175,.0175,.0175]);}
      else{const ry=-side*.55;qb.setFromAxisAngle(new THREE.Vector3(0,1,0),ry);const P=(x,y,z)=>{const v=new THREE.Vector3(x,y,z).applyQuaternion(qb);return [v.x,v.y,v.z];};
        S(hand,SKIN,P(0,-.068,.004),[.066,.078,.03],eul(qb));S(hand,SKIN,P(-side*.03,-.04,-.002),[.035,.04,.026],eul(qb));
        const FL=[.05,.058,.055,.045];for(let i=0;i<4;i++){const x=(i-1.5)*.03*side*-1,L=FL[i],r=.0165-.0012*Math.abs(i-1.2);
          const a1=.18+.06*i,a2=.55+.08*i;qa.setFromEuler(e3.set(a1,0,(i-1.5)*.06));const q1=qb.clone().multiply(qa);
          const base=new THREE.Vector3(x,-.132,.004),mid=new THREE.Vector3(0,-L*.55,0).applyQuaternion(qa).add(base);
          capsule(hand,SKIN,P(...new THREE.Vector3(0,-L*.27,0).applyQuaternion(qa).add(base).toArray()),r,L*.45,skinM,eul(q1));
          qa.setFromEuler(e3.set(a2,0,(i-1.5)*.06));const q2=qb.clone().multiply(qa);capsule(hand,SKIN,P(...new THREE.Vector3(0,-L*.22,0).applyQuaternion(qa).add(mid).toArray()),r*.95,L*.38,skinM,eul(q2));}
        qa.setFromEuler(e3.set(.35,0,side*.75));capsule(hand,SKIN,P(-side*.058,-.075,.022),.019,.04,skinM,eul(qb.clone().multiply(qa)));
        qa.setFromEuler(e3.set(.6,0,side*.35));capsule(hand,SKIN,P(-side*.074,-.112,.034),.017,.03,skinM,eul(qb.clone().multiply(qa)));}
      arms.push({side,clavicle,upper,fore,hand});
      if(side===1) {
        // The axe lives on its own bone so camp scenes can put it away (scale ~0) without another draw call.
        const axe=joint(hand,'father axe');axe.scale.setScalar(AXE_S);arms.axe=axe;const hand0=hand;{const hand=axe;
        tube(hand,[[0,-.40,.061],[0,-.11,.06],[.035,.20,.052],[.075,.56,.045],[.091,.83,.041]],.035,0xa77543,cloth);
        for(let i=0;i<6;i++)ell(hand,0x624b34,[.008,-.19+i*.034,.060],[.040,.009,.040],cloth);
        ell(hand,0xc6ac70,[.088,.66,.041],[.052,.061,.050],trim);
        const sh=new THREE.Shape(),points=[[-0.027,0.69],[-0.096,0.774],[-0.216,0.834],[-0.282,0.81],[-0.306,0.696],[-0.276,0.618],[-0.174,0.606],[-0.084,0.654],[0.021,0.648],[0.033,0.75]];
        sh.moveTo(-points[0][0],points[0][1]);points.slice(1).forEach(v=>sh.lineTo(-v[0],v[1]));sh.closePath();const blade=new THREE.ExtrudeGeometry(sh,{depth:.05,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.018,bevelThickness:.012});
        b.custom(hand,blade,0xcfd5d6,[.09,0,.086],trim);
        tube(hand,[[.32,.804,.15],[.356,.738,.15],[.344,.648,.15]],.007,0xe1e7d8,trim);
        for(let i=0;i<2;i++)ell(hand,0xc8423a,[.02+i*.012,.30+i*.07,.056],[.04,.016,.04],cloth);
        ell(hand,0xb9d2c7,[.08,.84,.048],[.043,.046,.045],trim);
        }void hand0;
      }
    }
    const out=b.finish();let time=0,stride=0,walkBlend=0,blinkT=1.5+Math.random()*2;
    const gear=fatherGear(out,{root,chest,hips,head,handR:arms.find(a=>a.side>0).hand,handL:arms.find(a=>a.side<0).hand,axe:arms.axe});
    // Continuous Hermite curves carry momentum through the contact pose: no held keyframes.
    // Impact is at .20/.56 seconds; the blade reaches its forward/downward sweep there.
    const keys=[0,.18,.20/.56,.67,1],motion=[[0,-1.00,-.56,-.16,0],[0,-.10,-.30,-.12,0],[0,-.10,.16,.04,0],[0,.03,-.12,-.05,0],[0,.23,-.22,-.07,0],[0,-.08,-.32,-.10,0],[-.18,-1.22,-.22,-.12,-.18],[-.18,-.32,-.64,-.34,-.18],[0,.06,-.08,-.025,0],[0,-.025,.045,.015,0],[0,-.16,-.34,-.15,0],[0,.07,-.12,-.035,0],[0,1,0,.10,0],[0,.12,1,.42,0],[0,.42,-.58,-.23,0],[0,-.055,.105,.045,0],[0,-.018,.036,.016,0],[0,-.012,-.030,-.014,0],[0,-.032,.078,.035,0],[0,.09,-.13,-.06,0],[0,.015,-.025,-.01,0],[0,-.025,.03,.012,0],[0,-.025,.04,.014,0],[0,.015,-.035,-.014,0],[0,-.065,.045,.022,0],[0,.018,-.035,-.016,0],[0,-.10,.14,.05,0],[0,.025,-.07,-.025,0],[0,.045,-.025,-.010,0],[0,-.28,1.25,.65,0],[0,.10,-.16,-.07,0],[0,-.08,.10,.04,0]];
    function pose(a,values){let i=0;while(i<keys.length-2&&a>keys[i+1])i++;const span=keys[i+1]-keys[i],u=sat((a-keys[i])/span),u2=u*u,u3=u2*u;
      const m0=i===0?0:(values[i+1]-values[i-1])/(keys[i+1]-keys[i-1]),m1=i+1===keys.length-1?0:(values[i+2]-values[i])/(keys[i+2]-keys[i]);
      return (2*u3-3*u2+1)*values[i]+(u3-2*u2+u)*m0*span+(-2*u3+3*u2)*values[i+1]+(u3-u2)*m1*span;
    }
    const easy=x=>{x=sat(x);return x*x*(3-2*x);};
    out.update=(dt,state={})=>{
      dt=Math.max(0,Math.min(.1,dt));time+=dt;const speed=Math.max(0,state.speed||0);walkBlend+=(sat(speed/4.4)-walkBlend)*(1-Math.exp(-10*dt));const a=sat(state.attack||0),weight=easy(a/.09)*easy((1-a)/.16),run=walkBlend*(1-weight);stride+=speed*dt*3.1;
      const coil=pose(a,motion[12]),contact=pose(a,motion[13]),yaw=pose(a,motion[14]),lean=pose(a,motion[15]);
      hips.position.set(pose(a,motion[16]),.98+.023*run*Math.cos(stride*2)+pose(a,motion[17]),pose(a,motion[18]));
      hips.rotation.set(0,-.04*run*Math.sin(stride)+pose(a,motion[19]),pose(a,motion[20]));
      waist.rotation.set(lean*.48,yaw*.26,pose(a,motion[21]));
      chest.rotation.set(.013*Math.sin(time*1.7)*(1-weight)+lean*.52,yaw*.74,.023*run*Math.sin(stride)+pose(a,motion[22]));
      head.rotation.set(.018*Math.sin(time*1.1)*(1-weight)-lean*.35,-yaw*.55,pose(a,motion[23]));
      // Weight transfers between planted feet; two-link knee bending keeps boots on the ground.
      const targetY=-.74-(hips.position.y-.98),targetZ=-hips.position.z,reach=Math.min(.7398,Math.hypot(targetY,targetZ)),knee=Math.acos(Math.max(-1,Math.min(1,(reach*reach-.40*.40-.34*.34)/(2*.40*.34))));
      const stance=Math.atan2(-targetZ,-targetY)-Math.atan2(.34*Math.sin(knee),.40+.34*Math.cos(knee));
      for(const leg of legs){const q=stride+(leg.side>0?Math.PI:0);leg.thigh.rotation.set(.46*run*Math.sin(q)+stance*weight,0,leg.side*.018*contact);leg.shin.rotation.x=.56*run*Math.max(0,-Math.cos(q))+knee*weight;leg.foot.rotation.x=-(leg.thigh.rotation.x+leg.shin.rotation.x)*weight+(-.22*leg.thigh.rotation.x-.42*leg.shin.rotation.x)*(1-weight);}
      for(const arm of arms){const right=arm.side>0,gait=-.36*run*Math.sin(stride+(right?0:Math.PI));
        arm.clavicle.rotation.set(right?pose(a,motion[24]):pose(a,motion[25]),right?pose(a,motion[26]):pose(a,motion[27]),arm.side*pose(a,motion[28]));
        arm.upper.rotation.set(gait+pose(a,right?motion[0]:motion[1]),pose(a,right?motion[2]:motion[3]),arm.side*.12+pose(a,right?motion[4]:motion[5]));
        arm.fore.rotation.set(pose(a,right?motion[6]:motion[7]),0,pose(a,right?motion[8]:motion[9]));
        // The wrist keeps the axe upright while lifting, then guides its head through the target.
        arm.hand.rotation.set(right?-(arm.upper.rotation.x+arm.fore.rotation.x+arm.clavicle.rotation.x+lean)+pose(a,motion[29]):pose(a,motion[30]),pose(a,right?motion[10]:motion[11]),right?pose(a,motion[31]):0);
      }
      blinkT-=dt;const bk=blinkT<0?sat(1-Math.abs(blinkT+.07)/.07):0;if(blinkT<-.14)blinkT=2.4+Math.random()*3.2;FZ.fzBlink.value=bk;
      scenePose(dt,state);
      root.updateMatrixWorld(true);
      gear.update(dt);
    };
    // Camp-scene poses (state.pose): blended over the walk/idle pose; the gameplay attack rig is untouched.
    let poseW=0,poseName=null,poseT=0,prevName=null,prevW=0;const armR=arms.find(a=>a.side>0),armL=arms.find(a=>a.side<0);
    const mix=(o,k,v,w)=>{o[k]+=(v-o[k])*w;};
    function scenePose(dt,state){
      const want=state.pose||null,k=dt>0?1-Math.exp(-6.5*dt):1;
      if(want!==poseName){if(poseName&&poseW>.05){prevName=poseName;prevW=poseW;}poseName=want;poseW=0;}
      poseW+=((poseName?1:0)-poseW)*k;prevW-=prevW*k;
      poseT=state.poseT!==undefined?state.poseT:time;
      if(prevName&&prevW>.002)applyPose(prevName,easy(prevW));else prevName=null;
      if(poseName&&poseW>.002)applyPose(poseName,easy(poseW));
    }
    function applyPose(n,w){const t=poseT,R=armR,L=armL;
      const sitting=n==='sit'||n==='sitStick'||n==='sitEat'||n==='sitWave';
      if(sitting){
        mix(hips.position,'y',.56,w);mix(hips.rotation,'x',-.06,w);mix(chest.rotation,'x',.10,w);
        for(const leg of legs){mix(leg.thigh.rotation,'x',-1.50,w);mix(leg.thigh.rotation,'z',leg.side*.10,w);mix(leg.shin.rotation,'x',1.42,w);mix(leg.foot.rotation,'x',.05,w);}
        if(n==='sit'){for(const A of[R,L]){mix(A.upper.rotation,'x',-.45,w);mix(A.upper.rotation,'z',A.side*.10,w);mix(A.fore.rotation,'x',-.55,w);}}
      }
      if(n.startsWith('kneel')){   // one knee on the ground: Dad at Feza's eye level
        mix(hips.position,'y',.60,w);mix(hips.position,'z',-.05,w);mix(hips.rotation,'x',.04,w);mix(waist.rotation,'x',.10,w);
        for(const leg of legs){if(leg.side<0){mix(leg.thigh.rotation,'x',-1.30,w);mix(leg.thigh.rotation,'z',-.10,w);mix(leg.shin.rotation,'x',1.25,w);mix(leg.foot.rotation,'x',.05,w);}
          else{mix(leg.thigh.rotation,'x',.12,w);mix(leg.thigh.rotation,'z',.06,w);mix(leg.shin.rotation,'x',1.62,w);mix(leg.foot.rotation,'x',.25,w);}}
        if(n==='kneel'){for(const A of[R,L]){mix(A.upper.rotation,'x',-.35,w);mix(A.fore.rotation,'x',-.75,w);}}
      }
      if(n==='fish'||n==='fishPull'||n==='kneelFish'||n==='kneelPull'){
        const pull=n==='fishPull'||n==='kneelPull'?1:0,bob=.03*Math.sin(t*1.3);
        mix(R.upper.rotation,'x',-.55-.55*pull+bob,w);mix(R.upper.rotation,'y',0,w);mix(R.upper.rotation,'z',.18,w);mix(R.fore.rotation,'x',-.75-.3*pull,w);mix(R.fore.rotation,'z',0,w);
        mix(L.upper.rotation,'x',-.45-.5*pull,w);mix(L.upper.rotation,'z',.05,w);mix(L.upper.rotation,'y',.2,w);mix(L.fore.rotation,'x',-1.05,w);
        const tilt=-(R.upper.rotation.x+R.fore.rotation.x+R.clavicle.rotation.x)+.95-.55*pull;mix(R.hand.rotation,'x',tilt,w);mix(R.hand.rotation,'y',0,w);mix(R.hand.rotation,'z',0,w);
        mix(chest.rotation,'x',-.10*pull,w);mix(waist.rotation,'x',-.06*pull,w);
      }
      if(n==='sitStick'||n==='stick'){
        mix(R.upper.rotation,'x',-.95,w);mix(R.upper.rotation,'z',.12,w);mix(R.fore.rotation,'x',-.25,w);
        const tilt=-(R.upper.rotation.x+R.fore.rotation.x+R.clavicle.rotation.x)+1.25+.05*Math.sin(t*.9);mix(R.hand.rotation,'x',tilt,w);mix(R.hand.rotation,'z',0,w);
        mix(L.upper.rotation,'x',-.35,w);mix(L.fore.rotation,'x',-.6,w);
      }
      if(n==='sitEat'){const bite=Math.max(0,Math.sin(t*2.2));mix(R.upper.rotation,'x',-.9-.35*bite,w);mix(R.upper.rotation,'z',.25,w);mix(R.fore.rotation,'x',-1.4-.6*bite,w);mix(L.upper.rotation,'x',-.5,w);mix(L.fore.rotation,'x',-.7,w);mix(head.rotation,'x',.05*bite,w);}
      if(n==='whistle'){mix(L.upper.rotation,'x',-1.05,w);mix(L.upper.rotation,'z',-.25,w);mix(L.upper.rotation,'y',-.4,w);mix(L.fore.rotation,'x',-2.0,w);mix(L.fore.rotation,'z',.2,w);
        mix(head.rotation,'x',-.12+.04*Math.sin(t*4),w);mix(head.rotation,'z',.06*Math.sin(t*2),w);mix(hips.rotation,'z',.04*Math.sin(t*3.4),w);
        mix(R.upper.rotation,'x',-.2,w);mix(R.upper.rotation,'z',.35+.08*Math.sin(t*3.4),w);mix(R.fore.rotation,'x',-.3,w);}
      if(n==='dance'||n==='cheer'){const b=Math.sin(t*6.4),c=Math.sin(t*3.2),up=n==='cheer'?1:.5+.5*c;
        mix(hips.position,'y',.95-.05*Math.abs(b),w);mix(hips.rotation,'z',.10*c,w);mix(hips.rotation,'y',.25*Math.sin(t*1.6),w);mix(chest.rotation,'z',-.12*c,w);mix(head.rotation,'z',.14*c,w);
        for(const A of[R,L]){const k=A.side>0?up:(n==='cheer'?1:1-up*.6);mix(A.upper.rotation,'z',A.side*(.5+1.9*k),w);mix(A.upper.rotation,'x',-.2,w);mix(A.fore.rotation,'x',-.25-.5*(1-k),w);mix(A.fore.rotation,'z',A.side*.4*Math.sin(t*6.4+A.side),w);}
        for(const leg of legs){mix(leg.thigh.rotation,'x',-.18*Math.max(0,leg.side*b),w);mix(leg.shin.rotation,'x',.35*Math.max(0,leg.side*b),w);}}
      if(n==='wave'||n==='sitWave'||n==='kneelWave'){mix(L.upper.rotation,'z',-2.15,w);mix(L.upper.rotation,'x',.05,w);mix(L.upper.rotation,'y',0,w);mix(L.fore.rotation,'z',-.75+.38*Math.sin(t*8),w);mix(L.fore.rotation,'x',0,w);mix(L.hand.rotation,'z',.2*Math.sin(t*8-.6),w);}
      if(n==='clap'||n==='kneelClap'){const c=Math.abs(Math.sin(t*5.5));for(const A of[R,L]){mix(A.upper.rotation,'x',-1.15,w);mix(A.upper.rotation,'y',-A.side*.15,w);mix(A.upper.rotation,'z',A.side*(.05+.32*c),w);mix(A.fore.rotation,'x',-.75,w);mix(A.fore.rotation,'z',-A.side*.35,w);}}
      if(n==='point'){mix(L.upper.rotation,'x',-1.9,w);mix(L.upper.rotation,'z',-.45,w);mix(L.fore.rotation,'x',-.12,w);mix(head.rotation,'x',-.2,w);}
      if(n==='lookUp'){mix(head.rotation,'x',-.45,w);mix(chest.rotation,'x',-.1,w);}
      // G5 duygu pozları (Baba konuşmaz: kişiliği jestlerle anlaşılır)
      if(n==='laugh'){const b=Math.abs(Math.sin(t*9));mix(head.rotation,'x',-.35,w);mix(chest.rotation,'x',-.12+.05*b,w);mix(hips.position,'y',.97-.02*b,w);for(const A of[R,L]){mix(A.upper.rotation,'x',-.35,w);mix(A.upper.rotation,'z',A.side*-.12,w);mix(A.fore.rotation,'x',-1.75,w);mix(A.fore.rotation,'z',A.side*.25,w);}mix(chest.rotation,'z',.04*Math.sin(t*9),w);}
      if(n==='thumbs'){mix(R.upper.rotation,'x',-1.15,w);mix(R.upper.rotation,'z',.35,w);mix(R.fore.rotation,'x',-1.0+.12*Math.sin(t*5),w);mix(head.rotation,'z',.1,w);mix(chest.rotation,'y',-.12,w);}
      if(n==='think'){mix(R.upper.rotation,'x',-1.0,w);mix(R.upper.rotation,'z',.15,w);mix(R.fore.rotation,'x',-2.2,w);mix(L.upper.rotation,'x',-.55,w);mix(L.fore.rotation,'x',-1.4,w);mix(head.rotation,'z',.16+.03*Math.sin(t*1.2),w);mix(head.rotation,'x',-.1,w);}
      if(n==='hug'){const o=.5+.5*Math.sin(t*2.0);for(const A of[R,L]){mix(A.upper.rotation,'x',-1.1,w);mix(A.upper.rotation,'z',A.side*(.9-1.15*o),w);mix(A.fore.rotation,'x',-.45-.5*o,w);mix(A.fore.rotation,'z',A.side*-.4*o,w);}mix(chest.rotation,'x',.12,w);mix(head.rotation,'z',.08,w);mix(hips.position,'y',.95,w);}
      if(n==='shrug'){const k=.5+.5*Math.sin(t*2.6);for(const A of[R,L]){mix(A.clavicle.rotation,'z',A.side*-.25*k,w);mix(A.upper.rotation,'z',A.side*.7,w);mix(A.fore.rotation,'x',-1.1,w);}mix(head.rotation,'z',.12*Math.sin(t*1.3),w);}
    }
    out.gear=gear;out.setGear=gear.set;
    const dispose0=out.dispose;out.dispose=()=>{gear.dispose();dispose0();};
    out.update(0);return out;
  }
  // ── Father's trail gear: fishing rod, lantern (with a soft path-light cone), backpack, marshmallow stick ──
  // Plain meshes on his bones, hidden until a zone/scene asks for them (no draw calls while hidden, no extra lights).
  // The axe has its own bone and is folded away (scale ~0) whenever another tool is in his right hand.
  const GEAR_MAT={},AXE_S=.66;   // a small, friendly camp axe (bound at this scale)
  function gearMat(key,make){return GEAR_MAT[key]&&!GEAR_MAT[key].disposed?GEAR_MAT[key]:(GEAR_MAT[key]=make());}
  function radialTexture(){
    if(GEAR_MAT.radial)return GEAR_MAT.radial;
    const cv=document.createElement('canvas');cv.width=cv.height=128;const c=cv.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.62)');g.addColorStop(.7,'rgba(255,255,255,.18)');g.addColorStop(1,'rgba(255,255,255,0)');
    c.fillStyle=g;c.fillRect(0,0,128,128);const t=new THREE.CanvasTexture(cv);if(THREE.SRGBColorSpace)t.colorSpace=THREE.SRGBColorSpace;return (GEAR_MAT.radial=t);
  }
  function fatherGear(out,R){
    const std=(color,o)=>new THREE.MeshStandardMaterial(Object.assign({color,roughness:.75},o||{}));
    const mats=[],geos=[],keep=(m)=>{mats.push(m);return m;},g=x=>{geos.push(x);return x;};
    const mesh=(geo,mat,p,s,r,parent)=>{const m=new THREE.Mesh(g(geo),mat);if(p)m.position.set(...p);if(s)m.scale.set(...s);if(r)m.rotation.set(...r);m.castShadow=true;(parent||R.root).add(m);return m;};
    const wood=keep(std(0x8a5a33,{roughness:.8})),cork=keep(std(0xc9a26d,{roughness:.95})),dark=keep(std(0x3b3f36,{roughness:.5,metalness:.3})),metal=keep(std(0x9aa29a,{roughness:.35,metalness:.6}));
    // Rod: cork grip in the right hand, a tapering blank, reel and a red tip; rodTip marks the line's start.
    const rod=new THREE.Group();rod.name='father fishing rod';rod.position.set(0,-.10,.062);R.handR.add(rod);
    mesh(new THREE.CylinderGeometry(.024,.026,.34,12),cork,[0,.02,0],null,null,rod);
    mesh(new THREE.CylinderGeometry(.007,.017,1.95,10),keep(std(0x4d5f3a,{roughness:.45})),[0,1.16,0],null,null,rod);
    mesh(new THREE.CylinderGeometry(.006,.007,.08,8),keep(std(0xd8473a,{roughness:.4})),[0,2.16,0],null,null,rod);
    mesh(new THREE.CylinderGeometry(.045,.045,.03,16),metal,[0,.11,.06],null,[0,0,Math.PI/2],rod);
    mesh(new THREE.CylinderGeometry(.008,.008,.06,6),dark,[0,.11,.03],null,[Math.PI/2,0,0],rod);
    for(let i=0;i<4;i++)mesh(new THREE.TorusGeometry(.014-i*.002,.003,5,10),metal,[0,.45+i*.42,.016],null,null,rod);
    const rodTip=new THREE.Object3D();rodTip.position.set(0,2.2,0);rod.add(rodTip);
    // Marshmallow stick (gece): a peeled branch with a fluffy marshmallow that toasts.
    const stick=new THREE.Group();stick.name='father marshmallow stick';stick.position.set(0,-.10,.062);R.handR.add(stick);
    mesh(new THREE.CylinderGeometry(.009,.014,1.05,8),wood,[0,.42,0],null,null,stick);
    const marshMat=keep(std(0xfff7ec,{roughness:.9,emissive:0x000000}));
    mesh(new THREE.CylinderGeometry(.045,.045,.07,14),marshMat,[0,.96,0],null,null,stick);
    // Lantern: hangs from his left hand and always stays upright (pivot counter-rotated after posing).
    const lantern=new THREE.Group();lantern.name='father lantern';lantern.position.set(0,-.15,.04);R.handL.add(lantern);
    const glassMat=keep(new THREE.MeshStandardMaterial({color:0xffe2a0,emissive:0xffb347,emissiveIntensity:1.6,roughness:.2,transparent:true,opacity:.92}));
    mesh(new THREE.TorusGeometry(.055,.007,6,16,Math.PI),dark,[0,-.02,0],null,null,lantern);
    mesh(new THREE.ConeGeometry(.075,.06,12),dark,[0,-.09,0],null,null,lantern);
    mesh(new THREE.CylinderGeometry(.055,.055,.13,14),glassMat,[0,-.185,0],null,null,lantern);
    mesh(new THREE.SphereGeometry(.028,10,8),keep(new THREE.MeshBasicMaterial({color:0xfff2b8})),[0,-.185,0],null,null,lantern);
    for(let i=0;i<4;i++){const a=i/4*Math.PI*2+.4;mesh(new THREE.CylinderGeometry(.006,.006,.14,5),dark,[Math.sin(a)*.058,-.185,Math.cos(a)*.058],null,null,lantern);}
    mesh(new THREE.CylinderGeometry(.07,.075,.025,14),dark,[0,-.26,0],null,null,lantern);
    // Path light: a soft additive beam + a warm pool on the ground ahead (no light source, no shader change).
    const beam=new THREE.Group();beam.name='father lantern path light';R.root.add(beam);
    const pool=new THREE.Mesh(g(new THREE.CircleGeometry(1,40)),keep(new THREE.MeshBasicMaterial({map:radialTexture(),color:0xffc77a,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false,fog:false})));
    pool.rotation.x=-Math.PI/2;pool.position.set(-.15,.035,2.0);pool.scale.set(1.35,1.75,1);pool.renderOrder=2;beam.add(pool);
    const coneGeo=new THREE.ConeGeometry(1,1,28,6,true);coneGeo.translate(0,-.5,0);{const p=coneGeo.attributes.position,col=[];for(let i=0;i<p.count;i++){const k=Math.pow(Math.max(0,1+p.getY(i)),1.1)*(1-.0*p.getY(i));col.push(k,k*.82,k*.55);}coneGeo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));}
    const cone=new THREE.Mesh(g(coneGeo),keep(new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.16,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false})));
    cone.position.set(-.33,.82,.25);cone.scale.set(1.05,2.3,.9);cone.lookAt(new THREE.Vector3(-.2,0,2.1));cone.rotateX(Math.PI/2);cone.renderOrder=2;beam.add(cone);
    // Backpack: olive canvas pack with a rolled red blanket and a little tin cup.
    const pack=new THREE.Group();pack.name='father backpack';R.chest.add(pack);
    const canvas=keep(std(0x6f7a43,{roughness:.95})),flap=keep(std(0x58612f,{roughness:.95})),blanket=keep(std(0xb4553f,{roughness:.95}));
    mesh(new THREE.SphereGeometry(1,20,14),canvas,[0,.16,-.37],[.25,.29,.13],null,pack);
    mesh(new THREE.SphereGeometry(1,18,10),flap,[0,.36,-.36],[.23,.09,.135],null,pack);
    mesh(new THREE.SphereGeometry(1,14,10),flap,[0,.06,-.49],[.14,.11,.05],null,pack);
    mesh(new THREE.CylinderGeometry(.075,.075,.56,16),blanket,[0,.47,-.33],null,[0,0,Math.PI/2],pack);
    for(const s of[-1,1]){mesh(new THREE.TorusGeometry(.076,.008,6,16),flap,[s*.17,.47,-.33],null,[0,Math.PI/2,0],pack);mesh(new THREE.SphereGeometry(1,12,8),canvas,[s*.25,.12,-.36],[.05,.12,.08],null,pack);}
    mesh(new THREE.CylinderGeometry(.04,.035,.07,12),metal,[.27,.0,-.36],null,null,pack);
    // shoulder straps over the vest, with a chest clip
    for(const s of[-1,1]){const pts=[[s*.15,.42,-.24],[s*.18,.53,-.02],[s*.165,.43,.24],[s*.16,.2,.285],[s*.165,-.02,.285]].map(p=>new THREE.Vector3(...p));
      const sg=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),24,.024,6,false);sg.scale(1,1,.55);mesh(sg,flap,null,null,null,pack);mesh(new THREE.BoxGeometry(.05,.03,.012),metal,[s*.163,.05,.292],null,null,pack);}
    mesh(new THREE.BoxGeometry(.3,.02,.01),flap,[0,.24,.29],null,null,pack);
    // A second, packed-away rod rides diagonally on the backpack while walking by the creek.
    const packRod=new THREE.Group();packRod.name='father packed rod';packRod.position.set(.16,.05,-.44);packRod.rotation.set(-.12,0,.42);pack.add(packRod);
    mesh(new THREE.CylinderGeometry(.006,.014,1.25,8),keep(std(0x4d5f3a,{roughness:.45})),[0,.45,0],null,null,packRod);
    mesh(new THREE.CylinderGeometry(.02,.022,.22,10),cork,[0,-.2,0],null,null,packRod);
    mesh(new THREE.CylinderGeometry(.035,.035,.025,14),metal,[0,-.06,.035],null,[0,0,Math.PI/2],packRod);
    const all={rod,stick,lantern,beam,pack,packRod};let tool='axe',packOn=false,beamOn=false,lanternOn=false,rodOnPack=false,t=0,swing=0,lastX=null,lastZ=null;
    const _q=new THREE.Quaternion(),_r=new THREE.Quaternion(),_p=new THREE.Vector3();
    // set({tool:'axe'|'olta'|'cubuk'|'fener'|'none', backpack, light (path light + lantern), lantern, packRod})
    function set(o){o=o||{};if(o.tool!==undefined)tool=o.tool||'none';if(o.backpack!==undefined)packOn=!!o.backpack;if(o.light!==undefined)beamOn=!!o.light;if(o.lantern!==undefined)lanternOn=!!o.lantern;if(o.packRod!==undefined)rodOnPack=!!o.packRod;
      rod.visible=tool==='olta';stick.visible=tool==='cubuk';lantern.visible=tool==='fener'||beamOn||lanternOn;pack.visible=packOn;beam.visible=beamOn;packRod.visible=rodOnPack&&tool!=='olta';
      R.axe.scale.setScalar(tool==='axe'?AXE_S:1e-4);}
    set({tool:'axe',backpack:false,light:false});
    function update(dt){t+=dt;
      if(lantern.visible){R.root.getWorldQuaternion(_r);R.handL.getWorldQuaternion(_q);_q.invert().multiply(_r);lantern.quaternion.copy(_q);
        R.root.getWorldPosition(_p);const v=lastX===null||dt<=0?0:Math.hypot(_p.x-lastX,_p.z-lastZ)/dt;lastX=_p.x;lastZ=_p.z;swing+=(Math.min(1,v/4)-swing)*(1-Math.exp(-4*dt));
        lantern.rotateX(.10*swing*Math.sin(t*7.4));lantern.rotateZ(.05*Math.sin(t*1.7));lantern.updateMatrixWorld(true);
        glassMat.emissiveIntensity=1.5+.18*Math.sin(t*13)+.1*Math.sin(t*7.3);}
      if(beam.visible){const f=.94+.04*Math.sin(t*9.1)+.02*Math.sin(t*3.3);pool.material.opacity=.52*f;cone.material.opacity=.15*f;}}
    function toast(k){k=sat(k);marshMat.color.setRGB(1-.18*k,.97-.40*k,.93-.62*k);}
    function dispose(){for(const o of Object.values(all))if(o.parent)o.parent.remove(o);geos.forEach(x=>x.dispose());mats.forEach(m=>m.dispose());}
    return {set,update,rodTip,toast,parts:all,get tool(){return tool;},get state(){return {tool,backpack:packOn,light:beamOn,lantern:lanternOn,packRod:rodOnPack};},dispose};
  }
  const model = () => { const m = father(); try { m.setGear({ tool: 'none' }); } catch (e) { /* araç yok */ } return m; };   // Baba'nın elinde balta yok (dost, zarar vermez)
  return {father, builder, model};
})();

/* ==== 04_hala.js ==== */
/* ── Aytuğ Hala: model + canlı animasyon + yapay zekâ yardımcı ──
   Genel ad: HALA (kancalar: src/SPEC.md › "Dev Ev API" › HALA).
   Model: Feza ile aynı teknik — tek iskelet (16 kemik) + üç SkinnedMesh (ten, polar ceket, tayt+terlik); yüz (göz, kirpik,
   kaş, ağız, allık) ten gölgelendiricisinde baş koordinatından çizilir (her yakınlıkta keskin, ek çizim yok). Saç başa bağlı
   ayrı ağlar: omuza dökülen gür, sıkı kıvırcık bukleli saç (bukle tümsekli başlık + yaylı burgu bukleler, ikincil hareket),
   siyah desenli bandana (arkada düğüm) ve başın tepesinde güneş gözlüğü.
   Polar ceket: koddan üretilen tüylü kumaş dokusu (renk + normal), fermuar, dik yaka, manşet ve etek ribanaları, kalp arması.
   Davranış: Feza'yı yanında ve hafif arkasında takip, Pasta Topu, sarılma (can), kaldırma, Polar Kalkan, yol gösterme,
   alkış/övgü, Takım Hamlesi (el ele zıplama), dans, havaya atıp tutma (HALA.boost). Hala hasar almaz. */
'use strict';
const HALA = (() => {
  // ── yardımcılar ──
  const GS = (a, b) => G.sphere(Math.max(6, Math.round(a * 0.55)), b ? Math.max(4, Math.round(b * 0.55)) : undefined);   // üçgen bütçesi: yarı çözünürlük
  const GT = (a, b, n) => G.torus(a, b, Math.max(8, Math.round(n * 0.5)));
  const sq = x => x * x;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeIO = t => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const bump = (t, a, b, c, d) => sstep(a, b, t) * (1 - sstep(c, d, t));   // 0 → 1 (a..b) … 1 → 0 (c..d)
  const keep = o => { o.userData.keep = true; return o; };
  const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const V2 = (x, y = x) => new THREE.Vector2(x, y);
  const pick = a => a[(Math.random() * a.length) | 0];
  function stencil(m) {   // Feza'nın x-ışını silueti Hala'nın üstüne çizilmesin
    m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.AlwaysStencilFunc;
    m.stencilZPass = THREE.ReplaceStencilOp; m.stencilFail = THREE.KeepStencilOp; m.stencilZFail = THREE.KeepStencilOp;
    return m;
  }

  // ── geometri yapıcılar (04_feza.js ile aynı yöntem) ──
  function paramGeo(fn, nu, nv, ctr, wrapU) {
    const n1 = nu + 1, nV = n1 * (nv + 1);
    const pos = new Float32Array(nV * 3), nor = new Float32Array(nV * 3), uv = new Float32Array(nV * 2);
    const p = v3(), a = v3(), b = v3(), c = v3(), d = v3(), n = v3(), e = 1e-3;
    for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
      const u = i / nu, v = j / nv;
      fn(u, v, p);
      fn(wrapU ? u + e : Math.min(1, u + e), v, a); fn(wrapU ? u - e : Math.max(0, u - e), v, b); a.sub(b);
      fn(u, Math.min(1, v + e), c); fn(u, Math.max(0, v - e), d); c.sub(d);
      n.crossVectors(a, c);
      if (n.lengthSq() < 1e-14) n.copy(p).sub(ctr);
      n.normalize();
      if (n.dot(d.copy(p).sub(ctr)) < 0) n.negate();
      pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z;
      nor[k * 3] = n.x; nor[k * 3 + 1] = n.y; nor[k * 3 + 2] = n.z;
      uv[k * 2] = u; uv[k * 2 + 1] = v;
    }
    const idx = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * n1 + i; idx.push(q, q + 1, q + n1 + 1, q, q + n1 + 1, q + n1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    fixWinding(g);
    return g;
  }
  function fixWinding(g) {
    const I = g.index.array, P = g.attributes.position, N = g.attributes.normal, a = v3(), b = v3(), c = v3(), n = v3();
    let s = 0;
    for (let t = 0; t < I.length; t += 3 * Math.max(1, (I.length / 3 / 60) | 0)) {
      a.fromBufferAttribute(P, I[t]); b.fromBufferAttribute(P, I[t + 1]).sub(a); c.fromBufferAttribute(P, I[t + 2]).sub(a);
      n.crossVectors(b, c); if (n.lengthSq() < 1e-16) continue;
      a.fromBufferAttribute(N, I[t]); s += n.dot(a) > 0 ? 1 : -1;
    }
    if (s < 0) for (let t = 0; t < I.length; t += 3) { const x = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = x; }
  }
  function lathe(prof, seg, cx, cz, sx, sz, tile) {
    const pts = prof.map(p => V2(p[0], p[1]));
    const g = new THREE.LatheGeometry(pts, seg, Math.PI, TAU);
    g.applyMatrix4(new THREE.Matrix4().makeScale(sx, 1, sz));
    g.translate(cx, 0, cz);
    if (tile) {
      const uv = g.attributes.uv, n = pts.length, L = [0];
      let rMax = 0;
      for (let j = 0; j < n; j++) { rMax = Math.max(rMax, pts[j].x); if (j) L[j] = L[j - 1] + pts[j].distanceTo(pts[j - 1]); }
      const C = TAU * rMax * (sx + sz) / 2;
      for (let i = 0; i <= seg; i++) for (let j = 0; j < n; j++) uv.setXY(i * n + j, i / seg * C / tile, L[j] / tile);
    }
    return g;
  }
  // Eliptik kesiti P[i] noktaları boyunca süpür (U[i] yukarı yönler). wf/tf(t): yarı genişlik/kalınlık.
  function sweep(P, U, wf, tf, M, flat, colf, flexf) {
    const N = P.length - 1, nv = (N + 1) * (M + 1);
    const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3), fl = new Float32Array(nv);
    const T = v3(), Nn = v3(), B = v3(), q = v3(), c = new THREE.Color();
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      T.subVectors(P[Math.min(N, i + 1)], P[Math.max(0, i - 1)]).normalize();
      Nn.copy(U[i]).addScaledVector(T, -U[i].dot(T)).normalize();
      B.crossVectors(T, Nn).normalize();
      const w = wf(t), th = tf(t), f = flexf ? flexf(t) : 0;
      colf(t, c);
      for (let k = 0; k <= M; k++) {
        const a = k / M * TAU, ca = Math.cos(a), sa = Math.sin(a), o = i * (M + 1) + k;
        q.copy(P[i]).addScaledVector(B, ca * w).addScaledVector(Nn, sa < 0 ? sa * th * flat : sa * th);
        pos[o * 3] = q.x; pos[o * 3 + 1] = q.y; pos[o * 3 + 2] = q.z;
        uv[o * 2] = k / M; uv[o * 2 + 1] = t * 4;
        col[o * 3] = c.r; col[o * 3 + 1] = c.g; col[o * 3 + 2] = c.b;
        fl[o] = f;
      }
    }
    const idx = [];
    for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const a = i * (M + 1) + k, b = a + M + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aFlex', new THREE.BufferAttribute(fl, 1));
    g.setIndex(idx);
    g.computeVertexNormals();
    const k4 = Math.round(M / 4), mi = Math.floor(N / 2), mid = mi * (M + 1), nA = g.attributes.normal;
    T.subVectors(P[Math.min(N, mi + 1)], P[Math.max(0, mi - 1)]).normalize();
    Nn.copy(U[mi]).addScaledVector(T, -U[mi].dot(T)).normalize();
    if (q.fromBufferAttribute(nA, mid + k4).dot(Nn) < 0) {
      const I = g.index.array; for (let t = 0; t < I.length; t += 3) { const x = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = x; }
      g.computeVertexNormals();
    }
    return g;
  }
  const curvePts = (pts, N) => new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(N);
  // ortak öznitelik takımına getir (renk / aFlex yoksa ekle) ve birleştir
  function withAttrs(g, color, flex) {
    const n = g.attributes.position.count;
    if (!g.attributes.color) {
      const c = new Float32Array(n * 3), cc = new THREE.Color(), P = g.attributes.position;
      for (let i = 0; i < n; i++) { const k = typeof color === 'function' ? color(P.getX(i), P.getY(i), P.getZ(i), cc) : cc.set(color ?? 0xffffff); c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (!g.attributes.aFlex) {
      const f = new Float32Array(n), P = g.attributes.position;
      if (flex) for (let i = 0; i < n; i++) f[i] = typeof flex === 'function' ? flex(P.getX(i), P.getY(i), P.getZ(i)) : flex;
      g.setAttribute('aFlex', new THREE.BufferAttribute(f, 1));
    }
    if (!g.index) { const I = new Uint32Array(n); for (let i = 0; i < n; i++) I[i] = i; g.setIndex(new THREE.BufferAttribute(I, 1)); }
    return g;
  }
  function concat(geos) {
    const names = ['position', 'normal', 'uv', 'color', 'aFlex'];
    let nv = 0, ni = 0;
    for (const g of geos) { nv += g.attributes.position.count; ni += g.index.count; }
    const out = new THREE.BufferGeometry(), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    for (const n of names) {
      const s = geos[0].attributes[n].itemSize, arr = new Float32Array(nv * s);
      let vo = 0;
      for (const g of geos) { const a = g.attributes[n]; for (let i = 0; i < a.count * s; i++) arr[vo * s + i] = a.array[i]; vo += g.attributes.position.count; }
      out.setAttribute(n, new THREE.BufferAttribute(arr, s));
    }
    let vo = 0, io = 0;
    for (const g of geos) { const I = g.index.array; for (let i = 0; i < I.length; i++) idx[io + i] = I[i] + vo; io += I.length; vo += g.attributes.position.count; }
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    out.computeBoundingSphere();
    return keep(out);
  }
  // Kemik ağırlıklı birleştirme. part: {geo, bone} ya da {geo, w(x,y,z) → [kemik0, kemik1, ağırlık1]}, color hex|fn, flex fn
  function mergeSkinned(parts, withFace) {
    let nv = 0, ni = 0;
    for (const p of parts) { nv += p.geo.attributes.position.count; ni += p.geo.index ? p.geo.index.count : p.geo.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3), fl = new Float32Array(nv);
    const si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), face = withFace ? new Float32Array(nv * 2).fill(-10) : null;
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0;
    const cc = new THREE.Color();
    for (const p of parts) {
      const g = p.geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, F = g.attributes.aFace, C = g.attributes.color;
      const cfn = typeof p.color === 'function' ? p.color : null, cfix = cfn ? null : new THREE.Color(p.color ?? 0xffffff);
      for (let i = 0; i < P.count; i++) {
        const o = vo + i, x = P.getX(i), y = P.getY(i), z = P.getZ(i);
        pos[o * 3] = x; pos[o * 3 + 1] = RY(y); pos[o * 3 + 2] = z;
        const sy = RYs(y), nx = N.getX(i), ny = N.getY(i) / sy, nz = N.getZ(i), nl = Math.hypot(nx, ny, nz) || 1;
        nor[o * 3] = nx / nl; nor[o * 3 + 1] = ny / nl; nor[o * 3 + 2] = nz / nl;
        if (U) { uv[o * 2] = U.getX(i); uv[o * 2 + 1] = U.getY(i); }
        const c = cfn ? cfn(x, y, z, cc) : C ? cc.setRGB(C.getX(i), C.getY(i), C.getZ(i)).multiply(cfix) : cfix;
        col[o * 3] = c.r; col[o * 3 + 1] = c.g; col[o * 3 + 2] = c.b;
        fl[o] = p.flex ? p.flex(x, y, z) : 0;
        if (p.w) { const w = p.w(x, y, z); si[o * 4] = w[0]; si[o * 4 + 1] = w[1]; sw[o * 4] = 1 - w[2]; sw[o * 4 + 1] = w[2]; }
        else { si[o * 4] = p.bone; sw[o * 4] = 1; }
        if (face && F) { face[o * 2] = F.getX(i); face[o * 2 + 1] = F.getY(i); }
      }
      if (g.index) { const I = g.index.array; for (let i = 0; i < I.length; i++) idx[io + i] = I[i] + vo; io += I.length; }
      else { for (let i = 0; i < P.count; i++) idx[io + i] = vo + i; io += P.count; }
      vo += P.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.setAttribute('aFlex', new THREE.BufferAttribute(fl, 1));
    out.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    out.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    if (face) out.setAttribute('aFace', new THREE.BufferAttribute(face, 2));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    out.computeBoundingSphere();
    return keep(out);
  }
  const kitGeo = f => { const k = new Kit(); f(k); return k.build(); };
  // Boy oranı: modeller "uzun" ölçülerle kurulur, sonra bacak ve gövde kısaltılır (daha sevimli, baş görece büyük).
  // Ağırlık/renk işlevleri hep ÖZGÜN y'yi görür; konumlar ve kemikler RY ile eşlenir.
  const RY = y => (y <= 0.08 ? y : y <= 0.98 ? 0.08 + (y - 0.08) * 0.9 : y <= 1.5 ? 0.89 + (y - 0.98) * 0.92 : 1.3684 + (y - 1.5));
  const RYs = y => (y <= 0.08 ? 1 : y <= 0.98 ? 0.9 : y <= 1.5 ? 0.92 : 1);
  const qAlign = (from, to) => new THREE.Quaternion().setFromUnitVectors(from, to.clone().normalize());

  // ── Baş (baş kemiği uzayı; kemik boyun dibinde, bağlama pozunda dünya y = HB) ──
  const HB = 1.50, HC = v3(0, 0.215, 0.012);
  function headSurf(th, ph, o) {
    const cp = Math.cos(ph), dx = Math.sin(th) * cp, dy = Math.sin(ph), dz = Math.cos(th) * cp;
    let x = dx * 0.163, y = dy * lerp(0.172, 0.2, sstep(-0.3, 0.3, dy)), z = dz * lerp(0.19, 0.196, sstep(-0.3, 0.3, dz));
    const jaw = sstep(-0.1, 1.35, -ph);                                 // zarif, yumuşak U çene
    x *= 1 - 0.38 * jaw * jaw - 0.06 * jaw; z *= 1 - 0.12 * jaw * jaw;
    z *= 1 + 0.06 * sstep(0.1, -0.7, dz) * sstep(-0.4, 0.3, dy);        // yuvarlak kafa arkası
    const at = Math.abs(th), front = sstep(-0.1, 0.45, dz);
    let b = 0.011 * Math.exp(-sq((at - 0.5) / 0.28) - sq((ph + 0.2) / 0.2)) * front;     // elma yanaklar
    b += 0.005 * Math.exp(-sq((at - 0.75) / 0.25) - sq((ph + 0.02) / 0.12)) * front;    // elmacık kemiği
    b += 0.021 * Math.exp(-sq(th / 0.072) - sq((ph + 0.19) / 0.062));                  // burun ucu
    b += 0.009 * Math.exp(-sq(th / 0.048) - sq((ph + 0.07) / 0.1));                    // burun kemeri
    b += 0.006 * Math.exp(-sq((at - 0.075) / 0.035) - sq((ph + 0.215) / 0.035));        // burun kanatları
    b += 0.0045 * Math.exp(-sq(th / 0.13) - sq((ph + 0.43) / 0.05));                   // dudaklar
    b += 0.006 * Math.exp(-sq(th / 0.17) - sq((ph + 0.76) / 0.13));                    // çene ucu
    b -= 0.004 * Math.exp(-sq((at - 0.27) / 0.12) - sq((ph - 0.0) / 0.08)) * front;    // göz çukuru (hafif)
    o.set(HC.x + x + dx * b, HC.y + y + dy * b, HC.z + z + dz * b);
    return o;
  }
  const _ha = v3(), _hb = v3(), _hc = v3(), _hd = v3();
  function headNormal(th, ph, o) {
    const e = 1e-3;
    headSurf(th + e, ph, _ha); headSurf(th - e, ph, _hb); _ha.sub(_hb);
    headSurf(th, Math.min(ph + e, 1.5707), _hc); headSurf(th, Math.max(ph - e, -1.5707), _hd); _hc.sub(_hd);
    o.crossVectors(_ha, _hc);
    if (o.lengthSq() < 1e-12) { headSurf(th, ph, o); o.sub(HC); }
    return o.normalize();
  }
  const headTh = u => { const s = 2 * u - 1; return Math.PI * s * (0.36 + 0.64 * s * s); };   // yüzde sık, arkada seyrek
  const PH_CDF = (() => {
    const N = 256, d = ph => 1 + 1.6 * Math.exp(-sq((ph + 0.2) / 0.55)), c = [0];
    for (let i = 1; i <= N; i++) c.push(c[i - 1] + d(-Math.PI / 2 + (i - 0.5) / N * Math.PI));
    return c.map(x => x / c[N]);
  })();
  function headPh(v) {
    v = clamp(v, 0, 1);
    let lo = 0, hi = PH_CDF.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (PH_CDF[m] <= v) lo = m; else hi = m; }
    const f = (v - PH_CDF[lo]) / Math.max(1e-9, PH_CDF[hi] - PH_CDF[lo]);
    return -Math.PI / 2 + (lo + f) / (PH_CDF.length - 1) * Math.PI;
  }
  function headGeo() {
    const NU = 30, NV = 22, ctr = v3(0, HB + HC.y, HC.z);
    const g = paramGeo((u, v, o) => { headSurf(headTh(u), headPh(v), o); o.y += HB; }, NU, NV, ctr, true);
    const f = new Float32Array((NU + 1) * (NV + 1) * 2);
    const col = new Float32Array((NU + 1) * (NV + 1) * 3);
    for (let j = 0, k = 0; j <= NV; j++) for (let i = 0; i <= NU; i++, k++) {
      const th = headTh(i / NU), ph = headPh(j / NV), at = Math.abs(th);
      f[k * 2] = th; f[k * 2 + 1] = ph;
      // yumuşak gölgeler: çene altı, kulak çevresi ve saç dibi biraz koyu/sıcak, burun ucu ve yanaklar hafif pembe
      let r = 1, gg = 1, b = 1;
      const under = sstep(-0.55, -1.15, ph) * (0.6 + 0.4 * sstep(0.4, 1.2, at)), side = Math.exp(-sq((at - 1.6) / 0.35) - sq((ph + 0.1) / 0.45));
      const k1 = 0.16 * under + 0.08 * side; r -= k1 * 0.7; gg -= k1 * 1.05; b -= k1 * 1.0;
      const nose = Math.exp(-sq(th / 0.07) - sq((ph + 0.2) / 0.06)); gg -= 0.05 * nose; b -= 0.04 * nose;
      col[k * 3] = r; col[k * 3 + 1] = gg; col[k * 3 + 2] = b;
    }
    g.setAttribute('aFace', new THREE.BufferAttribute(f, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }
  const EAR = { th: 1.6, ph: 0.0 };
  function earGeo(s) {
    const th = s * EAR.th, p = headSurf(th, EAR.ph, v3()), n = headNormal(th, EAR.ph, v3());
    const X = n.clone(), Y = v3(0, 1, 0).addScaledVector(X, -X.y).normalize().applyAxisAngle(X, -0.18 * s), Z = v3().crossVectors(X, Y);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    const c = p.clone().addScaledVector(n, 0.003); c.y += HB;
    const o = c.clone().addScaledVector(X, 0.006), inner = new THREE.Color(0xe4a08a), outer = new THREE.Color(0xf3c6ae), tmp = new THREE.Color(), w = v3();
    const col = (x, y, z) => { w.set(x, y, z).sub(o); return tmp.copy(inner).lerp(outer, sstep(0.006, 0.017, Math.hypot(w.dot(Y), w.dot(Z) * 1.3))); };
    return kitGeo(k => {
      k.add(GS(12, 8), col, [c.x, c.y, c.z], q, [0.006, 0.026, 0.016]);
      k.push([o.x, o.y, o.z], q).add(GT(TAU, 0.34, 18), 0xf3c6ae, [0, 0.002, 0], [0, Math.PI / 2, 0], [0.012, 0.019, 0.0135]).pop();
      k.add(GS(10, 8), 0xf0bea6, [c.x + X.x * 0.003, c.y - 0.021, c.z + X.z * 0.003], q, [0.0065, 0.0095, 0.008]);   // kulak memesi
    });
  }

  // ── Saç (gerçek Aytuğ Hala'nın fotoğrafındaki gibi): omuza dökülen gür, sıkı kıvırcık bukleler, siyah desenli bandana,
  //    bandananın üstünde, başın tepesinde güneş gözlüğü ──
  // Hacim: başı saran tek bir "başlık" yüzeyi (azimut a: 0 ön, ±π arka — headSurf'ün th'si; yükselim φ, HC'den). Üstte kafa + kalınlık,
  // altta dikey dökülüp uca doğru kabaran perde. Yüzeye yüzlerce yuvarlak bukle tümseği (hafif sarmal oluklu) oyulur; tepeler açık
  // kestane, aralar koyu → kıvırcık doku ışıkta parlar. Alt kenarda ve yüzün iki yanında yaylı burgu bukleler (aFlex uca doğru artar:
  // yürürken/koşarken zıplar). Hepsi tek ağ = tek çizim; bandana (+ düğüm, uçlar) ve gözlük ayrı birer küçük ağ.
  const dirOf = (th, ph) => v3(Math.sin(th) * Math.cos(ph), Math.sin(ph), Math.cos(th) * Math.cos(ph));
  const _sa = v3(), _sn = v3(), _sb = v3();
  function surfAt(d, lift, o) {
    const th = Math.atan2(d.x, d.z), ph = Math.asin(clamp(d.y, -1, 1));
    headSurf(th, ph, o); headNormal(th, ph, _sn);
    return o.addScaledVector(_sn, lift);
  }
  const HAIR_CRE = new THREE.Color(0x160a05), HAIR_MID = new THREE.Color(0x371c12), HAIR_CR = new THREE.Color(0x63361f), HAIR_AUB = new THREE.Color(0x8c4626);
  const headR = (a, ph) => headSurf(a, ph, _sb).sub(HC).length();
  const sideOf = a => Math.abs(a) / Math.PI;    // 0 ön … 1 arka
  // bandana orta çizgisi (yükselim, radyan) ve yarı genişliği: alından geçer, kulakların üstünden arkaya iner
  const bandPh = a => { const s = sideOf(a); return lerp(0.5, 0.34, sstep(0.0, 0.5, s)) - 0.3 * sstep(0.5, 1.0, s); };
  const bandW = a => lerp(0.13, 0.085, sstep(0.25, 1.0, sideOf(a)));
  const smax = (a, b, k) => { const h = clamp(0.5 + 0.5 * (a - b) / k, 0, 1); return lerp(b, a, h) + k * h * (1 - h); };
  function hoodR(a, ph) {
    const s = sideOf(a), fr = 1 - sstep(0.17, 0.32, s);
    let T = lerp(0.036, lerp(0.085, 0.095, sstep(0.5, 1, s)), sstep(0.12, 0.5, s)) * (0.62 + 0.38 * Math.cos(ph));
    T *= lerp(1, 0.1 + 0.9 * sstep(bandPh(a) + bandW(a) * 0.5, bandPh(a) + bandW(a) + 0.2, ph), fr);   // önde bandananın altına incelir
    let r = headR(a, ph) + T;
    if (ph < 0.2) {   // perde: başın altına dikey dökülür, uca doğru kabarır
      const rf = lerp(0.222, 0.295, sstep(0.3, 0.85, s));
      const y = HC.y + rf * Math.tan(Math.max(ph, -1.3));
      r = smax(r, (rf + 0.055 * sstep(0.17, -0.03, y)) / Math.max(0.25, Math.cos(ph)), 0.03);
    }
    return r;
  }
  const yBot = a => lerp(0.08, -0.022, sstep(0.3, 0.72, sideOf(a)));
  const PHMIN = (() => {   // alt kenarın yükselimi (azimuta göre, 256 örnek)
    const N = 256, out = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) {
      const a = -Math.PI + i / N * TAU, yb = yBot(a); let lo = -1.35, hi = 0.45;
      for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (HC.y + hoodR(a, m) * Math.sin(m) > yb) hi = m; else lo = m; }
      out[i] = (lo + hi) / 2;
    }
    return a => { const f = (a + Math.PI) / TAU * N, i = clamp(Math.floor(f), 0, N - 1), t = f - i; return lerp(out[i], out[i + 1], t); };
  })();
  const phEnd = a => lerp(bandPh(a), PHMIN(a), sstep(0.235, 0.43, sideOf(a)));   // önde bandananın altında biter, yanlarda omza iner
  const hoodN = (a, ph, o) => { const k = ph < 0 ? lerp(1, 0.25, sstep(0, -0.6, ph)) : 1; return o.set(Math.sin(a) * Math.cos(ph), Math.sin(ph) * k, Math.cos(a) * Math.cos(ph)).normalize(); };
  const GD_PH = 0.97, GD = dirOf(0, GD_PH);   // güneş gözlüğü: başın tepesinde, bandananın hemen arkasında
  // bukle tümsekleri: taban yüzeyinde Poisson dağılımı (bandana ve gözlüğün altında yok)
  let CURLS = null;
  function curlField() {
    if (CURLS) return CURLS;
    const R = mulberry32(77), out = [], MIN = 0.045, p = v3(), n = v3();
    for (let i = 0; i < 7000; i++) {
      const a = -Math.PI + R() * TAU, pe = phEnd(a), ph = lerp(Math.PI / 2, pe - 0.05, Math.sqrt(R()));
      if (Math.abs(ph - bandPh(a)) < bandW(a) + 0.03) continue;
      const d = dirOf(a, ph);
      if (d.angleTo(GD) < 0.26) continue;
      p.copy(d).multiplyScalar(hoodR(a, ph)).add(HC);
      let ok = true; for (const c of out) if (c.p.distanceToSquared(p) < MIN * MIN) { ok = false; break; }
      if (!ok) continue;
      hoodN(a, ph, n);
      const t1 = v3().crossVectors(n, Math.abs(n.y) > 0.9 ? v3(1, 0, 0) : v3(0, 1, 0)).normalize(), t2 = v3().crossVectors(n, t1);
      const r = (0.032 + R() * 0.01) * (1 + 0.1 * sstep(0.1, -0.02, p.y));
      out.push({ p: p.clone(), r, R2: sq(r * 1.32), t1, t2, ph: R() * TAU, sp: R() < 0.5 ? -1 : 1 });
    }
    return (CURLS = out);
  }
  const _hinf = { h: 0, k: 0 };
  function hoodPt(u, v, o, info) {
    const a = -Math.PI + u * TAU, pe = phEnd(a), ph = lerp(Math.PI / 2, pe, Math.pow(v, 0.92));
    const d = dirOf(a, ph);
    o.copy(d).multiplyScalar(hoodR(a, ph)).add(HC);
    const L = curlField();
    let best = 0, kk = 0;
    for (let i = 0; i < L.length; i++) {
      const c = L[i], dx = o.x - c.p.x, dy = o.y - c.p.y, dz = o.z - c.p.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= c.R2) continue;
      const q = d2 / c.R2, rr = Math.sqrt(q);
      const th = Math.atan2(dx * c.t2.x + dy * c.t2.y + dz * c.t2.z, dx * c.t1.x + dy * c.t1.y + dz * c.t1.z);
      const sw = 1 + 0.2 * Math.sin(2 * th * c.sp - 9 * rr + c.ph) * sstep(0.12, 0.45, rr);   // sarmal bukle oluğu
      const h = c.r * 0.8 * Math.sqrt(1 - q) * sw;
      if (h > best) { best = h; kk = Math.sqrt(1 - q) * (0.75 + 1.5 * (sw - 1)); }
    }
    const band = sstep(bandW(a) * 0.85, bandW(a) * 1.3, Math.abs(ph - bandPh(a)));
    const gl = 1 - 0.8 * (1 - sstep(0.2, 0.33, d.angleTo(GD)));
    const h = best * band * gl;
    o.addScaledVector(hoodN(a, ph, _sn), h - 0.003);
    if (info) { info.h = h; info.k = kk * band * gl; info.ph = ph; info.a = a; }
    return o;
  }
  function hoodGeo() {
    const NU = 38, NV = 16;
    const g = paramGeo((u, v, o) => hoodPt(u, v, o), NU, NV, HC, true);
    const n = g.attributes.position.count, col = new Float32Array(n * 3), fl = new Float32Array(n), P = g.attributes.position, c = new THREE.Color();
    for (let j = 0, k = 0; j <= NV; j++) for (let i = 0; i <= NU; i++, k++) {
      hoodPt(i / NU, j / NV, _sa, _hinf);
      const y = P.getY(k), crest = _hinf.k;
      c.copy(HAIR_CRE).lerp(HAIR_MID, sstep(0.0, 0.35, crest)).lerp(HAIR_CR, sstep(0.4, 1.0, crest));
      c.lerp(HAIR_AUB, (0.12 + 0.45 * sstep(0.2, -0.02, y)) * sstep(0.35, 1.0, crest));     // uçlara doğru kızıl-kestane ışıltı
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
      fl[k] = 0.95 * sstep(0.2, -0.03, y);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aFlex', new THREE.BufferAttribute(fl, 1));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));   // uv = 0: tel normal dokusu ve tel parlaması yok, bukleler kendi parlar
    return g;
  }
  // burgu bukle: P0'dan 'down' yönünde sarkar, uca doğru yaylanır
  function ringlet(P0, down, out, L, r0, turns, w, tone, M = 4) {
    const ax = down.clone().normalize(), o1 = out.clone().addScaledVector(ax, -out.dot(ax)).normalize(), t1 = v3().crossVectors(ax, o1);
    const N = Math.max(4, Math.round(5 * turns)), P = [], U = [], ph0 = tone * 9;
    for (let i = 0; i <= N; i++) {
      const f = i / N, an = f * turns * TAU + ph0, r = r0 * (0.45 + 0.55 * sstep(0, 0.2, f)) * (1 - 0.25 * f);
      const rad = v3().addScaledVector(o1, Math.cos(an)).addScaledVector(t1, Math.sin(an));
      P.push(P0.clone().addScaledVector(ax, L * f).addScaledVector(rad, r)); U.push(rad);
    }
    const c0 = new THREE.Color();
    return sweep(P, U, t => w * (1 - 0.3 * t), t => w * (1 - 0.3 * t), M, 1,
      (t, c) => c.copy(HAIR_MID).lerp(HAIR_CR, 0.45 + 0.35 * Math.sin(t * turns * TAU + ph0 + 1.2)).lerp(HAIR_AUB, 0.15 + 0.4 * t + 0.1 * tone), t => 0.35 + 0.65 * t);
  }
  function hairGeo() {
    const parts = [hoodGeo()];
    const R = mulberry32(31), p = v3(), n = v3();
    // alt kenar boyunca omuza dökülen burgu bukleler + yüzün iki yanında çerçeve bukleler
    const spec = [];
    for (const a of [1.5, 1.75, 2.0, 2.25, 2.5, 2.75, 2.98]) for (const s of [-1, 1]) spec.push([s * (a + (R() - 0.5) * 0.08), 0.1 + R() * 0.035, 0.07]);
    spec.push([Math.PI, 0.11, 0.07]);
    for (const s of [-1, 1]) { spec.push([s * 1.2, 0.1, 0.35]); spec.push([s * 1.33, 0.12, 0.22]); }
    for (const [a, L, up] of spec) {
      const ph = phEnd(a) + up;
      p.copy(dirOf(a, ph)).multiplyScalar(hoodR(a, ph) - 0.006).add(HC);
      const out = v3(Math.sin(a), 0, Math.cos(a));
      const front = Math.abs(a) < 1.4;
      const down = v3(0, -1, 0).addScaledVector(out, front ? 0.12 : 0.3);
      parts.push(ringlet(p.clone().addScaledVector(out, 0.012), down, out, L, 0.017 + R() * 0.004, 1.9 + R() * 0.6, 0.0125 + R() * 0.002, R()));
    }
    // perdenin üstünden fışkıran kısa burgu bukleler (yandan/arkadan bakınca da kıvırcık okunsun)
    for (const c of curlField()) {
      const a = Math.atan2(c.p.x - HC.x, c.p.z - HC.z);
      if (c.p.y > 0.2 || sideOf(a) < 0.36 || R() < 0.7) continue;
      const out = v3(Math.sin(a), 0, Math.cos(a)), down = v3(0, -1, 0).addScaledVector(out, 0.55);
      parts.push(ringlet(c.p.clone().addScaledVector(out, c.r * 0.45), down, out, 0.05 + R() * 0.025, 0.0125 + R() * 0.003, 1.3 + R() * 0.5, 0.0098 + R() * 0.0015, R(), 4));
    }
    return concat(parts.map(g => withAttrs(g, null, 0)));
  }
  // ── Bandana: siyah, beyaz küçük çiçek/nokta desenli; alından geçer, arkada fiyonk düğüm + iki uç ──
  let BANDTEX = null;
  function bandTex() {
    if (BANDTEX) return BANDTEX;
    const W = 128, H = 64, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    g.fillStyle = '#16131a'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e8e0d4'; g.strokeStyle = '#e8e0d4';
    g.fillRect(0, 4, W, 1.5); g.fillRect(0, H - 5.5, W, 1.5);                      // kenar şeritleri
    for (let x = 4; x < W; x += 16) { g.beginPath(); g.arc(x, 10, 1, 0, TAU); g.fill(); g.beginPath(); g.arc(x + 8, H - 10, 1, 0, TAU); g.fill(); }
    const flower = (cx, cy, r) => {                                                // küçük beş yapraklı çiçek
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.beginPath(); g.ellipse(cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.75, r * 0.5, a, 0, TAU); g.fill(); }
      g.fillStyle = '#16131a'; g.beginPath(); g.arc(cx, cy, r * 0.45, 0, TAU); g.fill(); g.fillStyle = '#e8e0d4';
    };
    for (let i = 0; i < 4; i++) { flower(16 + i * 32, 24, 3.2); flower(i * 32, 41, 3.2); }
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(8 + i * 32, 33, 1.1, 0, TAU); g.fill(); }
    for (let i = 0; i < 4; i++) {                                                  // minik şal (paisley) damlaları
      g.beginPath(); g.ellipse(32 * i + 4, 18, 2.6, 1.5, -0.6, 0, TAU); g.fill(); g.beginPath(); g.ellipse(32 * i + 21, 47, 2.6, 1.5, 0.6, 0, TAU); g.fill();
    }
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; t.needsUpdate = true;
    return (BANDTEX = keep(t));
  }
  const bandRad = (a, ph) => lerp(headR(a, ph) + 0.0075, hoodR(a, ph) + 0.0015, sstep(0.15, 0.3, sideOf(a)));
  function bandanaGeo() {
    const A0 = -Math.PI + 0.3, A1 = Math.PI - 0.3, N = 24, P = [], U = [], n = v3();
    for (let i = 0; i <= N; i++) {
      const a = lerp(A0, A1, i / N), ph = bandPh(a);
      P.push(dirOf(a, ph).multiplyScalar(bandRad(a, ph)).add(HC)); U.push(hoodN(a, Math.max(ph, 0.05), v3()));
    }
    let len = 0; for (let i = 1; i <= N; i++) len += P[i].distanceTo(P[i - 1]);
    const band = sweep(P, U, t => { const a = lerp(A0, A1, t); return bandW(a) * bandRad(a, bandPh(a)) * (1 - 0.25 * sstep(0.8, 1, sideOf(a))); }, () => 0.0042, 6, 0.5, (t, c) => c.set(0xffffff), null);
    const uv = band.attributes.uv; for (let i = 0; i < uv.count; i++) { const k = uv.getX(i), t = uv.getY(i) / 4; uv.setXY(i, t * len / 0.06, k * 2); }
    // arkada düğüm: iki küçük fiyonk kanadı + ortada düğüm + aşağı sarkan iki uç (yaylı)
    const a = Math.PI, ph = bandPh(a), K = dirOf(a, ph).multiplyScalar(bandRad(a, ph) + 0.009).add(HC);
    const nn = hoodN(a, ph, v3()), X = v3(1, 0, 0), Y = v3().crossVectors(nn, X).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, nn));
    const knot = kitGeo(k => {
      k.push([K.x, K.y, K.z], q);
      for (const s of [-1, 1]) k.add(GS(14, 10), 0xffffff, [s * 0.022, 0.002, 0], [0, 0, s * 0.3], [0.025, 0.016, 0.011]);
      k.add(GS(12, 9), 0xffffff, [0, 0, 0.004], 0, [0.012, 0.013, 0.01]);
      k.pop();
    });
    const tails = [];
    for (const s of [-1, 1]) {
      const TP = [], TU = [];
      for (let i = 0; i <= 10; i++) { const f = i / 10; TP.push(K.clone().addScaledVector(X, s * (0.006 + 0.022 * f)).add(v3(0, -0.085 * f, 0)).addScaledVector(nn, 0.003 + 0.012 * Math.sin(f * Math.PI * 0.8))); TU.push(nn); }
      const tg = sweep(TP, TU, t => 0.0125 * (1 - 0.15 * t) + 0.004 * sstep(0.85, 1, t), () => 0.0028, 8, 0.6, (t, c) => c.set(0xffffff), t => 0.25 + 0.75 * t);
      const tuv = tg.attributes.uv; for (let i = 0; i < tuv.count; i++) { const k = tuv.getX(i), t = tuv.getY(i) / 4; tuv.setXY(i, t * 1.4 + s * 0.3, k * 2); }
      tails.push(tg);
    }
    return concat([band, withAttrs(knot, null, 0.15), ...tails].map(g => withAttrs(g, null, 0)));
  }
  // ── Güneş gözlüğü (başın tepesinde): koyu çerçeve, hafif yansımalı kahve camlar, saçın içine giren saplar ──
  function glassesGeo() {
    const C0 = GD.clone().multiplyScalar(hoodR(0, GD_PH) + 0.008).add(HC);
    const Z = GD.clone(), X = v3(1, 0, 0), Y = v3().crossVectors(Z, X).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    const FR = 0x17110f, LENS = 0x3b2621, parts = [];
    parts.push(kitGeo(k => {
      k.push([C0.x, C0.y, C0.z], q);
      for (const s of [-1, 1]) {
        k.push([s * 0.041, 0, 0], [0, s * 0.18, s * -0.06]);
        k.add(GS(20, 12), LENS, [0, 0, 0.0005], 0, [0.0335, 0.0265, 0.0065]);
        k.add(GT(TAU, 0.2, 30), FR, [0, 0, 0.001], 0, [0.0355, 0.0285, 0.03]);
        k.pop();
      }
      k.add(GT(Math.PI, 0.32, 10), FR, [0, 0.008, 0.0045], [0, 0, 0], [0.009, 0.008, 0.012]);   // köprü
      k.pop();
    }));
    for (const s of [-1, 1]) {   // saplar: menteşeden saçın içine, başın yanlarına doğru
      const h0 = v3(s * 0.076, 0.004, 0.001).applyQuaternion(q).add(C0), P = [h0], U = [GD.clone()];
      for (let i = 1; i <= 9; i++) {
        const f = i / 9, a = s * lerp(0.42, 1.45, f), ph = lerp(GD_PH - 0.12, 0.66, f);
        P.push(dirOf(a, ph).multiplyScalar(hoodR(a, ph) + 0.006 - 0.01 * f).add(HC)); U.push(hoodN(a, ph, v3()));
      }
      parts.push(sweep(curvePts(P, 18), curvePts(U, 18), () => 0.0036, () => 0.0026, 6, 1, (t, c) => c.set(FR), null));
    }
    return concat(parts.map(g => withAttrs(g, null, 0)));
  }
  // saç teli normal dokusu (bir kez, 128²)
  let STRAND = null;
  function strandTex() {
    if (STRAND) return STRAND;
    const S = 128, D = new Uint8Array(S * S * 4), H = new Float32Array(S * S), R = mulberry32(91);
    const ph = [], fr = [3, 6, 11, 17, 26, 37, 53], am = [0.3, 0.26, 0.22, 0.17, 0.12, 0.09, 0.06];
    for (let i = 0; i < fr.length; i++) ph.push(R() * TAU);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let h = 0; const u = x / S, v = y / S;
      for (let i = 0; i < fr.length; i++) h += am[i] * Math.sin(TAU * fr[i] * u + ph[i] + 0.7 * Math.sin(TAU * v + i));
      H[y * S + x] = h;
    }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = H[y * S + (x + 1) % S] - H[y * S + (x + S - 1) % S], dy = H[((y + 1) % S) * S + x] - H[((y + S - 1) % S) * S + x];
      const nx = -dx * 2.2, ny = -dy * 2.2, l = Math.hypot(nx, ny, 1), o = (y * S + x) * 4;
      D[o] = (nx / l * 0.5 + 0.5) * 255; D[o + 1] = (ny / l * 0.5 + 0.5) * 255; D[o + 2] = (1 / l * 0.5 + 0.5) * 255; D[o + 3] = 255;
    }
    const t = new THREE.DataTexture(D, S, S, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = ANISO; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
    return (STRAND = keep(t));
  }
  // polar kumaş: kısa tüy kümeleri (renk dalgalanması + normal), 128², döşenir
  let FLEECE = null;
  function fleeceTex() {
    if (FLEECE) return FLEECE;
    const S = 128, H = new Float32Array(S * S), R = mulberry32(17);
    for (let n = 0; n < 900; n++) {   // tüy kümeleri: küçük yumuşak tepecikler
      const cx = R() * S, cy = R() * S, r = 1.6 + R() * 3.2, h = 0.5 + R() * 0.7;
      for (let y = Math.floor(cy - r * 2); y <= cy + r * 2; y++) for (let x = Math.floor(cx - r * 2); x <= cx + r * 2; x++) {
        const d2 = (sq(x - cx) + sq(y - cy)) / (r * r); if (d2 > 4) continue;
        const k = ((y % S + S) % S) * S + ((x % S + S) % S); H[k] = Math.max(H[k], h * Math.exp(-d2 * 1.2));
      }
    }
    for (let i = 0; i < S * S; i++) H[i] += (R() - 0.5) * 0.18;
    const N = new Uint8Array(S * S * 4), Cc = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const k = y * S + x, dx = H[y * S + (x + 1) % S] - H[y * S + (x + S - 1) % S], dy = H[((y + 1) % S) * S + x] - H[((y + S - 1) % S) * S + x];
      const nx = -dx * 1.6, ny = -dy * 1.6, l = Math.hypot(nx, ny, 1), o = k * 4;
      N[o] = (nx / l * 0.5 + 0.5) * 255; N[o + 1] = (ny / l * 0.5 + 0.5) * 255; N[o + 2] = (1 / l * 0.5 + 0.5) * 255; N[o + 3] = 255;
      const v = clamp(0.8 + 0.2 * H[k], 0, 1) * 255; Cc[o] = v; Cc[o + 1] = v * 0.985; Cc[o + 2] = v * 0.98; Cc[o + 3] = 255;
    }
    const mk = (D, cs) => { const t = new THREE.DataTexture(D, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = ANISO; t.colorSpace = cs; t.needsUpdate = true; return keep(t); };
    return (FLEECE = { map: mk(Cc, THREE.SRGBColorSpace), normal: mk(N, THREE.NoColorSpace) });
  }

  // ── Gövde (bağlama pozu, metre; Hala +z'ye bakar, sol tarafı +x) ──
  // Kemikler: 0 kök, 1 kalça, 2 göğüs, 3 baş, 4 kolL, 5 önkolL, 6 elL, 7 kolR, 8 önkolR, 9 elR, 10 uylukL, 11 baldırL, 12 ayakL, 13 uylukR, 14 baldırR, 15 ayakR
  const BONES = [['root', -1, 0, 0, 0], ['hips', 0, 0, 0.98, 0], ['chest', 1, 0, 0.22, 0], ['head', 2, 0, 0.30, 0],
    ['armL', 2, 0.193, 0.22, -0.01], ['foreL', 4, 0, -0.29, 0], ['handL', 5, 0, -0.25, 0],
    ['armR', 2, -0.193, 0.22, -0.01], ['foreR', 7, 0, -0.29, 0], ['handR', 8, 0, -0.25, 0],
    ['thighL', 1, 0.095, -0.05, 0], ['shinL', 10, 0, -0.44, 0], ['footL', 11, 0, -0.41, 0],
    ['thighR', 1, -0.095, -0.05, 0], ['shinR', 13, 0, -0.44, 0], ['footR', 14, 0, -0.41, 0]];
  const SKIN = 0xf1c6aa, COAT = 0x86aacc, COAT_DK = 0x5f86ab, NAVY = 0x1f2747, TILE = 0.09;
  // ceket gövdesi: y → [rx, rz] (Catmull-Rom), üstte omuz kare, önde hafif göğüs
  const TK = [[0.785, 0.226, 0.166], [0.86, 0.232, 0.168], [0.95, 0.218, 0.161], [1.05, 0.192, 0.145], [1.15, 0.196, 0.147], [1.25, 0.205, 0.153],
    [1.33, 0.208, 0.15], [1.4, 0.204, 0.137], [1.455, 0.165, 0.108], [1.5, 0.094, 0.079], [1.535, 0.068, 0.062]];
  function tprof(y) {
    const n = TK.length; let i = 0;
    if (y <= TK[0][0]) return [TK[0][1], TK[0][2]];
    if (y >= TK[n - 1][0]) return [TK[n - 1][1], TK[n - 1][2]];
    while (i < n - 2 && y > TK[i + 1][0]) i++;
    const a = TK[Math.max(0, i - 1)], b = TK[i], c = TK[i + 1], d = TK[Math.min(n - 1, i + 2)], t = (y - b[0]) / (c[0] - b[0]);
    const cr = (p0, p1, p2, p3) => 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
    return [cr(a[1], b[1], c[1], d[1]), cr(a[2], b[2], c[2], d[2])];
  }
  function torsoPt(th, y, o, out = 0) {
    const [rx, rz0] = tprof(y), s = Math.sin(th), c = Math.cos(th);
    const n = 2 + 0.45 * bump(y, 1.3, 1.39, 1.43, 1.47);                       // omuzda daha köşeli kesit
    const ex = 2 / n, rz = rz0 * (c < 0 ? 0.92 + 0.1 * bump(y, 0.78, 0.86, 0.94, 1.04) : 1);
    let x = rx * Math.sign(s) * Math.pow(Math.abs(s), ex), z = rz * Math.sign(c) * Math.pow(Math.abs(c), ex);
    const bust = 0.022 * Math.exp(-sq((Math.abs(th) - 0.48) / 0.33) - sq((y - 1.27) / 0.07));   // yumuşak göğüs
    const k = 1 + (bust + out) / Math.max(0.05, Math.hypot(x, z));
    return o.set(x * k, y, z * k + 0.004);
  }
  const torsoN = (th, y, o) => { const a = torsoPt(th + 1e-3, y, v3()), b = torsoPt(th - 1e-3, y, v3()), c = torsoPt(th, y + 1e-3, v3()), d = torsoPt(th, y - 1e-3, v3());
    return o.crossVectors(c.sub(d), a.sub(b)).normalize(); };
  function torsoGeo() {
    const Y0 = 0.785, Y1 = 1.535;
    const g = paramGeo((u, v, o) => torsoPt(u * TAU - Math.PI, lerp(Y0, Y1, v), o), 30, 18, v3(0, 1.15, 0), true);
    const uv = g.attributes.uv, P = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * TAU * 0.17 / TILE, P.getY(i) / TILE);
    return g;
  }
  const ARM_SLEEVE = [[0, 1.475], [0.034, 1.47], [0.06, 1.452], [0.071, 1.42], [0.075, 1.38], [0.076, 1.33], [0.076, 1.24], [0.071, 1.17], [0.069, 1.12],
    [0.067, 1.06], [0.064, 0.99], [0.061, 0.94], [0.058, 0.925], [0, 0.92]];
  const CUFF = [[0.046, 0.866], [0.054, 0.864], [0.06, 0.872], [0.061, 0.885], [0.061, 0.917], [0.059, 0.93], [0.054, 0.934]];
  const LEG_P = [[0, 0.055], [0.034, 0.058], [0.041, 0.08], [0.04, 0.12], [0.047, 0.18], [0.06, 0.27], [0.067, 0.34], [0.065, 0.4], [0.059, 0.47],
    [0.062, 0.53], [0.076, 0.62], [0.089, 0.72], [0.099, 0.82], [0.104, 0.9], [0.094, 0.96], [0, 0.985]];
  const PELVIS_P = [[0, 0.745], [0.07, 0.748], [0.135, 0.772], [0.175, 0.83], [0.185, 0.9], [0.175, 0.97], [0.15, 1.01], [0, 1.02]];
  const NECK_P = [[0, 1.41], [0.06, 1.415], [0.055, 1.47], [0.053, 1.53], [0.056, 1.58], [0, 1.6]];
  function heartShape(w) {
    const s = new THREE.Shape(), h = w * 0.9;
    s.moveTo(0, -h / 2);
    s.bezierCurveTo(-w * 0.1, -h * 0.3, -w / 2, -h * 0.05, -w / 2, h * 0.2);
    s.bezierCurveTo(-w / 2, h * 0.5, -w * 0.08, h * 0.55, 0, h * 0.28);
    s.bezierCurveTo(w * 0.08, h * 0.55, w / 2, h * 0.5, w / 2, h * 0.2);
    s.bezierCurveTo(w / 2, -h * 0.05, w * 0.1, -h * 0.3, 0, -h / 2);
    return s;
  }
  function onTorso(geo, th, y, out, spin = 0) {   // düz bir parçayı ceket yüzeyine yapıştır (z → yüzey normali)
    const p = torsoPt(th, y, v3(), out), n = torsoN(th, y, v3());
    const q = qAlign(v3(0, 0, 1), n); if (spin) q.multiply(new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), spin));
    geo.applyMatrix4(new THREE.Matrix4().compose(p, q, v3(1, 1, 1)));
    return geo;
  }
  let BODY = null;
  function buildBody() {
    if (BODY) return BODY;
    const t0 = performance.now();
    const skin = [], coat = [], knit = [], apr = [];
    // ten: baş, kulaklar, boyun, eller
    skin.push({ geo: headGeo(), bone: 3 });
    for (const s of [1, -1]) skin.push({ geo: earGeo(s), bone: 3 });
    skin.push({ geo: lathe(NECK_P, 12, 0, 0.004, 1, 0.94), w: (x, y) => [2, 3, sstep(1.5, 1.56, y)],
      color: (x, y, z, c) => { const k = 0.86 + 0.14 * sstep(1.6, 1.5, y); return c.setRGB(k + 0.04 * (1 - k), k * 0.97, k * 0.96); } });
    for (const s of [1, -1]) {
      const up = s > 0 ? 4 : 7, fo = up + 1, hd = up + 2, ax = 0.193 * s;
      // el: yassı avuç (avuç içi gövdeye bakar), dört parmak, başparmak
      skin.push({ geo: kitGeo(k => {
        k.add(GS(16), 0xffffff, [ax - 0.002 * s, 0.808, 0.004], [0, 0, 0.06 * s], [0.021, 0.05, 0.037]);
        for (let i = 0; i < 4; i++) {
          const z = -0.022 + i * 0.0148, L = [0.026, 0.031, 0.03, 0.024][i];
          k.add(GS(12, 9), 0xffffff, [ax - 0.006 * s, 0.762 - L * 0.5 + 0.012, z + 0.004], [0.08 * (i - 1.5), 0, -0.22 * s], [0.0088, L, 0.0088]);
        }
        k.add(GS(12, 9), 0xffffff, [ax - 0.014 * s, 0.785, 0.036], [0.55, 0, -0.5 * s], [0.0095, 0.026, 0.0105]);
        k.add(G.cyl(1, 1, 14), 0xffffff, [ax, 0.86, 0.002], 0, [0.027, 0.05, 0.027]);   // bilek
      }), w: (x, y) => [fo, hd, sstep(0.875, 0.86, y)], color: 0xffffff });
    }
    // polar ceket
    const coatCol = (x, y, z, c) => {   // koltuk altı, yaka dibi ve yan dikişlerde hafif gölge (doku derinliği)
      const ax = Math.abs(x), pit = Math.exp(-sq((ax - 0.175) / 0.045) - sq((y - 1.3) / 0.09)), neck = Math.exp(-sq((y - 1.47) / 0.03)) * sstep(0.12, 0.05, ax);
      const side = Math.exp(-sq(Math.atan2(ax, z) - Math.PI / 2) / 0.05) * sstep(1.25, 1.0, y) * 0.5;
      return c.set(COAT).multiplyScalar((0.97 + 0.03 * Math.sin(y * 40)) * (1 - 0.22 * pit - 0.15 * neck - 0.08 * side));
    };
    coat.push({ geo: torsoGeo(), w: (x, y) => {
      const ax = Math.abs(x);
      if (y > 1.3 && ax > 0.13) return [2, x > 0 ? 4 : 7, 0.45 * sstep(0.13, 0.2, ax) * sstep(1.32, 1.42, y)];
      return [1, 2, sstep(0.98, 1.17, y)];
    }, color: coatCol, flex: (x, y) => sstep(0.97, 0.8, y) });
    for (const s of [1, -1]) {
      const up = s > 0 ? 4 : 7, fo = up + 1, ax = 0.193 * s;
      coat.push({ geo: lathe(ARM_SLEEVE, 14, ax, -0.01, 1, 0.96, TILE), w: (x, y) => (y > 1.3 ? [2, up, sstep(1.47, 1.39, y)] : [up, fo, sstep(1.17, 1.09, y)]), color: coatCol });
      // manşet (ribana): koyu mercan, dikey çizgili
      coat.push({ geo: lathe(CUFF, 16, ax, -0.01, 1, 0.96, TILE), bone: fo,
        color: (x, y, z, c) => c.set(COAT_DK).multiplyScalar(0.9 + 0.12 * Math.cos(Math.atan2(x - ax, z + 0.01) * 24)) });
    }
    // etek ribanası, yaka, fermuar, cepler, kalp arması
    const ring = (y, out, w, th, a0, a1, n, col) => {
      const P = [], U = [];
      for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); P.push(torsoPt(a, y, v3(), out)); U.push(v3(0, 1, 0)); }
      return sweep(P, U, () => w, () => th, 10, 1, (t, c) => c.set(col), null);
    };
    coat.push({ geo: ring(0.805, 0.006, 0.011, 0.024, -Math.PI, Math.PI, 30, COAT_DK), w: (x, y) => [1, 2, 0], color: (x, y, z, c) => c.set(COAT_DK).multiplyScalar(0.9 + 0.12 * Math.cos(Math.atan2(x, z) * 60)) });
    {   // dik yaka: boynu saran, önde hafif açık bant
      const P = [], U = [];
      for (let i = 0; i <= 44; i++) {
        const a = lerp(0.3, TAU - 0.3, i / 44), sa = Math.sin(a), ca = Math.cos(a);
        P.push(v3(sa * 0.09, 1.535 - 0.016 * sq(Math.cos(a / 2)), ca * 0.083 + 0.004)); U.push(v3(sa, 0, ca));
      }
      coat.push({ geo: sweep(P, U, () => 0.046, () => 0.012, 10, 1, (t, c) => c.set(COAT), null), w: (x, y) => [2, 3, 0.12 * sstep(1.5, 1.55, y)], color: coatCol });
    }
    {   // dikiş çizgileri: önde ve arkada omuz boyunduruğu (kumaş parçalı görünsün)
      const seam = (pts, w) => { const P = [], U = []; for (const [a, y] of pts) { P.push(torsoPt(a, y, v3(), 0.0025)); U.push(torsoN(a, y, v3())); }
        return sweep(curvePts(P, P.length * 3), curvePts(U, P.length * 3), () => w, () => 0.002, 5, 1, (t, c) => c.set(0xbf3a31), null); };
      for (const s of [1, -1]) coat.push({ geo: seam([[s * 0.06, 1.35], [s * 0.45, 1.362], [s * 0.9, 1.385], [s * 1.25, 1.41]], 0.0028), bone: 2 });
      coat.push({ geo: seam([[1.75, 1.39], [2.3, 1.33], [Math.PI, 1.31], [-2.3, 1.33], [-1.75, 1.39]], 0.0028), bone: 2 });
    }
    {   // KÖY FIRINCISI ÖNLÜĞÜ: krem-beyaz, un lekeli; göğüs üstü + etek, bel şeridi, boyun ve omuz bantları
      const front = (u, v, o) => {
        const y = lerp(0.60, 1.40, v), th = (u - 0.5) * 2 * lerp(1.18, 0.78, sstep(1.0, 1.4, y)) * (y < 0.785 ? 1.04 : 1);
        if (y >= 0.785) return torsoPt(th, y, o, 0.016 + 0.004 * sstep(1.2, 1.0, y));
        const [rx, rz] = tprof(0.785), f = 1 + (0.785 - y) * 0.6, s2 = Math.sin(th), c2 = Math.cos(th);
        return o.set(rx * s2 * f * 1.02, y, rz * c2 * f * 1.02 + 0.02);
      };
      const flour = (x, y, z, c) => {
        const n = Math.sin(x * 41 + y * 17) * Math.sin(y * 33 - x * 23) * Math.sin(z * 29 + 1.3);
        const patch = Math.exp(-sq((x - 0.07) / 0.05) - sq((y - 1.05) / 0.06)) + Math.exp(-sq((x + 0.1) / 0.06) - sq((y - 0.72) / 0.05));
        return c.set(0xfffaf0).multiplyScalar(0.97 - 0.05 * Math.max(0, n) - 0.04 * patch);
      };
      apr.push({ geo: paramGeo(front, 20, 14, v3(0, 1.0, -0.3), false), w: (x, y) => (y < 0.9 ? [1, 1, 0] : [1, 2, sstep(0.98, 1.17, y)]), color: flour });
      const ringA = (y, out, w, th, a0, a1, n, col) => { const P = [], U = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); P.push(torsoPt(a, y, v3(), out)); U.push(v3(0, 1, 0)); } return sweep(P, U, () => w, () => th, 10, 1, (t, c) => c.set(col), null); };
      void ringA;
      for (const sg of [1, -1]) {   // omuz bantları: önlüğün üst köşesinden omuz üstünden arkaya
        const P = [], U = [];
        for (let i = 0; i <= 16; i++) { const f = i / 16, a = sg * lerp(0.74, 2.55, f), y = 1.4 + 0.07 * Math.sin(Math.PI * f) * 0.4; P.push(torsoPt(a, y, v3(), 0.014 + 0.006 * Math.sin(Math.PI * f))); U.push(torsoN(a, y, v3())); }
        apr.push({ geo: sweep(P, U, () => 0.018, () => 0.004, 6, 1, (t, c) => c.set(0xe9dcc3), null), w: () => [2, 2, 0] });
      }
    }
    // tayt, kalça, terlik
    knit.push({ geo: lathe(PELVIS_P, 16, 0, 0.0, 1, 0.74, TILE), w: (x, y) => (y < 0.86 && Math.abs(x) > 0.02 ? [1, x > 0 ? 10 : 13, 0.8 * sstep(0.86, 0.75, y)] : [1, 1, 0]), color: NAVY });
    for (const s of [1, -1]) {
      const th = s > 0 ? 10 : 13, sh = th + 1, ft = th + 2, x0 = 0.095 * s;
      knit.push({ geo: lathe(LEG_P, 12, x0, 0, 1, 1, TILE), w: (x, y) => (y > 0.3 ? [th, sh, sstep(0.53, 0.45, y)] : [sh, ft, sstep(0.13, 0.075, y)]), color: NAVY });
      knit.push({ geo: kitGeo(k => {   // yumuşak ev terliği: koyu mor-gri keçe, açık renk tüylü ağız, mercan fiyonk
        const DK = 0x3b3442, LIN = 0xb3a6b4;
        k.add(GS(20, 12), 0xcdbfb4, [x0, 0.017, 0.036], 0, [0.052, 0.019, 0.124]);   // yumuşak, yuvarlak taban
        k.add(GS(18), DK, [x0, 0.047, 0.056], 0, [0.05, 0.043, 0.112]);
        k.add(GS(16), DK, [x0, 0.055, -0.03], 0, [0.048, 0.05, 0.055]);
        k.add(GT(TAU, 0.42, 24), LIN, [x0, 0.093, -0.012], [Math.PI / 2, 0, 0], [0.043, 0.046, 0.04]);
        k.add(GS(10, 8), 0xe0483f, [x0 - 0.013, 0.083, 0.1], [0, 0, 0.5], [0.014, 0.009, 0.008]);
        k.add(GS(10, 8), 0xe0483f, [x0 + 0.013, 0.083, 0.1], [0, 0, -0.5], [0.014, 0.009, 0.008]);
        k.add(GS(8, 6), 0xc8352d, [x0, 0.084, 0.102], 0, [0.006, 0.006, 0.006]);
      }), bone: ft });
    }
    BODY = { skin: mergeSkinned(skin, true), coat: mergeSkinned(coat), apron: mergeSkinned(apr), knit: mergeSkinned(knit), hair: hairGeo(), band: bandanaGeo() };
    BODY.ms = Math.round(performance.now() - t0); S.buildMs = BODY.ms;
    return BODY;
  }
  // altın küpeler (baş kemiği uzayında) ve fermuar çekeceği (göğüs kemiği uzayında)
  function earringGeo() {
    return kitGeo(k => {
      for (const s of [1, -1]) {
        const th = s * EAR.th, p = headSurf(th, EAR.ph, v3()), n = headNormal(th, EAR.ph, v3());
        const lobe = p.clone().addScaledVector(n, 0.008); lobe.y -= 0.023;
        k.add(GS(12, 9), 0xffffff, [lobe.x, lobe.y, lobe.z], 0, 0.0052);
        k.add(GT(TAU, 0.18, 20), 0xffffff, [lobe.x, lobe.y - 0.014, lobe.z], [0, Math.PI / 2 + th, 0], [0.012, 0.012, 0.012]);
      }
    });
  }
  function zipPullGeo() {
    const p = torsoPt(0, 1.4, v3(), 0.011), n = torsoN(0, 1.4, v3()), q = qAlign(v3(0, 0, 1), n);
    return kitGeo(k => {
      k.push([p.x, RY(p.y) - RY(1.2), p.z], q);
      k.add(G.rbox(1), 0xffffff, [0, 0.004, 0], 0, [0.012, 0.012, 0.007]);
      k.add(G.rbox(1), 0xffffff, [0, -0.016, 0.002], [0.12, 0, 0], [0.011, 0.028, 0.0035]);
      k.pop();
    });
  }

  // ── Yüz: ten gölgelendiricisinde çizilir ──
  const FACE_GLSL = `
    uniform vec4 hzEye; uniform vec3 hzEyeW; uniform vec4 hzMouth; uniform vec4 hzBrow;
    varying vec2 vFace;
    #define SRGB(r, g, b) pow(vec3(r, g, b), vec3(2.2))
    float hzSq(float x) { return x * x; }
    float hzSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
    float hzLine(float d, float w, float aa) { return 1.0 - smoothstep(w - aa, w + aa, d); }
    void hzFace(inout vec3 col, inout float gloss, inout vec3 emis, vec2 q, float aa) {
      // allık + burun delikleri
      float bl = exp(-hzSq((abs(q.x) - 0.37) / 0.11) - hzSq((q.y + 0.2) / 0.075));
      col = mix(col, SRGB(0.96, 0.55, 0.52), bl * (0.3 + 0.45 * hzBrow.z));
      col *= 1.0 - 0.3 * exp(-hzSq((abs(q.x) - 0.05) / 0.016) - hzSq((q.y + 0.232) / 0.011));
      // gözler (e: göz yerel, +x = dış köşe)
      float side = q.x < 0.0 ? -1.0 : 1.0;
      vec2 ec = vec2(0.3 * side, 0.0), er = vec2(0.158, 0.138);
      vec2 e = vec2((q.x - ec.x) * side, q.y - ec.y) / er;
      float aE = aa / er.y;
      float xx = clamp(e.x, -1.0, 1.0), cx = sqrt(max(0.0, 1.0 - xx * xx));
      float top = pow(max(cx, 0.0), 0.62) * 0.93 + 0.1 * xx, bot = -pow(max(cx, 0.0), 0.85) * 0.72 + 0.06 * xx;
      float hx = clamp(e.x, -0.95, 0.95), hy = -0.12 + 0.62 * (1.0 - hx * hx);
      float sqz = clamp(1.0 - hzEyeW.x, 0.0, 1.0), cmp = hzEyeW.y / max(hzEyeW.y + hzEyeW.z, 1e-3);
      float cy = 0.08 - 0.34 * (1.0 - hx * hx);                       // huzurlu kapalı göz (aşağı kavis)
      float tgt = mix(cy + 0.02, hy, cmp);
      float lid = mix(mix(top, tgt + 0.03, sqz), bot * 0.85 + 0.05, hzEye.x);
      lid = min(lid, top - hzEye.w * 0.45 * cx);
      float lidL = mix(bot, tgt - 0.03, sqz);
      float inX = 1.0 - smoothstep(1.0 - aE * 1.5, 1.0 + aE * 1.5, abs(e.x));
      float vis = smoothstep(-aE, aE, lid - e.y) * smoothstep(-aE, aE, e.y - lidL) * inX;
      // far + göz kapağı çizgisi
      float above = e.y - top;
      col = mix(col, col * SRGB(0.86, 0.67, 0.67), 0.5 * exp(-hzSq((above - 0.2) / 0.22)) * exp(-hzSq(e.x / 1.15)) * step(0.0, above + 0.1));
      float crease = hzLine(abs(e.y - (top + 0.36 + 0.05 * xx)), 0.04, aE) * (1.0 - smoothstep(0.55, 1.0, abs(e.x + 0.05))) * hzEyeW.x * (1.0 - hzEye.x);
      col = mix(col, col * SRGB(0.74, 0.52, 0.49), crease * 0.6);
      // iris: sıcak kahve, bal rengi halka, iki parıltı
      vec2 ic = ec + vec2(hzEye.y * 0.034, hzEye.z * 0.026 - 0.01);
      vec2 di = q - ic; float ir = 0.106, dr = length(di) / ir, aI = aa / ir;
      vec3 iris = mix(SRGB(0.28, 0.15, 0.07), SRGB(0.62, 0.39, 0.17), smoothstep(0.25, -0.95, di.y / ir));
      iris = mix(iris, SRGB(0.8, 0.6, 0.28), 0.3 * exp(-hzSq((dr - 0.56) / 0.13)));
      iris *= 0.85 + 0.15 * sin(atan(di.y, di.x) * 17.0 + dr * 6.0);
      iris = mix(iris, SRGB(0.12, 0.06, 0.03), smoothstep(0.72, 0.98, dr));
      iris = mix(iris, SRGB(0.04, 0.02, 0.015), 1.0 - smoothstep(0.4 - aI, 0.4 + aI, dr));
      vec3 scl = SRGB(0.97, 0.96, 0.975) * (1.0 - 0.12 * smoothstep(0.55, 1.0, length(e)));
      vec3 eye = mix(scl, iris, 1.0 - smoothstep(1.0 - aI, 1.0 + aI, dr));
      eye *= 1.0 - 0.5 * smoothstep(lid - 0.55, lid, e.y);
      float c1 = 1.0 - smoothstep(0.24 - aI, 0.24 + aI, length(di / ir - vec2(-0.32, 0.34)));
      float c2 = 1.0 - smoothstep(0.11 - aI, 0.11 + aI, length(di / ir - vec2(0.36, -0.34)));
      float cl = max(c1, c2 * 0.85);
      eye = mix(eye, vec3(1.0), cl);
      // kirpik çizgisi (dış köşeye doğru kalınlaşır) + kanat
      float ly = e.y - lid;
      float bold = hzBrow.w;
      float lw = mix(0.09, 0.2, smoothstep(-0.6, 1.0, e.x)) + 0.06 * hzEye.x + 0.13 * bold;
      float lash = smoothstep(-0.06 - aE, -0.06 + aE, ly) * (1.0 - smoothstep(lw - aE, lw + aE, ly)) * (1.0 - smoothstep(0.95, 1.05, abs(e.x)));
      float shut = max(hzEye.x, sqz);
      float wy = mix(0.34, 0.06, shut);
      float wt = clamp((e.x - 0.84) / 0.46, 0.0, 1.0);
      float wing = hzLine(hzSeg(e, vec2(0.84, wy + 0.04), vec2(1.3 + 0.12 * bold, wy + 0.32 + 0.08 * bold)), mix(0.085, 0.02, wt) * (1.0 + 0.9 * bold), aE);
      float lower = hzLine(abs(e.y - lidL - 0.035), 0.03, aE) * smoothstep(1.0, 0.3, abs(e.x - 0.15)) * (1.0 - shut);
      float happy = hzLine(abs(e.y - hy) / sqrt(1.0 + hzSq(1.24 * hx)), 0.14, aE) * (1.0 - smoothstep(0.9, 1.02, abs(e.x)));
      float calm = hzLine(abs(e.y - cy) / sqrt(1.0 + hzSq(0.7 * hx)), 0.12, aE) * (1.0 - smoothstep(0.9, 1.02, abs(e.x)));
      vec3 lashC = SRGB(0.1, 0.05, 0.04);
      // dış köşede üç kıvrık kirpik teli (kapak çizgisinden yukarı-dışa)
      float strands = 0.0;
      for (int i = 0; i < 3; i++) {
        float lx = 0.42 + 0.22 * float(i), lc = sqrt(max(0.0, 1.0 - lx * lx));
        float ltop = pow(max(lc, 0.0), 0.62) * 0.93 + 0.1 * lx, lbot = -pow(max(lc, 0.0), 0.85) * 0.72 + 0.06 * lx;
        float lhy = -0.12 + 0.62 * (1.0 - lx * lx), lcy = 0.08 - 0.34 * (1.0 - lx * lx);
        float llid = mix(mix(ltop, mix(lcy + 0.02, lhy, cmp) + 0.03, sqz), lbot * 0.85 + 0.05, hzEye.x);
        vec2 p0 = vec2(lx, llid + 0.06), dir = normalize(vec2(0.3 + 0.35 * float(i), 1.0));
        float h = clamp(dot(e - p0, dir) / 0.26, 0.0, 1.0);
        strands = max(strands, hzLine(length(e - p0 - dir * h * 0.26), mix(0.045, 0.012, h) * (1.0 + 0.8 * hzBrow.w), aE));
      }
      float ow = smoothstep(0.05, 0.35, hzEyeW.x), cw = smoothstep(0.45, 0.9, sqz);
      col = mix(col, lashC, strands * mix(0.85, 0.6, cw));
      col = mix(col, col * SRGB(0.82, 0.64, 0.6), lower * 0.6 * ow);
      col = mix(col, eye, vis * ow);
      col = mix(col, lashC, lash * ow);
      col = mix(col, lashC, wing);
      col = mix(col, lashC, happy * hzEyeW.y * cw);
      col = mix(col, lashC, calm * hzEyeW.z * cw);
      gloss = max(gloss, vis * ow);
      emis += vec3(0.5) * cl * vis * ow;
      // kaşlar: kavisli, içte dolgun, dışa doğru incelen
      float bx = e.x;
      float by = 0.25 + 0.045 * (1.0 - hzSq((bx - 0.25) / 1.1)) + hzBrow.x * 0.042 - hzBrow.y * 0.032 * bx;
      float bw = mix(0.021, 0.0085, smoothstep(-1.0, 1.15, bx)) * (1.0 + 0.35 * bold);
      float brow = hzLine(abs(q.y - by), bw, aa) * (1.0 - smoothstep(0.95, 1.12, abs(bx - 0.1))) * mix(0.75, 1.0, smoothstep(-1.0, -0.7, bx));
      col = mix(col, SRGB(0.2, 0.11, 0.07), brow * 0.95);
      // ağız
      vec2 m = q - vec2(0.0, -0.445);
      vec3 lipC = SRGB(0.85, 0.36, 0.42), lineC = SRGB(0.4, 0.13, 0.15), inner = SRGB(0.4, 0.07, 0.11);
      float W = 0.125, cs = hzMouth.x;
      float sx = clamp(m.x, -W, W);
      float sy = 1.9 * sx * sx - 0.006 + 5.0 * hzSq(max(0.0, abs(sx) - 0.085));
      float sd = abs(m.y - sy) / sqrt(1.0 + hzSq(3.8 * sx));
      float inM = 1.0 - smoothstep(W - 0.012, W + 0.004, abs(m.x));
      float smileL = hzLine(sd, 0.0075 * (1.0 - 0.5 * smoothstep(0.06, 0.12, abs(m.x))), aa) * inM;
      float lipUp = exp(-hzSq(m.x / 0.085) - hzSq((m.y - sy - 0.012) / 0.0095)) * (1.0 - 0.4 * exp(-hzSq(m.x / 0.012) - hzSq((m.y - sy - 0.019) / 0.006)));
      float lipLo = exp(-hzSq(m.x / 0.078) - hzSq((m.y - sy + 0.021) / 0.016));
      float dimple = exp(-hzSq((abs(m.x) - 0.128) / 0.01) - hzSq((m.y - 0.032) / 0.012));
      col = mix(col, mix(lipC, SRGB(0.9, 0.28, 0.4), bold), clamp((0.85 * lipLo + 0.7 * lipUp) * (1.0 + 0.6 * bold), 0.0, 1.0) * cs);
      col = mix(col, col * 1.18, 0.3 * exp(-hzSq((m.x + 0.015) / 0.025) - hzSq((m.y - sy + 0.024) / 0.006)) * cs);
      col = mix(col, col * SRGB(0.82, 0.62, 0.6), dimple * 0.55 * cs);
      col = mix(col, lineC, smileL * cs);
      // açık ağız (gülme / konuşma): hzMouth.y = görünürlük, .z = derinlik, .w = genişlik (gülüş)
      float oa = smoothstep(0.0, 0.25, hzMouth.y);
      float ow2 = mix(0.062, 0.118, hzMouth.w), dep = mix(0.022, 0.12, hzMouth.z);
      float gx = m.x / ow2;
      float gt = 0.012 + 1.35 * m.x * m.x * hzMouth.w + 0.004 * (1.0 - hzMouth.w);
      float gb = gt - dep * sqrt(max(0.0, 1.0 - gx * gx));
      float gin = min(min(gt - m.y, m.y - gb), (1.0 - abs(gx)) * 0.03);
      float gI = smoothstep(-aa, aa, gin), gLip = smoothstep(-aa, aa, gin + 0.013) - gI;
      vec3 gc = mix(inner, SRGB(0.92, 0.45, 0.5), 1.0 - smoothstep(0.03 - aa, 0.03 + aa, length((m - vec2(0.0, gb + 0.016)) / vec2(1.7, 1.0))));
      float tY = gt - 0.017 * mix(0.6, 1.0, hzMouth.z);
      gc = mix(gc, vec3(0.97), smoothstep(tY - aa, tY + aa, m.y));
      col = mix(col, mix(lipC, SRGB(0.9, 0.28, 0.4), bold), gLip * oa);
      col = mix(col, gc, gI * oa);
      gloss = max(gloss, max(gI * oa * 0.6, lipLo * 0.45 * cs));
    }`;
  const KNEE = 'outgoingLight = mix(outgoingLight, 1.0 + (outgoingLight - 1.0) / (1.0 + (outgoingLight - 1.0) * 5.0), step(1.0, outgoingLight));';
  const WRAP = `vec3 hzWrap = vec3(0.0); float hzNL;
          #if NUM_POINT_LIGHTS > 0
          #pragma unroll_loop_start
          for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) { getPointLightInfo( pointLights[ i ], geometryPosition, directLight ); hzNL = dot( geometryNormal, directLight.direction ); hzWrap += directLight.color * ( 0.5 * hzNL + 0.5 - saturate( hzNL ) ); }
          #pragma unroll_loop_end
          #endif
          #if NUM_DIR_LIGHTS > 0
          #pragma unroll_loop_start
          for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) { getDirectionalLightInfo( directionalLights[ i ], directLight ); hzNL = dot( geometryNormal, directLight.direction ); hzWrap += directLight.color * ( 0.5 * hzNL + 0.5 - saturate( hzNL ) ); }
          #pragma unroll_loop_end
          #endif`;
  // ikincil hareket (ceket eteği dalgalanır/geriye uçuşur; saçta yay)
  const FLEX_D = 'attribute float aFlex; uniform vec3 hzOff; uniform float hzFlare;';
  const FLEX_V = 'transformed += hzOff * aFlex; transformed.xz += normalize(transformed.xz + vec2(1e-4)) * hzFlare * aFlex;';
  function makeSkinMat() {
    const m = stencil(vcMat({ color: SKIN, roughness: 0.55, envMapIntensity: 0.75 }));
    const U = { hzEye: { value: new THREE.Vector4() }, hzEyeW: { value: v3(1, 0, 0) }, hzMouth: { value: new THREE.Vector4(1, 0, 0, 0) }, hzBrow: { value: new THREE.Vector4() } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aFace; varying vec2 vFace;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = aFace;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FACE_GLSL)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float hzGloss = 0.0; vec3 hzEmis = vec3(0.0);
          vec2 hzQ = vec2(vFace.x * cos(vFace.y), vFace.y); float hzAA = max(length(fwidth(hzQ)) * 0.7, 1e-4);
          if (vFace.x > -9.0 && abs(vFace.x) < 1.2) hzFace(diffuseColor.rgb, hzGloss, hzEmis, hzQ, hzAA);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.3, hzGloss);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += hzEmis;')
        .replace('#include <opaque_fragment>', `float hzF = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
          outgoingLight += diffuseColor.rgb * vec3(0.6, 0.2, 0.12) * hzF * hzF * 0.38 + vec3(1.0, 0.74, 0.56) * pow(max(hzF, 0.0), 3.0) * 0.12 * (1.0 - hzGloss);
          ${WRAP}
          float hzLow = (vFace.x > -9.0 && abs(vFace.x) < 1.6) ? smoothstep(-0.12, -0.6, vFace.y) : 0.0;
          outgoingLight += (BRDF_Lambert(diffuseColor.rgb) * hzWrap * vec3(0.62, 0.36, 0.28) + reflectedLight.indirectDiffuse * vec3(0.25, 0.1, 0.04) * hzLow) * (1.0 - hzGloss);
          ${KNEE}
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'halaSkin1';
    m.userData.hz = U;
    return m;
  }
  function makeCoatMat(flexU) {   // polar: mat, tüylü, kenarlarda sıcak kadife parıltısı
    const f = fleeceTex();
    const m = stencil(vcMat({ roughness: 0.96, envMapIntensity: 0.45, map: f.map, normalMap: f.normal, normalScale: V2(1.1, 1.1) }));
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, flexU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + FLEX_D).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + FLEX_V);
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float hzF = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
          outgoingLight += diffuseColor.rgb * vec3(1.0, 0.72, 0.66) * (pow(max(hzF, 0.0), 2.2) * 0.55 + 0.04);
          ${WRAP}
          outgoingLight += BRDF_Lambert(diffuseColor.rgb) * hzWrap * vec3(0.35, 0.16, 0.12);
          ${KNEE}
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'halaCoat1';
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    d.onBeforeCompile = sh => { Object.assign(sh.uniforms, flexU); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + FLEX_D).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + FLEX_V); };
    d.customProgramCacheKey = () => 'halaCoatD';
    m.userData.depth = d;
    return m;
  }
  function makeKnitMat() {
    const m = stencil(vcMat({ roughness: 0.62, envMapIntensity: 0.6, normalMap: strandTex(), normalScale: V2(0.25, 0.25) }));
    return rimify(m, 0x9fb0ff, 0.16, 2.4);
  }
  function makeHairMat(flexU) {
    const m = stencil(vcMat({ roughness: 0.48, normalMap: strandTex(), normalScale: V2(0.5, 0.5), envMapIntensity: 0.6, side: THREE.DoubleSide }));
    const vp = sh => { Object.assign(sh.uniforms, flexU); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFlex; uniform vec3 hzOff;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += hzOff * aFlex;'); };
    m.onBeforeCompile = sh => {
      vp(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb *= 0.3;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float hzF = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
          outgoingLight += vec3(1.0, 0.78, 0.6) * pow(max(hzF, 0.0), 3.0) * 0.14;
          // saç parlaklık bandı (Kajiya-Kay benzeri): tel yönü = doku v yönü, ekran türevlerinden
          #if NUM_DIR_LIGHTS > 0
          {
            vec3 hzV = normalize(vViewPosition);
            vec2 duvx = dFdx(vNormalMapUv), duvy = dFdy(vNormalMapUv);
            vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
            vec3 hzT = dpx * duvy.x - dpy * duvx.x;
            hzT = hzT - normal * dot(hzT, normal);
            if (dot(hzT, hzT) > 1e-12) {
              hzT = normalize(hzT);
              vec3 hzL = directionalLights[0].direction, hzH = normalize(hzL + hzV);
              float lit = smoothstep(-0.15, 0.45, dot(normal, hzL));
              float t1 = dot(normalize(hzT + normal * 0.12), hzH), t2 = dot(normalize(hzT - normal * 0.22), hzH);
              float s1 = pow(max(0.0, 1.0 - t1 * t1), 90.0), s2 = pow(max(0.0, 1.0 - t2 * t2), 18.0);
              outgoingLight += directionalLights[0].color * lit * (vec3(1.0, 0.9, 0.78) * s1 * 0.22 + diffuseColor.rgb * s2 * 0.55);
            }
          }
          #endif
          ${KNEE}
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'halaHair3';
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    d.onBeforeCompile = vp; d.customProgramCacheKey = () => 'halaHairD';
    m.userData.depth = d;
    return m;
  }
  function makeBandMat(flexU) {   // pamuklu bandana: desen dokusu, yumuşak kumaş parıltısı, uçlar saçla birlikte yaylanır
    const m = stencil(vcMat({ map: bandTex(), roughness: 0.78, envMapIntensity: 0.5 }));
    const vp = sh => { Object.assign(sh.uniforms, flexU); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFlex; uniform vec3 hzOff;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += hzOff * aFlex;'); };
    m.onBeforeCompile = sh => {
      vp(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float hzF = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
          outgoingLight += vec3(0.55, 0.5, 0.62) * pow(max(hzF, 0.0), 2.5) * 0.22;
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'halaBand1';
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    d.onBeforeCompile = vp; d.customProgramCacheKey = () => 'halaBandD';
    m.userData.depth = d;
    return m;
  }
  function makeGlassMat() {   // parlak çerçeve + hafif yansımalı camlar (gökyüzü şeridi + kenar parıltısı)
    const m = stencil(vcMat({ roughness: 0.12, metalness: 0.25, envMapIntensity: 1.8 }));
    m.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float hzF = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
          vec3 hzR = reflect(-normalize(vViewPosition), normal);
          float hzS = smoothstep(0.55, 0.95, sin(hzR.x * 4.0 + hzR.y * 6.0 + 0.6));
          outgoingLight += vec3(0.82, 0.9, 1.0) * (pow(max(hzF, 0.0), 2.0) * 0.4 + hzS * 0.32 * smoothstep(0.15, 0.6, normal.z));
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'halaGlass1';
    return m;
  }
  let GOLD = null;
  const goldMat = () => GOLD || (GOLD = keep(stencil(new THREE.MeshStandardMaterial({ color: 0xffd27a, metalness: 1, roughness: 0.28, envMapIntensity: 1.4, vertexColors: true }))));

  // ── Poz kanalları ──
  const CHN = ['bX', 'bY', 'bZ', 'bRX', 'bRY', 'bRZ', 'pRX', 'pRY', 'pRZ', 'cRX', 'cRY', 'cRZ', 'kRX', 'kRY', 'kRZ',
    'aLX', 'aLY', 'aLZ', 'fL', 'fLZ', 'wLX', 'wLZ', 'aRX', 'aRY', 'aRZ', 'fR', 'fRZ', 'wRX', 'wRZ',
    'tLX', 'tLY', 'tLZ', 'sL', 'ftL', 'tRX', 'tRY', 'tRZ', 'sR', 'ftR'];
  const C = {}; CHN.forEach((n, i) => { C[n] = i; });
  const NCH = CHN.length;
  const K = o => { const a = new Float32Array(NCH).fill(NaN); for (const k in o) a[C[k]] = o[k]; return a; };
  const BASE = new Float32Array(NCH);
  Object.entries({ kRX: 0.04, aLX: -0.04, aLY: 0.12, aLZ: 0.13, fL: -0.42, fLZ: -0.12, aRX: -0.04, aRY: -0.12, aRZ: -0.13, fR: -0.42, fRZ: 0.12, wLZ: -0.12, wRZ: 0.12, wLX: -0.1, wRX: -0.1,
    tLZ: 0.02, tRZ: -0.02 }).forEach(([k, v]) => { BASE[C[k]] = v; });
  function mixK(P, Kf, w, legW) {   // NaN = o kanala dokunma
    const lw = legW === undefined ? w : legW;
    for (let i = 0; i < NCH; i++) { const v = Kf[i]; if (v === v) P[i] += (v - P[i]) * (i >= C.tLX ? lw : w); }
  }
  const POSE = {
    // dizlerin üstüne çöküp sarılma (kollar Feza'nın sırtında buluşur)
    hug: K({ bY: -0.41, bRX: 0.0, pRX: 0.08, cRX: 0.24, kRX: 0.12, kRZ: 0.28, kRY: -0.12,
      aLX: -1.28, aLY: -0.62, aLZ: 0.12, fL: -0.35, fLZ: -1.05, wLZ: -0.2, aRX: -1.28, aRY: 0.62, aRZ: -0.12, fR: -0.35, fRZ: 1.05, wRZ: 0.2,
      tLX: -1.45, tLZ: 0.08, sL: 1.42, ftL: 0.05, tRX: 0.15, tRZ: -0.06, sR: 1.62, ftR: 0.7 }),
    kneel: K({ bY: -0.41, pRX: 0.05, cRX: 0.2, kRX: 0.2, tLX: -1.45, tLZ: 0.1, sL: 1.42, ftL: 0.05, tRX: 0.15, tRZ: -0.06, sR: 1.62, ftR: 0.7,
      aLX: -0.4, aLZ: 0.2, fL: -1.2 }),
    point: K({ aRX: -1.62, aRY: 0.08, aRZ: -0.05, fR: -0.06, wRX: -0.25, cRY: -0.12, kRY: -0.05, kRX: -0.06,
      aLX: 0.22, aLY: 0.25, aLZ: 0.5, fL: -1.75, fLZ: 0.2, wLX: 0.2, pRZ: 0.05, bX: 0.02 }),
    shield: K({ aLX: -1.95, aLY: 0.1, aLZ: 0.85, fL: -0.25, aRX: -1.95, aRY: -0.1, aRZ: -0.85, fR: -0.25, wLX: -0.5, wRX: -0.5,
      cRX: -0.12, kRX: -0.16, bRX: -0.04, tLX: -0.25, sL: 0.3, tRX: 0.25, sR: 0.05, tLZ: 0.12, tRZ: -0.12 }),
    cheer: K({ aLX: -2.75, aLZ: 0.42, fL: -0.3, aRX: -2.75, aRZ: -0.42, fR: -0.3, cRX: -0.08, kRX: -0.18, wLX: -0.3, wRX: -0.3 }),
    throwA: K({ aRX: -2.55, aRY: -0.25, aRZ: -0.35, fR: -1.35, wRX: 0.4, cRY: -0.5, pRY: -0.15, kRY: 0.35, bRX: -0.05,
      aLX: -1.0, aLZ: 0.35, fL: -0.5, tLX: -0.35, sL: 0.2, tRX: 0.2, sR: 0.25 }),
    throwB: K({ aRX: -1.25, aRY: 0.25, aRZ: -0.1, fR: -0.15, wRX: -0.2, cRY: 0.42, pRY: 0.15, kRY: -0.2, bRX: 0.1, kRX: 0.12,
      aLX: 0.35, aLZ: 0.3, fL: -0.6, tLX: -0.4, sL: 0.25, tRX: 0.3, sR: 0.4 }),
    squat: K({ bY: -0.2, bRX: 0.12, cRX: 0.28, kRX: -0.15, tLX: -0.85, sL: 1.3, ftL: -0.45, tRX: -0.85, sR: 1.3, ftR: -0.45, tLZ: 0.12, tRZ: -0.12,
      aLX: -0.85, aLY: -0.42, aLZ: 0.1, fL: -0.6, aRX: -0.85, aRY: 0.42, aRZ: -0.1, fR: -0.6, wLX: -0.6, wRX: -0.6 }),
    hips: K({ aLX: 0.25, aLY: 0.3, aLZ: 0.55, fL: -1.8, fLZ: 0.25, aRX: 0.25, aRY: -0.3, aRZ: -0.55, fR: -1.8, fRZ: -0.25, wLX: 0.3, wRX: 0.3, pRZ: 0.05, kRZ: 0.08 }),
    tuck: K({ aLX: -2.1, aLY: -0.3, aLZ: 0.42, fL: -2.15, fLZ: -0.2, wLX: 0.2, kRZ: 0.16, kRY: 0.12 }),
    clasp: K({ aLX: -0.38, aLY: -0.45, aLZ: 0.06, fL: -1.0, fLZ: -0.55, aRX: -0.38, aRY: 0.45, aRZ: -0.06, fR: -1.0, fRZ: 0.55, wLX: 0.1, wRX: 0.1, kRZ: 0.1 }),
    wave: K({ aRX: -2.5, aRZ: -0.55, fR: -0.55, wRX: -0.1, kRZ: -0.08 }),
    pet: K({ bY: -0.13, bRX: 0.2, pRX: 0.1, cRX: 0.32, kRX: 0.2, tLX: -0.65, sL: 0.95, ftL: -0.3, tRX: -0.15, sR: 0.55, ftR: -0.2, tLZ: 0.08, tRZ: -0.08,
      aLX: 0.15, aLZ: 0.35, fL: -1.6, fLZ: 0.2 }),
  };

  // ── Model örneği ──
  const S = {
    root: null, mesh: null, B: null, x: 0, z: 0, y: 0, face: 0, ctx: null, L: null, t: 0, vel: 0, vx: 0, vz: 0,
    act: null, side: 1, stuck: 0, lastD: 0, fx: 0, fz: 0, fvx: 0, fvz: 0, still: 0, prevTele: false,
    cd: { throw: 3, hug: 0, shield: 0, praise: 8, clap: 4, point: 20, ready: 0, love: 60, pasta: 12, pet: 20 },
    hugW: 0, pointQ: null, lastKey: {}, chargeWasFull: false, teamHop: 0, look: null,
  };
  const api = { charge: 0 };
  const M = {   // animasyon durumu
    P: new Float32Array(NCH), Q: new Float32Array(NCH), ph: 0, wMove: 0, run: 0, idleT: 0, fid: -1, fidU: 0, fidW: 0,
    blinkT: 2, blinkDur: 0, sacT: 0, sacX: 0, sacY: 0, lookX: 0, lookY: 0, eyeW: v3(1, 0, 0), mouth: new THREE.Vector4(1, 0, 0, 0), brow: new THREE.Vector4(),
    squint: 0, talk: 0, talkPh: 0, hOff: v3(), hVel: v3(), hPrev: null, hPrevV: v3(), flare: 0, cOff: v3(),
  };
  const face = { blink: 0, happy: 0, calm: 0, grin: 0, talk: 0, o: 0, browR: 0, browW: 0, blush: 0, squint: 0, look: 0, lookX: 0, lookY: 0 };
  let U = null, HU = null, CU = null;
  const _v = v3(), _w = v3(), _a = v3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();

  function buildModel() {
    const body = buildBody();
    const root = new THREE.Group(); root.name = 'aytugHala';
    const wy = []; BONES.forEach((b, i) => { wy[i] = b[3] + (b[1] >= 0 ? wy[b[1]] : 0); });   // bağlama pozu dünya y → RY
    const bones = BONES.map((b, i) => { const o = new THREE.Bone(); o.name = b[0]; o.position.set(b[2], RY(wy[i]) - (b[1] >= 0 ? RY(wy[b[1]]) : 0), b[4]); o.rotation.order = 'YXZ'; return o; });
    BONES.forEach((b, i) => { if (b[1] >= 0) bones[b[1]].add(bones[i]); });
    root.add(bones[0]); root.updateMatrixWorld(true);
    const skel = new THREE.Skeleton(bones);
    CU = { hzOff: { value: v3() }, hzFlare: { value: 0 } };
    HU = { hzOff: { value: v3() } };
    const skinMat = makeSkinMat(), coatMat = makeCoatMat(CU), knitMat = makeKnitMat(), hairMat = makeHairMat(HU);
    U = skinMat.userData.hz;
    const sk = (geo, m) => { const o = new THREE.SkinnedMesh(geo, m); root.add(o); o.bind(skel); o.frustumCulled = false; o.castShadow = true; return o; };
    sk(body.skin, skinMat);
    const coat = sk(body.coat, coatMat); coat.customDepthMaterial = coatMat.userData.depth;
    sk(body.knit, knitMat);
    const apronMat = stencil(vcMat({ roughness: 0.9, envMapIntensity: 0.35 })); keep(apronMat);
    sk(body.apron, apronMat);
    const B = {}; BONES.forEach((b, i) => { B[b[0]] = bones[i]; });
    const hair = new THREE.Mesh(body.hair, hairMat); hair.castShadow = true; hair.frustumCulled = false; hair.customDepthMaterial = hairMat.userData.depth;
    B.head.add(hair);
    const band = new THREE.Mesh(body.band, makeBandMat(HU)); band.castShadow = true; band.frustumCulled = false; band.customDepthMaterial = band.material.userData.depth; B.head.add(band);
    const ear = new THREE.Mesh(keep(earringGeo()), goldMat()); ear.frustumCulled = false; B.head.add(ear);
    const headC = new THREE.Object3D(); headC.position.copy(HC); B.head.add(headC);
    const handR = new THREE.Object3D(); handR.position.set(0, -0.08, 0.01); B.handR.add(handR);
    const handL = new THREE.Object3D(); handL.position.set(0, -0.08, 0.01); B.handL.add(handL);
    // elde Pasta Topu (fırlatırken görünür)
    const held = new THREE.Mesh(pieGeo(), pieMat()); held.scale.setScalar(0.9); held.position.set(0, -0.09, 0.035); held.visible = false; held.castShadow = true; B.handR.add(held);
    root.traverse(o => { if (o.isMesh) { o.renderOrder = 5; o.receiveShadow = false; } });
    S.B = B; S.headC = headC; S.handR = handR; S.handL = handL; S.held = held; S.skin = skinMat;
    return root;
  }

  // ── Hamur topu (fırlatılan, un tozlu yumuşak hamur; sersemletir, zarar vermez) ──
  let PIE_G = null, PIE_M = null;
  function pieGeo() {
    return PIE_G || (PIE_G = keep(kitGeo(k => {
      k.add(GS(14), 0xf0dcb4, [0, 0, 0], 0, [0.085, 0.072, 0.085]);                                   // hamur
      k.add(GS(12, 8), 0xfff6e2, [-0.02, 0.045, 0.015], 0, [0.05, 0.026, 0.05]);                      // un tozu
      k.add(GS(10, 7), 0xe2c892, [0.045, -0.02, 0.03], 0, [0.03, 0.026, 0.03]);                       // hafif kabarcık
      k.add(GS(10, 7), 0xfffaf0, [0.03, 0.03, -0.04], 0, 0.016);                                      // un lekesi
    })));
  }
  const pieMat = () => PIE_M || (PIE_M = keep(rimify(vcMat({ roughness: 0.85, envMapIntensity: 0.3 }), 0xfff3dc, 0.2)));
  const PIES = [];
  function throwPie(x0, y0, z0, e) {
    let p = PIES.find(q => !q.on);
    if (!p) { if (PIES.length >= 4) return; const m = new THREE.Mesh(pieGeo(), pieMat()); m.castShadow = true; m.scale.setScalar(1.6); scene.add(m); p = { m }; PIES.push(p); }
    if (!p.m.parent) scene.add(p.m);
    const tx = e.x, tz = e.z, d = Math.hypot(tx - x0, tz - z0);
    Object.assign(p, { on: true, t: 0, dur: clamp(0.45 + d * 0.055, 0.5, 0.95), x0, y0, z0, x1: tx, z1: tz, y1: Math.min(0.9, (e.height || 1) * 0.6), h: 1.1 + d * 0.12, e, spin: frand(-12, 12) });
    p.m.visible = true; p.m.position.set(x0, y0, z0);
  }
  function piesStep(dt) {
    for (const p of PIES) {
      if (!p.on) continue;
      p.t += dt; const u = Math.min(1, p.t / p.dur);
      p.m.position.set(lerp(p.x0, p.x1, u), lerp(p.y0, p.y1, u) + p.h * 4 * u * (1 - u), lerp(p.z0, p.z1, u));
      p.m.rotation.set(p.t * p.spin * 0.6, p.t * 3, p.t * p.spin);
      p.tr = (p.tr || 0) - dt;
      if (p.tr <= 0 && S.ctx && S.ctx.api) { p.tr = 0.06; S.ctx.api.burst('sparkle', p.m.position.x, p.m.position.y, p.m.position.z, { color: '#ffc2dc', count: 2 }); }
      if (u >= 1) { p.on = false; p.m.visible = false; pieSplat(p); }
    }
  }
  function pieSplat(p) {
    const A = S.ctx && S.ctx.api; if (!A) return;
    const x = p.x1, z = p.z1, y = p.y1 + 0.2;
    A.burst('foam', x, y, z, { color: '#fff1f6', speed: 2.5 });
    A.burst('confetti', x, y + 0.3, z, {});
    A.burst('hearts', x, y + 0.4, z, { count: 6 });
    A.fx('ring', x, z, { r0: 0.2, r1: 1.4, dur: 0.35, color: '#ffc6da', width: 0.3 });
    A.sfx('splat', { x, z, vol: 0.7, pitch: frand(1.05, 1.25) });
    const P = S.ctx.P, dmg = Math.max(2, Math.round((A.heroDamage() || 10) * 0.45));
    for (const e of A.enemiesNear(x, z, 1.4) || []) {
      if (!e || e.dead) continue;
      // Feza hep kahraman: Pasta Topu hiçbir huysuzu tek başına neşelendirmez (son dokunuş Feza'nın)
      const n = Math.min(e.boss ? Math.round(dmg * 0.5) : dmg, (e.hp | 0) - 1);
      if (n > 0) A.damage(e, n, { kind: 'pasta', fromX: P.pos.x, fromZ: P.pos.z, kb: 0.25 });
    }
  }

  // ── Polar Kalkan baloncuğu ──
  let SHIELD = null;
  function shieldMesh() {
    if (SHIELD) return SHIELD;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uT: { value: 0 }, uA: { value: 0 } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vP = position; vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -w.xyz; gl_Position = projectionMatrix * w; }',
      fragmentShader: `uniform float uT, uA; varying vec3 vN; varying vec3 vV; varying vec3 vP;
        float hs(vec2 p){ p.y -= 0.25*sqrt(abs(p.x)); return length(p) - 0.32; }
        void main(){
          float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
          float rim = pow(f, 2.2);
          vec2 uv = vec2(atan(vP.x, vP.z) * 2.6, vP.y * 3.2 - uT * 0.5);
          vec2 cell = fract(uv) - 0.5; float h = smoothstep(0.04, -0.02, hs(cell * vec2(1.0, -1.0) * 1.4));
          float fuzz = 0.5 + 0.5 * sin(vP.y * 40.0 + uT * 3.0) * sin(atan(vP.x, vP.z) * 30.0);
          vec3 col = mix(vec3(1.0, 0.42, 0.38), vec3(1.0, 0.75, 0.85), rim);
          float a = (0.025 + 0.7 * rim + 0.16 * h * (0.25 + 0.75 * rim) + 0.03 * fuzz * rim) * uA;
          gl_FragColor = vec4(col * a * 1.6, 1.0);
        }`,
    });
    SHIELD = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), m);
    SHIELD.frustumCulled = false; SHIELD.renderOrder = 30; SHIELD.visible = false;
    return keep(SHIELD);
  }

  // ── Animasyon ──
  function applyPose(p) {
    const B = S.B;
    B.root.position.set(p[C.bX], p[C.bY], p[C.bZ]); B.root.rotation.set(p[C.bRX], p[C.bRY], p[C.bRZ]);
    B.hips.rotation.set(p[C.pRX], p[C.pRY], p[C.pRZ]);
    B.chest.rotation.set(p[C.cRX], p[C.cRY], p[C.cRZ]);
    B.head.rotation.set(p[C.kRX], p[C.kRY], p[C.kRZ]);
    B.armL.rotation.set(p[C.aLX], p[C.aLY], p[C.aLZ]); B.foreL.rotation.set(p[C.fL], 0, p[C.fLZ]); B.handL.rotation.set(p[C.wLX], 0, p[C.wLZ]);
    B.armR.rotation.set(p[C.aRX], p[C.aRY], p[C.aRZ]); B.foreR.rotation.set(p[C.fR], 0, p[C.fRZ]); B.handR.rotation.set(p[C.wRX], 0, p[C.wRZ]);
    B.thighL.rotation.set(p[C.tLX], p[C.tLY], p[C.tLZ]); B.shinL.rotation.set(p[C.sL], 0, 0); B.footL.rotation.set(p[C.ftL], 0, 0);
    B.thighR.rotation.set(p[C.tRX], p[C.tRY], p[C.tRZ]); B.shinR.rotation.set(p[C.sR], 0, 0); B.footR.rotation.set(p[C.ftR], 0, 0);
  }
  function idlePose(p, t) {
    p.set(BASE);
    const br = Math.sin(t * 2.1), sw = Math.sin(t * 0.7);
    // nefes + ağırlık bir ayakta (kontrapost), yavaşça diğerine geçer
    p[C.cRX] += 0.022 * br; p[C.aLZ] += 0.018 * br; p[C.aRZ] -= 0.018 * br; p[C.bY] += 0.004 * br; p[C.kRX] -= 0.014 * br;
    const wgt = Math.sin(t * 0.35) * 0.9;
    p[C.pRZ] = 0.045 * wgt; p[C.bX] = -0.018 * wgt; p[C.cRZ] = -0.035 * wgt; p[C.kRZ] = 0.04 * wgt + 0.02 * Math.sin(t * 0.9 + 1);
    p[C.tLZ] += -0.04 * wgt; p[C.tRZ] += -0.04 * wgt;
    p[C.sL] = 0.12 * Math.max(0, wgt) + 0.02; p[C.tLX] = -0.06 * Math.max(0, wgt);
    p[C.sR] = 0.12 * Math.max(0, -wgt) + 0.02; p[C.tRX] = -0.06 * Math.max(0, -wgt);
    p[C.bY] -= 0.006 * Math.abs(wgt);
    p[C.kRY] = 0.05 * sw;
  }
  function walkPose(p, ph, m, run) {
    p.set(BASE);
    const s = Math.sin(ph), c = Math.cos(ph), A = lerp(0.48, 0.8, run);
    p[C.bY] = m * (lerp(0.022, 0.06, run) * Math.abs(c) - lerp(0.012, 0.035, run)); p[C.bRX] = lerp(0.04, 0.17, run) * m;
    p[C.pRY] = 0.14 * s * m; p[C.cRY] = -0.2 * s * m; p[C.pRZ] = lerp(0.07, 0.04, run) * c * m; p[C.cRZ] = -0.03 * c * m;
    p[C.kRX] = -0.04 - 0.12 * run * m; p[C.kRY] = 0.07 * s * m;
    p[C.tLX] = -A * s * m; p[C.tRX] = A * s * m;
    p[C.sL] = m * (0.12 + lerp(0.7, 1.35, run) * Math.pow(Math.max(0, -c), 0.8)); p[C.sR] = m * (0.12 + lerp(0.7, 1.35, run) * Math.pow(Math.max(0, c), 0.8));
    p[C.ftL] = 0.2 * Math.max(0, s) * m; p[C.ftR] = 0.2 * Math.max(0, -s) * m;
    p[C.aLX] = 0.04 + lerp(0.45, 0.85, run) * s * m; p[C.aLZ] = 0.12 + 0.05 * run; p[C.fL] = -0.25 - lerp(0.3, 1.25, run) * m;
    p[C.aRX] = 0.04 - lerp(0.45, 0.85, run) * s * m; p[C.aRZ] = -0.12 - 0.05 * run; p[C.fR] = -0.25 - lerp(0.3, 1.25, run) * m;
  }
  const FIDGETS = ['look', 'tuck', 'hips', 'clasp', 'wave'];
  function fidget(p, name, u, E) {
    const ss = Math.sin(u * TAU);
    if (name === 'look') { p[C.kRY] += 0.5 * ss * E; face.look = E; face.lookX = ss * 1.1 * E; }
    else if (name === 'tuck') { const k = bump(u, 0, 0.25, 0.7, 1); mixK(p, POSE.tuck, k * E); face.happy = 0; face.squint = 0.25 * k; }
    else if (name === 'hips') { mixK(p, POSE.hips, E); p[C.pRZ] += 0.04 * Math.sin(u * TAU * 2) * E; face.grin = 0.45 * E; face.browR = 0.4 * E; }
    else if (name === 'clasp') { mixK(p, POSE.clasp, E); p[C.kRZ] += 0.08 * ss * E; face.happy = 0.8 * E; face.blush = E; }
    else if (name === 'wave') { mixK(p, POSE.wave, E); p[C.fR] += 0.45 * Math.sin(u * Math.PI * 10) * E; p[C.aRY] = 0.3 * Math.sin(u * Math.PI * 10) * E; face.grin = E; face.happy = E; }
  }
  // kolu dünya noktasına uzat (düz kol): kemiğin ebeveyn uzayında yön → (x, z) Euler
  function aimArm(bone, target, w, out) {
    bone.parent.updateWorldMatrix(true, false);
    _v.copy(target); bone.parent.worldToLocal(_v); _v.sub(bone.position);
    const L = _v.length(); if (L < 1e-4) return;
    _v.divideScalar(L);
    const z = Math.asin(clamp(_v.x, -1, 1)), cz = Math.max(1e-3, Math.cos(z)), x = Math.atan2(-_v.z / cz, -_v.y / cz);
    out[0] = x; out[1] = z; out[2] = w;
  }
  const AIM = { L: [0, 0, 0], R: [0, 0, 0] };

  function animate(dt) {
    const t = S.t, P = M.P, Q = M.Q, act = S.act;
    for (const k in face) face[k] = 0;
    const mv = clamp(S.vel / 5.2, 0, 1), run = sstep(2.6, 4.6, S.vel);
    M.wMove = damp(M.wMove, S.vel > 0.25 ? 1 : 0, 10, dt);
    // adım hızı yürüme hızına bağlı (ayak kaymasın): bir döngüde ~4·bacak·sin(genlik) metre
    M.ph += dt * (S.vel > 0.05 ? clamp(TAU * S.vel / (4 * 0.78 * Math.sin(lerp(0.48, 0.8, run))), 4.5, 15) : 0);
    idlePose(P, t);
    if (M.wMove > 0.01) { walkPose(Q, M.ph, Math.max(0.35, mv), run); for (let i = 0; i < NCH; i++) P[i] += (Q[i] - P[i]) * M.wMove; }
    // boşta kıpırdanmalar
    M.idleT = M.wMove < 0.1 && !act ? M.idleT + dt : 0;
    let fidTarget = 0;
    if (M.idleT > 3) {
      const ft = M.idleT - 3, per = 5.5, len = 3, i = Math.floor(ft / per), u = (ft - i * per) / len;
      if (u < 1) { M.fid = (i * 3 + 1) % FIDGETS.length; M.fidU = u; fidTarget = 1; }
    }
    M.fidW = damp(M.fidW, fidTarget, fidTarget ? 5 : 9, dt);
    if (M.fidW > 0.01 && M.fid >= 0) fidget(P, FIDGETS[M.fid], M.fidU, M.fidW * bump(M.fidU, 0, 0.15, 0.85, 1));
    face.grin = Math.max(face.grin, 0.15);
    if (S.expr && S.t < S.expr.until) {   // hikâye ifadesi (HALA.expr)
      const n = S.expr.name, w = Math.min(1, (S.expr.until - S.t) / 0.25, (S.t - S.expr.from) / 0.2);
      if (n === 'mutlu') { face.happy = w; face.grin = w; face.blush = w; }
      else if (n === 'saskin') { face.o = w; face.browR = w; face.squint = 0; face.grin = 0; }
      else if (n === 'sevgi') { face.calm = w; face.grin = 0.5 * w; face.blush = w; }
      else if (n === 'merak') { face.browR = 0.7 * w; face.browW = 0.3 * w; face.look = w; face.lookX = 0.6; face.lookY = 0.3; }
      else if (n === 'uzgun') { face.browW = w; face.grin = 0; face.squint = 0.2 * w; }
    }
    // eylem pozları
    AIM.L[2] = AIM.R[2] = 0;
    if (act) actPose(act, P, Q, t, dt);
    // Feza'ya bak (baş + göz)
    if (S.look && (!act || act.look)) {
      const dx = S.look.x - S.x, dz = S.look.z - S.z, a = angDiff(S.face, Math.atan2(dx, dz));
      const k = clamp(a, -1.1, 1.1);
      P[C.kRY] += k * 0.65; P[C.cRY] += k * 0.25;
      face.look = Math.max(face.look, 0.6); face.lookX = clamp(k * 1.2, -1, 1);
      const dd = Math.hypot(dx, dz); face.lookY = clamp(-0.5 + 0.3 * sstep(0.5, 4, dd), -1, 1);
      P[C.kRX] += 0.18 * (1 - sstep(0.5, 3, dd));
    }
    if (S.qaPose && POSE[S.qaPose.name]) mixK(P, POSE[S.qaPose.name], S.qaPose.w);
    // yumuşatma: eylem geçişlerinde ani sıçrama olmasın (gövde dönüşü açı olarak)
    const PS = M.PS || (M.PS = Float32Array.from(P));
    if (dt <= 0) PS.set(P);
    else {
      const ks = 1 - Math.exp(-dt * 20);
      for (let i = 0; i < NCH; i++) PS[i] += (i === C.bRY ? angDiff(PS[i], P[i]) : P[i] - PS[i]) * ks;
    }
    applyPose(PS);
    // kol hedefleme (el ele, kaldırma)
    if (AIM.L[2] > 0.01 || AIM.R[2] > 0.01) {
      S.root.updateMatrixWorld(true);
      for (const sd of ['L', 'R']) {
        const a = AIM[sd]; if (a[2] <= 0.01) continue;
        const arm = S.B['arm' + sd], fore = S.B['fore' + sd];
        const tx = arm.rotation.x, tz = arm.rotation.z;
        aimArm(arm, a.target, a[2], a);
        arm.rotation.set(lerp(tx, a[0], a[2]), arm.rotation.y * (1 - a[2]), lerp(tz, a[1], a[2]));
        fore.rotation.x *= 1 - a[2] * 0.85; fore.rotation.z *= 1 - a[2];
      }
    }
    // ── yüz ──
    M.blinkT -= dt;
    if (M.blinkT <= 0) { M.blinkDur = 0.16; M.blinkT = Math.random() < 0.2 ? 0.28 : 2 + Math.random() * 3.5; }
    let bl = 0;
    if (M.blinkDur > 0) { M.blinkDur -= dt; const u = 1 - M.blinkDur / 0.16; bl = u < 0.35 ? u / 0.35 : u < 0.5 ? 1 : 1 - (u - 0.5) / 0.5; }
    const closed = clamp(face.happy + face.calm, 0, 1);
    const blink = Math.max(bl * (1 - closed), face.blink);
    const k = 1 - Math.exp(-20 * dt);
    M.eyeW.x += (clamp(1 - closed, 0, 1) - M.eyeW.x) * k; M.eyeW.y += (clamp(face.happy, 0, 1) - M.eyeW.y) * k; M.eyeW.z += (clamp(face.calm, 0, 1) - M.eyeW.z) * k;
    // konuşma: Aytuğ Hala anlatıcıdır; bir cümle çalarken ağzı oynar
    const talking = typeof AUD !== 'undefined' && AUD && AUD.current ? 1 : 0;
    M.talk = damp(M.talk, talking, 12, dt);
    M.talkPh += dt * (9 + 3 * Math.sin(t * 1.7));
    const syll = M.talk * (0.35 + 0.65 * Math.abs(Math.sin(M.talkPh)) * (0.6 + 0.4 * Math.sin(M.talkPh * 0.37 + 1)));
    const grin = clamp(face.grin, 0, 1), openW = clamp(Math.max(sstep(0.35, 0.6, grin), M.talk * 0.999), 0, 1);
    const dep = clamp(Math.max(grin * 0.8, syll * 0.75 + face.o * 0.6), 0, 1), wid = clamp(Math.max(grin, 0.25 + 0.3 * syll), 0, 1);
    M.mouth.x += (1 - openW - M.mouth.x) * k; M.mouth.y += (openW - M.mouth.y) * k;
    M.mouth.z += (dep - M.mouth.z) * Math.min(1, k * 1.6); M.mouth.w += (wid - M.mouth.w) * k;
    M.brow.x += (face.browR + 0.25 * M.talk * Math.abs(Math.sin(M.talkPh * 0.5)) - M.brow.x) * k; M.brow.y += (face.browW - M.brow.y) * k;
    M.brow.z += (Math.max(face.blush, 0.25) - M.brow.z) * k;
    M.squint += (face.squint - M.squint) * k;
    M.sacT -= dt;
    if (M.sacT <= 0) { M.sacT = 0.6 + Math.random() * 2.2; M.sacX = (Math.random() - 0.5) * 0.45; M.sacY = (Math.random() - 0.5) * 0.25; }
    let lx = M.sacX, ly = M.sacY + 0.05;
    if (face.look) { lx = lerp(lx, face.lookX, face.look); ly = lerp(ly, face.lookY, face.look); }
    else if (typeof camera !== 'undefined') {   // boşken kameraya (oyuncuya) sıcak bakış
      S.headC.getWorldPosition(_w); _v.copy(camera.position); S.headC.worldToLocal(_v);
      if (_v.z > 0.05) { lx = lerp(lx, clamp(Math.atan2(_v.x, _v.z) / 0.6, -1, 1), 0.7); ly = lerp(ly, clamp(Math.atan2(_v.y, Math.hypot(_v.x, _v.z)) / 0.8, -1, 1), 0.6); }
    }
    M.lookX = damp(M.lookX, clamp(lx, -1, 1), 16, dt); M.lookY = damp(M.lookY, clamp(ly, -1, 1), 16, dt);
    U.hzEye.value.set(blink, M.lookX, M.lookY, M.squint);
    U.hzEyeW.value.copy(M.eyeW); U.hzMouth.value.copy(M.mouth); U.hzBrow.value.copy(M.brow);
    S.root.updateMatrixWorld(true);
    // ── saç yayı + ceket eteği ──
    S.headC.getWorldPosition(_v);
    if (!M.hPrev || dt <= 0) { M.hPrev = (M.hPrev || v3()).copy(_v); M.hPrevV.set(0, 0, 0); }
    else {
      _w.copy(_v).sub(M.hPrev).divideScalar(dt);
      const acc = _a.copy(_w).sub(M.hPrevV).divideScalar(dt); M.hPrevV.copy(_w); M.hPrev.copy(_v);
      if (acc.lengthSq() > 900) acc.setLength(30);
      S.B.head.getWorldQuaternion(_q).invert(); acc.applyQuaternion(_q);
      const tz = -0.012 * run;
      // kıvırcık bukleler: daha yumuşak, daha az sönümlü yay → adımlarda hafifçe zıplar
      M.hVel.x += (-(M.hOff.x) * 95 - M.hVel.x * 5 - acc.x * 0.4) * dt;
      M.hVel.y += (-(M.hOff.y) * 95 - M.hVel.y * 4.5 - acc.y * 0.45) * dt;
      M.hVel.z += (-(M.hOff.z - tz) * 95 - M.hVel.z * 5 - acc.z * 0.4) * dt;
      M.hOff.addScaledVector(M.hVel, dt);
      if (M.hOff.length() > 0.045) M.hOff.setLength(0.045);
    }
    HU.hzOff.value.copy(M.hOff);
    const jump = S.y > 0.02 ? 1 : 0;
    M.flare = damp(M.flare, 0.006 * mv + (act && act.k === 'dance' ? 0.012 : 0) + 0.01 * jump, 5, dt);
    M.cOff.set(0, 0.004 * jump - 0.003 * run * Math.abs(Math.sin(M.ph)), -0.012 * mv);
    CU.hzOff.value.copy(M.cOff); CU.hzFlare.value = M.flare;
  }

  // ── Eylemler ──
  function startAct(k, o = {}) {
    if (S.act && S.act.end) { try { S.act.end(S.act, true); } catch (e) { /* yut */ } }
    S.act = Object.assign({ k, t: 0, ph: 0, phT: 0, look: false }, o);
    if (S.held) S.held.visible = false;
    if (SHIELD) SHIELD.visible = false;
    return S.act;
  }
  function endAct() {
    const a = S.act; S.act = null;
    if (S.held) S.held.visible = false;
    if (SHIELD) SHIELD.visible = false;
    if (a && a.end) { try { a.end(a, false); } catch (e) { /* yut */ } }
  }
  function actPose(a, P, Q, t, dt) {
    const u = a.dur ? clamp(a.t / a.dur, 0, 1) : 0;
    switch (a.k) {
      case 'throw': {
        const k = a.t;
        if (k < 0.38) mixK(P, POSE.throwA, easeOut(k / 0.3));
        else if (k < 0.6) { Q.set(P); mixK(Q, POSE.throwA, 1); mixK(Q, POSE.throwB, easeIO((k - 0.38) / 0.16)); P.set(Q); }
        else { mixK(P, POSE.throwB, 1 - sstep(0.6, 1.05, k)); }
        face.grin = 0.9; face.browR = 0.6; if (k > 0.35 && k < 0.55) face.squint = 0.3;
        break;
      }
      case 'hug': {
        const w = a.ph === 1 ? sstep(0, 0.35, a.phT) : a.ph === 2 ? 1 - sstep(0, 0.4, a.phT) : 0;
        if (w > 0) {
          mixK(P, POSE.hug, w);
          P[C.cRZ] += 0.07 * Math.sin(t * 3.2) * w; P[C.kRZ] += 0.05 * Math.sin(t * 3.2 + 0.5) * w;
          face.calm = w; face.grin = 0.55 * w; face.blush = w; face.browW = 0.25 * w;
        } else { face.grin = 0.3; face.browW = 0.5; face.browR = 0.3; }
        break;
      }
      case 'lift': {
        if (a.ph === 0) { face.browW = 0.6; face.o = 0.4; break; }
        const kn = a.ph === 1 ? sstep(0, 0.45, a.phT) : a.ph === 2 ? 1 - easeIO(a.phT / 0.55) : 0;
        mixK(P, POSE.kneel, kn);
        if (a.ph >= 1 && a.ph <= 2) { AIM.R.target = a.hand; AIM.R[2] = a.ph === 1 ? sstep(0.15, 0.55, a.phT) : 1 - sstep(0.3, 0.6, a.phT); P[C.cRX] += 0.15 * kn; }
        if (a.ph === 2) { P[C.cRX] -= 0.15 * Math.sin(Math.min(1, a.phT / 0.4) * Math.PI); }
        if (a.ph === 3) { mixK(P, POSE.cheer, bump(a.phT, 0, 0.15, 0.6, 0.9) * 0.7); face.happy = 1; face.grin = 1; }
        else { face.grin = 0.75; face.browR = 0.5; face.blush = 0.6; }
        break;
      }
      case 'point': {
        const w = bump(u, 0, 0.12, 0.85, 1);
        mixK(P, POSE.point, w);
        P[C.wRX] += 0.15 * Math.sin(a.t * 9) * w;
        face.grin = 0.8 * w; face.browR = 0.7 * w; face.look = w; face.lookX = 0; face.lookY = 0.1;
        break;
      }
      case 'clap': {
        const w = bump(u, 0, 0.15, 0.82, 1), c = Math.sin(a.t * 17);
        Q.set(P);
        mixK(Q, K({ aLX: -1.0, aLY: -0.26, aLZ: 0.05, fL: -0.75, fLZ: -0.2, aRX: -1.0, aRY: 0.26, aRZ: -0.05, fR: -0.75, fRZ: 0.2, wLZ: 0.0, wRZ: 0.0, wLX: -0.2, wRX: -0.2, kRX: -0.06 }), 1);
        const op = 0.5 + 0.5 * c; Q[C.aLY] += 0.2 * op; Q[C.aRY] -= 0.2 * op; Q[C.bY] += 0.012 * (1 - op);
        for (let i = 0; i < NCH; i++) P[i] += (Q[i] - P[i]) * w;
        face.happy = w; face.grin = w; face.browR = 0.7 * w; face.blush = 0.8 * w;
        break;
      }
      case 'cheer': {
        const w = bump(u, 0, 0.1, 0.85, 1), j = Math.abs(Math.sin(a.t * 7));
        mixK(P, POSE.cheer, w); P[C.aLZ] += 0.15 * Math.sin(a.t * 14) * w; P[C.aRZ] -= 0.15 * Math.sin(a.t * 14) * w;
        S.y = 0.16 * j * w; P[C.sL] += 0.5 * (1 - j) * w; P[C.sR] += 0.5 * (1 - j) * w; P[C.tLX] -= 0.2 * (1 - j) * w; P[C.tRX] -= 0.2 * (1 - j) * w;
        face.happy = w; face.grin = w; face.browR = w; face.blush = w;
        break;
      }
      case 'shield': {
        const w = a.ph === 0 ? 0 : bump(a.phT / a.hold, 0, 0.1, 0.88, 1);
        if (a.ph === 0) { face.browW = 0.7; face.o = 0.5; break; }
        mixK(P, POSE.shield, w); P[C.aLZ] += 0.05 * Math.sin(a.t * 6) * w; P[C.aRZ] -= 0.05 * Math.sin(a.t * 6) * w;
        face.grin = 0.85 * w; face.browR = 0.3 * w; face.browW = 0.3 * w; face.squint = 0.2 * w;
        break;
      }
      case 'team': {
        // el ele: sağ el Feza'nın sol eliyle buluşur; tepede serbest kol havaya
        const crouch = a.ph === 1 ? sstep(0, 0.18, a.phT) : a.ph === 3 ? 1 - sstep(0, 0.25, a.phT) : 0;
        if (crouch > 0) { Q.set(P); mixK(Q, K({ bY: -0.12, tLX: -0.6, sL: 0.95, ftL: -0.3, tRX: -0.6, sR: 0.95, ftR: -0.3, bRX: 0.08, cRX: 0.12 }), 1); for (let i = 0; i < NCH; i++) P[i] += (Q[i] - P[i]) * crouch; }
        if (a.ph === 2) { const up = Math.sin(clamp(a.phT / a.air, 0, 1) * Math.PI); P[C.aLX] = lerp(P[C.aLX], -2.7, up); P[C.aLZ] = lerp(P[C.aLZ], 0.45, up); P[C.fL] = lerp(P[C.fL], -0.3, up);
          P[C.tLX] -= 0.4 * up; P[C.sL] += 0.7 * up; P[C.tRX] -= 0.1 * up; P[C.sR] += 0.4 * up; }
        if (a.meet) { AIM.R.target = a.meet; AIM.R[2] = a.ph >= 4 ? 1 - sstep(0, 0.3, a.phT) : sstep(0, 0.15, a.t); }
        face.happy = a.ph === 2 ? 1 : 0.6; face.grin = 1; face.blush = 1; face.browR = 0.8;
        break;
      }
      case 'boost': {
        if (a.ph === 1) mixK(P, POSE.squat, sstep(0, 0.3, a.phT));
        else if (a.ph === 2) { const k = sstep(0, 0.22, a.phT); Q.set(P); mixK(Q, POSE.squat, 1 - k); mixK(Q, POSE.cheer, k); for (let i = 0; i < NCH; i++) P[i] = Q[i]; }
        else if (a.ph === 3) { mixK(P, POSE.cheer, 1 - sstep(0.2, 0.7, a.phT)); }
        face.grin = 1; face.happy = a.ph === 2 ? 0.7 : 0; face.browR = 0.8;
        break;
      }
      case 'wave': {
        const w = bump(u, 0, 0.12, 0.85, 1);
        mixK(P, POSE.wave, w); P[C.fR] += 0.45 * Math.sin(a.t * 11) * w; P[C.aRY] = 0.3 * Math.sin(a.t * 11) * w;
        face.grin = w; face.happy = 0.6 * w; face.browR = 0.6 * w;
        break;
      }
      case 'goto': break;
      case 'pet': {
        const w = a.ph === 1 ? bump(a.phT / 2.4, 0, 0.15, 0.85, 1) : 0;
        if (w > 0) { mixK(P, POSE.pet, w); if (a.head) { AIM.R.target = a.head; AIM.R[2] = w; } }
        face.happy = 0.8 * w; face.grin = 0.6 + 0.4 * w; face.blush = w;
        break;
      }
      case 'dance': {
        const w = bump(u, 0, 0.08, 0.92, 1), bt = a.t * 5.2, s1 = Math.sin(bt), s2 = Math.sin(bt * 2);
        Q.set(P);
        Q[C.pRZ] = 0.13 * s1; Q[C.bX] = 0.05 * s1; Q[C.cRZ] = -0.1 * s1; Q[C.kRZ] = 0.12 * s1;
        Q[C.bY] = -0.03 + 0.035 * Math.abs(s2);
        Q[C.sL] = 0.25 + 0.25 * Math.max(0, s1); Q[C.sR] = 0.25 + 0.25 * Math.max(0, -s1); Q[C.tLX] = -0.15 * Math.max(0, s1); Q[C.tRX] = -0.15 * Math.max(0, -s1);
        const arms = Math.floor(a.t / 1.6) % 3;
        if (arms === 0) { Q[C.aLX] = -2.6; Q[C.aLZ] = 0.5 + 0.25 * s1; Q[C.fL] = -0.4; Q[C.aRX] = -2.6; Q[C.aRZ] = -0.5 + 0.25 * s1; Q[C.fR] = -0.4; Q[C.wLZ] = 0.4 * s2; Q[C.wRZ] = 0.4 * s2; }
        else if (arms === 1) { Q[C.aLX] = -1.2 + 0.5 * s1; Q[C.aLZ] = 0.6; Q[C.fL] = -1.6; Q[C.aRX] = -1.2 - 0.5 * s1; Q[C.aRZ] = -0.6; Q[C.fR] = -1.6; Q[C.cRY] = 0.25 * s1; }
        else { Q[C.aRX] = -2.8; Q[C.aRZ] = -0.2; Q[C.fR] = -0.2 + 0.4 * s2; Q[C.aLX] = 0.2; Q[C.aLZ] = 0.55; Q[C.fL] = -1.8; Q[C.fLZ] = 0.3; Q[C.bRY] = 0; }
        if (arms === 2) Q[C.bRY] = TAU * easeIO(clamp((a.t % 1.6) / 1.0, 0, 1));   // fırıl fırıl dönüş
        for (let i = 0; i < NCH; i++) P[i] += (Q[i] - P[i]) * w;
        face.happy = 0.7 * w; face.grin = w; face.blush = w; face.browR = 0.7 * w;
        break;
      }
    }
  }

  // Feza'nın kolları (FEZA modelinin genel kemikleri: H.bones.armL/R, foreL/R; Feza'nın kendi pozundan SONRA, aynı karede)
  function fezaArms(H, w, aX, aY, aZ, fX, fZ) {
    const B = H && H.bones; if (!B || !B.armL || !B.armR || w <= 0.001) return;
    B.armL.rotation.x = lerp(B.armL.rotation.x, aX, w); B.armL.rotation.y = lerp(B.armL.rotation.y, -aY, w); B.armL.rotation.z = lerp(B.armL.rotation.z, aZ, w);
    B.armR.rotation.x = lerp(B.armR.rotation.x, aX, w); B.armR.rotation.y = lerp(B.armR.rotation.y, aY, w); B.armR.rotation.z = lerp(B.armR.rotation.z, -aZ, w);
    if (B.foreL) { B.foreL.rotation.x = lerp(B.foreL.rotation.x, fX, w); B.foreL.rotation.z = lerp(B.foreL.rotation.z, -fZ, w); }
    if (B.foreR) { B.foreR.rotation.x = lerp(B.foreR.rotation.x, fX, w); B.foreR.rotation.z = lerp(B.foreR.rotation.z, fZ, w); }
  }
  const fezaHug = (H, w) => fezaArms(H, w, -1.75, 0.55, 0.2, -0.5, 0.9);
  const fezaUp = (H, w) => fezaArms(H, w, -2.7, 0, 0.35, -0.25, 0);

  // ── Yapay zekâ ──
  const VAR = {
    hug: ['hala_saril', 'hala_saril2', 'hala_saril3', 'hala_saril4', 'hala_saril5'],
    kalk: ['hala_kalk', 'hala_kalk2', 'hala_kalk3', 'hala_kalk4'], kalkti: ['hala_kalkti', 'hala_kalkti2'],
    yon: ['hala_yon', 'hala_yon2', 'hala_yon3', 'hala_yon4', 'hala_yon5'],
    ovgu: ['hala_ovgu', 'hala_ovgu2', 'hala_ovgu3', 'hala_ovgu4', 'hala_ovgu5', 'hala_ovgu6', 'hala_ovgu7', 'hala_ovgu8', 'hala_ovgu9', 'hala_ovgu10', 'hala_ovgu11'],
    boss: ['hala_boss', 'hala_boss2'], dans: ['hala_dans', 'hala_dans2'],
    takim: ['hala_takim', 'hala_takim2', 'hala_takim3', 'hala_takim4'], kalkan: ['hala_kalkan', 'hala_kalkan2', 'hala_kalkan3'],
    pasta: ['hala_pasta', 'hala_pasta2', 'hala_pasta3', 'hala_pasta4', 'hala_pasta5'], hop: ['hala_hop', 'hala_hop2', 'hala_hop3'],
  };
  function say(key, prio = 2) {
    const A = S.ctx && S.ctx.api;
    if (A && A.hasLine && A.hasLine(key)) return A.say(key, prio);
    return 0;
  }
  function sayVar(group, prio = 2) {   // aynı cümle art arda gelmesin
    const L = VAR[group].filter(k => !S.ctx || !S.ctx.api || S.ctx.api.hasLine(k));
    if (!L.length) return 0;
    let k = pick(L); if (L.length > 1 && k === S.lastKey[group]) k = pick(L.filter(x => x !== k));
    S.lastKey[group] = k;
    return say(k, prio);
  }
  const fezaY = () => 0;
  function free(A, x, z, r = 0.35) { try { return !A || !A.circleFree || A.circleFree(x, z, r) !== false; } catch (e) { return true; } }
  function poof(A, x, z) { if (A) { A.burst('sparkle', x, 1.0, z, { color: '#ffd6e2', count: 14 }); A.burst('hearts', x, 1.2, z, { count: 4 }); } }
  function teleportNear(A, P, ox, oz) {
    const tries = [[ox, oz], [-ox, oz], [ox * 0.6, oz - 0.6], [0, -1.3], [1.2, 0], [-1.2, 0], [0, 1.2]];
    S.tpN = (S.tpN || 0) + 1;
    for (const [dx, dz] of tries) { const x = P.pos.x + dx, z = P.pos.z + dz; if (free(A, x, z)) { poof(A, S.x, S.z); S.x = x; S.z = z; poof(A, x, z); S.stuck = 0; return true; } }
    S.x = P.pos.x + ox; S.z = P.pos.z + oz; return false;
  }
  function moveTo(A, tx, tz, maxSpd, dt, arrive = 0.25) {
    const dx = tx - S.x, dz = tz - S.z, d = Math.hypot(dx, dz);
    const want = d < arrive ? 0 : Math.min(maxSpd, d * 2.4 + 0.4);
    S.vel = damp(S.vel, want, want > S.vel ? 6 : 9, dt);
    if (S.vel < 0.02 || d < 1e-4) return d;
    const st = Math.min(d, S.vel * dt), ux = dx / d, uz = dz / d, p = { x: S.x, z: S.z };
    if (A && A.moveXZ) { try { A.moveXZ(p, ux * st, uz * st, 0.33); } catch (e) { p.x += ux * st; p.z += uz * st; } } else { p.x += ux * st; p.z += uz * st; }
    const moved = Math.hypot(p.x - S.x, p.z - S.z);
    S.stuck = moved < st * 0.3 && d > 1 ? S.stuck + dt : Math.max(0, S.stuck - dt * 2);
    S.x = p.x; S.z = p.z;
    if (S.vel > 0.4) S.face = dampAngle(S.face, Math.atan2(ux, uz), 10, dt);
    return d;
  }
  function faceTo(x, z, dt, k = 8) { S.face = dampAngle(S.face, Math.atan2(x - S.x, z - S.z), k, dt); }
  // Feza'nın yanında, biraz arkasında (kameradan bakınca onu örtmeyen) yer; yolunu kesmez
  function followSpot(P, A) {
    const sp = Math.hypot(S.fvx, S.fvz), mx = sp > 0.3 ? S.fvx / sp : 0, mz = sp > 0.3 ? S.fvz / sp : 0;
    const spot = s => {
      let ox = s * 1.15, oz = -0.65;
      const dot = ox * mx + oz * mz;
      if (dot > 0) { ox -= mx * (dot + 0.6); oz -= mz * (dot + 0.6); }   // önüne geçme: hareket yönünün arkasına
      if (oz > 0.1 && Math.abs(ox) < 1.0) ox = (ox >= 0 ? 1 : -1) * (s > 0 ? 1 : 1) * 1.0;   // kameradan bakınca Feza'nın önünü kapatma: yanda kal
      const l = Math.hypot(ox, oz) || 1, r = clamp(l, 1.1, 1.5);
      return { x: P.pos.x + ox / l * r, z: P.pos.z + oz / l * r };
    };
    let f = spot(S.side);
    const Bp = S.ctx && S.ctx.Bilbo && S.ctx.Bilbo.root ? S.ctx.Bilbo.root.position : null;   // Bilbo'nun üstüne basma
    if (Bp && Math.hypot(Bp.x - f.x, Bp.z - f.z) < 0.9 && S.t - (S.sideT || 0) > 2.5) { const g = spot(-S.side); if (free(A, g.x, g.z) && Math.hypot(Bp.x - g.x, Bp.z - g.z) > 1.2) { S.side = -S.side; S.sideT = S.t; f = g; } }
    if (!free(A, f.x, f.z)) { const g = spot(-S.side); if (free(A, g.x, g.z)) { S.side = -S.side; f = g; } else { const b = { x: P.pos.x - mx * 1.3, z: P.pos.z - mz * 1.3 - (sp > 0.3 ? 0 : 1.2) }; if (free(A, b.x, b.z)) f = b; } }
    return f;
  }
  function onScreenDist(P) { return Math.hypot(P.pos.x - S.x, P.pos.z - S.z); }

  function update(dt, ctx) {
    if (!S.root || !ctx || !ctx.P) return;
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    S.ctx = ctx; S.t += dt;
    const P = ctx.P, A = ctx.api, play = ctx.state === 'play' || ctx.state === 'dead';
    // Feza'nın hızı (yolunu kesmemek için)
    if (dt > 0) { const vx = (P.pos.x - S.fx) / dt, vz = (P.pos.z - S.fz) / dt; if (Math.hypot(vx, vz) < 30) { S.fvx = damp(S.fvx, vx, 8, dt); S.fvz = damp(S.fvz, vz, 8, dt); } }
    const fmoved = Math.hypot(P.pos.x - S.fx, P.pos.z - S.fz); S.fx = P.pos.x; S.fz = P.pos.z;
    // Feza kalktı (Hala kaldırdı ya da oyun kaldırdı): can en az %60, 2 s kısa koruma (birkaç kare daha denetlenir)
    if (S.wasDead && !P.dead) S.upGuard = 0.5;
    S.wasDead = !!P.dead;
    if (S.upGuard > 0) { S.upGuard -= dt; const min = Math.round((P.maxHp || 100) * 0.6); if (P.hp < min) P.hp = min; if (ctx.api && ctx.api.shield && !S.upShield) { ctx.api.shield(2); S.upShield = true; } }
    else S.upShield = false;
    if (ctx.L !== S.L) {   // yeni bölüm: Feza'nın yanında başla
      S.L = ctx.L; if (S.act) endAct(); S.side = 1;
      const f = followSpot(P, A); S.x = f.x; S.z = f.z; S.face = P.face || 0; S.vel = 0; S.still = 0; S.prevTele = false;
      S.cd.throw = 4; S.cd.point = 20; M.hPrev = null;
    }
    for (const k in S.cd) S.cd[k] = Math.max(0, S.cd[k] - dt);
    if (ctx.state === 'play') api.charge = Math.min(1, api.charge + dt * TEAM_FILL);
    if (api.charge >= 1) S.chargeWasFull = true;
    if (api.charge < 1) S.chargeWasFull = false;
    if (!S.hooked && typeof GAME !== 'undefined' && GAME && GAME.on) {   // oyun olaylarına sevinç
      S.hooked = true;
      GAME.on('levelup', () => { if (!S.act && S.ctx && !S.ctx.P.dead) startAct('cheer', { dur: 1.5 }); });
      GAME.on('lostItem', () => { if (!S.act || S.act.k === 'clap' || S.act.k === 'point') { startAct('cheer', { dur: 2 }); if (S.ctx) S.ctx.api.burst('hearts', S.x, 2.1, S.z, { count: 10 }); } });
    }
    for (let i = S.timers.length - 1; i >= 0; i--) { const tm = S.timers[i]; tm[0] -= dt; if (tm[0] <= 0) { S.timers.splice(i, 1); try { tm[1](); } catch (e) { /* yut */ } } }
    // bakış: Feza'ya ve oyuncuya (kameraya) sırayla; Feza koşarken/savaşta hep Feza'ya
    S.lookT = (S.lookT || 0) - dt;
    if (S.lookT <= 0) { S.lookFeza = !S.lookFeza; S.lookT = S.lookFeza ? 1.6 + Math.random() * 1.6 : 2.5 + Math.random() * 3; }
    const busyF = Math.hypot(S.fvx, S.fvz) > 1 || (ctx.enemies || []).some(e => e && !e.dead && e.aggro && Math.hypot(e.x - P.pos.x, e.z - P.pos.z) < 9);
    S.look = S.lookFeza || busyF || (S.act && S.act.look) ? (S.lookP || (S.lookP = { x: 0, z: 0 })) : null;
    if (S.look) { S.look.x = P.pos.x; S.look.z = P.pos.z; }
    S.y = 0;
    // Feza'yı havada bıraktıysak (yarıda kesilen zıplama/fırlatma) yere indir
    if (S.liftY && !(S.act && (S.act.k === 'team' || S.act.k === 'boost'))) { P.pos.y = 0; if (ctx.H) ctx.H.root.position.y = 0; S.liftY = false; }
    const dF = onScreenDist(P);
    // Feza sala/kaydırağa/tekneye bindi: Hala kremaya/suya girmez, kenarda bekler; Feza inince yanına gelir
    S.rideT = fezaRiding() ? (S.rideT || 0) + dt : 0;
    const riding = S.rideT > 0 && S.rideT < 25 && !P.dead;   // (25 s'den uzun "biniş" eski bölümden kalmış sayılır)
    if (riding) {
      if (!S.rideWait) { S.rideWait = true; if (S.act && S.act.k !== 'shield') endAct(); }
      S.vel = damp(S.vel, 0, 8, dt); faceTo(P.pos.x, P.pos.z, dt, 4);
      if (!S.act || S.act.k === 'shield') { if (S.act) runAct(S.act, dt, ctx); }
      piesStep(dt); S.mode = 'bekle'; animate(dt);
      S.root.position.set(S.x, S.y, S.z); S.root.rotation.y = S.face; S.root.scale.setScalar(HALA_SCALE);
      return;
    }
    if (S.rideWait) {   // indi: uzaksa kalpli parıltıyla yanına gel
      S.rideWait = false; S.stuck = 0;
      if (dF > 4) { const f = followSpot(P, A); if (free(A, f.x, f.z)) { poof(A, S.x, S.z); S.x = f.x; S.z = f.z; poof(A, f.x, f.z); } else teleportNear(A, P, S.side * 1.15, -0.65); }
    }
    if (S.act) runAct(S.act, dt, ctx);
    else if (ctx.title) {
      const f = { x: P.pos.x + 1.0, z: P.pos.z - 0.5 };
      if (Math.hypot(f.x - S.x, f.z - S.z) > 4) { S.x = f.x; S.z = f.z; }
      const d = moveTo(A, f.x, f.z, 3, dt, 0.2);
      if (d < 0.3) faceTo(S.x - 0.6, S.z + 4, dt, 3);   // başlıkta oyuncuya gülümser, ara sıra Feza'ya bakar
    } else {
      if (play && !P.dead) think(dt, ctx, fmoved);
      if (!S.act) {
        const f = followSpot(P, A), d = Math.hypot(f.x - S.x, f.z - S.z);
        const maxS = Math.max(3.2, Math.hypot(S.fvx, S.fvz) + (d > 3 ? 2.2 : 0.6));
        moveTo(A, f.x, f.z, d > 5 ? Math.max(7.5, Math.hypot(S.fvx, S.fvz) + 2.5) : maxS, dt, 0.35);
        if (S.vel < 0.5) faceTo(lerp(P.pos.x, f.x + (f.x - P.pos.x), 0.3), P.pos.z + 2, dt, 3);   // Feza'nın yanında, kameraya dönük
      }
    }
    // çok uzak ya da sıkıştı: Feza'nın yanına ışınlan (kalpli parıltıyla)
    if (!(S.act && S.act.k === 'goto') && (dF > 15 || (S.stuck > 1.6 && dF > 2.5))) teleportNear(A, P, S.side * 1.15, -0.65);
    piesStep(dt);
    S.mode = S.act ? S.act.k : 'follow';
    animate(dt);
    S.root.position.set(S.x, S.y, S.z); S.root.rotation.y = S.face;
    // kapıdan geçerken Feza ile birlikte küçülüp döner (yeni bölümde yine tam boy)
    const tr = ctx.state === 'transition' && ctx.H ? clamp(ctx.H.root.scale.x / (S.fezaScale || 1), 0.05, 1) : 1;
    if (ctx.state !== 'transition' && ctx.H) S.fezaScale = ctx.H.root.scale.x || 1;
    S.root.scale.setScalar(HALA_SCALE * tr);
    if (tr < 1) S.root.rotation.y += (1 - tr) * 9;
  }
  const HALA_SCALE = 1.06;
  // Eşlik ayarı: B4 25 sn, B9–B10 60 sn (HALA.ayar({ bekleme: 60 })); tetik: can < %50 ya da ≥4 düşman (oyun onFezaLow çağırır)
  const HALA_AYAR = { bekleme: 25, canEsik: 0.5, dusman: 4 };
  function fezaRiding() {
    try {
      if (typeof ODAB !== 'undefined' && ODAB && ODAB.riding && ODAB.riding()) return true;
      const T = typeof ODAKIT !== 'undefined' && ODAKIT && ODAKIT.last;
      if (T && T.riding && (!T.L || !S.ctx || T.L === S.ctx.L)) return true;
    } catch (e) { /* yut */ }
    return false;
  }   // Feza ≈ 1,54 m (saçıyla), Hala ≈ 1,95 m
  function sayVar2(key, prio) { return say(key, prio); }
  const TEAM_FILL = 1 / 45;   // kendiliğinden dolum (/s); her neşelenen huysuz +0.06, boss +0.3

  // savaşta Pasta Topu, Feza durunca/kaybolunca yol gösterme, boss işaretinde kalkan
  function think(dt, ctx, fmoved) {
    const P = ctx.P, A = ctx.api, b = ctx.boss;
    // Polar Kalkan: boss vuruş işareti (yer işareti / hazırlık) belirince
    const tele = !!(b && !b.dead && b.aggro && (b.tele || b.state === 'windup'));
    if (tele && !S.prevTele && S.cd.shield <= 0 && Math.hypot(b.x - P.pos.x, b.z - P.pos.z) < 11) { S.prevTele = tele; startShield(ctx); return; }
    S.prevTele = tele;
    // bir yere gidilecek işaret kuyrukta: sakinse göster
    const fight = (ctx.enemies || []).some(e => e && !e.dead && e.aggro && Math.hypot(e.x - P.pos.x, e.z - P.pos.z) < 10);
    if (S.pointQ && (!fight || S.t - S.pointQ.at > 6)) { const q = S.pointQ; S.pointQ = null; startPoint(q.x, q.z, q.line); return; }
    // Pasta Topu
    if (fight && S.cd.throw <= 0) {
      let best = null, bd = 1e9;
      for (const e of ctx.enemies) {
        if (!e || e.dead || !e.aggro || (e.hp | 0) <= 1 || e.hidden || e.bur > 0.5) continue;
        const d = Math.hypot(e.x - S.x, e.z - S.z), dfz = Math.hypot(e.x - P.pos.x, e.z - P.pos.z);
        if (d > 10 || d < 1.5 || dfz > 10) continue;
        const s = d + (e.boss ? 3 : 0) + (dfz < 1.6 ? 2 : 0);   // Feza'nın burnunun dibindekini değil, yandakileri tercih et
        if (s < bd) { bd = s; best = e; }
      }
      if (best && (!A.los || A.los(S.x, S.z, best.x, best.z) !== false)) { startThrow(best, ctx); return; }
      S.cd.throw = 0.8;
    }
    // Feza bir süredir duruyorsa (kaybolduysa) yolu göster
    S.still = fmoved < 0.02 && !fight ? S.still + dt : Math.max(0, S.still - dt * 3);
    if (S.still > 14 && S.cd.point <= 0 && ctx.L && ctx.L.path && ctx.L.path.length > 2) {
      const path = ctx.L.path; let bi = 0, bd2 = 1e18;
      for (let i = 0; i < path.length; i++) { const d = dist2(path[i].x, path[i].z, P.pos.x, P.pos.z); if (d < bd2) { bd2 = d; bi = i; } }
      let tgt = path[Math.min(path.length - 1, bi + 3)];
      if (b && !b.dead && bi >= path.length - 3) tgt = { x: b.x, z: b.z };
      else if (b && b.dead) tgt = null;   // (merkezsiz akış: bölüm bitince kendiliğinden sıradaki bölüme geçilir; kapı gösterilmez)
      if (tgt && Math.hypot(tgt.x - P.pos.x, tgt.z - P.pos.z) > 3) { S.still = 0; S.cd.point = 35; startPoint(tgt.x, tgt.z, Math.random() < 0.4 ? 'hala_burada' : null); return; }
      S.still = 0; S.cd.point = 20;
    }
    // Feza dinlenirken ara sıra Bilbo'yu sev
    const Bi = ctx.Bilbo && ctx.Bilbo.root;
    if (!fight && S.still > 5 && S.cd.pet <= 0 && Bi && Math.hypot(Bi.position.x - S.x, Bi.position.z - S.z) < 3.5) { S.cd.pet = 40 + Math.random() * 30; startAct('pet', { look: false }); return; }
    // ara sıra sevgi sözü (sakin anlarda, çok seyrek)
    if (!fight && S.cd.love <= 0 && fmoved > 0.01) { S.cd.love = 150 + Math.random() * 120; if (Math.random() < 0.5) say('hala_yaninda', 1); }
  }
  function startThrow(e, ctx) {
    S.cd.throw = (e.boss ? 6.5 : 4.2) + Math.random() * 2.5;
    const a = startAct('throw', { dur: 1.05, e, thrown: false });
    if (S.held) S.held.visible = true;
    if (S.cd.pasta <= 0 && Math.random() < 0.35) { S.cd.pasta = 25; sayVar('pasta', 1); }
    return a;
  }
  function startPoint(x, z, line) {
    startAct('point', { dur: 2.4, tx: x, tz: z });
    if (line) say(line, 2); else sayVar('yon', 2);
    const A = S.ctx && S.ctx.api;
    if (A) {   // yön boyunca parıltı izi
      const dx = x - S.x, dz = z - S.z, d = Math.hypot(dx, dz) || 1;
      for (let i = 1; i <= 4; i++) { const k = i * 0.9; S.timers.push([0.25 + i * 0.12, () => A.burst('sparkle', S.x + dx / d * (k + 0.6), 1.2, S.z + dz / d * (k + 0.6), { color: '#ffe59a', count: 6 })]); }
    }
  }
  function startShield(ctx) {
    S.cd.shield = 14;
    startAct('shield', { hold: 2.6 });
    sayVar('kalkan', 3);
  }
  function runAct(a, dt, ctx) {
    const P = ctx.P, A = ctx.api;
    a.t += dt; a.phT += dt;
    const next = () => { a.ph++; a.phT = 0; };
    switch (a.k) {
      case 'throw': {
        S.vel = damp(S.vel, 0, 10, dt);
        const e = a.e; if (e && !e.dead) faceTo(e.x, e.z, dt, 12);
        if (!a.thrown && a.t >= 0.47) {
          a.thrown = true; if (S.held) S.held.visible = false;
          S.handR.getWorldPosition(_v);
          if (e && !e.dead) { throwPie(_v.x, _v.y, _v.z, e); A.sfx('whoosh', { x: S.x, z: S.z, vol: 0.5, pitch: 1.3 }); }
        }
        if (a.t >= a.dur) endAct();
        break;
      }
      case 'hug': {
        // 0: koş, 1: sarıl, 2: bırak
        // Feza'nın yanına (kameradan ikisi de görünsün) diz çöker, Feza ona döner ve kollarını boynuna dolar
        if (a.s === undefined) a.s = S.x < P.pos.x ? -1 : 1;
        const hx = P.pos.x + a.s * 0.44, hz = P.pos.z - 0.06;
        if (a.ph === 0) {
          const d = moveTo(A, hx, hz, 7.5, dt, 0.05);
          if (d > 0.6) a.look = false; else { a.look = true; faceTo(P.pos.x, P.pos.z, dt, 14); }
          if (d < 0.12 || a.phT > 2.4) { if (d > 1.2) poof(A, hx, hz); S.x = hx; S.z = hz; next(); A.shield(2.3); A.sfx('heart', { vol: 0.6 }); a.healed = 0; a.ax = P.pos.x; a.az = P.pos.z; }
        } else if (a.ph === 1) {
          S.vel = 0; S.x = damp(S.x, hx, 10, dt); S.z = damp(S.z, hz, 10, dt); faceTo(P.pos.x, P.pos.z, dt, 14);
          const still = Math.hypot(P.pos.x - a.ax, P.pos.z - a.az) < 0.25;
          if (still) { P.face = dampAngle(P.face, Math.atan2(S.x - P.pos.x, S.z - P.pos.z), 10, dt); fezaHug(ctx.H, sstep(0.1, 0.45, a.phT)); }
          if (a.healed < 3 && a.phT > 0.35 + a.healed * 0.45) { a.healed++; A.heal(0.14, a.healed < 3); A.burst('hearts', (P.pos.x + S.x) / 2, 1.5, P.pos.z, { count: 7 }); if (a.healed === 1) A.sfx('heart', { vol: 0.5, pitch: 1.2 }); }
          if (a.phT > 1.9 || !still && Math.hypot(P.pos.x - a.ax, P.pos.z - a.az) > 0.9) next();
        } else { if (a.phT < 0.3) fezaHug(ctx.H, 1 - a.phT / 0.3); if (a.phT > 0.45) { S.cd.hug = HALA_AYAR.bekleme; endAct(); } }
        break;
      }
      case 'lift': {
        // 0: koş, 1: diz çök + el uzat, 2: çek (Feza kalkar), 3: sevinç
        const fz = P.pos, s = S.x < fz.x ? -1 : 1, lx = fz.x + s * 0.55, lz = fz.z + 0.05;
        const H = ctx.H;
        if (a.ph === 0) {
          if (Math.hypot(lx - S.x, lz - S.z) > 9) teleportNear(A, P, s * 1.6, -0.3);
          const d = moveTo(A, lx, lz, 7.5, dt, 0.06);
          if (d < 0.12 || a.phT > 2.2) { S.x = lx; S.z = lz; next(); }
        } else {
          S.vel = 0; faceTo(fz.x, fz.z, dt, 12);
          const B = H && H.bones;
          if (B && B.foreL && B.foreR && B.armL && B.armR) {
            // Feza'nın Hala'ya yakın eli: Hala o eli tutar, Feza da kolunu ona uzatır
            if (!a.side) { B.foreL.updateWorldMatrix(true, false); B.foreR.updateWorldMatrix(true, false);
              const l = B.foreL.localToWorld(v3(0, -0.2, 0)), r = B.foreR.localToWorld(v3(0, -0.2, 0));
              a.side = Math.hypot(l.x - S.x, l.z - S.z) < Math.hypot(r.x - S.x, r.z - S.z) ? 'L' : 'R'; }
            const arm = B['arm' + a.side], fore = B['fore' + a.side];
            const w = a.ph === 1 ? sstep(0.2, 0.7, a.phT) : a.ph === 2 ? 1 - sstep(0.35, 0.6, a.phT) : 0;
            if (w > 0.01) {
              S.handR.getWorldPosition(_w); H.root.updateMatrixWorld(true);
              const o = [0, 0, 0]; aimArm(arm, _w, 1, o);
              arm.rotation.set(lerp(arm.rotation.x, o[0], w), arm.rotation.y * (1 - w), lerp(arm.rotation.z, o[1], w)); fore.rotation.x *= 1 - 0.8 * w; fore.rotation.z *= 1 - w;
              H.root.updateMatrixWorld(true);
            }
            fore.updateWorldMatrix(true, false); a.hand.set(0, -0.2, 0); fore.localToWorld(a.hand);
          }
          if (a.ph === 1 && a.phT > 0.9) { next(); if (A.revive(1)) { A.burst('heal', fz.x, 0.8, fz.z, {}); A.burst('hearts', fz.x, 1.3, fz.z, { count: 10 }); A.sfx('levelup', { vol: 0.4, pitch: 1.3 }); } }
          else if (a.ph === 2 && a.phT > 0.6) { next(); sayVar('kalkti', 2); }
          else if (a.ph === 3 && a.phT > 1.0) endAct();
        }
        break;
      }
      case 'point': {
        S.vel = damp(S.vel, 0, 10, dt); faceTo(a.tx, a.tz, dt, 7);
        if (a.t >= a.dur) endAct();
        break;
      }
      case 'clap': case 'cheer': {
        S.vel = damp(S.vel, 0, 8, dt); faceTo(P.pos.x, P.pos.z + 3, dt, 4);
        if (a.k === 'clap' && Math.floor(a.t * 17 / Math.PI) !== Math.floor((a.t - dt) * 17 / Math.PI) && a.t > 0.2 && a.t < a.dur - 0.25 && Math.floor(a.t * 17 / Math.PI) % 2 === 0)
          A.sfx('pop', { x: S.x, z: S.z, vol: 0.25, pitch: frand(1.5, 1.8) });
        if (a.t >= a.dur) { endAct(); if (a.then) a.then(); }
        break;
      }
      case 'shield': {
        // 0: Feza'nın yanına koş, 1: kalkan açık
        const s = S.x < P.pos.x ? -1 : 1, tx = P.pos.x + s * 0.85, tz = P.pos.z - 0.45;
        if (a.ph === 0) {
          const d = moveTo(A, tx, tz, 9, dt, 0.1);
          if (d < 0.2 || a.phT > 0.45) { if (d > 0.8) { poof(A, S.x, S.z); S.x = tx; S.z = tz; } next(); A.shield(a.hold); A.sfx('shield', { vol: 0.7, pitch: 1.1 }); A.burst('sparkle', P.pos.x, 1, P.pos.z, { color: '#ffb3c2', count: 18 }); }
        } else {
          moveTo(A, tx, tz, 4, dt, 0.15); faceTo(P.pos.x, P.pos.z + 2.5, dt, 6);
          const sh = shieldMesh(); if (!sh.parent) scene.add(sh);
          const w = bump(a.phT / a.hold, 0, 0.08, 0.85, 1), r = 1.15 + 0.06 * Math.sin(a.t * 5);
          sh.visible = w > 0.01; sh.position.set(P.pos.x, 0.55, P.pos.z); sh.scale.set(r * (0.6 + 0.4 * w), r * 1.05 * (0.6 + 0.4 * w), r * (0.6 + 0.4 * w));
          sh.material.uniforms.uT.value = a.t; sh.material.uniforms.uA.value = w;
          if (a.phT >= a.hold) { sh.visible = false; endAct(); }
        }
        break;
      }
      case 'team': {
        // 0: Feza'nın soluna geç, 1: çömel, 2: el ele zıpla (tepede blast), 3: in, 4: bırak
        const tx = P.pos.x + 0.98 * a.s, tz = P.pos.z - 0.02;
        if (a.ph === 0) {
          if (Math.hypot(tx - S.x, tz - S.z) > 2.2) { poof(A, S.x, S.z); S.x = tx; S.z = tz; poof(A, tx, tz); }
          const d = moveTo(A, tx, tz, 9, dt, 0.05);
          S.face = dampAngle(S.face, 0, 14, dt); P.face = dampAngle(P.face, 0, 14, dt);
          if (d < 0.1 || a.phT > 0.3) { S.x = tx; S.z = tz; next(); }
        } else {
          S.vel = 0; S.x = tx; S.z = tz; S.face = dampAngle(S.face, 0, 14, dt); P.face = dampAngle(P.face, 0, 14, dt);
          if (a.ph === 1 && a.phT > 0.2) { next(); A.sfx('bounce', { vol: 0.6, pitch: 1.1 }); }
          else if (a.ph === 2) {
            const u = clamp(a.phT / a.air, 0, 1), h = 1.15 * Math.sin(u * Math.PI);
            S.y = h; P.pos.y = h * 0.95; S.liftY = true; if (ctx.H) ctx.H.root.position.y = P.pos.y;
            if (!a.blasted && u >= 0.5) {
              a.blasted = true;
              const n = a.blast ? a.blast(P.pos.x, P.pos.z, 8) : 0;
              A.burst('confetti', P.pos.x, 2.2, P.pos.z, {}); A.burst('confetti', S.x, 2.4, S.z, {}); A.burst('hearts', (P.pos.x + S.x) / 2, 2.4, P.pos.z, { count: 16 });
              A.burst('star', (P.pos.x + S.x) / 2, 2.0, P.pos.z, { count: 14, color: '#ffe08a' }); A.sfx('cheer', { vol: 0.7 });
              A.fx('ring', P.pos.x, P.pos.z, { r0: 0.6, r1: 8, dur: 0.7, color: '#ffd166', width: 0.5 });
            }
            if (u >= 1) { P.pos.y = 0; if (ctx.H) ctx.H.root.position.y = 0; next(); A.sfx('bounce', { vol: 0.5, pitch: 0.9 }); A.burst('dust', P.pos.x, 0.1, P.pos.z, {}); }
          } else if (a.ph === 3 && a.phT > 0.3) next();
          else if (a.ph === 4 && a.phT > 0.35) endAct();
        }
        // buluşma noktası: ikisinin arasında, el yüksekliğinde (Feza'nın kolu da oraya uzanır)
        if (a.ph >= 1) {
          a.meet = a.meet || v3(); a.meet.set((P.pos.x + S.x) / 2, 0.8 + S.y * 0.97, (P.pos.z + S.z) / 2 + 0.06);
          const B = ctx.H && ctx.H.bones, fa = B && (a.s > 0 ? B.armL : B.armR), fo = B && (a.s > 0 ? B.foreL : B.foreR), fr = B && (a.s > 0 ? B.armR : B.armL);
          const w = a.ph >= 4 ? 1 - sstep(0, 0.3, a.phT) : 1;
          if (fa && fo) {
            ctx.H.root.position.y = P.pos.y; ctx.H.root.updateMatrixWorld(true);
            const o = [0, 0, 0]; aimArm(fa, a.meet, 1, o);
            fa.rotation.set(lerp(fa.rotation.x, o[0], w), fa.rotation.y * (1 - w), lerp(fa.rotation.z, o[1], w)); fo.rotation.x *= 1 - 0.85 * w; fo.rotation.z *= 1 - w;
            if (a.ph === 2 && fr) { const up = Math.sin(clamp(a.phT / a.air, 0, 1) * Math.PI); fr.rotation.x = lerp(fr.rotation.x, -2.7, up); fr.rotation.z = lerp(fr.rotation.z, (a.s > 0 ? -1 : 1) * 0.35, up); }
          }
        }
        break;
      }
      case 'boost': {
        // 0: Feza'ya git, 1: çömel (avuçlar), 2: fırlat (Feza havada), 3: izle/tut
        const s = S.x < P.pos.x ? -1 : 1;
        if (a.ph === 0) {
          const tx = P.pos.x + s * 0.5, tz = P.pos.z - 0.3;
          if (Math.hypot(tx - S.x, tz - S.z) > 7) teleportNear(A, P, s * 1.2, -0.4);
          const d = moveTo(A, tx, tz, 7.5, dt, 0.05); faceTo(P.pos.x, P.pos.z, dt, 10);
          if (d < 0.1 || a.phT > 2) { a.fx0 = P.pos.x; a.fz0 = P.pos.z; next(); }
        } else if (a.ph === 1) {
          S.vel = 0; faceTo(P.pos.x, P.pos.z, dt, 10);
          P.pos.x = a.fx0; P.pos.z = a.fz0;
          if (a.phT > 0.38) { next(); A.sfx('whoosh', { vol: 0.6, pitch: 0.9 }); A.burst('star', P.pos.x, 0.6, P.pos.z, { count: 10, color: '#fff0b3' }); A.shield(a.dur + 0.6); }
        } else if (a.ph === 2) {
          const u = clamp(a.phT / a.dur, 0, 1), tx = a.x ?? a.fx0, tz = a.z ?? a.fz0;
          P.pos.x = lerp(a.fx0, tx, easeIO(u)); P.pos.z = lerp(a.fz0, tz, easeIO(u)); P.pos.y = a.h * 4 * u * (1 - u); S.liftY = true;
          if (ctx.H) { ctx.H.root.position.copy(P.pos); fezaUp(ctx.H, Math.sin(u * Math.PI) * 0.8 + 0.2); }
          if (Math.hypot(tx - a.fx0, tz - a.fz0) > 0.5) P.face = Math.atan2(tx - a.fx0, tz - a.fz0);
          faceTo(P.pos.x, P.pos.z, dt, 8);
          if (u >= 1) {
            P.pos.y = 0; if (ctx.H) ctx.H.root.position.y = 0; next();
            A.sfx('bounce', { vol: 0.6 }); A.burst('star', P.pos.x, 0.3, P.pos.z, { count: 12, color: '#ffe08a' }); A.burst('dust', P.pos.x, 0.1, P.pos.z, {});
            if (a.x === undefined) say('hala_tut', 2);
            if (a.onLand) { try { a.onLand(); } catch (e) { /* yut */ } }
          }
        } else if (a.phT > 0.8) endAct();
        break;
      }
      case 'wave': {
        S.vel = damp(S.vel, 0, 8, dt);
        if (a.tx !== undefined) faceTo(a.tx, a.tz, dt, 6);
        if (a.t >= a.dur) endAct();
        break;
      }
      case 'goto': {   // hikâye/bölüm: belli bir yere yürü, orada dur (süre bitince ya da HALA.release() ile takibe döner)
        const d = moveTo(A, a.x, a.z, a.speed || 4, dt, 0.12);
        if (d < 0.2) { if (a.face !== undefined) S.face = dampAngle(S.face, a.face, 6, dt); if (!a.arrived) { a.arrived = true; if (a.then) { try { a.then(); } catch (e) { /* yut */ } } } }
        if (a.t > (a.hold ?? 30)) endAct();
        break;
      }
      case 'pet': {
        // Bilbo'nun başını okşa
        const Bi = ctx.Bilbo && ctx.Bilbo.root; if (!Bi) { endAct(); break; }
        const bp = Bi.position, f = Bi.rotation.y, hx = bp.x + Math.sin(f) * 0.42, hz = bp.z + Math.cos(f) * 0.42;
        if (a.ph === 0) {
          const sx = Math.cos(f), sz = -Math.sin(f), sd = (S.x - hx) * sx + (S.z - hz) * sz >= 0 ? 1 : -1;   // başın yanında dur (sırtının üstünde değil)
          const tx = hx + sx * sd * 0.58 + Math.sin(f) * 0.12, tz = hz + sz * sd * 0.58 + Math.cos(f) * 0.12;
          const d = moveTo(A, tx, tz, 3.4, dt, 0.08);
          if (d < 0.15) { next(); A.burst('hearts', hx, 0.9, hz, { count: 5 }); }
          else if (a.phT > 3 || Math.hypot(bp.x - S.x, bp.z - S.z) > 5) endAct();
        } else {
          S.vel = 0; faceTo(hx, hz, dt, 10);
          a.head = a.head || v3(); a.head.set(hx, 0.74 + 0.035 * Math.max(0, Math.sin(a.phT * 9)), hz);
          if (Math.floor(a.phT * 9 / Math.PI) !== Math.floor((a.phT - dt) * 9 / Math.PI) && Math.floor(a.phT * 9 / Math.PI) % 2 === 0) A.burst('sparkle', hx, 0.75, hz, { color: '#ffd6e2', count: 3 });
          if (a.phT > 2.4) endAct();
        }
        if (Math.hypot(S.fvx, S.fvz) > 0.5 || (ctx.enemies || []).some(e => e && !e.dead && e.aggro)) endAct();   // Feza yürüdü / huysuz geldi
        break;
      }
      case 'dance': {
        S.vel = damp(S.vel, 0, 8, dt);
        if (a.t < 0.3) faceTo(S.x, S.z + 5, dt, 6);
        if (Math.floor(a.t * 1.3) !== Math.floor((a.t - dt) * 1.3)) A.burst('notes', S.x, 2.1, S.z, { count: 2 });
        // yanında duran Feza da kollarını sallayarak katılır
        if (ctx.H && Math.hypot(P.pos.x - S.x, P.pos.z - S.z) < 3.5 && Math.hypot(S.fvx, S.fvz) < 0.3) {
          const w = bump(a.t / a.dur, 0, 0.1, 0.9, 1), sw = Math.sin(a.t * 5.2);
          fezaArms(ctx.H, w, -2.5 + 0.25 * sw, 0, 0.45 + 0.25 * sw, -0.4 - 0.3 * Math.max(0, sw), 0);
        }
        if (a.t >= a.dur || (ctx.state === 'play' && Math.hypot(P.pos.x - S.x, P.pos.z - S.z) > 7)) endAct();
        break;
      }
      default: endAct();
    }
    if (S.act === a && a.k !== 'team' && a.k !== 'boost' && a.k !== 'shield' && a.k !== 'goto' && Math.hypot(P.pos.x - S.x, P.pos.z - S.z) > 16) endAct();
  }
  S.timers = [];

  // ── 07_game'in çağırdığı kancalar ──
  function create(scene_) {
    if (S.root) return S.root;
    const g = buildModel();
    g.scale.setScalar(HALA_SCALE);
    S.root = g; (scene_ || scene).add(g);
    shieldMesh();
    animate(0);
    try { portrait(); } catch (e) { /* arayüz yer tutucuyu kullanır */ }   // yükleme sırasında bir kez çiz (oyun içinde takılma olmasın)
    return g;
  }
  function onFezaHurt(o) {
    // büyük bir darbe (canın %22'sinden fazlası) ve kalkan hazırsa: kalkan
    if (!o || !S.ctx || S.cd.shield > 0 || (S.act && (S.act.k === 'hug' || S.act.k === 'lift' || S.act.k === 'team' || S.act.k === 'boost'))) return;
    const P = S.ctx.P; if (o.amount > P.maxHp * 0.22 && o.frac > 0.35) startShield(S.ctx);
  }
  function onFezaLow(o) {
    if (S.cd.hug > 0 || !S.ctx || S.ctx.P.dead) return;
    if (S.act && (S.act.k === 'hug' || S.act.k === 'lift' || S.act.k === 'team' || S.act.k === 'boost')) return;
    S.cd.hug = HALA_AYAR.bekleme;   // sıcak ekmek sarılması beklemesi (sn)
    startAct('hug', { look: true });
    sayVar('hug', 3);
  }
  function onFezaDown(o) {
    if (S.act && S.act.k === 'team') { const P = S.ctx && S.ctx.P; if (P) P.pos.y = 0; }
    startAct('lift', { hand: v3(o ? o.x : S.x, 0.3, o ? o.z : S.z), look: true });
    S.timers.push([0.6, () => sayVar('kalk', 3)]);
    const P = S.ctx && S.ctx.P, d = P ? Math.hypot(P.pos.x - S.x, P.pos.z - S.z) : 3;
    return Math.min(9, 0.6 + Math.min(d, 9) / 6 + 1.6 + 2.5);   // Hala genelde daha önce kaldırır (revive); bu yalnız güvenlik süresi
  }
  function onCheer(e) {
    api.charge = Math.min(1, api.charge + (e && e.boss ? 0.3 : 0.06));
    if (!S.ctx || !e) return;
    if (e.boss) {
      if (S.act && S.act.k !== 'throw' && S.act.k !== 'clap' && S.act.k !== 'point') return;
      startAct('cheer', { dur: 2.2, then: () => { startAct('dance', { dur: 5.5 }); S.timers.push([0.3, () => sayVar('dans', 2)]); } });
      S.timers.push([0.5, () => sayVar('boss', 3)]);
      return;
    }
    if (S.act) return;
    const r = Math.random();
    if (S.cd.clap <= 0 && r < (e.elite ? 0.7 : 0.3)) { S.cd.clap = 7 + Math.random() * 5; startAct('clap', { dur: 1.15 }); }
    if (S.cd.praise <= 0 && Math.random() < (e.elite ? 0.8 : 0.35)) { S.cd.praise = 14 + Math.random() * 12; sayVar('ovgu', 1); }
  }
  const teamReady = () => api.charge >= 1;
  function teamMove(o) {
    if (!teamReady() || !S.ctx) return false;
    api.charge = 0;
    const P = S.ctx.P, A = S.ctx.api;
    let s = S.x < P.pos.x ? -1 : 1;
    if (!free(A, P.pos.x + 0.98 * s, P.pos.z) && free(A, P.pos.x - 0.98 * s, P.pos.z)) s = -s;   // duvar tarafına değil
    startAct('team', { s, air: 0.72, blast: o && o.blast, look: false });
    sayVar('takim', 3);
    S.ctx.api.shield(1.6);
    return true;
  }
  function pointTo(x, z) {
    if (!S.ctx || S.ctx.title) return;
    if (S.act && S.act.k !== 'clap' && S.act.k !== 'point') { S.pointQ = { x, z, at: S.t }; return; }
    const fight = (S.ctx.enemies || []).some(e => e && !e.dead && e.aggro && Math.hypot(e.x - S.ctx.P.pos.x, e.z - S.ctx.P.pos.z) < 10);
    if (fight) { S.pointQ = { x, z, at: S.t }; return; }
    S.cd.point = Math.max(S.cd.point, 20);
    startPoint(x, z);
  }
  // Bölüm tasarımcıları için: Feza'yı (x, z)'ye havaya atıp ulaştır (yüksek yer, karşı kıyı…). Hedefsiz: havaya atıp tutar.
  // o = { h: tepe yüksekliği (m), dur: uçuş süresi (s), onLand(), sessiz }. Başladıysa true.
  function boost(x, z, o = {}) {
    if (!S.ctx || S.ctx.state !== 'play' || S.ctx.P.dead) return false;
    if (S.act && (S.act.k === 'lift' || S.act.k === 'team' || S.act.k === 'boost')) return false;
    const P = S.ctx.P, d = x === undefined ? 0 : Math.hypot(x - P.pos.x, z - P.pos.z);
    startAct('boost', { x, z, h: o.h || (d ? 2.0 + d * 0.12 : 2.2), dur: o.dur || clamp(0.75 + d * 0.06, 0.75, 1.4), onLand: o.onLand, look: true });
    if (!o.sessiz) sayVar('hop', 2);
    return true;
  }
  function dance(dur = 5.5) { if (!S.ctx) return false; startAct('dance', { dur }); return true; }
  // Hikâye/bölüm yardımcıları: el salla, bir yere git (ve orada bekle), takibe dön, yüz ifadesi
  function wave(x, z, dur = 1.8) { if (!S.ctx) return false; startAct('wave', { dur, tx: x, tz: z }); return true; }
  function goTo(x, z, o = {}) { if (!S.ctx) return false; startAct('goto', { x, z, face: o.face, hold: o.hold, speed: o.speed, then: o.then, look: !!o.look }); return true; }
  function release() { if (S.act && S.act.k === 'goto') endAct(); }
  function expr(name, dur = 2) { S.expr = { name, from: S.t, until: S.t + dur }; return true; }
  function cheer(dur = 1.6) { if (!S.ctx) return false; startAct('cheer', { dur }); return true; }

  // ── Arayüz için yüz resmi (konuşma balonu / sol üst köşe): { smile, talk, blink } dataURL (256², yuvarlak rozet) ──
  // Bir kez çizilir ve saklanır; arayüz konuşurken 'smile' ↔ 'talk' arasında gidip gelerek ağzı oynatabilir.
  let PORTRAIT = null;
  function portrait() {
    if (PORTRAIT) return PORTRAIT;
    if (!S.root || typeof renderer === 'undefined' || renderer.getContext().isContextLost()) return null;
    const N = 256, root = S.root, parent = root.parent, pos = root.position.clone(), ry = root.rotation.y;
    const rt = new THREE.WebGLRenderTarget(N, N, { samples: 4, colorSpace: THREE.SRGBColorSpace });
    const sc = new THREE.Scene(); sc.environment = scene.environment;
    sc.add(new THREE.HemisphereLight(0xfff4ea, 0x9a7a65, 0.75));
    const key = new THREE.DirectionalLight(0xfff0dc, 1.6); key.position.set(-1.0, 3.2, 2.6); sc.add(key);
    const cam = new THREE.PerspectiveCamera(22, 1, 0.1, 10);
    const saved = { eye: U.hzEye.value.clone(), ew: U.hzEyeW.value.clone(), mo: U.hzMouth.value.clone(), br: U.hzBrow.value.clone(), ho: HU.hzOff.value.clone(), held: S.held.visible };
    const prevRT = renderer.getRenderTarget(), prevCol = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha();
    const buf = new Uint8Array(N * N * 4), cv = document.createElement('canvas'); cv.width = cv.height = N;
    const out = {};
    try {
      idlePose(M.P, 0); M.P[C.kRZ] = -0.1; M.P[C.kRX] = 0.02; M.P[C.kRY] = 0.16; M.P[C.cRY] = 0.12; applyPose(M.P);
      HU.hzOff.value.set(0, 0, 0); S.held.visible = false;
      root.position.set(0, 0, 0); root.rotation.y = 0; sc.add(root); root.updateMatrixWorld(true);
      S.headC.getWorldPosition(_v);
      // 3/4 açı, hafif yukarıdan: kıvırcık saç, bandana ve tepedeki gözlük görünsün, kırmızı polar yaka kadrajda
      const ca = 0.7; cam.fov = 27; cam.updateProjectionMatrix();
      cam.position.set(_v.x + Math.sin(ca) * 1.72, _v.y + 0.3, _v.z + Math.cos(ca) * 1.72); cam.lookAt(_v.x - 0.04, _v.y + 0.045, _v.z - 0.07);
      const spark = new THREE.PointLight(0xfff2d0, 1.6, 4, 1.5); spark.position.copy(cam.position).add(v3(0.3, 0.25, 0)); sc.add(spark);
      const rim = new THREE.DirectionalLight(0xffd6c2, 1.1); rim.position.set(_v.x - 1.5, _v.y + 1.2, _v.z - 1.6); sc.add(rim);
      const g = cv.getContext('2d');
      for (const [k, mo, eye, ew] of [['smile', [0.15, 0.85, 0.35, 1], [0, 0.15, 0.05, 0], [1, 0, 0]], ['talk', [0, 1, 0.95, 0.65], [0, 0.15, 0.05, 0], [1, 0, 0]],
        ['blink', [0.3, 0.75, 0.42, 0.9], [0, 0, 0, 0], [0, 1, 0]]]) {
        U.hzMouth.value.set(...mo); U.hzEye.value.set(eye[0], 0.7, 0.0, 0); U.hzEyeW.value.set(...ew); U.hzBrow.value.set(0.4, 0, 0.75, 1);
        renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, true);
        renderer.render(sc, cam);
        renderer.readRenderTargetPixels(rt, 0, 0, N, N, buf);
        const id = g.createImageData(N, N), D = id.data;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          const s = ((N - 1 - y) * N + x) * 4, d = (y * N + x) * 4, a = buf[s + 3], kk = a > 0 && a < 255 ? 255 / a : 1;
          D[d] = Math.min(255, buf[s] * kk); D[d + 1] = Math.min(255, buf[s + 1] * kk); D[d + 2] = Math.min(255, buf[s + 2] * kk); D[d + 3] = a;
        }
        const pic = document.createElement('canvas'); pic.width = pic.height = N; pic.getContext('2d').putImageData(id, 0, 0);
        g.clearRect(0, 0, N, N);
        g.save(); g.beginPath(); g.arc(N / 2, N / 2, N / 2 - 4, 0, TAU); g.clip();
        const gr = g.createRadialGradient(N * 0.45, N * 0.38, 10, N / 2, N / 2, N / 2); gr.addColorStop(0, '#ffe9df'); gr.addColorStop(1, '#ff9f8f');
        g.fillStyle = gr; g.fillRect(0, 0, N, N); g.drawImage(pic, 0, 0); g.restore();
        g.lineWidth = 7; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(N / 2, N / 2, N / 2 - 4.5, 0, TAU); g.stroke();
        out[k] = cv.toDataURL('image/png');
      }
    } catch (e) { console.warn('HALA.portrait', e); }
    finally {
      if (parent) parent.add(root); root.position.copy(pos); root.rotation.y = ry; root.updateMatrixWorld(true);
      U.hzEye.value.copy(saved.eye); U.hzEyeW.value.copy(saved.ew); U.hzMouth.value.copy(saved.mo); U.hzBrow.value.copy(saved.br); HU.hzOff.value.copy(saved.ho); S.held.visible = saved.held;
      renderer.setRenderTarget(prevRT); renderer.setClearColor(prevCol, prevA); rt.dispose();
    }
    if (out.smile) PORTRAIT = out;
    return out.smile ? out : null;
  }

  // QA: belirli bir hareketi zorla (ekran görüntüsü için) — HALA._qa.act('hug') vb.
  const _qa = {
    act(k, o = {}) {
      if (!S.ctx) return false;
      if (k === 'hug') { S.cd.hug = 0; onFezaLow({}); }
      else if (k === 'team') { api.charge = 1; teamMove({ blast: S.ctx.api && GAME.teamBlast }); }
      else if (k === 'point') startPoint(o.x ?? S.x + 5, o.z ?? S.z - 3, null);
      else if (k === 'shield') startShield(S.ctx);
      else if (k === 'throw') { let e = null, bd = 1e9; for (const q of S.ctx.enemies || []) { const d = q && !q.dead ? Math.hypot(q.x - S.x, q.z - S.z) : 1e9; if (d < bd) { bd = d; e = q; } } if (e) startThrow(e, S.ctx); }
      else if (k === 'boost') boost(o.x, o.z, o);
      else startAct(k, Object.assign({ dur: 3 }, o));
      return true;
    },
    pose(name, w = 1) { S.qaPose = name ? { name, w } : null; },
    get act_() { return S.act && S.act.k; },
  };

  // Vitrin (test_yoldas.html): oyun bağlamı olmadan modeli kurar; kendi kendine poz değiştirir (el sallar, kollarını kavuşturur).
  function vitrin() {
    const g = buildModel(); g.scale.setScalar(HALA_SCALE); S.root = g; S.t = 0; S.vel = 0; S.look = null; animate(0);
    const seq = ['wave', null, 'clasp', null, 'tuck', null];
    return { root: g, upd(dt, t) { S.t += dt; const k = Math.floor(t / 2.2) % seq.length, w = seq[k] ? bump((t % 2.2) / 2.2, 0, .2, .8, 1) : 0; S.qaPose = seq[k] ? { name: seq[k], w } : null; animate(dt); }, dispose() { if (g.parent) g.parent.remove(g); } };
  }
  Object.defineProperty(api, 'busy', { get: () => (S.act ? S.act.k : null), enumerable: true });   // şu anki eylem (yoksa null)
  const kayit = { id: 'hala', ad: 'Hala sıcak ekmek sarılması', get bekleme() { return HALA_AYAR.bekleme; }, canEsik: 0.5, dusman: 4, b9: { bekleme: 60 },
    tetik(ctx) { return ctx.canOrani < HALA_AYAR.canEsik || ctx.yakinDusman >= HALA_AYAR.dusman; },
    eylem() { if (!S.ctx || S.cd.hug > 0) return 0; onFezaLow({}); return 1; }, hazir() { return !!S.ctx && S.cd.hug <= 0 && !S.act; } };
  const ayar = o => Object.assign(HALA_AYAR, o);
  return Object.assign(api, { kayit, ayar, vitrin, create, update, onFezaHurt, onFezaLow, onFezaDown, onCheer, teamReady, teamMove, pointTo, say, boost, dance, cheer, portrait,
    wave, goTo, release, expr,
    _S: S, _M: M, _qa, _pies: PIES });
})();

window.KK_ONAYLI = { FEZA, BILBO, PIRIL, BABA, HALA };
})();
