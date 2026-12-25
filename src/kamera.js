/* Kamera: maç kadrajı (alçak, yandan), yakın planlar (gol, kupa, tanıtım, giriş), önü kapatanı gizleme. Sahibi: kamera.
   Bütün kadrajlar tek biçimde: odak noktası (x,y,z) + uzaklık + eğim + yan dönüş. Aralarında yaylarla geçilir, sıçrama olmaz.
   KAMERA.odak(nokta|kim|işlev, {uzak,egim,yan,bakY,sure,gecis}) · birak() · giris(b|{x,y,z,uzak,egim,yan}) · itme(guc) · ekran(v3,out) · aniden() */
(function () {
  'use strict';
  var R = Math.PI / 180, FOV = 30, TV = Math.tan(FOV * R / 2);
  var EGIM = 27, UZAK = 15.8, UZAK_COK = 1.35, COK_K = 1.75, COK_G = 1.4, BAK_Y = .95;
  // kenar payları (ekranın yarısı = 1). Üstte skor, altta düğmeler var.
  var PAY = { top: 0.71, topEn: 0.74, kontrol: .89, kale: .895, ust: .76, alt: .70 };
  var V = THREE.Vector3;
  var kis = function (a, b, c) { return a < b ? b : a > c ? c : a; };
  var yum = function (a, b, x) { x = kis((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  function hata(y, e) { try { window.FUTBOL && FUTBOL.hata ? FUTBOL.hata('kamera ' + y, e) : console.warn('kamera', y, e); } catch (x) { } }
  function kam() { return window.SAHNE && SAHNE.kamera || (window.MV && MV.ctx && MV.ctx.kamera) || null; }

  // ---------------------------------------------------------------- yaylar: d[i] değer, h[i] hız, i: 0 x, 1 y, 2 z, 3 uzak(log), 4 egim, 5 yan
  var d = new Float64Array(6), h = new Float64Array(6), g = new Float64Array(6), w = new Float64Array(6);
  d[1] = BAK_Y; d[3] = Math.log(UZAK); d[4] = EGIM * R;
  function yay(i, dt) { var x = d[i] - g[i], e = Math.exp(-w[i] * dt), t = (h[i] + w[i] * x) * dt; h[i] = (h[i] - w[i] * t) * e; d[i] = g[i] + (x + t) * e; }

  var top = new V(), tv = new V(), kp = new V(), fp = new V(), _p = new V(), _q = new V(), _r = new V();
  var kVar = false, ani = true, durum = 'baslik', oran = 4 / 3, th = TV * oran, yanX = 0, bizde = 1, bizY = 1, payT = 0, uzK = 0, vurguT = 0, itT = 0, itH = 0;
  var plan = null, girisP = null, gol = null, kupa = null, dT = 0, gecisW = 0, kay = 0, eskiX = 0, eskiZ = 0, dis = false, devrT = 0, gizli = [], T = 0;
  var emir = { hedef: null, nokta: new V(), uzak: 7, egim: 14, yan: 0, bakY: .8, sure: 0 };
  var golNokta = new V(), agN = new V();
  var kare = { top: null, kontrol: null };

  function olc() { return window.SAHA && SAHA.olcu || { boy: 26, en: 16, kaleGen: 5.4, kaleYuk: 2.5, kaleDerin: 1.5 }; }
  function noktaOku(n, o) {
    if (typeof n === 'function') n = n(); if (!n) return false;
    if (n.isObject3D) { n.getWorldPosition(o); return true; }
    if (n.pos && typeof n.pos.x === 'number') n = n.pos;
    if (typeof n === 'string') n = window.OYUN && OYUN.oyuncuKonum ? OYUN.oyuncuKonum(n) : null;
    if (!n || typeof n.x !== 'number' || n.x !== n.x) return false;
    o.set(n.x, n.y || 0, n.z || 0); return true;
  }
  function kimBul(kim) { var L = window.OYUN && OYUN.oyuncular && OYUN.oyuncular(); if (L) for (var i = 0; i < L.length; i++) if (L[i] && (L[i].kim === kim || L[i] === kim)) return L[i]; return null; }
  function oku() {
    var O = window.OYUN; kVar = false; if (!O) return;
    try {
      // yükseklik en çok 3 m sayılır: çok yükselen topun peşinden saha bırakılmaz, topun yeri (gölgesi) kadrajda kalır
      var t = O.topKonum && O.topKonum(), v = O.topHiz && O.topHiz(); if (t && t.x === t.x) top.set(t.x, Math.min(t.y, 3), t.z); if (v && v.x === v.x) tv.set(v.x, v.y, v.z);
      var k = O.kontrolEdilen && O.kontrolEdilen(); kVar = !!k && noktaOku(k, kp);
      var sh = O.top && O.top.sahip; if (sh) bizde = sh.takim ? 0 : 1;                    // top kimde (boştayken son sahibi)
    } catch (e) { hata('oku', e); }
  }

  // ---------------------------------------------------------------- maç kadrajı
  // Noktalar kümesi: her nokta için "ekranda şu payın içinde kal" şartı; önce uzaklık, sonra odak bulunur.
  var N = 0, nr = new Float64Array(8), nh = new Float64Array(8), ny = new Float64Array(8), nk = new Float64Array(8);
  var cy, sy, ce, se;
  function nokta(x, y, z, pay) { nr[N] = x * cy + z * sy; nh[N] = x * sy - z * cy; ny[N] = y; nk[N] = pay * th; N++; }
  /* SAKİN KAMERA (ebeveyn, 25 Aralık 2026: "kamera çok dönüyor, biraz daha statik olsun, Feza için daha rahat olur"):
     açı hiç dönmez, yakınlık sabittir; kamera yalnız yumuşakça sağa-sola (çok az öne-arkaya) kayar, küçük hareketlerde kıpırdamaz. Kale önünde durur, kale kendiliğinden kadrajdadır. */
  var SK = { uzak: 17.6, uc: 8.5, olu: 1.3, oluZ: 1.2, w: 3, x: 0, z: 0 };
  function macHedef(dt) {
    var o = olc(), eg = EGIM * R, D = SK.uzak * (oran < 1 ? 1.3 : 1), yari = D * th, uc = Math.max(0, o.boy / 2 + .75 - yari * .92), kx = kVar ? kp.x : top.x, kz = kVar ? kp.z : top.z;
    if (oran > 1.2 && oran < 1.5) uc = SK.uc;
    cy = 1; sy = 0; ce = Math.cos(eg); se = Math.sin(eg);
    var tx = kis(top.x * 1.4, -uc, uc), tz = 1.5 + .36 * kis(top.z * .7 + kz * .3, -8, 8);
    // yönetilen oyuncu ve top birlikte sığsın; olmuyorsa azıcık, yavaşça uzaklaş
    var ge = Math.abs(kx - top.x) / 2 + .9, dz = Math.max(top.z, kz) - tz, De = ge / (.86 * th) + Math.max(0, dz) * ce; D = kis(De, D, D * (oran < 1 ? 1.45 : 1.22)); yari = D * th;
    var a1 = kx - (yari - Math.max(0, kz - tz) * ce * th) * .84, b1 = kx + (yari - Math.max(0, kz - tz) * ce * th) * .84; tx = kis(tx, a1, b1);
    a1 = top.x - (yari - Math.max(0, top.z - tz) * ce * th) * .78; b1 = top.x + (yari - Math.max(0, top.z - tz) * ce * th) * .78; tx = kis(tx, a1, b1);
    // ölü bölge: hedef bu kadar kaymadan kamera yerinden oynamaz
    if (ani) { SK.x = tx; SK.z = tz; } else { SK.x = kis(SK.x, tx - SK.olu, tx + SK.olu); SK.z = kis(SK.z, tz - SK.oluZ, tz + SK.oluZ); if (Math.abs(tx) >= uc - .01) SK.x += (tx - SK.x) * (1 - Math.exp(-1.2 * dt)); }
    g[0] = SK.x; g[1] = BAK_Y; g[2] = SK.z; g[3] = Math.log(D); g[4] = eg; g[5] = 0;
    dugmeIt(g, D, .3, 1);
    w[0] = SK.w; w[2] = 2.2; w[1] = 3; w[3] = 1.8; w[4] = 3; w[5] = 3;
  }
  // PAS/ŞUT düğmelerinin gerçek yeri (ekran payı olarak); oynanan oyuncu ve ayağındaki top buraya girmesin
  var DG = { sol: 9, ust: -9, t: 0, yol: 0 }, dgN = null;
  function dugmeOku(dt) {
    if ((DG.t -= dt) > 0) return; DG.t = .4; var l = 9, u = -9; if (!dgN || !dgN.length || !dgN[0].isConnected) dgN = document.querySelectorAll('[data-ff-dugme="pas"],[data-ff-dugme="sut"]');
    for (var i = 0; i < dgN.length; i++) { var r = dgN[i].getBoundingClientRect(); if (r.width < 8) continue; l = Math.min(l, r.left / innerWidth * 2 - 1); u = Math.max(u, 1 - r.top / innerHeight * 2); }
    DG.sol = l - .035; DG.ust = u + .045;
  }
  // a: [x, y, z, uzak, eğim, yan] dizisi; odağı sağa ya da kameraya doğru, k oranında iter
  var _it = { r: 0, q: 0 };
  function dugmeIt(a, D, on, k) {
    if (DG.sol > 1 || !kVar || DG.kapali) return; var c = Math.cos(a[5]), s = Math.sin(a[5]), e = Math.cos(a[4]), n = Math.sin(a[4]), yakin = Math.hypot(kp.x - top.x, kp.z - top.z) < 2.2;
    var sag = -9, alt = 9, sagDe = D, altDe = D;
    for (var i = 0; i < (yakin ? 2 : 1); i++) {
      var p = i ? top : kp, en = i ? .34 : .5, lx = yakin ? tv.x * on : 0, lz = yakin ? tv.z * on : 0, x = p.x + lx - a[0], z = p.z + lz - a[2], h = x * s - z * c, y = (i ? Math.max(0, p.y - .3) : 0) - a[1], de = D + h * e - y * n;
      var nx = (x * c + z * s + en) / (de * th), ny = (h * n + y * e - .12) / (de * TV); if (nx > sag) { sag = nx; sagDe = de; } if (ny < alt) { alt = ny; altDe = de; }
    }
    var ix = sag - DG.sol, iy = DG.ust - alt; if (ix <= 0 || iy <= 0) return;
    var mx = ix * sagDe * th * yum(0, .22, iy) * k; a[0] += mx * c; a[2] += mx * s;                 // sakin kamera: yalnız yana, kademeli
  }
  // yaydan sonra: top yine de kenara kaçtıysa odağı yumuşakça it (sert sınır daha dışarıda)
  function kontrolKoru(dt) {                                       // yönetilen oyuncu gövdesiyle içeride kalsın (sonra topKoru: top son söz sahibi)
    if (!kVar) return; var c = Math.cos(d[5]), s = Math.sin(d[5]), e = Math.cos(d[4]), n = Math.sin(d[4]), D = Math.exp(d[3]), x = kp.x - d[0], z = kp.z - d[2], hh = x * s - z * c, k = 1 - Math.exp(-9 * dt);
    var de = D + hh * e + d[1] * n, r = x * c + z * s, a = (Math.abs(r) + .45) / (de * th) - .95; if (a > 0) { a *= Math.sign(r) * de * th * k; d[0] += a * c; d[2] += a * s; }
    var al = (hh * n - d[1] * e) / (de * TV), du = D + hh * e - (1.7 - d[1]) * n, us = (hh * n + (1.7 - d[1]) * e) / (du * TV), i = al < -.94 ? (al + .94) * de : us > .94 ? (us - .94) * du : 0;
    if (i) { i *= TV * k / (n + .2 * e); d[0] += i * s; d[2] -= i * c; }
  }
  function topKoru(dt) {
    var yan = d[5]; cy = Math.cos(yan); sy = Math.sin(yan); ce = Math.cos(d[4]); se = Math.sin(d[4]);
    var D = Math.exp(d[3]), x = top.x - d[0], z = top.z - d[2], r = x * cy + z * sy, de = D + (x * sy - z * cy) * ce - (top.y - d[1]) * se, n = r / (de * th), a = Math.abs(n);
    var ty = (x * sy - z * cy) * se + (top.y - d[1]) * ce, my = ty / (de * TV), ay = Math.abs(my);
    if (ay > .8) { var iy = (ay - .8) * (1 - Math.exp(-14 * dt)); if (ay - iy > .93) iy = ay - .93; iy *= Math.sign(my) * de * TV / (se + .2 * ce); d[0] += iy * sy; d[2] -= iy * cy; }
    var pe = .82; if (a <= pe) return;
    var it = (a - pe) * (1 - Math.exp(-9 * dt)); if (a - it > .96) it = a - .96;
    it *= Math.sign(n) * de * th; d[0] += it * cy; d[2] += it * sy;
  }

  // ---------------------------------------------------------------- hazır planlar (g'ye yazar, geçiş hızını döndürür)
  function koy(x, y, z, uzak, egim, yan) { g[0] = x; g[1] = y; g[2] = z; g[3] = Math.log(uzak); g[4] = egim * R; g[5] = yan * R; }
  function dar(genis, uzak) { return Math.max(uzak, genis / 2 / th); }          // bu genişlik ekrana sığsın
  function planlar(dt) {
    if (emir.hedef) {
      if (noktaOku(emir.hedef, emir.nokta) || emir.nokta) koy(emir.nokta.x, emir.nokta.y * .4 + emir.bakY, emir.nokta.z, emir.uzak, emir.egim, emir.yan);
      if ((emir.sure -= dt) <= 0) emir.hedef = null; return emir.w;
    }
    if (durum === 'baslik') { var p = girisP || GIRIS0; koy(p.x || 0, p.y == null ? 1.12 : p.y, p.z || 0, dar(p.genis || 3.3, p.uzak || 7), p.egim == null ? 7 : p.egim, (p.yan || 0) ); return 4; }
    if (gol) return golPlan(dt);
    if (durum === 'tanitim') {
      var u = yum(0, 3.4, dT); koy(0, 1 - .05 * u, 0, dar(5.2, 13.5 - 5 * u), 9 + 4 * u, -10 + 10 * u); return 3 + 3 * yum(0, 1.2, dT);
    }
    if (durum === 'bitti') { var k = kupa || KUPA0; koy(k.x || 0, oran < 1 ? 1.75 : 1.2, k.z || 0, dar(oran < 1 ? 4.5 : 6.4, 7.6), 9, 0); return 3; }
    if (durum === 'devre') { koy(oran < 1 ? -1.4 : -.4, oran < 1 ? 1.5 : 1, 2.2, dar(oran < 1 ? 4.2 : 6.2, 8.4), 11, 4); return 3.2; }
    return 0;
  }
  var GIRIS0 = {}, KUPA0 = {};
  // kucaklaşmada öne geçen arkadaş golcüyü örterse kamera açık yana döner
  function yanaKay(G, p, dt) {
    var L = window.OYUN && OYUN.oyuncular && OYUN.oyuncular(), it = 0, kal = 0; if (!L) return; var cs = Math.cos(d[5]), sn = Math.sin(d[5]);
    for (var i = 0; i < L.length; i++) {
      var o = L[i] && L[i].k && L[i].k.grup; if (!o || L[i] === p) continue; var x = o.position.x - golNokta.x, z = o.position.z - golNokta.z, r = x * cs + z * sn, on = -x * sn + z * cs, uzun = (L[i].k.boy || 1.6) > (p && p.k && p.k.boy || 1.6) + .25;
      if (uzun && !L[i].takim && on > -.7 && on < 3 && Math.abs(r) < 1.9) kal = 1;
      if (on > .25 && on < 3 && Math.abs(r) < 1) it += (r >= 0 ? 1 : -1) * (1 - Math.abs(r));
      else if (uzun && on > .1 && on < 3 && Math.abs(r) < 1.7) it += (r >= 0 ? 1 : -1) * .5;
    }
    var tx = top.x - golNokta.x, tz = top.z - golNokta.z, tr = tx * cs + tz * sn, to = -tx * sn + tz * cs;   // önde duran top da bacakları örtmesin
    if (to > .2 && to < 3.2 && Math.abs(tr) < 1.1) it += (tr >= 0 ? 1 : -1) * (1.1 - Math.abs(tr));
    G.ac = (G.ac || 0) + (kal - (G.ac || 0)) * (1 - Math.exp(-3 * dt));
    G.kayma = kis((G.kayma || 0) + kis(it * 2, -1, 1) * 12 * dt, -8, 8);
  }
  function golPlan(dt) {
    var G = gol; G.t += dt; var biz = G.biz, sg = biz ? 1 : -1, HL = olc().boy / 2;
    if (G.t < G.ag) return 0;                                                    // top ağdayken kamera yerinde kalır
    var p = G.p || (G.p = kimBul(G.kim)); if (p) noktaOku(p.k && p.k.grup && p.k.grup.position || p.pos, golNokta);
    var boy = p && p.k && p.k.boy || 1.6;
    if (G.yan == null) {                                                      // açı bir kez seçilir: golcünün önü, kale direkleri araya girmeden
      var yon = p ? (p.yon || 0) : 0; yon = Math.atan2(Math.sin(yon), Math.cos(yon)); var a = kis(-yon / R, -6, 6);
      if (golNokta.x > HL - 5) a = Math.max(a, 4); else if (golNokta.x < -HL + 5) a = Math.min(a, -4);
      G.yan = a;
    }
    var ku = biz ? yum(G.ag + 2.6, G.ag + 3.5, G.t) : 0, uz = biz ? 5.7 + ku * 1.4 : 6, sic = 0;
    if (p && p.k && p.k.kafaKonum) { p.k.kafaKonum(_q); if (G.kafa == null) G.kafa = Math.min(_q.y, boy); sic = kis(_q.y - Math.min(G.kafa, boy * .9), 0, .8); }   // sıçrayınca kadraj yukarı kayar, saç skorun altına girmesin
    if (biz && G.t > G.ag + .25) yanaKay(G, p, dt);
    koy(golNokta.x, boy * .57 + Math.max(golNokta.y * .45, sic * .6) + .2 * (G.ac || 0), golNokta.z, dar(biz ? 2.6 + ku * 1.2 : 2.8, uz * boy / 1.6) * (1 + .2 * (G.ac || 0)), 7 + ku * 6, G.yan + (G.kayma || 0));
    return 5;
  }

  // ---------------------------------------------------------------- hedefin önünü kapatanı gizle
  function goster() { for (var i = 0; i < gizli.length; i++) gizli[i].visible = true; gizli.length = 0; }
  function onuAc(hedefKim, x, z, yari, esik) {
    var L = window.OYUN && OYUN.oyuncular && OYUN.oyuncular(), c = kam(); if (!L || !c) return;
    var cx = c.position.x, cz = c.position.z, ax = x - cx, az = z - cz, l = ax * ax + az * az || 1, l1 = Math.sqrt(l);
    for (var i = 0; i < L.length; i++) {
      var p = L[i], o = p && p.k && p.k.grup; if (!o || !o.visible || p.kim === hedefKim) continue;
      var es = esik && p.takim ? .3 : esik, u = ((o.position.x - cx) * ax + (o.position.z - cz) * az) / l, ex = cx + ax * u - o.position.x, ez = cz + az * u - o.position.z;
      var onde = l1 * (1 - u), acik = u * l1 * th + (esik ? 1.6 : 1.1);                        // hedefe göre ne kadar önde, o derinlikte kadrajın yarı eni
      if (u > -.15 && ((onde > .45 && ex * ex + ez * ez < yari * yari * Math.max(.45, u)) || (onde > (es || 1.7) && ex * ex + ez * ez < acik * acik))) { o.visible = false; gizli.push(o); }
    }
  }

  // ---------------------------------------------------------------- her adım
  function yaz() {
    var c = kam(); if (!c) return; var D = Math.exp(d[3]) - itT, yan = d[5];
    cy = Math.cos(yan); sy = Math.sin(yan); ce = Math.cos(d[4]); se = Math.sin(d[4]);
    c.position.set(d[0] - sy * ce * D, Math.max(.35, d[1] + se * D), d[2] + cy * ce * D); _r.set(d[0], d[1], d[2]); c.lookAt(_r); c.updateMatrixWorld();
  }
  function ilerle(dt) {
    if (!(dt > 0)) return; dt = Math.min(dt, .1);
    var c = kam(); if (!c) return;
    if (c.fov !== FOV || c.near !== .2) { c.fov = FOV; c.near = .2; c.updateProjectionMatrix(); }
    oran = c.aspect || 4 / 3; th = TV * oran; T += dt; dT += dt; if (vurguT > 0) vurguT -= dt;
    itH += (-itT * 900 - itH * 42) * dt; itT += itH * dt;
    goster();
    if (window.TEKRAR && TEKRAR.aktif && TEKRAR.kadraj) { TEKRAR.kadraj(g); var tw = TEKRAR.yayHiz || 6; for (var j = 0; j < 6; j++) w[j] = tw; if (TEKRAR.kes) { TEKRAR.kes = false; ani = true; } plan = 'tekrar'; }
    else {
      oku();
      var W = planlar(dt), yeni = W ? 'plan' : 'mac';
      if (W) { for (var i = 0; i < 6; i++) w[i] = W; if (plan === 'tekrar' || ((durum === 'devre' || durum === 'bitti') && dT < .2 && Math.hypot(g[0] - d[0], g[2] - d[2]) > 4)) { ani = true; kay = 1; } }
      else { macHedef(dt); if (plan === 'mac' && Math.hypot(top.x - eskiX, top.z - eskiZ) > 3) { ani = true; kay = 1; } if (plan === 'tekrar') ani = true; else if (plan !== 'mac') { if (Math.hypot(g[0] - d[0], g[2] - d[2]) > 5 || Math.hypot(top.x - d[0], top.z - d[2]) > .62 * th * Math.exp(d[3])) { ani = true; kay = 1; } else gecisW = 1; } if (gecisW > 0) { gecisW = Math.max(0, gecisW - dt / 1.3); for (i = 0; i < 6; i++) w[i] += (4.2 - w[i]) * gecisW; } }
      plan = yeni; eskiX = top.x; eskiZ = top.z;
    }
    if (ani) { ani = false; gecisW = 0; for (i = 0; i < 6; i++) { d[i] = g[i]; h[i] = 0; } if (kay) { kay = 0; d[3] += .05; } }
    else for (i = 0; i < 6; i++) yay(i, dt);
    if (plan === 'mac') { dugmeOku(dt); kontrolKoru(dt); topKoru(dt); dugmeIt(d, Math.exp(d[3]), .15, 1 - Math.exp(-5 * dt)); }
    yaz();
    if (plan === 'tekrar') { if (TEKRAR.onuAc) TEKRAR.onuAc(onuAc); }
    else if (gol && gol.t > gol.ag) onuAc(gol.kim, golNokta.x, golNokta.z, .85 - .35 * yum(gol.ag + 2.6, gol.ag + 3.4, gol.t), 1.15);
  }
  // ağır çekimde ve vuruş donmasında da akar; molada durur
  function devral() {
    var c = kam(); if (!c) return; c.getWorldDirection(_q); var D = 8;
    d[0] = c.position.x + _q.x * D; d[1] = c.position.y + _q.y * D; d[2] = c.position.z + _q.z * D; d[3] = Math.log(D); d[4] = -Math.asin(kis(_q.y, -1, 1)); d[5] = Math.atan2(_q.x, -_q.z);
    h.fill(0); ani = false; devrT = .5;
  }
  var sis = {
    sira: 60,
    herKare: function (dtG) { if (devrT > 0) devrT -= dtG; if (durum !== 'mola' && !dis) ilerle(dtG * Math.min(4, window.FUTBOL && FUTBOL.bayrak && FUTBOL.bayrak.hiz || 1)); },
    sifirla: function () { gol = null; kupa = null; emir.hedef = null; goster(); }
  };

  var KAMERA = window.KAMERA = {
    odak: function (n, o, ek) {
      if (typeof o === 'number') { var s = o; o = ek || {}; o.sure = s; } o = o || {};
      if (!n) { emir.hedef = null; return; }
      if (o.tur === 'gol' || o.tur === 'kupa') return;                         // bunlar kendiliğinden çekilir
      emir.hedef = n; emir.uzak = o.uzak || o.uzaklik || 7; emir.egim = o.egim != null ? o.egim : o.aci != null ? o.aci : 14; emir.yan = o.yan != null ? o.yan : o.yon || 0;
      emir.bakY = o.bakY != null ? o.bakY : .9; emir.sure = o.sure == null ? 2 : o.sure; emir.w = 4.7 / Math.max(.15, o.gecis || .9);
    },
    birak: function () { emir.hedef = null; gol = null; },
    // giriş ekranı açıkken kamerayı giris.js yönetir; kapanınca o anki bakıştan yumuşakça devralınır
    giris: function (b) { if (b && typeof b === 'object') { girisP = b; return; } if (b) { dis = true; goster(); } else if (dis) { dis = false; devral(); } },
    itme: function (guc) { itH += .02 * 42 * kis(guc == null ? 1 : guc, 0, 1.5); },
    ekran: function (v, o) {
      var c = kam(); o = o || {}; if (!c) { o.x = o.y = 0; o.on = false; return o; }
      _q.copy(v).project(c); o.x = (_q.x + 1) / 2 * innerWidth; o.y = (1 - _q.y) / 2 * innerHeight; o.on = _q.z < 1; return o;
    },
    aniden: function () { ani = true; }, sars: function () { }, onuAc: onuAc, goster: goster, ilerle: ilerle,
    ayar: function (o) { if (o.dugme != null) DG.kapali = !o.dugme; if (o.uzak) UZAK = o.uzak; if (o.egim) EGIM = o.egim; for (var a in o) if (a in PAY) PAY[a] = o[a]; ani = true; },
    tekrarAtla: function () { window.TEKRAR && TEKRAR.atla && TEKRAR.atla(); },
    bilgi: function () { return { durum: durum, plan: plan, x: d[0], y: d[1], z: d[2], uzak: Math.exp(d[3]), egim: d[4] / R, yan: d[5] / R, hedef: Array.from(g) }; },
    get yan() { return d[5]; }, get yakin() { return plan !== 'mac'; }
  };

  // ---------------------------------------------------------------- olaylar
  function bagla() {
    if (!window.OLAY) return;
    var on = function (ad, f) { OLAY.on(ad, function (v) { try { f(v || {}); } catch (e) { hata(ad, e); } }); };
    on('durum', function (v) {
      v = typeof v === 'object' ? v.d || v.durum : v; if (!v || v === durum) return; var e = durum;
      if (v === 'mola' || e === 'mola') { if (v === 'mola') { bagla.once = e; durum = 'mola'; return; } if (v === bagla.once) { durum = v; return; } }
      durum = v; dT = 0;
      if (v !== 'gol' && v !== 'tekrar') { gol = null; goster(); }
      if (v !== 'bitti') kupa = null;
      if (v === 'baslik' || v === 'tanitim') { if (devrT <= 0) ani = true; emir.hedef = null; }
      if (v === 'bitti' && (e === 'oyun' || e === 'altin')) emir.hedef = null;
    });
    on('gol', function (v) {
      agN.copy(top); golNokta.copy(top); golNokta.y = 0; emir.hedef = null;
      var biz = v.takim === 'biz' || v.takim === 0; gol = { t: 0, ag: biz ? .6 : .5, biz: biz, kim: v.kim && v.kim.kim || v.kim, p: null, yan: null };
    });
    on('kupa', function (v) { kupa = { x: v.x || 0, z: v.z || 0 }; durum = 'bitti'; gol = null; });
    on('kurtaris', function (v) { if (v.ucarak) vurguT = .9; });
    on('vurus', function (v) { if (v.tur === 'pas' || v.tur === 'degaj') return; var p = kimBul(v.kim && v.kim.kim || v.kim); if (p && !p.takim) KAMERA.itme(v.tur === 'yildiz' ? 1.4 : 1); });
  }
  bagla();
  if (window.FUTBOL && FUTBOL.sistem) FUTBOL.sistem('kamera', sis); else KAMERA.sistem = sis;
})();
