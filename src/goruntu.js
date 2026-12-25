/* Çizgi roman boyası: MV.boya (3 basamak gölge + desen), MV.kontur (mürekkep çizgisi), yardımcı biçimler. Konseptten taşındı. Sahibi: motor ajanı. */
(function () {
  'use strict';
  const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, MUREKKEP = new THREE.Color('#2b1540');
  /* ---------- çizgi roman boyası ----------
     MV.boya({desen, isl, map, yum, cift, islak, r, u, bas, renk, saydam}) → MeshBasicMaterial (color, map, opacity, transparent çalışır)
       desen : GLSL; `c` (vec3, doğrusal renk) yazılır. Okunur: p=vP yerel konum, vNo yerel dikme, vU uv, vG göz uzayı konumu, px (bu noktada 1 pikselin yerel boyu).
               Yazılabilir: isl (parlama 0..1), duz (1 = düz kesit yüzü, gölge almaz), islak (kesit yüzünde ıslak ışık şeridi 0..1), kose (kullanılmıyor).
       isl   : iri parlama lekesi 0..1 (0.5) · yum: gölge basamağı yumuşaklığı (dinozorda ~.1) · cift: iki yüzlü · r: meyvenin yarıçapı (ıslak şerit ölçüsü)
       u     : {uAd: {value: sayı|Vector|Color|Texture}} kendi uniformların, otomatik bildirilir; sonra mat.userData.u.uAd.value ile değişir · bas: desen dışında tanımlanacak GLSL işlevleri
     GLSL yardımcıları: hs(vec2) rastgele, gr(vec2) gürültü, ks(eşik,x) kenarı yumuşak basamak, sb(eşik,x) hücreli desende güvenli basamak, R(r,g,b) 0-255 sRGB, doy(renk,k) doygunluk. */
  const ORTAK = `
  float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float gr(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
  float ks(float e,float x){ float w=length(vec2(dFdx(x),dFdy(x)))*.8+1e-5; return smoothstep(e-w,e+w,x); }
  float sb(float e,float x){ float w=clamp(length(vec2(dFdx(x),dFdy(x)))*.8,abs(e)*.05,abs(e)*.55)+1e-6; return smoothstep(e-w,e+w,x); } // hücre sınırındaki türev sıçraması çizgi yapmasın, uzakta kırpışmasın
  vec3 R(float r,float g,float b){ vec3 v=vec3(r,g,b)/255.; return mix(v/12.92,pow((v+.055)/1.055,vec3(2.4)),step(.04045,v)); }
  vec3 R(int r,int g,int b){ return R(float(r),float(g),float(b)); }
  vec3 doy(vec3 c,float k){ return max(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,k),0.); }
  `;
  MV.ortam = MV.ortam || { value: new THREE.Color(1, 1, 1) };           // ortak ışık rengi (gece hafif mavi): yer yazar; boya({ortam:false}) almaz
  const HEPSI = [];                                                   // bütün malzemeler (açılışta ısıtma için)
  const f = (x, n = 3) => (+x).toFixed(n), vec = c => `vec3(${f(c.r, 4)},${f(c.g, 4)},${f(c.b, 4)})`;
  const TUR = v => typeof v === 'number' ? 'float' : v === null || v.isTexture ? 'sampler2D' : v.isColor || v.isVector3 ? 'vec3' : v.isVector2 ? 'vec2' : v.isVector4 ? 'vec4' : v.isMatrix4 ? 'mat4' : v.isMatrix3 ? 'mat3' : 'float';
  function bildir(u) { let t = ''; for (const k in u) { const v = u[k].value; t += Array.isArray(v) ? `uniform ${TUR(v[0])} ${k}[${v.length}];\n` : `uniform ${TUR(v)} ${k};\n`; } return t; }
  function boya(o = {}) {
    if (o.map && !o.map.colorSpace) { o.map.colorSpace = THREE.SRGBColorSpace; o.map.needsUpdate = true; }
    if (o.map && o.map.anisotropy < 4) o.map.anisotropy = 4;
    const m = new THREE.MeshBasicMaterial({ color: o.renk || 0xffffff, map: o.map || null, side: o.cift ? THREE.DoubleSide : THREE.FrontSide, transparent: !!o.saydam });
    const u = m.userData.u = o.u || {}, yu = o.yum || 0, bildirim = bildir(u);
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u); if (o.ortam !== false) s.uniforms.uOrtam = MV.ortam;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vNo,vG,vN,vO; varying vec2 vU;')
        .replace(/#if defined \( USE_ENVMAP \) \|\| defined \( USE_SKINNING \)/, '#if 1')          // dikmeyi her zaman hesapla (şekil anahtarı, deri, çoğaltma dahil)
        .replace('#include <project_vertex>', `#include <project_vertex>
        vP=position; vNo=normal; vU=uv; vG=mvPosition.xyz; vN=transformedNormal;
        #ifdef USE_INSTANCING
          vO=(modelViewMatrix*instanceMatrix[3]).xyz;
        #else
          vO=modelViewMatrix[3].xyz;
        #endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vNo,vG,vN,vO; varying vec2 vU;\n' + (o.ortam === false ? '' : 'uniform vec3 uOrtam;\n') + bildirim + ORTAK + (o.bas || ''))
        .replace('#include <opaque_fragment>', `
        vec3 c=diffuseColor.rgb; float isl=${f(o.isl ?? 0.5)}, duz=0., kose=0., islak=${f(o.islak || 0)}; vec3 p=vP; float px=max(length(dFdx(vP)),length(dFdy(vP)));
        { ${o.desen || ''} }
        vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 g=normalize(-vG), L=vec3(-.4834,.6961,.5317);
        float d=dot(n,L), fr=1.-max(dot(n,g),0.), kab=1.-duz;
        ${yu > 0 ? `float a=smoothstep(${f(-.26 - yu)},${f(-.26 + yu)},d), b=smoothstep(${f(.22 - yu)},${f(.22 + yu)},d);` : `float a=ks(-.24,d), b=ks(.27,d);`}   // üç basamak
        a=max(a,duz); b=max(b,duz);
        vec3 gol=doy(c,1.22)*vec3(.54,.41,.62)+vec3(.008,.004,.050)*(.35+c.b), ort=doy(c,1.12)*vec3(.84,.76,.86)+vec3(.003,.0,.010); // sıcak mor, canlı gölge
        vec3 r=mix(mix(gol,ort,a),c,b);
        r=mix(r,min(c*1.14+vec3(.045,.038,.020),1.),kab*${yu > 0 ? 'smoothstep(.62,.90,d)' : 'ks(.80,d)'}*.75);           // güneş gören tepe
        float alt=dot(n,vec3(.66,-.66,.36));                                                                    // gölge kenarında gökyüzü yansıması
        r=mix(r,c*.66+vec3(.13,.22,.68)*(.30+.70*dot(c,vec3(.33))),kab*${yu > 0 ? 'smoothstep(.40,.85,fr)*smoothstep(.30,.85,alt)*.34' : 'ks(.60,fr)*ks(.52,alt)*.62'});
        vec3 h=normalize(L+g); float sp=dot(n,h), sp2=dot(n,normalize(h+vec3(-.20,-.36,.02)));
        r=mix(r,min(c*1.7+.06,1.),smoothstep(.80,.985,sp)*isl*kab*.45);                                                          // ıslak yumuşak ışıma
        r=mix(r,vec3(1.),${yu > 0 ? 'smoothstep(.93,.985,sp)' : 'max(ks(.966,sp),ks(.9935,sp2)*.92)'}*min(isl*1.05,1.)*kab);                               // iri leke + yanında minik leke
        { vec2 q=(vG.xy-vO.xy)/${f(o.r || 1)}; float s=dot(q,vec2(.82,.57))+dot(n.xy,vec2(.9,.5))*.9; // kesit yüzünde ekranla kayan iki ışık şeridi
          float se=(ks(.30,s)-ks(.44,s))+(ks(.50,s)-ks(.55,s)); r=mix(r,vec3(1.),se*islak*duz*.30); }
        outgoingLight=r${o.ortam === false ? '' : '*uOrtam'};
        #include <opaque_fragment>`);
    };
    const anahtar = [o.desen || '', o.bas || '', bildirim, o.isl ?? .5, yu, o.islak || 0, o.r || 1, o.ortam === false ? 0 : 1].join('|');
    m.customProgramCacheKey = () => anahtar; m.clone = () => { const k = boya(o); k.color.copy(m.color); k.opacity = m.opacity; k.transparent = m.transparent; k.side = m.side; return k; };
    HEPSI.push(m); return m;
  }
  /* ---------- mürekkep çizgisi ----------
     MV.kontur(kalınlık, {renk, geri, en}) ters yüz kabuk. Kalınlık z=0 düzleminde birim/100 (7 → .07 birim; 12 birimlik ekranda eskisiyle aynı).
     Yön `dn` özniteliğinden gelir (MV.yumusakN); dn'nin boyu = cismin yarıçapı × (iç bükey yerlerde küçülür) → minik parçada ince, ağız içinde ve göz çukurunda taşmaz, cisim küçülünce çizgi de küçülür.
     dn yoksa normal kullanılır. SkinnedMesh / InstancedMesh / şekil anahtarı kendiliğinden çalışır. geri: çizgiyi cismin yarıçapına oranla geriye iter (iç kıvrımlardan sızmasın). */
  const EKRAN = { value: new THREE.Vector2(1024, 1) };                // ekran yüksekliği (css piksel): çizgi en az 1.1 piksel
  function kontur(kalin = 7, o = {}) {
    const m = new THREE.MeshBasicMaterial({ color: o.renk || MUREKKEP, side: THREE.BackSide });
    m.onBeforeCompile = s => {
      s.uniforms.uK = { value: kalin * .01 }; s.uniforms.uE = EKRAN; s.uniforms.uGeri = { value: o.geri ?? -1 };
      s.vertexShader = `#include <common>
        #include <morphtarget_pars_vertex>
        #include <skinning_pars_vertex>
        uniform float uK,uGeri; uniform vec2 uE; attribute vec3 dn; attribute float ck; // ck: nokta başına kalınlık farkı (yoksa 0)
        void main(){
          #include <morphinstance_vertex>
          float oz=length(dn); vec3 objectNormal=dn/max(oz,1e-6); if(oz<1e-5){ oz=1.; objectNormal=normal; }
          #include <morphnormal_vertex>
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          vec4 bv=vec4(objectNormal*oz,0.);
          #ifdef USE_INSTANCING
            bv=instanceMatrix*bv;
          #endif
          float boy=length((modelViewMatrix*bv).xyz);                 // cismin ekrandaki yarıçapı (birim)
          #include <defaultnormal_vertex>
          vec3 kn=transformedNormal;
          #ifdef FLIP_SIDED
            kn=-kn;
          #endif
          kn=normalize(kn);
          #include <begin_vertex>
          #include <morphtarget_vertex>
          #include <skinning_vertex>
          #include <project_vertex>
          vec2 kd=kn.xy/max(length(kn.xy),1e-4); kd*=.94+.20*dot(kd,vec2(.6,-.8));                               // gölge tarafında azıcık dolgun
          float per=projectionMatrix[2][3]!=0.?1./max(-mvPosition.z,.01):1., k=uK*(1.+ck)*projectionMatrix[1][1]*per;    // düşey NDC
          k=min(max(k,2.2/uE.x),boy*.30*projectionMatrix[1][1]*per);
          #ifdef USE_SKINNING
            float ge=uGeri<0.?.16:uGeri;
          #else
            float ge=uGeri<0.?.035:uGeri;
          #endif
          vec4 q=projectionMatrix*vec4(mvPosition.xy,mvPosition.z-ge*boy,1.);
          gl_Position.z=q.z/q.w*gl_Position.w;
          gl_Position.xy+=kd*k*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.)*gl_Position.w;
        }`;
      s.fragmentShader = `uniform vec3 diffuse; uniform float opacity; void main(){ gl_FragColor=vec4(diffuse,opacity);
        #include <colorspace_fragment>
        }`;
    };
    m.customProgramCacheKey = () => 'kontur2'; m.clone = () => { const k = kontur(kalin, o); k.color.copy(m.color); k.opacity = m.opacity; k.transparent = m.transparent; return k; };
    HEPSI.push(m); return m;
  }
  /* ---------- çizgi için sade üçgenler (yalnız iPad): aynı nokta tamponları, daha az üçgenli dizin. Kenar birleştirme (karesel hata); var olan noktalar kullanıldığından deri ve şekil anahtarları bozulmaz.
     MV.sadeGeo(geo, oran) → geo'nun öznitelik tamponlarını paylaşan yeni geometri (önbellekli). HEMEN döner: önce tam dizinle çizilir, hesap arka plandaki işçide (Worker) biter bitmez dizini sadesiyle değişir; ekran donmaz.
     MV.sadeBekle() → bekleyen hesaplar bitince. Oyun sırasında dizini değişen ağlarda kullanma. ---------- */
  function sadeHesap(d) { // saf hesap: işçide de ana iş parçacığında da çalışır. d: {X: birim boya indirilmiş noktalar, I: dizin, si, sw: deri, oy: nokta başına şekil anahtarı oynaması, oran}
    const X = d.X, I = d.I, n = X.length / 3, kim = new Int32Array(n), M = new Map(), e = 6e4; let x0 = 1e9, y0 = 1e9, z0 = 1e9; for (let i = 0; i < n; i++) { x0 = Math.min(x0, X[i * 3]); y0 = Math.min(y0, X[i * 3 + 1]); z0 = Math.min(z0, X[i * 3 + 2]); }
    for (let i = 0; i < n; i++) { const k = (Math.round((X[i * 3] - x0) * e) * 131072 + Math.round((X[i * 3 + 1] - y0) * e)) * 131072 + Math.round((X[i * 3 + 2] - z0) * e), v = M.get(k); if (v === undefined) M.set(k, i); kim[i] = v === undefined ? i : v; }
    const F = [], KF = new Map(); for (let i = 0; i < I.length; i += 3) { const a = kim[I[i]], b = kim[I[i + 1]], c = kim[I[i + 2]]; if (a === b || b === c || c === a) continue; const f = F.length; F.push([a, b, c]); for (const v of [a, b, c]) { let s = KF.get(v); if (!s) KF.set(v, s = new Set()); s.add(f); } }
    const dik = (a, b, c) => { a *= 3; b *= 3; c *= 3; const ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = X[b + 2] - X[a + 2], vx = X[c] - X[a], vy = X[c + 1] - X[a + 1], vz = X[c + 2] - X[a + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
    const Q = new Map(), qe = (v, q) => { let t = Q.get(v); if (!t) Q.set(v, t = new Float64Array(10)); for (let i = 0; i < 10; i++) t[i] += q[i]; };
    F.forEach(([a, b, c]) => { let [x, y, z] = dik(a, b, c); const l = Math.hypot(x, y, z) || 1e-12; x /= l; y /= l; z /= l; const d = -(x * X[a * 3] + y * X[a * 3 + 1] + z * X[a * 3 + 2]), w = l, q = [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d].map(t => t * w); qe(a, q); qe(b, q); qe(c, q); });
    const E = new Map(); F.forEach(f => { for (let j = 0; j < 3; j++) { const a = f[j], b = f[(j + 1) % 3], k = a < b ? a * n + b : b * n + a; E.set(k, (E.get(k) || 0) + 1); } }); const sabit = new Set(); E.forEach((s, k) => { if (s !== 2) { sabit.add(Math.floor(k / n)); sabit.add(k % n); } });
    const si = d.si, sw = d.sw, OY = d.oy;
    const deri = (a, b) => { if (!si) return 0; let t = 0; for (let i = 0; i < 4; i++) { const k = si[a * 4 + i], w = sw[a * 4 + i]; let o = 0; for (let j = 0; j < 4; j++) if (si[b * 4 + j] === k) o += sw[b * 4 + j]; t += Math.max(0, w - o); } return t; };
    const bedel = (a, b) => { const q = Q.get(a), r = Q.get(b), x = X[b * 3], y = X[b * 3 + 1], z = X[b * 3 + 2], s = i => q[i] + r[i], u = Math.hypot(x - X[a * 3], y - X[a * 3 + 1], z - X[a * 3 + 2]); // a, b'ye taşınır
      return Math.abs(s(0) * x * x + 2 * s(1) * x * y + 2 * s(2) * x * z + 2 * s(3) * x + s(4) * y * y + 2 * s(5) * y * z + 2 * s(6) * y + s(7) * z * z + 2 * s(8) * z + s(9)) + u * u * (1e-6 + 4e-5 * deri(a, b) + (OY ? 6e-4 * Math.abs(OY[a] - OY[b]) : 0)); };
    const H = [], it = (o) => { let i = H.push(o) - 1; while (i) { const u = (i - 1) >> 1; if (H[u][0] <= o[0]) break; H[i] = H[u]; i = u; } H[i] = o; }, cek = () => { const t = H[0], o = H.pop(); if (H.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= o[0]) break; H[i] = H[c]; i = c; } H[i] = o; } return t; };
    const sur = new Map(), S = v => sur.get(v) || 0, kom = v => { const s = new Set(); KF.get(v).forEach(f => F[f].forEach(w => { if (w !== v) s.add(w); })); return s; }, koy = (a, b) => { if (!sabit.has(a)) it([bedel(a, b), a, b, S(a), S(b)]); };
    E.forEach((_, k) => { const a = Math.floor(k / n), b = k % n; koy(a, b); koy(b, a); }); let say = F.length; const hedef = Math.max(200, say * d.oran);
    while (say > hedef && H.length) { const [c, a, b, sa, sb] = cek(); if (c > 4e-6) break; if (!KF.has(a) || !KF.has(b) || S(a) !== sa || S(b) !== sb) continue;
      const ka = kom(a), kb = kom(b); let or = 0; ka.forEach(v => { if (kb.has(v)) or++; }); if (or !== 2) continue; let ters = false;
      KF.get(a).forEach(f => { const t = F[f]; if (ters || t.includes(b)) return; const o = dik(...t), y = dik(...t.map(v => v === a ? b : v)); if (o[0] * y[0] + o[1] * y[1] + o[2] * y[2] <= .25 * Math.hypot(...o) * Math.hypot(...y)) ters = true; }); if (ters) continue;
      KF.get(a).forEach(f => { const t = F[f]; if (t.includes(b)) { t.forEach(v => { if (v !== a) KF.get(v).delete(f); }); F[f] = null; say--; } else { t[t.indexOf(a)] = b; KF.get(b).add(f); } }); KF.delete(a); qe(b, Q.get(a)); sur.set(b, S(b) + 1); kom(b).forEach(v => { koy(b, v); koy(v, b); });
    }
    const J = F.filter(Boolean).flat(); return n > 65535 ? new Uint32Array(J) : new Uint16Array(J);
  }
  const SADE = new WeakMap(), SB = new WeakMap(), isler = new Map(); let isci, isNo = 0, bitince = []; // SB: geometri → hesabın sözü
  function isciYolla(d) { // işçi yoksa (çok eski tarayıcı) hesabı kendi nefesinde burada yapar
    if (isci === undefined) try { const u = URL.createObjectURL(new Blob([sadeHesap.toString() + ';onmessage=e=>{const J=sadeHesap(e.data);postMessage({no:e.data.no,J},[J.buffer])}'], { type: 'text/javascript' })); isci = new Worker(u); isci.onmessage = e => { const b = isler.get(e.data.no); if (b) b.ok(e.data.J); };
      isci.onerror = () => { isci = null; isler.forEach(b => burada(b)); }; } catch (e) { isci = null; }
    return new Promise(ok => { const b = { d, ok: J => { isler.delete(d.no); ok(J); } }; isler.set(d.no = ++isNo, b); isci ? isci.postMessage(d) : burada(b); });
  }
  async function burada(b) { if (b.alindi) return; b.alindi = true; await MV.nefes(0); b.ok(sadeHesap(b.d)); }
  function sadeBekle() { return isler.size ? new Promise(t => bitince.push(t)) : Promise.resolve(); }
  function sadeGeo(g, oran = .4) {
    if (MV.pc || !g.index || g.index.count < 900 || g.groups.length > 1 || g.drawRange.count !== Infinity || g.index.usage === THREE.DynamicDrawUsage) return g; if (SADE.has(g)) return SADE.get(g);
    const p = g.attributes.position, n = p.count; g.computeBoundingBox(); const bb = g.boundingBox, boy = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z) || 1, X = new Float64Array(n * 3); for (let i = 0; i < n; i++) { X[i * 3] = p.getX(i) / boy; X[i * 3 + 1] = p.getY(i) / boy; X[i * 3 + 2] = p.getZ(i) / boy; }
    const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, mo = g.morphAttributes.position || [], d = { X, I: Uint32Array.from(g.index.array), oran };
    if (si) { d.si = new Uint16Array(n * 4); d.sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { d.si[i * 4 + j] = si.getComponent(i, j); d.sw[i * 4 + j] = sw.getComponent(i, j); } }
    if (mo.length && g.morphTargetsRelative) { d.oy = new Float32Array(n); for (let i = 0; i < n; i++) { let t = 0; for (const m of mo) t += Math.hypot(m.getX(i), m.getY(i), m.getZ(i)); d.oy[i] = t / boy; } }
    const y = new THREE.BufferGeometry(); for (const k in g.attributes) y.setAttribute(k, g.attributes[k]); for (const k in g.morphAttributes) y.morphAttributes[k] = g.morphAttributes[k]; y.morphTargetsRelative = g.morphTargetsRelative; y.setIndex(g.index); y.boundingBox = g.boundingBox; if (g.boundingSphere) y.boundingSphere = g.boundingSphere;
    SB.set(y, isciYolla(d).then(J => { y.setIndex(new THREE.BufferAttribute(J, 1)); SB.delete(y); Promise.resolve().then(() => { if (!isler.size) { const B = bitince; bitince = []; B.forEach(t => t()); } }); }));
    SADE.set(g, y); SADE.set(y, y); return y;
  }
  /* aynı cismin birkaç çizgisini tek çağrıda çizmek için birleştirir. L: [{geo, kalin}], k0: malzemenin kalınlığı (MV.kontur(k0) ile kullan) */
  function konturBirles(L, k0) {
    const P = [], D = [], N = [], C = [], I = [], K = [], B = []; for (const { geo, kalin } of L) { if (!geo.attributes.dn) yumusakN(geo); const g = sadeGeo(geo), p = g.attributes.position, n = g.attributes.normal, d = g.attributes.dn, b = P.length / 3, x = g.index; K.push([g, b]); if (SB.has(g)) B.push(SB.get(g)); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); D.push(d.getX(i), d.getY(i), d.getZ(i)); C.push(kalin / k0 - 1); } const m = x ? x.count : p.count; for (let i = 0; i < m; i++) I.push(b + (x ? x.getX(i) : i)); }
    const g = new THREE.BufferGeometry(), F = (a, c) => new THREE.Float32BufferAttribute(a, c); g.setAttribute('position', F(P, 3)); g.setAttribute('normal', F(N, 3)); g.setAttribute('dn', F(D, 3)); g.setAttribute('ck', F(C, 1)); g.setIndex(I); g.computeBoundingSphere(); SADE.set(g, g);
    if (B.length) Promise.all(B).then(() => { const J = []; for (const [q, b] of K) { const x = q.index, m = x ? x.count : q.attributes.position.count; for (let i = 0; i < m; i++) J.push(b + (x ? x.getX(i) : i)); } g.setIndex(J); });
    return g;
  }
  const KP = {}, konturP = k => KP[k] || (KP[k] = kontur(k));         // MV.parca'nın paylaşılan çizgileri: rengini/saydamlığını değiştireceksen kendi MV.kontur()'unu kullan
  /* birleşik köşe dikmeleri: aynı yerdeki noktalar tek yön alır (kontur kopmaz); boyu = yarıçap × iç bükeylik payı */
  function yumusakN(g) {
    const p = g.attributes.position, n = p.count, I = g.index ? g.index.array : null, ni = I ? I.length : n, X = new Float32Array(n * 3), kim = new Int32Array(n), M = new Map();
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let i = 0; i < n; i++) { const x = X[i * 3] = p.getX(i), y = X[i * 3 + 1] = p.getY(i), z = X[i * 3 + 2] = p.getZ(i); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const cap = Math.max(1e-6, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2), boy = Math.max(1e-6, Math.max(x1 - x0, y1 - y0, z1 - z0) / 2), e = 6e4 / (cap * 2); let nk = 0;
    for (let i = 0; i < n; i++) { const k = (Math.round((X[i * 3] - x0) * e) * 131072 + Math.round((X[i * 3 + 1] - y0) * e)) * 131072 + Math.round((X[i * 3 + 2] - z0) * e); let v = M.get(k); if (v === undefined) M.set(k, v = nk++); kim[i] = v; }
    const N = new Float32Array(nk * 3), P = new Float32Array(nk * 3), W = new Float32Array(nk), S = new Float32Array(nk); for (let i = 0; i < n; i++) { const k = kim[i] * 3; P[k] = X[i * 3]; P[k + 1] = X[i * 3 + 1]; P[k + 2] = X[i * 3 + 2]; }
    const T = [0, 0, 0];
    for (let i = 0; i + 2 < ni; i += 3) { // yüz dikmesi, köşe açısıyla ağırlıklı
      T[0] = kim[I ? I[i] : i] * 3; T[1] = kim[I ? I[i + 1] : i + 1] * 3; T[2] = kim[I ? I[i + 2] : i + 2] * 3; if (T[0] === T[1] || T[1] === T[2] || T[2] === T[0]) continue;
      const ax = P[T[1]] - P[T[0]], ay = P[T[1] + 1] - P[T[0] + 1], az = P[T[1] + 2] - P[T[0] + 2], bx = P[T[2]] - P[T[0]], by = P[T[2] + 1] - P[T[0] + 1], bz = P[T[2] + 2] - P[T[0] + 2]; let cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx; const l = Math.hypot(cx, cy, cz); if (l < 1e-12) continue; cx /= l; cy /= l; cz /= l;
      for (let j = 0; j < 3; j++) { const a = T[j], b = T[(j + 1) % 3], c = T[(j + 2) % 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], w = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy + uz * vz) / (Math.hypot(ux, uy, uz) * Math.hypot(vx, vy, vz) || 1)))); N[a] += cx * w; N[a + 1] += cy * w; N[a + 2] += cz * w; }
    }
    { // açık kenarlarda (kapanmamış uç) çizgi kenarın dışına da taşsın
      const E = new Map(); for (let i = 0; i + 2 < ni; i += 3) for (let j = 0; j < 3; j++) { const a = kim[I ? I[i + j] : i + j], b = kim[I ? I[i + (j + 1) % 3] : i + (j + 1) % 3], c = kim[I ? I[i + (j + 2) % 3] : i + (j + 2) % 3]; if (a === b || b === c || c === a) continue; const k = a < b ? a * nk + b : b * nk + a; E.set(k, E.has(k) ? -1 : c); }
      E.forEach((c, k) => { if (c < 0) return; const a = Math.floor(k / nk) * 3, b = (k % nk) * 3; c *= 3; let ex = P[b] - P[a], ey = P[b + 1] - P[a + 1], ez = P[b + 2] - P[a + 2], l = Math.hypot(ex, ey, ez) || 1; ex /= l; ey /= l; ez /= l; let dx = P[a] - P[c], dy = P[a + 1] - P[c + 1], dz = P[a + 2] - P[c + 2]; const s = dx * ex + dy * ey + dz * ez; dx -= s * ex; dy -= s * ey; dz -= s * ez; l = Math.hypot(dx, dy, dz) || 1; for (const v of [a, b]) { N[v] += dx / l * 1.6; N[v + 1] += dy / l * 1.6; N[v + 2] += dz / l * 1.6; } });
    }
    for (let k = 0; k < nk; k++) { const l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1; N[k * 3] /= l; N[k * 3 + 1] /= l; N[k * 3 + 2] /= l; }
    const kenar = (a, b) => { const A = a * 3, B = b * 3, dx = P[B] - P[A], dy = P[B + 1] - P[A + 1], dz = P[B + 2] - P[A + 2], q = 2 * boy / Math.max(1e-12, dx * dx + dy * dy + dz * dz); S[a] += Math.max(-8, Math.min(8, (N[A] * dx + N[A + 1] * dy + N[A + 2] * dz) * q)); W[a]++; };
    for (let i = 0; i + 2 < ni; i += 3) { const a = kim[I ? I[i] : i], b = kim[I ? I[i + 1] : i + 1], c = kim[I ? I[i + 2] : i + 2]; if (a === b || b === c || c === a) continue; kenar(a, b); kenar(b, a); kenar(b, c); kenar(c, b); kenar(c, a); kenar(a, c); }
    const D = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = kim[i], h = W[k] ? S[k] / W[k] : 0, y = MV.yum(1.6, 5, h), u = boy * (1 - .85 * y); D[i * 3] = N[k * 3] * u; D[i * 3 + 1] = N[k * 3 + 1] * u; D[i * 3 + 2] = N[k * 3 + 2] * u; }
    g.setAttribute('dn', new THREE.BufferAttribute(D, 3)); return g;
  }
  /* var olan ağa (Mesh / SkinnedMesh / InstancedMesh, şekil anahtarlı da olur) çizgi ekler; çizgi ağın çocuğu olur ve onu izler. MV.konturEkle(ağ, kalınlık, {renk, geri}) → çizgi ağı */
  function konturEkle(a, kalin = 7, o) {
    const g = a.geometry, mat = o ? kontur(kalin, o) : konturP(kalin); if (!g.attributes.dn) yumusakN(g); let k; const cg = sadeGeo(g);
    if (a.isSkinnedMesh) { k = new THREE.SkinnedMesh(cg, mat); k.bindMode = a.bindMode; k.bind(a.skeleton, a.bindMatrix); }
    else if (a.isInstancedMesh) { k = new THREE.InstancedMesh(cg, mat, 1); k.instanceMatrix = a.instanceMatrix; Object.defineProperty(k, 'count', { get: () => a.count, set() { } }); }
    else k = new THREE.Mesh(cg, mat);
    if (a.morphTargetInfluences) { k.morphTargetInfluences = a.morphTargetInfluences; k.morphTargetDictionary = a.morphTargetDictionary; }
    k.frustumCulled = a.frustumCulled; k.renderOrder = a.renderOrder; k.name = 'kontur'; a.add(k); return k;
  }
  function parca(g, mat, kalin = 7) { const o = new THREE.Group(); o.add(new THREE.Mesh(g, mat)); if (kalin) { if (!g.attributes.dn) yumusakN(g); o.add(new THREE.Mesh(sadeGeo(g), konturP(kalin))); } return o; }
  function supur(n, kes, merkez, en, boy, cer) { // merkez(t), en(t), boy(t), cer(t)→{x,y} eksenleri; kapalı süpürme
    const P = [], U = [], I = [];
    for (let i = 0; i <= n; i++) { const t = i / n, m = merkez(t), c = cer(t); for (let j = 0; j <= kes; j++) { const a = j / kes * 2 * PI, x = Math.cos(a) * en(t), y = Math.sin(a) * boy(t); P.push(m.x + c.x.x * x + c.y.x * y, m.y + c.x.y * x + c.y.y * y, m.z + c.x.z * x + c.y.z * y); U.push(j / kes, t); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < kes; j++) { const a = i * (kes + 1) + j, b = a + kes + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    for (const [i, t] of [[0, 0], [n, 1]]) { const m = merkez(t), o = P.length / 3; P.push(m.x, m.y, m.z); U.push(.5, t); for (let j = 0; j < kes; j++) { const a = i * (kes + 1) + j; i ? I.push(o, a, a + 1) : I.push(o, a + 1, a); } } // uçları kapat (çizgi uçta kopmasın)
    let yon = 0; const Y = (a, k) => P[a * 3 + k]; for (let q = 0; q < n * kes * 6; q += 3) { const [a, b, c] = [I[q], I[q + 1], I[q + 2]], m = merkez(Math.floor(a / (kes + 1)) / n), ux = Y(b, 0) - Y(a, 0), uy = Y(b, 1) - Y(a, 1), uz = Y(b, 2) - Y(a, 2), vx = Y(c, 0) - Y(a, 0), vy = Y(c, 1) - Y(a, 1), vz = Y(c, 2) - Y(a, 2); yon += (uy * vz - uz * vy) * (Y(a, 0) - m.x) + (uz * vx - ux * vz) * (Y(a, 1) - m.y) + (ux * vy - uy * vx) * (Y(a, 2) - m.z); }
    if (yon < 0) for (let q = 0; q < I.length; q += 3) { const a = I[q + 1]; I[q + 1] = I[q + 2]; I[q + 2] = a; } // eksen takımı solak verilse de yüzler dışa baksın
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  /* yaprak: kökten y yönünde çıkar, +z'ye kıvrılır */
  function yaprak(L, w, egri, kalin = .05, uc = 1) {
    const M = t => V(0, L * Math.sin(egri * t) / (egri || 1e-3), L * (1 - Math.cos(egri * t)) / (egri || 1e-3));
    return supur(16, 10, M, t => w * Math.pow(Math.sin(PI * Math.pow(.06 + t * .94, .62 * uc)), .9) + .004, t => kalin * (1 - t) + .006, t => { const a = egri * t; return { x: V(-1, 0, 0), y: V(0, -Math.sin(a), Math.cos(a)) }; });
  }
  const YES = boya({ isl: 0, desen: `c=mix(R(38.,150.,70.),R(140.,220.,70.),vU.y); float od=abs(fract(vU.x*2.+.0)-.5); c=mix(c,R(24.,110.,66.),(1.-ks(.055,od))*step(vU.y,.9)*.8);` });

  /* ---------- ısıtma: her malzeme, doku ve geometri bir kez gerçekten çizilir; oyun sırasında derleme/yükleme takılması olmaz. Hepsi MV.nefes() ile minik parçalara bölünür, derleme ekran kartında koşut yürür.
     await MV.isitParca(nesne): sonradan gelen nesne (yavru, yer, yumurta). Sahnede olmayabilir ya da görünmez olabilir; iş bitince göster.   MV.isitilacak.push(nesne): açılışta ısınacak, sahnede olmayan havuz nesneleri ---------- */
  MV.isitilacak = [];
  const derlendi = new WeakSet(), dokuldu = new WeakSet(), ara = new THREE.Scene(), ciziliyor = o => (o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material, mats = o => Array.isArray(o.material) ? o.material : [o.material];
  const bekle = ms => new Promise(t => setTimeout(t, ms));
  function agacla(n) { const L = []; n.traverse(o => { if (ciziliyor(o)) L.push(o); }); return L; }
  /* gölgelendiricileri ekran kartına yollar, bitmesini beklemez */
  async function derle(n) {
    const c = MV.ctx; for (const o of agacla(n)) { if (derlendi.has(o)) continue; derlendi.add(o); c.cizici.compile({ traverse: f => f(o), traverseVisible() { } }, c.kamera, c.sahne); await MV.nefes(); }
  }
  async function derlemeBitsin(pay) { const P = MV.ctx.cizici.info.programs, t = performance.now(); for (;;) { let n = 0; for (const p of P) if (p.isReady()) n++; if (pay) pay(n / P.length); if (n >= P.length || performance.now() - t > 15000) return; await bekle(8); } }
  /* L'dekileri (aynı ağaçtan) ekranın köşesindeki tek noktaya çizer: tampon, doku ve ekran kartı boru hattı hazır olur, görüntü değişmez */
  const v4 = new THREE.Vector4();
  function gizliCiz(L) {
    const c = MV.ctx, r = c.cizici, k = c.kamera, eski = []; let ust = L[0]; while (ust.parent) ust = ust.parent; const S = ust.isScene ? ust : ara; if (S === ara) ara.add(ust);
    const maske = k.layers.mask, st = r.getScissorTest(); r.getScissor(v4);
    try {
      for (const o of L) { eski.push([o, o.visible, o.frustumCulled, o.layers.mask, o.isInstancedMesh ? o.count : 0]); for (let p = o.parent; p && p !== S; p = p.parent) if (!p.visible) { eski.push([p, false, p.frustumCulled, p.layers.mask, p.isInstancedMesh ? p.count : 0]); p.visible = true; } o.visible = true; o.frustumCulled = false; o.layers.set(31); if (o.isInstancedMesh && !o.count) { o.count = 1; if (!o.count && o.parent.isInstancedMesh) { eski.push([o.parent, o.parent.visible, o.parent.frustumCulled, o.parent.layers.mask, 0]); o.parent.count = 1; } } }
      k.layers.set(31); r.setScissor(0, 0, 1, 1); r.setScissorTest(true); r.render(S, k);
    } finally {
      for (let i = eski.length - 1; i >= 0; i--) { const [o, v, f, m, n] = eski[i]; o.visible = v; o.frustumCulled = f; o.layers.mask = m; if (o.isInstancedMesh) o.count = n; } k.layers.mask = maske; r.setScissor(v4); r.setScissorTest(st); if (S === ara) ara.remove(ust);
    }
  }
  async function dokular(L) { for (const o of L) for (const m of mats(o)) { const D = [m.map], u = m.uniforms || m.userData.u; for (const k in u || {}) if (u[k]) D.push(u[k].value); for (const t of D) if (t && t.isTexture && !t.isRenderTargetTexture && t.image && !dokuldu.has(t)) { dokuldu.add(t); MV.ctx.cizici.initTexture(t); await MV.nefes(3); } } }
  async function isitParca(n, pay) { // pay(0..1): ilerleme
    if (!MV.ctx || !n) return; const L = agacla(n); if (!L.length) return; await derle(n); await derlemeBitsin(); await sadeBekle(); await MV.nefes(0); await dokular(L);
    for (let i = 0; i < L.length; i++) { await MV.nefes(3); try { gizliCiz([L[i]]); } catch (e) { MV.hata(e, 'ısıtma'); } if (pay) pay((i + 1) / L.length); }
  }
  MV.isit = async function (pay) {
    const c = MV.ctx, r = c.cizici, gl = r.getContext(), G = new THREE.SphereGeometry(.2, 6, 4), H = new THREE.Group(), gor = new Set(); yumusakN(G); pay = pay || (() => { });
    await derle(c.sahne); const T = MV.meyve && MV.meyve.tanim || {}, ad = Object.keys(T);
    for (let i = 0; i < ad.length; i++) { const t = ad[i]; try { H.add(MV.meyve.uret(t, 1).grup); if (T[t].iri) H.add(MV.meyve.uret(t, 2).grup); const d = T[t].dilim; (T[t].ekler || []).concat(d && d.geo ? [d] : []).forEach(e => { const y = sadeGeo(e.geo); if (y !== e.geo) H.add(new THREE.Mesh(y, konturP(7))); }); if (d && d.geo) H.add(new THREE.Mesh(d.geo, d.mat)); if (T[t].ic) H.add(new THREE.Mesh(G, T[t].ic)); } catch (e) { MV.hata(e, 'ısıtma ' + t); } await derle(H); pay(.2 * (i + 1) / ad.length); }
    MV.isitilacak.forEach(o => { if (!o.parent) H.add(o); }); [c.sahne, H].forEach(k => k.traverse(o => { if (o.material) mats(o).forEach(m => gor.add(m)); }));
    HEPSI.forEach(m => { if (!gor.has(m)) H.add(new THREE.Mesh(G, m)); }); await derle(H); await derlemeBitsin(k => pay(.2 + .45 * k));
    await isitParca(c.sahne, k => pay(.65 + .2 * k)); await isitParca(H, k => pay(.85 + .14 * k)); H.clear();
    if (gl.fenceSync) { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t = performance.now(); gl.flush(); while (gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() - t < 4000) await bekle(5); gl.deleteSync(f); } // ekran kartı bitirsin, ama ekranı bekletmeden
    MV.programSayisi = r.info.programs.length; pay(1);
  };

  MV.hiz = MV.hiz || { acik: false, karakter: async () => { }, cisim: g => g, yer: async () => { }, topla() { }, bekle: async () => { }, blokDizin: () => null }; // iPad hafifletmesi: src/hiz.js doldurur (deneme sayfalarında yoksa etkisiz)
  Object.assign(MV, { derle, isitParca, sadeBekle, boya, kontur, konturP, konturEkle, sadeGeo, konturBirles, yumusakN, parca, ekranOlcu: EKRAN, boyalar: HEPSI, bildir, supur, yaprak, GLSL: ORTAK, MUREKKEP, YES });
})();
