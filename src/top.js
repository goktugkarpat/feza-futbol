/* Feza Futbol — top.js (sahibi: OYUN)
   Ortak maç nesnesi MAC (durum, ölçü, yardımcılar) + top: uçuş, sekme, direk, ağ, ezilme, ayakta sürme, sahiplenme.
   Topun görünüşünü efekt.js yapar: TOP.mesh boş gruptur; konum, dönüş ve ezilme ona yazılır. Global: MAC, TOP */
(function () {
  'use strict';
  var V3 = THREE.Vector3, URL_P = new URLSearchParams(location.search);
  var MAC = window.MAC = {
    G: 9.2, DT: 1 / 60, SAY: {}, olaylar: [], oy: [], biz: [], onlar: [], kontrol: null, girdi: { x: 0, z: 0, pas: false, sut: false },
    OTO: URL_P.has('oto'), OTO_COCUK: URL_P.get('oto') === 'cocuk', SURE: Math.max(5, +(URL_P.get('sure') || 120)),
    // zeka.js yüklenince ZEKA.KURAL bunun yerine geçer
    kural: {
      hiz: { feza: 6.0, fezaTop: 5.6, dost: 5.4, rakip: 4.4, rakipTop: 3.9, kaleci: 5.2 },
      korumaBiz: 1.6, korumaRakip: .5, sersemBiz: .35, kapBekleBiz: 1.2, almaBiz: 1.15, almaRakip: .8,
      tempo: 1, pres: 1, reaksiyon: .3, topKoruma: 1.6, sutArasi: 9, kaleci: .42, bitiris: .56, yildiz: .4
    }
  };
  var G = MAC.G, SAY = MAC.SAY, olaylar = MAC.olaylar, oy = MAC.oy, biz = MAC.biz, onlar = MAC.onlar;
  var O = MAC.olcu = { L: 26, W: 16, HL: 13, HW: 8, KE: 5.4, KY: 2.5, KD: 1.5, R: .30, DIREK: .11 };
  function olculeriAl() {
    var o = (window.SAHA && SAHA.olcu) || {};
    O.L = o.boy || O.L; O.W = o.en || O.W; O.KE = o.kaleGen || O.KE; O.KY = o.kaleYuk || O.KY; O.KD = o.kaleDerin || O.KD; O.DIREK = o.direkR || O.DIREK; O.R = o.topR || O.R;
    O.HL = O.L / 2; O.HW = O.W / 2;
  }
  olculeriAl();

  // ---------- yardımcılar ----------
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function kis(v, a, b) { return v < a ? a : v > b ? b : v; }
  function d2(ax, az, bx, bz) { var x = ax - bx, z = az - bz; return Math.sqrt(x * x + z * z); }
  function hata(e) { try { if (window.FUTBOL && FUTBOL.hata) FUTBOL.hata('oyun', e); else console.warn('oyun:', e); } catch (x) { } }
  function emit(ad, v) {
    olaylar.push(ad); if (olaylar.length > 12) olaylar.shift();
    if (ad === 'vurus' || ad === 'direk' || ad === 'surpriz' || ad === 'kurtaris' || ad === 'calim' || ad === 'topKap') { var a = ad === 'vurus' ? v.tur : ad; SAY[a] = (SAY[a] || 0) + 1; }
    try { if (window.OLAY) OLAY.emit(ad, v); } catch (e) { hata(e); }
  }
  function enYakin(liste, x, z, kalecisiz, haric) {
    var best = null, bd = 1e9;
    for (var i = 0; i < liste.length; i++) {
      var p = liste[i]; if ((kalecisiz && p.kaleci) || p === haric) continue;
      var d = d2(p.pos.x, p.pos.z, x, z); if (d < bd) { bd = d; best = p; }
    }
    return best ? { p: best, d: bd } : null;
  }
  function hatAcikMi(ax, az, bx, bz, rakipler) {
    var dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, enAz = 99;
    for (var i = 0; i < rakipler.length; i++) {
      var r = rakipler[i], t = kis(((r.pos.x - ax) * dx + (r.pos.z - az) * dz) / l2, 0, 1);
      var d = d2(r.pos.x, r.pos.z, ax + dx * t, az + dz * t); if (d < enAz) enAz = d;
    }
    return enAz;
  }
  function bul(kim) { for (var i = 0; i < oy.length; i++) if (oy[i].kim === kim) return oy[i]; return null; }
  function kaleciOf(t) { return t === 0 ? biz[4] : onlar[4]; }

  // ---------- hareket (animasyon) isteği ----------
  function varAnim(ad) {
    var H = window.HAREKET;
    if (H) { var t = H.hepsi || H.tablo || H.liste || H; if (typeof H.var === 'function') return !!H.var(ad); if (t[ad] && typeof t[ad] === 'object') return true; if (t.indexOf) return t.indexOf(ad) >= 0; }
    return !!(window.KARAKTER && KARAKTER.animler && KARAKTER.animler.indexOf && KARAKTER.animler.indexOf(ad) >= 0);
  }
  function anim(p, ad, op) {
    if (p.anim === ad && !op) return;
    p.anim = ad;
    try { if (p.k && p.k.anim) p.k.anim(ad, op); } catch (e) { hata(e); }
  }
  function ozel(p, ad, sn, op) { p.ozelAnim = ad; p.animT = sn; p.anim = ''; anim(p, ad, op); }
  function kos(p, dx, dz, hiz, dur) {
    var d = Math.hypot(dx, dz), du = dur || 0.25;
    if (du >= 0.25 && p.yerde && !p.kaleci && d < du + 0.7) { p.istek.set(0, 0, 0); return; } // yerine varan kıpırdanmasın
    p.yerde = false;
    if (d < du) { p.istek.set(0, 0, 0); if (du >= 0.25) p.yerde = true; return; }
    var k = Math.min(1, d / 1.2) * hiz;
    p.istek.set(dx / d * k, 0, dz / d * k);
  }

  // ---------- durum ----------
  var S = MAC.S = {
    durum: 'baslik', skor: [0, 0], devre: 1, kalan: MAC.SURE, sayac: 0, durumT: 0, rakip: 'penguen', kazanan: null, basladi: false, oyunT: 0,
    golsuz: 0, yildiz: 0, yildizHazir: false, altinT: 0, golBiz: 0, golFeza: 0, golOnlar: 0,
    takilma: 0, kenar: 0, durgunT: 0, kenarT: 0, kupaT: -1, molada: false, baslamaBekle: 0,
    surprizler: [], direkSay: 0, sonGolcu: null, sutSay: [0, 0], kurtaris: [0, 0], sahiplik: [0, 0], kurtarKarar: [0, 0]
  };
  var top = MAC.top = {
    pos: new V3(0, O.R, 0), vel: new V3(), egri: 0, sahip: null, sonVuran: null, kaleIci: 0, mesh: null,
    pasHedef: null, pasT: 0, atis: null, direkT: 0, sekmeT: 0, agT: 0, vurNo: 0, vurT: -9,
    ez: 0, ezV: 0, ezN: new V3(1, 0, 0) // ezilme: ez<0 yassı, ekseni ezN
  };

  // ---------- görünüş düğümü ----------
  var mesh = new THREE.Group(); mesh.name = 'top';
  // dönüş mesh.quaternion'da; ezilme dünya ekseninde (ezN) uygulanır ki yuvarlanırken bozulmasın
  mesh.updateMatrix = function () {
    this.matrix.compose(this.position, this.quaternion, this.scale);
    var z = top.ez;
    if (z > .004 || z < -.004) {
      var b = 1 + z, a = 1 / Math.sqrt(b), n = top.ezN, k = b - a, e = this.matrix.elements;
      for (var i = 0; i < 12; i += 4) {
        var x = e[i], y = e[i + 1], w = e[i + 2], d = (x * n.x + y * n.y + w * n.z) * k;
        e[i] = x * a + n.x * d; e[i + 1] = y * a + n.y * d; e[i + 2] = w * a + n.z * d;
      }
    }
    this.matrixWorldNeedsUpdate = true;
  };
  top.mesh = mesh;
  var yedek = null; // efekt.js topu giydirmediyse oyun topsuz kalmasın; giydirince yedek kalkar
  function yedekGorunus() {
    if (yedek) { if (mesh.children.length > 1) { mesh.remove(yedek); yedek = null; } return; }
    if (mesh.children.length || S.sayac < 2) return;
    yedek = new THREE.Mesh(new THREE.IcosahedronGeometry(O.R, 2), new THREE.MeshBasicMaterial({ color: 0xfffaf0 })); mesh.add(yedek);
  }
  // güç: -.35..0 ; eksen dünya yönü
  function ezil(guc, x, y, z) { var l = Math.sqrt(x * x + y * y + z * z) || 1; top.ezN.set(x / l, y / l, z / l); top.ez = -Math.min(.34, guc); top.ezV = 0; }
  function ezGuncelle(dt) {
    if (top.ez === 0 && top.ezV === 0) return;
    top.ezV += (-900 * top.ez - 20 * top.ezV) * dt; top.ez = kis(top.ez + top.ezV * dt, -.34, .24);
    if (Math.abs(top.ez) < .003 && Math.abs(top.ezV) < .05) top.ez = top.ezV = 0;
  }
  var _q = new THREE.Quaternion(), _ax = new V3();
  function dondur(dt, vx, vz) {
    var h = Math.hypot(vx, vz); if (h < .05) return;
    _ax.set(vz / h, 0, -vx / h); _q.setFromAxisAngle(_ax, h * dt / O.R); mesh.quaternion.premultiply(_q);
  }

  // ---------- vuruş ----------
  // tur: pas | sut | yildiz | kafa | degaj | uzun
  function vur(p, vx, vy, vz, tur, guc, egri, hedef) {
    top.sahip = null; top.vel.set(vx, vy, vz); top.egri = egri || 0; top.sonVuran = p; top.kaleIci = 0; top.vurT = S.oyunT; top.vurNo++;
    if (p.takim === 0) S.baslamaBekle = 0;
    p.vurusBekle = tur === 'pas' ? .35 : .45; top.pasHedef = null; top.bilincliPas = false; top.pasT = 0; top.atis = null; top.calim = null;
    S.sonVurusTur = tur; S.sonAtis = null; guc = guc || .5;
    ezil(tur === 'pas' ? .16 : tur === 'sut' ? .22 + guc * .08 : tur === 'yildiz' ? .34 : .2, vx, vy, vz);
    emit('vurus', { kim: p.kim, tur: tur, guc: guc, x: top.pos.x, y: top.pos.y, z: top.pos.z, hedef: hedef ? hedef.kim : null });
  }

  // uçuşu aynı fizikle önceden dene: kale çizgisine (gx) varınca [z, y, süre]; varamazsa null
  var _sd = [0, 0, 0];
  function dene(vx, vy, vz, egri, gx) {
    var x = top.pos.x, y = top.pos.y, z = top.pos.z, dt = 1 / 60, t = 0, s = gx > x ? 1 : -1;
    for (var i = 0; i < 240; i++) {
      vy -= G * dt; var hd = 1 - .06 * dt; vx *= hd; vz *= hd;
      if (egri) { var h = Math.hypot(vx, vz); if (h > 2) { vx += -vz / h * egri * dt; vz += vx / h * egri * dt; } egri *= Math.exp(-.6 * dt); }
      var px = x; x += vx * dt; y += vy * dt; z += vz * dt; t += dt;
      if (s * (x - gx) >= 0) { var f = (gx - px) / ((x - px) || 1e-6); _sd[0] = z - vz * dt * (1 - f); _sd[1] = y - vy * dt * (1 - f); _sd[2] = t; return _sd; }
      if (y < O.R) { y = O.R; if (vy < -1.3) { vy = -vy * .45; vx *= .86; vz *= .86; } else vy = 0; }
    }
    return null;
  }

  // ---------- ayaktaki top ----------
  function ayakta(s, dt) {
    var p = top.pos, tx, ty = O.R, tz, sh = Math.hypot(s.vel.x, s.vel.z), yon = s.yon;
    if (s.kaleci) {
      var gf = .42; tx = s.pos.x + Math.sin(yon) * gf; tz = s.pos.z + Math.cos(yon) * gf; ty = s.boy ? s.boy * .42 : .6;
      if (s.yatT > 0 && s.yatYan) { tz += s.yatYan * .75; ty = .35; }
      if (s.k && s.k.elKonum) { // top gerçekten ellerin arasında dursun
        try { s.k.elKonum('L', _e1); s.k.elKonum('R', _e2); _e1.add(_e2).multiplyScalar(.5); if (d2(_e1.x, _e1.z, s.pos.x, s.pos.z) < 1.8 && _e1.y > .1) { tx = _e1.x; ty = Math.max(O.R, _e1.y); tz = _e1.z; } } catch (e) { }
      }
    } else {
      // sürme: ayak dokunur, top öne kaçar, koşan yetişir (0.35–0.7 m); dururken ayağın dibinde
      var sk = Math.min(1, sh / 3.5), on = (s.boy || 1.5) * .12 + O.R;
      s.surFaz = (s.surFaz || 0) + dt * sh / 1.55; var f = s.surFaz - Math.floor(s.surFaz);
      var it = f < .32 ? Math.sin(f / .32 * Math.PI / 2) : Math.cos((f - .32) / .68 * Math.PI / 2);
      if (sk > .5 && s._sf > .9 && f < .2) { top.ez = Math.min(top.ez, -.07); top.ezN.set(Math.sin(yon), 0, Math.cos(yon)); }
      s._sf = f;
      var ileri = on + sk * (.08 + .34 * it);
      if (s.kurulma) ileri = on; // vuruştan önce top ayağın önünde toplanır
      var c = top.calim;
      if (c) {
        c.t += dt; var u = Math.min(1, c.t / c.sure);
        if (c.tur === 'don') { yon += c.s * Math.PI * 2 * u; ileri = on + .1; } // topla birlikte döner
        else { ileri = on + Math.sin(u * Math.PI) * 1.5; } // bacak arasından geçip yeniden ayağa
        if (u >= 1) top.calim = null;
      }
      tx = s.pos.x + Math.sin(yon) * ileri; tz = s.pos.z + Math.cos(yon) * ileri;
    }
    var yeni = S.oyunT - (s.aldiT || 0), k = 1 - Math.exp(-dt * (yeni < .18 ? 13 : 30)), ox = p.x, oz = p.z; // yeni alınan top ayağa kayar, ışınlanmaz
    p.x = kis(p.x + (tx - p.x) * k, -O.HL + O.R * .4, O.HL - O.R * .4); p.z = kis(p.z + (tz - p.z) * k, -O.HW - .3, O.HW + .3); p.y += (ty - p.y) * k;
    top.vel.set((p.x - ox) / dt, 0, (p.z - oz) / dt); top.egri = 0; top.kaleIci = 0;
    if (!s.kaleci) dondur(dt, top.vel.x, top.vel.z);
  }
  var _e1 = new V3(), _e2 = new V3();

  // ---------- fizik ----------
  function guncelle(dt) {
    top.direkT -= dt; top.sekmeT -= dt; top.agT -= dt;
    if (top.pasT > 0) { top.pasT -= dt; if (top.pasT <= 0) top.pasHedef = null; }
    ezGuncelle(dt);
    if (top.sahip) { ayakta(top.sahip, dt); mesh.position.copy(top.pos); return; }
    var v = top.vel, p = top.pos, R = O.R, HL = O.HL, HW = O.HW;
    if (p.y > R + .005 || v.y > .05) { v.y -= G * dt; var hd = 1 - .06 * dt; v.x *= hd; v.z *= hd; }
    else {
      v.y = 0; p.y = R; var hs = Math.hypot(v.x, v.z);
      if (hs > 0) { var yeni = Math.max(0, hs - (1.5 + .3 * hs) * dt); v.x *= yeni / hs; v.z *= yeni / hs; }
    }
    if (top.egri) {
      var h = Math.hypot(v.x, v.z);
      if (h > 2) { v.x += -v.z / h * top.egri * dt; v.z += v.x / h * top.egri * dt; }
      top.egri *= Math.exp(-.6 * dt); if (Math.abs(top.egri) < .05) top.egri = 0;
    }
    // tavan: top en çok ~5 m çıkar. Kaleye giden şut çizgiyi geçene dek elleme (yakından üstten kaçan şut dik gider; kısılırsa direğe ya da kaleye girer)
    if (v.y > 0 && (!top.atis || Math.abs(p.x) > HL)) { var enV = Math.sqrt(2 * G * Math.max(0, 4.9 - p.y)); if (v.y > enV) v.y = enV; }
    var px = p.x;
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    if (p.y < R) {
      p.y = R;
      if (v.y < -1.3) {
        var g = -v.y; v.y = g * .48; v.x *= .88; v.z *= .88;
        if (g > 2.2 && top.sekmeT <= 0) { top.sekmeT = .15; ezil(Math.min(.3, g * .035), 0, 1, 0); emit('sekme', { x: p.x, y: 0, z: p.z, guc: Math.min(1, g / 10) }); }
      } else v.y = 0;
    }
    if (Math.abs(p.x) > HL - 1.4) direkler();
    if (top.kaleIci) agIci(dt);
    else {
      var zl = HW + .45 - R;
      if (p.z > zl) { p.z = zl; if (v.z > 0) { v.z = -v.z * .6; kenarSek(0, 1); } }
      if (p.z < -zl) { p.z = -zl; if (v.z < 0) { v.z = -v.z * .6; kenarSek(0, 1); } }
      var xl = HL + .25;
      if (Math.abs(p.x) > HL - R * .2 && Math.abs(px) <= HL - R * .2 && Math.abs(p.z) < O.KE / 2 - R * .5 && p.y < O.KY - R * .3) golGirisi(p.x > 0 ? 1 : 0);
      if (!top.kaleIci) {
        if (p.x > xl) { p.x = xl; if (v.x > 0) { v.x = -v.x * .6; kenarSek(1, 0); } }
        if (p.x < -xl) { p.x = -xl; if (v.x < 0) { v.x = -v.x * .6; kenarSek(1, 0); } }
        if (Math.abs(p.x) > HL && Math.abs(p.z) < O.KE / 2 + R) { // kale çizgisinin arkasındaki şerit: çatı ve yan
          if (p.y < O.KY + R && p.y > O.KY - .3) { p.y = O.KY + R; if (v.y < 0) v.y = -v.y * .4; }
          else if (p.y <= O.KY - .3) { p.z = (p.z > 0 ? 1 : -1) * (O.KE / 2 + R); v.z = -v.z * .4; }
        }
        var kx = Math.abs(p.x) > HL - .7, kz = Math.abs(p.z) > HW - .7; // kenarda ölü kalmasın
        if ((kx || kz) && Math.hypot(v.x, v.z) < 1.2 && p.y < R + .05) { if (kx) v.x -= Math.sign(p.x) * 2.4 * dt; if (kz) v.z -= Math.sign(p.z) * 2.4 * dt; }
      }
    }
    dondur(dt, v.x, v.z); mesh.position.copy(p);
  }
  function kenarSek(nx, nz) {
    var g = Math.hypot(top.vel.x, top.vel.z);
    if (g > 2) ezil(Math.min(.28, g * .022), nx, 0, nz);
    if (g > 2 && top.sekmeT <= 0) { top.sekmeT = .15; emit('sekme', { x: top.pos.x, y: top.pos.y, z: top.pos.z, guc: Math.min(1, g / 12) }); }
  }
  function direkler() {
    var p = top.pos, v = top.vel, gx = p.x > 0 ? O.HL : -O.HL;
    if (Math.abs(p.x - gx) > .8) return;
    for (var j = 0; j < 3; j++) { // iki dikey, bir üst direk
      var cz = j < 2 ? (j ? O.KE / 2 : -O.KE / 2) : kis(p.z, -O.KE / 2, O.KE / 2), cy = j < 2 ? kis(p.y, 0, O.KY) : O.KY;
      var dx = p.x - gx, dy = p.y - cy, dz = p.z - cz, dd = Math.sqrt(dx * dx + dy * dy + dz * dz), en = O.R + O.DIREK;
      if (dd >= en || dd < 1e-5) continue;
      var nx = dx / dd, ny = dy / dd, nz = dz / dd, vn = v.x * nx + v.y * ny + v.z * nz;
      p.set(gx + nx * en, cy + ny * en, cz + nz * en);
      if (vn >= 0) continue;
      v.x -= 1.72 * vn * nx; v.y -= 1.72 * vn * ny; v.z -= 1.72 * vn * nz; top.egri = 0;
      if (top.direkT <= 0 && -vn > 1.5) {
        top.direkT = .3; ezil(.32, nx, ny, nz); emit('direk', { x: gx, y: cy, z: cz });
        if (!top.kaleIci && v.y < 1.5) v.y += 1.5; // "boing": geri seken top görünür bir yay çizer
      }
      if (top.atis && !top.kaleIci) top.atis = null;
    }
  }
  function golGirisi(kale) { // 1 = onların kalesi (+x), biz attık
    if (S.durum !== 'oyun' && S.durum !== 'altin') {
      top.pos.x = kale === 1 ? O.HL - O.R : -O.HL + O.R; top.vel.x *= -.6; top.vel.z += rnd(-2, 2); top.egri = 0; return;
    }
    top.kaleIci = kale === 1 ? 1 : -1; MAC.golOldu(kale === 1 ? 0 : 1);
  }
  function agIci(dt) { // ağ yay gibi: top içine gömülür (en çok ~.6 m), geri itilir, dibe düşer
    var p = top.pos, v = top.vel, s = top.kaleIci, gx = s > 0 ? O.HL : -O.HL, arka = gx + s * (O.KD - O.R), g = 0;
    var ov = s * (p.x - arka);
    if (ov > 0) { g = s * v.x; v.x -= s * ov * 620 * dt; v.x *= Math.exp(-9 * dt); v.y *= Math.exp(-5 * dt); v.z *= Math.exp(-7 * dt); if (ov > .62) { p.x = arka + s * .62; if (s * v.x > 0) v.x = 0; } if (s * v.x < -2.2) v.x = -s * 2.2; }
    if (s * (p.x - gx) < O.R) { p.x = gx + s * O.R; if (s * v.x < 0) v.x = 0; }
    var zl = O.KE / 2 - O.R, oz = Math.abs(p.z) - zl;
    if (oz > 0) { var sz = Math.sign(p.z); g = Math.max(g, sz * v.z); v.z -= sz * oz * 620 * dt; v.z *= Math.exp(-9 * dt); if (oz > .45) p.z = sz * (zl + .45); }
    if (p.y > O.KY - O.R) { g = Math.max(g, v.y); p.y = O.KY - O.R; v.y = -Math.abs(v.y) * .1; }
    if (g > 1.5 && top.agT <= 0) { top.agT = .5; ezil(.2, s, 0, 0); emit('ag', { kale: s > 0 ? 'onlar' : 'biz', x: p.x, y: p.y, z: p.z, guc: Math.min(1, g / 15) }); }
  }

  // ---------- top alma ----------
  function sahipOl(o) {
    var on = top.sonVuran, K = MAC.kural, hz = top.vel.length();
    o.pastanAldi = !!top.bilincliPas && top.pasHedef === o && top.pasT > 0;
    o.pasla = top.pasHedef === o && top.pasT > 0;
    if (o.pastanAldi && top.pasSay) SAY.pasTamam = (SAY.pasTamam || 0) + 1; top.pasSay = false;
    o.gelisHiz = hz; top.bilincliPas = false; top.calim = null;
    top.sahip = o; top.pasHedef = null; top.pasT = 0; top.atis = null; top.egri = 0; o.tutT = 0; o.aldiT = S.oyunT; o.aldiKimden = on ? on.kim : null; o.surFaz = 0; o._sf = 0;
    o.koruma = o.takim === 1 ? (K.korumaRakip || .5) : (K.korumaBiz || 1.6);
    if (!o.kaleci && hz > 2) { ezil(Math.min(.14, hz * .012), top.vel.x, 0, top.vel.z); }
    emit('topAl', { kim: o.kim });
    if (o.takim === 0 && !o.kaleci) { MAC.yildizEkle(o.pastanAldi ? 15 : 5); if (o.kim === 'feza' || o.pastanAldi) MAC.kontrolVer(o); } // arkadaş kendiliğinden kaptıysa kontrol Feza'da kalır
  }
  function alma() {
    if (top.sahip || top.kaleIci || top.orta) return;
    var p = top.pos, hiz = top.vel.length(), K = MAC.kural; if (p.y > 1.25) return;
    var ph = top.pasT > 0 && top.pasHedef && !top.pasHedef.kaleci ? top.pasHedef : null, sv = top.sonVuran, yas = S.oyunT - top.vurT;
    var bizPas = ph && ph.takim === 0 && sv && sv.takim === 0, onPas = ph && ph.takim === 1 && sv && sv.takim === 1;
    var en = null, eb = 1e9;
    for (var i = 0; i < oy.length; i++) {
      var o = oy[i];
      if (o.vurusBekle > 0 || o.kaleci || o.yavasT > 0 || o.oturT > 0) continue;
      var d = d2(o.pos.x, o.pos.z, p.x, p.z), r;
      if (o.takim === 0) {
        r = o === ph ? 1.3 : o === MAC.kontrol ? (K.almaBiz || 1.15) : .7;
        if (bizPas && o !== ph && o !== MAC.kontrol) continue;
        if (onPas && !(o.kesNiyet > 0) && d > .6) continue;
        if (onPas && o.kesNiyet > 0) r = 1.45;
      } else {
        r = K.almaRakip || .8;
        if (hiz > 9.5 && o !== ph) continue;
        if (sv && sv.takim === 0 && yas < .4) continue; // ayağının dibinden anında kapılmasın
        if (bizPas) { // yoldaki rakip pası en çok bir kez keser, o da ara sıra
          if (yas < .25 || p.y > .8 || d > .7 || o.kesNo === top.vurNo) continue;
          o.kesNo = top.vurNo; if (Math.random() > (top.bilincliPas ? .3 : .5)) continue; r = .7;
        }
        if (o === ph) r = 1.05;
      }
      if (p.y > .8 && o !== MAC.kontrol && o !== ph) continue;
      if (d < r && d - (o.takim === 0 ? .25 : 0) < eb) { eb = d - (o.takim === 0 ? .25 : 0); en = o; }
    }
    if (en) { if (en.kesNiyet > 0) en.kesNiyet = 0; sahipOl(en); }
  }

  MAC.olculeriAl = olculeriAl; MAC.rnd = rnd; MAC.kis = kis; MAC.d2 = d2; MAC.emit = emit; MAC.hata = hata; MAC.sahipOl = sahipOl; MAC.vur = vur;
  MAC.enYakin = enYakin; MAC.hatAcikMi = hatAcikMi; MAC.bul = bul; MAC.kaleciOf = kaleciOf; MAC.anim = anim; MAC.varAnim = varAnim; MAC.ozel = ozel; MAC.kos = kos;
  window.TOP = { mesh: mesh, guncelle: guncelle, vur: vur, dene: dene, alma: alma, sahipOl: sahipOl, ezil: ezil, dondur: dondur, yedekGorunus: yedekGorunus };
})();
