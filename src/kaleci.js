/* Feza Futbol — kaleci.js (sahibi: ZEKA) — kaleci davranışı ve şutun sonucu (kurtarış/gol/dışarı/direk). Global: KALECI
   Sonuca tek yerde karar verilir (karar); burada oynanan hareket o sonucu inandırıcı gösterir. */
(function () {
  'use strict';
  var MAC = window.MAC, S = MAC.S, top = MAC.top, O = MAC.olcu, SAY = MAC.SAY, K = MAC.kural = MAC.kural || {};
  var rnd = MAC.rnd, kis = MAC.kis, d2 = MAC.d2;
  function say(ad) { SAY[ad] = (SAY[ad] || 0) + 1; }
  function git(p, x, z, hiz, dur) {
    var dx = x - p.pos.x, dz = z - p.pos.z, d = Math.sqrt(dx * dx + dz * dz);
    if (d < dur) { p.istek.set(0, 0, 0); return; }
    var k = Math.min(1, d / .9) * hiz; p.istek.set(dx / d * k, 0, dz / d * k);
  }
  function yakinRakip(p, x, z) { // kaleciye göre karşı takımın topa en yakını
    var l = p.takim === 0 ? MAC.onlar : MAC.biz, b = 99;
    for (var i = 0; i < l.length; i++) if (!l[i].kaleci) b = Math.min(b, d2(l[i].pos.x, l[i].pos.z, x, z));
    return b;
  }

  function yakinBiz(a) { var b = 99; for (var i = 0; i < 4; i++) b = Math.min(b, d2(MAC.biz[i].pos.x, MAC.biz[i].pos.z, a.pos.x, a.pos.z)); return b; }

  // ---------- şutun sonucu ----------
  var sonBizT = -99;
  function kurtarmaPayi(b) { // bizim şut: kurtarılma payı (§3.5)
    if (sonBizT > S.oyunT) sonBizT = -99;
    var p = b.p, k = K.kurtarma + .06 * (K.etki || 0), ek = 0, i;
    for (i = 0; i < MAC.onlar.length; i++) { var r = MAC.onlar[i]; if (!r.kaleci && r.pos.x > p.pos.x - .4 && d2(r.pos.x, r.pos.z, p.pos.x, p.pos.z) < 2) { ek += .07; break; } }
    if (Math.abs(p.pos.z) > O.KE * .5 && Math.abs(p.pos.z) > (O.HL - p.pos.x) * .9) ek += .08;
    k += Math.min(K.kurtarmaEk, ek);
    var uzak = kis((b.mes - 6) * K.uzakCeza, 0, .3); k += uzak; // yakın şut hep değerli: "yaklaş, gol olur"
    var yagmur = S.oyunT - sonBizT < 9 && b.mes > 5 ? .2 : 0; k += yagmur; sonBizT = S.oyunT; // art arda uzaktan şut: kaleci hazır; yaklaşmak ya da pas daha iyi
    if ((b.gelisine && b.mes < 7) || b.pasSonrasi || b.tur === 'kafa' || b.tur === 'ucanKafa' || b.kafa) k -= K.pasIndirim;
    if (b.guc >= .8) k -= K.gucIndirim;
    var bas = S.skor[0] === 0 ? 7 : 23; // görünmez el: gol gecikirse kaleci gevşer (ilk gol daha erken gelsin)
    if (S.golsuz > bas) k -= K.elPayi * (1 - uzak * (S.skor[0] === 0 ? 1.5 : 2.8)) * (S.skor[0] - S.skor[1] < 2 ? 1 : .6) * (1 + Math.floor((S.golsuz - bas) / 5));
    var f = S.skor[0] - S.skor[1], cok = K.kurtarmaEnCok + uzak * .5 + yagmur * .4 + .06 * (K.etki || 0); // önde açıldıkça kaleci coşar: maç hep maç kalsın
    if (f >= 1) k += f === 1 ? .09 : f === 2 ? .12 : .16 + (f - 3) * .08;
    if (f >= 3) cok += Math.min(.24, (f - 2) * .08);
    return kis(k, K.kurtarmaEnAz, Math.min(.97, cok));
  }
  var GOL_BICIM = { ayi: ['ters', 'yuvarlan', 'eldiven', 'bacak'], penguen: ['ters', 'bacak', 'yuvarlan', 'eldiven'], tavsan: ['ustunden', 'ters', 'eldiven', 'bacak'] };
  var bicimSay = 0;
  // b: {p, guc, tur:'sut'|'yildiz'|'kafa'|'ucanKafa', mes, gelisine, pasSonrasi} → atış kaydı (oyun t ve gecen'i doldurur)
  function karar(b) {
    var p = b.p, biz = p.takim === 0, kale = biz ? 1 : 0, kal = MAC.kaleciOf(kale), kn = O.KE / 2 - .55, r = Math.random(), sonuc, z, y, bicim = 'uzan';
    if (biz) {
      if (b.tur === 'yildiz' || b.yildiz) sonuc = r < (b.mes < 10 ? K.yildizGol : .65) ? 'gol' : 'kurtar';
      else {
        var iska = K.iska * (b.mes > 9 ? 1.2 : .6);
        if (r < iska) sonuc = 'iska'; else if (r < iska + .02 && (S.direkSay || 0) < 2) sonuc = 'direk';
        else sonuc = Math.random() < kurtarmaPayi(b) ? 'kurtar' : 'gol';
      }
    } else {
      var gol = S.skor[0] - S.skor[1] >= 3 ? K.rakipGolFark : K.rakipGol; gol += .08 * (K.etki || 0);
      if (S.skor[1] - S.skor[0] >= 3) gol = 0; // fark dörde çıkmaz: Bilbo kurtarır
      sonuc = r < gol ? 'gol' : r < gol + K.rakipIska ? 'iska' : 'kurtar';
    }
    var yan = kal.pos.z > .25 ? -1 : kal.pos.z < -.25 ? 1 : Math.random() < .5 ? -1 : 1;
    z = yan * rnd(kn - .45, kn); y = rnd(.4, O.KY * .62);
    if (sonuc === 'kurtar') { z = yan * rnd(.5, kn - .3); y = rnd(.4, 1.5); bicim = Math.random() < (biz ? (b.mes > 8 ? .12 : .28) : .35) ? 'cel' : 'tut'; }
    else if (sonuc === 'iska') { if (Math.random() < .6) z = yan * (O.KE / 2 + rnd(.55, 1.1)); else y = O.KY + rnd(.55, .9); }
    else if (sonuc === 'direk') { z = yan * O.KE / 2; y = rnd(.6, 1.5); S.direkSay = (S.direkSay || 0) + 1; }
    else if (biz) {
      var l = GOL_BICIM[S.rakip] || GOL_BICIM.penguen; bicim = l[bicimSay++ % l.length];
      if (bicim === 'bacak') { z = kis(kal.pos.z + rnd(-.3, .3), -kn, kn); y = O.R + .05; }
      if (bicim === 'ustunden') { z = kis(kal.pos.z + yan * .3, -kn, kn); y = O.R + .15; }
    }
    if (biz) say('sonuc_' + sonuc); else say('rsonuc_' + sonuc);
    S.kurtarKarar = S.kurtarKarar || [0, 0]; if (sonuc === 'kurtar') S.kurtarKarar[kale]++;
    kal.dalis = null;
    return { kale: kale, sonuc: sonuc, z: z, y: y, kurtar: sonuc === 'kurtar', yanlis: bicim === 'ters', gec: 0, bicim: bicim, yildiz: b.tur === 'yildiz' || !!b.yildiz, direk: sonuc === 'direk', t: 0, gecen: 0 };
  }

  // ---------- atlayış ----------
  function sure(p, ad, y) { var s = 0; try { s = p.k && p.k.sure ? p.k.sure(ad) : 0; } catch (e) { } return s > .2 ? s : y; }
  var YON;
  function atla(p, a) {
    var ys = a.z > p.pos.z ? 1 : -1, kn = O.KE / 2 - .3, z = kis(a.z, -kn, kn), uz = Math.abs(z - p.pos.z), yuk = kis((a.y - .3) / 1.4, 0, 1), ad = 'kaleci_atla', sn, hiz = 9;
    YON = p.takim === 0 ? -1 : 1;
    switch (a.bicim) {
      case 'ters': ys = -ys; z = kis(p.pos.z + ys * 1.5, -kn, kn); ad = 'kaleci_ters'; hiz = 6; break;
      case 'bacak': z = a.z; ad = 'kaleci_bacak'; hiz = 5; break;
      case 'ustunden': z = p.pos.z; ad = 'zipla'; hiz = 0; break;
      case 'eldiven': z = kis(a.z - ys * .95, -kn, kn); ad = 'kaleci_eldiven'; hiz = 6; break;
      case 'yuvarlan': z = kis(a.z - ys * .75, -kn, kn); ad = 'kaleci_yuvarlan'; hiz = 7; break;
      case 'uzan': z = kis(a.z - ys * rnd(.7, .95), -kn, kn); hiz = 6.5; break;
      default: if (uz < .7) ad = a.bicim === 'cel' ? 'kaleci_cel' : 'kaleci_tut'; hiz = Math.max(7, uz / .24);
    }
    sn = sure(p, ad, 1);
    p.dalis = { sn: Math.min(sn, 1.3), z: z, y: a.y, t: 0, yakala: a.kurtar, bicim: a.bicim, tip: ad === 'kaleci_atla' && uz > 1.1 ? 'ucarak' : 'atla', yan: ys, hiz: hiz };
    MAC.ozel(p, ad, sn, { yon: ys * YON, yuk: yuk });
    if (p.dalis.tip === 'ucarak') MAC.emit('atlayis', { kim: p.kim, takim: p.takim === 0 ? 'biz' : 'onlar', tur: 'ucarak' });
  }
  function kurtar(p, dl, gx, s) {
    var t = p.takim, tk = t === 0 ? 'biz' : 'onlar', ucarak = dl.tip === 'ucarak';
    S.kurtaris[t]++; if (t === 1) S.sonKurtarT = S.oyunT; if (ucarak) say('ucarak');
    MAC.emit('kurtaris', { kaleci: p.kim, takim: tk, ucarak: ucarak });
    if (ucarak) MAC.emit('ucarakKurtaris', { kim: p.kim, takim: tk, yon: dl.yan * (t === 0 ? -1 : 1), pos: { x: top.pos.x, y: top.pos.y, z: top.pos.z } });
    if (dl.bicim === 'cel') { // parmak ucu: top oyunda kalır, yana ve ileri
      say('celme'); var yz = top.pos.z >= p.pos.z ? 1 : -1;
      top.pos.x = gx + s * Math.max(.6, Math.abs(top.pos.x - gx));
      top.vel.set(s * rnd(3.5, 5.5), rnd(2, 3.4), yz * rnd(4, 6)); top.egri = 0; top.atis = null; top.sonVuran = p; top.vurT = S.oyunT; top.pasHedef = null; top.pasT = 0; p.vurusBekle = .8; S.sonVurusTur = 'cel';
      MAC.emit('sekme', { x: top.pos.x, y: top.pos.y, z: top.pos.z, guc: .6 });
    } else { TOP.sahipOl(p); p.tutT = 0; p.tutLimit = t === 0 ? .6 : .5; top.vel.set(0, 0, 0); MAC.emit('kaleciTuttu', { kim: p.kim, takim: tk }); }
    p.yatT = kis(dl.sn - dl.t, .12, top.sahip === p ? .5 : 1.2); p.yatYan = ucarak ? dl.yan : 0; p.dalis = null; // hareket kalkışı kendi içinde bitirir
    if (t === 0 && MAC.yildizEkle) MAC.yildizEkle(5);
  }
  var tek_ = [null]; function tekli() { tek_[0] = MAC.kontrol; return tek_; }
  function elleAt(p) {
    var h = null;
    if (p.takim === 0) { var f = MAC.biz[0]; if (MAC.hatAcikMi(p.pos.x, p.pos.z, f.pos.x, f.pos.z, MAC.onlar) > .9 && d2(f.pos.x, f.pos.z, p.pos.x, p.pos.z) < 13) h = f; }
    if (p.takim === 1) { // karşı atak: ileride en boş arkadaşa uzun atış
      var bs = -1e9; for (var i = 0; i < 4; i++) { var a = MAC.onlar[i], u = Math.min(yakinBiz(a), 5) * 1.2 + (O.HL - a.pos.x) * .28 + Math.min(4, MAC.kontrol ? MAC.hatAcikMi(p.pos.x, p.pos.z, a.pos.x, a.pos.z, tekli()) : 4) * 1.3; if (!(a.oturT > 0) && u > bs) { bs = u; h = a; } }
    }
    h = h || ZEKA.pasHedefi(p); if (!h) return;
    var dx = h.pos.x + h.vel.x * .4 - p.pos.x, dz = h.pos.z + h.vel.z * .4 - p.pos.z, d = Math.hypot(dx, dz) || 1, T = .55 + d * .04, vh = d / T * .92;
    var ust = p.takim === 1 && (yakinBiz(p) < 4.5 || MAC.hatAcikMi(p.pos.x, p.pos.z, h.pos.x, h.pos.z, MAC.biz) < 1.8); top.pos.y = ust ? 1.4 : .95; if (ust) { T += .35; vh = d / T * .95; } // dibinde biri varsa başının üstünden aşırtır
    TOP.vur(p, dx / d * vh, MAC.G * T / 2 * .8, dz / d * vh, 'degaj', .5, 0, h);
    MAC.ozel(p, 'kaleci_at', sure(p, 'kaleci_at', .5)); top.pasHedef = h; top.pasT = 2.5; p.tutLimit = 0;
  }

  function guncelle(p, dt) {
    var t = p.takim, s = t === 0 ? 1 : -1, gx = -s * O.HL, a = top.atis, benim = a && a.kale === t, kn = O.KE / 2;
    if (benim && top.sahip !== p && p.yatT > 0) { p.yatT = 0; p.ozelAnim = null; p.animT = 0; } // yeni şut: hemen toparlanır
    if (p.yatT > 0) { p.yatT -= dt; p.istek.set(0, 0, 0); if (p.yatT <= 0) p.yatYan = 0; return; }
    if (top.sahip === p) {
      p.tutT = (p.tutT || 0) + dt; p.istek.set(0, 0, 0); p.yon = s * Math.PI / 2;
      if (p.tutT > (p.tutLimit || .9) && (S.durum === 'oyun' || S.durum === 'altin')) elleAt(p);
      return;
    }
    // açı daraltan yer
    var bx = top.pos.x - gx, bz = top.pos.z, bd = Math.hypot(bx, bz) || 1, cik = bd < 3.2 ? .75 : .65 + kis((14 - bd) / 10, 0, 1) * .8;
    var hx = gx + s * Math.max(.5, Math.abs(bx / bd) * cik), hz = kis(bz / bd * cik * 1.5 + bz * .08, -kn * .62, kn * .62);
    if (benim && !p.dalis) {
      if (!a.gecHazir) { a.gecHazir = true; var T = a.t || .6; a.gec = Math.max(.02, T - (a.bicim === 'ters' ? .6 : a.bicim === 'cel' || a.bicim === 'tut' ? .4 : .42)); }
      a.gecen = (a.gecen || 0) + dt; if (a.gecen >= a.gec) atla(p, a);
    }
    // kayıtsız hızlı top kaleye gidiyorsa: çoğu zaman yetişir, parmak ucuyla çeler
    if (!p.dalis && !benim && !top.sahip && !top.kaleIci && -s * top.vel.x > 6 && top.pos.y < O.KY) {
      var tt = (gx - top.pos.x) / top.vel.x, zz = top.pos.z + top.vel.z * tt;
      if (tt > .08 && tt < .45 && Math.abs(zz) < kn - .1) { atla(p, { z: zz, y: Math.max(.3, top.pos.y), kurtar: t === 0 || Math.random() < .85, bicim: t === 0 || Math.random() < .3 ? 'cel' : 'tut' }); say('gecDalis'); }
    }
    var dl = p.dalis;
    if (dl) {
      dl.t += dt; p.istek.set((hx - p.pos.x) * 4, 0, kis((dl.z - p.pos.z) * 13, -dl.hiz, dl.hiz));
      if (dl.bicim === 'yuvarlan' && dl.t > .35) p.istek.x = -s * 3.5; // topun ardından kaleye yuvarlanır
      if (dl.yakala && !top.sahip && !top.kaleIci) {
        var dd = d2(top.pos.x, top.pos.z, p.pos.x, p.pos.z);
        if ((dd < 1.15 || (Math.abs(top.pos.x - gx) < 1.3 && Math.abs(top.pos.z - p.pos.z) < 1.7)) && top.pos.y < O.KY + .4) { kurtar(p, dl, gx, s); return; }
      }
      if (dl.t > dl.sn) p.dalis = null;
      return;
    }
    // boş top: rakipten önce yetişecekse çıkıp alır
    var td = d2(top.pos.x, top.pos.z, p.pos.x, p.pos.z), hiz = Math.hypot(top.vel.x, top.vel.z);
    var bizimPasa = t === 1 && top.pasHedef && top.pasHedef.takim === 0 && top.pasT > 0;
    if (!top.sahip && !top.kaleIci && !benim && !bizimPasa && !top.orta && hiz < 7 && top.pos.y < 1.3 && Math.abs(bx) < 5.5 && Math.abs(bz) < 5 && (td < 1.2 || yakinRakip(p, top.pos.x, top.pos.z) > td * .8)) {
      git(p, top.pos.x + top.vel.x * .2, top.pos.z + top.vel.z * .2, K.hiz.kaleci, .05);
      if (td < .8 && !(p.vurusBekle > 0)) { TOP.sahipOl(p); p.tutT = 0; p.tutLimit = .8; }
      return;
    }
    git(p, hx, hz, K.hiz.kaleci * .7, .2);
    p.yonHedef = Math.atan2(top.pos.x - p.pos.x, top.pos.z - p.pos.z);
  }
  window.KALECI = { guncelle: guncelle, karar: karar, kurtarmaPayi: kurtarmaPayi };
})();
