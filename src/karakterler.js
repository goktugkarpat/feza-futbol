/* ── Feza Futbol: KARAKTERLER (sahibi: KARAKTER) ──
   Feza'nın Yıldızları (Feza, Pırıl, Bilbo, Baba, Hala: onaylı modeller src/karakterler_onayli.js'den, üstlerine futbol forması) +
   rakip hayvan takımları (ayi, penguen, tavsan; her biri TEK çizim çağrılı iskeletli model) + prosedürel çizgi film animasyonları.

   API
     KARAKTER.olustur(tip, takim, ops?) → k
        tip   : 'feza' | 'piril' | 'bilbo' | 'baba' | 'hala' | 'ayi' | 'penguen' | 'tavsan'
        takim : 'biz' | 'onlar' | 'kaleci' (rakip kalecisi: farklı renk forma) — 'r5' de kaleci sayılır; ops.kaleci = true da olur.
        ops   : { no: forma numarası (yalnız bizim takım), kaleci }
     k.grup                THREE.Group — oyun konumlar (k.grup.position); yönü k.bakis / k.guncelle belirler
     k.anim(ad, {hiz, yon}) ad: dur, kos, dripling, pas, sut, kafa, kaleci_bekle, kaleci_atla, sevin, uzul, dans, kupa, zipla, el
                           el (pas iste: sağ kol sallanır), pas/sut/kafa/zipla/kaleci_atla tek seferlik: bitince kendiliğinden dur/kos'a döner.
                           kaleci_atla yon: +1 = karakterin KENDİ SOLU (yerel +x), -1 = sağı. Atlayışta model kendi içinde
                           ~0,4 m yana kayar (sonunda geri döner) ve yükselir; asıl yer değiştirmeyi oyun yapar.
                           sut/pas/kafa'nın vuruş karesinde k.vurusAni(k, ad) çağrılır (sut ~0,36 sn, pas ~0,18 sn, kafa ~0,30 sn sonra).
     k.guncelle(dt, hizVektor)  hizVektor (THREE.Vector3 ya da {x,z}, m/sn, dünya). Hareket varken karakter o yöne yumuşakça döner;
                           dur/kos kendiliğinden geçer (anim 'dur' ya da 'kos' iken). hizVektor null → hız 0.
     k.bakis(aci)          yüz yönü (radyan, dünya y ekseni): 0 → +z'ye, Math.PI/2 → +x'e bakar. k.bakNokta(x, z) kolaylık.
     k.vurusAni            geri çağırım (k, ad) — isteğe bağlı
     k.boy, k.yaricap      metre
     k.ad, k.tip, k.takim, k.kaleci, k.animAd, k.animBitti (tek seferlik bitti mi)
     k.ifade(ad, sn)       'sevinc' | 'saskin' (yalnız Feza; diğerlerinde zararsız)
   KARAKTER.tipler = ['feza','piril','bilbo','baba','hala','ayi','penguen','tavsan']
   KARAKTER.takimlar = { ayi: {...}, penguen: {...}, tavsan: {...} } (renkler, arayüz için)
   Performans: hayvan = 1 çizim (+gölge); Feza 6; Pırıl 4; Bilbo ~3; Baba 5; Hala 7. Kare başına yeni nesne yok. */
