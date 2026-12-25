/* iPad hafifletmesi (yalnız !MV.pc). Bilgisayarda bu dosya hiçbir şeyi değiştirmez. &hiz0: iPad ayarında kapatır (önce/sonra karşılaştırması).
   1) Karakterler: model dosyasına dokunmadan, yüklenen ağdan iki sade gövde üretir (yalnız üçgen dizini değişir; nokta, deri, doku, şekil anahtarı aynı tampon). Ekrandaki boyuna göre her kare uygun olanı takılır; yüz (kafa kemiği, mimik) öncelikli korunur.
   2) Kadraj dışındaki karakter çizilmez.  3) Aynı biçimden birden çok düzenek/yıldız/ip düğümü tek çağrıda çizilir.  4) Dünya, düzenek ve blok ağları göze görünmeyen payda sadeleşir.
   Hesap arka plandaki işçide yapılır; oyun açılırken/bölüm kurulurken biter, oyun sürerken yapılmaz. Sahibi: hız. */
(function () {
  'use strict';
  const ACIK = !MV.pc && !MV.q.has('hiz0'), H = MV.hiz = { acik: ACIK, karakter: async () => { }, cisim: g => g, yer: async () => { }, topla() { }, bekle: async () => { }, blokDizin: () => null }; if (!ACIK) return;

  /* ---------- sadeleştirme: yarım kenar birleştirme, karesel hata konum + dikme + uv (+renk) uzayında; uv dikişi ve açık kenar korunur. Var olan noktalar kullanılır. ----------
     d: {n, D: boyut, X: Float64Array(n*D) (ilk 3'ü konum, birim boya indirilmiş), I, ag: nokta ağırlığı | null, oy: mimik oynaması | null, si, sw, hedef:[oran…], sinir: en büyük hata} → [Uint32Array…] */
  function sadelestir(d) {
    const { n, D, X, si, sw, ag, oy } = d, kim = new Int32Array(n), M = new Map(), e = 6e4; let a0 = 1e9, b0 = 1e9, c0 = 1e9; for (let i = 0; i < n; i++) { a0 = Math.min(a0, X[i * D]); b0 = Math.min(b0, X[i * D + 1]); c0 = Math.min(c0, X[i * D + 2]); }
    for (let i = 0; i < n; i++) { const k = (Math.round((X[i * D] - a0) * e) * 131072 + Math.round((X[i * D + 1] - b0) * e)) * 131072 + Math.round((X[i * D + 2] - c0) * e), v = M.get(k); if (v === undefined) M.set(k, i); kim[i] = v === undefined ? i : v; }
    const S = D * (D + 1) / 2, B = S + D + 1, Q = new Float64Array(n * B), F = [], KF = new Array(n), e1 = new Float64Array(D), e2 = new Float64Array(D), q = new Float64Array(B);
    for (let i = 0; i < d.I.length; i += 3) { const a = d.I[i], b = d.I[i + 1], c = d.I[i + 2], A = kim[a], E = kim[b], C = kim[c]; if (A === E || E === C || C === A) continue; const f = F.length; F.push([a, b, c]); (KF[A] || (KF[A] = new Set())).add(f); (KF[E] || (KF[E] = new Set())).add(f); (KF[C] || (KF[C] = new Set())).add(f); }
    const alan = (a, b, c) => { a *= D; b *= D; c *= D; const ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = X[b + 2] - X[a + 2], vx = X[c] - X[a], vy = X[c + 1] - X[a + 1], vz = X[c + 2] - X[a + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
    const ekle = (v, w) => { const o = v * B; for (let i = 0; i < B; i++) Q[o + i] += q[i] * w; };
    for (const [a, b, c] of F) { // üçgenin D boyutlu düzlemine uzaklığın karesi
      const N = alan(a, b, c), w = Math.hypot(N[0], N[1], N[2]) / 2 + 1e-9; let l = 0, s = 0; for (let i = 0; i < D; i++) { e1[i] = X[b * D + i] - X[a * D + i]; l += e1[i] * e1[i]; } l = Math.sqrt(l) || 1; for (let i = 0; i < D; i++) { e1[i] /= l; e2[i] = X[c * D + i] - X[a * D + i]; s += e2[i] * e1[i]; } l = 0; for (let i = 0; i < D; i++) { e2[i] -= s * e1[i]; l += e2[i] * e2[i]; } l = Math.sqrt(l) || 1; let p1 = 0, p2 = 0, pp = 0; for (let i = 0; i < D; i++) { e2[i] /= l; const x = X[a * D + i]; p1 += x * e1[i]; p2 += x * e2[i]; pp += x * x; }
      let k = 0; for (let i = 0; i < D; i++) for (let j = i; j < D; j++) q[k++] = (i === j ? 1 : 0) - e1[i] * e1[j] - e2[i] * e2[j]; for (let i = 0; i < D; i++) q[k++] = p1 * e1[i] + p2 * e2[i] - X[a * D + i]; q[k] = pp - p1 * p1 - p2 * p2; for (const v of [a, b, c]) ekle(v, w * (ag ? ag[v] : 1));
    }
    const KE = new Map(); for (const f of F) for (let j = 0; j < 3; j++) { const a = kim[f[j]], b = kim[f[(j + 1) % 3]], k = a < b ? a * n + b : b * n + a; KE.set(k, (KE.get(k) || 0) + 1); } const kenar = new Set(), kn = new Uint8Array(n); KE.forEach((s, k) => { if (s !== 2) { const a = Math.floor(k / n), b = k % n; kenar.add(k); kn[a] = kn[b] = s === 1 && kn[a] < 2 ? 1 : 2; if (s > 2) kn[a] = kn[b] = 2; } });
    for (const f of F) for (let j = 0; j < 3; j++) { const a = f[j], b = f[(j + 1) % 3], A = kim[a], E = kim[b]; if (!kenar.has(A < E ? A * n + E : E * n + A)) continue; // açık kenar: dışına dik düzlem, kenar çizgisi kaymasın
      const N = alan(f[0], f[1], f[2]), l = Math.hypot(...N) || 1, x = X[b * D] - X[a * D], y = X[b * D + 1] - X[a * D + 1], z = X[b * D + 2] - X[a * D + 2], u = Math.hypot(x, y, z), nx = (y * N[2] - z * N[1]) / l, ny = (z * N[0] - x * N[2]) / l, nz = (x * N[1] - y * N[0]) / l, m = Math.hypot(nx, ny, nz) || 1, P = [nx / m, ny / m, nz / m], c = -(P[0] * X[a * D] + P[1] * X[a * D + 1] + P[2] * X[a * D + 2]); q.fill(0); let k = 0; for (let i = 0; i < D; i++) for (let t = i; t < D; t++, k++) if (t < 3) q[k] = P[i] * P[t]; for (let i = 0; i < 3; i++) q[k + i] = c * P[i]; q[k + D] = c * c; ekle(a, u * u * 3); ekle(b, u * u * 3); }
    const hata = (v, w) => { const o = v * B, x = w * D; let k = 0, t = 0; for (let i = 0; i < D; i++) { const xi = X[x + i]; t += Q[o + k++] * xi * xi; for (let j = i + 1; j < D; j++) t += 2 * Q[o + k++] * xi * X[x + j]; } for (let i = 0; i < D; i++) t += 2 * Q[o + k++] * X[x + i]; return Math.max(0, t + Q[o + k]); };
    const deri = (a, b) => { if (!si) return 0; let t = 0; for (let i = 0; i < 4; i++) { const k = si[a * 4 + i]; let o = 0; for (let j = 0; j < 4; j++) if (si[b * 4 + j] === k) o += sw[b * 4 + j]; t += Math.max(0, sw[a * 4 + i] - o); } return t; };
    /* A→E konum birleşmesi: A'nın her uv köşesi, ortak üçgenler üzerinden E'nin bir köşesine gider; gidemeyen varsa dikiş bozulur → yasak */
    const es = new Map(); function esle(A, E) { es.clear(); for (const f of KF[A]) { const t = F[f]; let a = -1, b = -1; for (const v of t) { if (kim[v] === A) a = v; else if (kim[v] === E) b = v; } if (b >= 0) es.set(a, b); } if (!es.size) return false; for (const f of KF[A]) for (const v of F[f]) if (kim[v] === A && !es.has(v)) return false; return true; }
    const bedel = (A, E) => { if (kn[A] === 2 || kn[A] && !kenar.has(A < E ? A * n + E : E * n + A)) return -1; if (!esle(A, E)) return -1; let t = 0; es.forEach((b, a) => { t += hata(a, b) + hata(b, b); }); const u = (X[A * D] - X[E * D]) ** 2 + (X[A * D + 1] - X[E * D + 1]) ** 2 + (X[A * D + 2] - X[E * D + 2]) ** 2; return t + u * (1e-7 + 3e-5 * deri(A, E) + (oy ? 8e-4 * Math.abs(oy[A] - oy[E]) : 0)); };
    const Y = [], it = o => { let i = Y.push(o) - 1; while (i) { const u = (i - 1) >> 1; if (Y[u][0] <= o[0]) break; Y[i] = Y[u]; i = u; } Y[i] = o; }, cek = () => { const t = Y[0], o = Y.pop(); if (Y.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= Y.length) break; if (c + 1 < Y.length && Y[c + 1][0] < Y[c][0]) c++; if (Y[c][0] >= o[0]) break; Y[i] = Y[c]; i = c; } Y[i] = o; } return t; };
    const sur = new Int32Array(n), kom = A => { const s = new Set(); for (const f of KF[A]) for (const v of F[f]) if (kim[v] !== A) s.add(kim[v]); return s; }, koy = (A, E) => { const c = bedel(A, E); if (c >= 0) it([c, A, E, sur[A], sur[E]]); };
    KE.forEach((_, k) => { const a = Math.floor(k / n), b = k % n; koy(a, b); koy(b, a); }); let say = F.length; const ilk = say, cik = []; const yaz = () => { const J = []; for (const f of F) if (f) J.push(f[0], f[1], f[2]); return n > 65535 ? new Uint32Array(J) : new Uint16Array(J); };
    for (const or of d.hedef) { const he = Math.max(60, ilk * or); let dur = false;
      while (say > he && Y.length) { const s = cek(), A = s[1], E = s[2]; if (s[0] > d.sinir) { it(s); dur = true; break; } if (!KF[A] || !KF[E] || sur[A] !== s[3] || sur[E] !== s[4]) continue;
        const ka = kom(A), kb = kom(E); let o = 0; ka.forEach(v => { if (kb.has(v)) o++; }); if (o !== (kn[A] ? 1 : 2)) continue; if (!esle(A, E)) continue; let ters = false;
        for (const f of KF[A]) { const t = F[f]; if (kim[t[0]] === E || kim[t[1]] === E || kim[t[2]] === E) continue; const p = alan(t[0], t[1], t[2]), y = alan(...t.map(v => kim[v] === A ? E : v)); if (p[0] * y[0] + p[1] * y[1] + p[2] * y[2] <= .3 * Math.hypot(...p) * Math.hypot(...y)) { ters = true; break; } } if (ters) continue;
        es.forEach((b, a) => { for (let i = 0; i < B; i++) Q[b * B + i] += Q[a * B + i]; });
        if (kn[A]) ka.forEach(v => { const k = A < v ? A * n + v : v * n + A; if (v !== E && kenar.has(k)) kenar.add(E < v ? E * n + v : v * n + E); });
        for (const f of KF[A]) { const t = F[f]; if (kim[t[0]] === E || kim[t[1]] === E || kim[t[2]] === E) { for (const v of t) if (kim[v] !== A) KF[kim[v]].delete(f); F[f] = null; say--; } else { for (let j = 0; j < 3; j++) if (kim[t[j]] === A) t[j] = es.get(t[j]); KF[E].add(f); } } KF[A] = null; sur[E]++; kom(E).forEach(v => { koy(E, v); koy(v, E); });
      } cik.push(yaz()); if (dur) { while (cik.length < d.hedef.length) cik.push(cik[cik.length - 1].slice()); break; } }
    return cik;
  }
  H.sadelestir = sadelestir;
  /* geometriden hesap verisi. o: {hedef, sinir, dik: dikme payı, uv: doku payı, kemik: kafa kemiklerinin sıra kümesi, cizgi} */
  function veri(g, o) {
    const p = g.attributes.position, n = p.count, N = o.cizgi ? null : g.attributes.normal, U = o.cizgi ? null : g.attributes.uv, R = o.cizgi ? null : g.attributes.color; g.computeBoundingBox(); const bb = g.boundingBox, boy = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z) || 1, D = 3 + (N ? 3 : 0) + (U ? 2 : 0) + (R ? 3 : 0), X = new Float64Array(n * D), I = Uint32Array.from(g.index.array); let ku = 0;
    if (U) { let a = 0, b = 0; for (let i = 0; i < I.length; i += 3) { const s = I[i], t = I[i + 1]; a += Math.hypot(p.getX(s) - p.getX(t), p.getY(s) - p.getY(t), p.getZ(s) - p.getZ(t)) / boy; b += Math.hypot(U.getX(s) - U.getX(t), U.getY(s) - U.getY(t)); } ku = b ? a / b * (o.uv ?? .5) : 0; }
    const kd = o.dik ?? .03; for (let i = 0; i < n; i++) { let k = i * D; X[k++] = p.getX(i) / boy; X[k++] = p.getY(i) / boy; X[k++] = p.getZ(i) / boy; if (N) { X[k++] = N.getX(i) * kd; X[k++] = N.getY(i) * kd; X[k++] = N.getZ(i) * kd; } if (U) { X[k++] = U.getX(i) * ku; X[k++] = U.getY(i) * ku; } if (R) { X[k++] = R.getX(i) * .03; X[k++] = R.getY(i) * .03; X[k++] = R.getZ(i) * .03; } }
    const d = { n, D, X, I, hedef: o.hedef, sinir: o.sinir ?? 1e-5 }, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, mo = g.morphAttributes.position || [];
    if (si) { d.si = new Uint16Array(n * 4); d.sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { d.si[i * 4 + j] = si.getComponent(i, j); d.sw[i * 4 + j] = sw.getComponent(i, j); } if (o.kemik) { d.ag = new Float32Array(n); for (let i = 0; i < n; i++) { let t = 0; for (let j = 0; j < 4; j++) if (o.kemik.has(d.si[i * 4 + j])) t += d.sw[i * 4 + j]; d.ag[i] = 1 + 3 * t; } } }
    if (mo.length && g.morphTargetsRelative) { d.oy = new Float32Array(n); for (let i = 0; i < n; i++) { let t = 0; for (const m of mo) t += Math.hypot(m.getX(i), m.getY(i), m.getZ(i)); d.oy[i] = t / boy; } }
    return d;
  }
  /* işçiler: iki tane, sırayla */
  const isler = new Map(); let isciler, no = 0, sirada = 0;
  function yolla(d) {
    if (isciler === undefined) try { const u = URL.createObjectURL(new Blob([sadelestir.toString() + ';onmessage=e=>{const c=sadelestir(e.data);postMessage({no:e.data.no,c},c.map(x=>x.buffer))}'], { type: 'text/javascript' })); isciler = [0, 1].map(() => { const w = new Worker(u); w.onmessage = e => { const b = isler.get(e.data.no); isler.delete(e.data.no); if (b) b.ok(e.data.c); }; w.onerror = () => { isciler = null; isler.forEach(b => burada(b)); }; return w; }); } catch (e) { isciler = null; }
    return new Promise(ok => { const b = { d, ok }; d.no = ++no; isler.set(d.no, b); if (isciler) isciler[sirada++ % 2].postMessage(d); else burada(b); });
  }
  async function burada(b) { if (b.a) return; b.a = 1; await MV.nefes(0); isler.delete(b.d.no); b.ok(sadelestir(b.d)); }
  function es(g, J) { const y = new THREE.BufferGeometry(); for (const k in g.attributes) y.setAttribute(k, g.attributes[k]); for (const k in g.morphAttributes) y.morphAttributes[k] = g.morphAttributes[k]; y.morphTargetsRelative = g.morphTargetsRelative; y.setIndex(new THREE.BufferAttribute(J, 1)); y.boundingBox = g.boundingBox; y.boundingSphere = g.boundingSphere; return y; }

  /* ---------- karakterler ---------- */
  const KG = new WeakMap(), KL = [], HEDEF = [.5, .25, .14], ENAZ = { feza: 0, piril: 0, bilbo: 0 }; H.esik = [.275, .16, .075]; H.liste = KL; // ekranda boyunun payı: üstünde tam, arada yarım, sonra çeyrek; nişan kadrajında minicik kalanlar (baloncuktaki arkadaş) yedide bir
  H.karakter = async function (o, ad) {
    if (!o || !o.grup || o.gecici) return; await MV.sadeBekle(); const P = [], hep = []; o.grup.traverse(m => { if (m.isMesh) hep.push(m); if (!m.isSkinnedMesh || !m.geometry.index) return; const cz = m.name === 'kontur', n = m.geometry.index.count / 3; if (n < (cz ? 1200 : 3000)) return; const g = m.geometry;
      if (!KG.has(g)) { const km = new Set(); m.skeleton.bones.forEach((b, i) => { if (/^(kafa|cene|goz|boyun|kas|kapak|dil)/.test(b.name)) km.add(i); }); KG.set(g, yolla(veri(g, { hedef: HEDEF, sinir: 4e-5, kemik: km, cizgi: cz })).then(L => [g, ...L.map(J => es(g, J))])); }
      P.push(KG.get(g).then(G => ({ m, G }))); });
    const L = await Promise.all(P), k = { o, ad, L, hep, d: 0, gor: true, boy: o.boy || 1.4, yari: (o.boy || 1.4) * (ad === 'piril' ? 1.25 : .95) };
    for (let s = 3; s >= 0; s--) { for (const q of L) q.m.geometry = q.G[s]; if (MV.ctx && s) for (const q of L) await MV.isitParca(q.m); } KL.push(k);
  };
  const fr = new THREE.Frustum(), mt = new THREE.Matrix4(), kr = new THREE.Sphere(), vb = new THREE.Vector3();
  function karKare() {
    const c = MV.ctx.kamera, ta = 2 * Math.tan(c.fov * Math.PI / 360) / c.zoom; c.updateMatrixWorld(); fr.setFromProjectionMatrix(mt.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    for (const k of KL) {
      const g = k.o.grup; if (!g.visible) continue; kr.center.set(g.position.x, g.position.y + k.boy * .5, g.position.z); kr.radius = k.yari; const gor = fr.intersectsSphere(kr); if (gor !== k.gor) { k.gor = gor; for (const m of k.hep) m.layers.mask = gor ? 1 : 0; } if (!gor) continue;
      const z = -vb.copy(kr.center).applyMatrix4(c.matrixWorldInverse).z, s = k.boy / (Math.max(.1, z) * ta), E = H.esik, d = s > E[0] * (k.d === 0 ? .95 : 1.05) ? 0 : s > E[1] * (k.d <= 1 ? .95 : 1.05) ? 1 : s > E[2] * (k.d <= 2 ? .95 : 1.05) ? 2 : 3; k.s = s; if (d !== k.d) { k.d = d; for (const q of k.L) q.m.geometry = q.G[d]; }
    }
  }

  /* ---------- düzenek / dünya cisimleri: tek sade ağ ---------- */
  const CG = new WeakMap(); let bek = [];
  H.cisim = function (g, o = {}) { // hemen döner; hesap bitince dizin yerinde değişir (perde altında: MV.hiz.bekle())
    if (!g || !g.index || g.index.count < 900 || g.groups.length > 1 || g.drawRange.count !== Infinity || g.index.usage === THREE.DynamicDrawUsage || g.attributes.position.usage === THREE.DynamicDrawUsage) return g; if (CG.has(g)) return g; CG.set(g, 1);
    bek.push(yolla(veri(g, { hedef: [o.oran ?? .5], sinir: o.sinir ?? 2e-6, cizgi: o.cizgi, dik: o.dik, uv: o.uv })).then(L => { if (L[0].length < g.index.count * .95) { g.setIndex(new THREE.BufferAttribute(L[0], 1)); } })); return g;
  };
  H.bekle = async function () { while (bek.length) { const B = bek; bek = []; await Promise.all(B); } };
  /* dünya: yalnız YER'de adı geçenler. oran: ağ adı → kalacak pay; ele: çok örnekli ağaçların kadraj dışında kalan örneklerini çizme */
  const YER = H.yerler = { kar: { oran: { arazi: .5, ot: .7, koy: .75 }, ele: ['camUzak', 'camOrta'] } }; let ORN = [];
  H.yer = async function (grup, ad) {
    ORN = []; const y = YER[ad]; if (!grup || !y) return; await MV.sadeBekle();
    grup.traverse(m => {
      if (!m.isMesh) return; const ust = m.name === 'kontur' ? m.parent : m, o = y.oran[ust.name]; if (o && m.geometry.index) H.cisim(m.geometry, { oran: o, sinir: 1e-7, cizgi: m !== ust });
      if (m.isInstancedMesh && m === ust && y.ele.includes(m.name)) { const g = m.geometry; g.computeBoundingSphere(); const M = m.instanceMatrix.array.slice(), n = m.count, K = new Float32Array(n * 4), b = new THREE.Vector3(), q = new THREE.Matrix4(); m.updateWorldMatrix(true, false); for (let i = 0; i < n; i++) { q.fromArray(M, i * 16).premultiply(m.matrixWorld); b.copy(g.boundingSphere.center).applyMatrix4(q); K[i * 4] = b.x; K[i * 4 + 1] = b.y; K[i * 4 + 2] = b.z; K[i * 4 + 3] = g.boundingSphere.radius * q.getMaxScaleOnAxis() * 1.15; } m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); ORN.push({ m, M, K, n, son: '' }); }
    }); await H.bekle();
  };
  function ornekKare() { for (const t of ORN) { let n = 0, z = ''; for (let i = 0; i < t.n; i++) { kr.center.set(t.K[i * 4], t.K[i * 4 + 1], t.K[i * 4 + 2]); kr.radius = t.K[i * 4 + 3]; if (fr.intersectsSphere(kr)) z += String.fromCharCode(i + 1); } if (z === t.son) continue; t.son = z; const a = t.m.instanceMatrix.array; for (n = 0; n < z.length; n++) { const i = (z.charCodeAt(n) - 1) * 16; for (let j = 0; j < 16; j++) a[n * 16 + j] = t.M[i + j]; } t.m.count = n; t.m.visible = n > 0; t.m.instanceMatrix.needsUpdate = true; } }
  /* blok çizgisi/gövdesi: küçük ağ, hemen hesaplanır */
  const BD = new WeakMap(); H.blokDizin = function (g, cizgi) { if (!g.index) return null; let k = BD.get(g); if (!k) BD.set(g, k = {}); const a = cizgi ? 'c' : 'g'; if (!k[a]) k[a] = sadelestir(veri(g, { hedef: [g.userData.dolgun ? (cizgi ? .45 : .65) : cizgi ? .3 : .55], sinir: g.userData.dolgun ? 1e-7 : cizgi ? 3e-6 : 1e-6, /* yuvarlak biçimlerin kenarı köşelenmesin */ cizgi, dik: .06 }))[0]; return k[a]; };

  /* ---------- aynı biçim + aynı boya → tek çağrı ---------- */
  const TP = new Map(); let aktif = [], uye = []; const say = new Map();
  H.topla = function (gruplar) {
    for (const m of uye) m.layers.mask = 1; uye = []; for (const t of aktif) { t.ag.count = 0; t.ag.visible = false; } aktif = []; const M = new Map();
    for (const g of gruplar) if (g) g.traverse(m => { if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || !m.material.isMeshBasicMaterial || m.material.transparent || m.geometry.attributes.position.usage === THREE.DynamicDrawUsage) return; const k = m.geometry.uuid + m.material.uuid; let L = M.get(k); if (!L) M.set(k, L = []); L.push(m); });
    M.forEach((L, k) => { if (L.length < 2) return; let t = TP.get(k); if (!t || t.ag.instanceMatrix.count < L.length) { if (t) { MV.ctx.sahne.remove(t.ag); t.ag.dispose(); } const a = new THREE.InstancedMesh(L[0].geometry, L[0].material, Math.max(4, L.length)); a.instanceMatrix.setUsage(THREE.DynamicDrawUsage); a.frustumCulled = false; a.name = L[0].name === 'kontur' ? 'toplu-cizgi' : 'toplu'; a.count = 0; a.visible = false; a.matrixAutoUpdate = false; MV.ctx.sahne.add(a); TP.set(k, t = { ag: a, L }); } t.L = L; for (const m of L) { m.layers.mask = 0; uye.push(m); } aktif.push(t); });
  };
  H.topluIsit = async function () { for (const t of aktif) await MV.isitParca(t.ag); };
  function gorunur(m) { for (let p = m; p; p = p.parent) if (!p.visible) return false; return true; }
  function topluKare() { for (const t of aktif) { let n = 0; const a = t.ag.instanceMatrix.array; for (const m of t.L) { let u = m; while (u.parent) u = u.parent; if (!u.isScene || !gorunur(m)) continue; m.updateWorldMatrix(true, false); m.matrixWorld.toArray(a, 16 * n++); } t.ag.count = n; t.ag.visible = n > 0; if (n) t.ag.instanceMatrix.needsUpdate = true; } }

  MV.ekle({ ad: 'hiz', sira: 99, guncelle() { karKare(); topluKare(); ornekKare(); } });
})();
