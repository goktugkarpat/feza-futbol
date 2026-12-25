/* Feza Futbol — zeka.js (sahibi: ZEKA) — kontrol dışındaki oyuncuların kararları, denge sayıları, pas hedefi, otomatik oyuncu. Global: ZEKA
   Küme yasağı: topa aynı anda yalnız 1 rakip ve 1 bizden oyuncu gider; ötekiler halkanın dışında ve birbirinden uzak durur. */
(function () {
  'use strict';
  var MAC = window.MAC, S = MAC.S, top = MAC.top, O = MAC.olcu, SAY = MAC.SAY, girdi = MAC.girdi;
  var rnd = MAC.rnd, kis = MAC.kis, d2 = MAC.d2, hatAcikMi = MAC.hatAcikMi;

  // ---------- denge (tek yer; üç rakipte aynı) ----------
  var K = MAC.kural = MAC.kural || {};
  var AYAR = {
    hiz: { feza: 6.0, fezaTop: 5.6, dost: 5.4, dostTop: 5.1, rakip: 4.4, rakipTop: 3.9, kaleci: 5.0 },
    korumaBiz: 1.6, korumaRakip: .5, sersemBiz: .35, kapBekleBiz: 1.2, almaBiz: 1.15, almaRakip: .8,
    kurtarma: .69, kurtarmaEk: .18, pasIndirim: .15, gucIndirim: .08, kurtarmaEnAz: .15, kurtarmaEnCok: .84, iska: .05, yildizGol: .92,
    rakipGol: .46, rakipIska: .08, rakipGolFark: .5, sutArasi: 10.5, belirti: .55, calimAci: 50,
    halkaRakip: 3.2, halkaDost: 4, aralik: 3, dostKap: .3, elPayi: .09, uzakCeza: .06, yildiz: .28
  };
  for (var ka in AYAR) K[ka] = AYAR[ka];
  // huylar: yalnız biçim
  var HUY = {
    ayi: { hazirlik: .55, sutAnim: 'sut_guclu', sutGuc: .9, lob: .15, pasSik: .9, orta: .25 },
    penguen: { hazirlik: .28, sutAnim: 'sut', sutGuc: .5, lob: .05, pasSik: 1.5, orta: .15, kayar: true, dizili: true },
    tavsan: { hazirlik: .3, sutAnim: 'sut', sutGuc: .5, lob: .75, pasSik: 1.1, orta: .6, hoplar: true }
  };
  function huy() { return HUY[S.rakip] || HUY.penguen; }

  // ---------- zorluk: tek değer (etki) = rakibin huyu + kupa yıldızı + son maçların formu ----------
  // form -1..1 kısa vadelidir: kolay galibiyet yükseltir, kayıp düşürür, üst üste iki kayıp rakibi belirgin yumuşatır.
  var CETIN = { ayi: .09, tavsan: .13, penguen: .16 }, BASAMAK = .12;
  var form = null, kayip = 0, ilkMac = false, surT = 0, sabit = null, etki = 0, ipEl = null, OTOTUR = '';
  try { var q_ = new URLSearchParams(location.search); sabit = q_.get('ustalik'); OTOTUR = q_.get('oto') || ''; } catch (e) { }
  function kupaYildiz() { try { return window.MV && MV.kupaYildiz ? kis(+MV.kupaYildiz(S.rakip) || 0, 0, 3) : 0; } catch (e) { return 0; } }
  function formOku() {
    form = 0; kayip = 0; ilkMac = false; if (sabit != null) { form = kis(+sabit || 0, -1, 1); return; }
    try { if (window.KAYIT) { var v = KAYIT.oku(); form = kis(+v.form || 0, -1, 1); kayip = +v.kayip || 0; ilkMac = !v.mac && !MAC.OTO; } } catch (e) { }
  }
  function macSonu(v) {
    if (sabit != null || !v || !v.skor) return; if (form == null) formOku();
    var f = v.skor[0] - v.skor[1], taban = (CETIN[S.rakip] || 0) + BASAMAK * kupaYildiz(); ilkMac = false; kayip = f > 0 ? 0 : kayip + 1;
    form += f >= 5 ? .5 : f >= 3 ? .35 : f > 0 ? (form < 0 ? .15 : 0) : -.3;
    if (kayip >= 2) form = Math.min(form, -taban - .35);
    form = kis(form, -1, 1);
    try { if (window.KAYIT) KAYIT.yaz({ form: +form.toFixed(2), kayip: kayip, mac: (+KAYIT.oku().mac || 0) + 1 }); } catch (e) { } // ?sessiz iken KAYIT yazmaz
  }
  if (window.OLAY) OLAY.on('macSonu', macSonu), OLAY.on('sifirForm', function () { form = null; });
  function uyum(dt) {
    if (form == null) formOku();
    var f = S.skor[0] - S.skor[1], e = kis((CETIN[S.rakip] || 0) + BASAMAK * kupaYildiz() + form, -.8, 1.3);
    if (f <= -2) e = Math.min(e, 0); // iki geriden gelen çocuğa yüklenme
    etki = K.etki = e; K.form = form; var a = Math.max(0, e);
    K.belirti = AYAR.belirti - .12 * a; K.kapAra = 1.1 - .45 * e;
    K.korumaRakip = (f >= 3 ? 1.6 : f === 2 ? 1 : .5) + 1.2 * a;
    if (ilkMac && Math.abs(girdi.x) + Math.abs(girdi.z) > .3) surT += dt;
  }
  function ogreniyor() { // ilk maçın başı: çocuk ipucu eline bakarken top kapılmaz
    if (!ilkMac || S.oyunT > 30) return false; if (S.oyunT < 7 && surT < 1.5) return true;
    try { if (!ipEl) ipEl = document.querySelector('.ipucu'); return !!ipEl && ipEl.className !== 'ipucu'; } catch (e) { return false; }
  }
  var bekT = 0;
  function kendiVur(dt) { // ceza sahasında topla oyalanan çocuk için Feza kendisi vurur
    var c = MAC.kontrol; if (!c || top.sahip !== c || c.kurulma || girdi.sut || girdi.pas || top.pos.x < O.HL - 7 || Math.abs(top.pos.z) > 5) { bekT = 0; return; }
    bekT += dt; if (bekT > 1.1) { bekT = 0; say('kendiVur'); MAC.sut(c, .5, {}); }
  }

  // ---------- yardımcılar (nesne üretmez) ----------
  var enD = 0;
  function enYakini(liste, x, z, haric, sart) { // en yakın saha oyuncusu; uzaklık enD'de
    var b = null; enD = 1e9;
    for (var i = 0; i < liste.length; i++) {
      var p = liste[i]; if (p.kaleci || p === haric || (sart && !sart(p))) continue;
      var d = d2(p.pos.x, p.pos.z, x, z); if (d < enD) { enD = d; b = p; }
    }
    return b;
  }
  function ayakta(p) { return !(p.oturT > 0) && !(p.yerT > 0) && !(p.dalT > 0); }
  function git(p, x, z, hiz, dur) {
    var dx = x - p.pos.x, dz = z - p.pos.z, d = Math.sqrt(dx * dx + dz * dz), du = dur || .25;
    if (du >= .25 && p.yerde && d < du + .7) { p.istek.set(0, 0, 0); return; }
    p.yerde = d < du && du >= .25;
    if (d < du) { p.istek.set(0, 0, 0); return; }
    var k = Math.min(1, d / 1.4) * hiz; p.istek.set(dx / d * k, 0, dz / d * k);
  }
  function topaBak(p) { p.yonHedef = Math.atan2(top.pos.x - p.pos.x, top.pos.z - p.pos.z); }
  function gerideCarpan() { var f = S.skor[1] - S.skor[0]; return (f >= 2 ? .9 : f <= -3 ? 1.1 : 1) * (1 + .1 * etki); } // görünmez el iki yönlü
  function sutAra() { var f = S.skor[1] - S.skor[0]; return (1 - .35 * etki) * (f >= 2 ? K.sutArasi + 4 : f <= -3 ? Math.max(9, K.sutArasi * .55) : K.sutArasi); }
  function rakipHiz() { return K.hiz.rakip * gerideCarpan(); }
  function kanattaMi(p) { var gx = p.takim === 0 ? O.HL : -O.HL; return Math.abs(gx - p.pos.x) < 6.5 && Math.abs(p.pos.z) > 3.6; }
  function yandanMi(p) { return p.takim === 0 && p.pos.x > O.HL - 9 && Math.abs(p.pos.z) > 2.4; }
  function ortaHedefi(p) {
    var tk = p.takim === 0 ? MAC.biz : MAC.onlar, gx = p.takim === 0 ? O.HL : -O.HL, best = null, bs = -1e9;
    for (var i = 0; i < tk.length; i++) {
      var h = tk[i]; if (h === p || h.kaleci || !ayakta(h)) continue;
      var kx = Math.abs(gx - h.pos.x); if (kx > 9 || Math.abs(h.pos.z) > 4.5) continue;
      var s = -Math.abs(kx - 4.5) - Math.abs(h.pos.z) * .5 + (h.kim === 'feza' ? 4 : h.kim === 'piril' ? 2 : 0);
      if (s > bs) { bs = s; best = h; }
    }
    return best;
  }
  function pasHedefi(p, gx, gz) {
    var tk = p.takim === 0 ? MAC.biz : MAC.onlar, rak = p.takim === 0 ? MAC.onlar : MAC.biz, yon = p.takim === 0 ? 1 : -1;
    var best = null, bs = -1e9, gl = Math.sqrt((gx || 0) * (gx || 0) + (gz || 0) * (gz || 0));
    for (var i = 0; i < tk.length; i++) {
      var h = tk[i]; if (h === p || h.kaleci || !ayakta(h)) continue;
      var d = d2(h.pos.x, h.pos.z, p.pos.x, p.pos.z), acik = 5, j, dd;
      for (j = 0; j < rak.length; j++) { dd = d2(rak[j].pos.x, rak[j].pos.z, h.pos.x, h.pos.z); if (dd < acik) acik = dd; }
      var s = acik + (h.pos.x - p.pos.x) * yon * .35 + Math.min(hatAcikMi(p.pos.x, p.pos.z, h.pos.x, h.pos.z, rak), 3) * .9 - Math.abs(d - 6.5) * .25;
      if (p.takim === 0) {
        if (h.kim === 'feza') s += 5;
        if (gl > .3 && d > .5) s += ((h.pos.x - p.pos.x) * gx + (h.pos.z - p.pos.z) * gz) / (d * gl) * 6; // çocuğun gösterdiği yön
        if (h.pos.x < p.pos.x - 3) s -= 2.5;
      }
      if (d < 2.2) s -= 4;
      if (s > bs) { bs = s; best = h; }
    }
    return best;
  }
  function pasAt(p, h) { MAC.pas(p, h, { lob: hatAcikMi(p.pos.x, p.pos.z, h.pos.x, h.pos.z, p.takim === 0 ? MAC.onlar : MAC.biz) < (p.takim ? .9 + .8 * Math.max(0, etki) : .9) || (p.takim === 1 && Math.random() < huy().lob) }); }

  // ---------- kovalayan seçimi (takım başına bir kişi) ----------
  var kov = [null, null], kovT = [0, 0];
  function kovSec(t, dt) {
    kovT[t] -= dt;
    var s = top.sahip;
    if ((s && (s.takim === t || s.kaleci)) || (top.pasHedef && top.pasHedef.takim === t && top.pasT > 0) || S.baslamaBekle > 0) { kov[t] = null; return; }
    var x = top.pos.x + top.vel.x * .3, z = top.pos.z + top.vel.z * .3, liste = t ? MAC.onlar : MAC.biz, c = MAC.kontrol;
    if (t === 0 && c && !c.kaleci) { // çocuk topa yakınsa iş onundur
      var cd = d2(c.pos.x, c.pos.z, x, z), yakin = enYakini(liste, x, z, c), yd = enD;
      if (cd < 4.5 || cd < yd + 1.5) { kov[0] = c; return; }
      if (kov[0] === c) { kov[0] = yakin; kovT[0] = .8; }
    }
    var a = enYakini(liste, x, z, t === 0 ? c : null, ayakta), ad = enD, k = kov[t];
    if (!k || k.kaleci || !ayakta(k) || k === c) { kov[t] = a; kovT[t] = .8; return; }
    if (a && a !== k && !(k.kapG > 0) && kovT[t] <= 0 && ad < d2(k.pos.x, k.pos.z, x, z) - 1) { kov[t] = a; kovT[t] = .8; }
  }

  // ---------- takım arkadaşları ----------
  function bizAI(p, dt) {
    var hiz = K.hiz.dost, s = top.sahip, bx = top.pos.x, bz = top.pos.z, c = MAC.kontrol, feza = MAC.biz[0];
    if (s === p) { // topu arkadaş aldı: en çok 1,2 sn içinde Feza'ya ya da kaleye
      p.zT = (p.zT || 0) + dt;
      git(p, O.HL - 4, bz * .6, K.hiz.dostTop, .3);
      if (p.zT > .45) {
        var f = p === feza ? pasHedefi(p) : feza, fd = d2(f.pos.x, f.pos.z, p.pos.x, p.pos.z);
        var acik = hatAcikMi(p.pos.x, p.pos.z, f.pos.x, f.pos.z, MAC.onlar) > 1;
        if (fd > 2.2 && (acik || p.zT > 1.1)) { p.zT = 0; pasAt(p, f); }
        else if (p.pos.x > O.HL - 6 && p.zT > .8) { p.zT = 0; MAC.sut(p, .6, {}); }
        else if (p.zT > 1.2) { p.zT = 0; var h = pasHedefi(p); if (h) pasAt(p, h); }
      }
      return;
    }
    p.zT = 0;
    if (top.pasHedef === p && !s) { git(p, bx + top.vel.x * .35, bz + top.vel.z * .35, hiz, .05); return; }
    if (kov[0] === p) {
      if (s && s.takim === 1) {
        git(p, bx + s.vel.x * .3 - .3, bz + s.vel.z * .3, hiz * .85, .45);
        p.baskiT = d2(p.pos.x, p.pos.z, bx, bz) < 1.15 ? (p.baskiT || 0) + dt : 0;
        if (p.baskiT > .7 && p.kapBekle <= 0 && !(s.koruma > 0) && Math.random() < K.dostKap * dt) { p.baskiT = 0; MAC.kap(p, s); }
      } else git(p, bx + top.vel.x * .3, bz + top.vel.z * .3, hiz * .9, .05);
      return;
    }
    // Pırıl havadan gelen topa süzülür (ara sıra)
    if (p.kim === 'piril' && !s && top.pos.y > .9 && top.pos.y < 2.1 && bx > O.HL - 9 && !top.orta && top.sonVuran && top.sonVuran.takim === 0 &&
        S.oyunT > (S.kafaT || 0) && MAC.kafaVur && d2(p.pos.x, p.pos.z, bx, bz) < .9) { MAC.kafaVur(p); return; }
    var hx, hz, m = s && s.takim === 0 ? s : null, yan;
    if (m && !m.kaleci) { // üçgen: önde çaprazda, yanda, arkada
      yan = m.pos.z > .8 ? -1 : m.pos.z < -.8 ? 1 : (p.ev[1] < 0 ? -1 : 1);
      if (kanattaMi(m) && p.rol !== 'defans') {
        yan = m.pos.z > 0 ? 1 : -1;
        if (p.kim === 'feza') { hx = O.HL - 4.2; hz = yan * .4; } else if (p.rol === 'kanat') { hx = O.HL - 3.2; hz = -yan * 2.8; } else { hx = O.HL - 7.5; hz = -yan * .8; }
      } else if (p.kim === 'feza') { hx = m.pos.x + 4.5; hz = yan * 2.2; }
      else if (p.rol === 'kanat') { hx = m.pos.x + (m === feza ? 4.5 : 1.5); hz = m === feza ? yan * 3.4 : -yan * 5; }
      else if (p.rol === 'orta') { hx = m.pos.x + .5; hz = m.pos.z + (m === feza ? -yan : yan) * 4.8; if (Math.abs(hz) > O.HW - 1.2) { hz = m.pos.z - (m.pos.z > 0 ? 1 : -1) * 5.5; hx = m.pos.x - 2.5; } }
      else { hx = m.pos.x - 5; hz = m.pos.z * .4; }
      hx = Math.min(hx, O.HL - 3);
      // boşa çık: en yakın rakipten biraz uzağa
      var r = enYakini(MAC.onlar, hx, hz); if (r && enD < 2.2) { hz += (hz >= r.pos.z ? 1 : -1) * (2.2 - enD); }
      // çocuğun kaleye giden yolunu kapatma
      if (hx > m.pos.x - 1 && hx < m.pos.x + 7 && Math.abs(hz - m.pos.z) < 2) hz = m.pos.z + (hz >= m.pos.z ? 2.4 : -2.4);
    } else {
      hx = p.ev[0] * .8 + bx * .55; hz = p.ev[1] * .9 + bz * .25;
      if (p.rol === 'defans') { hx = kis(bx - 5.5, -O.HL + 2.6, 2); hz = bz * .5; }
      else if (bx > 2) hx = Math.max(hx, bx - (p.rol === 'orta' ? 6.5 : 5));
      if (s && s.kaleci && s.takim === 0) { hx = p.kim === 'feza' ? -O.HL + 7.5 : p.rol === 'kanat' ? -O.HL + 8 : p.rol === 'orta' ? -O.HL + 5.5 : -O.HL + 4; hz = p.kim === 'feza' ? 1.5 : p.rol === 'kanat' ? 5.2 : p.rol === 'orta' ? -4.8 : 4; }
    }
    git(p, kis(hx, -O.HL + 2, O.HL - 2.4), kis(kis(hz, bz - 5, bz + 5), -O.HW + 1.3, O.HW - 3), hiz * .9, .5); // ön kenarda kadraj dışına taşma yok
    if (p.istek.x === 0 && p.istek.z === 0) topaBak(p);
    if (m && c === m && !p.ozelAnim && (p.elT || 0) <= 0 && Math.random() < .35 * dt) { enYakini(MAC.onlar, p.pos.x, p.pos.z); if (enD > 2.5) { p.elT = 3; MAC.ozel(p, 'el_kaldir', .9); } }
  }

  // ---------- rakipler ----------
  function cocukUzak(p, h) { // pas çocuğun ayağının dibinden geçmesin
    tek_[0] = MAC.kontrol; return !tek_[0] || (hatAcikMi(p.pos.x, p.pos.z, h.pos.x, h.pos.z, tek_) > 1.7 && d2(h.pos.x, h.pos.z, tek_[0].pos.x, tek_[0].pos.z) > 2.6);
  }
  var tek_ = [null];
  function pasGuvenli(p, h) { // canlı rakip topu körlemesine atmaz
    enYakini(MAC.biz, h.pos.x, h.pos.z); return enD > 1.6 + etki * .8 && hatAcikMi(p.pos.x, p.pos.z, h.pos.x, h.pos.z, MAC.biz) > .7 + .4 * etki;
  }
  function rakipTopla(p, dt) {
    var hy = huy(), hz = K.hiz.rakipTop * gerideCarpan(), yak = enYakini(MAC.biz, p.pos.x, p.pos.z), yd = enD;
    if (p.sutHz > 0) { // şut hazırlığı: belli eder, bu sırada top kapılabilir
      p.sutHz -= dt; p.istek.set(-.5, 0, 0); p.yonHedef = Math.atan2(-O.HL - p.pos.x, -p.pos.z);
      if (p.sutHz <= 0) { S.rakipSutT = S.oyunT + sutAra(); MAC.sut(p, hy.sutGuc, {}); }
      return;
    }
    var sutHazir = S.oyunT > (S.rakipSutT || 0) && S.oyunT > 6, mes = Math.sqrt((p.pos.x + O.HL) * (p.pos.x + O.HL) + p.pos.z * p.pos.z);
    var onde = yak && yak.pos.x < p.pos.x + .3, hedefZ = kis(p.pos.z * .6 + Math.sin(S.oyunT * .7 + p.ev[1]) * 2.2, -O.HW + 2, O.HW - 2);
    if (yak && yd < 2.6 && onde) hedefZ = p.pos.z + (yak.pos.z > p.pos.z ? -3 : 3);
    var hx = -O.HL + 4; if (!sutHazir && p.pos.x < -O.HL + 7) { hx = p.pos.x + 1.5; hedefZ = p.pos.z > 0 ? -3.5 : 3.5; } // ceza sahasında dolanır, kaleye yığılmaz
    git(p, hx, kis(hedefZ, -O.HW + 1.2, O.HW - 1.2), hz * (hy.kayar ? .97 : 1), .1);
    p.kararT = (p.kararT || 0) - dt; if (p.kararT > 0) return;
    p.kararT = rnd(.3, .55);
    var baski = yak && yd < 2.4;
    if (sutHazir && kanattaMi(p) && Math.random() < hy.orta) { var oh = ortaHedefi(p); if (oh) { S.rakipSutT = S.oyunT + sutAra(); MAC.orta(p, oh); return; } }
    if (sutHazir && mes < 9.5 && Math.abs(p.pos.z) < 5.5 && Math.random() < (mes < 7 ? .85 : .45)) {
      p.sutHz = hy.hazirlik; if (hy.hazirlik > .4) MAC.ozel(p, 'hazirlan', hy.hazirlik); else if (hy.hoplar) MAC.ozel(p, 'zipla', hy.hazirlik); return;
    }
    if (Math.random() < (baski ? .75 : .12) * hy.pasSik) { var h = pasHedefi(p); if (h && (baski || h.pos.x < p.pos.x + 1) && cocukUzak(p, h) && (Math.random() > (etki - .15) * 1.2 || pasGuvenli(p, h))) { pasAt(p, h); return; } }
    if (p.pos.x > -O.HL + 9 && (MAC.kontrol && d2(p.pos.x, p.pos.z, MAC.kontrol.pos.x, MAC.kontrol.pos.z) > 5) && Math.random() < .035 * (1 - Math.min(1, Math.max(0, etki))) && TOP.vur) { TOP.vur(p, Math.sin(p.yon) * 4.2, .6, Math.cos(p.yon) * 4.2, 'pas', .2); p.vurusBekle = .8; } // sevimli sakarlık: top ayağından kaçar
  }
  function yonAci(p) { // çocuğun gitmek istediği yön; durduysa null
    if (p === MAC.kontrol && Math.hypot(girdi.x, girdi.z) > .25) return Math.atan2(girdi.x, girdi.z);
    if (p !== MAC.kontrol && Math.hypot(p.vel.x, p.vel.z) > 1) return Math.atan2(p.vel.x, p.vel.z);
    return null;
  }
  function belirtiBasla(p, s) {
    p.kapG = K.belirti; p.kapHedef = s; p.kapYon = yonAci(s); p.kapKac = false;
    if (huy().kayar) MAC.ozel(p, 'hazirlan', .3); else MAC.ozel(p, 'kap', K.belirti + .1);
    MAC.emit('kapGeliyor', { kim: p.kim, kimden: s.kim });
  }
  function belirtiYurut(p, dt) {
    var h = p.kapHedef, once = p.kapG; p.kapG -= dt;
    var d = d2(p.pos.x, p.pos.z, top.pos.x, top.pos.z);
    if (top.sahip !== h) { // pasla kurtuldu
      p.kapG = 0; p.kapBekle = 1.4;
      if (!top.sahip && top.sonVuran === h && S.sonVurusTur === 'pas' && d < 2.6) { MAC.calim(h, 'bacak', p); say('calim_pas'); }
      return;
    }
    var y = yonAci(h);
    if (!p.kapKac && y != null && K.belirti - p.kapG > .2) {
      if (p.kapYon == null) p.kapKac = K.belirti - p.kapG > .15; // duruyordu, tam zamanında kaçtı
      else { var f = Math.abs(y - p.kapYon) % (2 * Math.PI); if (f > Math.PI) f = 2 * Math.PI - f; if (f * 57.3 >= K.calimAci) p.kapKac = true; }
    }
    var ux = top.pos.x - p.pos.x, uz = top.pos.z - p.pos.z, hiz = rakipHiz() * (d > 1.6 ? 1.25 : .9);
    if (huy().kayar && p.kapG < .32) { if (once >= .32) MAC.ozel(p, 'kay', .9); hiz = rakipHiz() * 1.7; }
    if (!(huy().kayar && p.kapG < .32)) { ux += p.pos.x < top.pos.x ? -1 : 1; uz -= .45; d = Math.sqrt(ux * ux + uz * uz) || .01; hiz *= Math.min(1, d / .5); } // yanına sokulur
    if (d > .15) p.istek.set(ux / d * hiz, 0, uz / d * hiz); else p.istek.set(0, 0, 0);
    if (p.kapG > 0) return; d = d2(p.pos.x, p.pos.z, top.pos.x, top.pos.z);
    p.kapBekle = K.kapAra || 1.2;
    if (p.kapKac && d < 2.6) { MAC.calim(h, Math.random() < .6 ? 'don' : 'bacak', p); say('calim_yon'); }
    else if (d < 1.6 && !(h.koruma > 0)) { MAC.kap(p, h); say('kapti'); }
    else say('kap_kacti');
    if (huy().kayar && top.sahip !== p && !(p.oturT > 0)) p.yerT = .6; // penguen kayınca yerde kalır: boşluk doğar
  }
  function say(ad) { SAY[ad] = (SAY[ad] || 0) + 1; }
  function onlarAI(p, dt) {
    var hiz = rakipHiz(), bx = top.pos.x, bz = top.pos.z, s = top.sahip, i = p.ev[1] < 0 ? -1 : 1, hy = huy();
    if (p.yerT > 0) { p.yerT -= dt; p.istek.set(0, 0, 0); if (p.yerT <= 0) MAC.ozel(p, 'kalk', .35); return; }
    if (p.dalT > 0) { p.dalT -= dt; p.istek.set(0, 0, 0); if (p.dalT <= 0 && p.k && p.k.duygu) p.k.duygu('normal'); return; }
    if (s === p) { p.kapG = 0; rakipTopla(p, dt); return; }
    p.sutHz = 0;
    if (p.kapG > 0) { belirtiYurut(p, dt); return; }
    if (top.pasHedef === p && !s) { git(p, bx + top.vel.x * .3, bz + top.vel.z * .3, hiz, .05); return; }
    if (S.baslamaBekle > 0) { git(p, Math.max(p.ev[0], 3.4), p.ev[1], hiz * .6, .3); return; }
    if (kov[1] === p) {
      var bizde = s && s.takim === 0, d = d2(p.pos.x, p.pos.z, bx, bz);
      if (!bizde) { git(p, bx + top.vel.x * .3, bz + top.vel.z * .3, hiz, .05); return; }
      if (s.koruma > (S.skor[0] - S.skor[1] >= 3 ? .8 : .5)) { git(p, bx + (p.pos.x < bx - .4 ? -1.9 : 1.9), bz - .7, hiz * .85, .3); topaBak(p); return; } // yeni alana saygı: önünde bekler
      var onde = p.pos.z > bz + .5; // kameranın önünden değil, yandan/arkadan yaklaşır: Feza ve top örtülmesin
      git(p, bx + kis(s.vel.x, 0, 5) * .35 + (p.pos.x < bx - .4 ? -1 : 1) * (onde ? 1.5 : .8), bz + s.vel.z * .3 - (onde ? .9 : .4), hiz, .2);
      if (d < (hy.kayar ? 2.7 : 1.9) && p.kapBekle <= 0 && !p.ozelAnim && !(onde && d > .9) && !ogreniyor()) belirtiBasla(p, s);
      return;
    }
    // ayı bazen kelebeğe dalar
    if (S.rakip === 'ayi' && S.oyunT > (S.dalSaat || 0)) {
      if (S.dalSaat) { p.dalT = 2.4; MAC.ozel(p, 'dur', 2.4); if (p.k && p.k.duygu) p.k.duygu('saskin'); if (p.k && p.k.bakis) { try { p.k.bakis(p.pos.x + 1.5, 2.6, p.pos.z + 2); } catch (e) { } } say('daldi'); }
      S.dalSaat = S.oyunT + rnd(20, 40);
    }
    var hx = p.ev[0] * .8 + bx * .5, hz = p.ev[1] * .9 + bz * .25;
    if (s && s.takim === 1 && !s.kaleci) {
      if (hy.dizili && p.rol !== 'defans') { var n = p.rol === 'forvet' ? 1 : p.rol === 'kanat' ? -1 : 2; hx = s.pos.x - n * 3.4; hz = s.pos.z + (s.pos.z > 0 ? -1 : 1) * Math.abs(n) * 1.7; } // penguenler sıra sıra
      else if (p.rol === 'forvet') { hx = s.pos.x - 4.5; hz = s.pos.z > 0 ? -1.6 : 1.6; }
      else if (p.rol === 'kanat') { hx = s.pos.x - 2.5; hz = s.pos.z > 0 ? -5 : 5; }
      else if (p.rol === 'orta') { hx = s.pos.x + 3; hz = s.pos.z + (s.pos.z > 0 ? -4 : 4); }
      hx = Math.max(hx, -O.HL + 3.2);
    } else if (s && s.takim === 0) { // savunma: yol açık, alan kapalı
      if (p.rol === 'defans') { hx = Math.min(O.HL - 2.4, bx + 4.6); hz = bz * .5 + (bz > 0 ? -.8 : .8); }
      else if (p.rol === 'orta') { hx = bx + 3; hz = bz + (bz > 0 ? -4 : 4); }
      else if (p.rol === 'kanat') { hx = bx - 1; hz = bz > 0 ? -4.5 : 4.5; }
      else { hx = Math.min(bx - 3.5, 3); hz = i * 2; }
    }
    if (s && s.kaleci && s.takim === 1) { // kendi kalecisi topu tuttu: hızlı karşı atak için açıl
      hx = p.rol === 'forvet' ? -1.5 : p.rol === 'kanat' ? 2.5 : p.rol === 'orta' ? 4.5 : 8; hz = p.rol === 'forvet' ? -i * 2 : p.rol === 'kanat' ? i * 5.5 : p.rol === 'orta' ? (p.ev[1] < 0 ? -5 : 5) : 0;
    } else if (p.rol === 'defans' && !(s && s.takim === 0)) hx = kis(O.HL - 4.5 - (O.HL - bx) * .3, -1, O.HL - 3);
    git(p, kis(hx, -O.HL + 2.6, O.HL - 2.2), kis(hz, -O.HW + 1.1, O.HW - 1.1), hiz * .85, .5);
    if (p.istek.x === 0 && p.istek.z === 0) topaBak(p);
  }

  // ---------- aralık: küme olmasın ----------
  function ayrik(p) {
    if (p === kov[p.takim] || p === top.sahip || p === top.pasHedef || p.kapG > 0 || p.ucanSon > 0 || !ayakta(p) || (top.orta && top.orta.hedef === p)) return;
    var halka = p.takim ? K.halkaRakip : K.halkaDost, dx = p.pos.x - top.pos.x, dz = p.pos.z - top.pos.z, d = Math.sqrt(dx * dx + dz * dz) || .01, ix = 0, iz = 0, k;
    if (d < halka) {
      k = (halka - d) / halka * 14; var th = Math.sqrt(top.vel.x * top.vel.x + top.vel.z * top.vel.z);
      if (th > 2 && (dx * top.vel.x + dz * top.vel.z) > .3 * d * th) { // top üstüne geliyor: geri kaçmak yetmez, yana açılır
        var yn = dx * -top.vel.z + dz * top.vel.x >= 0 ? 1 : -1; if (Math.abs(p.pos.z) > O.HW - 1.5) yn = (p.pos.z > 0 ? -1 : 1) * (top.vel.x >= 0 ? 1 : -1);
        ix += -top.vel.z / th * yn * k * 1.2; iz += top.vel.x / th * yn * k * 1.2;
      }
      ix += dx / d * k; iz += dz / d * k; if (Math.abs(p.pos.z) > O.HW - 1.3) ix += (dx >= 0 ? 1 : -1) * k * .7; }
    var tk = p.takim ? MAC.onlar : MAC.biz;
    for (var i = 0; i < tk.length; i++) {
      var o = tk[i]; if (o === p || o.kaleci) continue;
      dx = p.pos.x - o.pos.x; dz = p.pos.z - o.pos.z; d = Math.sqrt(dx * dx + dz * dz) || .01;
      if (d < K.aralik) { k = (K.aralik - d) / K.aralik * 5; ix += dx / d * k; iz += dz / d * k; }
      if (Math.abs(dx) < 1.6 && Math.abs(dz) < 4.5) ix += (dx > 0 || (dx === 0 && p.no > o.no) ? 1 : -1) * (1.6 - Math.abs(dx)) * 1.6; // ekranda arka arkaya dizilmesinler
    }
    tk = p.takim ? MAC.biz : MAC.onlar; // karşı takımla üst üste binme: iki yüz de görünsün
    for (i = 0; i < tk.length; i++) {
      o = tk[i]; if (o.kaleci) continue; dx = p.pos.x - o.pos.x; dz = p.pos.z - o.pos.z; d = Math.sqrt(dx * dx + dz * dz) || .01;
      if (d < 1.9) { k = (1.9 - d) / 1.9 * 6; ix += dx / d * k; iz += dz / d * k; }
    }
    if (ix * ix + iz * iz < .2) return;
    var x = p.istek.x + ix, z = p.istek.z + iz, h = Math.sqrt(x * x + z * z), en = p.takim ? rakipHiz() : K.hiz.dost;
    if (h > en) { x *= en / h; z *= en / h; }
    p.istek.set(x, 0, z); p.yerde = false;
  }

  function guncelle(dt) {
    uyum(dt); kendiVur(dt); // çok öndeysek ya da ustaysak rakip topu biraz daha iyi saklar
    kovSec(0, dt); kovSec(1, dt);
    var oy = MAC.oy, i, p;
    for (i = 0; i < oy.length; i++) {
      p = oy[i]; if (p.kaleci) continue;
      if (p.oturT > 0) { p.kapG = 0; p.istek.set(0, 0, 0); continue; }
      if (p === MAC.kontrol) { p.zT = 0; continue; }
      if (p.takim === 0) bizAI(p, dt); else onlarAI(p, dt);
      ayrik(p);
    }
  }
  function sifirla() {
    kov[0] = kov[1] = null; S.dalSaat = 0;
    for (var i = 0; i < MAC.oy.length; i++) { var p = MAC.oy[i]; p.kapG = p.yerT = p.dalT = p.sutHz = p.oturT = p.zT = p.baskiT = 0; }
  }

  // ---------- kendi kendine oynayan (deneme) ----------
  var o_ = { karar: 0, tut: 0, cT: 0, cA: 0, cS: false, cP: false, sap: 0, dal: false };
  function yonVer(g, x, z, k) { var l = Math.hypot(x, z) || 1; g.x = x / l * k; g.z = z / l * k; }
  function oto(g, tur) {
    if (typeof g === 'string') { tur = g; g = null; }
    g = g || girdi; var c = MAC.kontrol, DT = MAC.DT || 1 / 60; g.x = g.z = 0; g.pas = g.sut = false; if (!c) return;
    o_.karar -= DT;
    if (OTOTUR === 'yok') return;
    if (OTOTUR === 'sut') { o_.cT -= DT; if (o_.cT <= 0) o_.cT = rnd(.4, 1); g.sut = o_.cT < .2; return; } // yalnız ŞUT'a basan
    if (OTOTUR === 'surukle') { // yalnız sürükleyen: çoğunlukla topa/kaleye, arada rastgele
      o_.cT -= DT; if (o_.cT <= 0) { o_.cT = rnd(.6, 1.5); o_.cA = rnd(0, Math.PI * 2); o_.cS = Math.random() < .35; }
      if (o_.cS) { g.x = Math.cos(o_.cA); g.z = Math.sin(o_.cA); } else if (top.sahip === c) yonVer(g, O.HL - 2 - c.pos.x, -c.pos.z * .6, 1); else yonVer(g, top.pos.x - c.pos.x, top.pos.z - c.pos.z, 1);
      return;
    }
    if (tur === 'cocuk' || (!tur && MAC.OTO_COCUK)) { // 5 yaş: rastgele yön, sık ŞUT, seyrek PAS
      o_.cT -= DT;
      if (o_.cT <= 0) { o_.cT = rnd(.6, 1.5); o_.cA = rnd(0, Math.PI * 2); o_.cS = Math.random() < .5; o_.cP = Math.random() < .15; }
      g.x = Math.cos(o_.cA); g.z = Math.sin(o_.cA); g.sut = o_.cS && o_.cT > .3; g.pas = o_.cP && o_.cT > .5; return;
    }
    var r = enYakini(MAC.onlar, c.pos.x, c.pos.z), rd = enD;
    if (top.sahip === c) {
      var hz = c.pos.z * .5; if (r && rd < 2.4 && r.pos.x > c.pos.x - .5) hz = c.pos.z + (r.pos.z > c.pos.z ? -5 : 5);
      yonVer(g, O.HL - 3.5 - c.pos.x, hz - c.pos.z, 1);
      if (o_.tut > 0) { o_.tut -= DT; g.sut = o_.tut > 0; }
      else if (o_.karar <= 0) {
        o_.karar = .35;
        if (S.yildizHazir && c.pos.x > -2) { o_.tut = .1; g.sut = true; }
        else if (c.pos.x > O.HL - 8 && Math.random() < .4) { o_.tut = rnd(.1, .65); g.sut = true; }
        else if (r && rd < 2 && Math.random() < .35) g.pas = true;
        else if (c.kim !== 'feza' && Math.random() < .25) g.pas = true;
      }
    } else {
      if (o_.karar <= 0) { o_.karar = .4; o_.dal = Math.random() < .2; o_.sap = rnd(-.6, .6); }
      if (o_.dal) yonVer(g, Math.cos(o_.sap * 5), Math.sin(o_.sap * 5), .5);
      else yonVer(g, top.pos.x + top.vel.x * .3 - c.pos.x + o_.sap, top.pos.z + top.vel.z * .3 - c.pos.z - o_.sap, .9);
      if (top.sahip && top.sahip.takim === 1 && d2(c.pos.x, c.pos.z, top.pos.x, top.pos.z) < 2.2 && Math.random() < .03) g.pas = true;
    }
  }
  window.ZEKA = { KURAL: K, HUY: HUY, guncelle: guncelle, sifirla: sifirla, pasHedefi: pasHedefi, oto: oto, ortaHedefi: ortaHedefi, kanattaMi: kanattaMi, yandanMi: yandanMi, kovalayan: function (t) { return kov[t]; } };
})();
