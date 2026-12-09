/* SAHA: çim, çizgiler, kaleler + ağ, kenar duvarı, tribün, seyirciler, bayraklar, gökyüzü, ışık ve 3 rakip teması.
   Dünya: x = saha boyu (rakip kale +x), z = en, y = yukarı; metre. Kare başına yeni nesne yok; hareketler gölgelendiricide. */
(function () {
'use strict';
const T = window.THREE;
const BOY = 32, EN = 20, HX = BOY / 2, HZ = EN / 2;          // oyun alanı
const KG = 5, KY = 2, KD = 1.6, DR = 0.1;                    // kale genişliği, yüksekliği, derinliği, direk yarıçapı
const PX = 18.8, PZ = 12.8;                                  // çim zeminin yarı boyu (dış pay dahil)
const DX = 18.6, DZ = 12.6;                                  // alçak duvar
const cl = (v, a, b) => v < a ? a : v > b ? b : v;

const SAHA = window.SAHA = {
  boy: BOY, en: EN, kaleGen: KG, kaleYuk: KY, kaleDerin: KD, direkR: DR,
  sinir: { xMin: -HX, xMax: HX, zMin: -HZ, zMax: HZ, duvarX: DX - 0.2, duvarZ: DZ - 0.2 },
  // 0: Feza'nın kalesi (-x), 1: rakip kale (+x). yon: kalenin ağzının baktığı x yönü
  kaleler: [
    { x: -HX, z: 0, gen: KG, yuk: KY, derin: KD, yon: 1, kimin: 'biz' },
    { x: HX, z: 0, gen: KG, yuk: KY, derin: KD, yon: -1, kimin: 'onlar' }
  ],
  direkler: [],   // {a:{x,y,z}, b:{x,y,z}, r}: iki direk + üst direk, her kale için
  temaAdi: 'ayi', hazir: false
};
SAHA.olcu = { boy: BOY, en: EN, kaleEn: KG, kaleYuk: KY, kaleDerin: KD, direkR: DR };   // OYUN buradan okur
for (const k of SAHA.kaleler) {
  SAHA.direkler.push({ a: { x: k.x, y: 0, z: -KG / 2 }, b: { x: k.x, y: KY, z: -KG / 2 }, r: DR, kale: k });
  SAHA.direkler.push({ a: { x: k.x, y: 0, z: KG / 2 }, b: { x: k.x, y: KY, z: KG / 2 }, r: DR, kale: k });
  SAHA.direkler.push({ a: { x: k.x, y: KY, z: -KG / 2 }, b: { x: k.x, y: KY, z: KG / 2 }, r: DR, kale: k });
}

// ───────── ortak zaman ve gölgelendirici kancaları ─────────
// zaman, tezahürat (bizim gol), rakip golü, dalga cephesinin x'i, alkış, bayrak sallama gücü
const U = { t: { value: 0 }, cos: { value: 0 }, rak: { value: 0 }, dalga: { value: 999 }, alkis: { value: 0 }, bayrak: { value: 0 } };
const HAREKET = {
  // seyirci: hafif kıpırdama, ara sıra zıplama, gol olunca hep birlikte zıplama; kollar omuzdan döner
  seyirci: `
#ifdef USE_INSTANCING
  float sf = instanceMatrix[3].x * 1.71 + instanceMatrix[3].z * 2.37;
  float sh = fract(sin(sf * 12.9898) * 43758.5453);
  float hop = abs(sin(sT * (3.2 + sh * 1.6) + sf)) ;
  float kendi = smoothstep(0.82, 0.98, sin(sT * (0.35 + sh * 0.3) + sf * 3.1));   // ara sıra tek tük ayağa fırlar
  float sevin = max(sC * (1.0 - sTk), sR * sTk);                                    // kendi takımı gol atınca
  float uzgun = cl01(sR * (1.0 - sTk) + sC * sTk);                                  // öbür takım gol atınca: eller başta
  float dalga = exp(-pow((instanceMatrix[3].x - sD) / 2.2, 2.0));                   // tribün dalgası
  float zip = 0.025 * abs(sin(sT * 2.1 + sf)) + hop * (0.18 * kendi + 0.45 * sevin) * (1.0 - uzgun) + dalga * 0.5;
  float sall = cl01(0.25 + 0.75 * smoothstep(0.3, 0.9, sin(sT * (0.5 + sh * 0.4) + sf * 1.7)) * (0.4 + sh)) ;
  float aci = mix(0.35, 2.5, max(max(sall * 0.75, kendi), max(sevin, dalga))) + sin(sT * 9.0 + sf) * (0.25 + 0.2 * sevin);
  aci = mix(aci, 1.15 + sin(sT * 17.0 + sf) * 0.32, sA * (1.0 - uzgun));         // el çırpma
  aci = mix(aci, 2.7 + sin(sT * 2.0 + sf) * 0.05, uzgun);                           // "ah": eller başta
  transformed.z += uzgun * 0.04 * transformed.y;                                    // hafif öne eğilir
  if (sK.z != 0.0) {
    float a = aci * sign(sK.z);
    vec3 r = transformed - sP; float ca = cos(a), sa = sin(a);
    transformed = sP + vec3(r.x * ca - r.y * sa, r.x * sa + r.y * ca, r.z);
  }
  transformed.y += zip;
  transformed.x += sin(sT * 1.3 + sf) * 0.03 * transformed.y;
#endif`,
  // bayrak ve flama: uca doğru dalgalanır (sK.y ağırlık)
  bayrak: `float bk = 1.0 + sB * 2.2; transformed.z += sK.y * sin(sT * (6.0 + sB * 5.0) + position.x * 2.1 + position.y * 1.3) * 0.12 * bk; transformed.x += sK.y * cos(sT * 5.0 + position.z * 1.7) * 0.05 * bk;`,
  // ağaç tepesi rüzgârda hafifçe salınır
  agac: `
#ifdef USE_INSTANCING
  float sf = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.17; float sw = sK.y * transformed.y * 0.05;
  transformed.x += sin(sT * 1.4 + sf) * sw; transformed.z += cos(sT * 1.1 + sf * 1.3) * sw * 0.7;
#endif`,
  yok: ''
};
function malz(mod, o) {   // köşe renkli Lambert; kopya rengi yalnız sK.x = 1 olan parçaları boyar
  o = Object.assign({}, o || {}); const takim = o.takim || 0, kar = !!o.kar, parla = o.parla || 0; delete o.takim; delete o.kar; delete o.parla;
  const m = new T.MeshLambertMaterial(Object.assign({ color: 0xffffff, vertexColors: true }, o));
  const tk = { value: takim };
  m.onBeforeCompile = sh => {
    sh.uniforms.sT = U.t; sh.uniforms.sC = U.cos; sh.uniforms.sR = U.rak; sh.uniforms.sD = U.dalga; sh.uniforms.sA = U.alkis; sh.uniforms.sB = U.bayrak;
    sh.uniforms.sTk = tk;
    // kar: beyaz parçalar tonlu ışıkta grileşmesin (hafif kendi ışığı, temiz beyaz-mavi)
    // parla: kendi rengiyle hafif ışıldar (kelebek kanatları her açıdan canlı ama yumuşak)
    if (parla) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\n totalEmissiveRadiance += vColor.rgb * ' + parla.toFixed(2) + ';\n#endif');
    if (kar) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\n totalEmissiveRadiance += vColor.rgb * 0.30 * smoothstep(0.78, 0.92, min(vColor.r, min(vColor.g, vColor.b)));\n#endif');
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float sT;\nuniform float sC;\nuniform float sR;\nuniform float sD;\nuniform float sA;\nuniform float sB;\nuniform float sTk;\nattribute vec3 sK;\nattribute vec3 sP;\nfloat cl01(float v){return clamp(v,0.0,1.0);}')
      .replace('#include <color_vertex>', 'vColor = color;\n#ifdef USE_INSTANCING_COLOR\nvColor *= mix(vec3(1.0), instanceColor.xyz, sK.x);\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (HAREKET[mod] || ''));
  };
  m.customProgramCacheKey = () => 'saha-' + mod + (kar ? '-kar' : '') + (parla ? '-p' + parla : '');
  return m;
}

// ───────── birleşik geometri kurucusu ─────────
function yapi() {
  const pos = [], nor = [], col = [], kk = [], pv = [], taban = new T.Matrix4(), m = new T.Matrix4(), nm = new T.Matrix3(), o = new T.Object3D(), v = new T.Vector3(), c = new T.Color(), pw = new T.Vector3();
  o.rotation.order = 'YXZ';
  return {
    yer(x, y, z, ry, s) { o.position.set(x, y, z); o.rotation.set(0, ry || 0, 0); o.scale.setScalar(s || 1); o.updateMatrix(); taban.copy(o.matrix); return this; },
    // geo; konum; ölçek; renk; dönüş; k: [boya, dalga, kol(+1 sağ/-1 sol)] ya da işlev(p) ; piv: kol omzu (yerel)
    ekle(geo, x, y, z, sx, sy, sz, renk, rx, ry, rz, k, piv, ton) {
      o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx || 0, ry || 0, rz || 0); o.updateMatrix();
      m.multiplyMatrices(taban, o.matrix); nm.getNormalMatrix(m); c.set(renk);
      if (piv) pw.set(piv[0], piv[1], piv[2]).applyMatrix4(taban); else pw.set(0, 0, 0);
      const g = geo.userData.nd || (geo.userData.nd = geo.index ? geo.toNonIndexed() : geo), p = g.attributes.position, n = g.attributes.normal;
      const tonlu = ton !== false;
      for (let i = 0; i < p.count; i++) {
        const ny = n.getY(i), f = tonlu ? (1 + 0.06 * Math.max(ny, 0) + 0.16 * Math.min(ny, 0)) * (0.86 + 0.16 * cl(p.getY(i) + 0.5, 0, 1)) : 1;
        v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
        const wy = v.y;
        v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
        col.push(Math.min(1, c.r * f), Math.min(1, c.g * f), Math.min(1, c.b * f));
        if (typeof k === 'function') { const q = k(p.getX(i), p.getY(i), p.getZ(i), wy); kk.push(q[0], q[1], q[2]); }
        else if (k) kk.push(k[0] || 0, k[1] || 0, k[2] || 0); else kk.push(0, 0, 0);
        pv.push(pw.x, pw.y, pw.z);
      }
      return this;
    },
    bos() { return pos.length === 0; },
    geo() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('sK', new T.Float32BufferAttribute(kk, 3));
      g.setAttribute('sP', new T.Float32BufferAttribute(pv, 3)); g.computeBoundingSphere();
      return g;
    }
  };
}
const G = {};
function geoKur() {
  if (G.kure) return;
  G.kure = new T.SphereGeometry(1, 16, 12); G.kureK = new T.SphereGeometry(1, 9, 7);
  G.sil = new T.CylinderGeometry(1, 1, 1, 14); G.silK = new T.CylinderGeometry(1, 1, 1, 8);
  G.koni = new T.ConeGeometry(1, 1, 12); G.koniK = new T.ConeGeometry(1, 1, 8);
  G.yarim = new T.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  G.kapsul = new T.CapsuleGeometry(1, 1, 4, 10);
  G.torus = new T.TorusGeometry(1, 0.35, 8, 16);
  { // yuvarlak köşeli tombul kutu
    const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, r = 0.22, q = new T.Vector3(), c = new T.Vector3();
    for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); c.set(cl(q.x, -.5 + r, .5 - r), cl(q.y, -.5 + r, .5 - r), cl(q.z, -.5 + r, .5 - r)); q.sub(c); if (q.lengthSq() < 1e-8) q.set(0, 1, 0); q.normalize(); n.setXYZ(i, q.x, q.y, q.z); q.multiplyScalar(r).add(c); p.setXYZ(i, q.x, q.y, q.z); }
    G.kutu = g;
  }
  { // pahlı ince kutu (duvar panoları için daha az yuvarlak)
    const g = new T.BoxGeometry(1, 1, 1, 2, 2, 2), p = g.attributes.position, n = g.attributes.normal, r = 0.12, q = new T.Vector3(), c = new T.Vector3();
    for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); c.set(cl(q.x, -.5 + r, .5 - r), cl(q.y, -.5 + r, .5 - r), cl(q.z, -.5 + r, .5 - r)); q.sub(c); if (q.lengthSq() < 1e-8) q.set(0, 1, 0); q.normalize(); n.setXYZ(i, q.x, q.y, q.z); q.multiplyScalar(r).add(c); p.setXYZ(i, q.x, q.y, q.z); }
    G.pano = g;
  }
  { // üçgen flama (düz, iki yüzlü çizilir)
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0, -1, 0, 0.5, 0, 0, -0.5, 0, 0, 0, -1, 0], 3));
    g.setAttribute('normal', new T.Float32BufferAttribute([0, 0.8, 0.6, 0, 0.8, 0.6, 0, 0.8, 0.6, 0, 0.8, -0.6, 0, 0.8, -0.6, 0, 0.8, -0.6], 3));   // normal yukarı eğik: iki yüzü de aydınlık, renkler canlı
    G.flama = g;
  }
  { // dağ/tepe: yumuşak omuzlu koni
    const g = new T.ConeGeometry(1, 1, 18, 6), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getY(i) + .5, k = t < 1 ? Math.pow(1 - t, .55) / (1 - t) : 0; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    g.computeVertexNormals(); G.tepe = g;
  }
}
function tuval(w, h, ciz) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; ciz(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
let tohum = 1;
const R = () => { tohum = (tohum * 1664525 + 1013904223) >>> 0; return tohum / 4294967296; };

// ───────── sahne parçaları ─────────
let sahne = null, sabit = null, temaGrup = null, gunes = null, gokIsik = null, gok = null;
const aglar = [];        // {mesh, u:{t,g,p}, grup}
let pervane = null, bulutlar = null;   // bulutlar: gökte çok yavaş süzülür

let cimDoku = null, cimCiz = null;
// tema süsü: yalnız çizgilerin DIŞINDAKİ kenar payında (oyun alanı sade kalır) + çok hafif tema tonu
function cimTemaSus(g, W, H, X, Y, s, ad) {
  let t = ad === 'penguen' ? 5 : ad === 'tavsan' ? 9 : 3; const r = () => { t = (t * 1664525 + 1013904223) >>> 0; return t / 4294967296; };
  const kenarda = (x, z) => (Math.abs(x) > HX + 0.55 || Math.abs(z) > HZ + 0.55) && !(Math.abs(x) > HX - 0.5 && Math.abs(z) < KG / 2 + 1.5);   // kale arkası temiz: ağ net okunsun
  const yer = () => { for (let k = 0; k < 30; k++) { const x = (r() * 2 - 1) * (PX - 0.15), z = (r() * 2 - 1) * (PZ - 0.15); if (kenarda(x, z)) return [x, z]; } return null; };
  if (ad === 'penguen') {
    g.fillStyle = 'rgba(225,240,255,0.07)'; g.fillRect(0, 0, W, H);                          // serin, ayazlı ton
    // duvar dibine birikmiş dalgalı kar şeridi (net kenarlı, bulanık değil) + serpiştirilmiş kar taneleri
    g.fillStyle = '#f6faff';
    const serit = (x0, z0, x1, z1, nx, nz) => {   // (x0,z0)→(x1,z1) duvar dibi; (nx,nz) sahaya doğru
      const n = 90; g.beginPath(); g.moveTo(X(x0), Y(z0));
      for (let i = 0; i <= n; i++) { const u = i / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, k = Math.abs(x) > HX - 0.5 && Math.abs(z) < KG / 2 + 0.9 ? 0.15 : 1, d = (1.0 + 0.3 * Math.sin(u * 37 + x0) + 0.16 * Math.sin(u * 91 + z0 * 2)) * k; g.lineTo(X(x + nx * d), Y(z + nz * d)); }
      g.lineTo(X(x1), Y(z1)); g.closePath(); g.fill();
    };
    serit(-PX, -PZ, PX, -PZ, 0, 1); serit(-PX, PZ, PX, PZ, 0, -1); serit(-PX, -PZ, -PX, PZ, 1, 0); serit(PX, -PZ, PX, PZ, -1, 0);
    g.fillStyle = 'rgba(255,255,255,0.75)'; for (let i = 0; i < 1100; i++) { const p = yer(); if (!p) continue; g.beginPath(); g.arc(X(p[0]), Y(p[1]), 1.2 + r() * 1.6, 0, 7); g.fill(); }
  } else if (ad === 'tavsan') {
    g.fillStyle = 'rgba(255,214,150,0.06)'; g.fillRect(0, 0, W, H);                         // ılık gün batımı tonu
    const renk = ['#ffffff', '#ffd1e3', '#ffe27a', '#ffb3cf'];
    for (let i = 0; i < 260; i++) {                                                          // küçük çayır çiçekleri
      const p = yer(); if (!p) continue; const x = X(p[0]), y = Y(p[1]), rr = (0.06 + r() * 0.05) * s;
      g.fillStyle = renk[i % renk.length];
      for (let k = 0; k < 5; k++) { const a = k * 1.2566 + i; g.beginPath(); g.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr, rr * 0.75, 0, 7); g.fill(); }
      g.fillStyle = '#ffb02e'; g.beginPath(); g.arc(x, y, rr * 0.55, 0, 7); g.fill();
    }
  } else {
    g.fillStyle = 'rgba(255,240,200,0.035)'; g.fillRect(0, 0, W, H);                       // güneşli sıcak ton
    const renk = ['#d79a4e', '#dcb45a', '#c27a43', '#cfa04f'];   // soluk sonbahar tonları (konfetiye benzemesin)
    for (let i = 0; i < 110; i++) {                                                          // ormandan uçmuş birkaç yaprak
      const p = yer(); if (!p) continue; const x = X(p[0]), y = Y(p[1]), l = (0.13 + r() * 0.09) * s;
      g.save(); g.translate(x, y); g.rotate(r() * 6.3); g.fillStyle = renk[i % renk.length];
      g.beginPath(); g.ellipse(0, 0, l, l * 0.45, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(120,60,20,0.45)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore();
    }
    for (let i = 0; i < 130; i++) { const p = yer(); if (!p) continue; const x = X(p[0]), y = Y(p[1]), rr = 0.06 * s; g.fillStyle = '#ffffff';
      for (let k = 0; k < 6; k++) { const a = k * 1.047; g.beginPath(); g.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr, rr * 0.6, 0, 7); g.fill(); } g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(x, y, rr * 0.5, 0, 7); g.fill(); }
  }
}
SAHA.cimTema = function (ad) {   // tema değişince çim dokusu bir kez yeniden çizilir (kare başına iş yok)
  if (!cimDoku || !cimCiz) return;
  const c = cimDoku.image; cimCiz(c.getContext('2d'), ad); cimDoku.needsUpdate = true;
};
function cimKur() {   // çim: soluk iki tonlu şeritler + net, biraz kalın beyaz çizgiler (tek doku, tek çizim)
  const W = 2048, H = Math.round(W * PZ / PX), s = W / (2 * PX);
  cimCiz = (g, ad) => {
    const X = x => (x + PX) * s, Y = z => (z + PZ) * s;
    g.fillStyle = '#98ca78'; g.fillRect(0, 0, W, H);
    const ser = BOY / 10;
    for (let i = -2; i < 12; i++) { g.fillStyle = i % 2 ? '#86c35e' : '#77b553'; /* biraz daha taze, güneşli yeşil (hâlâ sakin) */ g.fillRect(X(-HX + i * ser), 0, ser * s + 1, H); }
    // çapraz biçme izi: enine çok hafif açık/koyu bantlar (kareli çim; sakin)
    for (let j = -3; j < 8; j++) { g.fillStyle = j % 2 ? 'rgba(255,255,235,0.045)' : 'rgba(30,70,20,0.035)'; g.fillRect(0, Y(-HZ + j * 4), W, 4 * s + 1); }
    // dış pay biraz daha sakin
    g.fillStyle = 'rgba(70,120,60,0.20)';
    g.fillRect(0, 0, W, Y(-HZ - 0.5)); g.fillRect(0, Y(HZ + 0.5), W, H); g.fillRect(0, 0, X(-HX - 0.5), H); g.fillRect(X(HX + 0.5), 0, W, H);
    tohum = 7;
    for (let i = 0; i < 9000; i++) { g.fillStyle = i % 3 ? 'rgba(255,255,230,0.06)' : 'rgba(40,90,30,0.07)'; g.fillRect(R() * W, R() * H, 2 + R() * 3, 2 + R() * 3); }
    for (let i = 0; i < 40; i++) { const x = R() * W, y = R() * H, r = 40 + R() * 90, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, i % 2 ? 'rgba(255,255,220,0.06)' : 'rgba(60,110,40,0.06)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    if (ad) cimTemaSus(g, W, H, X, Y, s, ad);
    // çizgiler
    const lw = 0.17 * s; g.strokeStyle = 'rgba(255,255,255,0.96)'; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round';
    const dik = (x0, z0, x1, z1) => { g.strokeRect(X(x0), Y(z0), (x1 - x0) * s, (z1 - z0) * s); };
    dik(-HX, -HZ, HX, HZ);
    g.beginPath(); g.moveTo(X(0), Y(-HZ)); g.lineTo(X(0), Y(HZ)); g.stroke();
    g.beginPath(); g.arc(X(0), Y(0), 3 * s, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(X(0), Y(0), 0.22 * s, 0, 7); g.fill();
    for (const sg of [-1, 1]) {
      const x0 = sg * HX, x1 = sg * (HX - 4.2), x2 = sg * (HX - 1.6);
      dik(Math.min(x0, x1), -5.5, Math.max(x0, x1), 5.5);            // ceza sahası
      dik(Math.min(x0, x2), -3.6, Math.max(x0, x2), 3.6);            // kale alanı
      g.beginPath(); g.arc(X(sg * (HX - 3.2)), Y(0), 0.16 * s, 0, 7); g.fill();   // penaltı noktası
      { const ya = Math.acos(1.0 / 2.6);   // ceza yayı: uçları ceza sahası çizgisine değer (havada asılı hilal gibi durmasın)
        g.beginPath(); g.arc(X(sg * (HX - 3.2)), Y(0), 2.6 * s, sg > 0 ? Math.PI - ya : -ya, sg > 0 ? Math.PI + ya : ya); g.stroke(); }
      for (const sz of [-1, 1]) { const a = sg > 0 ? (sz > 0 ? Math.PI : Math.PI / 2) : (sz > 0 ? -Math.PI / 2 : 0); g.beginPath(); g.arc(X(sg * HX), Y(sz * HZ), 0.8 * s, sg > 0 ? (sz > 0 ? Math.PI : Math.PI / 2) : (sz > 0 ? 1.5 * Math.PI : 0), sg > 0 ? (sz > 0 ? 1.5 * Math.PI : Math.PI) : (sz > 0 ? 2 * Math.PI : Math.PI / 2)); g.stroke(); void a; }
    }
    // kale arkası: hafif çukur gölge
    for (const sg of [-1, 1]) {
      const cx = X(sg * (HX + KD * 0.5)), cy = Y(0), rx = (KD * 0.9 + 0.6) * s, ry = (KG * 0.5 + 0.8) * s;
      g.save(); g.translate(cx, cy); g.scale(rx / ry, 1); const gr = g.createRadialGradient(0, 0, 0, 0, 0, ry);
      gr.addColorStop(0, 'rgba(40,70,30,0.30)'); gr.addColorStop(0.6, 'rgba(40,70,30,0.16)'); gr.addColorStop(1, 'rgba(40,70,30,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, ry, 0, 7); g.fill(); g.restore();
    }
   };
  const doku = tuval(W, H, (g) => cimCiz(g, null)); cimDoku = doku;
  doku.generateMipmaps = true; doku.minFilter = T.LinearMipmapLinearFilter;
  // yakın planda çim dokusu: küçük, tekrarlanan ot çizikleri (yalnız hafif açık/koyu; renk aynı kalır, uzaktan sakin)
  tohum = 11;
  const ince = tuval(256, 256, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      const x = R() * w, y = R() * h, l = 4 + R() * 7, a = -1.2 - R() * 0.7, ac = R() < 0.5;
      g.strokeStyle = ac ? 'rgba(200,200,200,0.55)' : 'rgba(40,40,40,0.5)'; g.lineWidth = 1 + R() * 1.2;
      for (const dx of [0, -w, w]) for (const dy of [0, -h, h]) { g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); g.stroke(); }
    }
  });
  ince.colorSpace = T.NoColorSpace; ince.wrapS = ince.wrapT = T.RepeatWrapping; ince.generateMipmaps = true; ince.minFilter = T.LinearMipmapLinearFilter;
  const cm = new T.MeshLambertMaterial({ map: doku });
  cm.onBeforeCompile = sh => {
    sh.uniforms.cimInce = { value: ince };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D cimInce;')
      .replace('#include <map_fragment>', `#include <map_fragment>
  { vec2 iu = vMapUv * vec2(${(PX * 2 / 3.2).toFixed(2)}, ${(PZ * 2 / 3.2).toFixed(2)});
    float ic = texture2D(cimInce, iu).r * 0.6 + texture2D(cimInce, iu * 0.37 + 0.31).r * 0.4;
    float cizgi = smoothstep(0.80, 0.95, min(diffuseColor.r, diffuseColor.b) * 1.15);   // beyaz çizgilere dokunma
    diffuseColor.rgb *= mix(0.8 + ic * 0.4, 1.0, cizgi);
    totalEmissiveRadiance += vec3(0.13, 0.13, 0.12) * cizgi; }`);   // beyaz çizgiler gölgede de net beyaz kalsın
  };
  cm.customProgramCacheKey = () => 'saha-cim3';
  { const rd = window.SAHNE && SAHNE.renderer; doku.anisotropy = rd && rd.capabilities ? Math.min(8, rd.capabilities.getMaxAnisotropy()) : 4; }   // uzak çizgiler bulanıklaşmasın
  const m = new T.Mesh(new T.PlaneGeometry(PX * 2, PZ * 2), cm);
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.name = 'cim'; sabit.add(m);
}

