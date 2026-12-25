/* İskelet: sekiz karakterin ortak gövde sistemi. KAR (tarif), HAREKET (hareket kaydı), KARAKTER (oynayan karakter). Sahibi: iskelet ajanı. Arayüz: PLAN §5.4-5.6.
   KANALLAR (h.*) — yönler: +pit öne eğilir · +rol karakterin SAĞINA yatar (tepe -x'e) · +yaw karakterin SOLUNA döner. +kx sola, +kz ileri, +ky yukarı (hepsi boy oranı).
     Kök ky kz kx yaw pit rol (dönüş merkezi kalça; ayaklar ve kollar birlikte döner) · göğüs gyaw gpit grol (ayaklar yerinde kalır) · baş byaw bpit brol (gövde çerçevesinde; göğüs dönse de baş sabit) · ez
     El l/r x(dışa) y z(ileri): göğüs çerçevesinde, omuzdan, kol boyu. Ayak al/ar x(MUTLAK: + = karakterin solu, iki ayakta da) y z: gövde çerçevesinde, kalçadan, bacak boyu (k.bacak metre); p>0 ayak ucu aşağı. İsteğe bağlı: alw arw (ayak ucu dışa dönme), low row (omuz kaldırma 0..1), lb rb (önkol burma, rad).
     Yer: ayak yerin altına inmez. Yani çömelmek için YALNIZ ky=-.1 yeter, dizler kendiliğinden bükülür. Ayak uzağa basınca kalça kendiliğinden iner. Baş/gövde de yere girmez. Havada olmak için ky>0.
     Yüz gul cene kas kirp sas yanak · göz gzx gzy (-1..1) · ek kulak kuyruk kanat. Dinlenme değerleri HAREKET.DIN; yüz dinlenmesi k.duygu'dan gelir.
   HAREKET.ekle(ad, {sure, dongu, temas (sn), gec (geçiş sn), f(h,p,t,v,k), tut (bitince son karede bekler), hile:false (kameraya dönme yok), bak:false (k.bakis'e uymaz), adim: k=>metre (tam döngü yolu; verilirse p = yola kilitli faz), ayna:false})
     Tek seferlik hareket bitince son döngüye (dur/kos) kendisi döner. Hareketi hep SAĞ ayak/el için yaz: v.ayak==='L' ise iskelet aynalar (ayna:false dışında). v.hiz m/sn, k.hiz ölçülen hız, k.faz döngü fazı (0..1), k.bacakM bacak birimi (m), k.boy, k.huy.
     Koşuda ayak kaymaması: yerdeki ayak p'nin d payı boyunca alz'yi doğrusal olarak +A→-A götürsün; A = HAREKET.adimA(k, d) (= yol·d / 2 / bacakM). */
