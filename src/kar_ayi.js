/* AYICIKLAR (turkuaz takım) + üç rakibin ortak forma boyacısı (window.RAKIP; penguen ve tavşan da kullanır, bu dosya önce yüklenir).
   Model: model/ayicik.js (papyon ayıklanır). KAR.tanim('ayi', …): iskelet.js oynatır. Sahibi: rakipler ajanı. */
/* ---------- üç rakip takımın ortak forma boyacısı ----------
   Forma ayrı ağ değildir: gövdenin forma altı noktaları biraz şişirilir, kumaş gölgelendiricide boyanır (gövdeye hiç batmaz, ek çizim yok).
   fo özniteliği: x = gövde/kol payı, y = kol boyunca yer (0 omuz .. 1 el), z = giyilmez pay (kuyruk), w = baş payı. */
window.RAKIP = (function () {
  'use strict';
  const kis = (x, a, b) => Math.min(b, Math.max(a, x)), yum = (a, b, x) => { const t = kis((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  let rakam = null;
  function rakamlar() { // 0-9 tek dokuda: beyaz iç, mor kenar maskesi (r = iç, g = kenar)
    if (rakam) return rakam; const t = document.createElement('canvas'); t.width = 1280; t.height = 160; const x = t.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1280, 160);
    x.font = '900 138px "Arial Rounded MT Bold","Arial Black",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    for (let i = 0; i < 10; i++) { x.strokeStyle = '#0f0'; x.lineWidth = 24; x.strokeText(i, i * 128 + 64, 86); x.fillStyle = '#ff0'; x.fillText(i, i * 128 + 64, 86); }
    rakam = new THREE.CanvasTexture(t); rakam.colorSpace = THREE.NoColorSpace; rakam.anisotropy = 4; return rakam;
  }
  /* o: {ayikla: Set(kemik), kalin, bel, kol, paca, giyilmez: Set, bas: Set, buyut} ; B0: kemik adı → bağlama duruşu konumu */
  function giydir(ag, o) {
    const g = ag.geometry, ad = ag.skeleton.bones.map(b => b.name), si = g.attributes.skinIndex, sw = g.attributes.skinWeight, P = g.attributes.position, n = P.count, G = (a, i, k) => a.getComponent(i, k), B0 = {};
    ag.skeleton.bones.forEach((b, i) => { const m = ag.skeleton.boneInverses[i].clone().invert(); B0[b.name] = new THREE.Vector3().setFromMatrixPosition(m); });
    const pay = (i, f) => { let t = 0; for (let k = 0; k < 4; k++) if (f(ad[G(si, i, k)])) t += G(sw, i, k); return t; };
    if (o.ayikla) { const I = g.index.array, J = [], c = new Uint8Array(n); for (let i = 0; i < n; i++) c[i] = pay(i, a => o.ayikla.test(a)) > .5 ? 1 : 0; for (let i = 0; i < I.length; i += 3) if (c[I[i]] + c[I[i + 1]] + c[I[i + 2]] < 2) J.push(I[i], I[i + 1], I[i + 2]); g.setIndex(J); }
    if (o.tutam) { const T = o.tutam; for (let i = 0; i < n; i++) if (P.getY(i) > T.y && Math.abs(P.getX(i)) < .078 && pay(i, a => /^kulak/.test(a)) < .1) P.setY(i, T.y + (P.getY(i) - T.y) * T.k); } // kulak arası tüy boynuz gibi durmasın
    if (o.erit) { // gövdeyle tek parça olan süsü (papyon) sil: noktaları çevresindeki göğsün üstüne gerginleşir
      const I = g.index.array, M = new Map(), kim = new Int32Array(n), N = g.attributes.normal; for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 2e4) + '_' + Math.round(P.getY(i) * 2e4) + '_' + Math.round(P.getZ(i) * 2e4); if (!M.has(k)) M.set(k, i); kim[i] = M.get(k); }
      const oz = new Map(); for (let i = 0; i < n; i++) if (pay(i, a => o.erit.test(a)) > .04) oz.set(kim[i], new Set()); for (let d = 0; d < (o.halka || 0); d++) { const Y = []; for (let i = 0; i < I.length; i += 3) { const u = kim[I[i]], v = kim[I[i + 1]], w = kim[I[i + 2]]; if (oz.has(u) || oz.has(v) || oz.has(w)) Y.push(u, v, w); } for (const y of Y) if (!oz.has(y) && P.getZ(y) > .02 && pay(y, a => /^(kafa|boyun|kol)/.test(a)) < .1) oz.set(y, new Set()); } for (let i = 0; i < I.length; i += 3) for (let j = 0; j < 3; j++) { const a = kim[I[i + j]], q = oz.get(a); if (q) { q.add(kim[I[i + (j + 1) % 3]]); q.add(kim[I[i + (j + 2) % 3]]); } }
      const L = [...oz.keys()], Km = L.map(i => [...oz.get(i)]), X0 = new Float32Array(n * 3); for (let i = 0; i < n; i++) { X0[i * 3] = P.getX(i); X0[i * 3 + 1] = P.getY(i); X0[i * 3 + 2] = P.getZ(i); }
      for (let d = 0; d < 700; d++) for (let q = 0; q < L.length; q++) { const i = L[q] * 3, K = Km[q]; let x = 0, y = 0, z = 0; for (const b of K) { x += X0[b * 3]; y += X0[b * 3 + 1]; z += X0[b * 3 + 2]; } const w = 1.75 / K.length; X0[i] += x * w - X0[i] * 1.75; X0[i + 1] += y * w - X0[i + 1] * 1.75; X0[i + 2] += z * w - X0[i + 2] * 1.75; }
      const go = ad.indexOf('gogus'); for (let i = 0; i < n; i++) { const k = kim[i] * 3; if (!oz.has(kim[i])) continue; P.setXYZ(i, X0[k], X0[k + 1], X0[k + 2]); si.setXYZW(i, go, go, go, go); sw.setXYZW(i, 1, 0, 0, 0); }
      const J = [], A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); for (let i = 0; i < I.length; i += 3) { const x = kim[I[i]], y = kim[I[i + 1]], z = kim[I[i + 2]]; if (oz.has(x) && oz.has(y) && oz.has(z)) { A.fromBufferAttribute(P, x); B.fromBufferAttribute(P, y).sub(A); C.fromBufferAttribute(P, z).sub(A); if (B.cross(C).length() < 2e-8) continue; } J.push(I[i], I[i + 1], I[i + 2]); }
      g.setIndex(J); MV.yumusakN(g); const D = g.attributes.dn, v = new THREE.Vector3(); for (let i = 0; i < n; i++) if (oz.has(kim[i])) { v.fromBufferAttribute(D, i).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
    }
    if (!g.attributes.dn) MV.yumusakN(g);
    const GP = new Float32Array(n), kim = new Int32Array(n), M = new Map(), I0 = g.index.array; // yaka çizgisi düz dursun: gövde payı komşularla yumuşatılır
    for (let i = 0; i < n; i++) { GP[i] = pay(i, a => /^(govde|gobek|gogus|papyon|kol|el|bacak|ayak)/.test(a)) - pay(i, a => o.giyilmez.test(a)); const k = Math.round(P.getX(i) * 2e4) + '_' + Math.round(P.getY(i) * 2e4) + '_' + Math.round(P.getZ(i) * 2e4); if (!M.has(k)) M.set(k, i); kim[i] = M.get(k); }
    for (let d = 0; d < 2; d++) { const T = new Float32Array(n), A = new Float32Array(n); for (let i = 0; i < I0.length; i += 3) { const x = kim[I0[i]], y = kim[I0[i + 1]], z = kim[I0[i + 2]], t = GP[x] + GP[y] + GP[z]; T[x] += t; T[y] += t; T[z] += t; A[x] += 3; A[y] += 3; A[z] += 3; } for (let i = 0; i < n; i++) { const k = kim[i]; if (A[k]) GP[i] = T[k] / A[k]; } }
    const YK = new Uint8Array(n); if (o.yakaParca) { const U = new Int32Array(n).map((_, i) => i), bul = x => { while (U[x] !== x) x = U[x] = U[U[x]]; return x; }, S = new Map(); for (let i = 0; i < I0.length; i += 3) { const a = bul(kim[I0[i]]); U[bul(kim[I0[i + 1]])] = a; U[bul(kim[I0[i + 2]])] = a; } for (let i = 0; i < I0.length; i += 3) { const a = bul(kim[I0[i]]); S.set(a, (S.get(a) || 0) + 1); } const iri = [...S].sort((a, b) => b[1] - a[1])[0][0]; for (let i = 0; i < n; i++) YK[i] = S.has(bul(kim[i])) && bul(kim[i]) !== iri ? 1 : 0; }
    const F = new Float32Array(n * 4), X = new Float32Array(n * 3), dn = g.attributes.dn, a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      p.fromBufferAttribute(P, i); const kol = pay(i, a => /^(kol|el)/.test(a)), y = p.x > 0 ? 'L' : 'R', s = B0['kol_' + y], d = B0['kol_alt_' + y], e = B0['el_' + y];
      const l1 = s.distanceTo(d), l2 = d.distanceTo(e), ip = (u, v) => { a.copy(v).sub(u); return b.copy(p).sub(u).dot(a) / a.lengthSq(); }, t1 = ip(s, d), t2 = ip(d, e); let t = t2 > 0 ? l1 + t2 * l2 : kis(t1, 0, 1) * l1; t = Math.max(0, t / (l1 + l2)) * yum(.25, .7, kol);
      const sus = pay(i, a => o.giyilmez.test(a)); F[i * 4] = GP[i]; F[i * 4 + 1] = t; F[i * 4 + 2] = o.yakaParca ? YK[i] : sus; F[i * 4 + 3] = pay(i, a => /^(kafa|cene|tutam|tepe|burun)/.test(a));
      const KT = yum(.45, .85, F[i * 4]), ic = Math.min((t > .02 ? .1 : p.y - o.etek), (o.kol - t) * (l1 + l2), Math.max(o.yaka - p.y, Math.hypot(p.x, p.z) - o.yakaR)), sort = t > .02 ? -1 : p.y - o.paca, k = KT * Math.max(o.kalin * yum(-.022, -.003, ic), o.kalin * .55 * yum(-.022, -.003, sort)), nx = dn.getX(i), ny = dn.getY(i), nz = dn.getZ(i), nb = Math.hypot(nx, ny, nz) || 1;
      X[i * 3] = p.x + nx / nb * k; X[i * 3 + 1] = p.y + ny / nb * k; X[i * 3 + 2] = p.z + nz / nb * k;
    }
    g.setAttribute('position', new THREE.BufferAttribute(X, 3)); g.setAttribute('fo', new THREE.BufferAttribute(F, 4)); g.computeBoundingSphere();
    /* kaleci: aynı ağ, elleri eldiven gibi iri */
    const k = new THREE.BufferGeometry(); for (const q in g.attributes) k.setAttribute(q, g.attributes[q]); k.setIndex(g.index); for (const q in g.morphAttributes) k.morphAttributes[q] = g.morphAttributes[q]; k.morphTargetsRelative = g.morphTargetsRelative; const Y = X.slice();
    for (let i = 0; i < n; i++) { const w = yum(o.eldiven - .10, o.eldiven + .06, F[i * 4 + 1]) * o.buyut; if (w > 0) { const e = B0['el_' + (X[i * 3] > 0 ? 'L' : 'R')]; for (let j = 0; j < 3; j++) Y[i * 3 + j] = e.getComponent(j) + (X[i * 3 + j] - e.getComponent(j)) * (1 + w); } }
    k.setAttribute('position', new THREE.BufferAttribute(Y, 3)); k.boundingSphere = g.boundingSphere.clone(); g.userData.kaleci = k;
    /* iPad: önceden hesaplanmış sade üçgenler (model dosyasının sonunda). Noktalar aynı, yalnız dizin kısa. */
    const S = !MV.pc && window.RAKIP_SADE && window.RAKIP_SADE[o.ad]; if (S && S.n === n && S.i === g.index.count) { const coz = t => { const b = atob(t), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); const x = new THREE.BufferAttribute(new Uint16Array(u.buffer), 1); x.usage = THREE.DynamicDrawUsage; return x; }, gi = coz(S.govde), ci = coz(S.cizgi); // Dynamic işareti: motor bunları yeniden sadeleştirmesin
      for (const q of [g, k]) { q.setIndex(gi); const c = new THREE.BufferGeometry(); for (const a in q.attributes) c.setAttribute(a, q.attributes[a]); c.setIndex(ci); for (const a in q.morphAttributes) c.morphAttributes[a] = q.morphAttributes[a]; c.morphTargetsRelative = q.morphTargetsRelative; c.boundingSphere = q.boundingSphere.clone(); q.userData.cizgi = c; } }
    return B0;
  }
  const f = x => (+x).toFixed(4);
  /* ag: koltuk altı ağı (gövdeyi kola bağlayan gergin üçgenler, kol ölçüsü orada sıçrar) → puan ve manşet çizilmez */
  /* kumaş: r = {forma, ikinci, sort} GLSL renkleri; desen: `ku` rengini değiştirir (fs = etekten yukarı uzaklık) */
  function forma(o) { return `
    { float ft=vFo.y, kolda=step(.06,ft), wf=fwidth(ft)+1e-4, gv=1.-smoothstep(.11-wf,.11+wf,ft), ag=smoothstep(1.7,2.3,wf*${f(o.kolBoy)}/px), alt=max(ag,smoothstep(.0,-.35,vNo.y)*kolda), dK=(${f(o.kol)}-ft)*${f(o.kolBoy)}, dE=mix(p.y-${f(o.etek)}+.004*sin(p.x*40.+p.z*31.),.1,kolda), dY=max(${f(o.yaka)}-p.y,length(p.xz)-${f(o.yakaR)}), yw=fwidth(vFo.x)+1e-4, KT=smoothstep(.45-yw,.45+yw,vFo.x);
      float fs=min(min(dE,dK),dY), e1=px*.7+1e-5; vec3 MU=R(43.,21.,64.);
      float so=min(min(p.y-${f(o.paca)}+.003*sin(p.x*55.),${f(o.etek)}+.02-p.y),.1); so=mix(so,-1.,kolda);
      vec3 sr=mix(${o.sort},R(255.,246.,226.),uKal); sr*=.93+.10*gr(p.xy*vec2(60.,22.)); sr=mix(sr,mix(${o.ikinci},R(255.,132.,110.),uKal),smoothstep(-e1,e1,.011-(p.y-${f(o.paca)}))*step(0.,so));
      float sm=smoothstep(-e1,e1,so)*KT; c=mix(c,sr,sm); isl*=1.-sm; c=mix(c,MU,(1.-smoothstep(.0032-e1,.0032+e1,abs(so)))*KT);
      if(fs>-.02&&KT>0.){
        vec3 ku=${o.forma}, IK=mix(${o.ikinci},R(255.,246.,226.),uKal); { ${o.desen} }
        if(uKal>.5){ ku=R(150.,104.,226.); vec2 kq=vec2(abs(p.x),p.y-${f(o.no)}+${f(o.kalp || .030)})/.036; kq.y-=.25; float ka=length(vec2(kq.x,kq.y-sqrt(kq.x)*.72))-1.; ku=mix(ku,R(255.,246.,226.),(1.-smoothstep(-e1/.036,e1/.036,ka))*gv*step(0.,p.z)); }
        ku*=uKum;
        { float kv=gr(vec2(p.x*9.+p.z*7.,p.y*26.)+p.zx*14.); ku*=1.-.13*smoothstep(.60,.85,kv)*smoothstep(.16,.02,dE+kolda*.02); ku*=1.+.07*smoothstep(.62,.30,kv); ku=mix(ku,ku*vec3(.80,.72,.88),smoothstep(.028,.0,dY)*.5); }  // kıvrım fırçası
        float se=.0175, ft2=min(min(dE,dK),dY+${f(o.yakasiz ? .1 : 0)}); ku=mix(IK,ku,max(smoothstep(-e1,e1,ft2-se),alt*step(dK,dE))); ku=mix(ku,ku*vec3(.60,.50,.70),(1.-smoothstep(.0014-e1,.0014+e1,abs(ft2-se)))*.8*(1.-alt*step(dK,dE)));
        float ds=fract((p.x+p.z)*46.+ft*20.); ku=mix(ku,ku*.72,(1.-smoothstep(.0011-e1,.0011+e1,abs(ft2-se-.0065)))*step(.35,ds)*(1.-smoothstep(.0012,.0030,px)));        // dikiş
        if(p.z<0.&&ft<.11){ vec2 q=vec2(.5-p.x/${f(o.noEn)},.5+(p.y-${f(o.no)})/${f(o.noEn * 1.25)}); if(q.x>.02&&q.x<.98&&q.y>.02&&q.y<.98){ float on=floor(uNo*.1), hn=step(.5,q.x), rn=on>.5?mix(on,uNo-on*10.,hn):uNo, qx=on>.5?(q.x-.5*hn)*1.6+.1:q.x; vec4 r4=textureGrad(uRak,vec2((rn+qx)*.1,q.y),vec2(px*.8),vec2(px*.8)); ku=mix(ku,mix(MU,${o.rakam},smoothstep(.4,.6,r4.r)),smoothstep(.4,.6,r4.g)); } }
        float ic=smoothstep(-e1,e1,fs)*KT; c=mix(c,ku,ic); isl=mix(isl,.02,ic); c=mix(c,MU,(1.-smoothstep(.0036-e1,.0036+e1,abs(fs)))*KT); }
      { float el=(ft-${f(o.eldiven)})*${f(o.kolBoy)}*uKal; if(uKal>.5&&el>-.02){ vec3 ey=mix(R(255.,132.,110.),R(255.,250.,235.),smoothstep(-e1,e1,.020-el)); ey=mix(ey,R(214.,78.,74.),(1.-smoothstep(.004,.006,abs(fract(p.y*22.)-.5)*.045))*step(.035,el)*.55); c=mix(c,ey,smoothstep(-e1,e1,el)); c=mix(c,MU,1.-smoothstep(.0045-e1,.0045+e1,abs(el))); c=mix(c,MU,(1.-smoothstep(.0025-e1,.0025+e1,abs(el-.020)))); isl=.25; } }
    }
    if(uBant.w>.5&&vFo.w>.5){ float d=p.y-${f(o.bant)}-.10*p.z+.25*p.x*p.x, e1=px*.7+1e-5; c=mix(c,uBant.rgb*(.94+.08*step(.5,fract((p.x-p.z)*30.))),smoothstep(-e1,e1,.026-abs(d))); c=mix(c,R(43.,21.,64.),1.-smoothstep(.0034-e1,.0034+e1,abs(abs(d)-.026))); }`; }
  /* malzeme: yüz + forma; her oyuncunun kendi uniformları, ortak program */
  function malzeme(o) {
    const m = MV.boya(o), eski = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => { eski(s, r); s.vertexShader = 'attribute vec4 fo; varying vec4 vFo;\n' + s.vertexShader.replace('vP=position;', 'vP=position; vFo=fo;'); s.fragmentShader = 'varying vec4 vFo;\n' + s.fragmentShader; };
    const k = m.customProgramCacheKey; m.customProgramCacheKey = () => 'rakip|' + k(); return m;
  }
  const renk = (r, g, b) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
  function ortakU(no, kaleci, v) { const b = v.bant ? renk(...v.bant) : renk(0, 0, 0); return { uTon: { value: new THREE.Vector3(...(v.ton || [1, 1, 1])) }, uKum: { value: v.kumas || 1 }, uNo: { value: (no || 0) % 100 }, uKal: { value: kaleci ? 1 : 0 }, uRak: { value: rakamlar() }, uBant: { value: new THREE.Vector4(b.r, b.g, b.b, v.bant ? 1 : 0) } }; }
  /* gecikmeli yay (kulak, atkı, göbek) */
  function yay(s, h, f, z, dt) { if (dt <= 0) return s.x; const w = 6.2832 * f, k = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(k * dt), q = Math.sin(k * dt) / k, x = s.x - h, v = s.v; s.x = h + e * (x * c + (v + z * w * x) * q); s.v = e * (v * c - (z * w * v + w * w * x) * q); return s.x; }
  const farki = (FARK, k) => Object.assign({ kas: 0, kulak: 0, boy: 1 }, FARK[k.kaleci ? 1 : ({ 9: 2, 6: 4, 11: 5 })[k.no] || (k.no >= 2 && k.no <= 5 ? k.no : 2 + (k.sira || 0) % 4)]);
  /* kopya başına: malzeme, kontur, küçük farklar. k.kok = kopyalanmış model kökü */
  function kur(k, FARK, boya, yuzU, cizgi, co) {
    const B = k.kemik, P0 = {}, deri = k.ag.deri_ag; for (const a in B) P0[a] = B[a].position.clone();
    const f = farki(FARK, k), u = Object.assign(ortakU(k.no, k.kaleci, f), yuzU), kp = k.kalip.ortakRakip || (k.kalip.ortakRakip = {});
    if (k.kaleci) { deri.geometry = deri.geometry.userData.kaleci || deri.geometry; } deri.material = malzeme(boya(u)); 
    const cz = MV.konturEkle(deri, cizgi, kp.cizgi ? undefined : co); if (kp.cizgi) cz.material = kp.cizgi; else kp.cizgi = cz.material; cz.boundingSphere = k.kure; if (deri.geometry.userData.cizgi) cz.geometry = deri.geometry.userData.cizgi; // çizgi malzemesi takımca ortak
    k.rk = { B, P0, deri, u, f, faz: MV.rnd() * 6, t0: 0, px: null, vx: 0, vy: 0, vz: 0, m: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yan: 0 }, a: { bx: 0, by: 0, gul: 0, cene: 0, kas: 0, kirp: 0, sas: 0, yanak: 0, mutlu: 0 } }; return k.rk;
  }
  /* kanallar → yüz sayıları; kahkahada kısılan göz (kırpma ve bakış iskeletten gelir) */
  function yuzOku(k, h, t) {
    const r = k.rk, a = r.a, dt = kis(t - r.t0, 0, .05); r.t0 = t; 
    a.gul = kis(h.gul || 0, -.35, 1.1); a.cene = kis(h.cene || 0, 0, 1.15); a.kas = kis(h.kas || 0, -1, 1); a.sas = kis(h.sas || 0, 0, 1.1); a.yanak = kis(h.yanak || 0, -.1, 1.1);
    const mt = a.gul > .75 && a.cene > .3 ? kis((a.gul - .75) * 5, 0, 1) * (Math.sin(t * 1.3 + r.faz) > -.2 ? 1 : 0) : 0; a.mutlu += (mt - a.mutlu) * Math.min(1, dt * 12); a.kirp = kis((h.kirp || 0) * (1 - a.mutlu), 0, 1);
    const gx = h.gzx || 0, gy = h.gzy || 0, s = Math.min(1, dt * 18); a.bx += (kis(gx, -1, 1) - a.bx) * s; a.by += (kis(gy, -1, 1) - a.by) * s; return a;
  }
  /* gövdenin gerçek hareketi: süs yayları bunu izler. vz ileri hız, yan yana hız, y düşey ivme */
  const w0 = new THREE.Vector3();
  function ivme(k, dt) {
    const r = k.rk, m = r.m, g = k.grup; if (dt <= 0) return m; k.kafaKonum(w0); if (r.px === null) { r.px = w0.x; r.py = w0.y; r.pz = w0.z; }
    const q = Math.min(1, dt * 16), vx = kis((w0.x - r.px) / dt, -15, 15), vy = kis((w0.y - r.py) / dt, -8, 8), vz = kis((w0.z - r.pz) / dt, -15, 15), oy = r.vy; r.px = w0.x; r.py = w0.y; r.pz = w0.z; r.vx += (vx - r.vx) * q; r.vy += (vy - r.vy) * q; r.vz += (vz - r.vz) * q;
    const y = g.rotation.y, s = Math.sin(y), c = Math.cos(y); m.vz = r.vx * s + r.vz * c; m.yan = r.vx * c - r.vz * s; m.vy = r.vy; m.y = kis((r.vy - oy) / dt, -30, 30); return m;
  }
  return { kur, farki, yuzOku, ivme, giydir, forma, malzeme, ortakU, yay, kis, yum, renk };
})();
(function () {
  'use strict';
  const R = window.RAKIP, kis = R.kis, sin = Math.sin, max = Math.max, V2 = () => new THREE.Vector2(), sy = () => ({ x: 0, v: 0 });
  const YUZ = `
    vec3 Q=vP-vec3(0.,.665,.020);
    if(Q.z>.07&&Q.y>-.17&&Q.y<.235&&abs(Q.x)<.215){
      /* burun */ { float bn=length((Q-vec3(0.,.012,.285))/vec3(.0450,.0340,.0310)), be=fwidth(bn)*.7+1e-5; vec3 bu=mix(R(74.,28.,52.),R(140.,66.,92.),smoothstep(.008,.040,Q.y)); bu=mix(bu,R(255.,232.,238.),1.-smoothstep(.85,1.1,length(vec2(Q.x/.0165,(Q.y-.0285)/.0058)))); c=mix(bu,c,smoothstep(1.-be,1.+be,bn)); }
      /* göz + kaş */
      float ya=Q.x>0.?1.:-1.; vec3 q=vec3(abs(Q.x),Q.yz)-vec3(.100,.068,.188); vec3 gx=vec3(.990,0.,-.140), gu=vec3(0.,1.,-.02);
      vec2 g=vec2(dot(q,gx),dot(q,gu))/vec2(.0560,.0690); float e=length(g), pu=length(vec2(length(dFdx(vP)),length(dFdy(vP))))*.45/.065+1e-5;
      vec3 deri=c;
      if(e<1.5){
        float ce=mix(-.34+.40*g.x*g.x,.30-.62*g.x*g.x,uGz.y), ka=1.-uGz.x, up=mix(sqrt(max(0.,1.-g.x*g.x))+.10+.5*ka*ka,ce,uGz.x)+uGz.x*ka*(.95*(1.-g.x*g.x)-.62*g.x), lo=mix(-1.3,ce,smoothstep(.25,1.,uGz.x));
        float s=max(e-1.,max((g.y-up)*.95,(lo-g.y)*.95));
        vec2 b=vec2(uBak.x*ya,uBak.y); vec2 d=(g-b)*vec2(1.,1.12); float r=length(d), ir=(.77+.09*smoothstep(.055,.10,pu))*uIri.x;
        vec3 ak=mix(R(255.,252.,246.),R(205.,205.,238.),smoothstep(.10,.95,g.y)*.75);
        vec3 iris=mix(R(92.,40.,26.),R(226.,128.,44.),smoothstep(.15,-.68,d.y)); iris=mix(iris,R(255.,196.,96.),smoothstep(.52,.02,length(d-vec2(0.,-.46)))*.70);
        float iy=1.-smoothstep(.055,.10,pu); vec3 go=mix(ak,iris,1.-smoothstep(ir-pu,ir+pu,r)); go=mix(go,R(43.,21.,64.),(1.-smoothstep(ir+.01-pu,ir+.01+pu,r))*smoothstep(ir-.075-pu,ir-.075+pu,r)); float gb=(.52+.10*(1.-iy))*uIri.y; go=mix(go,R(36.,16.,50.),1.-smoothstep(gb-pu,gb+pu,r));
        vec2 h=vec2(g.x*ya,g.y)-vec2(b.x*ya,b.y)*.75; go=mix(go,vec3(1.),1.-smoothstep(1.-min(pu*6.,.32),1.+min(pu*6.,.32),length((h-vec2(-.22,.30))/vec2(.215,.24)))); go=mix(go,vec3(1.),(1.-smoothstep(.105-pu,.105+pu,length(h-vec2(.25,-.24))))*iy); go=mix(go,vec3(1.),(1.-smoothstep(.055-pu,.055+pu,length(h-vec2(.06,-.44))))*.8*iy);
        float ic=1.-smoothstep(-pu,pu,s); c=mix(c,go,ic); duz=max(duz,ic*.88);
        float w=.055+.045*smoothstep(-.1,.8,g.y); float kon=(1.-smoothstep(w-pu,w+pu,abs(s))); 
        float lw=.075*sqrt(max(0.,1.-g.x*g.x*.86)); float kap=smoothstep(.02,.12,uGz.x)*(1.-smoothstep(lw-pu,lw+pu,abs(g.y-up)*.93))*(1.-smoothstep(1.03,1.03+pu*2.,mix(e,abs(g.x),smoothstep(.75,1.,uGz.x))));
        float ink=max(kon*(1.-smoothstep(.93,1.,uGz.x)),kap); c=mix(c,R(43.,21.,64.),ink); duz=max(duz,ink);
      }
      { vec2 k=g-vec2(.02,1.46+uKas.x); k.y-=uKas.y*k.x*.55-.20*k.x*k.x; float t=clamp(k.x,-.44,.44), kw=.105*(1.-.45*smoothstep(.0,.5,k.x)); float s=length(vec2(k.x-t,k.y))-kw; c=mix(c,R(132.,62.,30.),1.-smoothstep(-pu,pu,s)); }
      /* ağız: uAg=(açıklık, gülüş, 'o' büzülmesi) */
      c=c; vec2 m=vec2(Q.x,Q.y); if(Q.y<.0&&Q.z>.20){
        float gen=mix(.036+.030*uAg.y,.028,uAg.z)+.006*uAg.x*(1.-uAg.z), t=clamp(m.x/gen,-1.,1.), at=abs(t), kv=(.022*uAg.y+.003)*(1.-uAg.z), ka=sqrt(max(0.,1.-t*t));
        float ort=-.056-.006*uAg.y, ust=ort+kv*(at-.42)*(at-.42)*2.9*(1.-.0*uAg.x)+uAg.z*.016*ka*uAg.x, alt=ort+kv*.976*at*at-uAg.x*mix(.046,.040,uAg.z)*pow(ka,mix(.75,1.,uAg.z)), uc=ort+kv*.976;
        float ep=pu*.075, w=.0042, s=max(m.y-ust,alt-m.y), ds=abs(m.x)>gen?length(vec2(abs(m.x)-gen,m.y-uc)):s; if(uAg.x<.02) ds=abs(m.x)>gen?ds:abs(m.y-ust)*.85;
        float icte=(1.-smoothstep(-ep,ep,ds))*step(.02,uAg.x)*step(abs(m.x),gen), dis=1.-smoothstep(w-ep,w+ep,ds);
        float ci=1.-smoothstep(.0032-ep,.0032+ep,max(abs(m.x),0.)); ci*=step(ort+kv*.5*(1.-uAg.z)+uAg.z*.016*uAg.x,m.y)*(1.-uAg.z*.6)*step(m.y,-.008);
        vec2 dk=vec2(m.x/(gen*.68),(m.y-(alt+.003))/max(.026*uAg.x,.003)); float dil=1.-smoothstep(.93,1.07,length(dk));
        vec3 ag=mix(R(140.,34.,78.),R(98.,22.,66.),smoothstep(0.,-.03,m.y-ust)); ag=mix(ag,R(255.,128.,146.),dil);
        c=mix(c,R(43.,21.,64.),max(dis,ci)); c=mix(c,ag,icte*smoothstep(0.,ep*2.,-ds-w*.4)); duz=max(duz,max(max(dis,ci),icte)); }
    }`;
  const FORMA = R.forma({ yaka: .468, yakaR: 0.14, etek: .185, kol: .50, kolBoy: .185, paca: .105, eldiven: .80, no: .335, noEn: .19, vEn: .92, kalp: .078, bant: .845, rakam: 'R(255.,246.,220.)', forma: 'R(18.,181.,176.)', ikinci: 'R(255.,240.,205.)', sort: 'R(255.,240.,205.)',
    desen: 'float s1=abs(abs(p.y-.305-.02*cos(p.x*9.))-.030); ku=mix(ku,IK,smoothstep(-e1,e1,.0125-s1)*gv*step(0.,p.z)); ku*=1.+.10*smoothstep(.16,.40,p.y)-.05;' });
  /* oyuncudan oyuncuya küçük farklar: tüy tonu, boy, kaş, saç bandı, kulak */
  const FARK = { 2: { ton: [.80, .70, .62], boy: 1.07, kas: -.35, kulak: 0 }, 3: { ton: [1.05, 1.08, 1.16], boy: .93, kas: .15, kulak: 0, bant: [255, 95, 95] }, 4: { ton: [.93, .86, .80], boy: 1.0, kas: 0, kulak: 1 }, 5: { ton: [1.03, .97, .86], boy: .97, kas: .25, kulak: 0 }, 1: { ton: [.90, .82, .78], boy: 1.05, kas: -.15, kulak: 0 } };
  KAR.tanim('ayi', {
    boy: 1.55, boyFark: k => R.farki(FARK, k).boy, model: 'ayicik', huy: { adim: .85, sallan: .15, ziplama: 0, kol: 1 },
    kemik: { kok: 'kok', govde: 'govde', gogus: 'gogus', boyun: 'boyun', kafa: 'kafa', cene: 'cene', kolL: 'kol_L', kolAltL: 'kol_alt_L', elL: 'el_L', bacakL: 'bacak_L', bacakAltL: 'bacak_alt_L', ayakL: 'ayak_L', kolR: 'kol_R', kolAltR: 'kol_alt_R', elR: 'el_R', bacakR: 'bacak_R', bacakAltR: 'bacak_alt_R', ayakR: 'ayak_R' },
    async hazirla(gl) {
      let deri; gl.scene.traverse(o => { if (o.isMesh) deri = o; }); await MV.nefes();
      R.giydir(deri, { ad: 'ayicik', yaka: .468, yakaR: 0.14, erit: /^papyon/, halka: 5, kalin: .013, etek: .185, kol: .50, paca: .105, giyilmez: /^kuyruk/, eldiven: .80, buyut: .42 }); await MV.nefes();
      deri.material.map.anisotropy = 8; const kalip = { kok: gl.scene, deri, map: deri.material.map }; return kalip;
    },
    kur(k) { R.kur(k, FARK, u => ({ map: k.kalip.map, isl: .10, yum: .11, desen: 'c*=mix(vec3(1.),uTon,vFo.x*0.+smoothstep(.02,.10,c.r-c.b));' + YUZ + FORMA, u }), { uBak: { value: V2() }, uIri: { value: new THREE.Vector2(1, 1) }, uGz: { value: V2() }, uKas: { value: V2() }, uAg: { value: new THREE.Vector3(0, 1, 0) } }, 2.3, { geri: .36 });
      Object.assign(k.rk, { kL: sy(), kR: sy(), gob: sy(), tut: sy(), kuy: sy() }); },
    yuz(k, h, t) { const r = k.rk; if (!r) return; const u = r.u, a = R.yuzOku(k, h, t), mi = r.deri.morphTargetInfluences, md = r.deri.morphTargetDictionary;
      u.uBak.value.set(a.bx * .21, a.by * .20); u.uGz.value.set(max(a.kirp, a.mutlu), a.mutlu > .02 ? kis(a.mutlu * 1.6, 0, 1) : 0); u.uIri.value.set(1 - .10 * a.sas, 1 - .20 * a.sas);
      u.uKas.value.set(kis(a.kas * .35 + .30 * a.sas, -.22, .7) - .10 * a.kirp + .08 * a.mutlu, kis(-a.kas * .7 * (a.kas < 0 ? 1 : .4) - r.f.kas * .8, -.8, .8)); u.uAg.value.set(a.cene < .04 ? 0 : a.cene, a.gul, kis(a.sas * 1.15 - .1, 0, 1));
      mi[md.kirp] = u.uGz.value.x; mi[md.gulus] = a.gul; mi[md.saskin] = a.sas; mi[md.yanak] = a.yanak; const c = r.B.cene; if (c) { c.rotation.x = a.cene * .16; c.position.y = r.P0.cene.y - a.cene * .010; } },
    ek(k, h, dt, t) { const r = k.rk; if (!r) return; const B = r.B, m = R.ivme(k, dt), e = h.kulak || 0, f = (t + r.faz) % 3.7, se = f < .32 ? .30 * sin(f / .32 * 9.42) * (1 - f / .32) : 0;
      R.yay(r.kL, kis(-m.y * .012 - m.yan * .010, -.35, .35) + .2 * e, 4.4, .24, dt); R.yay(r.kR, kis(-m.y * .012 + m.yan * .010, -.35, .35) + .2 * e, 4.1, .24, dt);
      B.kulak_L.rotation.set(kis(-m.vz * .03, -.3, .2), 0, kis(r.kL.x + se, -.42, .34)); B.kulak_R.rotation.set(kis(-m.vz * .03, -.3, .2) + r.f.kulak * .85, 0, -kis(r.kR.x, -.42, .34) - r.f.kulak * .35);
      R.yay(r.gob, kis(-m.y * .012, -.3, .3), 5, .16, dt); const g = kis(r.gob.x, -.28, .28); B.gobek.position.y = r.P0.gobek.y + g * .040; B.gobek.scale.set(1 + g * .10, 1 - g * .08, 1 + g * .12);
      R.yay(r.tut, kis(-m.yan * .02, -.4, .4), 4.6, .18, dt); B.tutam.rotation.set(kis(-m.vz * .06, -.45, .3), 0, r.tut.x); B.kuyruk1.rotation.set(0, sin(t * (7 + 8 * (h.kuyruk || 0)) + r.faz) * (.15 + .3 * (h.kuyruk || 0)), 0); }
  });
})();