function kaleKur(k, i) {
  const grup = new T.Group(); grup.position.set(k.x, 0, 0); grup.rotation.y = k.yon > 0 ? 0 : Math.PI; grup.name = 'kale' + i;
  // direkler: kalın, yuvarlak, parlak beyaz (yerel: ağız +x'e bakar, ağ -x'e doğru)
  const Y = yapi().yer(0, 0, 0, 0, 1), B = 0xffffff, A = 0xe6edf2, r2 = 0.035, bx = -KD, ux = -1.15, uy = KY - 0.15;
  for (const z of [-KG / 2, KG / 2]) {
    Y.ekle(G.sil, 0, KY / 2, z, DR, KY, DR, B, 0, 0, 0, null, null, false);
    Y.ekle(G.kure, 0, KY, z, DR * 1.08, DR * 1.08, DR * 1.08, B, 0, 0, 0, null, null, false);
    Y.ekle(G.sil, 0, 0.03, z, DR * 1.5, 0.06, DR * 1.5, 0xdfe6ea);
    // arka çerçeve (ince)
    Y.ekle(G.silK, (0 + ux) / 2, (KY + uy) / 2, z, r2, Math.hypot(ux, uy - KY), r2, A, 0, 0, Math.atan2(ux, KY - uy) * -1 + Math.PI / 2 * 0);
    Y.ekle(G.silK, (ux + bx) / 2, uy / 2, z, r2, Math.hypot(bx - ux, uy), r2, A, 0, 0, Math.atan2(bx - ux, uy));
    Y.ekle(G.silK, bx / 2, r2, z, r2, -bx, r2, A, 0, 0, Math.PI / 2);
  }
  Y.ekle(G.sil, 0, KY, 0, DR, KG, DR, B, Math.PI / 2, 0, 0, null, null, false);
  Y.ekle(G.silK, ux, uy, 0, r2, KG, r2, A, Math.PI / 2, 0, 0);
  Y.ekle(G.silK, bx, r2, 0, r2, KG, r2, A, Math.PI / 2, 0, 0);
  const dm = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x4a4a4a });
  const direk = new T.Mesh(Y.geo(), dm); direk.castShadow = true; direk.receiveShadow = false; grup.add(direk);
  // ağ: dört yama (üst, arka, iki yan); kenarlar çerçeveye bağlı, orta serbest
  const pos = [], nor = [], uv = [], ak = [], an = [], idx = [];
  const yama = (P00, P10, P01, P11, nu, nv, N, du, dv) => {
    const b = pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let ii = 0; ii <= nu; ii++) {
      const u = ii / nu, v = j / nv;
      for (let c = 0; c < 3; c++) pos.push((1 - u) * (1 - v) * P00[c] + u * (1 - v) * P10[c] + (1 - u) * v * P01[c] + u * v * P11[c]);
      nor.push(N[0], N[1], N[2]); uv.push(u * du / 0.2, v * dv / 0.2);
      ak.push(Math.pow(Math.sin(Math.PI * u) * Math.sin(Math.PI * v), 0.7)); an.push(N[0], N[1], N[2]);
    }
    for (let j = 0; j < nv; j++) for (let ii = 0; ii < nu; ii++) { const a = b + j * (nu + 1) + ii, c = a + 1, d = a + nu + 1, e = d + 1; idx.push(a, c, d, c, e, d); }
  };
  const z0 = -KG / 2, z1 = KG / 2;
  yama([0, KY, z0], [ux, uy, z0], [0, KY, z1], [ux, uy, z1], 6, 16, [0.15, 1, 0], Math.hypot(ux, KY - uy), KG);          // üst
  yama([ux, uy, z0], [bx, 0, z0], [ux, uy, z1], [bx, 0, z1], 10, 16, [-1, 0.2, 0], Math.hypot(bx - ux, uy), KG);         // arka
  for (const z of [z0, z1]) yama([0, 0, z], [bx, 0, z], [0, KY, z], [ux, uy, z], 8, 10, [0, 0, Math.sign(z)], -bx, KY);     // yanlar
  const ng = new T.BufferGeometry();
  ng.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ng.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  ng.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ng.setAttribute('agK', new T.Float32BufferAttribute(ak, 1)); ng.setAttribute('agN', new T.Float32BufferAttribute(an, 3));
  ng.setIndex(idx); ng.computeBoundingSphere(); ng.boundingSphere.radius += 1;
  const u = { t: { value: 9 }, g: { value: 0 }, p: { value: new T.Vector3(-1, 1, 0) } };
  const nm = new T.MeshLambertMaterial({ map: agDoku(), transparent: true, side: T.DoubleSide, depthWrite: false, alphaTest: 0.04, emissive: 0x555555, emissiveMap: null });
  nm.onBeforeCompile = sh => {
    sh.uniforms.agT = u.t; sh.uniforms.agG = u.g; sh.uniforms.agP = u.p; sh.uniforms.sT = U.t;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float agT;\nuniform float agG;\nuniform vec3 agP;\nuniform float sT;\nattribute float agK;\nattribute vec3 agN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  float d = distance(position, agP);
  float e = exp(-agT * 3.0);
  float sis = exp(-d * d * 0.8) * (0.62 + 0.38 * cos(agT * 10.0)) ;
  float dal = sin(agT * 15.0 - d * 5.5) * exp(-d * 0.55) * 0.35;
  vec3 yon = normalize(agN + vec3(-1.1, 0.0, 0.0));
  transformed += yon * agK * agG * e * (sis + dal);
  transformed += agN * agK * 0.02 * sin(sT * 1.7 + position.z * 1.9 + position.y);
  vAgD = clamp(-position.x / ${KD.toFixed(2)}, 0.0, 1.0);
  vAgS = clamp(agK * agG * e * sis * 2.5, 0.0, 1.0);`)
      .replace('void main() {', 'varying float vAgD;\nvarying float vAgS;\nvoid main() {');
    // derinlik: ağın arka kısmı biraz daha gölgeli (kale "içi" okunur); top çarpınca vurulan yer kısa bir an parlar
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying float vAgD;\nvarying float vAgS;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  diffuseColor.rgb *= mix(1.0, 0.8, vAgD);\n  totalEmissiveRadiance = totalEmissiveRadiance * mix(1.0, 0.55, vAgD) + vec3(0.55, 0.5, 0.3) * vAgS;');
  };
  nm.customProgramCacheKey = () => 'saha-ag2';
  const ag = new T.Mesh(ng, nm); ag.renderOrder = 2; grup.add(ag);
  aglar.push({ mesh: ag, u, grup });
  sabit.add(grup);
}
let agDokuT = null;
function agDoku() {
  if (agDokuT) return agDokuT;
  agDokuT = tuval(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(0, 2); g.lineTo(w, 2); g.moveTo(2, 0); g.lineTo(2, h); g.stroke();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(2, 2, 4, 0, 7); g.fill();
  });
  agDokuT.wrapS = agDokuT.wrapT = T.RepeatWrapping; return agDokuT;
}

function duvarKur() {   // alçak, tombul duvar; renkli panolar + beyaz yuvarlak üst kenar; köşe bayrakları ve flamalar
  const Y = yapi().yer(0, 0, 0, 0, 1), renk = [0xffb36b, 0x8ec9f0, 0xfff1c9, 0xf5a3c0, 0xa9e0a0];
  let n = 0;
  const parca = (x, z, uz, yatay) => {
    const c = renk[n++ % renk.length];
    if (yatay) { Y.ekle(G.pano, x, 0.32, z, uz - 0.06, 0.6, 0.26, c); Y.ekle(G.kutu, x, 0.66, z, uz + 0.02, 0.16, 0.34, 0xffffff); }
    else { Y.ekle(G.pano, x, 0.32, z, 0.26, 0.6, uz - 0.06, c); Y.ekle(G.kutu, x, 0.66, z, 0.34, 0.16, uz + 0.02, 0xffffff); }
  };
  const L = 2.48; const nx = Math.round(DX * 2 / L), nz = Math.round(DZ * 2 / L);
  for (let i = 0; i < nx; i++) { const x = -DX + (i + 0.5) * (DX * 2 / nx); parca(x, -DZ, DX * 2 / nx, true); parca(x, DZ, DX * 2 / nx, true); }
  for (let i = 0; i < nz; i++) { const z = -DZ + (i + 0.5) * (DZ * 2 / nz); parca(-DX, z, DZ * 2 / nz, false); parca(DX, z, DZ * 2 / nz, false); }
  for (const x of [-DX, DX]) for (const z of [-DZ, DZ]) Y.ekle(G.kure, x, 0.68, z, 0.26, 0.26, 0.26, 0xffffff);
  const m = new T.Mesh(Y.geo(), malz('yok')); m.name = 'duvar'; sabit.add(m);
  // tribün basamakları (uzak kenar iki öbek + yakın kenar iki küçük + kale arkaları)
  const T2 = yapi().yer(0, 0, 0, 0, 1);
  for (const t of TRIBUN) {
    T2.yer(t.x, 0, t.z, t.ry, 1);
    for (let s = 0; s < t.sira; s++) T2.ekle(G.kutu, 0, 0.18 + s * 0.17, -s * 0.85, t.uz, 0.36 + s * 0.34, 0.9, s % 2 ? 0xd9b48c : 0xe8c79e);
    T2.ekle(G.kutu, -t.uz / 2 + 0.1, 0.4 + t.sira * 0.17, -(t.sira - 1) * 0.42, 0.22, 0.8 + t.sira * 0.34, t.sira * 0.85 + 0.1, 0xffffff);
    T2.ekle(G.kutu, t.uz / 2 - 0.1, 0.4 + t.sira * 0.17, -(t.sira - 1) * 0.42, 0.22, 0.8 + t.sira * 0.34, t.sira * 0.85 + 0.1, 0xffffff);
  }
  const tm = new T.Mesh(T2.geo(), malz('yok')); tm.name = 'tribun'; sabit.add(tm);
  // bayraklar: köşe bayrakları + uzak kenarda flama ipleri + iki büyük bayrak
  const F = yapi().yer(0, 0, 0, 0, 1);
  const dal = (lx) => [0, cl(lx, 0, 1), 0];
  for (const x of [-HX, HX]) for (const z of [-HZ, HZ]) {
    F.ekle(G.silK, x, 0.65, z, 0.03, 1.3, 0.03, 0xffffff);
    F.ekle(G.kure, x, 1.31, z, 0.05, 0.05, 0.05, 0xffffff);
    F.ekle(G.flama, x + 0.02, 1.28, z, 0.5, 0.42, 1, 0xff8a2a, 0, 0, Math.PI / 2, (px, py) => [0, cl(-py, 0, 1), 0], null, false);
  }
  const fr = [0xff6b6b, 0xffc93c, 0x6bcB77, 0x4d96ff, 0xc77dff, 0xff9f45];
  for (const z of [-DZ - 0.35]) {   // yalnız uzak kenar: yakın kenardaki flamalar yayın kamerasının önünü kapatır
    for (let i = 0; i <= 4; i++) { const x = -15 + i * 7.5; F.ekle(G.silK, x, 1.45, z, 0.05, 2.9, 0.05, 0xf4f4f4); F.ekle(G.kure, x, 2.92, z, 0.08, 0.08, 0.08, 0xffd34d); }
    for (let i = 0; i < 4; i++) {
      const xa = -15 + i * 7.5, n2 = 9;
      for (let j = 0; j < n2; j++) {
        const u = (j + 0.5) / n2, x = xa + u * 7.5, y = 2.8 - Math.sin(Math.PI * u) * 0.55;
        F.ekle(G.flama, x, y, z, 0.6, 0.55, 1, fr[(j + i) % fr.length], 0, 0, 0, (px, py) => [0, 0.5 + cl(-py, 0, 1) * 0.6, 0], null, false);
      }
      F.ekle(G.silK, xa + 3.75, 2.55, z, 0.012, 7.5, 0.012, 0xffffff, 0, 0, Math.PI / 2);
    }
  }
  // neşeli balon demetleri: yalnız uzak köşelerde ve kale arkası tribünlerin ucunda (oyun alanının dışında); bayraklarla aynı çizimde, rüzgârda hafif sallanır
  {
    const bRenk = [0xff7eb6, 0xffd84d, 0x6cc6ff, 0xff9a3c, 0x6fdc9a, 0xb18cff];
    const sal = (px, py, pz, wy) => [0, cl((wy - 1.1) / 2.6, 0, 1) * 0.65, 0];
    const demet = [[-13.4, -14.9, 0], [13.4, -14.9, 2], [-21.0, -8.6, 4], [21.0, -8.6, 1]];   // kale arkasında değil, uzak köşelerde (kaleyi ve düğmeleri kapatmasın)
    for (const [bx, bz, r0] of demet) {
      const ofs = [[-0.38, 3.35, 0.05], [0.36, 3.5, -0.08], [0.0, 3.95, 0.04]];
      ofs.forEach(([ox, oy, oz], j) => {
        const c = bRenk[(r0 + j) % bRenk.length], x = bx + ox, y = oy, z = bz + oz;
        F.ekle(G.kure, x, y, z, 0.34, 0.41, 0.34, c, 0, 0, 0, sal);
        F.ekle(G.koniK, x, y - 0.44, z, 0.07, 0.08, 0.07, c, Math.PI, 0, 0, sal);                    // düğüm
        const dh = y - 0.48 - 1.2;   // ip: yerdeki küçük toptan balonun düğümüne
        F.ekle(G.silK, bx + ox / 2, 1.2 + dh / 2, bz + oz / 2, 0.012, Math.hypot(ox, dh), 0.012, 0xffffff, 0, 0, -Math.atan2(ox, dh), sal, null, false);
      });
      F.ekle(G.silK, bx, 0.6, bz, 0.035, 1.2, 0.035, 0xffffff); F.ekle(G.kure, bx, 1.2, bz, 0.07, 0.07, 0.07, 0xffd34d);   // ipin bağlı olduğu kısa direk
    }
  }
  // ailemizin pankartı: iki direk (flamalarla aynı çizimde) + pano + Feza'nın yüzü
  const PB = { x: TRIBUN[0].x, z: TRIBUN[0].z - 2.55, y: 3.45, w: 6.4, h: 1.9 };
  for (const sg of [-1, 1]) { F.ekle(G.silK, PB.x + sg * (PB.w / 2 + 0.08), 2.2, PB.z - 0.05, 0.07, 4.4, 0.07, 0xffffff); F.ekle(G.kure, PB.x + sg * (PB.w / 2 + 0.08), 4.45, PB.z - 0.05, 0.13, 0.13, 0.13, 0xffd34d); }
  const bm = new T.Mesh(F.geo(), malz('bayrak', { side: T.DoubleSide })); bm.name = 'bayraklar'; sabit.add(bm);
  const pd = tuval(1024, 304, (g, w, h) => {
    const r = 46; g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.closePath();
    g.fillStyle = '#23306b'; g.fill();
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffa64d'); gr.addColorStop(1, '#ff7a1a');
    g.save(); g.translate(14, 14); g.scale((w - 28) / w, (h - 28) / h); g.fillStyle = gr; g.fill(); g.restore();
    const yildiz = (x, y, R, renk) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.45 : R; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fillStyle = renk; g.fill(); g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = '#23306b'; g.stroke(); };
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w / 2, h / 2, 134, 0, 7); g.fill();   // yüzün çevresinde beyaz yuvarlak çerçeve
    g.lineWidth = 8; g.strokeStyle = '#23306b'; g.stroke();
    g.fillStyle = '#fff1d6'; g.beginPath(); g.arc(w / 2, h / 2, 116, 0, 7); g.fill();
    for (const [x, y, R] of [[150, 152, 82], [310, 110, 46], [300, 220, 34], [874, 152, 82], [714, 110, 46], [724, 220, 34]]) yildiz(x, y, R, '#ffe14d');
  });
  const pano = new T.Mesh(new T.PlaneGeometry(PB.w, PB.h * 304 / 304 * (PB.w / PB.h) * (304 / 1024)), new T.MeshLambertMaterial({ map: pd, side: T.DoubleSide, emissive: 0x262626 }));
  pano.position.set(PB.x, PB.y, PB.z); pano.rotation.x = -0.12; pano.name = 'pankart'; sabit.add(pano);
  SAHA.pankart = pano; PB.yuzBoy = PB.w * 232 / 1024;   // iç dairenin çapı
  SAHA._pb = PB;
}
// tribünler: x, z, ry (yüz sahaya), uzunluk, sıra sayısı
const TRIBUN = [
  { x: -8, z: -14.0, ry: 0, uz: 9, sira: 3 }, { x: 8, z: -14.0, ry: 0, uz: 9, sira: 3 },
  { x: -10, z: 14.0, ry: Math.PI, uz: 5, sira: 2 }, { x: 10, z: 14.0, ry: Math.PI, uz: 5, sira: 2 },
  { x: -20.2, z: 6.5, ry: Math.PI / 2, uz: 4, sira: 2 }, { x: 20.2, z: -6.5, ry: -Math.PI / 2, uz: 4, sira: 2 }
];

// ───────── seyirciler (4 tip, her biri tek InstancedMesh) ─────────
const DERI = [0xf6cfae, 0xe9b48f, 0xc98f68, 0xffe0c4];
function seyirciGeo(tip) {
  const Y = yapi().yer(0, 0, 0, 0, 1), K = 0x2b2b33, kol = (sg) => [0, 0, sg];
  const goz = (x, y, z, r) => { Y.ekle(G.kure, x, y, z, r, r * 1.2, r * 0.7, K); Y.ekle(G.kure, x + r * 0.3, y + r * 0.45, z + r * 0.45, r * 0.32, r * 0.32, r * 0.2, 0xffffff); };
  if (tip === 'insan') {
    const ten = 0xf3c9a6, sac = 0x6b4630;
    Y.ekle(G.kapsul, -0.12, 0.25, 0, 0.1, 0.25, 0.1, 0x46557a); Y.ekle(G.kapsul, 0.12, 0.25, 0, 0.1, 0.25, 0.1, 0x46557a);
    Y.ekle(G.kure, -0.12, 0.05, 0.06, 0.11, 0.08, 0.16, 0x3b3b44); Y.ekle(G.kure, 0.12, 0.05, 0.06, 0.11, 0.08, 0.16, 0x3b3b44);
    Y.ekle(G.kure, 0, 0.72, 0, 0.32, 0.38, 0.27, 0xffffff, 0, 0, 0, [1, 0, 0]);
    Y.ekle(G.kure, 0, 1.24, 0.01, 0.26, 0.26, 0.25, ten);
    Y.ekle(G.kure, 0, 1.33, -0.04, 0.275, 0.22, 0.265, sac);
    Y.ekle(G.kure, 0, 1.24, -0.08, 0.27, 0.24, 0.22, sac);
    goz(-0.09, 1.25, 0.215, 0.04); goz(0.09, 1.25, 0.215, 0.04);
    Y.ekle(G.kure, -0.16, 1.17, 0.19, 0.05, 0.035, 0.02, 0xff9b9b); Y.ekle(G.kure, 0.16, 1.17, 0.19, 0.05, 0.035, 0.02, 0xff9b9b);
    Y.ekle(G.torus, 0, 1.13, 0.2, 0.05, 0.035, 0.03, 0xb5534a, 0, 0, Math.PI);   // gülümseme
    for (const sg of [-1, 1]) {
      Y.ekle(G.kapsul, sg * 0.34, 0.74, 0, 0.085, 0.24, 0.085, 0xffffff, 0, 0, sg * 0.12, [1, 0, sg], [sg * 0.3, 0.92, 0]);
      Y.ekle(G.kure, sg * 0.36, 0.52, 0, 0.09, 0.09, 0.09, ten, 0, 0, 0, [0, 0, sg], [sg * 0.3, 0.92, 0]);
    }
    // sağ elde minik bayrak (kolla birlikte döner; rengi formayla aynı)
    Y.ekle(G.silK, 0.37, 0.52, 0.24, 0.016, 0.5, 0.016, 0xf6f0e6, Math.PI / 2, 0, 0, [0, 0, 1], [0.3, 0.92, 0]);
    Y.ekle(G.flama, 0.37, 0.56, 0.36, 0.22, 0.3, 1, 0xffffff, 0, Math.PI / 2, 0, [1, 0, 1], [0.3, 0.92, 0], false);
  } else if (tip === 'ayi') {
    const k = 0xa8754b, a = 0xf0d7b0;
    for (const sg of [-1, 1]) Y.ekle(G.kure, sg * 0.16, 0.13, 0.04, 0.15, 0.15, 0.17, k);
    Y.ekle(G.kure, 0, 0.55, 0, 0.4, 0.44, 0.36, k); Y.ekle(G.kure, 0, 0.5, 0.17, 0.26, 0.3, 0.22, a);
    Y.ekle(G.torus, 0, 0.88, 0, 0.27, 0.27, 0.32, 0xffffff, Math.PI / 2, 0, 0, [1, 0, 0]);   // atkı
    Y.ekle(G.kure, 0, 1.15, 0.02, 0.32, 0.3, 0.3, k);
    for (const sg of [-1, 1]) { Y.ekle(G.kure, sg * 0.23, 1.4, -0.02, 0.11, 0.11, 0.07, k); Y.ekle(G.kure, sg * 0.23, 1.4, 0.02, 0.06, 0.06, 0.04, a); }
    Y.ekle(G.kure, 0, 1.07, 0.26, 0.14, 0.11, 0.09, a); Y.ekle(G.kure, 0, 1.11, 0.34, 0.055, 0.04, 0.035, K);
    goz(-0.11, 1.21, 0.27, 0.045); goz(0.11, 1.21, 0.27, 0.045);
    for (const sg of [-1, 1]) Y.ekle(G.kapsul, sg * 0.38, 0.55, 0.03, 0.11, 0.22, 0.11, k, 0, 0, sg * 0.2, [0, 0, sg], [sg * 0.32, 0.75, 0]);
  } else if (tip === 'penguen') {
    const s = 0x2c3146, b = 0xffffff, t = 0xffa630;
    for (const sg of [-1, 1]) Y.ekle(G.kure, sg * 0.13, 0.04, 0.1, 0.12, 0.05, 0.17, t);
    Y.ekle(G.kure, 0, 0.5, 0, 0.36, 0.5, 0.33, s); Y.ekle(G.kure, 0, 0.47, 0.1, 0.29, 0.42, 0.26, b);
    Y.ekle(G.kure, 0, 0.98, 0, 0.27, 0.26, 0.26, s); Y.ekle(G.kure, 0, 0.95, 0.09, 0.2, 0.18, 0.19, b);
    Y.ekle(G.torus, 0, 0.8, 0, 0.27, 0.27, 0.3, 0xffffff, Math.PI / 2, 0, 0, [1, 0, 0]);
    Y.ekle(G.koni, 0, 0.94, 0.3, 0.06, 0.13, 0.05, t, Math.PI / 2, 0, 0);
    goz(-0.09, 1.03, 0.25, 0.04); goz(0.09, 1.03, 0.25, 0.04);
    Y.ekle(G.kure, -0.15, 0.93, 0.22, 0.04, 0.03, 0.02, 0xffaaaa); Y.ekle(G.kure, 0.15, 0.93, 0.22, 0.04, 0.03, 0.02, 0xffaaaa);
    for (const sg of [-1, 1]) Y.ekle(G.kure, sg * 0.36, 0.5, 0, 0.06, 0.26, 0.12, s, 0, 0, sg * 0.25, [0, 0, sg], [sg * 0.32, 0.72, 0]);
  } else {   // tavsan
    const b = 0xfffaf7, p = 0xffb3c6;
    for (const sg of [-1, 1]) Y.ekle(G.kure, sg * 0.14, 0.06, 0.08, 0.12, 0.07, 0.2, b);
    Y.ekle(G.kure, 0, 0.45, 0, 0.32, 0.38, 0.29, b);
    Y.ekle(G.torus, 0, 0.76, 0, 0.22, 0.22, 0.26, 0xffffff, Math.PI / 2, 0, 0, [1, 0, 0]);
    Y.ekle(G.kure, 0, 0.98, 0.02, 0.26, 0.24, 0.24, b);
    for (const sg of [-1, 1]) { Y.ekle(G.kapsul, sg * 0.1, 1.42, -0.02, 0.07, 0.3, 0.05, b, 0, 0, sg * -0.12); Y.ekle(G.kapsul, sg * 0.1, 1.42, 0.02, 0.04, 0.24, 0.02, p, 0, 0, sg * -0.12); }
    Y.ekle(G.kure, 0, 0.94, 0.24, 0.04, 0.03, 0.03, p); goz(-0.09, 1.02, 0.21, 0.04); goz(0.09, 1.02, 0.21, 0.04);
    Y.ekle(G.kure, -0.16, 0.93, 0.18, 0.045, 0.03, 0.02, 0xffb0c0); Y.ekle(G.kure, 0.16, 0.93, 0.18, 0.045, 0.03, 0.02, 0xffb0c0);
    for (const sg of [-1, 1]) Y.ekle(G.kapsul, sg * 0.32, 0.47, 0.03, 0.07, 0.16, 0.07, b, 0, 0, sg * 0.2, [0, 0, sg], [sg * 0.27, 0.62, 0]);
  }
  return Y.geo();
}

// ───────── temalar ─────────
const TEMALAR = {
  ayi: { gok: ['#3f8ee0', '#86c6f5', '#e4f5ff'], sis: 0xd8efff, gunes: [0xfff3dc, 2.2, 10, 30, 14], gokIsik: [0xe8f4ff, 0x7f8c62, 1.3], zemin: 0x82bb5e, tepe: [0x7cbf5a, 0x5fa548], bulut: 0xffffff,
    seyirci: { ayi: 11, insan: 7, tavsan: 2, penguen: 2 }, atki: [0xa8754b, 0xf0d7b0, 0xff8a2a, 0x2b3a78] },
  penguen: { gok: ['#5aa7ea', '#a9dbfb', '#eff9ff'], sis: 0xe6f4ff, gunes: [0xffffff, 2.0, -12, 26, 16], gokIsik: [0xeaf6ff, 0xa9bdd0, 1.45], zemin: 0xeef5fb, tepe: [0xf7fbff, 0xdcebf8], bulut: 0xffffff,
    seyirci: { penguen: 12, insan: 7, ayi: 2, tavsan: 1 }, atki: [0x2c3146, 0xffffff, 0x6fc3ff, 0xff8a2a] },
  tavsan: { gok: ['#6f7fd6', '#f6a77a', '#ffe0a8'], sis: 0xffd9b0, gunes: [0xffdcb4, 2.1, -22, 21, 19], gokIsik: [0xfff1e6, 0x948a76, 1.5], zemin: 0x8fbf5c, tepe: [0x9cc45f, 0xc4b35c], bulut: 0xffe6d2,
    seyirci: { tavsan: 11, insan: 7, ayi: 2, penguen: 2 }, atki: [0xff8fb1, 0xffffff, 0xff8a2a, 0x2b3a78] }
};
const yerler = [];   // seyirci yerleri (tribünler üzerinde)
function seyirciYerleri() {
  if (yerler.length) return yerler;
  const o = new T.Object3D(), v = new T.Vector3();
  for (let ti = 0; ti < TRIBUN.length; ti++) {
    const t = TRIBUN[ti];
    o.position.set(t.x, 0, t.z); o.rotation.set(0, t.ry, 0); o.updateMatrix();
    const adet = t.sira === 3 ? 4 : 2;
    for (let s = 0; s < t.sira; s++) for (let i = 0; i < adet; i++) {
      if ((s + i) % 2 === 1 && t.sira === 3 && s === 2) continue;
      const lx = (-t.uz / 2 + 1.0) + (i + 0.5 * (s % 2)) * ((t.uz - 2.2) / Math.max(1, adet - 1 + 0.5));
      v.set(cl(lx, -t.uz / 2 + 0.6, t.uz / 2 - 0.6), 0.36 + s * 0.34, -s * 0.85).applyMatrix4(o.matrix);
      yerler.push({ x: v.x, y: v.y, z: v.z, ry: t.ry + (R() - 0.5) * 0.4, ti });
    }
  }
  return yerler;
}

let karTema = false;
function disZeminDoku(ad) {   // 256 px döşeme (~5 m); kenarlar sarılarak çizilir, dikiş görünmez
  const t = tuval(256, 256, (g, w, h) => {
    const kar = ad === 'penguen', eski = tohum; tohum = 101;
    g.fillStyle = kar ? '#f4f7fb' : '#eeeeee'; g.fillRect(0, 0, w, h);
    const sar = (x, y, f) => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) f(x + dx, y + dy); };
    for (let i = 0; i < 18; i++) {   // yumuşak açık/koyu lekeler
      const x = R() * w, y = R() * h, r = 28 + R() * 50, ac = R() < 0.5;
      sar(x, y, (X, Y) => { const gr = g.createRadialGradient(X, Y, 0, X, Y, r); gr.addColorStop(0, ac ? 'rgba(255,255,255,0.55)' : (kar ? 'rgba(190,205,225,0.35)' : 'rgba(150,150,130,0.30)')); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(X - r, Y - r, r * 2, r * 2); });
    }
    if (kar) {   // kar: minik mavi gölgecikler + parıltı noktaları
      for (let i = 0; i < 60; i++) { const x = R() * w, y = R() * h; sar(x, y, (X, Y) => { g.fillStyle = 'rgba(170,195,225,0.45)'; g.beginPath(); g.ellipse(X, Y, 2.5 + R() * 2, 1.2, 0, 0, 7); g.fill(); }); }
      for (let i = 0; i < 40; i++) { const x = R() * w, y = R() * h; g.fillStyle = '#ffffff'; g.fillRect(x, y, 1.5, 1.5); }
    } else {     // ot öbekleri: kısa koyu çizgiler; arada nadir minik çiçek
      g.lineWidth = 1.6; g.lineCap = 'round';
      for (let i = 0; i < 70; i++) {
        const x = R() * w, y = R() * h, n = 2 + (R() * 2 | 0);
        g.strokeStyle = R() < 0.5 ? 'rgba(110,130,80,0.22)' : 'rgba(255,255,235,0.35)';
        for (let k = 0; k < n; k++) { const a = -1.57 + (R() - 0.5) * 0.9, L = 3 + R() * 3; g.beginPath(); g.moveTo(x + k * 2, y); g.lineTo(x + k * 2 + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
      }
      const cr = ad === 'tavsan' ? ['#ffffff', '#ffc2d6', '#ffe27a'] : ['#ffffff', '#ffe27a'];
      for (let i = 0; i < 7; i++) { const x = 8 + R() * (w - 16), y = 8 + R() * (h - 16); g.fillStyle = cr[i % cr.length]; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.26) * 2.6, y + Math.sin(k * 1.26) * 2.6, 2, 0, 7); g.fill(); } g.fillStyle = '#f3b33d'; g.beginPath(); g.arc(x, y, 1.5, 0, 7); g.fill(); }
    }
    tohum = eski;
  });
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(104, 104); return t;
}
function temaKur(ad) {
  const tm = TEMALAR[ad] || TEMALAR.ayi;
  karTema = ad === 'penguen';
  temaGrup = new T.Group(); temaGrup.name = 'tema-' + ad; sahne.add(temaGrup);
  tohum = ad === 'ayi' ? 11 : ad === 'penguen' ? 23 : 37;
  // gökyüzü kubbesi
  const gm = new T.ShaderMaterial({
    uniforms: { ust: { value: new T.Color(tm.gok[0]) }, orta: { value: new T.Color(tm.gok[1]) }, alt: { value: new T.Color(tm.gok[2]) }, gyon: { value: new T.Vector3(tm.gunes[2], tm.gunes[3], tm.gunes[4]).normalize() }, gr: { value: new T.Color(tm.gunes[0]) } },
    vertexShader: 'varying vec3 vY; void main(){ vY = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.9999; }',
    fragmentShader: 'uniform vec3 ust; uniform vec3 orta; uniform vec3 alt; uniform vec3 gyon; uniform vec3 gr; varying vec3 vY; void main(){ float h = vY.y; vec3 c = mix(alt, orta, smoothstep(-0.02, 0.18, h)); c = mix(c, ust, smoothstep(0.18, 0.75, h)); float s = max(dot(normalize(vY), gyon), 0.0); c += gr * (pow(s, 40.0) * 0.6 + pow(s, 6.0) * 0.12); gl_FragColor = vec4(c, 1.0); \n#include <colorspace_fragment>\n }',
    side: T.BackSide, depthWrite: false, fog: false
  });
  gok = new T.Mesh(new T.SphereGeometry(400, 32, 16), gm); gok.renderOrder = -10; gok.frustumCulled = false; temaGrup.add(gok);
  sahne.fog = new T.Fog(tm.sis, 70, 320);
  // ışık
  gunes.color.setHex(tm.gunes[0]); gunes.intensity = tm.gunes[1]; gunes.position.set(tm.gunes[2], tm.gunes[3], tm.gunes[4]).normalize().multiplyScalar(45);
  gokIsik.color.setHex(tm.gokIsik[0]); gokIsik.groundColor.setHex(tm.gokIsik[1]); gokIsik.intensity = tm.gokIsik[2];
  // dış zemin
  {
    const g = new T.CircleGeometry(260, 48); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, c = new Float32Array(p.count * 3), cc = new T.Color(tm.zemin);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), v = 0.94 + 0.05 * Math.sin(x * 0.07) * Math.cos(z * 0.06) + 0.03 * Math.sin(x * 0.17 + z * 0.13); c[i * 3] = cc.r * v; c[i * 3 + 1] = cc.g * v; c[i * 3 + 2] = cc.b * v; }
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    const dk = disZeminDoku(ad);   // duvarın dışı düz renk kalmasın: yumuşak lekeler + ince ot / kar parıltısı (aynı çizim, yalnız doku)
    const m = new T.Mesh(g, new T.MeshLambertMaterial(karTema ? { vertexColors: true, map: dk, emissive: 0xc8d8ec, emissiveIntensity: 0.32 } : { vertexColors: true, map: dk })); m.position.y = -0.02; m.receiveShadow = false; m.userData.dokuSil = true; temaGrup.add(m);
  }
  // uzak tepeler (tek çizim)
  {
    const Y = yapi().yer(0, 0, 0, 0, 1);
    for (let i = 0; i < 22; i++) {
      const a = i / 22 * Math.PI * 2 + R() * 0.2, r = 95 + R() * 45, s = 22 + R() * 26, h = 9 + R() * 14;
      Y.ekle(G.tepe, Math.cos(a) * r, h / 2 - 1, Math.sin(a) * r, s, h, s * (0.8 + R() * 0.4), i % 2 ? tm.tepe[0] : tm.tepe[1]);
    }
    temaGrup.add(new T.Mesh(Y.geo(), malz('yok', { kar: karTema })));
  }
  // bulutlar
  {
    const Y = yapi().yer(0, 0, 0, 0, 1);
    for (const q of [[0, 1, 0, 11, 7, 9], [-10, -.5, 1, 8.5, 5.5, 7.5], [10.5, -.3, -1, 9, 6, 7.5], [4.5, 4, 1.5, 7.5, 5.5, 6.5], [-4.5, 3.4, -1, 6.5, 5, 6]]) Y.ekle(G.kure, q[0], q[1], q[2], q[3], q[4], q[5], tm.bulut, 0, 0, 0, null, null, true);
    const n = 6, im = new T.InstancedMesh(Y.geo(), new T.MeshLambertMaterial({ vertexColors: true, emissive: 0xb4b8c4, fog: false }), n), o = new T.Object3D();
    for (let i = 0; i < n; i++) { const a = -2.6 + i * 0.75 + R() * 0.3, r = 150 + R() * 70; o.position.set(Math.cos(a) * r, 45 + R() * 30, Math.sin(a) * r); o.scale.set(0.9 + R() * 0.6, 0.8 + R() * 0.3, 0.9 + R() * 0.5); o.rotation.y = R() * 3; o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
    bulutlar = im; temaGrup.add(im);
  }
  // seyirciler
  {
    // Tribünler: 0 = ailemizin tribünü (sol uzak, pankartlı; insanlar + dost hayvanlar), 1 ve 5 = rakip taraftarlar,
    // 4 = bizim kale arkası (aile), 2-3 = yakın kenarda birer dost hayvan.
    const yer = seyirciYerleri(), rak = ad, notr = Object.keys(TEMALAR).filter(k => k !== ad), ata = {}, say = {};
    const koy = (tip, y) => { (ata[tip] = ata[tip] || []).push(y); };
    const tr = ti => yer.filter(y => y.ti === ti);
    tr(0).forEach((y, i) => koy(i === 3 || i === 6 ? notr[i % 2] : i === 8 ? notr[1] : 'insan', y));
    tr(1).forEach(y => koy(rak, y));
    tr(5).slice(0, 2).forEach(y => koy(rak, y));
    tr(4).slice(0, 2).forEach(y => koy('insan', y));
    koy(notr[0], tr(2)[1]); koy(notr[1], tr(3)[0]);
    const o = new T.Object3D(), c = new T.Color();
    for (const tip in ata) {
      const liste = ata[tip], im = new T.InstancedMesh(seyirciGeo(tip), malz('seyirci', { takim: tip === rak ? 1 : 0 }), liste.length);
      liste.forEach((y, i) => {
        const s = tip === 'insan' ? (i % 3 === 2 ? 0.72 : 0.95 + R() * 0.12) : 0.85 + R() * 0.2;
        o.position.set(y.x, y.y, y.z); o.rotation.set(0, y.ry, 0); o.scale.setScalar(s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
        c.setHex(tip === 'insan' ? [0xff8a2a, 0x2b3a78, 0xff8a2a, 0x6fc3ff, 0x2b3a78, 0xffd34d, 0xff8a2a, 0xff8fb1, 0x2b3a78][i % 9]
          : tip === rak ? tm.atki[i % 2] : [0xff8a2a, 0x2b3a78][i % 2]); im.setColorAt(i, c);
      });
      im.frustumCulled = false; say[tip] = liste.length; temaGrup.add(im);
    }
    SAHA.seyirciSayisi = say;
  }
  // temaya özel dekor
  if (ad === 'ayi') ormanKur(); else if (ad === 'penguen') karKur(); else havucKur();
}

function agacGeo(tur) {
  const Y = yapi().yer(0, 0, 0, 0, 1), dal = (px, py, pz, wy) => [1, cl(wy / 6, 0, 1), 0];
  if (tur === 'yuvarlak') {
    Y.ekle(G.silK, 0, 1.2, 0, 0.32, 2.4, 0.32, 0x8a5a3a, 0, 0, 0, null, null, true);
    for (const q of [[0, 3.6, 0, 2.1], [-1.2, 3.0, 0.3, 1.4], [1.15, 3.1, -0.2, 1.5], [0.2, 4.6, 0.2, 1.4]]) Y.ekle(G.kureK, q[0], q[1], q[2], q[3], q[3] * 0.92, q[3], 0xffffff, 0, 0, 0, dal);
  } else if (tur === 'cam') {
    Y.ekle(G.silK, 0, 0.6, 0, 0.25, 1.2, 0.25, 0x7a5236);
    for (let i = 0; i < 3; i++) { const y = 1.4 + i * 1.25, r = 1.8 - i * 0.45; Y.ekle(G.koniK, 0, y + 0.7, 0, r, 1.9, r, 0xffffff, 0, 0, 0, dal); Y.ekle(G.koniK, 0, y + 1.05, 0, r * 0.78, 1.2, r * 0.78, 0xf6fbff, 0, 0, 0, (a, b, c, wy) => [0, cl(wy / 6, 0, 1), 0]); }
  } else {   // çalı
    for (const q of [[0, 0.5, 0, 0.8], [-0.7, 0.4, 0.1, 0.6], [0.7, 0.42, -0.1, 0.62]]) Y.ekle(G.kureK, q[0], q[1], q[2], q[3], q[3] * 0.85, q[3], 0xffffff, 0, 0, 0, [1, 0.3, 0]);
  }
  return Y.geo();
}
function dagit(geo, n, uret, mod) {   // InstancedMesh ile çok kopya
  const im = new T.InstancedMesh(geo, malz(mod || 'agac', { kar: karTema }), n), o = new T.Object3D(), c = new T.Color();
  for (let i = 0; i < n; i++) { const q = uret(i); o.position.set(q.x, q.y || 0, q.z); o.rotation.set(0, q.ry || 0, 0); o.scale.setScalar(q.s || 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); c.setHex(q.c || 0xffffff); im.setColorAt(i, c); }
  temaGrup.add(im); return im;
}
// saha çevresinde (duvar ve tribünlerin dışında) yer üretir
function disYer(rMin, rMax, yanKapali) {
  for (let d = 0; d < 40; d++) {
    const a = R() * Math.PI * 2, r = rMin + R() * (rMax - rMin), x = Math.cos(a) * r * 1.35, z = Math.sin(a) * r;
    if (Math.abs(x) < DX + 3.5 && Math.abs(z) < DZ + 4.5) continue;
    if (yanKapali && z > 0 && Math.abs(x) < 26) continue;   // yayın kamerasının önü açık kalsın
    return { x, z };
  }
  return { x: 0, z: -40 };
}
function ormanKur() {
  const yesil = [0x6fbf4f, 0x83c95a, 0x5daf48, 0x9ad466, 0x76c25a];
  dagit(agacGeo('yuvarlak'), 46, i => { const p = disYer(19, 44, true); return { x: p.x, z: p.z, ry: R() * 6, s: 0.9 + R() * 0.6, c: yesil[i % 5] }; });
  dagit(agacGeo('cali'), 30, i => { const p = disYer(17, 30, false); return { x: p.x, z: p.z, ry: R() * 6, s: 0.7 + R() * 0.5, c: [0x7cc95a, 0x92d468, 0x67b74e][i % 3] }; });
  // çiçek öbekleri (tek çizim)
  const Y = yapi().yer(0, 0, 0, 0, 1);
  for (let i = 0; i < 70; i++) { const p = disYer(15.5, 26, false); Y.ekle(G.kureK, p.x, 0.12, p.z, 0.14, 0.1, 0.14, [0xffffff, 0xffe066, 0xff9ec4, 0xc9a6ff][i % 4]); }
  temaGrup.add(new T.Mesh(Y.geo(), malz('yok')));
}
function karKur() {
  dagit(agacGeo('cam'), 34, i => { const p = disYer(20, 46, true); return { x: p.x, z: p.z, ry: R() * 6, s: 0.9 + R() * 0.5, c: [0x3f8f6a, 0x4a9a74, 0x377f60][i % 3] }; });
  // yakın karlı tepeler, kardan adam, iglo (tek çizim)
  const Y = yapi().yer(0, 0, 0, 0, 1);
  for (let i = 0; i < 14; i++) { const p = disYer(28, 46, true), s = 3.5 + R() * 4.5; Y.ekle(G.yarim, p.x, -0.3, p.z, s * 1.4, s * (0.45 + R() * 0.25), s, i % 2 ? 0xf7fbff : 0xe8f2fb); }
  // duvar arkasında alçak, hafif mavimsi kar yığınları (boş beyaz zemin canlansın; oyun alanını kapatmaz)
  for (let i = 0; i < 22; i++) { const p = disYer(16.5, 27, false), s = 0.9 + R() * 1.3; Y.ekle(G.yarim, p.x, -0.1, p.z, s * 1.6, 0.35 + R() * 0.35, s, [0xdce9f8, 0xe6f0fa, 0xd3e3f5][i % 3], 0, R() * 3, 0); }
  for (const q of [[-23, -9], [24, 9.5], [-12, -19]]) {
    Y.yer(q[0], 0, q[1], Math.atan2(-q[0], -q[1]), 1);
    Y.ekle(G.kure, 0, 0.55, 0, 0.6, 0.55, 0.6, 0xffffff); Y.ekle(G.kure, 0, 1.3, 0, 0.42, 0.4, 0.42, 0xffffff); Y.ekle(G.kure, 0, 1.88, 0, 0.3, 0.3, 0.3, 0xffffff);
    Y.ekle(G.koniK, 0, 1.86, 0.36, 0.06, 0.25, 0.06, 0xff8a2a, Math.PI / 2, 0, 0); Y.ekle(G.kure, -0.1, 1.97, 0.26, 0.04, 0.04, 0.04, 0x222222); Y.ekle(G.kure, 0.1, 1.97, 0.26, 0.04, 0.04, 0.04, 0x222222);
    Y.ekle(G.torus, 0, 1.62, 0, 0.3, 0.3, 0.35, 0xff5a5a, Math.PI / 2, 0, 0); Y.ekle(G.sil, 0, 2.2, 0, 0.22, 0.28, 0.22, 0x2c3146); Y.ekle(G.sil, 0, 2.07, 0, 0.32, 0.04, 0.32, 0x2c3146);
  }
  Y.yer(14, 0, -22, -0.3, 1); Y.ekle(G.yarim, 0, 0, 0, 2.6, 2.2, 2.6, 0xf3f8ff); Y.ekle(G.kutu, 0, 0.75, 2.4, 1.4, 1.5, 1.4, 0xeaf3fc); Y.ekle(G.kure, 0, 0.6, 3.05, 0.5, 0.6, 0.1, 0x6a8bb0);
  temaGrup.add(new T.Mesh(Y.geo(), malz('yok', { kar: true })));
}
function havucKur() {
  // havuç tarlası: toprak sıraları (tek çizim) + havuç yaprakları (çok kopya)
  const Y = yapi().yer(0, 0, 0, 0, 1);
  const tarla = [[-14, -27, 0.05], [12, -28, -0.08], [-34, 6, 1.45], [35, -4, 1.6]];
  for (const t of tarla) { Y.yer(t[0], 0, t[1], t[2], 1); for (let r = 0; r < 4; r++) Y.ekle(G.kutu, 0, 0.12, (r - 1.5) * 2.0, 14, 0.38, 1.0, 0x9a6a44); }
  // rüzgârgülü: direk + gövde
  Y.yer(-27, 0, -16, 0.5, 1); Y.ekle(G.sil, 0, 3.5, 0, 0.22, 7, 0.22, 0xfdf6ee); Y.ekle(G.kure, 0, 7.05, 0.25, 0.35, 0.35, 0.35, 0xffd34d);
  // ambar
  Y.yer(27, 0, -19, -0.5, 1); Y.ekle(G.kutu, 0, 1.6, 0, 5, 3.2, 4, 0xe25b4f); Y.ekle(G.kutu, 0, 3.6, 0, 5.4, 1.2, 4.4, 0xfff4e6, 0, 0, 0); Y.ekle(G.kutu, 0, 1.1, 2.02, 1.8, 2.2, 0.1, 0xfff4e6);
  temaGrup.add(new T.Mesh(Y.geo(), malz('yok')));
  const H = yapi().yer(0, 0, 0, 0, 1);
  H.ekle(G.koniK, 0, 0.12, 0, 0.13, 0.26, 0.13, 0xff8a2a, Math.PI, 0, 0);
  for (let i = 0; i < 3; i++) H.ekle(G.koniK, Math.cos(i * 2.1) * 0.06, 0.48, Math.sin(i * 2.1) * 0.06, 0.07, 0.5, 0.07, 0x5fb648, Math.sin(i * 2.1) * 0.35, 0, -Math.cos(i * 2.1) * 0.35, [0, 1, 0]);
  const yerl = [];
  for (const t of tarla) { const ca = Math.cos(t[2]), sa = Math.sin(t[2]); for (let r = 0; r < 4; r++) for (let j = 0; j < 9; j++) { const lx = -6 + j * 1.5 + R() * 0.3, lz = (r - 1.5) * 2.0; yerl.push({ x: t[0] + lx * ca + lz * sa, y: 0.28, z: t[1] - lx * sa + lz * ca, ry: R() * 6, s: 1.3 + R() * 0.5 }); } }
  dagit(H.geo(), yerl.length, i => yerl[i], 'agac');
  dagit(agacGeo('yuvarlak'), 14, i => { const p = disYer(30, 48, true); return { x: p.x, z: p.z, ry: R() * 6, s: 0.9 + R() * 0.4, c: [0x8cc457, 0xa8c95a, 0xd9a443][i % 3] }; });
  // dönen pervane
  const P = yapi().yer(0, 0, 0, 0, 1), pr = [0xff6b9a, 0xffd34d, 0x6fc3ff, 0x7ed37a];
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; P.ekle(G.flama, Math.cos(a) * 1.25, Math.sin(a) * 1.25, 0, 2.2, 2.6, 1, pr[i], 0, 0, a + Math.PI / 2 + 0.5, null, null, false); }
  pervane = new T.Mesh(P.geo(), malz('yok', { side: T.DoubleSide }));
  pervane.position.set(-27 + Math.sin(0.5) * 0.45, 7.05, -16 + Math.cos(0.5) * 0.45); pervane.rotation.y = 0.5; temaGrup.add(pervane);
}

// Pankarttaki Feza yüzü: onaylı Feza modeli bir kez küçük bir dokuya çizilir (elle yeni Feza çizilmez)
let yuzDeneme = 0, yuzMesh = null;
function yuzKur() {
  yuzDeneme++;
  const KR = window.KARAKTER, rd = window.SAHNE && SAHNE.renderer, PB = SAHA._pb;
  if (!KR || !KR.olustur || !rd || !PB) return;
  let k = null; try { k = KR.olustur('feza', 'biz'); } catch (e) { k = null; }
  if (!k || !k.grup) return;
  try { if (k.anim) k.anim('sevin'); for (let f = 0; f < 20; f++) if (k.guncelle) k.guncelle(1 / 60, null); if (k.bakis) k.bakis(0); } catch (e) { }
  const sc = new T.Scene(); sc.add(new T.HemisphereLight(0xffffff, 0xb09a88, 2.6)); const dl = new T.DirectionalLight(0xffffff, 2.0); dl.position.set(1.5, 3, 5); sc.add(dl);
  k.grup.position.set(0, 0, 0); k.grup.updateMatrixWorld(true); sc.add(k.grup);
  const kutu = new T.Box3().setFromObject(k.grup), boy = kutu.max.y - kutu.min.y;
  const by = kutu.max.y - boy * 0.2, cam = new T.PerspectiveCamera(24, 1, 0.05, 20);
  // baş + saçın tepesi kadrajda kalsın: başın üst ~%33'ü, biraz pay bırakılarak
  const bas = kutu.max.y - boy * 0.17, yr = boy * 0.30, d = yr / Math.tan(T.MathUtils.degToRad(12));
  cam.position.set(0.1 * d, bas + yr * 0.15, d); cam.lookAt(0, bas, 0); void by;
  const rt = new T.WebGLRenderTarget(256, 256, { samples: 4 });
  const eski = rd.getRenderTarget(), ec = new T.Color(), ea = rd.getClearAlpha(); rd.getClearColor(ec);
  const sm = rd.shadowMap.autoUpdate; rd.shadowMap.autoUpdate = false;
  rd.setRenderTarget(rt); rd.setClearColor(0x000000, 0); rd.clear(); rd.render(sc, cam);
  rd.setRenderTarget(eski); rd.setClearColor(ec, ea); rd.shadowMap.autoUpdate = sm;
  sc.remove(k.grup);
  const s = PB.yuzBoy;
  yuzMesh = new T.Mesh(new T.PlaneGeometry(s, s), new T.MeshBasicMaterial({ map: rt.texture, alphaMap: tuval(128, 128, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 63, 0, 7); g.fill(); }), transparent: true, alphaTest: 0.05, side: T.DoubleSide, toneMapped: false }));
  yuzMesh.position.set(PB.x, PB.y + 0.02, PB.z + 0.03); yuzMesh.rotation.x = -0.12; yuzMesh.name = 'pankartYuz'; sabit.add(yuzMesh);
}

function temaSil() {
  if (!temaGrup) return;
  temaGrup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.userData.dokuSil && o.material.map) o.material.map.dispose(); o.material.dispose(); } });
  sahne.remove(temaGrup); temaGrup = null; pervane = null; bulutlar = null;
}

// ───────── dış arayüz ─────────
SAHA.olustur = function (s) {
  if (SAHA.hazir) return;
  sahne = s; geoKur();
  sabit = new T.Group(); sabit.name = 'saha'; sahne.add(sabit);
  gokIsik = new T.HemisphereLight(0xffffff, 0x888888, 1.5); sahne.add(gokIsik);
  gunes = new T.DirectionalLight(0xffffff, 2.4); gunes.castShadow = true; gunes.shadow.mapSize.set(1024, 1024);
  const sc = gunes.shadow.camera; sc.left = -23; sc.right = 23; sc.top = 17; sc.bottom = -17; sc.near = 5; sc.far = 100; sc.updateProjectionMatrix();
  gunes.shadow.bias = -0.0006; gunes.shadow.normalBias = 0.03;
  gunes.target.position.set(0, 0, 0); sahne.add(gunes); sahne.add(gunes.target);
  SAHA.gunes = gunes; SAHA.gokIsik = gokIsik;
  cimKur(); SAHA.kaleler.forEach(kaleKur); duvarKur(); surprizKur();
  SAHA.hazir = true;
  let ad = SAHA.temaAdi;
  try {
    const F = window.FUTBOL, q = (F && ((F.bayrak && F.bayrak.rakip) || F.rakip)) || new URLSearchParams(location.search).get('rakip');
    if (q && TEMALAR[q]) ad = q;
  } catch (e) { }
  SAHA.tema(ad);
};
SAHA.tema = function (ad) {
  if (!TEMALAR[ad]) ad = 'ayi';
  if (ad === SAHA.temaAdi && temaGrup) return;
  SAHA.temaAdi = ad;
  if (!SAHA.hazir) return;
  temaSil(); temaKur(ad);
  try { SAHA.cimTema(ad); } catch (e) { }
};
const yv = new T.Vector3();
SAHA.agSalla = function (kale, nokta, guc) {
  const i = typeof kale === 'number' ? kale : kale === 'biz' ? 0 : kale === 'onlar' ? 1 : kale && typeof kale.x === 'number' ? (kale.x < 0 ? 0 : 1) : 1;
  const a = aglar[i]; if (!a) return;
  if (nokta) { yv.set(nokta.x, nokta.y, nokta.z); a.grup.updateMatrixWorld(); a.grup.worldToLocal(yv); }
  else yv.set(-KD * 0.8, KY * 0.5, 0);
  yv.x = cl(yv.x, -KD, 0); yv.y = cl(yv.y, 0.2, KY); yv.z = cl(yv.z, -KG / 2, KG / 2);
  a.u.p.value.copy(yv); a.u.t.value = 0; a.u.g.value = cl(guc == null ? 0.6 : guc, 0.15, 1) * 0.55;
};
// ───────── seyirci tepkileri ─────────
let cosSure = 0, rakSure = 0, alkisSure = 0, bayrakSure = 0, dalgaX = 999;
SAHA.tezahurat = function (guc) { U.cos.value = Math.max(U.cos.value, cl(guc == null ? 1 : guc, 0, 1)); cosSure = 2.2 + U.cos.value * 1.5; };
SAHA.dalga = function () { dalgaX = -27; bayrakSure = 4; };                       // tribün dalgası + bayrak sallama
SAHA.alkis = function (sn) { alkisSure = Math.max(alkisSure, sn || 2); };            // el çırpma
SAHA.rakipSevinci = function () { rakSure = 2.6; U.rak.value = 1; };               // rakip taraftar zıplar, bizimkiler "ah"
const azal = (u, dt, h) => { u.value = Math.max(0, u.value - dt * h); };

// ───────── sürprizler: ördek ailesi, kelebekler, uçurtma (yalnız görüntü; topa ve oyunculara değmez) ─────────
const SUR = { tur: null, t: 0, sure: 0, x0: 0, z0: 0, ordek: null, kelebek: null, ucurtma: null, ucurtmaT: -1, ucurtmaOldu: false };
const so = new T.Object3D();
function surprizKur() {
  // ördek: yerel +x'e bakar; gövde/baş kopya rengiyle boyanır (anne beyaz, yavrular sarı)
  const D = yapi().yer(0, 0, 0, 0, 1);
  D.ekle(G.kure, 0, 0.3, 0, 0.34, 0.24, 0.24, 0xffffff, 0, 0, 0, [1, 0, 0]);
  D.ekle(G.kure, -0.3, 0.38, 0, 0.1, 0.07, 0.1, 0xffffff, 0, 0, 0.5, [1, 0, 0]);
  D.ekle(G.kure, 0.24, 0.6, 0, 0.16, 0.16, 0.15, 0xffffff, 0, 0, 0, [1, 0, 0]);
  D.ekle(G.kure, 0.42, 0.57, 0, 0.09, 0.035, 0.075, 0xff9a1f);
  for (const sg of [-1, 1]) { D.ekle(G.kure, 0.33, 0.65, sg * 0.1, 0.03, 0.035, 0.025, 0x2b2b33); D.ekle(G.kure, -0.02, 0.33, sg * 0.21, 0.18, 0.1, 0.05, 0xffffff, 0, 0, 0.2, [1, 0, 0]); D.ekle(G.kure, 0.02, 0.03, sg * 0.1, 0.09, 0.03, 0.07, 0xff9a1f); }
  SUR.ordek = new T.InstancedMesh(D.geo(), malz('yok'), 5); SUR.ordek.visible = false; SUR.ordek.frustumCulled = false;
  const c = new T.Color();
  for (let i = 0; i < 5; i++) SUR.ordek.setColorAt(i, c.setHex(i === 0 ? 0xffffff : 0xffd84a));
  sabit.add(SUR.ordek);
  // kelebek: kanatlar yatay; gölgelendiricide çırpar
  if (!G.kanat) {   // yatay, yuvarlakça kelebek kanadı (sağ; sol aynası), normal yukarı
    const d = [[0.04, -0.04], [0.22, -0.36], [0.44, -0.4], [0.52, -0.2], [0.42, 0.02], [0.4, 0.22], [0.3, 0.38], [0.12, 0.3], [0.04, 0.08]], pos = [], nor = [];
    for (let i = 0; i < d.length - 1; i++) { pos.push(0, 0, 0, d[i + 1][0], 0, d[i + 1][1], d[i][0], 0, d[i][1]); nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0); }
    G.kanat = new T.BufferGeometry(); G.kanat.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.kanat.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  }
  const K = yapi().yer(0, 0, 0, 0, 1);
  K.ekle(G.kapsul, 0, 0, 0, 0.03, 0.14, 0.03, 0x3b3040, Math.PI / 2, 0, 0);
  for (const sg of [-1, 1]) K.ekle(G.kanat, 0, 0.01, 0, sg, 1, 1, 0xffffff, 0, 0, 0, [1, 1, 0], null, false);
  SUR.kelebek = new T.InstancedMesh(K.geo(), malz('kelebek', { side: T.DoubleSide, parla: 0.45 }), 6); SUR.kelebek.visible = false; SUR.kelebek.frustumCulled = false;
  [0xffa04a, 0xb88cff, 0xffd84a, 0x8fd0ff, 0xff9a52, 0xc79bff].forEach((h, i) => SUR.kelebek.setColorAt(i, c.setHex(h)));
  sabit.add(SUR.kelebek);
  // uçurtma: renkli baklava + kuyruk fiyonkları
  const U2 = yapi().yer(0, 0, 0, 0, 1);
  U2.ekle(G.flama, 0, 0, 0, 1.6, 1.5, 1, 0xff6b6b, 0, 0, Math.PI, null, null, false);
  U2.ekle(G.flama, 0, 0, 0, 1.6, 0.9, 1, 0xffd34d, 0, 0, 0, null, null, false);
  U2.ekle(G.silK, 0, 0.3, 0.02, 0.025, 2.4, 0.025, 0x23306b); U2.ekle(G.silK, 0, 0.05, 0.02, 0.025, 1.6, 0.025, 0x23306b, 0, 0, Math.PI / 2);
  for (let i = 0; i < 4; i++) { const y = -1.3 - i * 0.55, x = Math.sin(i * 1.3) * 0.25; U2.ekle(G.kure, x, y, 0, 0.16, 0.08, 0.05, [0x6fc3ff, 0xff8fb1, 0x7ed37a, 0xffd34d][i], 0, 0, 0.4); U2.ekle(G.silK, x * 0.5, y + 0.27, 0, 0.012, 0.55, 0.012, 0xffffff, 0, 0, 0.3); }
  SUR.ucurtma = new T.Mesh(U2.geo(), malz('yok', { side: T.DoubleSide, parla: 0.35 })); SUR.ucurtma.visible = false; SUR.ucurtma.frustumCulled = false;
  sabit.add(SUR.ucurtma);
}
HAREKET.kelebek = `
#ifdef USE_INSTANCING
  float kf = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 1.1 + float(gl_InstanceID) * 1.7;
  transformed.y += sK.y * abs(position.x) * sin(sT * 16.0 + kf) * 1.25;
#endif`;
function topXZ() { const O = window.OYUN, p = O && O.top && O.top.pos; return p ? p : null; }
SAHA.surpriz = function (tur) {
  if (!SAHA.hazir || !SUR.ordek) return;
  if (SUR.tur) surprizBitir();
  tur = tur === 'ordek' || tur === 'kelebek' || tur === 'ucurtma' ? tur : (R() < 0.5 ? 'ordek' : 'kelebek');
  const p = topXZ(), bx = p ? p.x : 0;
  SUR.tur = tur; SUR.t = 0;
  if (tur === 'ordek') { SUR.sure = 5.5; SUR.x0 = cl(bx - 4, -14, 7); SUR.z0 = p ? cl(p.z - 4.5, -9.6, 5) : -6; SUR.ordek.visible = true; }   // topun biraz gerisinde (kadrajın ortasında; skorun altında kaybolmasın)
  else if (tur === 'kelebek') { SUR.sure = 5.5; SUR.x0 = cl(bx, -12, 12); SUR.z0 = p ? cl(p.z, -6, 6) : 0; SUR.kelebek.visible = true; }
  else { SUR.sure = 7; SUR.x1 = null; SUR.z1 = null; SUR.x0 = cl(bx, -10, 10); SUR.z0 = p ? cl(p.z - 4.5, -10, 4) : -5; SUR.ucurtma.visible = true; SUR.ucurtmaOldu = true; }
};
function surprizBitir() { SUR.tur = null; if (SUR.ordek) { SUR.ordek.visible = false; SUR.kelebek.visible = false; SUR.ucurtma.visible = false; } }
function surprizGuncelle(dt) {
  if (SUR.ucurtmaT > 0 && window.FUTBOL && FUTBOL.durumu === 'oyun') { SUR.ucurtmaT -= dt; if (SUR.ucurtmaT <= 0 && !SUR.tur) SAHA.surpriz('ucurtma'); }
  if (!SUR.tur) return;
  SUR.t += dt; const t = SUR.t, S = SUR.sure;
  if (t >= S) { surprizBitir(); return; }
  const gir = cl(Math.min(t / 0.5, (S - t) / 0.5), 0, 1), tt = U.t.value;   // giriş/çıkışta büyüyüp küçülür
  if (SUR.tur === 'ordek') {
    const m = SUR.ordek;
    for (let i = 0; i < 5; i++) {
      const s = (i === 0 ? 1.3 : 0.75) * gir, x = SUR.x0 + Math.max(0, t - i * 0.18) * 1.25 - i * 0.62, ph = tt * 11 + i * 1.9;
      so.position.set(x, Math.abs(Math.sin(ph)) * 0.05 * s, SUR.z0 + Math.sin(ph * 0.5) * 0.04);
      so.rotation.set(Math.sin(ph) * 0.16, 0, Math.sin(ph * 0.5) * 0.06); so.scale.setScalar(Math.max(s, 0.001)); so.updateMatrix(); m.setMatrixAt(i, so.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  } else if (SUR.tur === 'kelebek') {
    const m = SUR.kelebek, ilerle = (t / S - 0.5) * 9;
    for (let i = 0; i < 6; i++) {
      const a = tt * (0.9 + i * 0.13) + i * 1.05;
      so.position.set(SUR.x0 + Math.sin(a) * (1.6 + i * 0.2) + Math.sin(tt * 2.3 + i) * 0.3, 2.3 + Math.sin(tt * 1.7 + i * 2) * 0.4 + i * 0.07, SUR.z0 + ilerle + Math.cos(a * 1.1) * 1.4);
      so.rotation.set(0, -a + Math.PI / 2, Math.sin(tt * 3 + i) * 0.2); so.scale.setScalar(Math.max(gir * 0.7, 0.001)); so.updateMatrix(); m.setMatrixAt(i, so.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  } else {
    const u = SUR.ucurtma, f = t / S;
    // yayın kamerasının kadrajında, oyunun üstünde yüksekte (4,5 m) süzülür; topa ve oyunculara inmez
    const p = topXZ(), cx = p ? p.x : SUR.x0, cz = p ? cl(p.z - 1.2, -10, 6) : SUR.z0;   // kamera topu izlediği için topa göre süzülür
    SUR.x1 = SUR.x1 == null ? cx : SUR.x1 + (cx - SUR.x1) * Math.min(1, dt * 1.5); SUR.z1 = SUR.z1 == null ? cz : SUR.z1 + (cz - SUR.z1) * Math.min(1, dt * 1.5);
    u.position.set(SUR.x1 - 8 + f * 16, 2.8 + Math.sin(t * 1.3) * 0.3, SUR.z1 + Math.sin(t * 0.7) * 0.5);
    u.rotation.set(-0.25, 0, Math.sin(t * 2.1) * 0.25); u.scale.setScalar(0.7 * Math.max(gir, 0.001));
  }
}

SAHA.guncelle = function (dt) {
  if (!SAHA.hazir) return;
  dt = Math.min(dt || 0, 0.1);
  U.t.value += dt;
  for (let i = 0; i < aglar.length; i++) aglar[i].u.t.value += dt;
  if (cosSure > 0) cosSure -= dt; else azal(U.cos, dt, 0.8);
  if (rakSure > 0) rakSure -= dt; else azal(U.rak, dt, 0.8);
  if (alkisSure > 0) { alkisSure -= dt; U.alkis.value = Math.min(1, U.alkis.value + dt * 5); } else azal(U.alkis, dt, 1.5);
  if (bayrakSure > 0) { bayrakSure -= dt; U.bayrak.value = Math.min(1, U.bayrak.value + dt * 4); } else azal(U.bayrak, dt, 0.7);
  if (dalgaX < 40) { dalgaX += dt * 17; U.dalga.value = dalgaX; } else U.dalga.value = 999;
  if (pervane) pervane.rotateZ(dt * 1.6);
  if (bulutlar) bulutlar.rotation.y += dt * 0.006;
  if (!yuzMesh && yuzDeneme < 3 && U.t.value > 0.3 * (yuzDeneme + 1)) { try { yuzKur(); } catch (e) { yuzDeneme = 9; } }
  surprizGuncelle(dt);
};
SAHA.sifirla = function () {
  U.cos.value = 0; cosSure = 0; U.rak.value = 0; rakSure = 0; U.alkis.value = 0; alkisSure = 0; U.bayrak.value = 0; bayrakSure = 0; dalgaX = 999; U.dalga.value = 999;
  for (const a of aglar) { a.u.g.value = 0; a.u.t.value = 9; }
  surprizBitir(); SUR.ucurtmaT = -1; SUR.ucurtmaOldu = false;
};
SAHA.bilgi = function () {
  let n = 0, cizim = 0; if (sahne) sahne.traverse(o => { n++; if (o.isMesh && o.visible) cizim++; });
  return { tema: SAHA.temaAdi, nesne: n, cizimNesnesi: cizim, seyirci: SAHA.seyirciSayisi, surpriz: SUR.tur, ucurtmaKalan: +SUR.ucurtmaT.toFixed(1), ucurtmaOldu: SUR.ucurtmaOldu };
};

// çekirdeğe kayıt (varsa); olayları dinle: ağ sallansın, gol olunca seyirci zıplasın
try {
  if (window.FUTBOL && FUTBOL.sistem) FUTBOL.sistem('saha', {
    baslat() { const s = window.SAHNE && (SAHNE.isScene ? SAHNE : (SAHNE.sahne || SAHNE.scene)); if (s) SAHA.olustur(s); },
    guncelle(dt) { SAHA.guncelle(dt); },
    sifirla() { SAHA.sifirla(); }
  });
  if (window.OLAY && OLAY.on) {
    OLAY.on('ag', v => { if (v) SAHA.agSalla(v.kale, v, v.guc); });
    OLAY.on('gol', v => { if (SUR.tur) surprizBitir();   // gol anında tek büyük efekt kalsın
      if (v && v.takim === 'onlar') SAHA.rakipSevinci(); else { SAHA.tezahurat(1); SAHA.dalga(); } });
    OLAY.on('kurtaris', v => { if (!v || v.takim !== 'onlar') SAHA.alkis(2.2); });
    OLAY.on('direk', () => SAHA.alkis(1.0));
    OLAY.on('kupa', () => { SAHA.tezahurat(1); SAHA.dalga(); });
    OLAY.on('surpriz', v => SAHA.surpriz(v && v.tur));
    OLAY.on('duduk', v => { if (v && v.tur === 'basla' && !SUR.ucurtmaOldu && SUR.ucurtmaT <= 0) SUR.ucurtmaT = 25 + R() * 35; });
    OLAY.on('durum', d => { if (d === 'baslik' || d === 'tanitim') { SUR.ucurtmaOldu = false; SUR.ucurtmaT = -1; } if (d === 'bitti' || d === 'devre' || d === 'baslik') surprizBitir(); });   // tören/devre arasında sürpriz kameraya girmesin
    OLAY.on('rakip', v => SAHA.tema(typeof v === 'string' ? v : v && (v.rakip || v.ad)));
  }
} catch (e) { (window.FUTBOL_HATA = window.FUTBOL_HATA || []).push('saha: ' + e.message); }
})();