'use strict';
const KARAKTER = (function () {
  const TAU = Math.PI * 2;
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sst = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const bump = (u, a, b) => (u <= a || u >= b ? 0 : Math.sin(Math.PI * (u - a) / (b - a)));
  const ease = t => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); };
  const ON = (typeof window !== 'undefined' && window.KK_ONAYLI) || null;

  // ── renkler ──
  const TURUNCU = 0xff8a1c, LACI = 0x1d2f63, BEYAZ = 0xffffff;
  const TAKIM = {
    biz: { ad: "Feza'nın Yıldızları", forma: TURUNCU, sort: LACI, serit: LACI },
    ayi: { ad: 'Ayıcıklar', forma: 0x7a4a2a, sort: 0xf3e3c0, serit: 0xf3e3c0, kaleciForma: 0x5fc0e8 },
    penguen: { ad: 'Penguenler', forma: 0x42c2f0, sort: 0x2b2f3a, serit: 0xffffff, kaleciForma: 0xffd23f },   // buz mavisi forma + siyah şort: bizim lacivertten net ayrılsın
    tavsan: { ad: 'Tavşanlar', forma: 0xff86b6, sort: 0xffffff, serit: 0xffffff, kaleciForma: 0x8fd16a },
  };

  // ── doku: forma kumaşı (turuncu, ince örgü) + lacivert kenar şeridi (üstte, v≈0,968 → Feza'nın yaka/manşet köşeleri) ──
  const DOKU = {};
  function formaDoku(renk, serit) {
    const key = renk + '_' + serit; if (DOKU[key]) return DOKU[key];
    const W = 64, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), col = new THREE.Color(renk), s = new THREE.Color(serit);
    g.fillStyle = '#' + col.getHexString(); g.fillRect(0, 0, W, H);
    g.fillStyle = '#' + s.getHexString(); g.fillRect(0, 0, W, Math.ceil(H * 0.06));   // şerit (sRGB; eskiden doğrusal değerle koyu çiziliyordu)
    const img = g.getImageData(0, 0, W, H), D = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4;
      const k = 0.95 + 0.05 * Math.sin(x * 1.6) * Math.sin(y * 1.3);
      D[o] = Math.min(255, D[o] * k); D[o + 1] = Math.min(255, D[o + 1] * k); D[o + 2] = Math.min(255, D[o + 2] * k);
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return (DOKU[key] = t);
  }
  // sırt numarası + göğüs yıldızı (tek doku: sol yarı yıldız, sağ yarı numara)
  const NO_MAT = {};
  function noMalzeme(no, renk) {
    const key = no + '_' + renk; if (NO_MAT[key]) return NO_MAT[key];
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    // yıldız (sol yarı)
    const yildiz = (cx, cy, R, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i & 1 ? r : R; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); };
    yildiz(64, 66, 62, 27); g.fillStyle = '#1d2f63'; g.fill(); yildiz(64, 66, 47, 20); g.fillStyle = '#ffe14a'; g.fill();
    // numara (sağ yarı)
    g.font = 'bold 112px Arial Rounded MT Bold, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 14; g.strokeStyle = '#ffffff'; g.strokeText(String(no), 192, 70); g.fillStyle = '#' + new THREE.Color(renk).getHexString(); g.fillText(String(no), 192, 70);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return (NO_MAT[key] = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.4, roughness: 0.8, depthWrite: true }));
  }
  // göğüste yıldız (u 0..0,5) ve sırtta numara (u 0,5..1): tek ağ, tek çizim
  function armaGeo(yG, yR, sx, nx, ny, nz, bx, by, bz, bw) {
    const g = new THREE.BufferGeometry();
    const p = [], uv = [], n = [];
    const quad = (cx, cy, cz, w, h, nzSign, u0, u1) => {
      const x0 = cx - w / 2 * nzSign, x1 = cx + w / 2 * nzSign, y0 = cy - h / 2, y1 = cy + h / 2;
      p.push(x0, y0, cz, x1, y0, cz, x1, y1, cz, x0, y0, cz, x1, y1, cz, x0, y1, cz);
      uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
      for (let i = 0; i < 6; i++) n.push(0, 0, nzSign);
    };
    quad(nx, ny, nz, sx, sx, 1, 0, 0.5);          // önde yıldız
    quad(bx, by, bz, bw, bw, -1, 0.5, 1);         // arkada numara (arkadan bakınca düz okunur)
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    return g;
  }
  function egriArma(geo, R, cz) {   // düz kareyi gövde yuvarlağına sar (x'e göre z geriye kıvrılır)
    const P = geo.attributes.position, N = geo.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i), s = Math.sign(z - cz) || 1, a = x / R;
      P.setXYZ(i, Math.sin(a) * R, P.getY(i), cz + (z - cz) + -s * (R - Math.cos(a) * R) * 0);
      const zz = z + (z > cz ? -1 : 1) * (R - Math.cos(a) * R);
      P.setZ(i, zz); N.setXYZ(i, Math.sin(a) * s, 0, Math.cos(a) * s);
    }
    return geo;
  }

  // göğüs yıldızı + sırt numarası: gövde yüzeyini ışınla bulur (bağlama pozunda), yüzeyin 1 cm önüne yerleştirir
  const _ray = new THREE.Raycaster();
  function armaTak(root, chest, no, o, zF0, zB0, renk) {
    root.updateMatrixWorld(true);
    const meshes = []; root.traverse(m => { if (m.isMesh && m.visible && m.geometry && m.geometry.attributes.position.count > 200) meshes.push(m); });
    const yuzey = (yLoc, xLoc, yon, z0) => {
      const a = chest.localToWorld(new THREE.Vector3(xLoc, yLoc, yon * 2)), b = chest.localToWorld(new THREE.Vector3(xLoc, yLoc, 0));
      _ray.set(a, b.sub(a).normalize()); _ray.far = 4;
      let h = null; try { h = _ray.intersectObjects(meshes, false)[0]; } catch (e) { /* yok */ }
      if (!h) return z0;
      const l = chest.worldToLocal(h.point.clone()); return l.z + (yon > 0 ? 0.045 : -0.028);
    };
    const zF = yuzey(o.ny, o.nx, 1, zF0), zB = yuzey(o.by, 0, -1, zB0);
    const m = new THREE.Mesh(egriArma(armaGeo(0, 0, o.sx, o.nx, o.ny, zF, 0, o.by, zB, o.bw), o.R, 0), noMalzeme(no, renk || LACI));
    m.renderOrder = 6; chest.add(m); return m;
  }

  // ── KUPA (paylaşılan) ──
  let KUPA_G = null, KUPA_M = null;
  function kupaYap() {
    if (!KUPA_G) {
      // ayaklı, iki büyük kulplu altın kupa (~0,5 m), tepesinde yıldız
      const pr = [[0, 0], [0.12, 0], [0.12, 0.035], [0.1, 0.045], [0.1, 0.07], [0.05, 0.085], [0.03, 0.14], [0.035, 0.18], [0.06, 0.2], [0.13, 0.25], [0.16, 0.33], [0.17, 0.42], [0.18, 0.45], [0.165, 0.45], [0.15, 0.36], [0, 0.32]].map(a => new THREE.Vector2(a[0], a[1]));
      const g1 = new THREE.LatheGeometry(pr, 28);
      const h1 = new THREE.TorusGeometry(0.085, 0.022, 10, 18, Math.PI * 1.25); h1.rotateZ(-Math.PI * 0.62); h1.translate(0.17, 0.34, 0);
      const h2 = h1.clone(); h2.rotateY(Math.PI);
      const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i & 1 ? 0.04 : 0.09; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      const yd = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 }); yd.translate(0, 0.55, -0.015);
      const sap = new THREE.CylinderGeometry(0.012, 0.012, 0.1, 6); sap.translate(0, 0.48, 0);
      KUPA_G = birlestirBasit([g1, h1, h2, yd, sap]);
      KUPA_M = new THREE.MeshStandardMaterial({ color: 0xffd23f, metalness: 0.55, roughness: 0.22, emissive: 0x8a5a00, emissiveIntensity: 0.55 });
      KUPA_M.onBeforeCompile = s => {   // ortam yansıması yerine ucuz parlak kenar + üstten ışıltı (altın gibi parlasın)
        s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ float r = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
          outgoingLight += vec3(1.0, 0.85, 0.4) * (pow(r, 2.0) * 0.9 + 0.35 * smoothstep(0.6, 1.0, normal.y)); }
          #include <opaque_fragment>`);
      };
      KUPA_M.customProgramCacheKey = () => 'kkKupa2';
    }
    const m = new THREE.Mesh(KUPA_G, KUPA_M); m.castShadow = true; m.visible = false; return m;
  }
  function birlestirBasit(gs) {
    let nv = 0; const ng = gs.map(g => (g.index ? g.toNonIndexed() : g)); ng.forEach(g => { nv += g.attributes.position.count; });
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3); let o = 0;
    for (const g of ng) { g.computeVertexNormals(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return out;
  }

  // ══════════════ HAYVAN MODELLERİ (tek SkinnedMesh, köşe renkleri) ══════════════
  const GS = new THREE.SphereGeometry(1, 22, 16), GSk = new THREE.SphereGeometry(1, 12, 9), GC = new THREE.CylinderGeometry(1, 1, 1, 12, 1);
  const GK = new THREE.CapsuleGeometry(1, 1, 4, 12), GT = new THREE.TorusGeometry(1, 0.22, 8, 20, Math.PI);
  let HAYVAN_MAT = null;
  function hayvanMat() {
    if (HAYVAN_MAT) return HAYVAN_MAT;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 });
    m.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
        `{ float kR = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
           outgoingLight += diffuseColor.rgb * vec3(1.0, 0.95, 0.9) * pow(kR, 2.4) * 0.45; }
         #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'kkHayvan1';
    return (HAYVAN_MAT = m);
  }
  const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
  // parça: { g: geometri, b: kemik no, p: [x,y,z] (bağlama pozunda DÜNYA), r: [x,y,z], s: [x,y,z], c: hex | (x,y,z)→Color }
  function deriBirlestir(parts) {
    let nv = 0, ni = 0;
    for (const P of parts) { nv += P.g.attributes.position.count; ni += P.g.index ? P.g.index.count : P.g.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    const nm = new THREE.Matrix3(); let vo = 0, io = 0;
    for (const P of parts) {
      const g = P.g, A = g.attributes.position, N = g.attributes.normal;
      _e.set(P.r ? P.r[0] : 0, P.r ? P.r[1] : 0, P.r ? P.r[2] : 0); _q.setFromEuler(_e);
      _s.set(P.s[0], P.s[1], P.s[2]); _v.set(P.p[0], P.p[1], P.p[2]); _m4.compose(_v, _q, _s); nm.getNormalMatrix(_m4);
      const fn = typeof P.c === 'function' ? P.c : null; if (!fn) _c.set(P.c);
      for (let i = 0; i < A.count; i++) {
        const o = vo + i; _v.fromBufferAttribute(A, i).applyMatrix4(_m4);
        pos[o * 3] = _v.x; pos[o * 3 + 1] = _v.y; pos[o * 3 + 2] = _v.z;
        const cc = fn ? fn(_v.x, _v.y, _v.z) : _c; col[o * 3] = cc.r; col[o * 3 + 1] = cc.g; col[o * 3 + 2] = cc.b;
        _v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[o * 3] = _v.x; nor[o * 3 + 1] = _v.y; nor[o * 3 + 2] = _v.z;
        si[o * 4] = P.b; sw[o * 4] = 1;
      }
      if (g.index) { const I = g.index.array; for (let i = 0; i < I.length; i++) idx[io + i] = I[i] + vo; io += I.length; }
      else { for (let i = 0; i < A.count; i++) idx[io + i] = vo + i; io += A.count; }
      vo += A.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    out.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); out.setIndex(new THREE.BufferAttribute(idx, 1));
    out.computeBoundingSphere(); return out;
  }
  // kemik sırası (Feza ile aynı adlar): 0 root 1 hips 2 chest 3 head 4 armL 5 foreL 6 armR 7 foreR 8 thighL 9 shinL 10 thighR 11 shinR 12 earL 13 earR 14 tail
  const KEMIK_AD = ['root', 'hips', 'chest', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'thighR', 'shinR', 'earL', 'earR', 'tail'];
  const KEMIK_EBE = [-1, 0, 1, 2, 2, 4, 2, 6, 1, 8, 1, 10, 3, 3, 1];
  const GEO_CACHE = {};
  function hayvanYap(tur, kaleci) {
    const T = TAKIM[tur], forma = new THREE.Color(kaleci ? T.kaleciForma : T.forma), sort = new THREE.Color(T.sort), serit = new THREE.Color(T.serit);
    const key = tur + (kaleci ? 'K' : '');
    // bağlama pozu dünya konumları
    const S = {
      ayi: { hip: 0.36, chest: 0.52, head: 0.72, hR: 0.255, hc: 0.205, ax: 0.25, ay: 0.64, kol: 0.14, lx: 0.115, bac: 0.165, govde: [0.285, 0.27, 0.255], gy: 0.5 },
      penguen: { hip: 0.3, chest: 0.5, head: 0.74, hR: 0.235, hc: 0.17, ax: 0.235, ay: 0.64, kol: 0.15, lx: 0.1, bac: 0.13, govde: [0.27, 0.36, 0.25], gy: 0.5 },
      tavsan: { hip: 0.36, chest: 0.52, head: 0.72, hR: 0.235, hc: 0.2, ax: 0.22, ay: 0.63, kol: 0.14, lx: 0.105, bac: 0.165, govde: [0.25, 0.26, 0.23], gy: 0.5 },
    }[tur];
    const W = [ // kemik dünya konumları
      [0, 0, 0], [0, S.hip, 0], [0, S.chest, 0], [0, S.head, 0],
      [S.ax, S.ay, 0], [S.ax + 0.01, S.ay - S.kol, 0], [-S.ax, S.ay, 0], [-S.ax - 0.01, S.ay - S.kol, 0],
      [S.lx, S.hip - 0.02, 0], [S.lx, S.hip - 0.02 - S.bac, 0], [-S.lx, S.hip - 0.02, 0], [-S.lx, S.hip - 0.02 - S.bac, 0],
      [0.1, S.head + S.hc + S.hR * 0.7, -0.02], [-0.1, S.head + S.hc + S.hR * 0.7, -0.02], [0, S.hip + 0.02, -0.22],
    ];
    let geo = GEO_CACHE[key];
    if (!geo) {
      const P = [], add = (g, b, p, s, c, r) => P.push({ g, b, p, s: typeof s === 'number' ? [s, s, s] : s, c, r });
      const hy = S.head + S.hc;                 // baş merkezi
      const kurk = { ayi: 0xc98b4e, penguen: 0x23252e, tavsan: 0xf7f1ea }[tur];
      const kurkA = { ayi: 0xf3d9ae, penguen: 0xffffff, tavsan: 0xffd6e4 }[tur];   // açık ton (ağız, karın, kulak içi)
      const gy = S.gy, G = S.govde;
      // kürk tonu: alt taraf biraz koyu, üst taraf biraz açık (pelüş hacmi); penguenin siyahı az değişir
      const ton = (hex, y0, y1, a) => { const cc = new THREE.Color(hex), aa = a == null ? 0.22 : a; return (x, y) => _c.copy(cc).multiplyScalar(1 - aa * 0.75 + aa * sst(y0, y1, y)); };
      const kurkT = ton(kurk, 0, S.head + S.hc + S.hR * 0.6, tur === 'penguen' ? 0.1 : 0.26);
      // gövde: üst = forma (şeritli), alt = şort; penguende beyaz karın önden görünür
      const govdeRenk = (x, y, z) => {
        if (tur === 'penguen' && z > 0.12 && y < gy + 0.2 && Math.abs(x) < 0.17 && y > 0.2 && y < gy - 0.02) return _c.set(0xffffff);
        if (y < S.hip + 0.08) return _c.copy(tur === 'penguen' ? sort : sort);
        if (Math.abs(y - (S.hip + 0.12)) < 0.018) return _c.copy(serit);
        if (tur === 'tavsan' && (Math.floor((x + 1) * 9) % 3 === 0) && z > -0.3) return _c.copy(serit).lerp(forma, 0.15);
        if (y > gy + G[1] * 0.78) return _c.copy(serit);   // yaka
        return _c.copy(forma);
      };
      add(GS, 2, [0, gy, 0], G, govdeRenk);
      add(GS, 1, [0, S.hip + 0.03, 0], [G[0] * 0.98, 0.16, G[2] * 0.98], (x, y) => (Math.abs(y - (S.hip + 0.12)) < 0.018 ? _c.copy(serit) : _c.copy(sort)));
      // göğüste arma: beyaz daire + takım renkli iç
      add(GSk, 2, [0.1, gy + 0.1, G[2] * 0.93], [0.055, 0.055, 0.02], 0xffffff);
      add(GSk, 2, [0.1, gy + 0.1, G[2] * 0.95], [0.035, 0.035, 0.02], kaleci ? T.forma : T.serit === 0xffffff ? 0xffd23f : T.sort);
      // baş
      add(GS, 3, [0, hy, 0], [S.hR * 1.04, S.hR, S.hR], tur === 'penguen' ? (x, y, z) => (z > 0.05 && y < hy + 0.05 && Math.abs(x) < 0.17 + (hy - y) * 0.4 ? _c.set(0xffffff) : _c.set(kurk)) : ton(kurk, hy - S.hR * 0.9, hy + S.hR * 0.8, 0.2));
      // ağız/burun bölgesi
      const fz = S.hR * 0.9;
      if (tur === 'ayi') { add(GS, 3, [0, hy - 0.07, fz - 0.02], [0.12, 0.085, 0.09], kurkA); add(GS, 3, [0, hy - 0.035, fz + 0.06], [0.045, 0.032, 0.03], 0x3a2418); }
      if (tur === 'tavsan') { add(GS, 3, [0.035, hy - 0.075, fz - 0.005], [0.06, 0.05, 0.05], 0xffffff); add(GS, 3, [-0.035, hy - 0.075, fz - 0.005], [0.06, 0.05, 0.05], 0xffffff); add(GS, 3, [0, hy - 0.04, fz + 0.035], [0.03, 0.022, 0.02], 0xff7fa6); add(GSk, 3, [0, hy - 0.115, fz + 0.02], [0.03, 0.03, 0.012], 0xffffff); }
      if (tur === 'penguen') { add(GS, 3, [0, hy - 0.04, fz + 0.03], [0.065, 0.032, 0.08], 0xffb21f, [0.15, 0, 0]); }
      // gözler: büyük, parlak
      for (const sd of [1, -1]) {
        const ex = sd * 0.085, ey = hy + 0.035, ez = S.hR * 0.86;
        add(GS, 3, [ex, ey, ez], [0.068, 0.078, 0.04], 0xffffff);
        add(GS, 3, [ex * 1.02, ey - 0.008, ez + 0.026], [0.047, 0.056, 0.022], { ayi: 0x6a3f1e, penguen: 0x2f4f8a, tavsan: 0x7a4a3c }[tur]);   // renkli iris halkası (canlı bakış)
        add(GS, 3, [ex * 1.02, ey - 0.008, ez + 0.032], [0.034, 0.042, 0.02], 0x14141c);
        add(GSk, 3, [ex * 1.02 + 0.014, ey + 0.016, ez + 0.05], [0.015, 0.017, 0.008], 0xffffff);
        add(GSk, 3, [ex * 1.02 - 0.012, ey - 0.026, ez + 0.048], [0.007, 0.008, 0.005], 0xffffff);   // ikinci minik parıltı
        add(GSk, 3, [sd * 0.15, hy - 0.06, S.hR * 0.72], [0.04, 0.025, 0.02], tur === 'penguen' ? 0xff9fb4 : 0xff9db0);   // yanak
      }
      // gülümseme
      add(GT, 3, [0, hy - (tur === 'ayi' ? 0.095 : tur === 'penguen' ? 0.09 : 0.1), fz + (tur === 'ayi' ? 0.06 : 0.04)], [0.03, 0.022, 0.02], 0x5a2a2a, [0, 0, Math.PI]);
      // kulaklar
      if (tur === 'ayi') for (const [b, sd] of [[12, 1], [13, -1]]) { add(GS, b, [sd * 0.17, hy + 0.17, -0.02], [0.075, 0.075, 0.045], kurk); add(GS, b, [sd * 0.17, hy + 0.17, 0.01], [0.045, 0.045, 0.03], kurkA); }
      if (tur === 'tavsan') for (const [b, sd] of [[12, 1], [13, -1]]) { add(GS, b, [sd * 0.08, hy + S.hR + 0.17, -0.02], [0.06, 0.2, 0.04], kurk, [0, 0, -sd * 0.12]); add(GS, b, [sd * 0.08, hy + S.hR + 0.17, 0.008], [0.035, 0.16, 0.03], kurkA, [0, 0, -sd * 0.12]); }
      if (tur === 'penguen') { /* kulak yok: tepe tüyü */ add(GSk, 3, [0, hy + S.hR * 0.98, 0.02], [0.03, 0.05, 0.03], 0x23252e); }
      // kollar (penguende yüzgeç)
      for (const [ua, fo, sd] of [[4, 5, 1], [6, 7, -1]]) {
        const ax = sd * S.ax;
        if (tur === 'penguen') { add(GS, ua, [ax + sd * 0.02, S.ay - 0.12, 0], [0.05, 0.17, 0.09], 0x23252e, [0, 0, sd * 0.1]); add(GSk, fo, [ax + sd * 0.03, S.ay - 0.25, 0], [0.04, 0.06, 0.07], 0x23252e); }
        else {
          add(GS, ua, [ax, S.ay - 0.02, 0], [0.085, 0.07, 0.08], forma);                       // kol ağzı (forma)
          add(GK, ua, [ax + sd * 0.005, S.ay - 0.07, 0], [0.058, 0.07, 0.058], kurkT);
          add(GK, fo, [ax + sd * 0.01, S.ay - S.kol - 0.06, 0], [0.056, 0.06, 0.056], kurkT);
          add(GS, fo, [ax + sd * 0.012, S.ay - S.kol - 0.14, 0.005], [0.06, 0.058, 0.06], kaleci ? 0xff6a2a : (tur === 'ayi' ? 0x8a5a33 : kurk));   // pati / eldiven
        }
      }
      // bacaklar: kürk + tozluk (forma rengi) + krampon
      for (const [th, sh, sd] of [[8, 9, 1], [10, 11, -1]]) {
        const lx = sd * S.lx, top = S.hip - 0.02;
        add(GK, th, [lx, top - S.bac * 0.45, 0], [0.075, S.bac * 0.35, 0.075], tur === 'penguen' ? 0x23252e : kurkT);
        if (tur !== 'penguen') add(GC, sh, [lx, top - S.bac - 0.07, 0], [0.068, 0.12, 0.068], (x, y) => (Math.abs(y - (top - S.bac - 0.03)) < 0.015 ? _c.copy(serit) : _c.copy(forma)));
        const ay = top - S.bac - (tur === 'penguen' ? 0.1 : 0.14);
        if (tur === 'penguen') add(GS, sh, [lx, Math.max(0.035, ay), 0.06], [0.08, 0.035, 0.13], 0xffa21f);
        else { add(GS, sh, [lx, 0.05, 0.035], [0.075, 0.05, 0.11], 0x23232b); add(GSk, sh, [lx, 0.075, 0.1], [0.03, 0.012, 0.025], 0xffffff); }
      }
      // kuyruk
      if (tur === 'ayi') add(GS, 14, [0, S.hip + 0.04, -0.25], 0.05, kurk);
      if (tur === 'tavsan') add(GS, 14, [0, S.hip + 0.06, -0.24], 0.075, 0xffffff);
      if (tur === 'penguen') add(GS, 14, [0, S.hip - 0.04, -0.22], [0.08, 0.03, 0.07], 0x23252e, [-0.4, 0, 0]);
      geo = GEO_CACHE[key] = deriBirlestir(P);
    }
    const root = new THREE.Group();
    const bones = KEMIK_AD.map((ad, i) => { const b = new THREE.Bone(); b.name = ad; b.rotation.order = 'YXZ'; return b; });
    bones.forEach((b, i) => { const e = KEMIK_EBE[i]; const w = W[i], pw = e >= 0 ? W[e] : [0, 0, 0]; b.position.set(w[0] - pw[0], w[1] - pw[1], w[2] - pw[2]); if (e >= 0) bones[e].add(b); });
    root.add(bones[0]); root.updateMatrixWorld(true);
    const skel = new THREE.Skeleton(bones);
    const mesh = new THREE.SkinnedMesh(geo, hayvanMat()); mesh.bind(skel); mesh.castShadow = true; mesh.frustumCulled = false; root.add(mesh);
    const B = {}; KEMIK_AD.forEach((a, i) => { B[a] = bones[i]; });
    return { root, B, boy: S.head + S.hc + S.hR + (tur === 'tavsan' ? 0.25 : 0), tur };
  }

  // ══════════════ BİZİM TAKIM (onaylı modeller + forma) ══════════════
  function fezaYap(no) {
    const H = ON.FEZA.create();
    const root = H.root;
    const B = H.bones;
    // forma: tişört dokusu → turuncu forma (lacivert yaka/manşet); eşofman → lacivert şort + turuncu tozluk; ayakkabı → krampon
    root.traverse(o => {
      if (!o.isSkinnedMesh) return;
      const m = o.material;
      if (m && m.map && m.map.image && m.map.image.width === 128) {   // tişört (çizgili doku 128×448)
        m.map = formaDoku(TURUNCU, BEYAZ); m.needsUpdate = true; if (m.normalScale) m.normalScale.set(0.3, 0.3);   // Feza: en parlak — beyaz yaka/kol
      }
    });
    const metas = [];
    root.traverse(o => { if (o.isSkinnedMesh) metas.push(o); });
    // metas: [skin, cloth, pants, shoe]
    const pants = metas[2], shoe = metas[3];
    if (pants && !pants.geometry.userData.kkForma) {
      const P = pants.geometry.attributes.position, C = pants.geometry.attributes.color, a = new THREE.Color(LACI), t = new THREE.Color(TURUNCU), w = new THREE.Color(0xffffff);
      for (let i = 0; i < P.count; i++) {
        const y = P.getY(i);
        const c = y > 0.31 ? a : (y > 0.295 ? w : t);
        C.setXYZ(i, c.r, c.g, c.b);
      }
      C.needsUpdate = true; pants.geometry.userData.kkForma = true;
    }
    if (shoe && !shoe.geometry.userData.kkForma) {
      const P = shoe.geometry.attributes.position, C = shoe.geometry.attributes.color, t = new THREE.Color(TURUNCU), k = new THREE.Color(0x24262e), w = new THREE.Color(0xffffff);
      for (let i = 0; i < P.count; i++) {
        const y = P.getY(i), z = P.getZ(i);
        const c = y > 0.085 ? t : (y < 0.02 ? w : k);
        C.setXYZ(i, c.r, c.g, c.b);
      }
      C.needsUpdate = true; shoe.geometry.userData.kkForma = true;
    }
    // göğüs etiketi yerine yıldız, sırtta numara
    const arma = armaTak(root, B.chest, no, { sx: 0.13, nx: -0.07, ny: 0.085, by: 0.03, bw: 0.17, R: 0.16 }, 0.15, -0.16);
    // kaptan bandı: sol kolda parlak sarı halka (yalnız Feza'da)
    const bant = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.02, 8, 20), new THREE.MeshStandardMaterial({ color: 0xffe23a, emissive: 0x6a5200, roughness: 0.45 }));
    bant.rotation.x = Math.PI / 2; bant.scale.set(1, 1, 1.5); bant.position.set(0.004, -0.1, 0); bant.castShadow = true; B.armL.add(bant);
    B.chest.children.forEach(c => { if (c.isMesh && c !== arma && c.geometry && c.position.z > 0.12 && c.position.x > 0.05) c.visible = false; });   // eski küçük etiket
    return { H, root, B, boy: 1.15 };
  }
  function babaYap(no) {
    const m = ON.BABA.model();
    const root = m.root;
    // renkleri futbola çevir: ekoseli gömlek → turuncu forma, yelek → lacivert, pantolon → lacivert, bot → siyah krampon
    const DEG = [[0x6c6e3d, LACI], [0x56582f, LACI], [0xa69872, LACI], [0x8b7e5a, 0x172650], [0x6e4a2f, 0x24262e], [0x3b2d22, 0xffffff], [0x5c3d29, 0x24262e], [0x3a4150, LACI]];
    const cA = new THREE.Color(), cB = new THREE.Color();
    root.traverse(o => {
      if (!o.isMesh) return;
      const mt = o.material;
      if (mt && mt.map && mt.map.image) { mt.map = formaDoku(LACI, LACI); mt.needsUpdate = true; }   // Baba: düz lacivert forma
      const C = o.geometry.attributes.color; if (!C || o.geometry.userData.kkForma) return;
      const PP = o.geometry.attributes.position;
      if (mt && mt.map) { for (let i = 0; i < C.count; i++) C.setXYZ(i, 1, 1, 1); }   // eski ekose izleri yok: doku düz lacivert
      for (let i = 0; i < C.count; i++) {
        if (o.isSkinnedMesh && PP.getY(i) > 1.6) continue;   // baş/sakal: onaylı renkler aynen
        cA.setRGB(C.getX(i), C.getY(i), C.getZ(i));
        let en = 0.12, hedef = -1;   // en yakın renk (sıra değil)
        for (const [a, b] of DEG) { cB.set(a); const d = Math.abs(cA.r - cB.r) + Math.abs(cA.g - cB.g) + Math.abs(cA.b - cB.b); if (d < en) { en = d; hedef = b; } }
        if (hedef >= 0) { cB.set(hedef); C.setXYZ(i, cB.r, cB.g, cB.b); }
      }
      // futbol: gövde turuncu forma, bel–diz arası lacivert şort, dizden aşağı turuncu tozluk (beyaz şeritli), siyah krampon
      if (o.isSkinnedMesh) {
        const P = o.geometry.attributes.position, ka = new THREE.Color(0x24262e), la = new THREE.Color(LACI), la2 = new THREE.Color(0x172650), tu = new THREE.Color(TURUNCU), be = new THREE.Color(0xffffff);
        for (let i = 0; i < C.count; i++) {
          cA.setRGB(C.getX(i), C.getY(i), C.getZ(i));
          const lac = (Math.abs(cA.r - la.r) + Math.abs(cA.g - la.g) + Math.abs(cA.b - la.b) < 0.08) || (Math.abs(cA.r - la2.r) + Math.abs(cA.g - la2.g) + Math.abs(cA.b - la2.b) < 0.08);
          const y = P.getY(i), x = P.getX(i);
          if (!lac && !(y > 0.6 && y < 1.08 && Math.abs(x) < 0.3 && !(mt && mt.map))) continue;   // bel/kemer bölgesi de şort
          const c = y > 0.485 ? la : y > 0.13 ? tu : ka;
          C.setXYZ(i, c.r, c.g, c.b);
        }
      }
      if (mt && mt.map) { mt.normalMap = null; mt.needsUpdate = true; }
      C.needsUpdate = true; o.geometry.userData.kkForma = true;
    });
    // çimden yansıyan yeşil ışık aşağı bakan sakalı yeşile boyuyordu: yeşil, kırmızı/maviden baskın olamaz (ten, forma etkilenmez)
    root.traverse(o => {
      if (!o.isSkinnedMesh || !o.material || o.material.userData.kkYesil) return;
      const mt = o.material, once = mt.onBeforeCompile, anahtar = mt.customProgramCacheKey ? mt.customProgramCacheKey() : '';
      mt.onBeforeCompile = (sh, r) => { if (once) once.call(mt, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight.g = min(outgoingLight.g, max(outgoingLight.r, outgoingLight.b));\n#include <opaque_fragment>'); };
      mt.customProgramCacheKey = () => anahtar + '|kkYesil'; mt.userData.kkYesil = true; mt.needsUpdate = true;
    });
    const B = {}, ad = n => root.getObjectByName(n);
    B.hips = ad('father hips'); B.chest = ad('father chest'); B.head = ad('father head'); B.waist = ad('father waist');
    B.armL = ad('father upper arm 1'); B.foreL = ad('father forearm 1'); B.armR = ad('father upper arm -1'); B.foreR = ad('father forearm -1');
    B.thighL = ad('father thigh 1'); B.shinL = ad('father shin 1'); B.thighR = ad('father thigh -1'); B.shinR = ad('father shin -1');
    if (B.chest) armaTak(root, B.chest, no, { sx: 0.16, nx: -0.1, ny: 0.26, by: 0.16, bw: 0.26, R: 0.22 }, 0.2, -0.2, TURUNCU);
    // tozluk ağzı (net şort–tozluk ayrımı) beyaz halka; kol ağzında ince turuncu şerit
    halka(B.shinL, 0.06, 0.108, 0.026, BEYAZ); halka(B.shinR, 0.06, 0.108, 0.026, BEYAZ);
    halka(B.armL, -0.27, 0.086, 0.014, TURUNCU); halka(B.armR, -0.27, 0.086, 0.014, TURUNCU);
    root.scale.setScalar(0.82);
    return { M: m, root, B, boy: 1.85 * 0.82 };
  }
  const HALKA_M = {};
  function halka(kemik, y, r, t, renk) {   // kemiğe yatay ince halka (şerit)
    if (!kemik) return null;
    const m = HALKA_M[renk] || (HALKA_M[renk] = new THREE.MeshStandardMaterial({ color: renk, roughness: 0.6 }));
    const h = new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, 24), m); h.rotation.x = Math.PI / 2; h.position.y = y; h.castShadow = false; kemik.add(h); return h;
  }
  let HALA_K = null;
  function halaYap(no) {
    const v = ON.HALA.vitrin();
    const root = v.root, S = ON.HALA._S, B = S.B;
    root.traverse(o => {
      if (!o.isSkinnedMesh) return;
      const mt = o.material;
      if (mt && mt.map && mt.map.image && !mt.userData.kkForma) { mt.map = formaDoku(LACI, LACI); mt.color && mt.color.set(0xffffff); mt.vertexColors = false; mt.userData.kkForma = true; mt.needsUpdate = true; }
    });
    const sks = []; root.traverse(o => { if (o.isSkinnedMesh) sks.push(o); });
    // sks: [skin, coat, knit, apron] → önlük yok, tayt lacivert
    if (sks[3]) sks[3].visible = false;
    if (sks[1] && sks[1].material) { sks[1].material.normalMap = null; sks[1].material.needsUpdate = true; }   // örgü dokusu yok: düz forma
    // tayt + terlik → lacivert şort, beyaz şerit, turuncu tozluk, siyah krampon (yükseklikle)
    if (sks[2] && sks[2].geometry.attributes.color && !sks[2].geometry.userData.kkForma) {
      const g = sks[2].geometry, P = g.attributes.position, Cc = g.attributes.color, la = new THREE.Color(LACI), tu = new THREE.Color(TURUNCU), be = new THREE.Color(0xffffff), si = new THREE.Color(0x24262e);
      for (let i = 0; i < P.count; i++) { const y = P.getY(i), c = y > 0.45 ? la : y > 0.11 ? tu : si; Cc.setXYZ(i, c.r, c.g, c.b); }
      Cc.needsUpdate = true; g.userData.kkForma = true; sks[2].material.color.set(0xffffff); sks[2].material.normalMap = null; sks[2].material.needsUpdate = true;
    }
    armaTak(root, B.chest, no, { sx: 0.12, nx: -0.08, ny: 0.11, by: 0.1, bw: 0.2, R: 0.19 }, 0.17, -0.17, TURUNCU);
    halka(B.foreL, -0.2, 0.05, 0.01, TURUNCU); halka(B.foreR, -0.2, 0.05, 0.01, TURUNCU);   // kol ağzı şeridi
    halka(B.thighL, -0.34, 0.07, 0.02, BEYAZ); halka(B.thighR, -0.34, 0.07, 0.02, BEYAZ);   // tozluk ağzı
    return { V: v, root, B, boy: 1.6 * 1.06 };
  }
  function bilboYap() {
    const m = ON.BILBO.create();
    try { m.setAccessory('bandana'); } catch (e) { /* yoksa olmaz */ }
    m.root.scale.setScalar(0.72);
    // kaleci eldivenleri: ön patilere turuncu yuvarlak eldiven
    const eld = new THREE.MeshStandardMaterial({ color: TURUNCU, roughness: 0.6 });
    const eg = new THREE.SphereGeometry(0.11, 14, 10);
    m.root.traverse(o => { if (o.isBone && o.name === 'paw' && o.parent && o.parent.parent && /fore/.test(o.parent.parent.name)) { const g = new THREE.Mesh(eg, eld); g.scale.set(1.05, 0.7, 1.2); g.position.set(0, 0.02, 0.04); g.castShadow = true; o.add(g); } });
    return { M: m, root: m.root, boy: 0.95 };
  }
  function pirilYap(no) {
    const m = ON.PIRIL.create();
    // küçük forma: gövdeye turuncu yelek (yarım küre kabuk) + göğüste yıldız; kanatlar serbest
    const body = m.root.getObjectByName('body');
    if (body) {
      const yelek = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12, 0, TAU, Math.PI * 0.18, Math.PI * 0.5), new THREE.MeshStandardMaterial({ map: formaDoku(TURUNCU, LACI), roughness: 0.85, side: THREE.DoubleSide }));
      yelek.scale.set(0.2, 0.2, 0.19); yelek.position.set(0, -0.02, 0.02); yelek.castShadow = true; body.add(yelek);
      const ar = new THREE.Mesh(armaGeo(0, 0, 0.09, 0, 0.05, 0.205, 0, 0.04, -0.17, 0.11), noMalzeme(no, LACI)); ar.renderOrder = 6; body.add(ar);
    }
    return { M: m, root: m.root, boy: 1.1 };
  }

  // ══════════════ POZ KANALLARI + ANİMASYON ══════════════
  const CH = ['bX', 'bY', 'bZ', 'bRX', 'bRY', 'bRZ', 'hRX', 'hRY', 'hRZ', 'cRX', 'cRY', 'cRZ', 'kRX', 'kRY', 'kRZ',
    'aLX', 'aLY', 'aLZ', 'fL', 'aRX', 'aRY', 'aRZ', 'fR', 'tLX', 'tLZ', 'sL', 'tRX', 'tRZ', 'sR', 'sq', 'mutlu', 'kanat', 'kol'];
  const C = {}; CH.forEach((n, i) => { C[n] = i; }); const NCH = CH.length;
  const REST = new Float32Array(NCH);
  REST[C.aLZ] = 0.14; REST[C.aRZ] = -0.14; REST[C.fL] = -0.25; REST[C.fR] = -0.25; REST[C.sL] = 0.04; REST[C.sR] = 0.04;
  const KOL_UZA = { feza: 0.95, ayi: 0.7, tavsan: 0.6, penguen: 0.6, hala: 0.15 };   // kupa pozunda kol uzaması
  const TEK = { el: 0.9, pas: 0.55, sut: 0.85, kafa: 0.75, zipla: 0.65, kaleci_atla: 1.05, kurtar: 1.6, kapaklan: 1.7, karsila: 0.55, kay: 0.6 };
  const VURUS = { pas: 0.34, sut: 0.43, kafa: 0.42, karsila: 0.4 };
  const HIZLI = { ucarak_kurtar: 1, havada_tut: 1, yumrukla: 1, ucan_kafa: 1, kafa_zipla: 1 };   // anim_ek: tepki hızlı (yumuşak geçiş yok)
  // vuruş animasyonu nereden başlasın (süre oranı). Oyun topu animasyonun İLK karesinde fırlatır: bacak o anda öne savruluyor olmalı
  // (eskiden 0,44/0,48 → top giderken bacak hâlâ geride kurulu duruyordu, "ayak topa değmedi" görünüyordu)
  const BAS_U = { sut: 0.54, pas: 0.64, kafa: 0.3 };

  // ek animasyon kancaları: src/anim_ek.js KARAKTER.ekAnim(ad, sure, pozFn, bilboFn) ile doldurur
  const EK_POZ = {}, EK_BILBO = {};
  // koşu pozu (poz'un dışında: her karede yeni işlev nesnesi oluşmasın)
  function kosPoz(k, Q, v, kisa) {
    const tur = k.tip;
    {
      // adım: hıza bağlı (ayak kaymasın): tam döngü uzunluğu ~ boy × 0,8
      const A = cl(v / 4.5, 0.25, 1.15), sw = Math.sin(k.faz), cs = Math.cos(k.faz);
      if (tur === 'penguen') {          // paytak
        Q[C.bRZ] = 0.28 * A * sw; Q[C.tLX] = -0.35 * A * sw; Q[C.tRX] = 0.35 * A * sw; Q[C.bY] = 0.035 * Math.abs(cs);
        Q[C.aLZ] = 0.7 + 0.35 * Math.sin(k.faz * 2); Q[C.aRZ] = -0.7 - 0.35 * Math.sin(k.faz * 2); Q[C.bRX] = 0.14 * A; Q[C.kRZ] = -0.12 * sw; Q[C.sq] = 0.04 * Math.cos(k.faz * 2);
        Q[C.bRY] = 0.12 * A * sw; Q[C.aLX] = -0.25 * A; Q[C.aRX] = -0.25 * A; Q[C.kRX] = -0.08 * A;   // her adımda gövde yana döner, yüzgeçler biraz geride (kayar gibi), baş dik
        Q[C.sL] = 0.25 * A * Math.max(0, -sw); Q[C.sR] = 0.25 * A * Math.max(0, sw);   // kalkan ayak hafif bükülür (minik adım)
        return;
      }
      if (tur === 'tavsan') {           // zıplayarak
        const h = Math.max(0, Math.sin(k.faz)); Q[C.bY] = 0.24 * A * h; Q[C.sq] = 0.12 * Math.cos(k.faz) * A - 0.05 * (1 - h);
        Q[C.tLX] = Q[C.tRX] = -0.5 * A * Math.cos(k.faz); Q[C.sL] = Q[C.sR] = 0.5 + 0.5 * (1 - h); Q[C.bRX] = 0.15 + 0.15 * Math.cos(k.faz);
        Q[C.aLX] = Q[C.aRX] = -0.7 * A * h; Q[C.fL] = Q[C.fR] = -0.9;
        Q[C.bRX] += -0.12 * A * Math.sin(k.faz + 0.6); Q[C.kRX] = 0.12 * A * Math.cos(k.faz);   // havada gövde öne-arkaya salınır, baş geç takip eder (yaylı)
        Q[C.aLZ] = 0.14 + 0.35 * A * h; Q[C.aRZ] = -0.14 - 0.35 * A * h; return;
      }
      const L = kisa ? 0.6 : 1, ayi = tur === 'ayi', sw2 = Math.sin(k.faz * 2);
      // ayak yere basarken (bacak altta) diz hafif bükülür (yük alır), arkaya giden bacak dizden kıvrılır, öne gelirken açılır
      Q[C.tLX] = -0.85 * A * L * sw; Q[C.tRX] = 0.85 * A * L * sw;
      Q[C.sL] = 0.18 + 1.1 * A * Math.max(0, Math.sin(k.faz + 1.6)) + 0.12 * A * Math.max(0, -Math.sin(k.faz + 0.2)); Q[C.sR] = 0.18 + 1.1 * A * Math.max(0, Math.sin(k.faz + 1.6 + Math.PI)) + 0.12 * A * Math.max(0, Math.sin(k.faz + 0.2));
      Q[C.aLX] = (ayi ? 0.75 : 0.9) * A * sw; Q[C.aRX] = -(ayi ? 0.75 : 0.9) * A * sw; Q[C.fL] = -1.2 * Math.min(1, A + 0.3) - 0.2 * A * Math.max(0, -sw); Q[C.fR] = -1.2 * Math.min(1, A + 0.3) - 0.2 * A * Math.max(0, sw);   // dirsek öne gelirken bükülür (kol pompalar)
      Q[C.aLZ] = ayi ? 0.42 : 0.25; Q[C.aRZ] = ayi ? -0.42 : -0.25;
      // koşu: en yüksek nokta iki ayak havadayken (bacaklar açık), en alçak basışta; yavaşta yürüyüş gibi yumuşak
      Q[C.bY] = (ayi ? 0.075 : 0.06) * A * (A > 0.55 ? Math.abs(sw) : Math.abs(Math.cos(k.faz))) - 0.012 - (ayi ? 0.02 * A : 0);
      Q[C.bRX] = (kisa ? 0.3 : 0.2) * A + 0.03 * A * sw2; Q[C.cRY] = (ayi ? 0.32 : 0.25) * A * sw; Q[C.hRY] = -0.14 * A * sw; Q[C.kRY] = -0.15 * A * sw;
      Q[C.cRX] = -0.04 * A * sw2;   // göğüs nefesle hafif açılır
      Q[C.bRZ] = (ayi ? 0.14 : 0.04) * A * sw; Q[C.sq] = (ayi ? 0.08 : 0.05) * A * Math.cos(k.faz * 2);   // ayıcık: ağır, tombul paytak adım (yana yalpalar, basınca ezilir)
      if (ayi) Q[C.hRZ] = 0.1 * A * sw;
      if (tur === 'hala' || tur === 'baba') {   // uzun kollu büyükler: kol öne savrulunca el göğüs hizasında kalsın (öne uzatılmış gibi durmasın)
        Q[C.aLX] *= 0.65; Q[C.aRX] *= 0.65; Q[C.fL] = -0.95 - 0.25 * A * Math.max(0, -sw); Q[C.fR] = -0.95 - 0.25 * A * Math.max(0, sw);
      }
      if (kisa) {   // dripling: gövde öne eğik, topa bakar, kollar dengede (yanlara açık), sağ ayakla küçük dokunuşlar
        Q[C.kRX] = 0.2; Q[C.bRX] = 0.24 * Math.max(0.6, A); Q[C.tRX] -= 0.25 * Math.max(0, Math.sin(k.faz));
        Q[C.aLZ] = 0.55 + 0.08 * cs; Q[C.aRZ] = -0.55 + 0.08 * cs; Q[C.aLX] = 0.45 * A * sw; Q[C.aRX] = -0.45 * A * sw; Q[C.fL] = Q[C.fR] = -0.7;
      } else Q[C.kRX] = 0.06 * A * Math.cos(k.faz * 2);   // koşarken baş hafifçe sallanır (neşeli)
    }
  }
  function poz(k, Q, dt) {
    const t = k.at, a = k.animAd, o = k.ops, tur = k.tip;
    Q.set(REST);
    const nefes = Math.sin(k.zaman * 2.4);
    const hayvan = tur === 'ayi' || tur === 'penguen' || tur === 'tavsan';
    switch (a) {
      case 'kos': case 'dripling': {
        if (k.hiz < 0.15 && a === 'kos') { Q[C.bY] = 0.008 * nefes; break; }
        kosPoz(k, Q, Math.max(k.hiz, a === 'dripling' ? 1.5 : 0), a === 'dripling'); break;
      }
      case 'dur': default: {
        // neşeli bekleyiş: ayak ucunda hafif hoplama (çok az; okunur), kollar hafif sallanır
        const hop = Math.max(0, Math.sin(k.zaman * 4.4 + k.tohum)), hop2 = hop * hop;
        Q[C.bY] = 0.012 * nefes + (tur === 'bilbo' || tur === 'piril' ? 0 : 0.022 * hop2); Q[C.cRX] = 0.03 * nefes; Q[C.aLZ] += 0.04 * nefes + 0.05 * hop2; Q[C.aRZ] -= 0.04 * nefes + 0.05 * hop2; Q[C.sq] = 0.015 * nefes + 0.025 * hop2;
        Q[C.kRY] = 0.25 * Math.sin(k.zaman * 0.6 + k.tohum) * Math.max(0, Math.sin(k.zaman * 0.3 + k.tohum)); Q[C.kRZ] = 0.06 * Math.sin(k.zaman * 0.9 + k.tohum);
        if (a !== 'dur') { if (tur === 'penguen') { Q[C.aLZ] = 0.3 + 0.05 * nefes; Q[C.aRZ] = -0.3 - 0.05 * nefes; } }   // bilinmeyen ad (ek animasyonlar): eski yalın bekleyiş
        else if (tur === 'penguen') { Q[C.aLZ] = 0.3 + 0.05 * nefes + 0.12 * hop2; Q[C.aRZ] = -0.3 - 0.05 * nefes - 0.12 * hop2; Q[C.bRZ] = 0.07 * Math.sin(k.zaman * 2.6 + k.tohum); Q[C.kRZ] -= 0.05 * Math.sin(k.zaman * 2.6 + k.tohum); }   // penguen: yerinde paytak sallanır, yüzgeçler minik çırpar
        else if (tur === 'tavsan') { Q[C.bY] += 0.025 * hop2; Q[C.sq] += 0.02 * hop2 - 0.02 * (1 - hop); Q[C.kRX] += 0.05 * hop2; }   // tavşan: daha yaylı sekme
        else if (tur === 'ayi') { Q[C.bY] -= 0.012 * hop2; Q[C.sq] += 0.02 * nefes; Q[C.hRZ] = 0.05 * Math.sin(k.zaman * 1.5 + k.tohum); }   // ayıcık: ağır, göbeği nefesle şişer, kalçasını hafif sallar
        break;
      }
      case 'pas': {
        const u = t / TEK.pas;
        const kur = sst(0, 0.55, u) * (1 - sst(0.55, 0.75, u)), vur = sst(0.55, 0.75, u) * (1 - sst(0.85, 1, u));
        Q[C.tRX] = 0.7 * kur - 0.75 * vur; Q[C.sR] = 0.9 * kur + 0.1; Q[C.tLX] = -0.1 * kur; Q[C.sL] = 0.25;
        Q[C.cRY] = 0.35 * kur - 0.3 * vur; Q[C.bRY] = -0.25 * kur + 0.15 * vur; Q[C.aLZ] = 0.6 * kur + 0.4 * vur + 0.2; Q[C.aRZ] = -0.5 * kur - 0.2; Q[C.aRX] = -0.4 * vur;
        Q[C.bY] = -0.03 * kur + 0.035 * bump(u, 0.62, 0.95); Q[C.kRX] = 0.2; Q[C.sq] = -0.04 * kur + 0.04 * vur;
        Q[C.tRZ] = 0.3 * vur; Q[C.aRZ] -= 0.25 * vur; Q[C.mutlu] = 0.6 * vur; Q[C.bZ] = 0.09 * vur;   // iç ayakla süpürür gibi: ayak içeri doğru takip eder
        Q[C.kRY] = -0.25 * vur;   // baş topun gittiği yöne döner (pası gözüyle izler)
        if (hayvan) { Q[C.tRX] *= 1.2; Q[C.bRY] *= 1.4; if (tur === 'penguen') { Q[C.aLZ] = 0.5 + 0.6 * vur; Q[C.aRZ] = -0.5 - 0.4 * kur; } }
        if (k.kaleci && tur !== 'bilbo') {   // kaleci topu elle atar: iki kol geride toplar, sol ayakla öne adım, kollar öne-yukarı savrulur, gövde öne eğilip takip eder
          const geri = sst(0, 0.5, u) * (1 - sst(0.5, 0.64, u)), at = sst(0.5, 0.66, u) * (1 - sst(0.86, 1, u));
          Q[C.aLX] = Q[C.aRX] = 0.9 * geri - 1.7 * at; Q[C.aLZ] = 0.2 + 0.15 * geri; Q[C.aRZ] = -0.2 - 0.15 * geri; Q[C.fL] = Q[C.fR] = -0.3 - 0.4 * geri;
          Q[C.aLY] = Q[C.aRY] = 0; Q[C.tLX] = -0.55 * at - 0.15 * geri; Q[C.sL] = 0.35 * at + 0.2; Q[C.tRX] = 0.35 * at + 0.1 * geri; Q[C.sR] = 0.4 * at + 0.15; Q[C.tRZ] = 0;
          Q[C.bRX] = -0.12 * geri + 0.32 * at; Q[C.bRY] = 0; Q[C.cRY] = 0; Q[C.cRX] = 0.1 * at; Q[C.kRX] = -0.1 * at; Q[C.kRY] = 0;
          Q[C.bY] = -0.05 * geri - 0.05 * at; Q[C.sq] = -0.04 * geri + 0.03 * at; Q[C.mutlu] = at;
        }
        break;
      }
      case 'sut': {
        const u = t / TEK.sut;
        const kur = sst(0.0, 0.48, u) * (1 - sst(0.48, 0.58, u)), vur = sst(0.48, 0.6, u) * (1 - sst(0.8, 1, u));
        const tak = bump(u, 0.56, 0.92);   // takip: bacak yukarıda kalır, destek ayağıyla küçük sekme
        Q[C.tRX] = 1.25 * kur - 1.55 * vur - 0.35 * tak; Q[C.sR] = 1.6 * kur + 0.05 * vur + 0.05; Q[C.tLX] = -0.15 * kur + 0.15 * vur; Q[C.sL] = 0.35 * kur + 0.15 + 0.25 * tak;
        Q[C.bRX] = -0.2 * kur + 0.15 * vur; Q[C.cRY] = 0.5 * kur - 0.45 * vur; Q[C.bRY] = -0.3 * kur + 0.25 * vur;
        Q[C.aLZ] = 1.25 * kur + 0.8 * vur + 0.1; Q[C.aRZ] = -1.0 * kur - 0.6 * vur; Q[C.aLX] = -0.6 * kur; Q[C.aRX] = 0.5 * kur - 0.6 * vur;
        Q[C.bY] = -0.05 * kur + 0.09 * bump(u, 0.55, 0.85); Q[C.kRX] = 0.25 * kur - 0.1 * vur; Q[C.sq] = -0.08 * kur + 0.1 * vur;
        Q[C.mutlu] = vur; Q[C.bZ] = 0.17 * vur;   // vuruşta gövde topa doğru küçük bir adım atar (ayak topa yetişsin)
        if (hayvan) {   // kısa bacaklı hayvanlar: hareket daha abartılı — bacak daha çok savrulur, takipte gövde geriye yaslanır, destek ayağında minik sekme
          Q[C.tRX] *= 1.25; Q[C.bRX] -= 0.18 * tak; Q[C.bY] += 0.05 * tak; Q[C.kRX] -= 0.12 * tak; Q[C.aLX] -= 0.5 * tak; Q[C.aRX] += 0.4 * tak;
          if (tur === 'penguen') { Q[C.aLZ] = 0.4 + 1.0 * vur; Q[C.aRZ] = -0.4 - 1.0 * vur; Q[C.bRZ] = 0.15 * tak * Math.sin(t * 18); }   // penguen: vuruştan sonra yalpalar
          else if (tur === 'ayi') { Q[C.cRY] *= 1.35; Q[C.bRY] *= 1.3; Q[C.sq] += -0.05 * kur + 0.06 * vur; Q[C.bY] -= 0.03 * kur; }   // ayıcık: güçlü — gövdeyi iyice burup çöker, vuruşta açılır
          else if (tur === 'tavsan') { Q[C.bY] += 0.1 * bump(u, 0.5, 0.9); Q[C.tLX] -= 0.3 * tak; Q[C.sL] += 0.4 * tak; }   // tavşan: vurunca iki ayağı yerden kesilir (zıplar)
        }
        break;
      }
      case 'kafa': {
        const u = t / TEK.kafa, h = bump(u, 0.12, 0.85);
        const geri = sst(0.1, 0.38, u) * (1 - sst(0.38, 0.5, u)), ileri = sst(0.4, 0.52, u) * (1 - sst(0.75, 1, u));
        Q[C.bY] = 0.5 * h - 0.08 * bump(u, 0, 0.14) - 0.06 * bump(u, 0.85, 1); Q[C.sq] = 0.1 * bump(u, 0.12, 0.35) - 0.12 * bump(u, 0, 0.12) - 0.1 * bump(u, 0.86, 1);
        Q[C.kRX] = -0.55 * geri + 0.5 * ileri; Q[C.cRX] = -0.3 * geri + 0.28 * ileri; Q[C.bRX] = -0.12 * geri + 0.1 * ileri;
        Q[C.aLX] = 0.6 * h; Q[C.aRX] = 0.6 * h; Q[C.aLZ] = 0.6 * h + 0.15; Q[C.aRZ] = -0.6 * h - 0.15; Q[C.tLX] = -0.3 * h; Q[C.sL] = 0.9 * h + 0.05; Q[C.tRX] = 0.2 * h; Q[C.sR] = 0.6 * h;
        Q[C.mutlu] = ileri; Q[C.kanat] = h; break;
      }
      case 'kaleci_bekle': {
        // hazır duruş: dizler bükük, ağırlık ayak ucunda, eller önde açık (avuçlar topa dönük); yana kayarken adım adım yan adım (ayaklar açılıp kapanır)
        const s = Math.sin(k.zaman * 3.2), lat = k._lat || 0, la = cl(Math.abs(lat) / 1.2, 0, 1), sy = lat >= 0 ? 1 : -1;
        const ad = Math.sin(k._shf || 0), hop = Math.abs(Math.cos(k._shf || 0));
        const zipz = Math.max(0, Math.sin(k.zaman * 7.5 + k.tohum)) ** 2 * (1 - la);   // yerinde dururken ayak ucunda minik sekmeler
        Q[C.bY] = -0.09 + 0.015 * zipz + 0.05 * la * hop; Q[C.bX] = 0.04 * s * (1 - la); Q[C.bRZ] = -0.05 * s * (1 - la) - 0.1 * sy * la;
        Q[C.tLX] = -0.55; Q[C.tRX] = -0.55; Q[C.sL] = 1.05; Q[C.sR] = 1.05;
        Q[C.tLZ] = 0.2 + 0.2 * la * ad; Q[C.tRZ] = -0.2 - 0.2 * la * ad; Q[C.bRX] = 0.32; Q[C.kRX] = -0.3; Q[C.kRZ] = 0.1 * sy * la;
        Q[C.aLX] = -0.95 + 0.05 * s; Q[C.aRX] = -0.95 - 0.05 * s; Q[C.aLZ] = 0.8 + 0.12 * la * (sy > 0 ? 1 : -0.4); Q[C.aRZ] = -0.8 - 0.12 * la * (sy < 0 ? 1 : -0.4); Q[C.fL] = -0.55; Q[C.fR] = -0.55;
        Q[C.aLY] = -0.25; Q[C.aRY] = 0.25; Q[C.sq] = -0.03 - 0.02 * la * hop;
        { // top yaklaşınca "hazır ol": sekmeyi bırakır, biraz daha çöker, ayaklar açılır, eller yana açılır, baş öne (şuttan önce yerleşme)
          const FT = typeof FUTBOL !== 'undefined' && FUTBOL.top; let hz = 0;
          if (FT) { const dd = Math.hypot(FT.x - k.grup.position.x, FT.z - k.grup.position.z); hz = 1 - sst(4.5, 10, dd); }
          k._hazir = (k._hazir || 0) + (hz - (k._hazir || 0)) * (1 - Math.exp(-4 * (k._kdt || 0.016)));
          const hs = k._hazir * (1 - la);
          Q[C.bY] += -0.045 * hs - 0.015 * zipz * hs; Q[C.tLZ] += 0.1 * hs; Q[C.tRZ] -= 0.1 * hs; Q[C.sL] += 0.2 * hs; Q[C.sR] += 0.2 * hs; Q[C.tLX] -= 0.12 * hs; Q[C.tRX] -= 0.12 * hs;
          Q[C.aLZ] += 0.25 * hs; Q[C.aRZ] -= 0.25 * hs; Q[C.fL] += 0.25 * hs; Q[C.fR] += 0.25 * hs; Q[C.kRX] += 0.15 * hs; Q[C.bRX] += 0.08 * hs; Q[C.bX] *= 1 - hs;
        }
        if (tur === 'penguen') { Q[C.aLZ] = 1.2 + 0.15 * Math.sin(k.zaman * 9); Q[C.aRZ] = -1.2 - 0.15 * Math.sin(k.zaman * 9); }
        else if (tur === 'tavsan') { Q[C.bY] += 0.03 * zipz; Q[C.sq] += 0.03 * zipz; }
        else if (tur === 'ayi') { Q[C.bRZ] += 0.05 * s; Q[C.aLZ] += 0.15; Q[C.aRZ] -= 0.15; }
        break;
      }
      case 'kaleci_atla': {
        const u = t / TEK.kaleci_atla, yon = o.yon >= 0 ? 1 : -1;
        const hazir = bump(u, 0, 0.14), uc = sst(0.1, 0.4, u), in_ = sst(0.55, 0.7, u), kalk = sst(0.82, 1, u);
        const yatis = uc * (1 - kalk);
        Q[C.bX] = yon * 0.4 * uc * (1 - sst(0.6, 1, u)); Q[C.bY] = -0.12 * hazir + 0.55 * bump(u, 0.12, 0.62) + (0.18 * yatis * (1 - in_)) + 0.02 * yatis;
        Q[C.bRZ] = -yon * 1.35 * yatis; Q[C.bRX] = 0.1 * yatis;
        // kollar uzanır (atlanan yöne), bacaklar savrulur
        Q[C.aLX] = -2.9 * yatis; Q[C.aRX] = -2.9 * yatis; Q[C.aLZ] = 0.15 + 0.3 * yatis * (yon > 0 ? 1 : 0.3); Q[C.aRZ] = -0.15 - 0.3 * yatis * (yon < 0 ? 1 : 0.3);
        Q[C.fL] = -0.1; Q[C.fR] = -0.1; Q[C.tLZ] = 0.35 * yatis * yon; Q[C.tRZ] = 0.35 * yatis * yon; Q[C.sL] = 0.4 * yatis; Q[C.sR] = 0.2 * yatis;
        Q[C.sq] = 0.12 * bump(u, 0.1, 0.35) - 0.1 * hazir - 0.12 * bump(u, 0.55, 0.72); Q[C.kRZ] = 0.3 * yon * yatis; Q[C.kanat] = yatis;
        if (tur === 'penguen') {   // karnının üstüne kayarak: yöne döner, yüzüstü yatar, yüzgeçler önde, buzda kayar gibi uzun kayış
          const yat = sst(0.1, 0.3, u) * (1 - sst(0.8, 1, u)), kay = sst(0.12, 0.75, u);
          Q[C.bRY] = yon * 1.45 * yat; Q[C.bRZ] = 0; Q[C.bRX] = 1.45 * yat; Q[C.bX] = yon * 0.7 * kay * (1 - sst(0.62, 1, u)); Q[C.bZ] = 0;
          Q[C.bY] = -k.boy * 0.3 * yat + 0.15 * bump(u, 0.05, 0.25); Q[C.aLZ] = 0.4 + 2.2 * yat; Q[C.aRZ] = -0.4 - 2.2 * yat; Q[C.aLX] = Q[C.aRX] = 0;
          Q[C.tLX] = Q[C.tRX] = 0.6 * yat; Q[C.kRX] = -0.9 * yat; Q[C.kRZ] = 0; Q[C.sq] = -0.06 * bump(u, 0.25, 0.4);
        } else if (tur === 'tavsan') {   // havaya yüksek zıplar: dimdik yükselir, kollar yukarı, bacaklar toplanır, hafif yana
          const h = bump(u, 0.12, 0.8);
          Q[C.bY] = 0.8 * h - 0.14 * hazir; Q[C.bX] = yon * 0.5 * uc * (1 - sst(0.6, 1, u)); Q[C.bRZ] = -yon * 0.95 * h; Q[C.bRX] = 0;   // yana doğru uzun tavşan sıçrayışı: gövde yatık, kollar başın üstünde topa uzanır
          Q[C.aLX] = Q[C.aRX] = -0.3; Q[C.aLZ] = 2.95 * h + 0.14; Q[C.aRZ] = -2.95 * h - 0.14; Q[C.tLX] = Q[C.tRX] = -0.3 * h; Q[C.sL] = Q[C.sR] = 0.5 * h; Q[C.tLZ] = Q[C.tRZ] = yon * 0.25 * h;   // kollar başın üstünde birlikte, bacaklar arkada uzanır
          Q[C.sq] = 0.18 * bump(u, 0.1, 0.3) - 0.16 * hazir - 0.15 * bump(u, 0.78, 0.92); Q[C.kRZ] = 0;
        } else if (tur === 'ayi') {   // tombul tombul yana yuvarlanır (tam takla), kollar-bacaklar toplanmış top gibi
          const yuv = sst(0.12, 0.78, u), top_ = bump(u, 0.12, 0.8);
          Q[C.bX] = yon * 0.5 * yuv * (1 - sst(0.75, 1, u)); Q[C.bY] = 0.22 * bump(u, 0.1, 0.45) - 0.12 * hazir; Q[C.bRZ] = -yon * TAU * yuv; Q[C.bRX] = 0;
          Q[C.aLX] = Q[C.aRX] = -1.2 * top_; Q[C.aLZ] = 0.3; Q[C.aRZ] = -0.3; Q[C.fL] = Q[C.fR] = -1.2 * top_; Q[C.tLX] = Q[C.tRX] = -1.2 * top_; Q[C.sL] = Q[C.sR] = 1.4 * top_;
          Q[C.tLZ] = Q[C.tRZ] = 0; Q[C.kRX] = 0.4 * top_; Q[C.kRZ] = 0; Q[C.sq] = -0.08 * top_;
        }
        break;
      }
      case 'zipla': {
        const u = t / TEK.zipla, h = bump(u, 0.18, 0.9);
        Q[C.bY] = 0.45 * h - 0.09 * bump(u, 0, 0.2) - 0.06 * bump(u, 0.88, 1); Q[C.sq] = 0.14 * bump(u, 0.15, 0.4) - 0.14 * bump(u, 0, 0.2) - 0.12 * bump(u, 0.88, 1);
        Q[C.aLX] = -0.4 * h; Q[C.aRX] = -0.4 * h; Q[C.aLZ] = 2.3 * h + 0.14; Q[C.aRZ] = -2.3 * h - 0.14; Q[C.tLX] = -0.4 * h; Q[C.tRX] = -0.4 * h; Q[C.sL] = 0.9 * h; Q[C.sR] = 0.9 * h;
        Q[C.kanat] = h; Q[C.mutlu] = h; break;
      }
      case 'sevin': {
        const p = (k.zaman * 1.4) % 1, h = bump(p, 0.15, 0.85), s = Math.floor(k.zaman * 1.4) & 1;
        Q[C.bY] = 0.32 * h; Q[C.sq] = 0.1 * bump(p, 0.12, 0.35) - 0.12 * bump(p, 0, 0.14) - 0.12 * bump(p, 0.86, 1);
        Q[C.aLX] = -0.35; Q[C.aRX] = -0.35; Q[C.aLZ] = 2.35 + 0.35 * Math.sin(k.zaman * 1.4 * Math.PI); Q[C.aRZ] = -2.35 + 0.35 * Math.sin(k.zaman * 1.4 * Math.PI); Q[C.fL] = -0.2 - 0.5 * h; Q[C.fR] = -0.2 - 0.5 * h;
        Q[C.tLX] = -0.3 * h; Q[C.tRX] = 0.2 * h; Q[C.sL] = 0.8 * h; Q[C.sR] = 0.6 * h; Q[C.kRX] = -0.3; Q[C.mutlu] = 1; Q[C.kanat] = 1;
        Q[C.kRZ] = 0.15 * Math.sin(k.zaman * 1.4 * Math.PI); Q[C.bRZ] = 0.06 * (s ? 1 : -1) * h;   // her zıplayışta başka yana yatar
        if (tur === 'penguen') {   // yüzgeçlerini hızlı hızlı çırpar, paytak paytak sallanır
          const f = Math.sin(k.zaman * 20); Q[C.aLX] = Q[C.aRX] = 0; Q[C.aLZ] = 1.1 + 0.55 * f; Q[C.aRZ] = -1.1 - 0.55 * f; Q[C.bRZ] = 0.2 * Math.sin(k.zaman * 5); Q[C.bY] = 0.2 * h;
        } else if (tur === 'tavsan') {   // daha yüksek, iki ayak birden zıplar; havada kulaklar savrulur
          Q[C.bY] = 0.48 * h; Q[C.tLX] = Q[C.tRX] = -0.55 * h; Q[C.sL] = Q[C.sR] = 1.1 * h; Q[C.bRX] = -0.15 * h;
        } else if (tur === 'ayi') {   // tombul ayıcık: daha alçak, göbeğini sallar, yumruklarını pompalar
          Q[C.bY] = 0.2 * h; Q[C.hRZ] = 0.2 * Math.sin(k.zaman * 9); Q[C.aLX] = -0.35 - 0.35 * Math.max(0, Math.sin(k.zaman * 9)); Q[C.aRX] = -0.35 - 0.35 * Math.max(0, -Math.sin(k.zaman * 9)); Q[C.sq] *= 1.5;
        }
        break;
      }
      case 'uzul': {   // komik: kıçının üstüne oturur, başını sallar, iç çeker
        const ic = Math.max(0, Math.sin(k.zaman * 1.6)) ** 4;
        const in_ = sst(0, 0.5, t);
        Q[C.bY] = -(k.boy * 0.24) * in_ + 0.03 * ic; Q[C.tLX] = -1.45 * in_; Q[C.tRX] = -1.45 * in_; Q[C.sL] = 0.25; Q[C.sR] = 0.25; Q[C.tLZ] = 0.25 * in_; Q[C.tRZ] = -0.25 * in_;
        Q[C.bRX] = -0.15 * in_; Q[C.cRX] = 0.35 * in_ - 0.15 * ic; Q[C.kRX] = 0.45 * in_ - 0.2 * ic; Q[C.kRY] = 0.35 * Math.sin(k.zaman * 5) * in_ * (1 - ic);
        Q[C.aLX] = -0.3; Q[C.aRX] = -0.3; Q[C.aLZ] = 0.35; Q[C.aRZ] = -0.35; Q[C.fL] = -0.2; Q[C.fR] = -0.2; Q[C.sq] = -0.05 * in_ + 0.06 * ic;
        if (tur === 'ayi') {   // ayıcık patileriyle gözlerini ovar (sevimli "üf"), gövde sağa sola sallanır
          const ov = Math.sin(k.zaman * 7) * in_;
          Q[C.aLX] = -1.9 * in_; Q[C.aRX] = -1.9 * in_; Q[C.aLY] = -0.5 * in_; Q[C.aRY] = 0.5 * in_; Q[C.fL] = -1.5 * in_ + 0.2 * ov; Q[C.fR] = -1.5 * in_ - 0.2 * ov;
          Q[C.aLZ] = 0.25 + 0.08 * ov; Q[C.aRZ] = -0.25 + 0.08 * ov; Q[C.kRX] = 0.3 * in_; Q[C.kRY] = 0; Q[C.bRZ] = 0.08 * Math.sin(k.zaman * 2.2) * in_;
        } else if (tur === 'penguen') {   // penguen yüzgeçleriyle yere pat pat vurur, paytak sallanır
          const pat = Math.abs(Math.sin(k.zaman * 6));
          Q[C.aLZ] = 0.3 + 0.9 * pat * in_; Q[C.aRZ] = -0.3 - 0.9 * pat * in_; Q[C.aLX] = Q[C.aRX] = 0; Q[C.bRZ] = 0.12 * Math.sin(k.zaman * 3) * in_; Q[C.kRY] *= 0.4;
        } else if (tur === 'tavsan') {   // tavşan bacaklarını tutup öne arkaya sallanır, kulakları sarkık
          Q[C.aLX] = Q[C.aRX] = -0.9 * in_; Q[C.fL] = Q[C.fR] = -0.6 * in_; Q[C.aLZ] = 0.15; Q[C.aRZ] = -0.15; Q[C.bRX] = (-0.15 + 0.12 * Math.sin(k.zaman * 2.6)) * in_; Q[C.kRX] = 0.55 * in_;
        }
        break;
      }
      case 'dans': dans(k, Q, t); break;
      case 'karsila': {   // gelen pası ayakla durdurma: sağ ayak öne uzanır, temas anında geri çekip topu yumuşatır, kollar dengede
        const u = t / TEK.karsila, uz = sst(0, 0.35, u) * (1 - sst(0.75, 1, u)), cek = bump(u, 0.38, 0.75);
        Q[C.tRX] = -1.0 * uz + 0.4 * cek; Q[C.sR] = 0.15 + 0.35 * cek; Q[C.tLX] = 0.1 * uz; Q[C.sL] = 0.3 * uz;
        Q[C.bRX] = -0.08 * uz + 0.12 * cek; Q[C.bY] = -0.03 * uz; Q[C.kRX] = 0.35 * uz; Q[C.aLZ] = 0.14 + 0.55 * uz; Q[C.aRZ] = -0.14 - 0.45 * uz; Q[C.aLX] = -0.3 * uz;
        Q[C.sq] = -0.04 * cek; break;
      }
      case 'kay': {   // topa kayarak giriş: penguen karnının üstünde buzda kayar gibi; ötekiler tek ayak önde kayar
        const u = t / TEK.kay, yat = sst(0, 0.22, u) * (1 - sst(0.78, 1, u)), atil = bump(u, 0, 0.3);
        if (tur === 'penguen') {
          Q[C.bRX] = 1.4 * yat; Q[C.bY] = -k.boy * 0.3 * yat + 0.1 * atil; Q[C.aLZ] = 0.3 + 1.0 * yat; Q[C.aRZ] = -0.3 - 1.0 * yat; Q[C.aLX] = Q[C.aRX] = 0.5 * yat;
          Q[C.tLX] = Q[C.tRX] = 0.5 * yat; Q[C.kRX] = -1.0 * yat; Q[C.kRZ] = 0.15 * Math.sin(t * 14) * yat; Q[C.sq] = -0.06 * bump(u, 0.15, 0.35) + 0.04 * bump(u, 0.8, 1); Q[C.mutlu] = 1;
        } else {
          Q[C.tRX] = -1.25 * yat; Q[C.sR] = 0.1; Q[C.tLX] = 0.35 * yat; Q[C.sL] = 1.5 * yat; Q[C.bY] = -k.boy * 0.22 * yat; Q[C.bRX] = -0.35 * yat;
          Q[C.aLZ] = 0.14 + 0.9 * yat; Q[C.aRZ] = -0.14 - 0.5 * yat; Q[C.aLX] = -0.4 * yat; Q[C.kRX] = 0.35 * yat; Q[C.sq] = -0.05 * yat;
          if (tur === 'tavsan' || tur === 'ayi') {   // kısa bacaklılar: kayış uzaktan okunsun — önce minik sıçrayış, sonra geriye yaslanıp iki ayak önde kayar
            Q[C.bRX] = -0.7 * yat; Q[C.tRX] = -1.6 * yat; Q[C.tLX] = -1.1 * yat; Q[C.sL] = 0.3 * yat; Q[C.bY] = -k.boy * 0.16 * yat + (tur === 'tavsan' ? 0.14 : 0.06) * atil;
            Q[C.kRX] = 0.55 * yat; Q[C.aLZ] = 0.14 + 1.3 * yat; Q[C.aRZ] = -0.14 - 1.3 * yat; Q[C.aLX] = Q[C.aRX] = -0.3 * yat; Q[C.mutlu] = 1;
          }
        }
        break;
      }
      case 'kurtar': {   // kaleci topu tuttu: topu göğsüne bastırır, sonra sevinçle iki kez zıplar
        const u = t / TEK.kurtar, sar = sst(0, 0.15, u), h = bump(u, 0.35, 0.6) + bump(u, 0.65, 0.9);
        Q[C.aLX] = -1.25 * sar; Q[C.aRX] = -1.25 * sar; Q[C.aLZ] = 0.1; Q[C.aRZ] = -0.1; Q[C.fL] = -1.5 * sar; Q[C.fR] = -1.5 * sar; Q[C.aLY] = -0.4 * sar; Q[C.aRY] = 0.4 * sar;
        Q[C.cRX] = 0.2 * sar - 0.15 * h; Q[C.kRX] = 0.25 * sar - 0.35 * h; Q[C.bY] = 0.3 * h - 0.06 * bump(u, 0, 0.15); Q[C.sq] = 0.08 * h - 0.08 * bump(u, 0, 0.15);
        Q[C.tLX] = Q[C.tRX] = -0.35 * h; Q[C.sL] = Q[C.sR] = 0.7 * h + 0.1; Q[C.mutlu] = sst(0.3, 0.4, u); break;
      }
      case 'kapaklan': {   // kaçırdı: komik yere kapaklanma, bacaklar havada çırpınır, sonra silkinip kalkar
        const u = t / TEK.kapaklan, dus = sst(0, 0.25, u) * (1 - sst(0.75, 1, u)), cirp = bump(u, 0.25, 0.75);
        Q[C.bRX] = 1.35 * dus; Q[C.bY] = -k.boy * 0.33 * dus + 0.12 * bump(u, 0, 0.15); Q[C.bZ] = 0.3 * dus;
        Q[C.aLX] = -2.8 * dus; Q[C.aRX] = -2.8 * dus; Q[C.aLZ] = 0.5 * dus + 0.14; Q[C.aRZ] = -0.5 * dus - 0.14;
        Q[C.tLX] = 0.5 * dus + 0.4 * cirp * Math.sin(t * 22); Q[C.tRX] = 0.5 * dus - 0.4 * cirp * Math.sin(t * 22); Q[C.sL] = Q[C.sR] = 1.0 * dus;
        Q[C.kRX] = -0.6 * dus; Q[C.kRY] = 0.4 * cirp * Math.sin(t * 9); Q[C.sq] = -0.12 * bump(u, 0.18, 0.32) + 0.08 * bump(u, 0.8, 0.95); break;
      }
      case 'kosSevin': {   // golcüye koşarken: koşan bacaklar + yukarıda sallanan kollar
        kosPoz(k, Q, Math.max(k.hiz, 2.5), false);
        Q[C.aLX] = -0.3; Q[C.aRX] = -0.3; Q[C.aLZ] = 2.3 + 0.35 * Math.sin(k.zaman * 14); Q[C.aRZ] = -2.3 - 0.35 * Math.sin(k.zaman * 14 + 1.5); Q[C.fL] = Q[C.fR] = -0.4;
        Q[C.kRX] = -0.25; Q[C.bRX] = 0.05; Q[C.mutlu] = 1; Q[C.kanat] = 1;
        if (tur === 'penguen') { Q[C.aLZ] = 1.0 + 0.6 * Math.sin(k.zaman * 16); Q[C.aRZ] = -Q[C.aLZ]; }
        break;
      }
      case 'saril': {   // sarılma: kollar önde sarar, iki yana sallanır, zıplar
        const s = Math.sin(k.zaman * 5);
        Q[C.aLX] = -1.45; Q[C.aRX] = -1.45; Q[C.aLY] = -0.55; Q[C.aRY] = 0.55; Q[C.aLZ] = 0.2; Q[C.aRZ] = -0.2; Q[C.fL] = -0.9; Q[C.fR] = -0.9;
        Q[C.bRZ] = 0.14 * s; Q[C.hRY] = 0.15 * s; Q[C.kRZ] = -0.2 * s; Q[C.bY] = 0.07 * Math.abs(Math.sin(k.zaman * 5)); Q[C.bRX] = 0.12; Q[C.mutlu] = 1;
        // ara sıra "çak!": sarılmanın arasında zıplayıp sağ eli havaya kaldırır (her karakter kendi zamanında)
        const pc = ((k.at + k.tohum * 0.3) % 1.7) / 1.7, cak = bump(pc, 0.6, 0.95), ci = 1 - cak;
        if (cak > 0) {
          Q[C.aRZ] = Q[C.aRZ] * ci - 2.75 * cak; Q[C.aRX] = Q[C.aRX] * ci - 0.35 * cak; Q[C.aRY] = Q[C.aRY] * ci; Q[C.fR] = Q[C.fR] * ci - 0.1 * cak;
          Q[C.aLX] *= ci; Q[C.aLY] *= ci; Q[C.aLZ] = Q[C.aLZ] * ci + 0.5 * cak; Q[C.fL] *= ci;
          Q[C.bY] += 0.26 * cak; Q[C.tLX] = Q[C.tRX] = -0.35 * cak; Q[C.sL] = Q[C.sR] = 0.8 * cak; Q[C.kRX] = -0.25 * cak; Q[C.bRZ] *= ci; Q[C.bRX] *= ci;
          Q[C.sq] = 0.08 * bump(pc, 0.6, 0.72) - 0.08 * bump(pc, 0.9, 1);
        }
        break;
      }
      case 'el': {   // "pas ver!" el kaldırma: sağ kol yukarıda sallanır
        const u = t / TEK.el, w = sst(0, 0.25, u) * (1 - sst(0.8, 1, u));
        Q[C.aRZ] = -0.14 - 2.45 * w; Q[C.aRX] = -0.2 * w; Q[C.fR] = -0.25 - 0.35 * w * (0.5 + 0.5 * Math.sin(t * 16)); Q[C.kRX] = -0.15 * w; Q[C.bY] = 0.03 * w * Math.abs(Math.sin(t * 8)); Q[C.mutlu] = w;
        if (k.hiz > 0.3) { /* koşarken: bacaklar koşmaya devam */ const sw = Math.sin(k.faz), A = cl(k.hiz / 4.5, 0.25, 1); Q[C.tLX] = -0.85 * A * sw; Q[C.tRX] = 0.85 * A * sw; Q[C.sL] = 0.15 + A * Math.max(0, Math.sin(k.faz + 1.6)); Q[C.sR] = 0.15 + A * Math.max(0, Math.sin(k.faz + 1.6 + Math.PI)); Q[C.aLX] = 0.9 * A * sw; Q[C.bY] += 0.05 * A * Math.abs(Math.cos(k.faz)); }
        break;
      }
      case 'kupa': {
        const p = (k.zaman * 1.6) % 1, h = bump(p, 0.2, 0.8);
        Q[C.bY] = 0.12 * h; Q[C.aLX] = -0.3; Q[C.aRX] = -0.3; Q[C.aLZ] = 2.8; Q[C.aRZ] = -2.8; Q[C.fL] = -0.1; Q[C.fR] = -0.1; Q[C.kol] = KOL_UZA[tur] || 0;
        if (tur === 'feza') { Q[C.aLZ] = 2.9; Q[C.aRZ] = -2.9; }
        if (tur === 'baba' || tur === 'hala') { Q[C.aLZ] = 3.05; Q[C.aRZ] = -3.05; Q[C.aLX] = -0.1; Q[C.aRX] = -0.1; Q[C.fL] = -0.35; Q[C.fR] = -0.35; }
        Q[C.kRX] = -0.35; Q[C.sq] = 0.05 * h - 0.05 * bump(p, 0.8, 1); Q[C.sL] = 0.3 * h; Q[C.sR] = 0.3 * h; Q[C.mutlu] = 1; Q[C.kanat] = 1;
        break;
      }
    }
    if (EK_POZ[a]) { try { EK_POZ[a](k, Q, t, o); } catch (e) { /* ek anim hatası */ } }   // src/anim_ek.js (kaleci uçuşu, uçan kafa vb.)
    if (tur === 'bilbo') bilboPoz(k, Q, t);
    if (tur === 'piril') {
      if (a === 'kafa') {   // süzülerek kafa vuruşu: yükselir, en çok ~35° öne eğilir, başla topa vurur gibi; kanatlar açık çırpar (kemikte)
        const u = t / TEK.kafa, h = bump(u, 0.08, 0.9), geri = sst(0.1, 0.38, u) * (1 - sst(0.38, 0.5, u)), ileri = sst(0.4, 0.52, u) * (1 - sst(0.78, 1, u));
        Q[C.bY] = 0.3 * h; Q[C.bRX] = -0.22 * geri + 0.6 * ileri; Q[C.bZ] = 0.15 * ileri; Q[C.sq] = 0.06 * ileri - 0.05 * bump(u, 0, 0.12); Q[C.bRZ] = 0;
      }
      if (a !== 'dans') Q[C.bRX] = HIZLI[a] && a !== 'yumrukla' && a !== 'havada_tut' ? cl(Q[C.bRX], -1.2, 1.2) : cl(Q[C.bRX], -0.61, 0.61);
    }
    if (k.uzgunT > 0 && hayvan && (a === 'dur' || a === 'uzul' || a === 'kos')) {   // gol yedik: penguen yüzgeç çırpar, ötekiler omuz düşürür
      const w = Math.min(1, k.uzgunT);
      if (tur === 'penguen') { Q[C.aLZ] += w * (0.6 + 0.5 * Math.sin(k.zaman * 18)); Q[C.aRZ] -= w * (0.6 + 0.5 * Math.sin(k.zaman * 18)); }
      else { Q[C.cRX] += 0.25 * w; Q[C.kRX] += 0.3 * w; Q[C.aLZ] -= 0.08 * w; Q[C.aRZ] += 0.08 * w; }
    }
  }
  // Bilbo'nun kendi güncellemesinden SONRA (o her karede bacak/baş açısını baştan yazar): kaleci uzanışı, topu göğse alma, kapaklanma
  function bilboKemik(k, yap, P) {
    const R = k._bk || (k._bk = (() => { const r = yap.root, g = n => r.getObjectByName(n); return { head: g('head'), fL: g('fore1'), fR: g('fore-1'), hL: g('hind1'), hR: g('hind-1') }; })());
    const a = k.animAd, t = k.at;
    let on = 0, arka = 0, bas = 0, ic = 0;
    if (a === 'kaleci_atla') { const u = t / TEK.kaleci_atla, y = sst(0.12, 0.35, u) * (1 - sst(0.75, 1, u)); on = -1.35 * y; arka = 0.9 * y; bas = -0.25 * y; }
    else if (a === 'kaleci_bekle') { on = -0.25; arka = 0.2; bas = -0.1; }
    else if (a === 'karsila') { const u = t / TEK.karsila; on = -0.7 * bump(u, 0, 0.8); bas = 0.25 * bump(u, 0, 1); }
    else if (a === 'kurtar') { const u = t / TEK.kurtar, w = sst(0, 0.15, u) * (1 - sst(0.85, 1, u)); on = -0.8 * w; ic = 0.35 * w; bas = 0.35 * w * (1 - bump(u, 0.3, 0.9)); }
    else if (a === 'kapaklan') { const u = t / TEK.kapaklan, w = sst(0, 0.22, u) * (1 - sst(0.75, 1, u)); on = -1.1 * w; arka = -0.7 * w + 0.4 * w * Math.sin(t * 20); bas = -0.3 * w; }
    else if (a === 'pas' || a === 'sut') {   // Bilbo topa vurur: sağ ön patisiyle topa öne doğru süpürür, burnuyla iter gibi başını eğer (eskiden kıpırdamadan top gidiyordu)
      const u = t / TEK[a], g = a === 'sut' ? 1.3 : 1, vur = (a === 'sut' ? sst(0.48, 0.6, u) * (1 - sst(0.8, 1, u)) : sst(0.55, 0.72, u) * (1 - sst(0.85, 1, u)));
      if (R.fR) R.fR.rotation.x += -1.0 * g * vur; if (R.fL) R.fL.rotation.x += 0.25 * vur; if (R.hL) { R.hL.rotation.x += 0.2 * vur; R.hR.rotation.x += 0.2 * vur; }
      if (R.head) R.head.rotation.x += 0.35 * vur;
      return;
    }
    if (EK_BILBO[a]) { try { const r = EK_BILBO[a](k, t); if (r) { on = r.on || 0; arka = r.arka || 0; bas = r.bas || 0; ic = r.ic || 0; } } catch (e) { /* */ } }
    if (!on && !arka && !bas) return;
    if (R.fL) { R.fL.rotation.x += on; R.fL.rotation.z += ic; } if (R.fR) { R.fR.rotation.x += on; R.fR.rotation.z -= ic; }
    if (R.hL) R.hL.rotation.x += arka; if (R.hR) R.hR.rotation.x += arka;
    if (R.head) R.head.rotation.x += bas;
  }
  // Bilbo (dört ayaklı): kaleci hareketleri gövdeyle; bacak/baş ayarı guncelle'de kemiklerle
  function bilboPoz(k, Q, t) {
    const a = k.animAd, z = k.zaman;
    if (a === 'kaleci_bekle') {
      const s = Math.sin(z * 2.2);
      Q[C.bX] = 0.3 * s; Q[C.bY] = -0.07 + 0.045 * Math.abs(Math.sin(z * 4.4)); Q[C.bRX] = 0.1; Q[C.bRZ] = -0.1 * Math.cos(z * 2.2); Q[C.bRY] = 0.25 * Math.cos(z * 2.2);
      Q[C.sq] = -0.04 + 0.03 * Math.abs(Math.sin(z * 4.4)); Q[C.mutlu] = 0.8;
    } else if (a === 'kaleci_atla') {
      const u = t / TEK.kaleci_atla, yon = k.ops.yon >= 0 ? 1 : -1, hazir = bump(u, 0, 0.16), uc = sst(0.12, 0.42, u), kalk = sst(0.8, 1, u), yat = uc * (1 - kalk);
      Q[C.bX] = yon * 0.45 * uc * (1 - sst(0.65, 1, u)); Q[C.bY] = -0.12 * hazir + 0.7 * bump(u, 0.12, 0.62) + 0.05 * yat; Q[C.bRY] = yon * 1.1 * yat; Q[C.bRZ] = -yon * 0.9 * yat * (1 - sst(0.55, 0.7, u) * 0.4);
      Q[C.bRX] = -0.15 * bump(u, 0.12, 0.5); Q[C.sq] = 0.15 * bump(u, 0.12, 0.35) - 0.12 * hazir - 0.1 * bump(u, 0.58, 0.72); Q[C.mutlu] = 0.4;
    } else if (a === 'kurtar') {
      const u = t / TEK.kurtar, h = bump(u, 0.3, 0.55) + bump(u, 0.6, 0.85);
      Q[C.bY] = 0.35 * h; Q[C.bRX] = -0.25 * h - 0.1; Q[C.sq] = 0.1 * h - 0.06 * bump(u, 0, 0.2); Q[C.mutlu] = 1;
    } else if (a === 'kapaklan') {
      const u = t / TEK.kapaklan, dus = sst(0, 0.22, u) * (1 - sst(0.75, 1, u));
      Q[C.bRX] = 0.75 * dus; Q[C.bZ] = 0.35 * dus; Q[C.bY] = -0.12 * dus + 0.1 * bump(u, 0, 0.15); Q[C.bRZ] = 0.25 * bump(u, 0.3, 0.75) * Math.sin(t * 14);
      Q[C.sq] = -0.12 * bump(u, 0.15, 0.3); Q[C.mutlu] = 0.3;
    }
  }
  function donZipla(k, Q, z) {   // ortak çeşit: zıplayıp havada kendi etrafında döner, yumruklar havada
    const p = (z * 1.1) % 1, h = bump(p, 0.15, 0.85);
    Q[C.bY] = 0.42 * h; Q[C.bRY] = TAU * sst(0.18, 0.82, p); Q[C.sq] = 0.12 * bump(p, 0.12, 0.3) - 0.14 * bump(p, 0, 0.15) - 0.12 * bump(p, 0.85, 1);
    Q[C.aLX] = -0.3; Q[C.aRX] = -0.3; Q[C.aLZ] = 2.5; Q[C.aRZ] = -2.5; Q[C.fL] = Q[C.fR] = -0.5 * h; Q[C.tLX] = Q[C.tRX] = -0.4 * h; Q[C.sL] = Q[C.sR] = 0.9 * h;
    Q[C.kRX] = -0.3; Q[C.mutlu] = 1; Q[C.kanat] = 1;
  }
  function kalcaSalla(k, Q, z) {   // ortak çeşit: kalça sallama + işaret parmağı dansı
    const s = Math.sin(z * 6);
    Q[C.hRZ] = 0.22 * s; Q[C.bRZ] = -0.1 * s; Q[C.bX] = 0.07 * s; Q[C.aLZ] = 0.5 + 1.6 * Math.max(0, s); Q[C.aRZ] = -0.5 - 1.6 * Math.max(0, -s);
    Q[C.aLX] = -0.6; Q[C.aRX] = -0.6; Q[C.fL] = Q[C.fR] = -0.9; Q[C.kRZ] = 0.2 * s; Q[C.sL] = Q[C.sR] = 0.3 + 0.15 * Math.abs(s); Q[C.bY] = 0.05 * Math.abs(Math.sin(z * 12)) - 0.03; Q[C.mutlu] = 1;
  }
  function dans(k, Q, t) {
    const z = t, cs = k.cesit | 0;   // dans zamanı baştan: dönüşler 0'dan başlar, sıçrama yok
    if (cs === 1) {
      if (k.tip === 'feza') {   // dizlerinin üstünde kayar, kollar havada
        const u = sst(0, 0.9, t), kay = 1.4 * (1 - Math.pow(1 - cl(t / 1.1, 0, 1), 2));
        Q[C.bZ] = kay; Q[C.bY] = -0.3 * u; Q[C.tLX] = Q[C.tRX] = -0.15 * u; Q[C.sL] = Q[C.sR] = 1.9 * u; Q[C.tLZ] = 0.15 * u; Q[C.tRZ] = -0.15 * u;
        Q[C.bRX] = -0.3 * u; Q[C.kRX] = -0.4 * u; Q[C.aLX] = -0.4; Q[C.aRX] = -0.4; Q[C.aLZ] = 2.4 + 0.2 * Math.sin(z * 10); Q[C.aRZ] = -2.4 - 0.2 * Math.sin(z * 10 + 1); Q[C.fL] = Q[C.fR] = -0.3; Q[C.mutlu] = 1;
        return;
      }
      if (k.tip === 'bilbo') { const p = (z * 0.8) % 1; Q[C.bRZ] = TAU * sst(0.2, 0.8, p); Q[C.bY] = 0.25 * bump(p, 0.1, 0.9); Q[C.mutlu] = 1; return; }   // yuvarlanma
      if (k.tip === 'piril') { const a = z * 2.5; Q[C.bX] = Math.cos(a) * 0.8 - 0.8; Q[C.bZ] = Math.sin(a) * 0.8; Q[C.bRY] = -a; Q[C.bRZ] = -0.5; Q[C.bY] = 0.3 + 0.15 * Math.sin(z * 5); Q[C.kanat] = 1; Q[C.mutlu] = 1; return; }
      donZipla(k, Q, z); return;
    }
    if (cs === 2) {
      if (k.tip === 'feza' || k.tip === 'piril' || k.tip === 'bilbo') { donZipla(k, Q, z); return; }
      kalcaSalla(k, Q, z); return;
    }
    switch (k.tip) {
      case 'feza': {   // uçak gibi: kollar açık, yatarak daire çizer
        k.faz += 4.2 * 0.016 * 8;
        const sw = Math.sin(k.faz);
        Q[C.aLZ] = 1.45; Q[C.aRZ] = -1.45; Q[C.fL] = -0.05; Q[C.fR] = -0.05; Q[C.aLX] = 0.0; Q[C.aRX] = 0;
        Q[C.bRZ] = -0.35 + 0.08 * Math.sin(z * 3); Q[C.bRX] = 0.22;
        Q[C.tLX] = -0.8 * sw; Q[C.tRX] = 0.8 * sw; Q[C.sL] = 0.2 + Math.max(0, Math.sin(k.faz + 1.6)); Q[C.sR] = 0.2 + Math.max(0, Math.sin(k.faz + 1.6 + Math.PI));
        Q[C.bY] = 0.05 * Math.abs(Math.cos(k.faz)); Q[C.mutlu] = 1; Q[C.kRZ] = 0.2;
        const r = 0.7, a = z * 2.2; Q[C.bX] = Math.cos(a) * r - r; Q[C.bZ] = Math.sin(a) * r; Q[C.bRY] = -a;   // daire (kendi etrafında, yerinde)
        break;
      }
      case 'bilbo': { Q[C.bRY] = z * 6; Q[C.bY] = 0.1 * Math.abs(Math.sin(z * 6)); Q[C.mutlu] = 1; break; }
      case 'piril': { const p = (z * 0.7) % 1; Q[C.bY] = 0.6 * bump(p, 0, 1); Q[C.bRX] = -TAU * sst(0.15, 0.85, p); Q[C.kanat] = 1; Q[C.mutlu] = 1; break; }
      case 'baba': {   // Feza'yı omzuna almış gibi kollar yukarıda, ağır zıplama
        const p = (z * 1.5) % 1, h = bump(p, 0.15, 0.85);
        Q[C.bY] = 0.22 * h; Q[C.aLX] = -2.5; Q[C.aRX] = -2.5; Q[C.aLZ] = 0.5; Q[C.aRZ] = -0.5; Q[C.fL] = -1.3; Q[C.fR] = -1.3; Q[C.kRX] = -0.25;
        Q[C.sL] = 0.5 * h; Q[C.sR] = 0.5 * h; Q[C.tLX] = -0.25 * h; Q[C.tRX] = -0.25 * h; Q[C.sq] = 0.06 * h - 0.08 * bump(p, 0.85, 1); Q[C.mutlu] = 1;
        break;
      }
      case 'hala': {   // alkış
        const c = Math.max(0, Math.sin(z * 12));
        Q[C.aLX] = -1.35; Q[C.aRX] = -1.35; Q[C.aLZ] = 0.05 + 0.45 * c; Q[C.aRZ] = -0.05 - 0.45 * c; Q[C.fL] = -0.7; Q[C.fR] = -0.7; Q[C.aLY] = -0.3; Q[C.aRY] = 0.3;
        Q[C.bY] = 0.05 * Math.abs(Math.sin(z * 4)); Q[C.hRY] = 0.15 * Math.sin(z * 4); Q[C.kRZ] = 0.15 * Math.sin(z * 4); Q[C.mutlu] = 1;
        break;
      }
      case 'penguen': {   // yüzgeç çırpma + yana kayma
        Q[C.aLZ] = 0.9 + 0.6 * Math.sin(z * 14); Q[C.aRZ] = -0.9 - 0.6 * Math.sin(z * 14); Q[C.bRZ] = 0.3 * Math.sin(z * 4); Q[C.bX] = 0.25 * Math.sin(z * 2);
        Q[C.bY] = 0.08 * Math.abs(Math.sin(z * 8)); Q[C.kRZ] = 0.25 * Math.sin(z * 4 + 1); Q[C.mutlu] = 1; break;
      }
      case 'tavsan': {   // yerinde zıplama, kulaklar savrulur
        const p = (z * 2) % 1, h = bump(p, 0.1, 0.9);
        Q[C.bY] = 0.35 * h; Q[C.sq] = 0.12 * bump(p, 0.08, 0.3) - 0.14 * bump(p, 0.88, 1); Q[C.tLX] = Q[C.tRX] = -0.4 * h; Q[C.sL] = Q[C.sR] = 0.8 * h;
        Q[C.aLX] = Q[C.aRX] = -2.6 * h; Q[C.bRY] = (Math.floor(z * 2) & 1 ? 0.4 : -0.4); Q[C.mutlu] = 1; break;
      }
      default: {   // ayıcık: göbek sallama, kollar yukarı aşağı
        const s = Math.sin(z * 5);
        Q[C.hRZ] = 0.25 * s; Q[C.bRZ] = -0.12 * s; Q[C.bX] = 0.06 * s; Q[C.aLX] = -2.4 + 0.6 * s; Q[C.aRX] = -2.4 - 0.6 * s; Q[C.aLZ] = 0.4; Q[C.aRZ] = -0.4; Q[C.fL] = Q[C.fR] = -0.6;
        Q[C.bY] = 0.05 * Math.abs(Math.sin(z * 10)); Q[C.kRZ] = 0.2 * s; Q[C.sL] = Q[C.sR] = 0.25 + 0.15 * s; Q[C.mutlu] = 1;
      }
    }
  }

  // kemiklere uygula (insansılar ve hayvanlar)
  function kemiklereUygula(k, P) {
    const B = k.B; if (!B) return;
    const r = (b, x, y, z) => { if (b) b.rotation.set(x, y, z); };
    if (k.tip === 'baba') {   // Baba'nın kendi kemik eksenleri (kollar hafif dışarıda bağlanmış)
      r(B.hips, P[C.hRX], P[C.hRY], P[C.hRZ]); r(B.chest, P[C.cRX], P[C.cRY], P[C.cRZ]); r(B.head, P[C.kRX] * 0.8, P[C.kRY], P[C.kRZ]);
      r(B.armL, P[C.aLX], P[C.aLY], P[C.aLZ] - 0.1); r(B.foreL, P[C.fL], 0, 0); r(B.armR, P[C.aRX], P[C.aRY], P[C.aRZ] + 0.1); r(B.foreR, P[C.fR], 0, 0);
      r(B.thighL, P[C.tLX], 0, P[C.tLZ]); r(B.shinL, P[C.sL], 0, 0); r(B.thighR, P[C.tRX], 0, P[C.tRZ]); r(B.shinR, P[C.sR], 0, 0);
      return;
    }
    r(B.hips, P[C.hRX], P[C.hRY], P[C.hRZ]); r(B.chest, P[C.cRX], P[C.cRY], P[C.cRZ]); r(B.head, P[C.kRX] + (k.tip === 'feza' ? -0.12 : 0), P[C.kRY], P[C.kRZ]);
    r(B.armL, P[C.aLX], P[C.aLY], P[C.aLZ]); r(B.foreL, P[C.fL], 0, 0); r(B.armR, P[C.aRX], P[C.aRY], P[C.aRZ]); r(B.foreR, P[C.fR], 0, 0);
    r(B.thighL, P[C.tLX], 0, P[C.tLZ]); r(B.shinL, P[C.sL], 0, 0); r(B.thighR, P[C.tRX], 0, P[C.tRZ]); r(B.shinR, P[C.sR], 0, 0);
    if (B.root && k.tip !== 'feza' && k.tip !== 'hala') B.root.rotation.set(0, 0, 0);
    // ikincil hareket: kulak ve kuyruk (yaylı)
    if (B.earL) {
      const yay = k.yay;
      B.earL.rotation.set(yay.x * 0.9 - 0.05, 0, 0.12 + yay.z * 0.6 + (k.tip === 'tavsan' ? 0.15 * Math.sin(k.zaman * 1.3) : 0));
      B.earR.rotation.set(yay.x * 0.9 - 0.05, 0, -0.12 + yay.z * 0.6 - (k.tip === 'tavsan' ? 0.15 * Math.sin(k.zaman * 1.3 + 1) : 0));
      k._kfaz = ((k._kfaz || 0) + (8 + 8 * P[C.mutlu]) * (k._kdt || 0.016)) % TAU;   // kuyruk fazı biriktirilir (sıklık değişince kuyruk zıplamasın)
      B.tail.rotation.set(0, Math.sin(k._kfaz) * (0.25 + 0.4 * P[C.mutlu]), 0);
      const dusH = cl((k.uzgunT || 0) + (k.animAd === 'uzul' || k.animAd === 'kapaklan' ? 1 : 0), 0, 1);   // üzgün: kulaklar yavaşça düşer (tek karede sarkmaz)
      k._dus = (k._dus || 0) + (dusH - (k._dus || 0)) * (1 - Math.exp(-5 * (k._kdt || 0.016))); const dus = k._dus;
      if (dus > 0) { const w = Math.min(1, dus) * (k.tip === 'tavsan' ? 1.4 : 0.6); B.earL.rotation.x += 0.9 * w; B.earL.rotation.z += 0.7 * w; B.earR.rotation.x += 0.9 * w; B.earR.rotation.z -= 0.7 * w; }
    }
  }

  // yüz ifadeleri olaylardan (oyun.js'e dokunmadan): topu alınca / gol atınca Feza güler, rakip golünde şaşırır; rakipler gol yiyince üzülür
  const KAYIT = {}, RAKIPLER = [];
  // maçtaki gerçek karakter (başka ekranlar aynı adla kopya kurabilir: önce OYUN'un oyuncu listesine bak)
  function bul(kim) {
    try { if (typeof OYUN !== 'undefined' && OYUN.oyuncular) { const L = OYUN.oyuncular(); if (L) for (let i = 0; i < L.length; i++) if (L[i] && L[i].kim === kim && L[i].k) return L[i].k; } } catch (e) { /* yok */ }
    return KAYIT[kim];
  }
  function olaylariBagla() {
    if (typeof OLAY === 'undefined' || !OLAY.on || olaylariBagla.tamam) return;
    olaylariBagla.tamam = true;
    try {
      OLAY.on('topAl', d => { const k = d && bul(d.kim); if (k && k.tip === 'feza' && Math.random() < 0.6) k.ifade('sevinc', 1.2); });
      OLAY.on('gol', d => {
        const f = bul('feza'); if (!d) return;
        if (d.takim === 'biz') { if (f) f.ifade('sevinc', 3.5); let L = null; try { L = typeof OYUN !== 'undefined' && OYUN.oyuncular ? OYUN.oyuncular() : null; } catch (e) { L = null; }
          if (L && L.length) { for (const p of L) if (p && p.k && p.k.takim !== 'biz') p.k.uzgunT = 3.5; } else for (const r of RAKIPLER) r.uzgunT = 3.5; }
        else if (f) f.ifade('saskin', 1.8);
      });
      OLAY.on('kurtaris', d => { const k = d && bul(d.kaleci); if (k) k.ifade('sevinc', 2); });
      OLAY.on('yildizSutu', d => { const k = d && bul(d.kim); if (k) k._tamKurT = k.zaman; });   // Yıldız Şutu: şut kurulumu tam oynasın
    } catch (e) { /* olay yolu yok */ }
  }
  const _hv = new THREE.Vector3(), _kA = new THREE.Vector3(), _kB = new THREE.Vector3();
  function olustur(tip, takim, ops) {
    ops = ops || {};
    const kim = ops.kim || (ops.no != null && !/^\d+$/.test(String(ops.no)) ? String(ops.no) : (tip === 'feza' ? 'feza' : null));   // OYUN no: 'feza'|'r1'… veriyor → kimlik
    if (!(typeof ops.no === 'number' || /^\d+$/.test(String(ops.no || '')))) ops = Object.assign({}, ops, { no: null });   // numara yalnız rakam
    if (!KARAKTER.tipler.includes(tip)) tip = 'ayi';
    const kaleci = !!(ops.kaleci || takim === 'kaleci' || takim === 'r5');
    const NO = { feza: 5, piril: 7, bilbo: 1, baba: 4, hala: 8 };
    let yap;
    const biz = tip === 'feza' || tip === 'piril' || tip === 'bilbo' || tip === 'baba' || tip === 'hala';
    try {
      if (biz && !ON) throw new Error('onaylı modeller yüklenmedi');
      if (tip === 'feza') yap = fezaYap(ops.no || NO.feza);
      else if (tip === 'baba') yap = babaYap(ops.no || NO.baba);
      else if (tip === 'hala') yap = halaYap(ops.no || NO.hala);
      else if (tip === 'bilbo') yap = bilboYap();
      else if (tip === 'piril') yap = pirilYap(ops.no || NO.piril);
      else yap = hayvanYap(tip, kaleci);
    } catch (e) {
      console.warn('KARAKTER', tip, e);
      yap = hayvanYap(tip === 'piril' || tip === 'bilbo' ? 'tavsan' : 'ayi', false);   // yedek: oyun durmasın
      tip = yap.tur;
    }
    if (biz) {   // gerçek boy ölçüsü (bağlama pozu); Pırıl yerden ~0,3 m yüksekte süzülür
      if (tip === 'piril') { yap.taban = -0.5; yap.boy = 1.15; }
    }
    const grup = new THREE.Group(); grup.name = 'kar_' + tip;
    const ezi = new THREE.Group(), piv = new THREE.Group(); grup.add(ezi); ezi.add(piv);
    const boy = yap.boy, pivY = boy * 0.45;
    piv.position.y = pivY; yap.root.position.y = (yap.taban || 0) - pivY; piv.add(yap.root);
    yap.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    const kupa = kupaYap(); kupa.scale.setScalar(tip === 'feza' ? 1.3 : 0.95); grup.add(kupa);
    // el noktaları (kupa tutmak için): ön kol kemiğinin ucunda
    let elL = null, elR = null;
    if (yap.B && yap.B.foreL && yap.B.foreR) {
      const L = { feza: 0.17, hala: 0.3, baba: 0.33 }[tip] || 0.24;
      elL = new THREE.Object3D(); elL.position.set(0, -L, 0); yap.B.foreL.add(elL);
      elR = new THREE.Object3D(); elR.position.set(0, -L, 0); yap.B.foreR.add(elR);
    }
    const kupaY = ({ feza: 1.42, tavsan: 1.15, ayi: 1.18, penguen: 1.15, hala: 1.98, baba: 1.74, piril: 1.2, bilbo: 1.0 })[tip] || boy;
    const P = new Float32Array(NCH), Q = new Float32Array(NCH); P.set(REST);
    const k = {
      grup, tip, takim: biz ? 'biz' : (takim || 'onlar'), kaleci: kaleci || tip === 'bilbo', boy, yaricap: tip === 'baba' ? 0.38 : 0.32, ad: tip,
      B: yap.B || null, animAd: 'dur', ops: { hiz: 0, yon: 1 }, at: 0, zaman: Math.random() * 10, tohum: Math.random() * 6, faz: 0, hiz: 0,
      kim, uzgunT: 0, cesit: 0,
      yaw: 0, yawHiz: 0, hedefYaw: 0, bakisT: 0, vurusAni: null, animBitti: true, _vurdu: false, yay: { x: 0, z: 0, vx: 0, vz: 0 }, _vy: 0, _py: 0,
      anim(ad, o) {
        if (ad === k.animAd && !TEK[ad]) { if (o && o.hiz != null) k.ops.hiz = o.hiz; if (o && o.yon != null) k.ops.yon = o.yon; return k; }   // aynı döngü: yalnız ayar
        // OYUN topu animasyonla AYNI anda gönderiyor: kurulumun çoğunu atla ki bacak topa değerken savrulsun (top gittikten sonra boşa tekme yok).
        // Yıldız Şutu'nda (önce 0,3 sn toplanma) kurulum tam oynar; ikinci çağrı (asıl vuruş) kurulumu kesmeden vuruşa geçer.
        const bas = ad === 'pas' && k.kaleci && k.tip !== 'bilbo' ? 0.48 : BAS_U[ad];   // kaleci el atışı: kol geriden başlasın
        if (bas != null && ad === k.animAd && k.at < bas * TEK[ad] + 0.02 && k.at > 0) { k.at = Math.max(k.at, bas * TEK[ad]); k._vurdu = true; return k; }
        k._xf = (BAS_U[ad] != null || ad === k.animAd || ad === 'kaleci_atla' || HIZLI[ad]) ? 0 : 0.22;   // durumlar arası yumuşak geçiş (vuruşlar hariç: onlar topla aynı anda olmalı)
        k.animAd = ad; k.at = 0; k._vurdu = false; k.animBitti = !TEK[ad];
        if (bas != null) {
          const tam = k._tamKurT != null && k.zaman - k._tamKurT < 0.25; k._tamKurT = null;
          k.at = (tam ? 0.13 : bas) * TEK[ad]; k._vurdu = k.at >= (VURUS[ad] || 0) * TEK[ad];
        }
        k.ops.hiz = o && o.hiz != null ? o.hiz : 0; k.ops.yon = o && o.yon != null ? o.yon : 1;
        if (ad === 'dans') k.cesit = o && o.cesit != null ? o.cesit : Math.floor(Math.random() * 3);   // her golde başka dans (0..2)
        if (ad === 'dans' || ad === 'sevin' || ad === 'kupa' || ad === 'kosSevin' || ad === 'saril' || ad === 'kurtar') k.ifade('sevinc', 3);
        if (ad === 'uzul' || ad === 'kapaklan') k.ifade('saskin', 1.6);
        if (ad === 'kurtar' && k._st) k._st.bark = 1.3;   // Bilbo havlar
        return k;
      },
      bakis(aci) { k.hedefYaw = aci; k.bakisT = 0.6; return k; },
      bakNokta(x, z) { return k.bakis(Math.atan2(x - grup.position.x, z - grup.position.z)); },
      ifade(ad, sn) { try { if (yap.H && yap.H.express) yap.H.express(ad, sn || 1.5); } catch (e) { /* yok */ } },
      guncelle(dt, hv) {
        dt = Math.min(dt || 0, 0.1);
        let vx = 0, vz = 0; if (hv) { vx = hv.x || 0; vz = hv.z || 0; }
        let v = Math.hypot(vx, vz);
        if (v < 0.05 && k.ops.hiz > 0 && (k.animAd === 'kos' || k.animAd === 'dripling')) v = k.ops.hiz * 5;   // hız vektörü verilmediyse ops.hiz (0..1,3 → m/sn)
        k.hiz += (v - k.hiz) * (1 - Math.exp(-9 * dt));   // dur-kalk yumuşak
        k.zaman += dt; k.at += dt; k._kdt = dt; if (k.uzgunT > 0) k.uzgunT -= dt;
        // kaleci yan adımı: karakterin kendi sağ-sol ekseni boyunca hız (yumuşak) + adım fazı (adım ~0,45 m)
        { const lat = vx * Math.cos(k.yaw) - vz * Math.sin(k.yaw); k._lat = (k._lat || 0) + (lat - (k._lat || 0)) * (1 - Math.exp(-8 * dt)); k._shf = ((k._shf || 0) + Math.abs(k._lat) / 0.45 * Math.PI * dt) % TAU; }
        // otomatik dur ↔ koş
        if (k.animAd === 'dur' && v > 0.4) { k.animAd = 'kos'; }
        else if (k.animAd === 'kos' && v < 0.15 && k.hiz < 0.3) { k.animAd = 'dur'; }
        // tek seferlik: vuruş karesi + bitiş
        const sure = TEK[k.animAd];
        if (sure) {
          const vz2 = VURUS[k.animAd];
          if (vz2 && !k._vurdu && k.at >= vz2 * sure) { k._vurdu = true; if (k.vurusAni) { try { k.vurusAni(k, k.animAd); } catch (e) { console.warn(e); } } }
          if (k.at >= sure) { k.animBitti = true; k.animAd = v > 0.4 ? 'kos' : 'dur'; k.at = 0; }
        }
        // adım fazı (ayak kaymasın: döngü uzunluğu ~ boy × 0,85; tavşan sıçrayışı daha uzun)
        // insansılarda adım boyu hızla büyür (bacak açısı ~hız): döngü uzunluğu = boy × (0,55 + 0,55·A) → ayak yerde kaymaz
        const A_ = cl(k.hiz / 4.5, 0.25, 1.15);
        const dongu = (k.tip === 'tavsan' ? 1.15 : k.tip === 'penguen' ? 0.55 : k.tip === 'bilbo' || k.tip === 'piril' ? 0.9 : k.tip === 'ayi' ? 0.42 + 0.4 * A_ : 0.55 + 0.55 * A_) * Math.max(0.8, boy);
        if (k.animAd === 'kos' || k.animAd === 'dripling' || k.animAd === 'el' || k.animAd === 'kosSevin') k.faz += Math.max(k.hiz, k.animAd === 'dripling' ? 1.5 : 0) / dongu * TAU * dt;
        // yön
        if (v > 0.3 && k.animAd !== 'kaleci_bekle' && k.animAd !== 'kaleci_atla' && k.animAd !== 'ucarak_kurtar' && k.animAd !== 'havada_tut' && k.animAd !== 'yumrukla' && k.animAd !== 'kalk' && k.bakisT <= 0) k.hedefYaw = Math.atan2(vx, vz);
        k.bakisT -= dt;
        let d = k.hedefYaw - k.yaw; d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
        // dönüş: yumuşak + hız sınırlı (ani 180° savrulma yok; ilk karede en çok ~0,2 rad)
        let dy = d * (1 - Math.exp(-11 * dt)); const yMx = 13 * dt; if (dy > yMx) dy = yMx; else if (dy < -yMx) dy = -yMx;
        k.yaw += dy; grup.rotation.y = k.yaw;
        if (dt > 0) k.yawHiz += (dy / dt - k.yawHiz) * (1 - Math.exp(-10 * dt));
        // poz: hedef Q → yumuşak geçiş
        poz(k, Q, dt);
        const kosuyor = k.animAd === 'kos' || k.animAd === 'dripling' || k.animAd === 'kosSevin';
        if (kosuyor) {   // dönerken gövde dönüşün içine hafifçe yatar (bisiklet gibi), hızlanırken öne eğilir
          const A = cl(k.hiz / 4.5, 0, 1);
          Q[C.bRZ] += cl(-k.yawHiz * 0.045 * A, -0.2, 0.2);
          Q[C.bRX] += cl((v - k.hiz) * 0.05, -0.06, 0.1);
        }
        // topu gözüyle izler: dururken, kaleci hazır duruşunda ve yavaş koşarken baş (ve biraz göğüs) topa döner — yumuşak süzgeçli, sıçramaz
        {
          const FT = typeof FUTBOL !== 'undefined' && FUTBOL.top;
          let hedefB = 0;
          if (FT && k.B && k.tip !== 'bilbo' && k.tip !== 'piril' && (k.animAd === 'dur' || k.animAd === 'kaleci_bekle' || (kosuyor && k.hiz < 3.2))) {
            const dx = FT.x - grup.position.x, dz = FT.z - grup.position.z;
            if (dx * dx + dz * dz > 0.6) { let r = Math.atan2(dx, dz) - k.yaw; r = ((r + Math.PI) % TAU + TAU) % TAU - Math.PI; hedefB = Math.abs(r) > 2.2 ? 0 : cl(r, -0.7, 0.7); }
          }
          // dripling: top öne itildiği anda sağ ayak öne uzanır (top ayakla sürülüyor görünsün; eskiden ayak topa hiç uzanmıyordu)
          if (FT && k.B && k.animAd === 'dripling' && dt > 0) {
            const dx = FT.x - grup.position.x, dz = FT.z - grup.position.z, f = dx * Math.sin(k.yaw) + dz * Math.cos(k.yaw);
            const it = f > 0.2 && f < 1.1 && k._dripF != null ? cl(((f - k._dripF) / dt - 0.15) / 1.1, 0, 1) : 0; k._dripF = f;
            k._itS = (k._itS || 0) + (it - (k._itS || 0)) * (1 - Math.exp(-25 * dt)); const w = k._itS;
            if (w > 0.01) { Q[C.tRX] = Q[C.tRX] * (1 - w) - 0.95 * w; Q[C.sR] = Q[C.sR] * (1 - w) + 0.12 * w; Q[C.tLX] = Q[C.tLX] * (1 - w) + 0.25 * w; }
          } else k._dripF = null;
          k._bakB = (k._bakB || 0) + (hedefB - (k._bakB || 0)) * (1 - Math.exp(-5 * dt));
          Q[C.kRY] += k._bakB * 0.75; Q[C.cRY] += k._bakB * 0.25;
          // kaleci topu tutuyorsa (top göğsünde): iki kolla göğsüne sarar, hafifçe sallanır — top havada süzülüyor gibi görünmesin
          let elde = 0;
          if (FT && k.kaleci && k.tip !== 'bilbo' && (k.animAd === 'dur' || k.animAd === 'kaleci_bekle' || kosuyor)) {
            const dx = FT.x - grup.position.x, dz = FT.z - grup.position.z;
            if (dx * dx + dz * dz < 0.36 && FT.y > 0.3 && FT.y < 0.8) elde = 1;
          }
          k._elde = (k._elde || 0) + (elde - (k._elde || 0)) * (1 - Math.exp(-10 * dt));
          const e = k._elde, ie = 1 - e;
          if (e > 0.01) {
            Q[C.aLX] = Q[C.aLX] * ie - 1.2 * e; Q[C.aRX] = Q[C.aRX] * ie - 1.2 * e; Q[C.aLY] = Q[C.aLY] * ie - 0.45 * e; Q[C.aRY] = Q[C.aRY] * ie + 0.45 * e;
            Q[C.aLZ] = Q[C.aLZ] * ie + 0.15 * e; Q[C.aRZ] = Q[C.aRZ] * ie - 0.15 * e; Q[C.fL] = Q[C.fL] * ie - 1.35 * e; Q[C.fR] = Q[C.fR] * ie - 1.35 * e;
            Q[C.kRX] = Q[C.kRX] * ie + 0.15 * e; Q[C.bRZ] += 0.05 * e * Math.sin(k.zaman * 3); Q[C.mutlu] = Math.max(Q[C.mutlu], 0.6 * e);
          }
        }
        // ŞUT düğmesi basılı tutulurken (güç toplanıyor) top bizdeki oyuncu bacağını geri çeker: vuruş bu kurulumdan savrulur
        const O = typeof OYUN !== 'undefined' ? OYUN : null;
        if (O && O.sutGuc > 0 && O.kontrol && O.kontrol.k === k && k.B && (kosuyor || k.animAd === 'dur')) {
          const g = 0.45 + 0.55 * sst(0, 1, O.sutGuc), ig = 1 - g;
          Q[C.tRX] = Q[C.tRX] * ig + 1.15 * g; Q[C.sR] = Q[C.sR] * ig + 1.5 * g; Q[C.tLX] = Q[C.tLX] * ig - 0.12 * g; Q[C.sL] = Q[C.sL] * ig + 0.35 * g;
          Q[C.aLZ] = Q[C.aLZ] * ig + 1.15 * g; Q[C.aRZ] = Q[C.aRZ] * ig - 0.9 * g; Q[C.aLX] = Q[C.aLX] * ig - 0.5 * g; Q[C.aRX] = Q[C.aRX] * ig + 0.4 * g;
          Q[C.cRY] = Q[C.cRY] * ig + 0.45 * g; Q[C.bRY] = Q[C.bRY] * ig - 0.25 * g; Q[C.bRX] = Q[C.bRX] * ig - 0.12 * g;
          Q[C.bY] = Q[C.bY] * ig - 0.045 * g + 0.012 * sst(0.85, 1, O.sutGuc) * Math.sin(k.zaman * 40); Q[C.kRX] = 0.25 * g; Q[C.sq] = -0.07 * g;
        }
        if (k._xf > 0) k._xf -= dt; const vurHizli = (k.animAd === 'sut' || k.animAd === 'pas') && k.at < (BAS_U[k.animAd] * TEK[k.animAd] + 0.12);   // vuruşun ilk anı: bacak topla birlikte hızla öne (geç kalmasın)
        const sert = k._xf > 0 ? 9 : vurHizli ? 50 : TEK[k.animAd] ? 22 : 11, w = 1 - Math.exp(-sert * dt);
        for (let i = C.bRX; i <= C.bRZ; i++) { const d = Q[i] - P[i]; if (d > Math.PI || d < -Math.PI) P[i] += Math.round(d / TAU) * TAU; }   // takla/dönüş sonrası geri sarmasın
        for (let i = 0; i < NCH; i++) P[i] += (Q[i] - P[i]) * w;
        if (k.animAd === 'dans') { P[C.bRY] = Q[C.bRY]; P[C.bRX] = Q[C.bRX]; P[C.bRZ] = Q[C.bRZ]; P[C.bX] = Q[C.bX]; P[C.bZ] = Q[C.bZ]; }   // dönüşler sıçramasın
        // yaylı ikincil hareket (kulak): dikey ivme ve dönüşe tepki
        const yy = P[C.bY], vy = (yy - k._py) / Math.max(dt, 1e-3); k._py = yy; const ay = (vy - k._vy) / Math.max(dt, 1e-3); k._vy = vy;
        const yay = k.yay; yay.vx += (-120 * yay.x - 9 * yay.vx + cl(ay, -40, 40) * 0.035 + k.hiz * 0.2) * dt; yay.x += yay.vx * dt; yay.x = cl(yay.x, -0.9, 0.9);
        yay.vz += (-120 * yay.z - 9 * yay.vz + d * 6) * dt; yay.z += yay.vz * dt; yay.z = cl(yay.z, -0.6, 0.6);
        // gövde
        piv.position.set(P[C.bX], pivY + P[C.bY], P[C.bZ]); piv.rotation.set(P[C.bRX], P[C.bRY], P[C.bRZ], 'YXZ');
        const sq = P[C.sq]; ezi.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);
        // modelin kendi güncellemesi (yüz, göz kırpma, saç) → sonra kemikler bizim pozumuzla
        if (yap.H) {
          const hs = k._hs || (k._hs = { move: 0, attack: -1, cast: -1, spin: false, hurt: 0, dead: false, cheer: false, idleT: 0 });
          hs.move = cl(k.hiz / 5, 0, 1);   // saçın yaylı ikincil hareketi hıza tepki versin (kemikleri sonra biz yazıyoruz)
          yap.H.update(dt, hs);
        } else if (yap.V) { yap.V.upd(dt, 0.5); }
        else if (yap.M && (k.tip === 'bilbo' || k.tip === 'piril')) {
          const st = k._st || (k._st = { speed: 0, happy: 0, sit: false, hop: 0, bark: 0 });
          const kos_ = k.animAd === 'kos' || k.animAd === 'dripling';
          st.speed = kos_ ? Math.max(k.hiz, 1.2) : 0; st.happy = P[C.mutlu]; st.sit = k.animAd === 'uzul'; st.hop = P[C.bY] > 0.05 ? 1 : 0;
          if (k.tip === 'bilbo') { st.pounce = (k.animAd === 'kaleci_atla' || k.animAd === 'ucarak_kurtar') ? Math.max(0, 1 - k.at * 1.5) : 0; st.bark = Math.max(0, (st.bark || 0) - dt); }
          try { yap.M.update(dt, st); } catch (e) { /* model kendi */ }
          if (k.tip === 'bilbo') bilboKemik(k, yap, P);
          if (k.tip === 'piril' && (k.animAd === 'kafa' || k.animAd === 'kaleci_atla' || k.animAd === 'ucan_kafa' || k.animAd === 'kafa_zipla')) {   // kanatlar açık, hızlı çırpar
            const W = k._kn || (k._kn = [yap.root.getObjectByName('wing1'), yap.root.getObjectByName('wing-1')]);
            const f = Math.sin(k.zaman * 24) * 0.55 * Math.min(1, k.at * 4);
            if (W[0]) W[0].rotation.z += 0.3 + f; if (W[1]) W[1].rotation.z -= 0.3 + f;
          }
          if (k.tip === 'piril') {   // Pırıl'ın kısa bacağı topa yetişsin: şut/pasta sağ bacak öne savrulur, çizgi film gibi biraz uzar, gövde topa doğru atılır
            const LG = k._lg || (k._lg = yap.root.getObjectByName('leg-1'));
            const vurus = k.animAd === 'sut' || k.animAd === 'pas';
            const ileri = vurus ? Math.max(0, -P[C.tRX]) : 0;
            k._lgU = (k._lgU || 0) + (ileri - (k._lgU || 0)) * (1 - Math.exp(-25 * dt));
            if (LG) { if (vurus) LG.rotation.x += P[C.tRX] * 1.15; LG.scale.set(1, 1 + 0.5 * Math.min(1.4, k._lgU), 1); }
            // Pırıl yerden ~0,4 m yüksekte süzülür: vuruşta topa doğru alçalıp atılsın (ayağı topun hizasına insin), sonra yine süzülür
            const env = vurus && k.at < BAS_U[k.animAd] * TEK[k.animAd] + 0.28 ? 1 : 0;
            k._lgE = (k._lgE || 0) + (env - (k._lgE || 0)) * (1 - Math.exp(-(env ? 30 : 8) * dt));
            piv.position.z += 0.1 * Math.min(1.4, k._lgU) + (vurus ? (k._lgK = k.animAd === 'sut' ? 0.4 : 0.3) : (k._lgK || 0.3)) * k._lgE;   // şutta ~15 cm daha atılır (ayak topa değsin)
            piv.position.y -= 0.42 * k._lgE;
          }
        }
        if (yap.M && yap.M.update && k.tip === 'baba') { try { yap.M.update(dt); } catch (e) { /* yok */ } }
        kemiklereUygula(k, P);
        if (elL) { const s = 1 + P[C.kol]; yap.B.armL.scale.set(1, s, 1); yap.B.armR.scale.set(1, s, 1); }   // kupada kollar çizgi film gibi uzar
        // Pırıl: kanat çırpma (kendi kemikleri) — durumdan bağımsız hafif süzülme
        // kupa
        if (k.animAd === 'kupa') {
          kupa.visible = true;
          if (elL && elR) {   // kupa iki elin arasında: kulplar ellerde
            grup.updateMatrixWorld(true); elL.getWorldPosition(_kA); elR.getWorldPosition(_kB); _kA.add(_kB).multiplyScalar(0.5); grup.worldToLocal(_kA);
            kupa.position.set(_kA.x, Math.max(_kA.y - 0.34 * kupa.scale.y, kupaY + P[C.bY] - 0.04), _kA.z);
          } else kupa.position.set(0, kupaY + P[C.bY] + boy * sq, 0.02);
          kupa.rotation.set(0, 0, Math.sin(k.zaman * 3.2) * 0.06);
        } else kupa.visible = false;
        return k;
      },
    };
    // yüz yönü başta
    k.guncelle(0.016, null);
    olaylariBagla();
    if (kim) KAYIT[kim] = k;
    if (!biz) { if (RAKIPLER.indexOf(k) < 0) RAKIPLER.push(k); if (RAKIPLER.length > 5) RAKIPLER.splice(0, RAKIPLER.length - 5); }
    return k;
  }

  const KARAKTER = { tipler: ['feza', 'piril', 'bilbo', 'baba', 'hala', 'ayi', 'penguen', 'tavsan'], takimlar: TAKIM, olustur, animler: ['el', 'dur', 'kos', 'dripling', 'pas', 'sut', 'kafa', 'kaleci_bekle', 'kaleci_atla', 'sevin', 'uzul', 'dans', 'kupa', 'zipla', 'kurtar', 'kapaklan', 'kosSevin', 'saril', 'karsila', 'kay'] };
  // Ek animasyon kaydı (src/anim_ek.js): ad, tek seferlik süre (sn; döngü ise 0), poz(k, Q, t, ops) — Q kanalları KARAKTER.C, Bilbo için bilbo(k, t) -> {on, arka, bas, ic}
  KARAKTER.kayit = KAYIT;   // salt okunur: test/ölçüm için kim → karakter
  KARAKTER.C = C; KARAKTER.REST = REST; KARAKTER.TEK = TEK; KARAKTER.VURUS = VURUS; KARAKTER.yard = { cl, sst: (typeof sst !== 'undefined' ? sst : null), bump: (typeof bump !== 'undefined' ? bump : null) };
  KARAKTER.ekAnim = function (ad, sure, pozFn, bilboFn, vurusOran) {
    if (sure) TEK[ad] = sure; if (vurusOran != null) VURUS[ad] = vurusOran;
    if (pozFn) EK_POZ[ad] = pozFn; if (bilboFn) EK_BILBO[ad] = bilboFn;
    if (KARAKTER.animler.indexOf(ad) < 0) KARAKTER.animler.push(ad);
  };
  if (typeof FUTBOL !== 'undefined' && FUTBOL.sistem) { try { FUTBOL.sistem('karakter', { baslat() {}, guncelle() {}, sifirla() {} }); } catch (e) { /* çekirdek yoksa */ } }
  return KARAKTER;
})();
if (typeof window !== 'undefined') window.KARAKTER = KARAKTER;
