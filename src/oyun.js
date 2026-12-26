/* Feza Futbol — oyun.js (sahibi: OYUN)
   Maç: kontrol, PAS/ŞUT/kapma, çalım, orta ve kafa, Yıldız Şutu, sürprizin etkisi; akış: tanıtım, gol ve dokun-dans, devre arası, Altın Gol, kupa.
   Efekt/ses çağırmaz; yalnız olay yayar. Top top.js'te, öteki oyuncuların kararları zeka.js/kaleci.js'te. Global: OYUN */
(function () {
  'use strict';
  var V3 = THREE.Vector3, URL_P = new URLSearchParams(location.search), MAC = window.MAC, OTO = MAC.OTO, ATLA = URL_P.has('atla'), SURE = MAC.SURE;
  if (window.ZEKA && ZEKA.KURAL) MAC.kural = ZEKA.KURAL;
  var S = MAC.S, K = MAC.kural, top = MAC.top, O = MAC.olcu, G = MAC.G, SAY = MAC.SAY, girdi = MAC.girdi, oy = MAC.oy, biz = MAC.biz, onlar = MAC.onlar;
  var rnd = MAC.rnd, kis = MAC.kis, d2 = MAC.d2, emit = MAC.emit, hata = MAC.hata, enYakin = MAC.enYakin, hatAcikMi = MAC.hatAcikMi, bul = MAC.bul, ozel = MAC.ozel, anim = MAC.anim, kos = MAC.kos;
  function say(a) { SAY[a] = (SAY[a] || 0) + 1; }
  function dene(f) { try { return f(); } catch (e) { hata(e); } }
  function yavas(k, sn) { if (window.ZAMAN && ZAMAN.yavas) ZAMAN.yavas(k, sn); }
  function oynanir() { return S.durum === 'oyun' || S.durum === 'altin'; }
  function aci(f) { while (f > Math.PI) f -= 2 * Math.PI; while (f < -Math.PI) f += 2 * Math.PI; return f; }

  // ---------- oyuncular ----------
  var RAKIPLER = ['ayi', 'penguen', 'tavsan'];
  var BOY = { feza: 1.6, baba: 2.15, hala: 1.95, piril: 1.35, bilbo: 1.55, ayi: 1.55, penguen: 1.4, tavsan: 1.45 };
  var BIZ_T = [
    { kim: 'feza', rol: 'forvet', ev: [-2, -1.2], no: 5 }, { kim: 'piril', rol: 'kanat', ev: [-2.8, 4], no: 7 }, { kim: 'hala', rol: 'orta', ev: [-5.6, -3.8], no: 8 },
    { kim: 'baba', rol: 'defans', ev: [-8.8, .8], no: 4 }, { kim: 'bilbo', rol: 'kaleci', ev: [-12.3, 0], no: 1 }];
  var ONLAR_T = [
    { kim: 'r1', rol: 'forvet', ev: [2.8, 1.2], no: 9 }, { kim: 'r2', rol: 'kanat', ev: [3.6, -4], no: 11 }, { kim: 'r3', rol: 'orta', ev: [6, 3.2], no: 6 },
    { kim: 'r4', rol: 'defans', ev: [8.8, -.8], no: 3 }, { kim: 'r5', rol: 'kaleci', ev: [12.3, 0], no: 1 }];
  var MODEL = {}; // aynı oyuncunun modeli maçlar arasında yeniden kullanılır
  function yerTutucu() { var g = new THREE.Group(), m = new THREE.Mesh(new THREE.CapsuleGeometry(.35, .8, 4, 10), new THREE.MeshBasicMaterial({ color: 0xff8a1e })); m.position.y = .75; g.add(m); return g; }
  function oyuncuKur(t, takim) {
    var tip = takim === 0 ? t.kim : S.rakip, kal = t.rol === 'kaleci', h = K.hiz, a = tip + '|' + t.kim, k = MODEL[a];
    if (!k) {
      k = dene(function () { return KARAKTER.olustur(tip, takim === 0 ? 'biz' : S.rakip, { no: t.no, kaleci: kal, kim: t.kim }); });
      if (!k || !k.grup) k = { grup: yerTutucu(), yedek: true }; else MODEL[a] = k;
    }
    if (window.SAHNE && SAHNE.sahne) SAHNE.sahne.add(k.grup); k.grup.visible = S.basladi;
    return {
      kim: t.kim, tip: tip, rol: t.rol, takim: takim, kaleci: kal, no: t.no, ev: t.ev, boy: BOY[tip] || 1.5, hizMax: kal ? h.kaleci : t.kim === 'feza' ? h.feza : takim === 0 ? h.dost : h.rakip,
      pos: new V3(t.ev[0], 0, t.ev[1]), vel: new V3(), istek: new V3(), yon: takim === 0 ? Math.PI / 2 : -Math.PI / 2, yonHedef: null, k: k, anim: '', animT: 0, ozelAnim: null,
      vurusBekle: 0, kapBekle: 0, yavasT: 0, oturT: 0, koruma: 0, ucusT: 0, ucusS: .6, ucusY: .5, dalis: null, tutT: 0, elT: 0, kararT: 0, kurulma: null, atilT: 0, kapNiyet: 0, sutNiyet: 0, pasNiyet: 0, kesNiyet: 0
    };
  }
  function takimlariKur() {
    oy.forEach(function (p) { if (p.k.grup.parent) p.k.grup.parent.remove(p.k.grup); });
    biz.length = onlar.length = oy.length = 0;
    BIZ_T.forEach(function (t) { var p = oyuncuKur(t, 0); biz.push(p); oy.push(p); });
    ONLAR_T.forEach(function (t) { var p = oyuncuKur(t, 1); onlar.push(p); oy.push(p); });
  }
  function duygu(p, d) { if (p._duygu !== d) { p._duygu = d; if (p.k.duygu) dene(function () { p.k.duygu(d); }); } }
  function takimDuygu(t, d) { for (var i = 0; i < oy.length; i++) if (t < 0 || oy[i].takim === t) duygu(oy[i], d); }
  // vuruş hareketi: temas anı 'kur' saniyesine denk gelsin
  function vurusAnim(p, ad, kur, ek) {
    var te = .16, su = .55; if (p.k.temas) te = p.k.temas(ad) || te; if (p.k.sure) su = p.k.sure(ad) || su;
    var c = kis(te / kur, .5, 2.6), v = ek || {}; v.cabuk = c; ozel(p, ad, Math.max(.3, su / c * .92), v);
  }

  // ---------- girdi ----------
  var onceki = { pas: false, sut: false }, sutT = -1, sutGuc = 0, kontrolT = 0, dokunHedef = null, dokunHedefT = 0;
  function basili(g) { return !!(g && (g === true || g.tutuluyor || g.basildi)); }
  function girdiOku() {
    if (OTO) return ZEKA.oto(girdi);
    var g = window.GIRDI || {}; girdi.x = +g.x || 0; girdi.z = +g.z || 0; girdi.pas = basili(g.pas); girdi.sut = basili(g.sut);
  }
  // sağ yarıda sahneye dokunma: kale = ŞUT, arkadaş = PAS
  var _d = new V3(), _s = { x: 0, y: 0 };
  function ekran(x, y, z) { _d.set(x, y, z); return KAMERA.ekran(_d, _s) || _s; }
  function dokunSahne(px, py) {
    if (!oynanir() || !MAC.kontrol) return null;
    var a = ekran(O.HL, 0, -O.KE / 2), x0 = a.x, x1 = a.x, y0 = a.y, y1 = a.y, i, b;
    for (i = 0; i < 4; i++) { b = ekran(O.HL + (i & 2 ? O.KD : 0), i & 1 ? O.KY : 0, i & 1 ? O.KE / 2 : (i & 2 ? -O.KE / 2 : O.KE / 2)); x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x); y0 = Math.min(y0, b.y); y1 = Math.max(y1, b.y); }
    b = ekran(O.HL, O.KY, -O.KE / 2); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x);
    if (px > x0 - 24 && px < x1 + 40 && py > y0 - 24 && py < y1 + 24) return 'sut';
    var en = null, ed = 90;
    for (i = 0; i < biz.length; i++) { var p = biz[i]; if (p.kaleci || p === MAC.kontrol) continue; b = ekran(p.pos.x, p.boy * .5, p.pos.z); var d = Math.hypot(b.x - px, (b.y - py) * .75); if (d < ed) { ed = d; en = p; } }
    if (!en) return null; dokunHedef = en; dokunHedefT = 1.4; return 'pas';
  }

  function gorunur(p, m) { _d.set(p.pos.x, .7, p.pos.z).project(SAHNE.kamera); return _d.z < 1 && Math.abs(_d.x) < m && Math.abs(_d.y) < m; }
  // kontrolü verir; iki geçiş arası en az .5 sn (titremesin). Yeni oyuncu kendi hızından çocuğun yönüne .25 sn'de yumuşak döner.
  function kontrolVer(p) {
    if (p === MAC.kontrol) return true; if (S.oyunT - S.kGecT < .5) return false;
    MAC.kontrol = p; S.kGecT = S.oyunT; S.kYum = .25; return true;
  }
  function kontrolSec(dt) {
    kontrolT -= dt; var c = MAC.kontrol, s = top.sahip, ph = top.pasT > 0 ? top.pasHedef : null, f = biz[0];
    if (!c || c.kaleci || c.takim) { MAC.kontrol = c = f; }
    if (s === c) return;
    if (s && s.takim === 0) { // top arkadaşta: hücumda pas ulaştıysa ya da yönetilen geride kaldıysa hemen ona geç; yoksa Feza'da kal (arkadaş ona verir), oyalanırsa geç
      if (!s.kaleci && (s === f || s.pastanAldi || S.oyunT - (s.aldiT || 0) > (top.pos.x > 0 && (s.pasla || c.pos.x < 1 || top.pos.x - c.pos.x > 8) ? .12 : 1.6))) { if (kontrolVer(s)) kontrolT = .8; } else if (c !== f && s.kaleci) kontrolVer(f);
      return;
    }
    if (ph && ph.takim === 0 && !ph.kaleci) { if (ph === f || top.bilincliPas) { if (c !== ph && kontrolVer(ph)) kontrolT = .8; } return; }
    if (!s && top.sonVuran === c && S.oyunT - top.vurT < 1) return; // vuran, dönen topa koşabilsin
    var tx = top.pos.x + top.vel.x * .25, tz = top.pos.z + top.vel.z * .25, ey = enYakin(biz, tx, tz, true); if (!ey) return;
    var fd = d2(f.pos.x, f.pos.z, tx, tz), fg = c === f ? .98 : .95, aday = fd < ey.d + (tx > 0 ? 7 : 5) && gorunur(f, fg) ? f : ey.p; if (aday === c) return;
    var kd = d2(c.pos.x, c.pos.z, tx, tz), ad = d2(aday.pos.x, aday.pos.z, tx, tz), sur = Math.hypot(girdi.x, girdi.z) > .08, r = s && s.takim === 1;
    var fark = (sur ? (c === f ? 3 : 1.6) : .6) + (r ? 1.6 : 0); if (aday === f) fark = -2.5; // Feza'ya dönüş kolay, Feza'dan ayrılış zor
    if ((kontrolT <= 0 && ad < kd - fark) || (kontrolT <= .5 && !gorunur(c, .98) && gorunur(aday, .9))) { if (kontrolVer(aday)) { kontrolT = r ? 1.8 : 1; say('kontrolDegisti'); } }
  }

  // ---------- vuruşlar ----------
  // Kurulma: hareket hemen başlar, top temas anında çıkar.
  function kur(p, o) { if (p.kurulma || top.sahip !== p) return false; o.t = o.sure; p.kurulma = o; if (p.koruma < o.sure + .05) p.koruma = o.sure + .05; return true; }
  function pasKur(p, h, v) {
    if (!h || p === h) return; v = v || {};
    if (!kur(p, { tur: 'pas', h: h, lob: !!v.lob, bilincli: !!v.bilincli, sure: .08 })) return;
    vurusAnim(p, 'pas', .08); if (p.k.bakis) p.k.bakis(h.pos.x, 1, h.pos.z);
    if (h.takim === 0 && !h.kaleci && !h.ozelAnim) { h.elT = 1.5; ozel(h, 'el_kaldir', .45); }
  }
  function sutKur(p, guc, v) {
    v = v || {}; if (p.kurulma || top.sahip !== p) return;
    var gx = p.takim === 0 ? O.HL : -O.HL, mes = Math.hypot(gx - p.pos.x, p.pos.z), ge = !!v.gelisine;
    var uzun = p.takim === 0 && !v.yildiz && mes > 16, sr = v.yildiz ? .32 : ge ? .06 : p.takim === 1 ? .14 : .10;
    if (!kur(p, { tur: uzun ? 'uzun' : 'sut', guc: guc, yildiz: !!v.yildiz, gelisine: ge, sure: sr })) return;
    p.yonVur = Math.atan2(gx - p.pos.x, -p.pos.z * .6); duygu(p, 'odak');
    vurusAnim(p, ge ? 'gelisine' : v.yildiz || guc > .8 ? 'sut_guclu' : 'sut', sr, { guc: guc }); emit('kurulma', { kim: p.kim, yildiz: !!v.yildiz });
  }
  function kurulmaGuncelle(p, dt) {
    var u = p.kurulma; if (!u) return; u.t -= dt; p.istek.multiplyScalar(u.yildiz ? .15 : .6);
    if (top.sahip !== p) { p.kurulma = null; p.yonVur = null; return; } if (u.t > 0) return;
    p.kurulma = null; p.yonVur = null; if (p.k.bakis) p.k.bakis(null); duygu(p, 'normal');
    if (u.tur === 'pas') pasVer(p, u.h, u.lob, u.bilincli); else if (u.tur === 'uzun') uzunVur(p, u.guc); else sut(p, u.guc, u);
  }
  // yuvarlanan topun d metre sonra v1 hızla varması için ilk hız
  function ilkHiz(d, v1) { var v = v1, n = 14, dx = d / n; for (var i = 0; i < n; i++) v += (1.5 + .3 * v) / v * dx; return v; }
  function pasVer(p, h, lob, bilincli) {
    var dx, dz, d = d2(h.pos.x, h.pos.z, top.pos.x, top.pos.z), T = d / 8.5 + .1, i, tx, tz;
    for (i = 0; i < 2; i++) {
      tx = kis(h.pos.x + h.vel.x * T * .8 + (h.takim === 0 && !h.kaleci ? .5 : 0), -O.HL + 1, O.HL - 1); tz = kis(h.pos.z + h.vel.z * T * .8, -O.HW + .8, O.HW - .8);
      dx = tx - top.pos.x; dz = tz - top.pos.z; d = Math.hypot(dx, dz) || 1; T = lob ? .55 + d * .05 : d / 8.5 + .1;
    }
    if (lob) { var vh = d / T * .96; TOP.vur(p, dx / d * vh, G * T / 2, dz / d * vh, 'pas', .5, 0, h); }
    else { var v0 = kis(ilkHiz(d, 5), 9, 13); TOP.vur(p, dx / d * v0, .5, dz / d * v0, 'pas', .4, 0, h); }
    top.pasHedef = h; top.pasT = 2.2; top.bilincliPas = !!bilincli; top.pasSay = !!bilincli; if (bilincli) say('pasBilincli');
  }
  function uzunVur(p, guc) { // kaleden uzakta ŞUT: ileri uzun top, öndeki arkadaş varsa ona
    var h = null, i, bx = p.pos.x + 3.5; for (i = 0; i < 4; i++) { var a = biz[i]; if (a !== p && a.pos.x > bx) { h = a; bx = a.pos.x; } }
    var tx = kis(h ? h.pos.x + 1.5 : p.pos.x + 11 + guc * 3, -4, O.HL - 4), tz = h ? h.pos.z + h.vel.z * .6 : p.pos.z * .4, dx = tx - top.pos.x, dz = tz - top.pos.z, d = Math.hypot(dx, dz) || 1, T = .6 + d * .045, vh = d / T;
    TOP.vur(p, dx / d * vh, G * T / 2, dz / d * vh, 'uzun', .5 + guc * .4, 0, h);
    if (h) { top.pasHedef = h; top.pasT = 2.6; top.bilincliPas = true; } donma(.035);
  }
  function donma(sn) { if (window.ZAMAN && ZAMAN.don) ZAMAN.don(sn); if (window.KAMERA && KAMERA.itme) dene(function () { KAMERA.itme(sn > .05 ? 1 : .5); }); }

  // sonucu KALECI.karar seçer; burada o noktaya giden, falsolu ve inandırıcı uçuş kurulur
  function nisan(p, a, hiz, egri, tur, guc) {
    var gx = a.kale === 1 ? O.HL + .1 : -O.HL - .1, tz = a.z, ty = Math.max(O.R, a.y), ax = tz, dx = gx - top.pos.x, d = Math.hypot(dx, tz - top.pos.z) || 1, T = d / hiz, vy = (ty - top.pos.y) / T + G * T / 2, vx = 0, vz = 0, t = T;
    for (var i = 0; i < 5; i++) {
      var dz = ax - top.pos.z; d = Math.hypot(dx, dz) || 1; vx = dx / d * hiz; vz = dz / d * hiz;
      var m = TOP.dene(vx, vy, vz, egri, gx); if (!m) { vy += 1; continue; } t = m[2]; ax -= (m[0] - tz) * .95; vy -= (m[1] - ty) / Math.max(.2, t) * .9;
    }
    if (!isFinite(vx + vy + vz)) { vx = Math.sign(dx) * hiz; vy = 2; vz = 0; }
    TOP.vur(p, vx, vy, vz, tur, guc, egri); a.t = t; a.gecen = 0; top.atis = a; S.sonAtis = a; S.sutSay[p.takim]++;
  }
  function sut(p, guc, u) {
    u = u || {}; var kale = p.takim === 0 ? 1 : 0, mes = Math.hypot((kale ? O.HL : -O.HL) - p.pos.x, p.pos.z), ps = p.pastanAldi && S.oyunT - p.aldiT < 2.5;
    var a = KALECI.karar({ p: p, guc: guc, tur: u.yildiz ? 'yildiz' : 'sut', mes: mes, gelisine: !!u.gelisine, pasSonrasi: !!ps }), yan = a.z >= top.pos.z ? 1 : -1;
    var hiz = u.yildiz ? 22 : p.takim === 0 ? 17 + kis((guc - .5) * 2, 0, 1) * 5 : 11.5 + guc * 4;
    if (mes < 5) hiz *= .85;
    S.sonVurus = { gelisine: !!u.gelisine, kafa: false, yildiz: !!u.yildiz };
    nisan(p, a, hiz, u.yildiz ? -yan * 7 : p.takim === 0 ? yan * -rnd(1.6, 3.4) * (mes > 6 ? 1 : .5) : rnd(-1.2, 1.2), u.yildiz ? 'yildiz' : 'sut', u.yildiz ? 1 : guc);
    if (p.takim === 0) { donma(.055); if (u.yildiz) { yavas(.4, .9); } else yildizEkle(u.gelisine ? 14 : 10); if (u.gelisine) say('gelisine'); }
  }
  function kafaVur(p, tur, basti) {
    var orta = basti === true || basti === false; tur = tur || 'kafa';
    if (!orta) { p.ucusT = p.ucusS = .55; p.ucusY = .5; ozel(p, 'kafa', .6); S.kafaT = S.oyunT + 45; top.pos.set(p.pos.x + Math.sin(p.yon) * .3, kis(top.pos.y, 1.2, 1.9), p.pos.z + Math.cos(p.yon) * .3); }
    var kale = p.takim === 0 ? 1 : 0, mes = Math.hypot((kale ? O.HL : -O.HL) - p.pos.x, p.pos.z), a = KALECI.karar({ p: p, guc: basti ? .85 : .6, tur: tur, mes: mes, gelisine: true, pasSonrasi: true });
    S.sonVurus = { gelisine: true, kafa: true, yildiz: false };
    nisan(p, a, tur === 'ucanKafa' ? 15 : 13, 0, 'kafa', .7); S.sonVurusTur = tur; say('h_' + tur);
    var v = { kim: p.kim, takim: p.takim === 0 ? 'biz' : 'onlar', pos: { x: top.pos.x, y: top.pos.y, z: top.pos.z } }; emit('kafaVurus', v); if (tur === 'ucanKafa') emit('ucanKafa', v);
    if (p.takim === 0) { donma(.055); yildizEkle(14); }
  }

  // ---------- orta ----------
  function ortaAt(p, h) {
    var y = p.takim === 0 ? 1 : -1, nx = h.pos.x + h.vel.x * .5 + y * .6, nz = kis(h.pos.z + h.vel.z * .5, -2.6, 2.6);
    nx = p.takim === 0 ? kis(nx, O.HL - 6.5, O.HL - 2.4) : kis(nx, -O.HL + 2.4, -O.HL + 6.5);
    var ucan = Math.random() < (p.takim === 0 ? .5 : .3), yh = ucan ? rnd(.65, .95) : h.boy + .1, dx = nx - top.pos.x, dz = nz - top.pos.z, d = Math.hypot(dx, dz) || 1, T = .8 + d * .045, vh = d / T * 1.02;
    vurusAnim(p, 'orta', .08); TOP.vur(p, dx / d * vh, (yh - top.pos.y + G * T * T / 2) / T, dz / d * vh, 'pas', .5, 0, h);
    top.pasHedef = h; top.pasT = T + .9; top.bilincliPas = p.takim === 0; top.orta = { hedef: h, nx: nx, nz: nz, ucan: ucan, T: T, t: 0, basti: false, basladi: false, temasT: 99 };
    say('orta'); emit('orta', { kim: p.kim, takim: p.takim === 0 ? 'biz' : 'onlar', hedef: h.kim });
  }
  var _bas = new V3();
  function ortaGuncelle(dt) {
    var o = top.orta; if (!o) return; o.t += dt; var h = o.hedef;
    if (top.sahip || top.kaleIci || o.t > o.T + .5 || !oynanir()) { top.orta = null; return; }
    if (!o.basladi && o.T - o.t < .34 && d2(h.pos.x, h.pos.z, o.nx, o.nz) < (o.ucan ? 2.8 : 1.5)) {
      o.basladi = true; o.temasT = o.t + .34; var bx = top.pos.x + top.vel.x * .34, bz = top.pos.z + top.vel.z * .34; h.yon = Math.atan2(bx - h.pos.x, bz - h.pos.z);
      if (o.ucan) { h.ucanSon = 1.25; h.ucanT = .34; h.ucanHiz = kis((d2(bx, bz, h.pos.x, h.pos.z) - .8) / .34, 0, 7); vurusAnim(h, 'ucan_kafa', .34); h.animT = 1.25; emit('atlayis', { kim: h.kim, takim: h.takim === 0 ? 'biz' : 'onlar', tur: 'ucanKafa' }); }
      else { h.ucusT = h.ucusS = .62; h.ucusY = .35; vurusAnim(h, 'kafa', .34); }
    }
    if (o.basladi && o.t >= o.temasT - .02) {
      var fx = Math.sin(h.yon), fz = Math.cos(h.yon); _bas.set(h.pos.x + fx * (o.ucan ? .8 : .15), o.ucan ? kis(top.pos.y, .5, 1.1) : h.boy, h.pos.z + fz * (o.ucan ? .8 : .15));
      if (h.k.kafaKonum) dene(function () { var x = _bas.x, y = _bas.y, z = _bas.z; h.k.kafaKonum(_bas); if (!(d2(_bas.x, _bas.z, h.pos.x, h.pos.z) < 1.9 && _bas.y > .15 && _bas.y < 3)) _bas.set(x, y, z); });
      var ux = top.pos.x - _bas.x, uy = top.pos.y - _bas.y, uz = top.pos.z - _bas.z, ud = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
      if (ud < 1.5) { var tm = O.R + .16; top.pos.set(_bas.x + ux / ud * tm, Math.max(O.R, _bas.y + uy / ud * tm), _bas.z + uz / ud * tm); top.orta = null; kafaVur(h, o.ucan ? 'ucanKafa' : 'kafa', o.basti); }
      else if (o.t > o.temasT + .15) { o.temasT = 99; say('kafaKacti'); }
    }
  }

  // ---------- top savaşı ----------
  function kap(p, kimden) {
    if (!kimden || kimden.kaleci || top.sahip !== kimden) return false;
    kimden.kurulma = null; kimden.yonVur = null; TOP.sahipOl(p); kimden.yavasT = kimden.takim === 0 ? (K.sersemBiz || .35) : .7; kimden.kapBekle = kimden.takim === 0 ? (K.kapBekleBiz || 1.2) : 1.4; p.kapBekle = .8; p.atilT = 0;
    ozel(kimden, 'sendele', kimden.takim === 0 ? .45 : .8); duygu(kimden, 'saskin'); kimden.duyguT = 1;
    emit('topKap', { kim: p.kim, kimden: kimden.kim }); if (p.takim === 0) { yildizEkle(15); p.kapSonra = S.oyunT + .35; say('biz_kapti'); } return true;
  }
  // çocuk belirtiyi okuyup kaçtı: topla dönüş ya da bacak arası; rakip komik biçimde popo üstü oturur
  function calim(p, tur, r) {
    if (r && typeof r !== 'object') r = bul(r); tur = tur === 'bacak' ? 'bacak' : 'don';
    if (r) { r.oturT = 1; r.kapG = 0; r.kapBekle = 1.8; r.vel.multiplyScalar(.3); r.yon = Math.atan2(p.pos.x - r.pos.x, p.pos.z - r.pos.z); ozel(r, 'otur_dus', 1.1); duygu(r, 'saskin'); r.duyguT = 1.4; }
    p.koruma = Math.max(p.koruma || 0, 1.3); yildizEkle(15); duygu(p, 'mutlu'); p.duyguT = 1.2;
    if (top.sahip === p) { var ad = tur === 'don' ? 'calim_don' : 'calim_bacak', sn = p.k.sure ? p.k.sure(ad) || .75 : .75; top.calim = { t: 0, sure: sn, tur: tur, r: r, s: Math.random() < .5 ? -1 : 1 }; if (!p.kurulma) ozel(p, ad, sn, top.calim.s < 0 ? { ayak: 'L' } : undefined); }
    emit('calim', { kim: p.kim, rakip: r ? r.kim : null, tur: tur });
  }
  function kapDene(p) { // PAS/ŞUT, top rakipteyken: yakındaysa kayarak uzan, uzaktaysa koş ve yetişince uzan
    var s = top.sahip, d = d2(p.pos.x, p.pos.z, top.pos.x, top.pos.z); if (!s || s.takim !== 1 || s.kaleci) return;
    if (d < 2.6 && !(p.kapBekle > 0)) { if (p.atilT > 0) return; p.atilT = .42; p.kapNiyet = 0; ozel(p, d > 1.5 ? 'kay' : 'kap', .55); say('atil'); }
    else p.kapNiyet = 1.5;
  }

  // ---------- yıldız ----------
  function yildizEkle(n, sabit) { // sabit: zamanla kendiliğinden dolan pay (maçta 2-3 Yıldız Şutu)
    if (S.yildizHazir) return; n = n * (K.yildiz || .4) + (sabit || 0);
    if (n >= 3) { if (S.oyunT - (S.sonBuyukEk || -9) < 2) n *= .3; else S.sonBuyukEk = S.oyunT; }
    if (S.oyunT < (S.yildizKilit || 0)) n *= .35;
    S.yildiz = Math.min(100, S.yildiz + n); if (S.yildiz >= 100) { S.yildizHazir = true; emit('yildizDoldu', {}); }
  }
  function yildizSutu(p) { S.yildiz = 0; S.yildizHazir = false; S.yildizKilit = S.oyunT + 30; S.yildizSay++; emit('yildizSutu', { kim: p.kim }); p.koruma = 1; sutKur(p, 1, { yildiz: true }); }

  // ---------- kontrol edilen oyuncu ----------
  function hedefSec(p, gx, gz) { if (dokunHedefT > 0 && dokunHedef && dokunHedef !== p) { dokunHedefT = 0; return dokunHedef; } return ZEKA.pasHedefi(p, gx, gz); }
  function cocukPas(p, gx, gz) {
    if (dokunHedefT <= 0 && ZEKA.kanattaMi(p)) { var oh = ZEKA.ortaHedefi(p); if (oh) { ortaAt(p, oh); yildizEkle(10); return; } }
    var h = hedefSec(p, gx, gz); if (h) pasKur(p, h, { lob: hatAcikMi(p.pos.x, p.pos.z, h.pos.x, h.pos.z, onlar) < .8, bilincli: true });
  }
  function topaKos(p, hiz) { kos(p, top.pos.x + top.vel.x * .3 - p.pos.x, top.pos.z + top.vel.z * .3 - p.pos.z, hiz, .05); }
  function kontrolGuncelle(p, dt) {
    var gx = girdi.x, gz = girdi.z, gl = Math.hypot(gx, gz), bende = top.sahip === p, hiz = p.kim === 'feza' ? (bende ? K.hiz.fezaTop : K.hiz.feza) : (bende ? K.hiz.dostTop || 5.1 : K.hiz.dost);
    if (gl > 1) { gx /= gl; gz /= gl; gl = 1; }
    if (gl > .08) {
      if (!top.sahip && !top.kaleIci) { // boş top yakınsa hafif mıknatıs
        var dx = top.pos.x + top.vel.x * .2 - p.pos.x, dz = top.pos.z + top.vel.z * .2 - p.pos.z, d = Math.hypot(dx, dz) || 1, m = top.pasHedef === p && top.pasT > 0 ? .7 : d < 3 && (dx * gx + dz * gz) / d > .3 * gl ? .45 : 0;
        if (m) { gx = gx * (1 - m) + dx / d * m; gz = gz * (1 - m) + dz / d * m; }
      }
      p.istek.set(gx * hiz, 0, gz * hiz);
    } else if (!top.sahip && !top.kaleIci) topaKos(p, hiz * (top.pasHedef === p ? 1 : d2(p.pos.x, p.pos.z, top.pos.x, top.pos.z) < 3 ? .7 : .45));
    else p.istek.set(0, 0, 0);
    if (S.kYum > 0) { S.kYum -= dt; var ky = kis(S.kYum / .25, 0, 1); p.istek.x += (p.vel.x - p.istek.x) * ky; p.istek.z += (p.vel.z - p.istek.z) * ky; }
    if (bende && top.calim) { // topla dönerken hafif ilerler; bacak arasında oturan rakibin yanından dolanır
      var q = top.calim, fx = Math.sin(p.yon), fz = Math.cos(p.yon), ya = 0; if (q.tur === 'bacak' && q.r && q.r.oturT > 0) { var rx = q.r.pos.x - p.pos.x, rz = q.r.pos.z - p.pos.z; if (rx * fx + rz * fz > -.2) ya = (rx * fz - rz * fx > 0 ? -1 : 1) * (Math.abs(rx * fz - rz * fx) < 1.15 ? 1 : 0); }
      p.istek.set((fx + fz * ya) * hiz * .75, 0, (fz - fx * ya) * hiz * .75); p.yonHedef = null; p.yonTut = p.yon; } else p.yonTut = null;

    var pasBas = girdi.pas && !onceki.pas, sutBas = girdi.sut && !onceki.sut, birak = !girdi.sut && onceki.sut, rakipte = top.sahip && top.sahip.takim === 1;
    if (bende && S.oyunT < (p.kapSonra || 0)) pasBas = false; // topu yeni kaptı: art arda basış onu hemen elden çıkarmasın
    if (top.orta && !top.sahip && (pasBas || sutBas)) { if (top.orta.hedef === p) { top.orta.basti = true; } pasBas = sutBas = false; }
    if (bende) {
      if (p.sutNiyet > 0 || p.pasNiyet > 0) { // erken basış: ilk dokunuşta uygulanır
        var ge = p.gelisHiz > 2.5, sn = p.sutNiyet >= p.pasNiyet && p.sutNiyet > 0; p.sutNiyet = p.pasNiyet = 0; pasBas = sutBas = false; sutT = -1;
        if (sn) { if (S.yildizHazir) yildizSutu(p); else sutKur(p, .6, { gelisine: ge }); } else cocukPas(p, gx, gz);
      }
      if (pasBas && !p.kurulma) { sutT = -1; cocukPas(p, girdi.x, girdi.z); }
      if (sutBas && !p.kurulma) { if (S.yildizHazir) { yildizSutu(p); sutT = -1; } else { sutT = 0; duygu(p, 'odak'); } }
      if (sutT >= 0) { sutT += dt; sutGuc = Math.min(1, sutT / .7); if (birak || !girdi.sut || sutT >= .7) { sutKur(p, sutT < .14 ? .5 : .5 + .5 * sutGuc, {}); sutT = -1; sutGuc = 0; } }
    } else {
      sutT = -1; sutGuc = 0;
      if (pasBas || sutBas) {
        if (rakipte) kapDene(p);
        else if (!top.sahip) { if (top.pasHedef && top.pasHedef.takim === 1) p.kesNiyet = .9; if (sutBas) { p.sutNiyet = 1.2; p.pasNiyet = 0; } else { p.pasNiyet = 1.2; p.sutNiyet = 0; } }
        else if (top.sahip.takim === 0 && !top.sahip.kaleci && top.sahip !== p && !top.sahip.kurulma) { // top arkadaşta: PAS = "bana at!", ŞUT = arkadaş vursun
          p.elT = 1; ozel(p, 'el_kaldir', .5); if (sutBas && top.sahip.pos.x > O.HL - 8) sutKur(top.sahip, .6, {}); else { pasKur(top.sahip, p, { bilincli: true, lob: hatAcikMi(top.sahip.pos.x, top.sahip.pos.z, p.pos.x, p.pos.z, onlar) < .8 }); if (sutBas) p.sutNiyet = 1.6; }
        } else if (p.animT <= 0) ozel(p, 'el_kaldir', .5);
      }
    }
    if (p.kesNiyet > 0) { p.kesNiyet -= dt; if (top.sahip) p.kesNiyet = 0; else if (gl < .08) topaKos(p, hiz); }
    if (p.sutNiyet > 0) { p.sutNiyet -= dt; if (rakipte) p.sutNiyet = 0; else if (gl < .08 && !top.sahip) topaKos(p, hiz); }
    if (p.pasNiyet > 0) { p.pasNiyet -= dt; if (rakipte) p.pasNiyet = 0; else if (gl < .08 && !top.sahip) topaKos(p, hiz); }
    if (p.kapNiyet > 0) { p.kapNiyet -= dt; if (!rakipte || top.sahip.kaleci) p.kapNiyet = 0; else { if (gl < .08) topaKos(p, hiz); if (d2(p.pos.x, p.pos.z, top.pos.x, top.pos.z) < 2.2) kapDene(p); } }
    if (p.atilT > 0) { // kayarak uzanış: topa doğru atılır, değince kapar
      p.atilT -= dt; var ax = top.pos.x - p.pos.x, az = top.pos.z - p.pos.z, ad = Math.hypot(ax, az) || 1;
      if (rakipte) { p.istek.set(ax / ad * 7.6, 0, az / ad * 7.6); if (ad < 1.15 && !(top.sahip.koruma > 0)) kap(p, top.sahip); else if (p.atilT <= 0) p.kapBekle = .35; } else p.atilT = 0;
    }
  }

  // ---------- sürpriz ----------
  var TOPR = O.R;
  function surprizGuncelle() { // her devrede bir kez; gol, şut ya da Yıldız Şutu sırasında başlamaz
    var h = S.surprizler[S.devre - 1]; if (h == null || S.durum !== 'oyun' || SURE - S.kalan < h || top.atis || S.yildizHazir && top.sahip === MAC.kontrol && girdi.sut) return;
    if (S.devre === S.devDevre ? devTop(true) : surprizBasla()) S.surprizler[S.devre - 1] = null; else S.surprizler[S.devre - 1] += 5;
  }
  function surprizBasla() { return !!(window.SAHA && SAHA.surpriz && dene(function () { return SAHA.surpriz(); })); }
  // dev top: 12 sn boyunca top kocaman olur, sonra iner
  function devTop(b) {
    if (b === !!S.dev) return false; if (b && (!top.sahip || top.sahip.kaleci || top.sahip.kurulma)) return false; S.dev = b; S.devT = 12; emit('devTop', { evre: b ? 'basla' : 'bitti' }); return true;
  }
  function devGuncelle(dt) {
    if (S.dev) { S.devT -= dt; if (S.devT <= 0 && !top.atis) devTop(false); }
    var h = S.dev ? 1.75 : 1, k = S.devB || 1; if (k === h && !S.devV) return;
    S.devV = (S.devV || 0) + ((h - k) * 130 - (S.devV || 0) * 13) * dt; k += S.devV * dt; if (Math.abs(h - k) < .004 && Math.abs(S.devV) < .02) { k = h; S.devV = 0; } devBoy(k);
  }
  function devBoy(k) { S.devB = k; O.R = TOPR * k; TOP.mesh.scale.setScalar(k); if (!top.sahip && top.pos.y < O.R) top.pos.y = O.R; }
  function devSil() { if (S.dev) devTop(false); S.devV = 0; if (S.devB && S.devB !== 1) devBoy(1); }
  function surprizBitir() { if (window.SAHA && SAHA.surprizBitir) dene(SAHA.surprizBitir); }
  function etki(o) { return window.SAHA && SAHA.surprizAcik && SAHA.surprizAcik() ? SAHA.surprizEtki(o) : null; }
  function yonOku(a, i) { return !a ? 0 : a.length ? a[i] : i ? (a.z || 0) : (a.x || 0); }
  function etkiOyuncu(p) {
    p.yavasla = 1; var e = etki(p); if (!e) return;
    if (e.yavas) { p.yavasla = typeof e.yavas === 'number' ? e.yavas : .45; if (!p.ozelAnim && !p._yapis) { duygu(p, 'saskin'); p.duyguT = .8; } p._yapis = true; } else p._yapis = false;
    if ((e.hopla || e.sek) && p.ucusT <= 0 && !p.dalis) { p.ucusT = p.ucusS = .6; p.ucusY = e.hopla ? (e.R || .8) * 2 + .2 : .5; ozel(p, 'zipla', .6); say('hopladi'); }
    if (e.it && e.pay) { p.pos.x += yonOku(e.it, 0) * e.pay; p.pos.z += yonOku(e.it, 1) * e.pay; }
    if (e.sek) { p.vel.x = yonOku(e.sek, 0) * 3.5; p.vel.z = yonOku(e.sek, 1) * 3.5; }
  }
  function etkiTop() {
    if ((S.topEtkiT -= MAC.DT) > 0 || top.kaleIci) return; if (top.sahip && top.sahip.kaleci) return; var e = etki(top), n = e && (e.sek || e.it); if (!e) return;
    if (e.yavas && !top.sahip && top.pos.y < O.R + .1) { top.vel.x *= .96; top.vel.z *= .96; }
    if (!n) return; var nx = yonOku(n, 0), nz = yonOku(n, 1), g = Math.max(e.guc || 6, Math.hypot(top.vel.x, top.vel.z) * .8);
    if (top.sahip) { if (e.it) return; top.sahip.vurusBekle = .5; top.sahip.kurulma = null; top.sahip = null; }
    top.vel.set(nx * g, e.sek ? 4.5 : 2.2, nz * g); top.atis = null; top.pasHedef = null; top.orta = null; top.egri = 0; S.topEtkiT = .35; TOP.ezil(.3, nx, .4, nz); emit('sekme', { x: top.pos.x, y: top.pos.y, z: top.pos.z, guc: .9, surpriz: true }); say('surprizTop');
  }

  // ---------- hareket ----------
  function hareket(p, dt) {
    if (p.oturT > 0) { p.oturT -= dt; p.istek.set(0, 0, 0); if (p.oturT <= 0 && p.ozelAnim === 'otur_dus') ozel(p, 'kalk', .4); }
    if (p.yavasT > 0) { p.yavasT -= dt; p.istek.multiplyScalar(p.takim === 0 ? .6 : .35); }
    if (p.yavasla < 1) p.istek.multiplyScalar(p.yavasla);
    if (p.vurusBekle > .2 && !p.kaleci) p.istek.multiplyScalar(.55);
    var k = 1 - Math.exp(-(p.kaleci && p.dalis ? 16 : p === MAC.kontrol ? 13 : 9) * dt);
    p.vel.x += (p.istek.x - p.vel.x) * k; p.vel.z += (p.istek.z - p.vel.z) * k; p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt;
    var sx = p.dalis ? O.HL + .8 : O.HL - (p.kaleci ? .2 : .45); if (!S.serbest) { p.pos.x = kis(p.pos.x, -sx, sx); p.pos.z = kis(p.pos.z, -O.HW + .4, O.HW - .4); }
    var h = Math.hypot(p.vel.x, p.vel.z), y = p.yonHedef != null && h < 1.2 ? p.yonHedef : h > .35 ? Math.atan2(p.vel.x, p.vel.z) : p.yonHedef != null ? p.yonHedef : p.yon, hz = p === MAC.kontrol ? 13 : 8;
    if (p.yonTut != null) y = p.yonTut;
    if (p.yonVur != null) { y = p.yonVur; hz = 22; }
    if (p.kaleci && (p.dalis || p.yatT > 0 || p.kalkT > 0)) y = p.yon = p.takim === 0 ? Math.PI / 2 : -Math.PI / 2;
    if (p.ucanSon > 0 || p.oturT > 0) y = p.yon;
    p.yon += aci(y - p.yon) * (1 - Math.exp(-hz * dt)); p.yonHedef = null;
  }
  function ayir() {
    for (var tur = 0; tur < 2; tur++) for (var i = 0; i < oy.length; i++) for (var j = i + 1; j < oy.length; j++) {
      var a = oy[i], b = oy[j], dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = dx * dx + dz * dz, en = S.yakinlas ? .7 : a.takim !== b.takim ? 1.1 : .95;
      if (d >= en * en || d < 1e-6) continue; d = Math.sqrt(d); var it = (en - d) * .5, nx = dx / d, nz = dz / d, wa = top.sahip === a ? .3 : 1, wb = top.sahip === b ? .3 : 1;
      a.pos.x -= nx * it * wa; a.pos.z -= nz * it * wa; b.pos.x += nx * it * wb; b.pos.z += nz * it * wb;
    }
  }
  function gorsel(p, dt) {
    var g = p.k.grup, y = 0;
    if (p.ucusT > 0) { p.ucusT -= dt; y = Math.sin(Math.max(0, p.ucusT) / p.ucusS * Math.PI) * p.ucusY; }
    g.position.set(p.pos.x, y, p.pos.z); g.rotation.y = p.yon;
    if (p.animT > 0) { p.animT -= dt; if (p.animT <= 0) { p.ozelAnim = null; p.anim = ''; } }
    if (p.elT > 0) p.elT -= dt; if (p.duyguT > 0) { p.duyguT -= dt; if (p.duyguT <= 0) duygu(p, 'normal'); }
    var h = Math.hypot(p.vel.x, p.vel.z);
    if (!p.ozelAnim) {
      var ko = p.anim === 'kos' || p.anim === 'dripling', es = ko ? .25 : .6; if (ko && h <= es) { p.durT = (p.durT || 0) + dt; if (p.durT < .15) h = es + .01; } else p.durT = 0;
      if (p.kaleci && (h < .7 || (p.anim === 'kaleci_bekle' && h < 1.9))) kosAnim(p, top.sahip === p ? 'dur' : 'kaleci_bekle'); else if (h > es) kosAnim(p, top.sahip === p && !p.kaleci ? 'dripling' : 'kos'); else kosAnim(p, 'dur');
    }
    if (p.k.bakis && !(p.dalT > 0) && !(p.kurulma && p.kurulma.tur === 'pas')) {
      if (oynanir() && top.sahip !== p) p.k.bakis(top.pos.x, top.pos.y, top.pos.z); else p.k.bakis(null);
    }
    if (p.k.guncelle && !p.k.kendi) try { p.k.guncelle(dt, p.vel.x, p.vel.z); } catch (e) { hata(e); }
  }
  function kosAnim(p, ad) { if (p.anim !== ad) anim(p, ad); }

  // ---------- akış ----------
  function durumYap(d) { if (S.toren && d !== 'bitti') { S.toren = null; yagmurGizle(); } S.durum = d; S.durumT = 0; OYUN.durum = d; emit('durum', d); }
  function temizle(p) { p.istek.set(0, 0, 0); p.vel.set(0, 0, 0); p.dalis = null; p.ozelAnim = null; p.anim = ''; p.kurulma = null; p.yonVur = p.yonTut = null; p.ucanSon = p.ucanT = p.animT = p.ucusT = p.yatT = p.kalkT = p.oturT = p.yavasT = p.vurusBekle = p.kapBekle = p.koruma = p.atilT = p.kapNiyet = p.sutNiyet = p.pasNiyet = p.kesNiyet = p.duyguT = p.kapSonra = 0; p.yerde = false; duygu(p, 'normal'); }
  function dizilis(baslatan) {
    S.serbest = S.yakinlas = false; devSil();
    for (var i = 0; i < oy.length; i++) { var p = oy[i]; temizle(p); p.pos.set(p.takim === 0 ? Math.min(p.ev[0], -1.2) : Math.max(p.ev[0], 1.2), 0, p.ev[1]); p.yon = p.takim === 0 ? Math.PI / 2 : -Math.PI / 2; }
    var b = baslatan === 0 ? biz[0] : onlar[0]; b.pos.set(baslatan === 0 ? -.75 : .75, 0, 0);
    top.pos.set(0, O.R, 0); top.vel.set(0, 0, 0); top.sahip = top.atis = top.pasHedef = top.orta = top.calim = null; top.kaleIci = 0; top.egri = 0; top.pasT = 0; top.bilincliPas = false; top.sonVuran = null; top.ez = top.ezV = 0;
    if (ZEKA.sifirla) dene(ZEKA.sifirla); TOP.sahipOl(b); MAC.kontrol = biz[0]; S.kGecT = -9; S.kYum = 0; sutT = -1; sutGuc = 0; dokunHedefT = 0; S.baslamaBekle = baslatan === 0 ? 2.2 : 0; onceki.pas = onceki.sut = true;
    if (window.KAMERA && KAMERA.birak) dene(function () { KAMERA.birak(); });
  }
  function oyunaBasla(d) { durumYap(d || 'oyun'); emit('duduk', { tur: 'basla' }); }

  function basla(rakip) {
    if (rakip && typeof rakip === 'object') rakip = rakip.rakip; S.rakip = RAKIPLER.indexOf(rakip) >= 0 ? rakip : (window.FUTBOL && FUTBOL.rakip) || S.rakip; if (RAKIPLER.indexOf(S.rakip) < 0) S.rakip = 'penguen';
    if (window.FUTBOL && FUTBOL.tekrar && window.TEKRAR && TEKRAR.atla) dene(function () { TEKRAR.atla(); });
    devSil(); MAC.olculeriAl(); TOPR = O.R; if (!window.FUTBOL || FUTBOL.rakip !== S.rakip) emit('rakip', S.rakip);
    var t = window.SAHA && SAHA.esle && SAHA.esle[S.rakip]; if (t && SAHA.tema && SAHA.temaAdi !== t) dene(function () { var z = SAHA.tema(t); if (z && z.catch) z.catch(hata); });
    for (var k in SAY) delete SAY[k];
    S.kazanan = OYUN.kazanan = null; S.basladi = true; S.skor = [0, 0]; S.devre = 1; S.kalan = SURE; S.golsuz = S.yildiz = S.yildizSay = S.yildizKilit = S.kafaT = S.oyunT = S.altinT = S.golBiz = S.golFeza = S.golOnlar = S.takilma = S.kenar = S.direkSay = S.sayac = S.rakipSutT = S.topEtkiT = 0;
    S.yildizHazir = S.molada = false; surprizBitir(); S.sonBuyukEk = -9; S.kupaT = -1; S.sutSay = [0, 0]; S.kurtaris = [0, 0]; S.sahiplik = [0, 0]; S.kurtarKarar = [0, 0]; S.gelisme = []; S.sevSira = kayit().sevinc || 0; top.vurT = -9; top.vurNo = 0;
    S.devDevre = Math.random() < .5 ? 1 : 2; S.surprizler = [rnd(20, Math.min(80, SURE * .7)), rnd(20, Math.min(80, SURE * .7))]; if (SURE < 40) S.surprizler = [SURE * .3, SURE * .3];
    takimlariKur(); dizilis(0); TOP.mesh.visible = true; emit('sure', { kalan: Math.ceil(S.kalan), devre: 1 });
    if (ATLA || (OTO && !URL_P.has('tanitim'))) { oyunaBasla(); yayinla(); return; }
    // tanıtım: iki takım koşarak çıkar, kaptanlar yüz yüze selamlaşır, yerlerine koşar, düdük
    top.sahip = null; S.serbest = true; S.tanEvre = 0; durumYap('tanitim'); takimDuygu(-1, 'mutlu');
    for (var i = 0; i < oy.length; i++) { var p = oy[i], n = i % 5, s = p.takim === 0 ? -1 : 1; p.pos.set(s * (8.2 + n * 1.25), 0, -2.6 + n * .15); p.tx = n === 0 ? s * .95 : s * (1.6 + n * 1.25); p.tz = n === 0 ? 1.1 : -.5; p.yon = -s * Math.PI / 2; }
    yayinla();
  }
  function tanitimGuncelle(dt) {
    var t = S.durumT, i, p, e = t < 1.7 ? 0 : t < 2.9 ? 1 : 2;
    if (e !== S.tanEvre) { S.tanEvre = e; if (e === 1) for (i = 0; i < oy.length; i++) ozel(oy[i], i % 5 === 0 ? 'selam' : i % 5 === 2 ? 'zipla' : 'el_kaldir', 1.2); if (e === 2) for (i = 0; i < oy.length; i++) { p = oy[i]; p.ozelAnim = null; p.animT = 0; p.anim = ''; p.tx = p.takim === 0 ? Math.min(p.ev[0], -1.2) : Math.max(p.ev[0], 1.2); p.tz = p.ev[1]; if (i === 0) { p.tx = -.75; p.tz = 0; } } }
    for (i = 0; i < oy.length; i++) {
      p = oy[i]; var dx = p.tx - p.pos.x, dz = p.tz - p.pos.z, d = Math.hypot(dx, dz), v = Math.min(8.5, d * 5);
      if (d > .12 && e !== 1) p.istek.set(dx / d * v, 0, dz / d * v); else { p.istek.set(0, 0, 0); p.yonHedef = e === 1 ? (i % 5 === 0 ? (p.takim === 0 ? 1.2 : -1.2) : 0) : (p.takim === 0 ? Math.PI / 2 : -Math.PI / 2); }
      hareket(p, dt);
    }
    top.pos.set(0, O.R, 0); TOP.mesh.position.copy(top.pos);
    if (t > 3.9 || S.dokundu) { dizilis(0); oyunaBasla(); }
  }

  // --- gol ---
  function golOldu(takim) {
    var sv = top.sonVuran, g = sv && sv.takim === takim && !sv.kaleci ? sv : takim === 0 ? biz[0] : onlar[0], v = S.sonVurus || {}, gercek = g === sv;
    S.skor[takim]++; if (takim === 0) { S.golBiz++; if (g.kim === 'feza') S.golFeza++; } else S.golOnlar++; S.gelisme.push([takim, +S.oyunT.toFixed(1), g.kim]); S.golsuz = 0;
    S.sonGolcu = g; S.golTakim = takim; S.altinGol = S.durum === 'altin'; top.atis = null; top.orta = null; top.calim = null;
    var o = { takim: takim === 0 ? 'biz' : 'onlar', kim: g.kim, skor: [S.skor[0], S.skor[1]], yildiz: !!(gercek && v.yildiz), kafa: !!(gercek && v.kafa), gelisine: !!(gercek && v.gelisine && !v.kafa), altin: S.altinGol }; o.tur = o.yildiz ? 'yildiz' : o.kafa ? 'kafa' : 'sut'; S.golOlay = o;
    say('gol_' + (S.sonVurusTur || '?')); S.golEvre = 0; S.dans = 0; S.dansT = 0; S.golUzat = 0; S.taklit = null; S.sutBiriken = 0;
    for (var i = 0; i < oy.length; i++) { var p = oy[i]; p.kurulma = null; p.yonVur = null; p.atilT = 0; p.ucanSon = 0; p.takNo = -1; if (!p.kaleci) { p.oturT = p.yavasT = 0; } if (!(p.kaleci && p.takim !== takim)) { p.ozelAnim = null; p.animT = 0; p.anim = ''; } }
    takimDuygu(takim, 'mutlu'); takimDuygu(1 - takim, takim === 0 ? 'saskin' : 'normal'); emit('gol', o); durumYap('gol');
    // golcü kameraya doğru koşar, sahnenin ortasına yakın bir yerde sevinir
    g.gx = kis(g.pos.x - (takim === 0 ? 1.6 : -1.6), -O.HL + 3, O.HL - 3.4); g.gz = kis(g.pos.z + 1.2, -1, 3.2); ozel(g, 'kutla_kos', 9);
  }
  function arkadasSev(p, i) { var n = S.sevSira + 1 + i * 2; if (n % 8 === 3) n++; return sevincAd(p, n); } // arkadaş kendi dansını yapar (takla yok); çocuk dokununca Feza'yı taklit eder
  function sevincAd(p, n) { return p.takim === 1 && MAC.varAnim('sevin_' + p.tip) ? 'sevin_' + p.tip : 'sevin' + (((n % 8) + 8) % 8 + 1); }
  function dansEt() { // yakın planda her dokunuş yeni bir hareket; takım az sonra taklit eder
    if (S.durum !== 'gol' || S.golTakim !== 0 || S.golEvre < 1 || S.golEvre > 2 || (window.FUTBOL && FUTBOL.tekrar) || S.dans >= 12) return false;
    S.golEvre = 1; S.dans++; S.dansT = S.durumT; S.sevSira++; ozel(S.sonGolcu, sevincAd(S.sonGolcu, S.sevSira), 9); S.taklit = S.durumT + .28; emit('sevincDokun', { n: S.dans, kim: S.sonGolcu.kim }); return true;
  }
  function golGuncelle(dt) {
    var t = S.durumT, g = S.sonGolcu, b = S.golTakim === 0, i, p, yuva = 0, d, dx, dz;
    TOP.guncelle(dt); S.yakinlas = true;
    if (S.golEvre === 0 && t > .75) { S.golEvre = 1; S.sevSira++; ozel(g, sevincAd(g, S.sevSira), 9); if (b) S.taklit = t + .5; else for (i = 1; i < 4; i++) ozel(onlar[i], sevincAd(onlar[i], i), 9); }
    if (!b && S.golEvre === 1 && t > 1 && !S.hadi) { S.hadi = true; ozel(biz[0], 'hadi', 1.3); }
    if (S.taklit && S.golEvre === 1) for (i = 0; i < 4; i++) if (biz[i] !== g && biz[i].takNo !== S.sevSira && t > S.taklit + i * .24) { biz[i].takNo = S.sevSira; ozel(biz[i], S.dans ? sevincAd(biz[i], S.sevSira) : arkadasSev(biz[i], i), 9); } // sırayla taklit: aynı anda başlamazlar
    var sevSon = b ? (S.dans ? Math.max(3.1, S.dansT + 1.7) : 3.1) : 2.2;
    if (b && S.golEvre === 1 && t > sevSon) { S.golEvre = 2; S.kucakT = t; S.golSay = (S.golSay || 0) + 1; S.toplu = S.golSay % 3 === 2 ? 'sevin' + [1, 5, 3][Math.floor(S.golSay / 3) % 3] : 'saril'; // üç golden birinde kucaklaşma yerine hep birlikte aynı dans
      for (i = 0; i < 4; i++) if (biz[i] !== g) ozel(biz[i], 'kutla_kos', 9); }
    for (i = 0; i < oy.length; i++) {
      p = oy[i];
      if (p === g) { dx = g.gx - p.pos.x; dz = g.gz - p.pos.z; d = Math.hypot(dx, dz); if (S.golEvre === 0 && d > .2) p.istek.set(dx / d * Math.min(5, d * 5), 0, dz / d * Math.min(5, d * 5)); else { p.istek.set(0, 0, 0); p.yonHedef = 0; } if (S.golEvre === 2 && p.ozelAnim !== S.toplu && t > S.kucakT + .35) ozel(p, S.toplu, 9); }
      else if (p.takim === S.golTakim && !p.kaleci) {
        var ku = S.golEvre === 2, a = [-1, 1, 0][yuva], r = ku ? .85 : 2.1; yuva++; dx = g.gx + a * r - p.pos.x; dz = g.gz - (a ? (ku ? .15 : 1.0) : (ku ? .8 : 1.9)) - p.pos.z; d = Math.hypot(dx, dz);
        if (d > .3) { p.istek.set(dx / d * Math.min(6.2, d * 4), 0, dz / d * Math.min(6.2, d * 4)); if (!p.ozelAnim && d > 1) ozel(p, 'kutla_kos', 9); if (p.ozelAnim === 'kutla_kos' || d > 1.2) p.yonHedef = null; else p.yonHedef = 0; }
        if (p.pos.z > g.pos.z + .2 && Math.abs(p.pos.x - g.pos.x) < 2.2) p.istek.x = (p.pos.x >= g.pos.x ? 1 : -1) * 5; // kameranın önünden geçip golcüyü örtmesin
        if (d <= .3) { p.istek.set(0, 0, 0); p.yonHedef = ku && S.toplu === 'saril' ? Math.atan2(g.pos.x - p.pos.x, g.pos.z + .5 - p.pos.z) : 0; if (ku && p.ozelAnim !== S.toplu) ozel(p, S.toplu, 9); else if (!ku && p.ozelAnim === 'kutla_kos') ozel(p, b ? arkadasSev(p, yuva) : sevincAd(p, 0), 9); }
      } else if (!p.kaleci) { // öteki takım kalabalığın dışında durur
        dx = p.pos.x - g.gx; dz = p.pos.z - g.gz; d = Math.hypot(dx, dz) || .01; if (d < 4.2) p.istek.set(dx / d * 3.2, 0, dz / d * 3.2 - (dz > -1 ? 1.5 : 0)); else { p.istek.set(0, 0, 0); p.yonHedef = Math.atan2(g.pos.x - p.pos.x, g.pos.z - p.pos.z); }
        if (b && t > .5 && !p.ozelAnim && MAC.varAnim('uzul_' + p.tip)) ozel(p, 'uzul_' + p.tip, 9);
      } else { if (p.takim !== S.golTakim) { if (p.dalis) { p.dalis.t += dt; if (p.dalis.t > .9) p.dalis = null; p.istek.multiplyScalar(.9); } else p.istek.set(0, 0, 0); } else { p.istek.set(0, 0, 0); p.yonHedef = 0; if (!p.ozelAnim) ozel(p, p.takim ? sevincAd(p, 0) : 'sevin1', 9); } }
      hareket(p, dt);
    }
    ayir();
    if (b ? S.golEvre === 2 && t > S.kucakT + 1.15 : t > 2.2) golBitir();
  }
  function golBitir() {
    S.hadi = false; S.yakinlas = false; S.golEvre = 3;
    if (S.golTakim === 0 && window.TEKRAR && dene(function () { return TEKRAR.uygun(S.golOlay) && TEKRAR.basla(); })) { durumYap('tekrar'); return; }
    golSonrasi();
  }
  function golSonrasi() {
    if (S.altinGol) return bitis(); if (S.devre < 3 && S.kalan < 3) { S.kalan = 0; return devreSonu(); }
    dizilis(S.golTakim === 0 ? 1 : 0); oyunaBasla(S.devre === 3 ? 'altin' : 'oyun');
  }

  // --- devre, altın gol, bitiş ---
  function devreSonu() {
    emit('duduk', { tur: S.devre === 1 ? 'devre' : 'bitis' }); surprizBitir();
    if (S.devre === 1) {
      dizilis(1); top.sahip = null; top.pos.set(0, O.R, 3); S.serbest = true; durumYap('devre'); takimDuygu(-1, 'mutlu');
      for (var i = 0; i < oy.length; i++) { var p = oy[i], n = i % 5; p.pos.set(p.takim === 0 ? -.8 - n * 1.15 : 1.4 + n * 1.15, 0, 2.2 - (n % 2) * .7); p.yon = p.takim === 0 ? .25 : -.25; ozel(p, 'ic_meyvesuyu', 9); } return;
    }
    if (URL_P.has('altin')) S.skor[1] = S.skor[0];
    if (S.skor[0] !== S.skor[1]) return bitis(); S.devre = 3; S.altinT = 0; dizilis(0); durumYap('altin'); emit('duduk', { tur: 'basla' });
  }
  function bitis() {
    S.kazanan = OYUN.kazanan = S.skor[0] > S.skor[1] ? 'biz' : 'onlar'; if (S.altinGol || S.devre === 3) emit('duduk', { tur: 'bitis' }); emit('macSonu', { kazanan: S.kazanan, rakip: S.rakip, skor: S.skor.slice() });
    // önce iki kaptan el sıkışır, sonra kupa
    dizilis(0); top.sahip = null; S.serbest = true; top.pos.set(3.4, O.R, 1.6); S.kupaT = 1.7; durumYap('bitti'); takimDuygu(-1, 'mutlu');
    for (var i = 0; i < oy.length; i++) { var p = oy[i], n = i % 5, s = p.takim === 0 ? -1 : 1; p.pos.set(n ? s * (1.7 + n * .95) : s * .52, 0, n ? -.5 : .4); p.yon = n ? 0 : -s * Math.PI / 2 + s * .35; ozel(p, n ? 'alkis' : 'el_sik', 9); }
  }
  function kayit() { return dene(function () { return window.KAYIT ? KAYIT.oku() : null; }) || { kupa: {}, acik: ['yildiz'], top: 'yildiz', sevinc: 0 }; }
  // --- kupa yıldızları (0..3): tek erişim MV.kupaYildiz(rakip). Eski kayıtta kupa varsa 1 yıldız sayılır. &yildiz=0..3 yalnız deneme: kayda karışmaz.
  var yDeneme = null; if (URL_P.has('yildiz')) { var y0 = kis(Math.floor(+URL_P.get('yildiz')) || 0, 0, 3); yDeneme = { ayi: y0, penguen: y0, tavsan: y0 }; }
  function yildizlar() {
    if (yDeneme) return yDeneme; var v = kayit(), y = v.yildizlar; if (!y || typeof y !== 'object') y = v.yildizlar = {};
    for (var i = 0; i < 3; i++) { var r = RAKIPLER[i], n = y[r]; if (n == null || !isFinite(+n)) n = +(v.kupa && v.kupa[r]) > 0 ? 1 : 0; y[r] = kis(Math.floor(+n), 0, 3); }
    return y;
  }
  MV.kupaYildiz = function (r) { return yildizlar()[r || S.rakip] || 0; };
  function kupaTorani() {
    var g = S.kazanan === 'biz' ? biz : onlar, d = g === biz ? onlar : biz, X = [0, -1.25, 1.25, -2.4, 2.4], i, p, yk = null, yt = null;
    for (i = 0; i < 5; i++) { p = g[i]; p.pos.set(X[i], 0, i === 0 ? .4 : i < 3 ? -.25 : -.8); p.yon = 0; ozel(p, i === 0 ? 'kupa' : g === biz ? ['sevin1', 'sevin3', 'sevin5', 'sevin8'][(S.sevSira + i) % 4] : sevincAd(p, i), 9999); p = d[i]; p.pos.set([-3.8, -5.5, 3.9, 5.6, 7.2][i], 0, -4.4); p.yon = 0; ozel(p, 'alkis', 9999); }
    if (g === onlar) { biz[0].pos.set(-1.95, 0, 1.25); biz[0].yon = .45; onlar[1].pos.z = -.5; onlar[3].pos.z = -1.5; } // kaybedince Feza önde, alkışlıyor
    var y0 = MV.kupaYildiz(S.rakip), y1 = y0; if (g === biz) y1 = Math.min(3, y0 + 1);
    if (g === biz) dene(function () {
      var ys = yildizlar(); ys[S.rakip] = y1; if (yDeneme && !URL_P.has('sessiz')) return; // deneme bayrağı gerçek kaydı bozmasın
      var v = kayit(), T = { ayi: 'bal', penguen: 'kartopu', tavsan: 'havuc' }[S.rakip]; if (!v.kupa[S.rakip]) yk = S.rakip; v.kupa[S.rakip] = (+v.kupa[S.rakip] || 0) + 1;
      if (v.acik.indexOf(T) < 0) { v.acik.push(T); yt = T; } else if (v.kupa.ayi && v.kupa.penguen && v.kupa.tavsan && v.acik.indexOf('gokkusagi') < 0) { v.acik.push('gokkusagi'); yt = 'gokkusagi'; } // tek maçta tek yeni top: gökkuşağı sonraki galibiyete kalır
      if (!yDeneme) v.yildizlar = ys; if (yt) v.top = yt; v.sevinc = ((+v.sevinc || 0) + 1) % 8; if (window.KAYIT) KAYIT.yaz(v);
    });
    kupaSusu(g === biz && y1 === 3); var altin = y1 === 3 && y0 < 3; S.toren = { t: 0, n: g === biz ? y1 : 0, i: 0, altin: altin, dans: false };
    emit('kupa', { kazanan: S.kazanan, kim: g[0].kim, skor: S.skor.slice(), rakip: S.rakip, yeniKupa: yk, yeniTop: yt, yildiz: y1, oncekiYildiz: y0, yeniYildiz: y1 > y0, altin: altin }); if (yt) emit('topSec', yt);
  }
  // üç yıldızlı kupa: içinde o rakibin topu parlar (rakibe özel altın kupa)
  var KS = null;
  function kupaSusu(ac) {
    dene(function () {
      var k = SAHNE.sahne.getObjectByName('efekt_kupa'); if (!k || !EFEKT.topYap) return;
      if (!KS) { KS = EFEKT.topYap('bal'); KS.scale.setScalar(.62); KS.position.set(0, .62, 0); k.add(KS); }
      KS.visible = ac; KS.userData.tur({ ayi: 'bal', penguen: 'kartopu', tavsan: 'havuc' }[S.rakip]);
    });
  }
  // tören: kupanın çevresinde yıldız sayısı kadar parıltı; 3. yıldızda gökten toplar yağar, iki takım birlikte dans eder
  var YT = null;
  function yagmurGizle() { if (YT) for (var i = 0; i < YT.length; i++) YT[i].m.visible = false; }
  function torenGuncelle(dt) {
    var q = S.toren, i, b; if (!q) return; q.t += dt;
    if (q.i < q.n && q.t > 1.3 + q.i * .45) { q.i++; if (window.EFEKT && EFEKT.yildizlar) dene(function () { EFEKT.yildizlar((q.i - (q.n + 1) / 2) * .9, 2.5, .4, 7, 1); }); }
    if (KS && KS.visible) KS.rotation.y += dt * 1.6; if (!q.altin || q.t < 2.6) return;
    if (!q.dans) {
      q.dans = true; if (window.SAHA && SAHA.dalga) dene(SAHA.dalga);
      for (i = 0; i < 5; i++) { b = onlar[i]; b.pos.set([-3.6, -4.6, 3.7, 4.7, 5.6][i], 0, [-.3, .5, -.3, .5, -.8][i]); ozel(b, sevincAd(b, 0), 9999); duygu(b, 'mutlu'); if (i) ozel(biz[i], ['', 'sevin1', 'sevin3', 'sevin5', 'sevin1'][i], 9999); }
      if (!YT && window.EFEKT && EFEKT.topYap) { YT = []; var L = ['yildiz', 'bal', 'kartopu', 'havuc', 'gokkusagi']; for (i = 0; i < 10; i++) { var m = dene(function () { return EFEKT.topYap(L[i % 5]); }); if (!m) break; SAHNE.sahne.add(m); YT.push({ m: m, x: 0, y: 0, z: 0, v: 0, vx: 0, vz: 0, g: 0 }); } }
      if (YT) for (i = 0; i < YT.length; i++) { b = YT[i]; b.g = i * .22; b.x = (i % 2 ? 1 : -1) * rnd(1.2, 4.6); b.z = rnd(-3, -1.3); b.y = 7; b.v = 0; b.vx = rnd(-.5, .5); b.vz = rnd(-.3, .1); }
    }
    if (YT) for (i = 0; i < YT.length; i++) {
      b = YT[i]; if ((b.g -= dt) > 0) continue; b.m.visible = true; b.v -= G * dt; b.y += b.v * dt; b.x += b.vx * dt; b.z += b.vz * dt; if (b.y < O.R) { b.y = O.R; b.v = b.v < -1 ? -b.v * .72 : 0; if (!b.v) { b.vx *= .97; b.vz *= .97; } }
      b.m.position.set(b.x, b.y, b.z); b.m.rotation.x += b.vz / O.R * dt; b.m.rotation.z -= b.vx / O.R * dt;
    }
  }

  // ---------- maç adımı ----------
  function oyunAdimi(dt) {
    S.oyunT += dt; S.golsuz += dt; dokunHedefT -= dt; if (S.baslamaBekle > 0) S.baslamaBekle -= dt;
    if (S.durum === 'oyun') { S.kalan -= dt; var sn = Math.ceil(Math.max(0, S.kalan)); if (sn !== S._sn) { S._sn = sn; emit('sure', { kalan: sn, devre: S.devre }); } } else S.altinT += dt;
    surprizGuncelle(); devGuncelle(dt); yildizEkle(0, dt * .75); var i, p;
    for (i = 0; i < oy.length; i++) { p = oy[i]; if (p.vurusBekle > 0) p.vurusBekle -= dt; if (p.kapBekle > 0) p.kapBekle -= dt; if (p.koruma > 0) p.koruma -= dt; if (p.ucanT > 0) p.ucanT -= dt; if (p.ucanSon > 0) p.ucanSon -= dt; if (p !== MAC.kontrol) p.sutNiyet = p.pasNiyet = p.kapNiyet = p.atilT = 0; }
    girdiOku(); kontrolSec(dt); ZEKA.guncelle(dt); var c = MAC.kontrol;
    if (!(c.kurulma && c.kurulma.yildiz)) kontrolGuncelle(c, dt); onceki.pas = girdi.pas; onceki.sut = girdi.sut;
    for (i = 0; i < oy.length; i++) {
      p = oy[i]; if (p.kaleci) KALECI.guncelle(p, dt); else kurulmaGuncelle(p, dt);
      if (!oynanir()) return;
      if (top.orta && p === top.orta.hedef && !top.sahip) { if (top.orta.basladi) p.istek.multiplyScalar(.3); else { kos(p, top.orta.nx - p.pos.x, top.orta.nz - p.pos.z, p.hizMax * 1.12, .12); p.yonHedef = Math.atan2(top.pos.x - p.pos.x, top.pos.z - p.pos.z); } }
      if (p.ucanSon > 0) { var u = p.ucanT > 0 ? p.ucanHiz : p.ucanSon > .8 ? 2.2 * (p.ucanSon - .8) / .4 : 0; p.istek.set(Math.sin(p.yon) * u, 0, Math.cos(p.yon) * u); if (!u) p.vel.set(0, 0, 0); }
      etkiOyuncu(p); hareket(p, dt);
    }
    ayir(); etkiTop(); TOP.guncelle(dt); if (!oynanir()) return; ortaGuncelle(dt); TOP.alma();
    var ph = top.pasHedef; // pası ayakla karşılama
    if (ph && !top.sahip && !ph.kaleci && !top.orta && top.karsilaNo !== top.vurNo && !ph.ozelAnim) { var hz = Math.hypot(top.vel.x, top.vel.z); if (hz > 1 && d2(ph.pos.x, ph.pos.z, top.pos.x, top.pos.z) / hz < .24 && top.pos.y < .9) { top.karsilaNo = top.vurNo; ozel(ph, 'karsila', .4); } }
    var s = top.sahip; if (s) { S.sahiplik[s.takim] += dt; if (s.takim === 0) yildizEkle((!s.kaleci && Math.hypot(s.vel.x, s.vel.z) > 1 ? 4 : .6) * dt); }
    // top ölü kalmasın
    if (!s && !top.kaleIci && Math.hypot(top.vel.x, top.vel.z) < .4) { S.durgunT += dt; if (S.durgunT > 3.5) { S.takilma++; S.durgunT = 0; top.vel.set(-top.pos.x * .4, 2.5, -top.pos.z * .5); } } else S.durgunT = 0;
    var ys = (s && s.kurulma && s.kurulma.yildiz) || (top.atis && S.oyunT - top.vurT < 1.6); // havadaki şut bitsin, düdük beklesin
    if (S.durum === 'oyun' && S.kalan <= 0 && !(ys && S.kalan > -3)) devreSonu();
  }

  function guncelle(dt) {
    if (!(dt > 0) || S.dondur) return; MAC.DT = dt;
    if (ATLA && !S.basladi && S.durum === 'baslik') basla(URL_P.get('rakip'));
    if (S.durum === 'baslik' || !S.basladi) { yayinla(); return; }
    if (S.durum === 'tekrar') { if (!(window.TEKRAR && TEKRAR.aktif)) golSonrasi(); S.dokundu = false; yayinla(); return; }
    if (S.molada) { yayinla(); return; }
    TOP.yedekGorunus(); S.durumT += dt; S.sayac += dt; var i;
    switch (S.durum) {
      case 'oyun': case 'altin': oyunAdimi(dt); break;
      case 'gol': golGuncelle(dt); break;
      case 'tanitim': tanitimGuncelle(dt); break;
      case 'devre': if (S.durumT > 4 || (S.dokundu && S.durumT > .4)) { S.devre = 2; S.kalan = SURE; dizilis(1); oyunaBasla(); } break;
      case 'bitti': if (S.kupaT > 0) { S.kupaT -= dt; if (S.kupaT <= 0) kupaTorani(); } else torenGuncelle(dt); TOP.guncelle(dt); break;
    }
    S.dokundu = false; for (i = 0; i < oy.length; i++) gorsel(oy[i], dt); yayinla();
  }
  function yayinla() {
    var c = MAC.kontrol; OYUN.durum = S.durum; OYUN.skor = S.skor; OYUN.kalan = Math.max(0, S.kalan); OYUN.devre = S.devre; OYUN.yildiz = S.yildiz; OYUN.kontrol = c; OYUN.sutGuc = sutGuc; OYUN.rakip = S.rakip; OYUN.sahip = top.sahip ? top.sahip.kim : null;
  }
  function pasSecenegi() { // pas düğmesine basılsa top kime gider (mavi halka)
    var p = MAC.kontrol; if (!p || p !== top.sahip || p.kurulma || S.molada || !oynanir()) return null;
    var h = ZEKA.kanattaMi(p) ? ZEKA.ortaHedefi(p) : null; h = h || ZEKA.pasHedefi(p, girdi.x, girdi.z); return h ? h.kim : null;
  }

  addEventListener('pointerdown', function (e) { if (e.target && e.target.closest && e.target.closest('[data-ff-dugme="mola"],button.dur')) return; S.dokundu = S.durum === 'tanitim' || S.durum === 'devre'; dansEt(); }, true);
  addEventListener('keydown', function (e) { if (e.repeat || !/^(Space|Enter|KeyX|KeyC|KeyZ)$/.test(e.code)) return; S.dokundu = S.durum === 'tanitim' || S.durum === 'devre'; dansEt(); });

  var HUD = { skor: S.skor };
  var OYUN = window.OYUN = {
    durum: 'baslik', rakip: S.rakip, kazanan: null, top: top, skor: S.skor, kalan: SURE, devre: 1, yildiz: 0, kontrol: null, sutGuc: 0, basla: basla, pasSecenegi: pasSecenegi, dansEt: dansEt, ara: function () { },
    mola: function (b) {
      if (b === undefined) b = !S.molada; if (b && !S.molada) { if (!S.basladi || S.durum === 'bitti' || S.durum === 'tekrar') return; S.molada = true; emit('durum', 'mola'); }
      else if (!b && S.molada) { S.molada = false; onceki.pas = onceki.sut = true; emit('durum', S.durum); }
    },
    devam: function () { if (S.molada) OYUN.mola(false); else S.dokundu = true; },
    baslik: function () { S.kazanan = OYUN.kazanan = null; S.basladi = S.molada = false; durumYap('baslik'); },
    dondur: function (b) { S.dondur = !!b; },
    oyuncular: function () { return oy; }, topKonum: function () { return top.pos; }, topHiz: function () { return top.vel; }, kontrolEdilen: function () { return MAC.kontrol ? MAC.kontrol.kim : null; },
    oyuncuKonum: function (kim) { var p = bul(kim); return p ? p.pos : null; },
    hud: function () {
      var c = MAC.kontrol, s = top.sahip; HUD.skor = S.skor; HUD.kazanan = S.kazanan; HUD.kalan = Math.max(0, S.kalan); HUD.devreSure = SURE; HUD.devre = Math.min(2, S.devre); HUD.altin = S.devre === 3; HUD.rakip = S.rakip; HUD.sahip = s ? (s.takim === 0 ? 'biz' : 'onlar') : null;
      HUD.kontrol = c ? c.kim : null; HUD.kontrolPoz = c ? c.pos : null; HUD.yildiz = S.yildiz / 100; HUD.yildizHazir = S.yildizHazir; HUD.sutGuc = sutGuc; HUD.durum = S.durum; return HUD;
    },
    bilgi: function () {
      return { durum: S.molada ? 'mola' : S.durum, skor: S.skor.slice(), kazanan: S.kazanan, devre: S.devre, kalan: +S.kalan.toFixed(1), oyunT: +S.oyunT.toFixed(1), rakip: S.rakip, top: [+top.pos.x.toFixed(2), +top.pos.y.toFixed(2), +top.pos.z.toFixed(2)], sahip: top.sahip ? top.sahip.kim : null, kontrol: OYUN.kontrolEdilen(),
        yildiz: S.yildiz, golBiz: S.golBiz, golFeza: S.golFeza, golOnlar: S.golOnlar, goller: S.gelisme, takilma: S.takilma, sut: S.sutSay.slice(), kurtaris: S.kurtaris.slice(), kurtarKarar: S.kurtarKarar, yildizSut: S.yildizSay || 0, say: SAY, sahiplik: S.sahiplik.map(Math.round), olaylar: MAC.olaylar.slice() };
    },
    _S: S,
    // yalnız deneme: belirli bir anı zorla
    _test: {
      koy: function (kim, x, z) { var p = bul(kim); if (!p) return null; temizle(p); p.pos.set(x, 0, z); return p; },
      topVer: function (kim) { var p = bul(kim); top.sahip = null; top.atis = null; top.orta = null; top.pos.set(p.pos.x + Math.sin(p.yon) * .5, O.R, p.pos.z + Math.cos(p.yon) * .5); TOP.sahipOl(p); if (p.takim === 0) MAC.kontrol = p; return p; },
      sut: function (kim, x, z, guc, yildiz) { var p = OYUN._test.koy(kim, x, z); p.yon = p.takim === 0 ? Math.PI / 2 : -Math.PI / 2; OYUN._test.topVer(kim); if (yildiz) yildizSutu(p); else sutKur(p, guc == null ? .6 : guc, {}); },
      sonuc: function (s) { // sıradaki şutun sonucu: 'gol'|'kurtar'|'iska'|'direk'
        var e = KALECI.karar; KALECI.karar = function (b) { var a, n = 0; do a = e(b); while (a.sonuc !== s && ++n < 400); if (a.sonuc !== s && s === 'direk') { a.sonuc = s; a.direk = true; a.kurtar = false; a.z = O.KE / 2; a.y = 1; } KALECI.karar = e; return a; };
      },
      orta: function (kim, hk, x, z, hx, hz) { var p = OYUN._test.koy(kim, x, z), h = OYUN._test.koy(hk, hx == null ? 8.5 : hx, hz || 0); OYUN._test.topVer(kim); ortaAt(p, h); },
      calim: function (kim, tur, rk) { var p = bul(kim), r = bul(rk || 'r1'); temizle(r); r.pos.set(p.pos.x + 1.1, 0, p.pos.z); if (top.sahip !== p) OYUN._test.topVer(kim); calim(p, tur, r); },
      kap: function (kim, kimden) { return kap(bul(kim), bul(kimden)); }, surpriz: function (dev) { return dev ? devTop(true) : surprizBasla(); }, bitir: function (a, b) { S.skor[0] = a; S.skor[1] = b; S.devre = 2; S.kalan = .01; }, yildiz: function () { S.yildiz = 100; S.yildizHazir = true; emit('yildizDoldu', {}); }, kalan: function (s) { S.kalan = s; }, skor: function (a, b) { S.skor[0] = a; S.skor[1] = b; }
    }
  };
  MAC.pas = pasKur; MAC.sut = sutKur; MAC.kap = kap; MAC.calim = calim; MAC.orta = ortaAt; MAC.kafaVur = kafaVur; MAC.yildizEkle = yildizEkle; MAC.golOldu = golOldu; MAC.kontrolVer = kontrolVer;

  FUTBOL.sistem('oyun', {
    sira: 20,
    kur: function () { if (window.GIRDI) GIRDI.dokunSahne = dokunSahne; MAC.olculeriAl(); SAHNE.sahne.add(TOP.mesh); S.rakip = URL_P.get('rakip') || (window.FUTBOL && FUTBOL.rakip) || S.rakip; if (RAKIPLER.indexOf(S.rakip) < 0) S.rakip = 'penguen'; takimlariKur(); dizilis(0); for (var i = 0; i < oy.length; i++) gorsel(oy[i], .016); yayinla(); },
    guncelle: guncelle, sifirla: function () { S.kazanan = OYUN.kazanan = null; S.basladi = false; S.durum = OYUN.durum = 'baslik'; }
  });
})();
