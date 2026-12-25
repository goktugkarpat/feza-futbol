/* Gol tekrarı: son ~5 sn'nin duruşlarını (top + her oyuncunun kemikleri) halka bellekte tutar, golü ağır çekimde iki açıdan gösterir. Sahibi: kamera.
   TEKRAR.uygun(g) · basla() → true|false · aktif · atla(). Kamera kadrajını kamera.js bu dosyadan (kadraj) okur.
   Kemikler olduğu gibi kaydedilir; iskeletin iç işleyişine bağlı değildir. Bitince her şey eski yerine konur. */
(function () {
  'use strict';
  var N = 200, HZ = 40, OY = 10, KM = 48, E = 10;                 // kare sayısı, sıklık, oyuncu, oyuncu başına en çok parça, parça başına sayı
  var YZ = ['gul', 'cene', 'kas', 'kirp', 'sas', 'yanak', 'gzx', 'gzy'], BS = 5 + YZ.length, AY = BS + KM * E, AT = 13, veri = null, topV = new Float32Array(N * AT), zam = new Float64Array(N);
  var yedek = null, topY = new Float32Array(AT), hizY = new Float32Array(3), gorY = new Uint8Array(OY);
  var kare = 0, say = 0, sonT = -9, dolu = false, parca = [], liste = null, kontT = 0;
  var vurT = -9, vurTur = '', golT = -1, donT = 0, golG = null, ustuste = 0, sonUygun = false;
  var c = 0, gec = 0, bas = 0, son = 0, vur = 0, hizK = 1, aci = 0, agOldu = false, kesildi = false, dokunHazir = 0, simge = null;
  var kis = function (a, b, x) { return a < b ? b : a > x ? x : a; };
  function hata(y, e) { try { FUTBOL.hata('tekrar ' + y, e); } catch (x) { } }
  function L() { return window.OYUN && OYUN.oyuncular ? OYUN.oyuncular() : null; }

  function parcalar(k) { var a = []; (function gez(o) { if (a.length >= KM) return; a.push(o); for (var i = 0; i < o.children.length; i++) { var s = o.children[i]; if (s.isMesh || s.isSprite || s.isLine) { if (s.children.length) gez(s); } else gez(s); } })(k.grup); return a; }
  function denetle(l) {                                            // oyuncular değiştiyse (yeni maç, model sonradan geldi) kaydı baştan al
    var ayni = liste === l && parca.length === l.length;
    for (var i = 0; ayni && i < l.length; i++) { var g = l[i].k && l[i].k.grup, p = parca[i]; if (!g || p[0] !== g || (p.length === 1 && p.top !== g.children.length) || (p.length > 1 && !bagli(p[p.length - 1], g))) ayni = false; }
    if (ayni) return; liste = l; parca.length = 0; say = 0;
    for (i = 0; i < l.length && i < OY; i++) { var q = l[i].k && l[i].k.grup ? parcalar(l[i].k) : []; q.top = q.length ? q[0].children.length : 0; parca.push(q); }
  }
  function bagli(o, g) { while (o) { if (o === g) return true; o = o.parent; } return false; }
  function yazO(o, a, b) { var p = o.position, q = o.quaternion, s = o.scale; a[b] = p.x; a[b + 1] = p.y; a[b + 2] = p.z; a[b + 3] = q.x; a[b + 4] = q.y; a[b + 5] = q.z; a[b + 6] = q.w; a[b + 7] = s.x; a[b + 8] = s.y; a[b + 9] = s.z; }
  function kaydetHepsi(a, taban, ta, tb) {
    var t = OYUN.top || {}, m = t.mesh, tp = OYUN.topKonum();
    ta[tb] = tp.x; ta[tb + 1] = tp.y; ta[tb + 2] = tp.z; if (m) yazO(m, ta, tb + 3);
    for (var i = 0; i < parca.length; i++) {
      var p = liste[i], b = taban + i * AY, q = parca[i]; a[b] = p.pos.x; a[b + 1] = p.pos.y || 0; a[b + 2] = p.pos.z; a[b + 3] = p.yon || 0; a[b + 4] = 1;
      var yh = p.k && p.k.h; for (var y = 0; y < YZ.length; y++) a[b + 5 + y] = yh && +yh[YZ[y]] || 0;
      for (var j = 0; j < q.length; j++) yazO(q[j], a, b + BS + j * E);
    }
  }
  function kaydet() {
    var l = L(); if (!l || !l.length || !OYUN.topKonum) return;
    if (!veri) { veri = new Float32Array(N * OY * AY); yedek = new Float32Array(OY * AY); }
    if (parca.length !== Math.min(OY, l.length) || liste !== l || (kontT -= 1) < 0) { kontT = 20; denetle(l); }
    var s = kare % N; zam[s] = ZAMAN.t; kaydetHepsi(veri, s * OY * AY, topV, s * AT); kare++; if (say < N) say++;
  }

  // ---- geri koyma: iki kare arası karışım
  function koyO(o, a, b0, b1, u) {
    var v = 1 - u, d = a[b0 + 3] * a[b1 + 3] + a[b0 + 4] * a[b1 + 4] + a[b0 + 5] * a[b1 + 5] + a[b0 + 6] * a[b1 + 6], w = d < 0 ? -u : u;
    o.position.set(a[b0] * v + a[b1] * u, a[b0 + 1] * v + a[b1 + 1] * u, a[b0 + 2] * v + a[b1 + 2] * u);
    o.quaternion.set(a[b0 + 3] * v + a[b1 + 3] * w, a[b0 + 4] * v + a[b1 + 4] * w, a[b0 + 5] * v + a[b1 + 5] * w, a[b0 + 6] * v + a[b1 + 6] * w).normalize();
    o.scale.set(a[b0 + 7] * v + a[b1 + 7] * u, a[b0 + 8] * v + a[b1 + 8] * u, a[b0 + 9] * v + a[b1 + 9] * u);
    if (!o.matrixAutoUpdate) o.updateMatrix(); o.matrixWorldNeedsUpdate = true;
  }
  function koyHepsi(a, B0, B1, ta, t0, t1, u) {
    var t = OYUN.top || {}, m = t.mesh, tp = OYUN.topKonum(), v = 1 - u; tp.set(ta[t0] * v + ta[t1] * u, ta[t0 + 1] * v + ta[t1 + 1] * u, ta[t0 + 2] * v + ta[t1 + 2] * u); if (m) koyO(m, ta, t0 + 3, t1 + 3, u);
    for (var i = 0; i < parca.length; i++) {
      var p = liste[i], b0 = B0 + i * AY, b1 = B1 + i * AY, q = parca[i], dy = a[b1 + 3] - a[b0 + 3]; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      p.pos.set(a[b0] * v + a[b1] * u, a[b0 + 1] * v + a[b1 + 1] * u, a[b0 + 2] * v + a[b1 + 2] * u); p.yon = a[b0 + 3] + dy * u;
      for (var j = 0; j < q.length; j++) koyO(q[j], a, b0 + BS + j * E, b1 + BS + j * E, u);
      // grup yalnız y ekseninde döner: dördeyden gelen x,z = ±π kalırsa oyuncu sonra ters durur
      if (q.length) { var gr = q[0]; gr.rotation.set(0, 2 * Math.atan2(gr.quaternion.y, gr.quaternion.w), 0); if (!gr.matrixAutoUpdate) gr.updateMatrix(); }
      // yüz saati de ilerler (yoksa kapalı göz donar); ağır çekimde göz kırpma ve kapanan gülüş gösterilmez
      var k = p.k, yh = k && k.h; if (yh && k.tarif && k.tarif.yuz) { for (var y = 0; y < YZ.length; y++) yh[YZ[y]] = a[b0 + 5 + y] * v + a[b1 + 5 + y] * u; if (TEKRAR.aktif) { yh.kirp = Math.min(yh.kirp, .15); if (yh.gul > .7) yh.cene = Math.min(yh.cene, .28); } k.tarif.yuz(k, yh, (k.zaman || 0) + yuzT); }   // yüz de o andaki hâline döner
    }
  }
  function uygula(t) {                                             // t: oyun saati
    var i = kare - say; while (i < kare - 2 && zam[(i + 1) % N] <= t) i++;
    var s0 = i % N, s1 = (i + 1) % N, u = kis((t - zam[s0]) / Math.max(1e-4, zam[s1] - zam[s0]), 0, 1);
    koyHepsi(veri, s0 * OY * AY, s1 * OY * AY, topV, s0 * AT, s1 * AT, u);
  }

  var yuzT = 0, agL = [];
  function agGizle(b) {                                            // yalnız hücum kalesinin ağ yüzü; direkler kalır
    if (!b) { for (var i = 0; i < agL.length; i++) agL[i].visible = true; agL.length = 0; return; }
    SAHNE.sahne.traverse(function (o) { if (o.name === 'ag' && o.isMesh && o.visible) { o.updateWorldMatrix(true, false); if (o.matrixWorld.elements[12] > 1) { agL.push(o); } } }); for (i = 0; i < agL.length; i++) agL[i].visible = false;
  }

  // ---- akış
  function hizAn(t) {                                              // vuruş anı en yavaş, topun uçuşu canlı, ağda yine yavaş
    var a = Math.abs(t - vur - .03); if (a < .16) return .34; if (t < vur) return .85; return t > golT - .04 ? .5 : .62;
  }
  function basla() {
    if (TEKRAR.aktif || golT < 0 || say < 40 || !L()) return false;
    try {
      denetle(L()); if (say < 40) return false;
      var ilk = zam[(kare - say) % N] + .03; son = Math.min(zam[(kare - 1) % N], golT + .42); vur = vurT > golT - 2.4 && vurT <= golT ? vurT : golT - .5;
      bas = Math.max(ilk, vur - .85, golT - 3); if (son - bas < .5) return false;
      var sure = 0; for (var t = bas; t < son; t += .01) sure += .01 / hizAn(t); hizK = Math.max(1, sure / 3.35);
      kaydetHepsi(yedek, 0, topY, 0); var v = OYUN.topHiz && OYUN.topHiz(); if (v) { hizY[0] = v.x; hizY[1] = v.y; hizY[2] = v.z; }
      for (var i = 0; i < parca.length; i++) { gorY[i] = liste[i].k.grup.visible ? 1 : 0; }
      var gp = golcuP(); if (gp) { var cok = false; for (t = bas; t <= vur && !cok; t += .06) { uygula(t); var tk = OYUN.topKonum(); cok = Math.hypot(tk.x - gp.pos.x, tk.z - gp.pos.z) > 9; } if (cok) { geriKoy(); return false; } }   // golcü ile top ilk açıya sığmıyor: tekrar gösterme
      if (window.KAMERA && KAMERA.goster) KAMERA.goster(); for (i = 0; i < parca.length; i++) liste[i].k.grup.visible = true;
    } catch (e) { hata('basla', e); return false; }
    c = bas; gec = 0; agOldu = kesildi = false; aci = golG && golG.kafa ? 1 : 0; dokunHazir = .35;
    TEKRAR.aktif = FUTBOL.tekrar = true; TEKRAR.kes = true; yan0 = 0; for (i = 0; i < 12; i++) { yuzT = i * .05; uygula(c); } goster(true); OLAY.emit('tekrar', { aktif: true, yildiz: !!(golG && golG.yildiz) }); return true;
  }
  var aciSira = 0;
  function geriKoy() { yuzT += .05; koyHepsi(yedek, 0, 0, topY, 0, 0, 0); yuzT = 0; var v = OYUN.topHiz && OYUN.topHiz(); if (v) v.set(hizY[0], hizY[1], hizY[2]); }
  function bitir() {
    if (!TEKRAR.aktif) return; TEKRAR.aktif = FUTBOL.tekrar = false; goster(false); agGizle(false);
    try { if (window.KAMERA) { KAMERA.goster && KAMERA.goster(); KAMERA.aniden(); } geriKoy(); for (var i = 0; i < parca.length; i++) liste[i].k.grup.visible = true; } catch (e) { hata('bitir', e); }
    golT = -1; say = 0; OLAY.emit('tekrar', { aktif: false });
  }
  function ilerle(dt) {
    kdt = dt; dokunHazir -= dt; gec += dt; yuzT += dt; c += dt * hizAn(c) * hizK; if (c >= son || gec > 5) { bitir(); return; } uygula(c);
    if (!agOldu && c >= golT) { agOldu = true; try { window.SAHA && SAHA.agSalla && SAHA.agSalla(1, OYUN.topKonum(), 1); } catch (e) { hata('ağ', e); } }
    if (false && !kesildi && aci !== 1 &&   /* sakin kamera (ebeveyn): tekrar tek açıdan, kesmesiz */ c > vur + Math.min(.16, (golT - vur) * .4)) { kesildi = true; TEKRAR.kes = true; var gk = golcu(); if (aci === 0 && gk && (gk.x < 4.5 || gk.x > 10 || Math.abs(gk.z) > 3.6)) aci = 2; if (aci === 0) agGizle(true); }
  }
  // kadraj: g = [x, y, z, ln(uzak), eğim, yan]. Açılar: 0 yandan → kale üstü-arkası, 1 yandan alçak (kafa golü), 2 yerden → çapraz
  var R = Math.PI / 180;
  // top golcünün yüzünün önüne düşmesin: şimdi ve az sonrası için en küçük yan/eğim kayması aranır
  var yan0 = 0, DN = [0, 6, -6, 12, -12], tpA = { x: 0, y: 0, z: 0 };
  function topAn(t) { var i = Math.max(kare - say, 0); while (i < kare - 2 && zam[(i + 1) % N] <= t) i++; var s = (i % N) * AT; tpA.x = topV[s]; tpA.y = topV[s + 1]; tpA.z = topV[s + 2]; return tpA; }
  function ortme(g, yan, t, f, pay) {                              // >0: top yüzü örtüyor
    var D = Math.exp(g[3]), ce = Math.cos(g[4]), cx = g[0] - Math.sin(yan) * ce * D, cy = g[1] + Math.sin(g[4]) * D, cz = g[2] + Math.cos(yan) * ce * D;
    var ax = t.x - cx, ay = t.y - cy, az = t.z - cz, bx = f.x - cx, by = f.y - cy, bz = f.z - cz, la = Math.hypot(ax, ay, az), lb = Math.hypot(bx, by, bz); if (la > lb + .1) return 0;
    var c1 = (ax * bx + ay * by + az * bz) / (la * lb); return Math.max(0, .3 / la + .33 / lb + pay - Math.acos(kis(c1, -1, 1)));
  }
  var yz = { x: 0, y: 0, z: 0 };
  function yuzAc(g) {
    var p = golcuP(); if (!p) return; if (p.k.kafaKonum) p.k.kafaKonum(kv); else kv.set(p.pos.x, 1.3, p.pos.z); yz.x = kv.x; yz.y = kv.y; yz.z = kv.z; var t = OYUN.topKonum(), en = 9, sec = 0;
    for (var i = -1; i < DN.length; i++) { var a = (i < 0 ? yan0 : DN[i]) * R, y = g[5] + a, o = ortme(g, y, t, yz, .02) + ortme(g, y, topAn(c + .07), yz, .02) + ortme(g, y, topAn(c + .14), yz, .02); o = o * 20 + Math.abs(a) * .12 + Math.abs(a - yan0 * R) * .25; if (o < en) { en = o; sec = a / R; } }
    yan0 = sec; g[5] += sec * R;
  }
  var kv = new THREE.Vector3();
  function golcuP() { if (golG && liste) for (var i = 0; i < parca.length; i++) if (liste[i].kim === golG.kim) return liste[i]; return null; }
  function golcu() { if (golG && liste) for (var i = 0; i < parca.length; i++) if (liste[i].kim === golG.kim) return liste[i].pos; return null; }
  // Son kadraj burada hesaplanır (kamera yayı beklenmez): yumuşak takip, sonra "top hep, ilk açıda golcü de içeride" şartı.
  var q = new Float64Array(6), qa = new Float64Array(6), qb = new Float64Array(6), yeniK = true, kdt = 0, pk = null, pv = new THREE.Vector3(), PX = new Float64Array(9), sigK = 0;
  function kur(a) { var D = Math.exp(a[3]), ce = Math.cos(a[4]); pk.position.set(a[0] - Math.sin(a[5]) * ce * D, Math.max(.35, a[1] + Math.sin(a[4]) * D), a[2] + Math.cos(a[5]) * ce * D); pv.set(a[0], a[1], a[2]); pk.lookAt(pv); pk.updateMatrixWorld(); }
  function sigdir(a, n) {                                          // PX: n nokta (x,y,z); odak yana/yukarı kayar, sığmazsa uzaklaşır
    var c = SAHNE.kamera, tv = Math.tan(c.fov * R / 2), th = tv * c.aspect, i, tur;
    for (tur = 0; tur < 6; tur++) {
      kur(a); var x0 = 9, x1 = -9, y0 = 9, y1 = -9, de = 0, yakin = 99;
      for (i = 0; i < n; i++) { pv.set(PX[i * 3], PX[i * 3 + 1], PX[i * 3 + 2]).applyMatrix4(pk.matrixWorldInverse); var z = -pv.z; yakin = Math.min(yakin, z); z = Math.max(z, .5); var yr = i ? 0 : .5; x0 = Math.min(x0, (pv.x - yr) / z / th); x1 = Math.max(x1, (pv.x + yr) / z / th); y0 = Math.min(y0, (pv.y - yr) / z / tv); y1 = Math.max(y1, (pv.y + yr) / z / tv); de = Math.max(de, z); }
      if (yakin < 2.6) { a[3] = Math.log(Math.exp(a[3]) + 2.7 - yakin); continue; }
      var k = Math.max((x1 - x0) / 1.7, (y1 - y0) / 1.5); if (k > 1) { a[3] = Math.min(Math.log(24), a[3] + Math.log(k * 1.02)); continue; }
      var ix = x1 > .85 ? x1 - .85 : x0 < -.85 ? x0 + .85 : 0, iy = y1 > .72 ? y1 - .72 : y0 < -.8 ? y0 + .8 : 0; if (!ix && !iy) return true;
      ix *= de * th; a[0] += ix * Math.cos(a[5]); a[2] += ix * Math.sin(a[5]); a[1] += iy * de * tv;
    }
    return false;
  }
  function nokta(i, x, y, z) { PX[i * 3] = x; PX[i * 3 + 1] = y; PX[i * 3 + 2] = z; }
  function kadraj(g) {
    var i, ilkK = false; if (!pk) pk = new THREE.PerspectiveCamera(); if (TEKRAR.kes) { yeniK = true; yan0 = 0; }
    kadrajHam(q); if (yeniK) { qa.set(q); qb.set(q); yeniK = false; ilkK = true; sigK = kesildi ? 0 : 1; }
    var e = 1 - Math.exp(-9 * kdt); for (i = 0; i < 6; i++) { qa[i] += (q[i] - qa[i]) * e; qb[i] += (qa[i] - qb[i]) * e; }
    var t = OYUN.topKonum(), gp = golcuP(), n = 1; if (kesildi) sigK = 0; else if (c < vur + .1) sigK = 1; else sigK = Math.max(0, sigK - kdt * 4);
    nokta(0, t.x, t.y, t.z);
    if (gp && sigK > 0) { var b = gp.k.boy || 1.4, u = c < vur + .1 ? 1 : sigK * sigK * (3 - 2 * sigK); n = 3; nokta(1, t.x + (gp.pos.x - t.x) * u, t.y + (gp.pos.y + .1 - t.y) * u, t.z + (gp.pos.z - t.z) * u); nokta(2, t.x + (gp.pos.x - t.x) * u, t.y + (gp.pos.y + b - t.y) * u, t.z + (gp.pos.z - t.z) * u); }
    if (!sigdir(qb, n) && n > 1) sigdir(qb, 1); if (ilkK) qa.set(qb);
    for (i = 0; i < 6; i++) g[i] = qb[i]; TEKRAR.kes = true;       // kamera bu kadraja birebir oturur
  }
  function kadrajHam(g) {
    var o = window.SAHA && SAHA.olcu || { boy: 26, kaleGen: 5.4 }, HL = o.boy / 2, t = OYUN.topKonum(), gk = golcu() || t, once = c < vur + .1, u = once ? .5 : .12;
    var x = t.x * (1 - u) + gk.x * u, z = t.z * (1 - u) + gk.z * u, k = SAHNE.kamera, gen = Math.max(1, 1.2 / k.aspect), uz, eg, yan, y;
    if (aci === 1) { x = x * .72 + (HL - 1) * .28; z *= .8; y = 1.15 + t.y * .2; uz = Math.max(8.5, 1.5 * (HL - gk.x) + 3); uz = Math.min(uz, 12.5); eg = 8; yan = 0; }
    else if (!kesildi) { y = .95; uz = 11.5; eg = 13; yan = 0; x = Math.min(x, HL - 3.6); }
    else if (aci === 0) { var i = kis((t.x - 8) / 4.5, 0, 1); x = HL - 2; z = kis(t.z * (.45 + .25 * i) + gk.z * (.34 - .16 * i), -2, 2); y = .5; uz = 8; eg = 18; yan = -90; gen = 1; }   // kale arkası: yakın ağ gizli; top ve golcü bize doğru, top içeri girince de kadrajda
    else { x = (HL - 1.5 + (t.x - HL) * .3) * .7 + Math.max(gk.x, 5) * .3; z = t.z * .5 + gk.z * .25; y = 1.05; uz = 9; eg = 9; yan = 44; }
    g[0] = x; g[1] = y; g[2] = z; g[3] = Math.log(uz * gen); g[4] = eg * R; g[5] = yan * R; yuzAc(g);
  }

  // ---- köşede dönen küçük film makarası (yazısız)
  function goster(b) {
    if (!simge && b) {
      simge = document.createElement('div'); simge.id = 'ff-film'; simge.style.cssText = 'position:fixed;left:calc(22px + env(safe-area-inset-left));top:46px;width:74px;height:74px;z-index:30;pointer-events:none;transition:transform .25s cubic-bezier(.3,1.6,.5,1);transform:scale(0)';
      var d = ''; for (var i = 0; i < 5; i++) { var a = i * 72 * R; d += '<circle cx="' + (50 + 21 * Math.sin(a)).toFixed(1) + '" cy="' + (50 - 21 * Math.cos(a)).toFixed(1) + '" r="8.4" fill="#2b1540"/>'; }
      simge.innerHTML = '<svg viewBox="0 0 100 100" width="100%" height="100%"><g><circle cx="50" cy="50" r="43" fill="#ffd23a" stroke="#2b1540" stroke-width="7"/><circle cx="50" cy="50" r="35" fill="#ff8a1e"/>' + d + '<circle cx="50" cy="50" r="5.5" fill="#fff6dc" stroke="#2b1540" stroke-width="3"/><animateTransform attributeName="transform" type="rotate" from="0 50 50" to="-360 50 50" dur="2.6s" repeatCount="indefinite"/></g><path d="M20 33 A34 34 0 0 1 42 17" fill="none" stroke="#fff6dc" stroke-width="6" stroke-linecap="round"/></svg>';
      document.body.appendChild(simge); simge.offsetWidth;
    }
    if (simge) simge.style.transform = b ? 'scale(1)' : 'scale(0)';
  }

  var TEKRAR = window.TEKRAR = {
    aktif: false, kes: false, yayHiz: 7, kadraj: kadraj, basla: basla, atla: function () { if (TEKRAR.aktif) bitir(); },
    onuAc: function (f) { if (golG && (aci !== 1 || c < vur + .15)) { var p = golcu(); if (p) f(golG.kim, p.x, p.z, .75, 1); } },
    uygun: function (g) {                                          // yalnız bizim gol; ardışık iki golden biri; yıldız, kafa ve gelişine hep
      g = g || golG; if (!g || !(g.takim === 'biz' || g.takim === 0) || (window.FUTBOL && FUTBOL.bayrak && FUTBOL.bayrak.tekrarYok)) return false;
      if (g.yildiz || g.kafa || g.gelisine) return true; return sonUygun;
    },
    bilgi: function () { return { say: say, golT: golT, vurT: vurT, c: c, bas: bas, son: son, aci: aci, sure: gec, parca: parca.map(function (p) { return p.length; }) }; },
    sec: function (a) { aciSira = a; }
  };
  function on(ad, f) { OLAY.on(ad, function (v) { try { f(v || {}); } catch (e) { hata(ad, e); } }); }
  on('vurus', function (v) { if (golT < 0 && v.tur !== 'pas' && v.tur !== 'degaj') { vurT = ZAMAN.t; vurTur = v.tur; } });
  on('gol', function (g) { if (TEKRAR.aktif) return; golG = { takim: g.takim, kim: g.kim && g.kim.kim || g.kim, yildiz: g.yildiz, kafa: g.kafa || vurTur === 'kafa', gelisine: g.gelisine }; golT = ZAMAN.t; donT = ZAMAN.t + .5; if (g.takim === 'biz' || g.takim === 0) sonUygun = !sonUygun; });
  on('tekrarAtla', function () { TEKRAR.atla(); });
  on('durum', function (v) { v = typeof v === 'object' ? v.d || v.durum : v; if (v !== 'gol' && v !== 'tekrar' && v !== 'mola') { if (TEKRAR.aktif) bitir(); if (golT >= 0) { golT = -1; say = 0; } } });
  addEventListener('pointerdown', function (e) { if (TEKRAR.aktif && dokunHazir <= 0 && FUTBOL.durumu !== 'mola' && !(e.target && e.target.closest && e.target.closest('[data-ff-dugme="mola"]'))) bitir(); }, true);

  FUTBOL.sistem('tekrar', {
    sira: 58,
    herKare: function (dt) {
      if (FUTBOL.durumu === 'mola') return;
      if (TEKRAR.aktif) { ilerle(Math.min(dt, .05)); return; }
      if (!/^(oyun|altin|gol)$/.test(FUTBOL.durumu) || (golT >= 0 && ZAMAN.t > donT)) return;
      if (ZAMAN.t - sonT >= 1 / HZ - .003 || ZAMAN.t < sonT) { sonT = ZAMAN.t; try { kaydet(); } catch (e) { hata('kaydet', e); } }
    },
    sifirla: function () { bitir(); golT = -1; say = 0; vurT = -9; sonUygun = false; aciSira = 0; }
  });
})();