(function () {
  'use strict';
  const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, kis = (x, a, b) => x < a ? a : x > b ? b : x, kar = (a, b, t) => a + (b - a) * t;
  const yum = (a, b, x) => { x = kis((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), Q = () => new THREE.Quaternion();
  const hata = (yer, e) => { if (window.FUTBOL && FUTBOL.hata) FUTBOL.hata(yer, e); else if (window.MV && MV.hata) MV.hata(e, yer); else console.error(yer, e); };
  const sar = a => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
  /* ---------- hesap araçları (çöp üretmez) ---------- */
  const v0 = V(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), hd = V(), kut = V(), orta = V(), y1 = V(), y2 = V(), q0 = Q(), q1 = Q(), q2 = Q(), qG = Q(), e0 = new THREE.Euler(0, 0, 0, 'YXZ'), M = new THREE.Matrix4(), Y = V(0, 1, 0);
  const euler = (q, yaw, pit, rol) => q.setFromEuler(e0.set(pit, yaw, rol, 'YXZ'));
  function cerceve(q, d, f) { v4.copy(f).addScaledVector(d, -f.dot(d)); if (v4.lengthSq() < 1e-8) v4.set(d.y, -d.x, .01); v4.normalize(); v5.crossVectors(d, v4); return q.setFromRotationMatrix(M.makeBasis(d, v4, v5)); }
  function yay(s, h, f, z, dt) { if (dt <= 0) return s.x; const w = 2 * PI * f; if (z >= 1) { const e = Math.exp(-w * dt), x = s.x - h, b = s.v + w * x; s.x = h + (x + b * dt) * e; s.v = (b - w * (x + b * dt)) * e; return s.x; } const k = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = cos(k * dt), q = sin(k * dt) / k, x = s.x - h, v = s.v; s.x = h + e * (x * c + (v + z * w * x) * q); s.v = e * (v * c - (z * w * v + w * w * x) * q); return s.x; }
  /* iki kemikli çözüm. A: kök, T: hedef (yetişmezse geri çekilir), kutup: dirseğin/dizin baktığı yön → orta, y1, y2 (yönler), v0 (kutbun dik parçası) */
  function coz(A, T, l1, l2, kutup) { hd.copy(T).sub(A); let d = hd.length(); const m = (l1 + l2) * .9995; if (d > m) { T.copy(A).addScaledVector(hd, m / d); d = m; } const en = abs(l1 - l2) + .02 * (l1 + l2); if (d < en) { if (d < 1e-5) hd.set(0, -1, 0); else hd.multiplyScalar(1 / d); T.copy(A).addScaledVector(hd, en); d = en; hd.multiplyScalar(d); } hd.normalize(); const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(max(0, l1 * l1 - a * a)); v0.copy(kutup).addScaledVector(hd, -kutup.dot(hd)); if (v0.lengthSq() < 1e-8) v0.set(.01, 0, 1); v0.normalize(); orta.copy(A).addScaledVector(hd, a).addScaledVector(v0, h); y1.copy(orta).sub(A).normalize(); y2.copy(T).sub(orta).normalize(); }

  /* ---------- kanallar ---------- */
  const DIN = { ky: 0, kz: 0, kx: 0, yaw: 0, pit: 0, rol: 0, gyaw: 0, gpit: 0, grol: 0, byaw: 0, bpit: 0, brol: 0, ez: 0, lx: .25, ly: -.9, lz: .1, rx: .25, ry: -.9, rz: .1, low: 0, row: 0, lb: 0, rb: 0, alx: 0, aly: -1, alz: 0, alp: 0, alw: .12, arx: 0, ary: -1, arz: 0, arp: 0, arw: .12, gul: .35, cene: 0, kas: 0, kirp: 0, sas: 0, yanak: 0, gzx: 0, gzy: 0, kulak: 0, kuyruk: 0, kanat: 0 };
  const KA = Object.keys(DIN), NK = KA.length, KI = {}; KA.forEach((k, i) => { KI[k] = i; });
  const ELK = ['lx', 'ly', 'lz', 'rx', 'ry', 'rz'].map(k => KI[k]), IKI = [['lx', 'rx'], ['ly', 'ry'], ['lz', 'rz'], ['low', 'row'], ['lb', 'rb'], ['alx', 'arx'], ['aly', 'ary'], ['alz', 'arz'], ['alp', 'arp'], ['alw', 'arw']], TERS = ['alx', 'arx', 'kx', 'yaw', 'rol', 'gyaw', 'grol', 'byaw', 'brol', 'gzx'];
  const ACI = [KI.yaw, KI.pit, KI.rol], YUZ = ['gul', 'cene', 'kas', 'kirp', 'sas', 'yanak'];
  const DUYGU = { normal: { gul: .35 }, mutlu: { gul: .9, cene: .18, kas: .35, yanak: .5 }, odak: { gul: .1, kas: -.6 }, saskin: { gul: .1, cene: .45, kas: 1, sas: 1 }, uzgun: { gul: -.7, kas: .5 } };
  /* ---------- hareket kaydı ---------- */
  const HAREKET = window.HAREKET = window.HAREKET || {}, HL = HAREKET.liste = HAREKET.liste || {}, YD = {}; HAREKET.DIN = DIN;
  HAREKET.ekle = (ad, o) => { HL[ad] = Object.assign({ sure: 1, dongu: false, temas: 0, gec: .12 }, o); HL[ad].ad = ad; };
  HAREKET.adimA = (k, d) => k.yol * d / 2 / k.bacakM;
  HAREKET.yum = yum; HAREKET.zarf = (p, a, b) => yum(0, a, p) * (1 - yum(b, 1, p)); HAREKET.sar = sar;
  /* eski adlar da çalışsın */
  const ESKI = { sevin: 'sevin1', dans: 'sevin3', el: 'el_kaldir', ucarak_kurtar: 'kaleci_atla', havada_tut: 'kaleci_tut', yumrukla: 'kaleci_cel', kafa_zipla: 'kafa' };
  const uzgunAd = t => t === 'ayi' || t === 'penguen' || t === 'tavsan' ? 'uzul_' + t : 'hadi';
  const bul = (ad, k) => { if (ad === 'uzul') ad = uzgunAd(k.tip); return HL[ad] || (ESKI[ad] && HL[ESKI[ad]]) || YD[ad] || YD[ESKI[ad]] || (/^sevin/.test(ad) ? HL.sevin1 || YD.sevin1 : /^kaleci_(atla|cel|ters|bacak)/.test(ad) ? YD.kaleci_atla : /^(sut|pas|gelis|orta)/.test(ad) ? YD.sut : null) || HL.dur || YD.dur; };
  /* yedekler: hareket dosyaları gelene dek (ya da bir ad eksikse) */
  const yd = (ad, o) => { YD[ad] = Object.assign({ sure: 1, dongu: false, temas: 0, gec: .12, ad }, o); };
  yd('dur', { sure: 2.4, dongu: true, gec: .18, f(h, p) { const n = sin(p * 2 * PI); h.ky = -.012 + .006 * n; h.lz = .12; h.rz = .12; h.ly = h.ry = -.86; h.gpit = .02 * n; h.alx = .12; h.arx = -.12; } });
  yd('kos', { dongu: true, gec: .14, adim: k => k.boy * (.55 + .16 * k.hiz) * (k.huy.adim || 1), f(h, p, t, v, k) {
    const d = .38, A = min(1.1, HAREKET.adimA(k, d)), c = 2 * PI, sl = k.huy.sallan || 0; for (const s of ['al', 'ar']) { const f = (p + (s === 'ar' ? .5 : 0)) % 1; if (f < d) { h[s + 'z'] = A * (1 - 2 * f / d); h[s + 'y'] = -1; h[s + 'p'] = .7 * yum(.65, 1, f / d); } else { const u = (f - d) / (1 - d); h[s + 'z'] = -A + 2 * A * yum(0, 1, u); h[s + 'y'] = -1 + .5 * sin(PI * Math.pow(u, .8)); h[s + 'p'] = .8 * (1 - yum(.1, .7, u)) - .25 * yum(.7, 1, u); } }
    const s = sin((p - .19) * c + PI / 2), w = min(1, k.hiz / 4); h.pit = .16 * w; h.ky = -.02 + .035 * w * abs(sin((p + .06) * c)); h.gyaw = .22 * s * w; h.rol = sl * sin(p * c); h.lz = -.55 * s * w + .1; h.rz = .55 * s * w + .1; h.ly = -.55 - .1 * s; h.ry = -.55 + .1 * s; h.lx = h.rx = .3; h.bpit = -.08; h.ky += (k.huy.ziplama || 0) * .5 * abs(sin(p * c)); } }); YD.dripling = YD.kos;
  yd('sut', { sure: .55, temas: .16, gec: .06, f(h, p, t) { const g = yum(0, .09, t) * (1 - yum(.10, .17, t)), v = yum(.10, .20, t) * (1 - yum(.32, .55, t)); h.arz = -.75 * g + .85 * v; h.ary = -1 + .35 * g + .35 * v; h.arp = .8 * g + .5 * v; h.pit = .1 * g - .22 * v; h.gyaw = -.35 * g + .4 * v; h.lx = .25 + .6 * g + .3 * v; h.ly = -.9 + .7 * g + .4 * v; h.lz = .5 * v; h.rz = .1 + .4 * g - .5 * v; h.ky = -.03; h.alz = .08; h.kas = -.4; } });
  yd('kaleci_atla', { sure: 1.1, temas: .35, gec: .07, hile: false, f(h, p, t, v) { const y = v.yon || 1, yk = v.yuk ?? .4, c = yum(0, .12, t) * (1 - yum(.12, .2, t)), u = yum(.12, .36, t) * (1 - yum(.85, 1.1, t)), hv = sin(PI * kis((t - .12) / .5, 0, 1)); h.ky = -.12 * c + (.1 + .35 * yk) * hv - .28 * yum(.45, .65, t) * u; h.kx = .5 * y * u; h.rol = -y * 1.45 * u; h.ez = .1 * hv; h.lx = .25 + .1 * u; h.ly = -.9 + 1.85 * u; h.rx = h.lx; h.ry = h.ly; h.lz = h.rz = .25; h.alz = .2 * u; h.arz = -.2 * u; h.cene = .3 * u; } });
  yd('sevin1', { sure: 1, dongu: true, gec: .15, f(h, p) { const z = abs(sin(p * 2 * PI)); h.ky = .14 * z - .05 * (1 - z); h.lx = h.rx = .45; h.ly = h.ry = .75 + .15 * z; h.lz = h.rz = .15; h.gul = 1; h.cene = .6; h.kas = .6; h.rol = .08 * sin(p * 2 * PI); h.alp = h.arp = .5 * z; h.byaw = 0; h.bpit = -.12; } });

  /* ---------- tarif ---------- */
  const T = {}, KALIP = {}, SOZ = {}, KAR = window.KAR = window.KAR || {}; KAR.liste = T; KAR.yay = yay; KAR.yum = yum;
  KAR.tanim = (ad, o) => { T[ad] = Object.assign({ boy: 1.5, huy: {} }, o); T[ad].ad = ad; T[ad].huy = Object.assign({ adim: 1, ziplama: 0, sallan: 0, kol: 1 }, o.huy); };
  /* sıradan hazırlık: her ağ MV.boya + MV.kontur. o: {kalin, geri, boya(mesh)→malzeme|null, atla: /ad/} */
  KAR.hazirla = (gltf, o = {}) => { const kok = gltf.scene, L = []; kok.traverse(a => { if (a.isMesh) L.push(a); }); for (const a of L) { const m = o.boya && o.boya(a); a.material = m || MV.boya({ map: a.material.map, renk: a.material.map ? 0xffffff : a.material.color, isl: 0, yum: .1 }); if (a.isSkinnedMesh && !(o.atla && o.atla.test(a.name))) MV.konturEkle(a, o.kalin || 2.5, { geri: o.geri ?? .1 }); } return { kok }; };
  const ADLAR = s => ({ kol: ['kol_' + s], kolAlt: ['kol_alt_' + s, 'kol_' + s + '_alt'], el: ['el_' + s], bacak: ['bacak_' + s], bacakAlt: ['bacak_alt_' + s, 'bacak_' + s + '_alt'], ayak: ['ayak_' + s] });
  const YUVA = ['kok', 'govde', 'gogus', 'boyun', 'kafa', 'kolL', 'kolAltL', 'elL', 'kolR', 'kolAltR', 'elR', 'bacakL', 'bacakAltL', 'ayakL', 'bacakR', 'bacakAltR', 'ayakR'];
  function kemikBul(t, kok) { const ag = {}; kok.traverse(o => { if (o.name && !o.isMesh) ag[o.name] = o; }); const k = t.kemik || {}, y = {}; for (const a of ['kok', 'govde', 'gogus', 'boyun', 'kafa']) y[a] = a in k ? k[a] : ag[a] ? a : null; for (const s of ['L', 'R']) { const A = ADLAR(s); for (const a in A) y[a + s] = (a + s) in k ? k[a + s] : A[a].find(n => ag[n]) || null; } return [y, ag]; }
  /* modelin dinlenme ölçüleri: boy, baş ve gövde elipsleri, ayak boyu (bir kez) */
  function olc(t, K) {
    const kok = K.kok; kok.updateWorldMatrix(true, true); const ters = new THREE.Matrix4().copy(kok.matrixWorld).invert(), [ad, ag] = kemikBul(t, kok); K.yuva = ad; K.din = {};
    kok.traverse(o => { if (o.isMesh) return; M.multiplyMatrices(ters, o.matrixWorld); const p = V(), q = Q(), s = V(); M.decompose(p, q, s); K.din[o.name || o.uuid] = { p, q }; });
    const kutu = {}, B = new THREE.Box3(), gm = V(), ata = {}; const yuvaAdi = {}; for (const y in ad) if (ad[y]) yuvaAdi[ad[y]] = y; const uygun = n => { if (ata[n] !== undefined) return ata[n]; return ata[n] = yuvaAdi[n] || null; };
    kok.traverse(a => { if (!a.isSkinnedMesh || a.name === 'kontur') return; const g = a.geometry, P = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bn = a.skeleton.bones.map(b => b.name); for (let i = 0; i < P.count; i++) { gm.fromBufferAttribute(P, i); let j = 0; for (let m = 1; m < 4; m++) if (sw.getComponent(i, m) > sw.getComponent(i, j)) j = m; const n = bn[si.getComponent(i, j)]; if (!/kulak/.test(n)) B.expandByPoint(gm); const y = uygun(n); if (y) (kutu[y] = kutu[y] || new THREE.Box3()).expandByPoint(gm); } });
    if (B.isEmpty()) B.set(V(-.2, 0, -.2), V(.2, 1, .2)); K.B = t.yuksek || B.max.y; K.kutu = kutu; const el = (y, k) => { const b = kutu[y]; return b ? { c: b.getCenter(V()), r: b.getSize(V()).multiplyScalar(.5 * k) } : null; }; K.eKafa = t.carpKafa || el('kafa', .96); K.eGov = t.carpGovde || null;
    if (!K.eGov && kutu.gogus) { const b = kutu.gogus.clone(); if (kutu.govde) b.union(kutu.govde); const kx = ad.kolL ? abs(K.din[ad.kolL].p.x) : .1, c = b.getCenter(V()), r = b.getSize(V()).multiplyScalar(.5); r.x = min(r.x, kx * 1.12); K.eGov = { c, r }; } // gövde genişliği omuzdan geniş sayılmaz
    return K;
  }
  function kopya(K) { // ağaç kopyası: geometri/malzeme ortak, kemikler ayrı, aynı iskeleti paylaşan ağlar yine tek iskelet paylaşır
    const es = new Map(), ag = {}, isk = [], son = []; (function in_(o, ust) { const y = o.clone(false); es.set(o, y); if (ust) ust.add(y); if (o.isMesh) { y.frustumCulled = o.frustumCulled; y.renderOrder = o.renderOrder; if (o.name !== 'kontur') ag[o.name] = y; son.push(o); } for (const c of o.children) in_(c, y); })(K.kok, null);
    for (const o of son) { const y = es.get(o); if (o.isSkinnedMesh) { let s = isk.find(i => i.a === o.skeleton || i.a.bones.length === o.skeleton.bones.length && i.a.bones.every((b, j) => b === o.skeleton.bones[j]) && i.a.boneInverses.every((b, j) => b.equals(o.skeleton.boneInverses[j]))); if (!s) isk.push(s = { a: o.skeleton, s: new THREE.Skeleton(o.skeleton.bones.map(b => es.get(b)), o.skeleton.boneInverses) }); y.bindMode = o.bindMode; y.bind(s.s, o.bindMatrix); } if (o.morphTargetInfluences) { const u = o.parent; if (u && u.isMesh && u.morphTargetInfluences === o.morphTargetInfluences) y.morphTargetInfluences = es.get(u).morphTargetInfluences; else y.morphTargetInfluences = o.morphTargetInfluences.slice(); y.morphTargetDictionary = o.morphTargetDictionary; } }
    return { kok: es.get(K.kok), ag, es };
  }
  /* bir ağın malzemesini bu karaktere özel uniformlarla değiştirir (gölgelendirici yine ortak) */
  function kendiU(a, u) { const m = a.material, y = m.clone(), once = m.onBeforeCompile; y.onBeforeCompile = function (s, r) { once.call(m, s, r); Object.assign(s.uniforms, u); }; y.customProgramCacheKey = m.customProgramCacheKey; y.userData.u = Object.assign({}, m.userData.u, u); a.material = y; return u; }
  async function yukle(tipler) { for (const tip of [].concat(tipler)) await (SOZ[tip] || (SOZ[tip] = (async () => { const t = T[tip]; if (!t) throw new Error('tarif yok: ' + tip); if (t.kalip) { await yukle(t.kalip); if (!KALIP[t.kalip]) throw new Error('kalıp yok: ' + t.kalip); KALIP[tip] = KALIP[t.kalip]; for (const a of ['yuz', 'ek', 'kur']) t[a] = t[a] || T[t.kalip][a]; for (const k of HEPSI) if (k.tip === tip) k._kur(); return; } const g = t.model ? await MV.modelYukle(t.model) : null; if (t.model && !g) throw new Error('model yok: ' + t.model); const K = (t.hazirla ? await t.hazirla(g) : KAR.hazirla(g)) || { kok: g.scene }; olc(t, K); if (MV.nefes) await MV.nefes(); KALIP[tip] = K; for (const k of HEPSI) if (k.tip === tip) try { k._kur(); } catch (e) { hata('karakter ' + tip, e); } })().catch(e => { hata('karakter ' + tip, e); }))); }

  /* ---------- karakter ---------- */
  const HEPSI = []; let kapsulG = null, kapsulM = {};
  class Karakter {
    constructor(tip, takim, o) {
      const t = this.tarif = T[tip] || { ad: tip, boy: 1.5, huy: { adim: 1, ziplama: 0, sallan: 0, kol: 1 } }; o = o || {};
      this.tip = this.ad = tip; this.takim = takim === 0 || takim === 'biz' ? 'biz' : takim === 1 || takim === 'onlar' || takim === 'kaleci' || takim === 'r5' || takim === undefined ? 'onlar' : takim; this.kaleci = !!o.kaleci || takim === 'kaleci' || takim === 'r5'; this.no = typeof o.no === 'number' ? o.no : ({ feza: 5, piril: 7, hala: 8, baba: 4, bilbo: 1 })[tip] || 0; this.sira = o.sira ?? (typeof o.no === 'number' ? o.no : HEPSI.length % 5); // sira: aynı takımda küçük farklar için
      this.huy = t.huy; this.boy = (o.boy || t.boy) * (t.boyFark ? t.boyFark(this) : 1); this.yaricap = this.boy * .24; this.kafaY = this.boy * .78; this.hiz = 0; this.faz = Math.random(); this.yol = 1; this.bacakM = this.bacak = this.boy * .25; this.kalcaY = this.boy * .29; this.zaman = Math.random() * 7;
      const g = this.grup = new THREE.Group(); g.name = 'kar_' + tip; this.ic = new THREE.Group(); g.add(this.ic); this.hazir = false; this.u = {}; this.kemik = {}; this.ag = {};
      this.h = Object.assign({}, DIN); this.on = new Float32Array(NK); this.onH = new Float32Array(NK); this.of = new Float32Array(NK); this.ov = new Float32Array(NK); this.cik = new Float32Array(NK); this.els = ELK.map(i => ({ x: DIN[KA[i]], v: 0 })); KA.forEach((k, i) => { this.on[i] = this.cik[i] = DIN[k]; });
      this.c = null; this.v = {}; this.t = 0; this.animAd = 'dur'; this.animBitti = false; this.donguAd = 'dur'; this.donguV = {}; this._yeni = true; this._cagri = 0; this._sonAd = ''; this._kare = 0; this.w = 20;
      this.bk = V(); this.bkW = 0; this.bkVar = false; this.lookY = 0; this.lookP = 0; this.hileG = 0; this.hileB = 0; this.duyguAd = 'normal'; this.df = {}; for (const a of YUZ) this.df[a] = DIN[a];
      this.kirpT = 1 + Math.random() * 3; this.kirpA = 0; this.sacT = 0; this.sacX = 0; this.sacY = 0; this.vurusAni = null; this._vur = false; this.P = {}; this.elP = { L: V(.3, .6, .1), R: V(-.3, .6, .1) }; this.ayP = { L: V(.1, 0, 0), R: V(-.1, 0, 0) }; this.kafP = V(0, .8, 0); this.kure = new THREE.Sphere(V(0, .5, 0), 1.1); this.olcek = this.boy; this.kalca = V(0, .45, 0);
      this.c = bul('dur', this); HEPSI.push(this);
      if (KALIP[tip]) this._kur(); else { kapsulG = kapsulG || new THREE.CapsuleGeometry(.2, .6, 4, 10).translate(0, .5, 0); const r = this.kaleci ? '#ffd23a' : (FRENK[this.takim === 'biz' ? 'biz' : tip] || '#ff8a1e'); this.yt = new THREE.Mesh(kapsulG, kapsulM[r] = kapsulM[r] || new THREE.MeshBasicMaterial({ color: r })); this.ic.add(this.yt); this.ic.scale.setScalar(this.boy); if (T[tip]) yukle(tip); }
    }
    _kur() {
      if (this.hazir) return; const K = this.kalip = KALIP[this.tip], t = this.tarif, C = kopya(K); if (this.yt) { this.ic.remove(this.yt); this.yt = null; } this.ag = C.ag; this.ic.add(C.kok); this.olcek = this.boy / K.B; this.ic.scale.setScalar(this.olcek);
      C.kok.traverse(o => { if (o.isMesh) { if (o.isSkinnedMesh) { o.boundingSphere = this.kure; o.frustumCulled = true; } } else if (o.name) this.kemik[o.name] = o; });
      for (const [a, y] of C.es) if (a.isMesh && a.userData.kendiU) { const u = kendiU(y, a.userData.kendiU(this) || {}); Object.assign(this.u, u); } if (K.uKur) K.uKur(this, C.ag);
      const P = this.P = {}, ad = K.yuva; for (const y of YUVA) { const b = ad[y] && this.kemik[ad[y]]; if (!b) continue; const d = K.din[ad[y]]; P[y] = { ad: y, b, p0: d.p, q0: d.q, D: Q(), P: d.p.clone(), ek: V(), ust: null, up: null, uq: null }; }
      for (const y in P) { const k = P[y]; let u = k.b.parent; const dd = u && K.din[u.name]; k.uq = dd ? dd.q : Q(); k.up = dd ? dd.p : V(); while (u && u !== this.ic) { const n = YUVA.find(z => P[z] && P[z].b === u); if (n) { k.ust = P[n]; break; } u = u.parent; } }
      this.sirali = YUVA.filter(y => P[y]).map(y => P[y]); const U = this.uz = {}; this.B = K.B;
      for (const s of ['L', 'R']) {
        const a = P['kol' + s], b = P['kolAlt' + s], e = P['el' + s], c = P['bacak' + s], d = P['bacakAlt' + s], f = P['ayak' + s], u = U[s] = { q: s === 'L' ? 1 : -1, a, b, e, c, d, f, T: V(), yer: 0 };
        if (a && b && e) { u.l1 = a.p0.distanceTo(b.p0); u.l2 = b.p0.distanceTo(e.p0); u.kol = u.l1 + u.l2; const g = V(0, 0, -1); u.c1 = cerceve(Q(), v1.copy(b.p0).sub(a.p0).normalize(), g).invert(); u.c2 = cerceve(Q(), v1.copy(e.p0).sub(b.p0).normalize(), g).invert(); u.kd = V().copy(e.p0).sub(b.p0).normalize(); }
        if (c && f) { const g = V(0, 0, 1); u.b1 = c.p0.distanceTo((d || f).p0); u.b2 = d ? d.p0.distanceTo(f.p0) : 0; u.bac = u.b1 + u.b2; u.birim = t.bacakBirim || max(u.bac, .15 * K.B); u.esne = t.esne || (u.bac < .15 * K.B ? 1.75 : 1.04); u.g1 = cerceve(Q(), v1.copy((d || f).p0).sub(c.p0).normalize(), g).invert(); if (d) u.g2 = cerceve(Q(), v1.copy(f.p0).sub(d.p0).normalize(), g).invert(); const kb = K.kutu['ayak' + s]; u.uc = kb ? max(.02, kb.max.z - f.p0.z) : .06; u.top = kb ? max(.01, f.p0.z - kb.min.z) : .03; }
      }
      if (U.L.birim) { this.bacakM = this.bacak = U.L.birim * this.olcek; this.kalcaY = U.L.c.p0.y * this.olcek; } if (U.L.kol) this.kolM = U.L.kol * this.olcek; this.kafaY = (K.eKafa ? K.eKafa.c.y : .8 * K.B) * this.olcek; this.hazir = true; if (t.kur) t.kur(this); this._yeni = true; this.guncelle(1e-3, this._hx || 0, this._hz || 0);
    }
    /* ---------- hareket seçimi ---------- */
    anim(ad, v) {
      const c = bul(ad, this), son = this._cagriT, simdi = this.zaman; this._cagriT = simdi; const ayni = this._sonAd === ad && simdi - (son ?? -9) < .06; this._sonAd = ad;
      if (c.dongu) { this.donguAd = ad; this.donguV = v || (this.donguV && this.animAd === ad ? this.donguV : {}); if (this.animAd === ad) { if (v) this.v = v; return this; } if (this.c && !this.c.dongu && !this.animBitti && !this.c.tut && (ad === 'dur' || ad === 'kos' || ad === 'dripling' || ad === 'kaleci_bekle')) return this; } // tek seferlik sürerken gelen yürüyüş isteği sıraya girer
      else if (ayni && this.animAd === ad) { if (v && v !== this.v) Object.assign(this.v, v); return this; } else if (ayni && this.animBitti) return this; // her kare çağrılsa da baştan başlamaz
      this.c = c; this.animAd = ad; this.v = v || {}; this.t = 0; this.animBitti = false; this._yeni = true; this._vur = false; return this;
    }
    sure(ad) { return bul(ad, this).sure; } temas(ad) { return bul(ad, this).temas || 0; } var(ad) { return !!HL[ad]; }
    bakis(x, y, z) { if (x === null || x === undefined) { this.bkVar = false; return; } if (y === undefined) { this.grup.rotation.y = x; return; } this.bkVar = true; this.bk.set(x, y, z); } // tek sayı: eski kullanım (yön)
    bakNokta(x, z) { this.grup.rotation.y = Math.atan2(x - this.grup.position.x, z - this.grup.position.z); }
    duygu(ad) { if (DUYGU[ad]) this.duyguAd = ad; } ifade(ad) { this.duygu(ad === 'sevinc' ? 'mutlu' : ad); }
    /* ---------- her kare ---------- */
    guncelle(dt, hx, hz) {
      if (hx && typeof hx === 'object') { hz = hx.z; hx = hx.x; } hx = hx || 0; hz = hz || 0; this._hx = hx; this._hz = hz; if (!(dt > 0)) return; dt = min(dt, .05); this.zaman += dt; const h = this.h, on = this.on; let c = this.c;
      const hv = Math.hypot(hx, hz); this.hiz += (hv - this.hiz) * (1 - Math.exp(-14 * dt)); const yon = this.grup.rotation.y; this.ileri = hv > .05 ? (hx * sin(yon) + hz * cos(yon)) / hv : 1;
      this.t += dt * (this.v.cabuk || 1); if (!c.dongu && this.t >= c.sure) { if (c.tut) { this.t = c.sure; this.animBitti = true; } else { this.animBitti = true; this.animAd = this.donguAd; c = this.c = bul(this.donguAd, this); this.v = this.donguV || {}; this.t = 0; this._yeni = true; } }
      if (!c.dongu && !this._vur && c.temas && this.t >= c.temas) { this._vur = true; if (this.vurusAni) try { this.vurusAni(this, this.animAd); } catch (e) { hata('vurusAni', e); } }
      let p; if (c.adim) { this.yol = max(.05, c.adim(this)); this.faz = (this.faz + this.hiz * (this.ileri < -.3 ? -1 : 1) * dt / this.yol + 1) % 1; p = this.faz; } else p = c.dongu ? (this.t / c.sure) % 1 : min(1, this.t / c.sure);
      const d = DUYGU[this.duyguAd], e6 = 1 - Math.exp(-9 * dt); for (let i = 0; i < NK; i++) h[KA[i]] = DIN[KA[i]]; for (const a of YUZ) h[a] = this.df[a] += ((d[a] || 0) - this.df[a]) * e6; h.sert = 0;
      try { c.f(h, p, this.t, this.v, this); } catch (e) { if (!c.bozuk) { c.bozuk = 1; hata('hareket ' + c.ad, e); } }
      if (this.v.ayak === 'L' && c.ayna !== false) { for (const [a, b] of IKI) { const x = h[a]; h[a] = h[b]; h[b] = x; } for (const a of TERS) h[a] = -h[a]; }
      /* geçiş: yeni hareket kendi eğrisini aynen oynar, aradaki fark gec saniyede söner (hızıyla birlikte) */
      const of = this.of, ov = this.ov, onH = this.onH, cik = this.cik; if (this._yeni) { this._yeni = false; this.w = 4.6 / max(.03, this.v.gec || c.gec || .12); for (let i = 0; i < NK; i++) { let f = on[i] - h[KA[i]]; if (ACI.includes(i)) f = sar(f); of[i] = f; ov[i] = kis(onH[i], -14, 14); } }
      const w = this.w, e = Math.exp(-w * dt); let j = 0; for (let i = 0; i < NK; i++) { const b = ov[i] + w * of[i], x = (of[i] + b * dt) * e; ov[i] = (b - w * (of[i] + b * dt)) * e; of[i] = x; const y = h[KA[i]] + x; onH[i] = (y - on[i]) / dt; on[i] = cik[i] = y; }
      for (const i of ELK) { const s = this.els[j++]; if (h.sert) { s.x = on[i]; s.v = 0; } else { yay(s, on[i], 9, .62, dt); cik[i] = s.x; } } // kollar azıcık gecikir ve taşar
      this._bak(dt, c, yon); this._goz(dt); this._uygula(dt);
    }
    _goz(dt) { const K = KI, c = this.cik; if ((this.kirpT -= dt) < 0) { this.kirpA = .15; this.kirpT = Math.random() < .2 ? .3 : 2 + 2.6 * Math.random(); } this.kirpA = max(0, this.kirpA - dt); if (this.kirpA > 0) c[K.kirp] = max(c[K.kirp], 1 - Math.pow(abs(this.kirpA / .15 * 2 - 1), 1.6)); if ((this.sacT -= dt) < 0) { this.sacT = .7 + 1.5 * Math.random(); this.sacX = (Math.random() - .5) * .3; this.sacY = (Math.random() - .5) * .18; } c[K.gzx] += this.sacX; c[K.gzy] += this.sacY; }
    _bak(dt, c, yon) { // bakış noktası + kameraya "hile": gövde en çok 15°, baş en çok 50°
      const g = this.grup.position, cik = this.cik, k = 1 - Math.exp(-7 * dt), dik = yum(1.1, .5, abs(cik[KI.pit]) + abs(cik[KI.rol])); let hy = 0, hp = 0, gz = 0, gy = 0; const izin = this.v.bak !== false && c.bak !== false ? 1 : 0; this.bkW += ((this.bkVar && izin ? 1 : 0) - this.bkW) * k;
      if (this.bkVar) { const dx = this.bk.x - g.x, dz = this.bk.z - g.z, u = Math.hypot(dx, dz); const a = u > .05 ? sar(Math.atan2(dx, dz) - yon) : 0; hy = abs(a) > 2.3 ? 0 : kis(a, -1.15, 1.15); hp = kis(-Math.atan2(this.bk.y - g.y - this.kafaY, max(.6, u)), -.5, .5); gz = kis(a - hy + a * .4, -1, 1); gy = kis(-hp * 1.4, -1, 1); }
      let cg = 0, cb = 0; const cam = SAHNEK(); if (cam && c.hile !== false && this.v.hile !== false) { const a = sar(Math.atan2(cam.position.x - g.x, cam.position.z - g.z) - yon), z = yum(3.0, 2.2, abs(a)) * dik; cg = kis(a, -.262, .262) * z; cb = kis(a, -.87, .87) * z; const h0 = hy * this.bkW; if (this.bkW > .05) cb = abs(h0 + cb * .55) > .87 ? kis(h0 + cb * .55, -.87, .87) - h0 : cb * .55; }
      this.hileG += (cg - this.hileG) * k; this.hileB += (cb - this.hileB) * k; this.lookY += (hy * this.bkW * dik - this.lookY) * k; this.lookP += (hp * this.bkW * dik - this.lookP) * k;
      cik[KI.gyaw] += this.hileG; cik[KI.byaw] += this.lookY + this.hileB; cik[KI.bpit] += this.lookP; cik[KI.gzx] += gz * this.bkW; cik[KI.gzy] += gy * this.bkW; }
    /* kayıt/tekrar: kanalların hepsi KARAKTER.KANAL sayı; pozAl(dizi, yer) yazar, pozKoy(dizi, yer[, dizi2, yer2, oran]) o pozu gösterir (guncelle çağırmadan) */
    pozAl(D, y = 0) { D.set(this.cik, y); } pozKoy(D, y = 0, D2, yy, a) { const c = this.cik; for (let i = 0; i < NK; i++) c[i] = D2 ? kar(D[y + i], D2[yy + i], a) : D[y + i]; this._kayitli = true; this._uygula(1 / 60); this._kayitli = false; this._yeni = true; for (let i = 0; i < NK; i++) this.on[i] = c[i]; }
    _kp(k) { const u = k.ust; if (u) k.P.copy(k.p0).sub(u.p0).add(k.ek).applyQuaternion(u.D).add(u.P); else k.P.copy(k.p0).add(k.ek); return k.P; }
    _uygula(dt) {
      const c = this.cik, I = KI, B = this.B || 1, s = this.olcek, ez = kis(c[I.ez], -.35, .35); this.ic.scale.set(s * (1 - ez * .5), s * (1 + ez), s * (1 - ez * .5)); if (!this.hazir) { if (this.yt) { this.yt.position.set(c[I.kx], max(0, c[I.ky]), c[I.kz]); this.yt.rotation.set(c[I.pit], c[I.yaw], c[I.rol], 'YXZ'); } return; }
      const P = this.P, K = this.kalip, gv = P.govde, gg = P.gogus, bo = P.boyun, kf = P.kafa, U = this.uz; if (P.kok) { P.kok.P.copy(P.kok.p0); P.kok.D.identity(); }
      euler(qG, c[I.yaw], c[I.pit], c[I.rol]); gv.P.set(c[I.kx] * B, gv.p0.y + c[I.ky] * B, gv.p0.z + c[I.kz] * B); gv.P.y = max(gv.P.y, .11 * B);
      const gy = c[I.gyaw], gp = c[I.gpit], gr = c[I.grol]; euler(q0, gy * .3, gp * .3, gr * .3); gv.D.copy(qG).multiply(q0); euler(q0, gy, gp, gr); gg.D.copy(qG).multiply(q0);
      let by = c[I.byaw], bp = c[I.bpit]; by = gy + kis(by - gy, -1.25, 1.25); euler(q0, by, kis(bp, gp - .9, gp + .9), c[I.brol]); kf.D.copy(qG).multiply(q0); if (bo) bo.D.copy(gg.D).slerp(kf.D, .5);
      this._kp(gg); if (bo) this._kp(bo); this._kp(kf); let kal = 0; const eK = K.eKafa; if (eK) { v1.copy(eK.c).sub(kf.p0).applyQuaternion(kf.D).add(kf.P); const r = min(eK.r.x, eK.r.y) * .92; kal = max(0, r - v1.y); } if (K.eGov) kal = max(kal, K.eGov.r.z * .85 - gg.P.y); if (kal > 0) gv.P.y += kal; // baş ve gövde yere girmez
      /* bacaklar: hedef, yer, kalçanın inmesi */
      const cc = this.c, sabit = this.hiz < .35 && (cc.ad === 'dur' || cc.ad === 'kaleci_bekle' || cc.ayakSabit) && !this._kayitli; let in_ = 0; for (const y of ['L', 'R']) { const u = U[y], n = y === 'L' ? 'al' : 'ar'; if (!u.f) continue; const x = c[I[n + 'x']], yy = c[I[n + 'y']] + 1, z = c[I[n + 'z']], p = c[I[n + 'p']]; u.J = u.J || V(); u.J.copy(u.c.p0).sub(gv.p0).applyQuaternion(qG).add(gv.P);
        u.T.copy(u.f.p0).sub(u.c.p0); u.T.x += x * u.birim; u.T.y += yy * u.birim; u.T.z += z * u.birim; u.T.applyQuaternion(qG).add(u.J); const y0 = u.f.p0.y + (p > 0 ? u.uc * .62 * sin(min(p, 1.5)) : u.top * .8 * sin(min(-p, 1.5))); if (sabit || u.kw > .01) this._kilit(u, dt, sabit); u.yer = yum(y0 + .07 * B, y0 + .004 * B, u.T.y); if (u.T.y < y0 + .008 * B) { u.T.y = max(u.T.y, y0); const L = u.bac * (u.esne > 1.1 ? 1.35 : 1) * .999, a = Math.hypot(u.T.x - u.J.x, u.T.z - u.J.z), iz = u.T.y + Math.sqrt(max(.0001, L * L - a * a)); if (u.J.y > iz) in_ = max(in_, u.J.y - iz); } }
      in_ = min(in_, .22 * B, U.L.f ? U.L.bac * .55 : 0); if (in_ > 0) gv.P.y -= in_; this._kp(gg); if (bo) this._kp(bo); this._kp(kf);
      for (const y of ['L', 'R']) { const u = U[y], n = y === 'L' ? 'al' : 'ar'; if (u.f) {
        u.J.y -= in_; u.c.P.copy(u.J); euler(q1, c[I.yaw], 0, 0); q0.copy(qG).slerp(q1, u.yer); u.f.D.copy(q0).multiply(euler(q1, c[I[n + 'w']] * u.q, c[I[n + 'p']], 0)); kut.set(.10 * u.q, .05, 1).applyQuaternion(qG);
        if (u.d) { const uz = kis(u.T.distanceTo(u.J) / u.bac, 1, u.esne); coz(u.J, u.T, u.b1 * uz, u.b2 * uz, kut); cerceve(q0, y1, v0); u.c.D.copy(q0).multiply(u.g1); u.d.P.copy(orta); cerceve(q0, y2, v0); u.d.D.copy(q0).multiply(u.g2); }
        else { hd.copy(u.T).sub(u.J); const l = hd.length() || 1e-4, m = kis(l / u.bac, .45, u.esne) * u.bac; u.T.copy(u.J).addScaledVector(hd, m / l); y1.copy(hd).multiplyScalar(1 / l); cerceve(q0, y1, kut); u.c.D.copy(q0).multiply(u.g1); }
        u.f.P.copy(u.T); }
        if (u.e) { const m = y === 'L' ? 'l' : 'r', x = c[I[m + 'x']] * u.q, yy = c[I[m + 'y']], z = c[I[m + 'z']], yuk = yum(-.1, .8, yy); u.a.ek.set(0, (.05 * yuk + .12 * c[I[m + 'ow']]) * u.kol, 0); this._kp(u.a); v1.set(x, yy, z).multiplyScalar(u.kol).applyQuaternion(gg.D).add(u.a.P); this._carp(v1, u.kol * .13, u.q); v1.y = max(v1.y, .035 * B);
          kut.set(u.q * (.75 + .3 * yuk), -.55 + .35 * yuk, -.65 - .1 * yuk).applyQuaternion(gg.D); const uz = kis(v1.distanceTo(u.a.P) / u.kol, 1, 1.12); coz(u.a.P, v1, u.l1 * uz, u.l2 * uz, kut); cerceve(q0, y1, v0); u.a.D.copy(q0).multiply(u.c1); cerceve(q0, y2, v0); u.b.P.copy(orta); u.b.D.copy(q0).multiply(u.c2); const bu = c[I[m + 'b']]; if (bu) u.b.D.multiply(q1.setFromAxisAngle(u.kd, bu * u.q)); u.e.P.copy(v1); u.e.D.copy(u.b.D); } }
      for (const k of this.sirali) { const u = k.ust; if (u) { q1.copy(u.D).multiply(k.uq).invert(); q0.copy(k.D).multiply(k.q0); k.b.quaternion.multiplyQuaternions(q1, q0); v2.copy(k.up).sub(u.p0).applyQuaternion(u.D).add(u.P); k.b.position.copy(k.P).sub(v2).applyQuaternion(q1); } else { q1.copy(k.uq).invert(); k.b.quaternion.copy(k.D).multiply(k.q0).premultiply(q1); k.b.position.copy(k.P).sub(k.up).applyQuaternion(q1); } }
      this.kalca.copy(gv.P); this.kure.center.copy(gv.P); this.kure.radius = B * 1.05; const h = this.h; for (let i = 0; i < NK; i++) h[KA[i]] = c[i]; const t = this.tarif; if (t.yuz) t.yuz(this, h, this.zaman); if (t.ek) t.ek(this, h, dt, this.zaman);
    }
    /* dururken dönünce ayaklar yerde kaymaz: ayak bastığı yerde kalır, uzaklaşınca küçük bir adımla yetişir (iki ayak birden kalkmaz) */
    _kilit(u, dt, ac) {
      const L = u.kl || (u.kl = { x: 0, z: 0, ax: 0, az: 0, t: 1, var: false }), g = this.grup, o = this.olcek * g.scale.x, c = cos(g.rotation.y), n = sin(g.rotation.y), T = u.T, x = (T.x * c + T.z * n) * o + g.position.x, z = (-T.x * n + T.z * c) * o + g.position.z; u.kw = u.kw || 0;
      if (ac && (!L.var || Math.hypot(x - L.x, z - L.z) > .7 * this.boy)) { L.var = true; L.x = x; L.z = z; L.t = 1; } if (!ac) { L.var = false; } u.kw += ((ac ? 1 : 0) - u.kw) * (1 - Math.exp(-(ac ? 40 : 18) * dt)); if (!u.kw) return;
      const es = (u === this.uz.L ? this.uz.R : this.uz.L).kl; if (ac) { if (L.t >= 1 && Math.hypot(x - L.x, z - L.z) > .075 * this.boy && !(es && es.t < .8)) { L.t = 0; L.ax = L.x; L.az = L.z; } if (L.t < 1) { L.t = min(1, L.t + dt / .17); const e = yum(0, 1, L.t); L.x = kar(L.ax, x, e); L.z = kar(L.az, z, e); T.y += .22 * sin(PI * L.t) * u.birim * u.kw; } }
      const X = (L.x - g.position.x) / o, Z = (L.z - g.position.z) / o; T.x = kar(T.x, X * c - Z * n, u.kw); T.z = kar(T.z, X * n + Z * c, u.kw);
    }
    _carp(p, r, q) { // el başın ve gövdenin içine girmez: başta yana açılır (yüzü örtmez), gövdede dışa
      const K = this.kalip, P = this.P; let e = K.eKafa, k = P.kafa; for (let n = 0; n < 2; n++) { if (e) { v2.copy(p).sub(k.P).applyQuaternion(q2.copy(k.D).invert()).add(k.p0).sub(e.c); const a = e.r.x + r, b = e.r.y + r, c = e.r.z + r, d = Math.sqrt(v2.x * v2.x / (a * a) + v2.y * v2.y / (b * b) + v2.z * v2.z / (c * c)); if (d < 1) { if (d < .05) v2.set(0, 0, c); else if (n) { const f = Math.hypot(v2.x / a, v2.z / c) || .05, z = Math.sqrt(max(0, 1 - v2.y * v2.y / (b * b))) / f; v2.x *= z; v2.z *= z; } else { const z = v2.z / c, f = max(0, 1 - v2.y * v2.y / (b * b) - z * z); v2.x = q * a * Math.sqrt(f); } p.copy(v2.add(e.c).sub(k.p0)).applyQuaternion(k.D).add(k.P); } } e = K.eGov; k = P.gogus; } }
    /* ek kemikler (kulak, kuyruk, saç…): dinlenmeden sapma, model eksenlerinde (+pit öne, +yaw sola, +rol sağa) */
    egik(ad, yaw, pit, rol) { const b = this.kemik[ad]; if (!b) return; const d = this.kalip.din, a = d[ad], u = d[b.parent.name]; euler(q0, yaw, pit, rol); b.quaternion.copy(q0).multiply(a.q); if (u) b.quaternion.premultiply(q1.copy(u.q).invert()); }
    yay(ad, hedef, f, z, dt) { const y = this._y || (this._y = {}); return yay(y[ad] || (y[ad] = { x: hedef, v: 0 }), hedef, f, z, dt); }
    _dunya(v) { const g = this.grup, i = this.ic.scale; v.multiply(i); const c = cos(g.rotation.y), n = sin(g.rotation.y), x = v.x * c + v.z * n, z = -v.x * n + v.z * c, o = g.scale.x; return v.set(x * o + g.position.x, v.y * o + g.position.y, z * o + g.position.z); }
    elKonum(y, v) { const u = this.uz && this.uz[y]; if (!u || !u.e) return this._dunya(v.set(y === 'L' ? .3 : -.3, .5, .1)); v.copy(u.kd).multiplyScalar(u.kol * .16).applyQuaternion(u.e.D).add(u.e.P); return this._dunya(v); } // avuç
    ayakKonum(y, v) { const u = this.uz && this.uz[y]; if (!u || !u.f) return this._dunya(v.set(y === 'L' ? .1 : -.1, .05, .1)); v.set(0, -u.f.p0.y * .5, u.uc * .7).applyQuaternion(u.f.D).add(u.f.P); return this._dunya(v); } // ayak ucu/üstü
    kafaKonum(v) { const k = this.P.kafa, e = this.kalip && this.kalip.eKafa; if (!k || !e) return this._dunya(v.set(0, .8, 0)); v.copy(e.c).sub(k.p0).applyQuaternion(k.D).add(k.P); return this._dunya(v); } // başın ortası
    govdeKonum(v) { return this._dunya(v.copy(this.kalca)); }
    sil() { const i = HEPSI.indexOf(this); if (i >= 0) HEPSI.splice(i, 1); if (this.grup.parent) this.grup.parent.remove(this.grup); const s = new Set(); this.grup.traverse(o => { if (o.isSkinnedMesh) s.add(o.skeleton); }); s.forEach(x => x.dispose()); }
  }
  const FRENK = { biz: '#ff8a1e', ayi: '#12b5b0', penguen: '#ffffff', tavsan: '#ff5fa8' };
  const SAHNEK = () => window.SAHNE && SAHNE.kamera || window.MV && MV.ctx && MV.ctx.kamera;
  window.KARAKTER = { olustur: (tip, takim, o) => new Karakter(tip, takim, o), yukle, kendiU, hepsi: HEPSI, kalip: KALIP, KANAL: NK, KI, tipler: ['feza', 'piril', 'bilbo', 'baba', 'hala', 'ayi', 'penguen', 'tavsan'], get animler() { return Object.keys(HL).concat(Object.keys(YD), Object.keys(ESKI), 'uzul'); } };
})();
