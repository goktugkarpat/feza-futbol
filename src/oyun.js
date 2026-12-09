/* Feza Futbol — oyun.js (sahibi: OYUN)
   Maç: top fiziği, 5'e 5 yapay zekâ, kontrol, PAS/ŞUT/top kapma, Yıldız Şutu, üç rakibin maç kuralları, akış, olaylar.
   Efekt/ses çağırmaz; yalnız OLAY.emit. Global: OYUN */
(function () {
  'use strict';
  var V3 = THREE.Vector3;
  var URL_P = new URLSearchParams(location.search);
  var OTO = URL_P.has('oto'), ATLA = URL_P.has('atla'), OTO_COCUK = URL_P.get('oto') === 'cocuk';
  var SURE = Math.max(5, +(URL_P.get('sure') || 120));

  // ---------- ölçüler ----------
  var L = 32, W = 20, KE = 5, KY = 2.1, KD = 1.4, R = 0.22, G = 9.2, DIREK = 0.07;
  var HL, HW; // yarı boy / yarı en
  function olculeriAl() {
    var o = (window.SAHA && (SAHA.olcu || SAHA)) || {};
    L = o.boy || L; W = o.en || W; KE = o.kaleGen || o.kaleEn || KE; KY = o.kaleYuk || KY; KD = o.kaleDerin || KD; DIREK = o.direkR || DIREK;
    HL = L / 2; HW = W / 2;
  }
  olculeriAl();

  // ---------- yardımcılar ----------
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function kis(v, a, b) { return v < a ? a : v > b ? b : v; }
  function d2(ax, az, bx, bz) { var x = ax - bx, z = az - bz; return Math.sqrt(x * x + z * z); }
  var olaylar = [], SAY = {};
  function emit(ad, v) {
    olaylar.push(ad); if (olaylar.length > 12) olaylar.shift();
    if (ad === 'vurus' || ad === 'direk' || ad === 'surpriz' || ad === 'kurtaris') { var a = ad === 'vurus' ? v.tur : ad; SAY[a] = (SAY[a] || 0) + 1; }
    try { if (window.OLAY) OLAY.emit(ad, v); } catch (e) { hata(e); }
  }
  function hata(e) { try { console.warn('oyun:', e); } catch (x) { } }
  function sahne() {
    if (!window.SAHNE) return null;
    if (SAHNE.isScene) return SAHNE;
    return SAHNE.sahne || SAHNE.scene || null;
  }
  function yavas(k, sn) { try { if (window.ZAMAN && ZAMAN.yavas) ZAMAN.yavas(k, sn); } catch (e) { hata(e); } }
  function odak(v, sn, ek) { try { if (window.KAMERA && KAMERA.odak) KAMERA.odak(v, sn, ek); } catch (e) { hata(e); } }

  // ---------- durum ----------
  var MAC = {
    ayi:     { alistirma: true,  tempo: 1,    pres: 1,    reaksiyon: .32, topKoruma: 1.2, sutArasi: 5,   kaleci: .78, bitiris: .58, yildiz: .40 },
    penguen: { alistirma: false, tempo: 1.06, pres: 1.15, reaksiyon: .39, topKoruma: .92, sutArasi: 4.4, kaleci: .72, bitiris: .51, yildiz: .36 },
    tavsan:  { alistirma: false, tempo: 1.15, pres: 1.46, reaksiyon: .46, topKoruma: .70, sutArasi: 3.5, kaleci: .79, bitiris: .41, yildiz: .32 }
  };
  var kural = MAC.penguen;
  var S = {
    durum: 'baslik', skor: [0, 0], devre: 1, kalan: SURE, sayac: 0, durumT: 0, rakip: 'penguen', kazanan: null, basladi: false,
    golsuz: 0, yildiz: 0, yildizHazir: false, altinT: 0, golBiz: 0, golFeza: 0, golOnlar: 0, ihlal: 0,
    takilma: 0, kenar: 0, durgunT: 0, kenarT: 0, baslatan: 0, kupaT: -1, molada: false, oncekiDurum: 'oyun',
    surprizler: [], direkSay: 0, sonGolcu: null, sutSay: [0, 0], kurtaris: [0, 0]
  };

  // ---------- top ----------
  var top = {
    pos: new V3(0, R, 0), vel: new V3(), egri: 0, sahip: null, sonVuran: null, kaleIci: 0, mesh: null,
    pasHedef: null, pasT: 0, atis: null, direkT: 0, sekmeT: 0, agT: 0, havada: false
  };
  var _q = new THREE.Quaternion(), _ax = new V3(), _t1 = new V3(), _t2 = new V3(), _t3 = new V3();

  function topMeshKur() {
    var c = document.createElement('canvas'); c.width = 256; c.height = 128;
    var g = c.getContext('2d'), im = g.createImageData(256, 128), d = im.data;
    var t = (1 + Math.sqrt(5)) / 2, vs = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
    vs = vs.map(function (v) { var l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; });
    for (var y = 0; y < 128; y++) for (var x = 0; x < 256; x++) {
      var lo = (x / 256) * Math.PI * 2, la = (y / 128) * Math.PI;
      var px = Math.sin(la) * Math.cos(lo), py = Math.cos(la), pz = Math.sin(la) * Math.sin(lo);
      var best = -2; for (var i = 0; i < 12; i++) { var dd = px * vs[i][0] + py * vs[i][1] + pz * vs[i][2]; if (dd > best) best = dd; }
      var o = (y * 256 + x) * 4, koyu = best > 0.945, kenar = best > 0.93 && !koyu;
      var r = koyu ? 34 : kenar ? 120 : 250, gg = koyu ? 40 : kenar ? 128 : 250, b = koyu ? 70 : kenar ? 140 : 246;
      d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    var tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    var m = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 16), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }));
    m.castShadow = true; m.name = 'top';
    return m;
  }

  // ---------- oyuncular ----------
  var BIZ_T = [
    { kim: 'feza', rol: 'forvet', ev: [-2.5, -1.5], hiz: 5.6 },
    { kim: 'piril', rol: 'kanat', ev: [-3.5, 5], hiz: 5.1 },
    { kim: 'hala', rol: 'orta', ev: [-7, -4.5], hiz: 4.9 },
    { kim: 'baba', rol: 'defans', ev: [-11, 1], hiz: 4.5 },
    { kim: 'bilbo', rol: 'kaleci', ev: [-HL + 0.7, 0], hiz: 5.5 }
  ];
  var ONLAR_T = [
    { kim: 'r1', rol: 'forvet', ev: [3.5, 1.5], hiz: 4.4 },
    { kim: 'r2', rol: 'kanat', ev: [4.5, -5], hiz: 4.3 },
    { kim: 'r3', rol: 'orta', ev: [7.5, 4], hiz: 4.2 },
    { kim: 'r4', rol: 'defans', ev: [11, -1], hiz: 4.1 },
    { kim: 'r5', rol: 'kaleci', ev: [HL - 0.7, 0], hiz: 4.2 }
  ];
  var oy = [], biz = [], onlar = [];
  var RENK = { feza: 0xff8a1e, piril: 0x7bd36a, bilbo: 0xe8c07a, baba: 0x3b5fb0, hala: 0xd06ab0, ayi: 0x8b5a2b, penguen: 0x222833, tavsan: 0xf4a6c8 };

  function yerTutucu(renk) {
    var gr = new THREE.Group();
    var gov = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.5, 4, 10), new THREE.MeshStandardMaterial({ color: renk, roughness: 0.7 }));
    gov.position.y = 0.55; gov.castShadow = true; gr.add(gov);
    var bas = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshStandardMaterial({ color: 0xffe0c4, roughness: 0.7 }));
    bas.position.set(0, 1.05, 0.02); gr.add(bas);
    var burun = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: 0x333333 }));
    burun.position.set(0, 1.05, 0.2); gr.add(burun);
    return gr;
  }

  function oyuncuKur(t, takim) {
    var p = {
      kim: t.kim, rol: t.rol, takim: takim, ev: t.ev, hizMax: t.hiz, kaleci: t.rol === 'kaleci',
      pos: new V3(t.ev[0], 0, t.ev[1]), vel: new V3(), istek: new V3(), yon: takim === 0 ? Math.PI / 2 : -Math.PI / 2,
      k: null, gercek: false, anim: '', animT: 0, ozelAnim: null, vurusBekle: 0, kapBekle: 0, yavasT: 0, ucus: 0, ucusT: 0,
      dalis: null, tutT: 0, kararT: rnd(0, 0.5), elT: 0, tip: takim === 0 ? t.kim : S.rakip, bosT: 0
    };
    modelKur(p);
    return p;
  }
  // yeni maçta modeller baştan yapılmaz: eski maçın aynı (tip, takım, numara) modeli yeniden kullanılır — her maçta bellek büyümesin (iPad uzun oturum)
  var MODEL_ONB = {};
  function modelAnahtar(p) { return p.tip + '|' + p.takim + '|' + p.kim + '|' + (p.kaleci ? 1 : 0); }
  function modelKur(p) {
    var sc = sahne();
    if (p.k && p.k.grup && p.k.grup.parent) p.k.grup.parent.remove(p.k.grup);
    p.k = null; p.gercek = false; p.anim = '';
    var onb = MODEL_ONB[modelAnahtar(p)];
    if (onb && onb.length) { var e = onb.pop(); p.k = e.k; p.gercek = e.gercek; if (sc) sc.add(p.k.grup); p.k.grup.position.copy(p.pos); p.k.grup.visible = true; return; }
    try {
      if (window.KARAKTER && KARAKTER.olustur) {
        p.k = KARAKTER.olustur(p.tip, p.takim === 0 ? 'biz' : 'onlar', { kaleci: p.kaleci, no: p.kim });
        if (p.k && p.k.grup) p.gercek = true; else p.k = null;
      }
    } catch (e) { hata(e); p.k = null; }
    if (!p.k) { try { if (window.hata) window.hata('oyun', 'model yok: ' + p.tip); } catch (x) { } }
    if (!p.k) p.k = { grup: yerTutucu(RENK[p.tip] || 0xcccccc), anim: function () { }, guncelle: function () { }, bakis: null };
    if (sc) sc.add(p.k.grup);
    p.k.grup.position.copy(p.pos);
  }
  function anim(p, ad, op) {
    if (p.anim === ad && ad !== 'kos') return;
    if (p.anim === 'kos' && ad === 'kos' && op && Math.abs((p._animHiz || 0) - op.hiz) < 0.15) return;
    p.anim = ad; if (op && op.hiz != null) p._animHiz = op.hiz;
    try { if (p.k.anim) p.k.anim(ad, op || {}); } catch (e) { hata(e); }
  }
  function varAnim(ad) { return !!(window.KARAKTER && KARAKTER.animler && KARAKTER.animler.indexOf(ad) >= 0); }
  function ozel(p, ad, sn, op) { p.ozelAnim = ad; p.animT = sn; p.anim = ''; anim(p, ad, op); p.anim = ad; }

  function takimlariKur() {
    oy.forEach(function (p) {
      if (p.k && p.k.grup && p.k.grup.parent) p.k.grup.parent.remove(p.k.grup);
      if (p.k && p.gercek) { var an = modelAnahtar(p); (MODEL_ONB[an] = MODEL_ONB[an] || []).push({ k: p.k, gercek: p.gercek }); }
    });
    biz = BIZ_T.map(function (t) { return oyuncuKur(t, 0); });
    onlar = ONLAR_T.map(function (t) { return oyuncuKur(t, 1); });
    oy = biz.concat(onlar);
  }
  function bul(kim) { for (var i = 0; i < oy.length; i++) if (oy[i].kim === kim) return oy[i]; return null; }
  function kaleciOf(t) { return t === 0 ? biz[4] : onlar[4]; }

  // ---------- kontrol ----------
  var kontrol = null, kontrolT = 0;
  var girdi = { x: 0, z: 0, pas: false, sut: false }, onceki = { pas: false, sut: false }, sutBasT = -1, sutGuc = 0;
  var bosGirdiT = 0, otoSutT = 0;

  function girdiOku() {
    if (OTO) return otoGirdi();
    var g = window.GIRDI || {};
    var x = 0, z = 0;
    if (typeof g.x === 'number') { x = g.x; z = g.z || 0; }
    else if (g.yon) { x = g.yon.x || 0; z = g.yon.z || 0; }
    else if (g.hareket) { x = g.hareket.x || 0; z = g.hareket.z || 0; }
    else if (g.joy) { x = g.joy.x || 0; z = g.joy.y || 0; }
    girdi.x = x; girdi.z = z;
    girdi.pas = !!(g.pas === true || g.pasBasili || (g.pas && g.pas.tutuluyor));
    girdi.sut = !!(g.sut === true || g.sutBasili || (g.sut && g.sut.tutuluyor));
  }

  // ---------- otomatik oyuncu (?oto) ----------
  var oto = { sutT: 0, karar: 0, tutT: 0 };
  function otoGirdi() {
    var c = kontrol; girdi.x = 0; girdi.z = 0; girdi.pas = false; girdi.sut = false;
    if (!c) return;
    oto.karar -= DT;
    if (OTO_COCUK) { // "basit çocuk": rastgele yön, sık ŞUT, ara sıra PAS
      oto.cT = (oto.cT || 0) - DT;
      if (oto.cT <= 0) { oto.cT = rnd(0.6, 1.5); oto.cA = rnd(0, Math.PI * 2); oto.cS = Math.random() < 0.5; oto.cP = Math.random() < 0.15; }
      girdi.x = Math.cos(oto.cA); girdi.z = Math.sin(oto.cA);
      girdi.sut = oto.cS && oto.cT > 0.3; girdi.pas = oto.cP && oto.cT > 0.5;
      return;
    }
    if (top.sahip === c) {
      var hx = HL - 3.5, hz = kis(c.pos.z * 0.5, -3, 3);
      var yakin = enYakin(onlar, c.pos.x, c.pos.z, true);
      if (yakin && yakin.d < 2.2 && yakin.p.pos.x > c.pos.x) hz = c.pos.z + (yakin.p.pos.z > c.pos.z ? -4 : 4);
      yonVer(hx - c.pos.x, hz - c.pos.z, 1);
      if (oto.tutT > 0) { oto.tutT -= DT; girdi.sut = oto.tutT > 0; }
      else if (oto.karar <= 0) {
        oto.karar = 0.35;
        if (S.yildiz >= 100 && c.pos.x > -2) { oto.tutT = 0.1; girdi.sut = true; }
        else if (c.pos.x > HL - 8.5 && Math.random() < 0.25) { oto.tutT = rnd(0.15, 0.85); girdi.sut = true; }
        else if (yakin && yakin.d < 2.0 && Math.random() < 0.35) girdi.pas = true;
        else if (c.kim !== 'feza' && Math.random() < 0.25) girdi.pas = true;
      }
    } else {
      // çocuk gibi: arada oyalanır, tam isabetli değil
      if (oto.karar <= 0) { oto.karar = 0.4; oto.dal = Math.random() < 0.25; oto.sap = rnd(-0.6, 0.6); }
      var tx = top.pos.x + top.vel.x * 0.3, tz = top.pos.z + top.vel.z * 0.3;
      if (oto.dal) yonVer(Math.cos(oto.sap * 5), Math.sin(oto.sap * 5), 0.5);
      else yonVer(tx - c.pos.x + oto.sap, tz - c.pos.z - oto.sap, 0.85);
      if (top.sahip && top.sahip.takim === 1 && d2(c.pos.x, c.pos.z, top.pos.x, top.pos.z) < 1.6 && Math.random() < 0.012) girdi.pas = true;
    }
  }
  function yonVer(x, z, g) { var l = Math.hypot(x, z) || 1; girdi.x = x / l * g; girdi.z = z / l * g; }

  function enYakin(liste, x, z, kalecisiz, haric) {
    var best = null, bd = 1e9;
    for (var i = 0; i < liste.length; i++) {
      var p = liste[i]; if ((kalecisiz && p.kaleci) || p === haric) continue;
      var d = d2(p.pos.x, p.pos.z, x, z); if (d < bd) { bd = d; best = p; }
    }
    return best ? { p: best, d: bd } : null;
  }

  // ekranda mı (kenarlardan %6 içeride; kamera yoksa her zaman evet)
  var _ekV = null;
  function ekrandaMi(p, m) {
    m = m || 0.88;
    try {
      var c = window.SAHNE && SAHNE.kamera; if (!c || !window.THREE) return true;
      if (!_ekV) _ekV = new THREE.Vector3();
      _ekV.set(p.x, 0.6, p.z).project(c);
      return _ekV.z < 1 && _ekV.x > -m && _ekV.x < m && _ekV.y > -m && _ekV.y < m;
    } catch (e) { return true; }
  }
  function enYakinEkranda(x, z) {
    var best = null, bd = 1e9;
    for (var i = 0; i < biz.length; i++) {
      var p = biz[i]; if (p.kaleci || !ekrandaMi(p.pos)) continue;
      var d = d2(p.pos.x, p.pos.z, x, z); if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  function kontrolSec() {
    kontrolT -= DT;
    var s = top.sahip;
    if (s && s.takim === 0 && !s.kaleci) { if (kontrol !== s) kontrolT = 0.8; kontrol = s; return; }
    if (top.pasHedef && top.pasHedef.takim === 0 && !top.pasHedef.kaleci && top.pasT > 0) { if (kontrol !== top.pasHedef) kontrolT = 0.8; kontrol = top.pasHedef; return; }
    if (s && s.kaleci && s.takim === 0) return;
    // şut çeken oyuncu şuttan sonra kısa süre kontrolde kalır (parmak hâlâ onu koşturuyor; dönen topa koşabilir)
    if (!s && kontrol && top.sonVuran === kontrol && S.sonVurusTur === 'sut' && S.oyunT - (top.vurT || -9) < 1.0) return;
    // en yakın arkadaş; Feza yakınsa Feza
    var tx = top.pos.x + top.vel.x * 0.25, tz = top.pos.z + top.vel.z * 0.25;
    var ey = enYakin(biz, tx, tz, true); if (!ey) return;
    // kontrol her zaman topa en yakın arkadaşta (Feza ancak gerçekten yakınsa öncelikli) — uzaktaki oyuncuda kalmaz
    var feza = biz[0], fd = d2(feza.pos.x, feza.pos.z, tx, tz), aday = ey.p;
    if (fd < ey.d + (tx > 0 ? 4.5 : 3) && ekrandaMi(feza.pos)) aday = feza; // oyun Feza'nın: 3 m'ye kadar daha uzaksa bile Feza — ama yalnız ekrandaysa (kontrol asla ekran dışındaki oyuncuya geçmez)
    if (aday !== ey.p && !ekrandaMi(aday.pos)) aday = ey.p;
    if (!ekrandaMi(aday.pos)) { var ek = enYakinEkranda(tx, tz); if (ek) aday = ek; }
    if (!kontrol || kontrol.kaleci) { kontrol = aday; kontrolT = 0.25; return; }
    if (aday !== kontrol) {
      var kd = d2(kontrol.pos.x, kontrol.pos.z, tx, tz), ad = d2(aday.pos.x, aday.pos.z, tx, tz);
      // parmak sürüklerken koşturduğu oyuncu elinden kolay kayıp gitmesin (özellikle Feza): fark daha büyük olmalı
      var surukl = Math.hypot(girdi.x, girdi.z) > 0.08, fark = surukl ? (kontrol.kim === 'feza' ? 2.6 : 1.6) : 0.6, uzak = surukl && kontrol.kim === 'feza' ? 8 : 6;
      // top rakipteyken kontrol sakin kalır: top rakip ayağında yavaş ilerler, sık el değiştirmek kafa karıştırır
      var rakipte = s && s.takim === 1; if (rakipte) { fark += 2.2; uzak += 2.5; }
      var kEkranda = ekrandaMi(kontrol.pos, 0.97); // şu an kontrol edilen için daha geniş sınır: ekran kenarında gidip gelmesin
      if (rakipte) { if (!kEkranda) SAY.kR_ekran = (SAY.kR_ekran || 0) + 1; else if (kd > uzak) SAY.kR_uzak = (SAY.kR_uzak || 0) + 1; else if (kontrolT <= 0 && ad < kd - fark) SAY.kR_esik = (SAY.kR_esik || 0) + 1; }
      if ((kontrolT <= 0 && (ad < kd - fark || kd > uzak)) || !kEkranda) { kontrol = aday; kontrolT = rakipte ? 1.8 : 0.9; /* otomatik geçişten sonra en az ~0,9 sn aynı oyuncu (çocuk kimi yönettiğini kaybetmesin) */ if (rakipte) SAY.kontrolRakipte = (SAY.kontrolRakipte || 0) + 1; }
    }
  }

  // ---------- zorluk ----------
  function rakipCarpan() {
    if (!kural.alistirma) return kural.tempo;
    var c = 1 - Math.min(0.14, Math.floor(S.golsuz / 40) * 0.05); // Feza zorlanınca rakipler biraz yavaşlar (eskiden çok yavaşlıyordu: hiç atak yoktu)
    if (S.skor[0] - S.skor[1] >= 2) c *= 1.12;
    return c;
  }
  function rakipKurtarmaOlas(mesafe, guc, kim, pozisyon) {
    // zorluk: 45 sn gol atamazsak kaleci belirgin şekilde daha geç atlar
    if (!kural.alistirma) {
      var mesafePayi = kis((mesafe - 7) * .018, -.12, .22);
      return kis(kural.kaleci + mesafePayi + (pozisyon || 0) - guc * .12, .18, .94);
    }
    var fark = S.skor[0] - S.skor[1];
    // yakından şut çoğunlukla gol (şut keyfi); öndeyken kaleci biraz daha çok tutar ama zincirleme her şeyi tutmaz
    var p = .78 - (fark < 2 ? Math.floor(S.golsuz / 45) * .25 : 0);
    if (fark >= 2) p += 0.12;
    if (fark >= 3) p += 0.18;
    if (fark >= 4) p += 0.22;
    if (fark >= 5) p += 0.25; // çok öndeyken gol yağmuru olmasın (maç 5–7 golde dengelenir)
    if (mesafe > 15) p += S.golsuz > 45 ? 0.05 : 0.22; else if (mesafe < 9) p -= fark < 2 && S.golsuz > 35 ? .24 : .06; // ceza yayı içi/yakını: kaleci çoğunlukla geç kalır
    if (mesafe < 5) p -= .06;
    if (fark < 2 && S.sonKurtarT != null && S.oyunT - S.sonKurtarT < 12) p -= 0.15; // art arda kurtarış zinciri olmasın
    p += (pozisyon || 0) - (guc || 0) * 0.12;
    if (S.golsuz > 90 && fark < 3) p = Math.min(p, 0.08);
    if (fark < 2 && kim === 'feza' && S.golsuz > 25 && (S.golsuzSut || 0) >= 3) p = Math.min(p, (S.golsuzSut >= 4 ? 0.1 : 0.3));
    if (S.durum === 'altin') p = S.altinT > 25 ? 0 : p - 0.15;
    if (fark >= 6) p += 0.1;
    var tavan = fark >= 3 ? .94 : fark >= 1 ? .88 : .78;
    return kis(p, 0, Math.min(.97, tavan + Math.max(0, pozisyon || 0)));
  }

  // ---------- vuruşlar ----------
  var DT = 1 / 60;
  var BAS_V = new THREE.Vector3(); // kafa vuruşunda başın gerçek yeri (kare başına yeni nesne yok)
  function vur(p, vx, vy, vz, tur, guc, egri, hedef) {
    top.sahip = null; top.vel.set(vx, vy, vz); top.egri = egri || 0; top.sonVuran = p; top.kaleIci = 0; top.vurT = S.oyunT; if (p.takim === 0) S.baslamaBekle = 0;
    p.vurusBekle = tur === 'pas' ? 0.35 : 0.45; top.pasHedef = null; top.bilincliPas = false; top.pasT = 0; top.atis = null;
    S.sonVurusTur = tur; S.sonAtis = null;
    emit('vurus', { kim: p.kim, tur: tur, guc: guc || 0.5, x: top.pos.x, y: top.pos.y, z: top.pos.z, hedef: hedef ? hedef.kim : null });
    var an = tur === 'kafa' ? 'kafa' : tur === 'pas' || tur === 'degaj' ? 'pas' : 'sut';
    if ((!p.kaleci || tur !== 'degaj') && !(tur === 'kafa' && p.animT > 0.15 && (p.ozelAnim === 'ucan_kafa' || p.ozelAnim === 'kafa_zipla' || p.ozelAnim === 'kafa'))) ozel(p, an, 0.35); // süren kafa hareketini baştan başlatma: baş temas anında yerinde kalsın
  }

  function pasVer(p, hedef, lob, bilincli) {
    var lead = 0.5;
    var tx = hedef.pos.x + hedef.vel.x * lead, tz = hedef.pos.z + hedef.vel.z * lead;
    if (hedef.takim === 0 && !hedef.kaleci) tx += hedef.takim === 0 ? 0.8 : -0.8; // ileri koşturan pas
    tx = kis(tx, -HL + 1, HL - 1); tz = kis(tz, -HW + 1, HW - 1);
    var dx = tx - top.pos.x, dz = tz - top.pos.z, d = Math.hypot(dx, dz) || 1;
    if (lob) {
      var T = 0.75 + d * 0.045, vh = d / T * 0.92;
      vur(p, dx / d * vh, G * T / 2, dz / d * vh, 'pas', 0.4, 0, hedef);
    } else {
      var v0 = Math.sqrt(3.2 * 3.2 + 2 * 2.4 * d) + (p.takim === 0 ? 1.4 : 0.4); // bizim pas biraz daha canlı: çabuk ulaşır
      vur(p, dx / d * v0, 0.4, dz / d * v0, 'pas', 0.4, 0, hedef);
    }
    top.pasHedef = hedef; top.pasT = 2.2; top.pasT0 = (top.pasT0 || 0) + 1;
    top.bilincliPas = !!bilincli && d >= 2;
    if (hedef.takim === 0 && !hedef.kaleci && !hedef.ozelAnim) ozel(hedef, 'el', 0.8); // "bana!" koşarken el sallar (zıplayıp yerinde takılmaz; bacaklar koşmaya devam)
  }

  function hatAcikMi(ax, az, bx, bz, rakipler) {
    var dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, enAz = 99;
    for (var i = 0; i < rakipler.length; i++) {
      var r = rakipler[i], t = kis(((r.pos.x - ax) * dx + (r.pos.z - az) * dz) / l2, 0, 1);
      var d = d2(r.pos.x, r.pos.z, ax + dx * t, az + dz * t); if (d < enAz) enAz = d;
    }
    return enAz;
  }

  function pasHedefiSec(p, gx, gz) {
    var takim = p.takim === 0 ? biz : onlar, rak = p.takim === 0 ? onlar : biz, yon = p.takim === 0 ? 1 : -1;
    var best = null, bs = -1e9, gl = Math.hypot(gx || 0, gz || 0);
    for (var i = 0; i < takim.length; i++) {
      var h = takim[i]; if (h === p || h.kaleci) continue;
      var d = d2(h.pos.x, h.pos.z, p.pos.x, p.pos.z);
      var acik = 99; for (var j = 0; j < rak.length; j++) { var dd = d2(rak[j].pos.x, rak[j].pos.z, h.pos.x, h.pos.z); if (dd < acik) acik = dd; }
      var hat = hatAcikMi(p.pos.x, p.pos.z, h.pos.x, h.pos.z, rak);
      var s = Math.min(acik, 5) * 1.0 + (h.pos.x - p.pos.x) * yon * 0.35 + Math.min(hat, 3) * 0.8 - Math.abs(d - 8) * 0.25;
      if (p.takim === 0 && h.kim === 'feza') s += 5;
      // çocuk parmağıyla bir yöne sürüklüyorsa o yöndeki arkadaş seçilir
      if (p.takim === 0 && gl > 0.3 && d > 0.5) s += ((h.pos.x - p.pos.x) * gx + (h.pos.z - p.pos.z) * gz) / (d * gl) * 7;
      if (p.takim === 0 && d < 2.2) s -= 4; // dibindekine pas anlamsız
      if (p.takim === 0 && h.pos.x < p.pos.x - 3) s -= 2.5; // geri pas son çare (ileri/yandaki açık arkadaş tercih)
      if (s > bs) { bs = s; best = h; }
    }
    return best;
  }

  function pasSecenegi() {
    var p = kontrol;
    if (!p || p !== top.sahip || p.takim !== 0 || p.kaleci || S.molada || S.yildizBekle ||
        (S.durum !== 'oyun' && S.durum !== 'altin') || kanattaMi(p)) return null;
    var baski = enYakin(onlar, p.pos.x, p.pos.z, true);
    if (!baski || baski.d > 3.4) return null;
    var h = pasHedefiSec(p, girdi.x, girdi.z);
    if (!h || d2(p.pos.x, p.pos.z, h.pos.x, h.pos.z) < 2.2) return null;
    var markaj = enYakin(onlar, h.pos.x, h.pos.z, false);
    return (!markaj || markaj.d > 2) && hatAcikMi(p.pos.x, p.pos.z, h.pos.x, h.pos.z, onlar) > .7 ? h.kim : null;
  }

  // şut uçuşunu topGuncelle'nin hava fiziğiyle dene: kale çizgisine (gx) varınca [z, y, süre]; varamazsa null
  function sutDene(vx, vy, vz, egri, gx) {
    var x = top.pos.x, y = top.pos.y, z = top.pos.z, dt = 1 / 60, t = 0, s = gx > x ? 1 : -1;
    for (var i = 0; i < 240; i++) {
      vy -= G * dt; var hd = 1 - 0.06 * dt; vx *= hd; vz *= hd;
      if (egri) { var h = Math.hypot(vx, vz); if (h > 2) { vx += -vz / h * egri * dt; vz += vx / h * egri * dt; } egri *= Math.exp(-0.6 * dt); }
      var px = x; x += vx * dt; y += vy * dt; z += vz * dt; t += dt;
      if (s * (x - gx) >= 0) { var f = (gx - px) / ((x - px) || 1e-6); return [z - vz * dt * (1 - f), y - vy * dt * (1 - f), t]; }
      if (y < R) { y = R; if (vy < -1.3) { vy = -vy * 0.45; vx *= 0.86; vz *= 0.86; } else vy = 0; }
    }
    return null;
  }

  function sut(p, guc, yildiz) {
    var hedefKale = p.takim === 0 ? 1 : 0, gx = hedefKale === 1 ? HL + 0.3 : -HL - 0.3;
    var kal = kaleciOf(hedefKale);
    var kenar = KE / 2 - 0.55;
    var tz;
    if (Math.abs(kal.pos.z) > 0.25) tz = kal.pos.z > 0 ? -kenar : kenar; else tz = Math.random() < 0.5 ? -kenar : kenar;
    tz += rnd(-0.25, 0.25);
    // Dar açı ya da önünde savunmacı varken uzak köşeyi bulmak güçleşir.
    // Açık arkadaşın ceza sahasına koşusu ise tek pasla iyi bir vuruş açısı yaratır.
    var mes = Math.hypot(gx - p.pos.x, p.pos.z), pozisyon = 0;
    if (p.takim === 0 && (!yildiz || !kural.alistirma)) {
      var sav = enYakin(onlar, p.pos.x, p.pos.z, true);
      var basili = sav && sav.d < 2.8 && sav.p.pos.x > p.pos.x - .6;
      var pasSonrasi = p.pastanAldi && S.oyunT - p.aldiT < 3.8;
      var darAci = Math.abs(p.pos.z) > KE * .45 && Math.abs(p.pos.z) > (HL - p.pos.x) * .76;
      var bakis = (Math.sin(p.yon) * (gx - p.pos.x) - Math.cos(p.yon) * p.pos.z) / (mes || 1);
      var tersAyak = bakis < .25 && !pasSonrasi;
      var acik = mes < 8 && !basili && !darAci && !tersAyak;
      pozisyon = (tersAyak ? .23 : 0) + (basili ? .31 : 0) + (darAci ? .26 : 0) + (!pasSonrasi && guc < .55 ? .13 : 0);
      if (mes > 12) {
        pozisyon += S.oyunT - S.sonUzakSut < 14 ? .30 : .14;
        S.sonUzakSut = S.oyunT;
      }
      if (acik) pozisyon -= .11;
      if (pasSonrasi && mes < 10 && !darAci) pozisyon -= .13;
      if (pozisyon > 0) tz += (kal.pos.z - tz) * kis(yildiz ? pozisyon * .55 : pozisyon, 0, .68);
    }
    var ty = rnd(0.35, 1.25);
    var direkAnı = false;
    if (!yildiz && p.takim === 0 && S.direkSay < 2 && Math.random() < 0.08) { tz = (tz > 0 ? 1 : -1) * KE / 2; ty = rnd(0.5, 1.4); direkAnı = true; }
    var rakipIska = false;
    if (p.takim === 1) {
      tz = rnd(-KE / 2 + 0.5, KE / 2 - 0.5); ty = rnd(0.3, 1.0);
      if (Math.random() < 0.16) { rakipIska = true; if (Math.random() < 0.6) tz = (Math.random() < 0.5 ? 1 : -1) * (KE / 2 + rnd(0.5, 1.1)); else ty = KY + rnd(0.5, 0.9); } // kıl payı dışarı: heyecan, gol yok
    }
    // uzaktan ve zayıf şutlar bazen az farkla dışarı/üstten gider (top duvardan sekip oyunda kalır)
    var iska = false;
    if (!yildiz && !direkAnı && p.takim === 0) {
      var iO = mes > 12 ? .30 : mes > 8 ? .16 : .06;
      if (kural.alistirma && (S.golsuz > 30 || S.skor[0] <= S.skor[1])) iO = 0; // zorlanırken ya da geride/eşitken şut hep kaleyi bulur
      if (Math.random() < iO) { iska = true; if (Math.random() < 0.5) tz = (tz > 0 ? 1 : -1) * (KE / 2 + rnd(0.4, 1.2)); else ty = KY + rnd(0.3, 0.8); }
    }
    var dx = gx - top.pos.x, dz = tz - top.pos.z, d = Math.hypot(dx, dz) || 1;
    var hiz = yildiz ? 21 : p.takim === 0 ? 12.5 + guc * 8 : 10 + rnd(0, 3) * rakipCarpan();
    if (p.takim === 0 && !yildiz && d > 11) { hiz = Math.max(hiz, 16 + guc * 4); if (!direkAnı) ty = Math.min(ty, rnd(0.3, 0.7)); } // uzaktan: yere yakın, güçlü
    var T = d / hiz;
    // bizim şutlarımız gözle görülür falsolu: top önce kaleciye doğru gider, sonra köşeye kıvrılır (çocuk için "vay" anı); rakibinki hafif
    var egri = yildiz ? (tz > top.pos.z ? -1 : 1) * 7 : p.takim === 0 ? (tz >= 0 ? 1 : -1) * rnd(1.4, 2.8) * (d > 6 ? 1 : 0.5) : rnd(-1.2, 1.2);
    // nişan telafisi: uçuşu aynı fizikle önceden dene, köşeyi tam bulana kadar nişanı düzelt (falso/hava sürtünmesi dahil)
    var ax = gx, az = tz, vy = (ty - top.pos.y) / T + G * T / 2, vx0 = 0, vz0 = 0;
    for (var it = 0; it < 3; it++) {
      dx = ax - top.pos.x; dz = az - top.pos.z; d = Math.hypot(dx, dz) || 1;
      vx0 = dx / d * hiz; vz0 = dz / d * hiz;
      var sim = sutDene(vx0, vy, vz0, egri, gx);
      if (!sim) break;
      az -= sim[0] - tz; vy -= (sim[1] - ty) / Math.max(0.2, sim[2]);
    }
    if (!(isFinite(vx0) && isFinite(vz0) && isFinite(vy))) { dx = gx - top.pos.x; dz = tz - top.pos.z; d = Math.hypot(dx, dz) || 1; vx0 = dx / d * hiz; vz0 = dz / d * hiz; vy = (ty - top.pos.y) / T + G * T / 2; egri = 0; }
    vur(p, vx0, vy, vz0, yildiz ? 'yildiz' : 'sut', yildiz ? 1 : guc, egri);
    if (p.takim === 0 && !yildiz && guc >= 0.85) yavas(0.65, 0.06); // yalnız çok güçlü şutta minicik "tak!" (eskiden her güçlü şutta oyuncu bir an yavaşlıyor gibiydi)
    S.sutSay[p.takim]++;
    if (p.takim === 0 && !yildiz) {
      S.golsuzSut = (S.golsuzSut || 0) + 1;
      if (mes < 10 || (guc >= .5 && pozisyon < .3)) yildizEkle(10);
    }
    // kaleci kararı
    var kurtar, yanlis = false, gec = 0.12;
    if (direkAnı) { kurtar = false; S.direkSay++; }
    else if (yildiz) {
      kurtar = !kural.alistirma && Math.random() < kis(.12 + (kural.kaleci - .72) + pozisyon * .60 + (mes - 9) * .015, .07, .60);
      yanlis = !kurtar;
    }
    else if (p.takim === 0) {
      kurtar = Math.random() < rakipKurtarmaOlas(mes, guc, p.kim, pozisyon);
      if (iska) kurtar = false;
      if (!kurtar) { if (Math.random() < 0.45) yanlis = true; else gec = 0.45; }
      else gec = 0.18;
    } else {
      // kaybetmek yok: öne geçirecek gol olamaz
      if (kural.alistirma && (S.skor[1] >= S.skor[0] || S.durum === 'altin')) { kurtar = true; gec = 0.32; }
      else {
        var markaj = enYakin(biz, p.pos.x, p.pos.z, true);
        var uygun = mes < 9 && (!markaj || markaj.d > 1.8 || markaj.p.pos.x > p.pos.x);
        kurtar = Math.random() < (uygun ? kural.bitiris : mes > 12 ? .88 : kural.bitiris + .19);
      }
      if (rakipIska) kurtar = false;
      if (!kurtar) gec = 0.5;
    }
    if (kurtar) gec = Math.min(gec, T * 0.35); else gec = Math.max(0.05, Math.min(gec, T - 0.4)); // gol olacaksa da dalış görünsün (top çizgiye varmadan ~0,4 sn önce)
    S.kurtarKarar = S.kurtarKarar || [0, 0]; if (kurtar) S.kurtarKarar[hedefKale]++;
    top.atis = { kale: hedefKale, z: tz, y: ty, t: T, kurtar: kurtar, yanlis: yanlis, gec: gec, gecen: 0, yildiz: !!yildiz, direk: direkAnı,
      sonSaniye: kural.alistirma && p.takim === 1 && kurtar && (S.skor[1] >= S.skor[0] || S.durum === 'altin') };
    S.sonAtis = top.atis;
    kal.dalis = null;
  }

  function kafaVur(p, tur, basti) {
    // kafa vuruşu ('kafa': zıplayarak; 'ucanKafa': yatay uçarak). Ortasız çağrı = Pırıl'ın kendi süzülüşü
    tur = tur || 'kafa';
    var ortadan = !!basti || basti === false;
    if (!ortadan && p.kim === 'piril') { p.ucusT = 0.6; ozel(p, 'kafa', 0.5); S.kafaT = S.oyunT + 55; top.pos.set(p.pos.x + Math.sin(p.yon) * 0.3, kis(top.pos.y, 0.95, 1.5), p.pos.z + Math.cos(p.yon) * 0.3); } // top Pırıl'ın başına değsin // Pırıl'ın süzülüşü ara sıra olsun
    var hk = p.takim === 0 ? 1 : 0, gx = hk === 1 ? HL + 0.3 : -HL - 0.3, kal = kaleciOf(hk);
    var tz = (kal.pos.z > 0 ? -1 : 1) * (KE / 2 - rnd(0.55, 0.9)), ty = tur === 'ucanKafa' ? rnd(0.3, 0.75) : rnd(0.35, 1.1);
    var dx = gx - top.pos.x, dz = tz - top.pos.z, d = Math.hypot(dx, dz) || 1, hiz = tur === 'ucanKafa' ? 13 : 11.5, T = d / hiz;
    var vy = (ty - top.pos.y) / T + G * T / 2;
    vur(p, dx / d * hiz, vy, dz / d * hiz, 'kafa', 0.6, 0);
    S.sonVurusTur = tur; S.sutSay[p.takim]++;
    var tk = p.takim === 0 ? 'biz' : 'onlar', pos = { x: top.pos.x, y: top.pos.y, z: top.pos.z };
    SAY['h_' + tur] = (SAY['h_' + tur] || 0) + 1;
    emit('kafaVurus', { kim: p.kim, takim: tk, pos: pos });
    if (tur === 'ucanKafa') emit('ucanKafa', { kim: p.kim, takim: tk, pos: pos });
    var kurtar;
    if (p.takim === 0) {
      var kafaPayi = kural.alistirma ? (S.skor[0] - S.skor[1] >= 3 ? .9 : basti ? .5 : .7) : (basti ? .77 : 1.08);
      kurtar = Math.random() < Math.min(.94, rakipKurtarmaOlas(d, .3, p.kim) * kafaPayi);
    }
    else {
      if (kural.alistirma && (S.skor[1] >= S.skor[0] || S.durum === 'altin')) kurtar = true;
      else kurtar = Math.random() < (kural.alistirma ? (S.skor[1] >= 2 ? .92 : .7) : kural.bitiris + .07);
    }
    top.atis = { kale: hk, z: tz, y: ty, t: T, kurtar: kurtar, yanlis: !kurtar && Math.random() < 0.35, gec: kurtar ? Math.min(0.18, T * 0.35) : Math.max(0.05, Math.min(0.42, T - 0.4)), gecen: 0 };
    S.sonAtis = top.atis; kal.dalis = null;
  }

  // orta: kanattan ceza sahasındaki arkadaşın önüne, kafa (baş hizası) ya da uçan kafa (diz–bel hizası) yüksekliğinde gelir
  function orta(p, hedef) {
    var yon = p.takim === 0 ? 1 : -1;
    var nx = hedef.pos.x + hedef.vel.x * 0.5 + yon * 0.6, nz = kis(hedef.pos.z + hedef.vel.z * 0.5, -3.2, 3.2);
    nx = p.takim === 0 ? kis(nx, HL - 8, HL - 2.4) : kis(nx, -HL + 2.4, -HL + 8);
    var ucan = Math.random() < (p.takim === 0 ? 0.45 : 0.3);
    var yh = ucan ? rnd(0.5, 0.8) : rnd(1.2, 1.5);
    var dx = nx - top.pos.x, dz = nz - top.pos.z, d = Math.hypot(dx, dz) || 1, T = 0.8 + d * 0.04, vh = d / T * 1.01;
    var vy = (yh - top.pos.y + G * T * T / 2) / T;
    vur(p, dx / d * vh, vy, dz / d * vh, 'pas', 0.5, 0, hedef);
    top.pasHedef = hedef; top.pasT = T + 0.9; top.pasT0 = (top.pasT0 || 0) + 1;
    top.orta = { hedef: hedef, nx: nx, nz: nz, ucan: ucan, T: T, t: 0, basti: false, basladi: false };
    SAY.orta = (SAY.orta || 0) + 1;
    emit('orta', { kim: p.kim, takim: p.takim === 0 ? 'biz' : 'onlar' });
  }
  function ortaHedefi(p) { // ceza sahasındaki en iyi kafa adayı (bizde Feza öncelikli)
    var tk = p.takim === 0 ? biz : onlar, gxK = p.takim === 0 ? HL : -HL, best = null, bs = -1e9;
    for (var i = 0; i < tk.length; i++) {
      var h = tk[i]; if (h === p || h.kaleci) continue;
      var kx = Math.abs(gxK - h.pos.x); if (kx > 10 || Math.abs(h.pos.z) > 5) continue;
      var s = -Math.abs(kx - 5) - Math.abs(h.pos.z) * 0.5 + (h.kim === 'feza' ? 4 : h.kim === 'piril' ? 2 : 0);
      if (s > bs) { bs = s; best = h; }
    }
    return best;
  }
  function yandanMi(p) { return p.takim === 0 && p.pos.x > HL - 12 && Math.abs(p.pos.z) > 2.2; } // bizim için: ceza sahası önünde yanda (oradan da orta açılır)
  function kanattaMi(p) { var gxK = p.takim === 0 ? HL : -HL; return Math.abs(gxK - p.pos.x) < 8 && Math.abs(p.pos.z) > 3.4; }
  function ortaGuncelle(dt) {
    var o = top.orta; if (!o) return;
    o.t += dt;
    if (top.sahip || top.kaleIci || o.t > o.T + 0.5 || (S.durum !== 'oyun' && S.durum !== 'altin')) { top.orta = null; return; }
    var h = o.hedef, kal = o.T - o.t;
    if (!o.basladi && kal < 0.36 && d2(h.pos.x, h.pos.z, o.nx, o.nz) < (o.ucan ? 2.6 : 1.4)) {
      o.basladi = true; o.temasT = o.t + 0.36; // animasyonun kafa temas anı ~0,36 sn
      if (o.ucan) {
        h.ucanT = 0.45; h.ucanSon = 1.3; var yz = top.pos.z - h.pos.z;
        var bxk = top.pos.x + top.vel.x * 0.36, bzk = top.pos.z + top.vel.z * 0.36, bdk = d2(bxk, bzk, h.pos.x, h.pos.z);
        h.yon = Math.atan2(bxk - h.pos.x, bzk - h.pos.z); // yüzü topun temas anındaki yerine: başıyla uçar
        h.ucanHiz = kis((bdk - 0.75) / 0.36, 0, 6.5); h.ucanT = 0.36; h.vel.set(0, 0, 0);
        if (varAnim('ucan_kafa')) ozel(h, 'ucan_kafa', 1.3, { yon: (yz >= 0 ? 1 : -1) * (h.takim === 0 ? -1 : 1), yuk: kis((top.pos.y - 0.3) / 0.7, 0, 1) }); else { h.ucusT = 0.5; ozel(h, 'kafa', 0.6); }
        emit('atlayis', { kim: h.kim, takim: h.takim === 0 ? 'biz' : 'onlar', tur: 'ucanKafa' });
      } else { if (varAnim('kafa_zipla')) ozel(h, 'kafa_zipla', 0.8); else { h.ucusT = 0.6; ozel(h, 'kafa', 0.65); } }
    }
    if (o.basladi && o.t >= o.temasT - 0.02) {
      // kafanın o anki yaklaşık yeri (zıplayan kafa: ~1,4 m; uçan kafa: gövde yatay, baş ~0,75 m önde, top hizasında)
      var fx = Math.sin(h.yon), fz = Math.cos(h.yon);
      var kx = h.pos.x + fx * (o.ucan ? 0.75 : 0.15), kz = h.pos.z + fz * (o.ucan ? 0.75 : 0.15), ky = o.ucan ? kis(top.pos.y, 0.35, 0.95) : 1.4;
      // modelin GERÇEK başı (uzun Hala/Baba, kısa Pırıl farkı): bulunursa tahmin yerine o kullanılır
      if (h._bas === undefined) h._bas = (h.k && h.k.grup && (h.k.grup.getObjectByName('head') || h.k.grup.getObjectByName('father head'))) || null;
      if (h._bas) { h._bas.getWorldPosition(BAS_V); if (d2(BAS_V.x, BAS_V.z, h.pos.x, h.pos.z) < 1.8 && BAS_V.y > 0.15 && BAS_V.y < 2.6) { kx = BAS_V.x; ky = BAS_V.y; kz = BAS_V.z; } }
      var ux = top.pos.x - kx, uy = top.pos.y - ky, uz = top.pos.z - kz, ud = Math.sqrt(ux * ux + uy * uy + uz * uz);
      if (ud < 1.3) {
        // top gerçekten kafaya değsin: topu kafanın hemen önüne al (kafa yarıçapı + top yarıçapı)
        var tm = R + 0.14; if (ud < 1e-3) { ux = fx; uy = 0; uz = fz; ud = 1; }
        top.pos.set(kx + ux / ud * tm, Math.max(R, ky + uy / ud * tm), kz + uz / ud * tm);
        SAY.kafaMesafe = (SAY.kafaMesafe || 0) + Math.round(ud * 100) / 100; SAY.kafaTemas = (SAY.kafaTemas || 0) + 1;
        top.orta = null; kafaVur(h, o.ucan ? 'ucanKafa' : 'kafa', o.basti);
      } else if (o.t > o.temasT + 0.15) { o.temasT = 99; SAY.kafaKacti = (SAY.kafaKacti || 0) + 1; } // ıskaladı: top yoluna devam eder
    }
  }
  function ortaKos(p) { // kafa adayı orta noktasına koşar; uçan kafada topa doğru yatay atılır
    var o = top.orta;
    if (o.basladi) { p.istek.multiplyScalar(0.3); return; }
    kos(p, o.nx - p.pos.x, o.nz - p.pos.z, p.hizMax * 1.1, 0.12);
    p.yonHedef = Math.atan2(top.pos.x - p.pos.x, top.pos.z - p.pos.z);
  }

  // ---------- yıldız ----------
  function yildizEkle(n) {
    if (S.yildizHazir) return;
    // Uzun süre gol atamayan çocuk yıldızına daha hızlı ulaşır.
    n *= kural.alistirma && S.golsuz > 45 ? .6 : kural.yildiz;
    if (n >= 3) { if (S.oyunT - (S.sonBuyukEk || -9) < 3) n *= 0.25; else S.sonBuyukEk = S.oyunT; } // art arda pas/şut yağmuru göstergeyi uçurmasın
    if (S.oyunT < (S.yildizKilit || 0)) n *= 0.3; // Yıldız Şutu'ndan sonra bir süre yavaş dolar (maçta 1–3 kez)
    S.yildiz = Math.min(100, S.yildiz + n);
    if (S.yildiz >= 100) { S.yildizHazir = true; emit('yildizDoldu', {}); }
  }
  function yildizSutu(p) {
    S.yildiz = 0; S.yildizHazir = false; S.yildizKilit = S.oyunT + 40; S.yildizSay = (S.yildizSay || 0) + 1; S._sonYildizT = S.oyunT;
    emit('yildizSutu', { kim: p.kim });
    // 0,3 sn "toplanma": top ayakta kalır, şut animasyonu kurulur; sonra vuruş (efekt/ses ile örtüşsün)
    S.yildizBekle = { p: p, t: 0.3 }; p.koruma = 0.6;
    ozel(p, 'sut', 0.7);
  }
  function yildizBekleGuncelle(dt) {
    var yb = S.yildizBekle; if (!yb) return false;
    yb.p.istek.set(0, 0, 0); yb.p.vel.multiplyScalar(0.8);
    yb.t -= dt;
    if (top.sahip !== yb.p) { S.yildizBekle = null; return false; }
    if (yb.t <= 0) {
      S.yildizBekle = null;
      sut(yb.p, 1, true);
      yavas(0.35, 1.1);
      odak(top.pos, 1.6, { tur: 'yildiz' });
    }
    return true;
  }

  // ---------- top fiziği ----------
  function topGuncelle(dt) {
    top.direkT -= dt; top.sekmeT -= dt; top.agT -= dt;
    if (top.pasT > 0) { top.pasT -= dt; if (top.pasT <= 0) top.pasHedef = null; }
    var s = top.sahip;
    if (s) {
      var ileri = s.kaleci ? 0.35 : 0.48;
      if (!s.kaleci) { // koşarken top ayakla minik dokunuşlarla önde gidip gelir (canlı sürüş); dururken ayakta sakin
        var sh = Math.hypot(s.vel.x, s.vel.z), sk = Math.min(1, sh / 4);
        s.surFaz = (s.surFaz || 0) + dt * (5 + sh * 0.9);
        ileri += sk * (0.06 + 0.2 * Math.pow(Math.max(0, Math.sin(s.surFaz)), 2));
      }
      var tx = s.pos.x + Math.sin(s.yon) * ileri, tz = s.pos.z + Math.cos(s.yon) * ileri, ty = s.kaleci ? (s.kim === 'bilbo' ? 0.4 : 0.5) : R;
      if (s.kaleci) { var gf = s.kim === 'bilbo' ? 0.45 : 0.35; tx = s.pos.x + Math.sin(s.yon) * gf; tz = s.pos.z + Math.cos(s.yon) * gf; } // top göğüste
      if (s.kaleci && s.yatT > 0 && s.yatYan) { tz += s.yatYan * 0.75; ty = 0.3; } // uçarak tuttu: top yerde uzanan ellerinde
      var k = Math.min(1, dt * 22);
      var ox = top.pos.x, oz = top.pos.z;
      top.pos.x += (tx - top.pos.x) * k; top.pos.z += (tz - top.pos.z) * k; top.pos.y += (ty - top.pos.y) * k;
      top.pos.x = kis(top.pos.x, -HL + R, HL - R); top.pos.z = kis(top.pos.z, -HW - 0.3, HW + 0.3);
      top.vel.set((top.pos.x - ox) / dt, 0, (top.pos.z - oz) / dt);
      top.egri = 0; top.kaleIci = 0;
      topDondur(dt);
      return;
    }
    var v = top.vel, p = top.pos;
    var yerde = p.y <= R + 0.005 && v.y <= 0.05;
    if (!yerde) {
      v.y -= G * dt;
      var hd = 1 - 0.06 * dt; v.x *= hd; v.z *= hd;
    } else {
      v.y = 0; p.y = R;
      var hs = Math.hypot(v.x, v.z);
      if (hs > 0) { var yeni = Math.max(0, hs - (1.7 + 0.32 * hs) * dt); v.x *= yeni / hs; v.z *= yeni / hs; }
    }
    // falso (yanal ivme)
    if (top.egri) {
      var h = Math.hypot(v.x, v.z);
      if (h > 2) { v.x += -v.z / h * top.egri * dt; v.z += v.x / h * top.egri * dt; }
      top.egri *= Math.exp(-0.6 * dt);
      if (Math.abs(top.egri) < 0.05) top.egri = 0;
    }
    var px = p.x;
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    // yere sekme (çim yumuşak)
    if (p.y < R) {
      p.y = R;
      if (v.y < -1.3) {
        var g = -v.y; v.y = g * 0.45; v.x *= 0.86; v.z *= 0.86;
        if (g > 2.5 && top.sekmeT <= 0) { top.sekmeT = 0.15; emit('sekme', { x: p.x, y: 0, z: p.z, guc: Math.min(1, g / 10) }); }
      } else v.y = 0;
    }
    // kale ve direkler
    if (Math.abs(p.x) > HL - 1.2) direkler(px);
    // duvarlar (görünmez, yumuşak)
    if (top.kaleIci) agIci(dt);
    else {
      var zl = HW + 0.45 - R;
      if (p.z > zl) { p.z = zl; if (v.z > 0) { v.z = -v.z * 0.55; sekmeOl(); } }
      if (p.z < -zl) { p.z = -zl; if (v.z < 0) { v.z = -v.z * 0.55; sekmeOl(); } }
      var xl = HL + 0.25;
      if (Math.abs(p.x) > HL - R * 0.2 && Math.abs(px) <= HL - R * 0.2) {
        if (Math.abs(p.z) < KE / 2 - R * 0.6 && p.y < KY - R * 0.4) golGirisi(p.x > 0 ? 1 : 0);
      }
      if (!top.kaleIci) {
        if (p.x > xl) { p.x = xl; if (v.x > 0) { v.x = -v.x * 0.55; sekmeOl(); } }
        if (p.x < -xl) { p.x = -xl; if (v.x < 0) { v.x = -v.x * 0.55; sekmeOl(); } }
        // kale çizgisinin arkasındaki şerit: yan ağ ve çatı
        if (Math.abs(p.x) > HL && Math.abs(p.z) < KE / 2 + R) {
          if (p.y < KY + R && p.y > KY - 0.3) { p.y = KY + R; if (v.y < 0) v.y = -v.y * 0.4; }
          else if (p.y <= KY - 0.3) { p.z = (p.z > 0 ? 1 : -1) * (KE / 2 + R); v.z = -v.z * 0.4; }
        }
      }
    }
    // köşe ve kenarda sıkışmaya karşı hafif itiş
    if (!top.kaleIci) {
      var kenarda = Math.abs(p.z) > HW - 0.6 || Math.abs(p.x) > HL - 0.6;
      var hs2 = Math.hypot(v.x, v.z);
      if (kenarda && hs2 < 1.2 && p.y < R + 0.05) {
        v.x += (-p.x / (Math.abs(p.x) + 1)) * 2.2 * dt * (Math.abs(p.x) > HL - 0.6 ? 1 : 0.2);
        v.z += (-p.z / (Math.abs(p.z) + 1)) * 2.2 * dt * (Math.abs(p.z) > HW - 0.6 ? 1 : 0.2);
      }
    }
    topDondur(dt);
  }
  function sekmeOl() { var g = Math.hypot(top.vel.x, top.vel.z); if (g > 2 && top.sekmeT <= 0) { top.sekmeT = 0.15; emit('sekme', { x: top.pos.x, y: top.pos.y, z: top.pos.z, guc: Math.min(1, g / 12) }); } }

  function direkler(px) {
    var p = top.pos, v = top.vel;
    for (var k = 0; k < 2; k++) {
      var gx = k ? HL : -HL;
      if (Math.abs(p.x - gx) > 0.8) continue;
      // iki dikey direk + üst direk
      for (var j = 0; j < 3; j++) {
        var cx = gx, cy, cz;
        if (j < 2) { cz = j ? KE / 2 : -KE / 2; cy = kis(p.y, 0, KY); }
        else { cz = kis(p.z, -KE / 2, KE / 2); cy = KY; }
        var dx = p.x - cx, dy = p.y - cy, dz = p.z - cz, dd = Math.sqrt(dx * dx + dy * dy + dz * dz), en = R + DIREK;
        if (dd < en && dd > 1e-5) {
          var nx = dx / dd, ny = dy / dd, nz = dz / dd, vn = v.x * nx + v.y * ny + v.z * nz;
          p.x = cx + nx * en; p.y = cy + ny * en; p.z = cz + nz * en;
          if (vn < 0) {
            v.x -= 1.7 * vn * nx; v.y -= 1.7 * vn * ny; v.z -= 1.7 * vn * nz; top.egri = 0;
            if (top.direkT <= 0 && -vn > 1.5) { top.direkT = 0.3; emit('direk', { x: cx, y: cy, z: cz }); }
            if (top.atis) top.atis = null;
          }
        }
      }
    }
  }

  function golGirisi(kale) {
    // kale: 1 = onların kalesi (+x) → biz attık; 0 = bizim kale → onlar attı
    var takim = kale === 1 ? 0 : 1;
    if (S.durum !== 'oyun' && S.durum !== 'altin') { geriSek(kale); return; }
    if (kural.alistirma && takim === 1 && S.skor[1] >= S.skor[0]) {
      // kaybetmek yok: son anda direkten döner
      S.ihlalOnlendi = (S.ihlalOnlendi || 0) + 1;
      var bil = biz[4];
      if (Math.abs(top.pos.z) > KE / 2 - 0.8 || top.pos.y > KY - 0.5) {
        var dz = top.pos.z > 0 ? KE / 2 : -KE / 2;
        geriSek(kale); emit('direk', { x: -HL, y: Math.min(top.pos.y, KY), z: Math.abs(top.pos.z) > KE / 2 - 0.8 ? dz : top.pos.z });
      } else {
        // Bilbo son anda uzanıp yakalar
        bil.pos.x = -HL + 0.45; bil.pos.z = kis(top.pos.z, -KE / 2 + 0.4, KE / 2 - 0.4);
        top.pos.x = -HL + R; top.vel.set(0, 0, 0);
        var byon = top.pos.z > bil.pos.z ? 1 : -1;
        if (varAnim('ucarak_kurtar')) { ozel(bil, 'ucarak_kurtar', 1.0, { yon: -byon, yuk: kis((top.pos.y - 0.3) / 1.4, 0, 1) }); bil.yatT = 0.8; bil.yatYan = byon; bil.pos.z = kis(top.pos.z - byon * 0.7, -KE / 2 + 0.3, KE / 2 - 0.3); }
        else ozel(bil, 'kaleci_atla', 0.7, { yon: top.pos.z > 0 ? 1 : -1 });
        bil.dalis = null; sahipOl(bil); bil.tutT = 0; bil.tutLimit = 1.1; S.kurtaris[0]++;
        emit('kurtaris', { kaleci: 'bilbo', takim: 'biz' });
        if (varAnim('ucarak_kurtar')) { SAY.ucarak = (SAY.ucarak || 0) + 1; emit('ucarakKurtaris', { kim: 'bilbo', takim: 'biz', yon: -byon, pos: { x: top.pos.x, y: top.pos.y, z: top.pos.z } }); }
        emit('kaleciTuttu', { kim: 'bilbo', takim: 'biz' });
      }
      return;
    }
    top.kaleIci = kale === 1 ? 1 : -1;
    golOldu(takim);
  }
  function geriSek(kale) {
    var p = top.pos, v = top.vel, gx = kale === 1 ? HL - R : -HL + R;
    p.x = gx; v.x = -v.x * 0.6; v.z += rnd(-2, 2); top.egri = 0;
  }
  function agIci(dt) {
    var p = top.pos, v = top.vel, s = top.kaleIci, gx = s > 0 ? HL : -HL, arka = gx + s * (KD - R);
    var vurdu = 0;
    if (s * (p.x - arka) > 0) { vurdu = Math.abs(v.x); p.x = arka; v.x = -v.x * 0.15; }
    if (s * (p.x - gx) < 0) { p.x = gx + s * 0.02; if (s * v.x < 0) v.x = -v.x * 0.2; }
    var zl = KE / 2 - R; if (Math.abs(p.z) > zl) { vurdu = Math.max(vurdu, Math.abs(v.z)); p.z = kis(p.z, -zl, zl); v.z = -v.z * 0.15; }
    if (p.y > KY - R) { vurdu = Math.max(vurdu, Math.abs(v.y)); p.y = KY - R; v.y = -Math.abs(v.y) * 0.1; }
    var damp = Math.exp(-2.5 * dt); v.x *= damp; v.z *= damp;
    if (vurdu > 1.5 && top.agT <= 0) { top.agT = 0.25; emit('ag', { kale: s > 0 ? 'onlar' : 'biz', x: p.x, y: p.y, z: p.z, guc: Math.min(1, vurdu / 15) }); }
  }
  function topDondur(dt) {
    if (!top.mesh) return;
    top.mesh.position.copy(top.pos);
    var h = Math.hypot(top.vel.x, top.vel.z);
    if (h > 0.05) {
      _ax.set(top.vel.z, 0, -top.vel.x).normalize();
      _q.setFromAxisAngle(_ax, h * dt / R);
      top.mesh.quaternion.premultiply(_q);
    }
  }

  // ---------- top alma ----------
  function topAlma() {
    if (top.sahip || top.kaleIci || top.orta) return;
    var p = top.pos, hiz = top.vel.length();
    if (p.y > 1.0) return;
    // Pası hedefteki arkadaş karşılar; tam hattın üstündeki savunmacı yerden pası kesebilir.
    var bizimPas = top.pasHedef && top.pasHedef.takim === 0 && !top.pasHedef.kaleci && top.pasT > 0 && top.sonVuran && top.sonVuran.takim === 0;
    // Kademeli maçlarda rakip pasını kesmek için oyuncu pas yoluna girip kapma düğmesine basar.
    var onlarPas = (!kural.alistirma || S.skor[0] - S.skor[1] >= 2) && top.pasHedef && top.pasHedef.takim === 1 && !top.pasHedef.kaleci && top.pasT > 0 && top.sonVuran && top.sonVuran.takim === 1;
    for (var i = 0; i < oy.length; i++) {
      var o = oy[i];
      if (o.vurusBekle > 0 || o.kaleci || o.yavasT > 0) continue;
      if (onlarPas && o === kontrol && o.kesNiyet > 0 && d2(o.pos.x, o.pos.z, p.x, p.z) < 1.3 && p.y < 0.9) { o.kesNiyet = 0; sahipOl(o); return; } // farkla öndeyken bile PAS/ŞUT'a basan araya girebilir
      if (bizimPas && o.takim === 1 && (!kural.alistirma || S.golsuz < 55) && S.oyunT - top.vurT > .23 &&
          p.y < .72 && hiz < 9 && d2(o.pos.x, o.pos.z, p.x, p.z) < .70) {
        sahipOl(o); return;
      }
      if ((bizimPas || onlarPas) && o !== top.pasHedef) continue;
      if (onlarPas && o === top.pasHedef && d2(o.pos.x, o.pos.z, p.x, p.z) < 1.0) { sahipOl(o); return; }
      if (o.takim === 1 && top.sonVuran && top.sonVuran.takim === 0 && S.oyunT - (top.vurT || -9) < 0.4) continue; // bizim vuruştan hemen sonra dibindeki rakip aynı anda kapmasın
      if (bizimPas && o === top.pasHedef && d2(o.pos.x, o.pos.z, p.x, p.z) < 1.25) { sahipOl(o); return; } // alıcı biraz geniş alır (kesin alsın)
      var r = o === kontrol ? 1.1 : o.takim === 0 ? 0.62 : 0.55;
      if (o.takim === 1 && hiz > 9) continue;
      if (o.takim === 0 && o !== kontrol && hiz > 6 && top.pasHedef !== o && top.sonVuran && top.sonVuran.takim === 1) continue;
      if (p.y > 0.7 && !(o === kontrol)) continue;
      if (d2(o.pos.x, o.pos.z, p.x, p.z) < r) { sahipOl(o); return; }
    }
  }
  function sahipOl(o) {
    var onceki = top.sonVuran, eskiSahip = top.sahip;
    o.pastanAldi = top.bilincliPas && top.pasHedef === o && top.pasT > 0;
    top.bilincliPas = false;
    top.sahip = o; top.pasHedef = null; top.pasT = 0; top.atis = null; top.egri = 0; o.tutT = 0; o.bosT = 0; o.aldiT = S.oyunT; o.aldiKimden = onceki ? onceki.kim : null;
    o.koruma = o.takim === 1 ? (kural.alistirma ? (S.skor[0] - S.skor[1] >= 2 ? 1.4 : .9) : 1.0)
      : kural.topKoruma + (onceki && onceki.takim === 0 && onceki !== o ? .5 : 0); // yeni alan biraz korunur (top hemen el değiştirmesin); arkadaştan pas alan biraz daha uzun
    emit('topAl', { kim: o.kim });
    if (o.takim === 0 && !o.kaleci) yildizEkle(o.pastanAldi ? 15 : 5);
    if (o.takim === 0 && onceki && onceki.takim === 1 && !o.kaleci && !eskiSahip) { /* araya girme */ }
    if (o.takim === 0 && !o.kaleci) { kontrol = o; }
  }

  // ---------- top kapma ----------
  function kap(o, kimden) {
    if (!kimden || kimden.kaleci) return;
    top.sahip = null; sahipOl(o); kimden.yavasT = kimden.takim === 0 ? 0.4 : 0.7; kimden.kapBekle = 1.2; o.kapBekle = 0.8;
    emit('topKap', { kim: o.kim, kimden: kimden.kim });
    if (o.takim === 0) yildizEkle(15);
  }

  // ---------- kaleci ----------
  function kaleciGuncelle(p, dt) {
    var t = p.takim, s = t === 0 ? 1 : -1, gx = t === 0 ? -HL : HL;
    // açıyı daraltan konum: kale ortası ile top arasındaki çizgide; top yaklaştıkça 0,7 → 1,7 m öne çıkar
    var bxg = top.pos.x - gx, bzg = top.pos.z, bdg = Math.hypot(bxg, bzg) || 1;
    var cik = bdg < 3.5 ? 0.8 : 0.7 + kis((17 - bdg) / 11, 0, 1) * 1.0;
    var hx = gx + s * Math.max(0.55, Math.abs(bxg / bdg) * cik), hz = kis(bzg / bdg * cik * 1.6 + top.pos.z * 0.1, -KE / 2 * 0.7, KE / 2 * 0.7);
    // uçarak kurtarıştan sonra yerde kısa yatış, sonra kalkış (bu sırada kıpırdamaz; top elindeyse elinde kalır)
    if ((p.yatT > 0 || p.kalkT > 0) && top.atis && top.atis.kale === t && top.sahip !== p) { p.yatT = 0; p.kalkT = 0; p.ozelAnim = null; p.animT = 0; } // yeni şut geldi: hemen toparlanır
    if (p.yatT > 0) {
      p.yatT -= dt; p.istek.set(0, 0, 0);
      if (p.yatT <= 0) { p.kalkT = 0.5; if (varAnim('kalk')) ozel(p, 'kalk', 0.5); }
      return;
    }
    if (p.kalkT > 0) { p.kalkT -= dt; p.istek.set(0, 0, 0); if (top.sahip !== p) return; }
    // top bende: bekle ve arkadaşa at
    if (top.sahip === p) {
      p.tutT += dt; p.istek.set(0, 0, 0); p.yon = t === 0 ? Math.PI / 2 : -Math.PI / 2;
      if (p.tutT > (S.durum === 'oyun' || S.durum === 'altin' ? (p.tutLimit || 1.0) : 99)) {
        p.tutLimit = 0;
        var h = pasHedefiSec(p);
        if (h) {
          var dx = h.pos.x - p.pos.x, dz = h.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1, T = 0.6 + d * 0.04, vh = d / T * 0.9;
          top.pos.y = 0.9;
          vur(p, dx / d * vh, G * T / 2 * 0.8, dz / d * vh, 'degaj', 0.5);
          ozel(p, 'pas', 0.4);
          top.pasHedef = h; top.pasT = 2.5;
        }
      }
      return;
    }
    var a = top.atis;
    if (a && a.kale === t && !p.dalis) {
      a.gecen += dt;
      if (a.gecen >= a.gec) {
        var dz2 = a.z; if (a.yanlis) dz2 = -a.z * 0.8;
        var hedZ = kis(dz2, -KE / 2 + 0.3, KE / 2 - 0.3), yanUz = Math.abs(hedZ - p.pos.z), ySag = hedZ > p.pos.z ? 1 : -1;
        if (!a.kurtar && !a.yanlis) hedZ = a.z - ySag * rnd(0.55, 0.9); // gol: eldivenin hemen yanından geçer (gövdeden geçmez)
        var tip = 'atla';
        if (a.y > 1.45 && yanUz < 1.4 && !a.yanlis) tip = a.kurtar && Math.random() < 0.35 ? 'yumruk' : 'havada';
        else if ((yanUz > 1.55 || (yanUz > 1.1 && Math.random() < 0.45)) && (S.oyunT - (S.sonUcarakT == null ? -99 : S.sonUcarakT) > 22 || Math.random() < 0.2)) { tip = 'ucarak'; S.sonUcarakT = S.oyunT; } // uzak köşe: uçarak; yakın: kısa atlayış (her kurtarış uçarak olmasın)
        p.dalis = { z: hedZ, y: a.y, t: 0, yakala: a.kurtar, tip: tip, yan: ySag };
        var yonA = ySag * (t === 0 ? -1 : 1);
        if (tip === 'ucarak' && varAnim('ucarak_kurtar')) ozel(p, 'ucarak_kurtar', 1.1, { yon: yonA, yuk: kis((a.y - 0.3) / 1.4, 0, 1) });
        else if (tip === 'havada' && varAnim('havada_tut')) ozel(p, 'havada_tut', 0.9, {});
        else if (tip === 'yumruk' && varAnim('yumrukla')) ozel(p, 'yumrukla', 0.7, {});
        else { if (tip !== 'ucarak') tip = 'atla'; ozel(p, 'kaleci_atla', 0.9, { yon: yonA }); }
        p.dalis.tip = tip;
        if (tip === 'ucarak') emit('atlayis', { kim: p.kim, takim: t === 0 ? 'biz' : 'onlar', tur: 'ucarak' });
      }
    }
    // atış kaydı olmayan (sekme, dönen top) hızlı top kaleye giriyorsa rakip kaleci yine de geç kalarak atlar: gol ve tekrarı "kaleci uçtu ama yetişemedi" gibi görünsün
    if (t === 1 && !p.dalis && !(a && a.kale === t) && !top.sahip && !top.kaleIci && top.vel.x > 7 && top.pos.y < KY && (S.durum === 'oyun' || S.durum === 'altin')) {
      var tt = (gx - top.pos.x) / top.vel.x, zz = top.pos.z + top.vel.z * tt;
      if (tt > 0.08 && tt < 0.45 && Math.abs(zz) < KE / 2 - 0.1) {
        var ys = zz > p.pos.z ? 1 : -1;
        p.dalis = { z: kis(zz - ys * rnd(0.6, 0.9), -KE / 2 + 0.3, KE / 2 - 0.3), y: top.pos.y, t: 0, yakala: false, tip: 'atla', yan: ys };
        ozel(p, 'kaleci_atla', 0.9, { yon: ys }); SAY.gecDalis = (SAY.gecDalis || 0) + 1;
      }
    }
    if (p.dalis) {
      var dl = p.dalis; dl.t += dt;
      var hiz = dl.tip === 'ucarak' ? (dl.yakala ? 10 : 7.5) : dl.yakala ? 9 : 5.5;
      var ddz = dl.z - p.pos.z; p.istek.set((hx - p.pos.x) * 4, 0, kis(ddz * 9, -hiz, hiz));
      if (dl.yakala) {
        var dd = Math.hypot(top.pos.x - p.pos.x, top.pos.z - p.pos.z), dy = Math.abs(top.pos.y - Math.min(dl.y, 1.4));
        var cizgiye = Math.abs(top.pos.x - gx) < 1.7 && Math.abs(top.pos.z - p.pos.z) < 1.8 && top.pos.y < KY + 0.4;
        if ((dd < 1.25 && dy < 1.4 || cizgiye) && !top.sahip && !top.kaleIci) {
          S.kurtaris[t]++; if (t === 1) S.sonKurtarT = S.oyunT;
          if (S.sonAtis && S.sonAtis.sonSaniye) SAY.sonSaniye = (SAY.sonSaniye || 0) + 1;
          emit('kurtaris', { kaleci: p.kim, takim: t === 0 ? 'biz' : 'onlar' });
          var ucarak = dl.tip === 'ucarak', tk = t === 0 ? 'biz' : 'onlar';
          if (ucarak) { SAY.ucarak = (SAY.ucarak || 0) + 1; emit('ucarakKurtaris', { kim: p.kim, takim: tk, yon: dl.yan * (t === 0 ? -1 : 1), pos: { x: top.pos.x, y: top.pos.y, z: top.pos.z } }); }
          // eldivenle çeler: yumruk, ya da sert/köşe şutta uçarken top dışarı/yana seker (top gövdeden geçmez, elden döner)
          var ceL = dl.tip === 'yumruk' || (ucarak && Math.random() < 0.45);
          if (ceL) {
            SAY.celme = (SAY.celme || 0) + 1;
            var yz = (top.pos.z >= p.pos.z ? 1 : -1);
            if (ucarak) { var zf = top.pos.z - p.pos.z; if (Math.abs(zf) > 0.55) top.pos.z -= yz * Math.min(0.25, Math.abs(zf) - 0.55); } // top uzanan elden dönsün (görünmez duvardan değil)
            top.pos.x = gx + s * Math.max(0.5, Math.abs(top.pos.x - gx));
            top.vel.set(s * rnd(3.5, 6), dl.tip === 'yumruk' ? rnd(4, 6) : rnd(2, 3.5), yz * rnd(2.5, 5)); top.egri = 0;
            top.atis = null; top.sonVuran = p; top.vurT = S.oyunT; top.pasHedef = null; p.vurusBekle = 0.8;
            emit('vurus', { kim: p.kim, tur: 'degaj', guc: 0.4, x: top.pos.x, y: top.pos.y, z: top.pos.z, hedef: null });
          } else {
            sahipOl(p); p.tutT = 0; top.vel.set(0, 0, 0);
            emit('kaleciTuttu', { kim: p.kim, takim: tk });
            p.tutLimit = ucarak ? 1.1 : 1.7;
            if (!ucarak && dl.tip !== 'havada' && varAnim('kurtar')) ozel(p, 'kurtar', 1.6);
          }
          if (ucarak) { p.yatT = Math.max(0.25, 1.0 - dl.t); p.yatYan = dl.yan; }
          if (t === 0) yildizEkle(5);
          p.dalis = null;
          return;
        }
      }
      if (dl.t > (dl.tip === 'ucarak' ? 0.8 : 1.1)) { if (dl.tip === 'ucarak') { p.yatT = 0.2; p.yatYan = dl.yan; } p.dalis = null; }
      return;
    }
    // atış yoksa: konum al; yakın gevşek top → al
    var td = d2(top.pos.x, top.pos.z, p.pos.x, p.pos.z), ceza = Math.abs(top.pos.x - gx) < 5 && Math.abs(top.pos.z) < 6;
    // ara pası / boşta kaleye yuvarlanan top: kaleci rakipten önce yetişecekse çıkıp alır (yakındaki rakip varsa çıkmaz)
    if (!ceza && !top.sahip && Math.abs(top.pos.x - gx) < 8.5 && Math.abs(top.pos.z) < 5) {
      var ra = enYakin(t === 0 ? onlar : biz, top.pos.x, top.pos.z, true);
      if (!ra || ra.d > td * 1.25 + 1.2) ceza = true;
    }
    var hiz2 = Math.hypot(top.vel.x, top.vel.z);
    var rakipPasi = t === 1 && top.pasHedef && top.pasHedef.takim === 0 && top.pasT > 0; // bizim pasımızı rakip kaleci kapmaz
    if (!top.sahip && !top.kaleIci && ceza && hiz2 < 7 && top.pos.y < 1.3 && !(top.atis && top.atis.kale === t) && !rakipPasi && !top.orta) {
      kos(p, top.pos.x - p.pos.x, top.pos.z - p.pos.z, p.hizMax);
      if (td < 0.7 && p.vurusBekle <= 0) { sahipOl(p); p.tutT = 0; }
      return;
    }
    kos(p, hx - p.pos.x, hz - p.pos.z, p.hizMax * 0.8, 0.3);
    p.yonHedef = Math.atan2(top.pos.x - p.pos.x, top.pos.z - p.pos.z);
  }

  function kos(p, dx, dz, hiz, dur) {
    var d = Math.hypot(dx, dz), du = dur || 0.25;
    // yerine varan oyuncu küçük kaymalarla durup kalkmasın (kıpır kıpır görünmesin): durduysa hedef 0,7 m kaymadıkça bekler
    if (du >= 0.25 && p.yerde && !p.kaleci && d < du + 0.7) { p.istek.set(0, 0, 0); return; }
    p.yerde = false;
    if (d < du) { p.istek.set(0, 0, 0); if (du >= 0.25) p.yerde = true; return; }
    var k = Math.min(1, d / 1.4) * hiz;
    p.istek.set(dx / d * k, 0, dz / d * k);
  }

  // ---------- takım arkadaşı yapay zekâsı ----------
  function bizAI(p, dt) {
    var c = rakipCarpan();
    var bizde = top.sahip && top.sahip.takim === 0, onlarda = top.sahip && top.sahip.takim === 1;
    var bx = top.pos.x, bz = top.pos.z;
    var hx = p.ev[0] + bx * 0.55, hz = p.ev[1] * 0.9 + bz * 0.25;
    if (p.rol === 'defans') hx = kis(-HL + 5 + (bx + HL) * 0.35, -HL + 3, 2);
    if (p.rol === 'orta') hx = kis(bx - 2.5, -HL + 6, HL - 6);
    if (bizde) {
      var c0 = top.sahip;
      if (p.rol === 'forvet' || p.rol === 'kanat') {
        hx = kis(c0.pos.x + (p.rol === 'forvet' ? 5 : 3.5), -4, HL - 3.2);
        hz = p.rol === 'kanat' ? (c0.pos.z > 0 ? -4.5 : 4.5) : (c0.pos.z > 0 ? -1.5 : 1.5);
        if (p.kim === 'piril' && c0.kim === 'feza') hz = c0.pos.z > 0 ? -3.5 : 3.5;
      }
      if (p.rol === 'orta') { hx = c0.pos.x - 3; hz = c0.pos.z > 0 ? c0.pos.z - 5 : c0.pos.z + 5; }
      if ((kanattaMi(c0) || (yandanMi(c0) && c0.kim !== 'feza')) && p.rol !== 'defans') { // kanatta top: ceza sahasına koşu (Feza ortada, Pırıl arka direk, Hala ceza yayı)
        var ks = c0.pos.z > 0 ? 1 : -1;
        if (p.kim === 'feza') { hx = HL - 5; hz = ks * 0.6; }
        else if (p.rol === 'orta') { hx = HL - 8; hz = -ks * 1.5; }
        else { hx = HL - 3.6; hz = -ks * 2.2; }
        kos(p, hx - p.pos.x, hz - p.pos.z, p.hizMax * 0.95, 0.4); return;
      }
    }
    // pas verip koş (verdik-koştuk): pası veren arkadaş koşusunu kesmeden ileri doğru akar → takılmadan devam, verkaç için boşa çıkar
    if (top.sonVuran === p && S.oyunT - (top.vurT || -9) < 0.7 && S.sonVurusTur === 'pas' && !top.sahip) {
      var vh = Math.hypot(p.vel.x, p.vel.z);
      if (vh > 1) { var ix = p.vel.x / vh + 0.6, iz = p.vel.z / vh, il = Math.hypot(ix, iz) || 1; p.istek.set(ix / il * p.hizMax * 0.9, 0, iz / il * p.hizMax * 0.9); return; }
    }
    // pas bekleyen: topa koş
    if (top.pasHedef === p && !top.sahip) {
      var tx = top.pos.x + top.vel.x * 0.35, tz = top.pos.z + top.vel.z * 0.35;
      kos(p, tx - p.pos.x, tz - p.pos.z, p.hizMax, 0.05);
      return;
    }
    // ikinci en yakın: rakipte ya da boşta top varsa baskı
    if (!bizde) {
      var ey = enYakin(biz, bx, bz, true, kontrol);
      if (ey && ey.p === p && ey.d < 9) {
        if (onlarda) {
          kos(p, bx - p.pos.x, bz - p.pos.z, p.hizMax * 0.75, 0.6);
          // yumuşak top kapma
          if (ey.d < 0.95 && p.kapBekle <= 0 && !(top.sahip.koruma > 0) && !top.sahip.kaleci && Math.random() < 0.25 * dt) kap(p, top.sahip);
        } else kos(p, bx - p.pos.x, bz - p.pos.z, p.hizMax * 0.85, 0.05);
        return;
      }
    }
    // Pırıl: havadan gelen topa süzülüş
    if (p.kim === 'piril' && !top.sahip && top.pos.y > 0.8 && top.pos.y < 2.4 && top.pos.x > 5 && p.vurusBekle <= 0) {
      var hd = d2(p.pos.x, p.pos.z, top.pos.x, top.pos.z);
      if (hd < 0.9 && top.sonVuran && top.sonVuran.takim === 0 && S.oyunT > (S.kafaT || 0) && !top.orta) { kafaVur(p); return; }
      if (hd < 6) { kos(p, top.pos.x + top.vel.x * 0.3 - p.pos.x, top.pos.z + top.vel.z * 0.3 - p.pos.z, p.hizMax, 0.05); return; }
    }
    // top rakip yarısındayken öndekiler topa yakın kalır (ekranda görünür, kontrol uzaktaki birine geçmez)
    if ((p.rol === 'forvet' || p.rol === 'kanat' || p.rol === 'orta') && bx > 2) hx = Math.max(hx, bx - (p.rol === 'orta' ? 7.5 : 6));
    hx = kis(hx, -HL + 2, HL - 2.5); hz = kis(hz, -HW + 1.2, HW - 1.2);
    kos(p, hx - p.pos.x, hz - p.pos.z, p.hizMax * 0.8, 0.5);
    // pas için el kaldır
    if (bizde && p.elT <= 0 && Math.random() < 0.7 * dt) {
      var yr = enYakin(onlar, p.pos.x, p.pos.z, false);
      if (!yr || yr.d > 2.5) { p.elT = 2.2; ozel(p, 'el', 0.9); } // boştayım, pas ver!
    }
  }

  // ---------- rakip yapay zekâsı ----------
  function onlarAI(p, dt) {
    var c = rakipCarpan(), hz0 = p.hizMax * c;
    var bx = top.pos.x, bz = top.pos.z;
    var bizde = top.sahip && top.sahip.takim === 0, onlarda = top.sahip && top.sahip.takim === 1;
    if (top.sahip === p) {
      // dripling: bizim kaleye doğru, yavaş
      var hedefZ = kis(p.pos.z * 0.7 + Math.sin(S.sayac * 0.7 + p.ev[1]) * 2.5, -HW + 2, HW - 2);
      var yak = enYakin(biz, p.pos.x, p.pos.z, true);
      if (yak && yak.d < 2.5 && yak.p.pos.x < p.pos.x) hedefZ = p.pos.z + (yak.p.pos.z > p.pos.z ? -3 : 3);
      // çalım: önündeki savunmacıyı ara sıra yandan kısa bir hızlanmayla geçer
      if (p.calT > 0) { p.calT -= dt; hedefZ = p.pos.z + p.calYon * 3; }
      else if (yak && yak.d < 1.9 && yak.p.pos.x < p.pos.x && (p.calBekle || 0) <= 0 && Math.random() < 1.2 * dt) {
        p.calT = 0.55; p.calYon = yak.p.pos.z > p.pos.z ? -1 : 1; p.calBekle = 3; p.koruma = Math.max(p.koruma || 0, 0.45); SAY.calim = (SAY.calim || 0) + 1;
      }
      if (p.calBekle > 0) p.calBekle -= dt;
      kos(p, -HL + 3 - p.pos.x, hedefZ - p.pos.z, hz0 * (p.calT > 0 ? 1.2 : 0.95));
      p.kararT -= dt;
      if (p.kararT <= 0) {
        p.kararT = rnd(0.3, 0.6);
        var baski = yak && yak.d < 2.6;
        // rakip şutu seyrek: takım şutları arasında bekleme (Feza zorlandıkça uzar) — çocuk sürekli kalesinde top görmesin
        var sutHazir = S.oyunT > (S.rakipSutT || 0);
        if (sutHazir && kanattaMi(p) && Math.random() < 0.3) { // kanattan orta: forvet kafaya koşar
          var oh = ortaHedefi(p); if (oh) { S.rakipSutT = S.oyunT + kural.sutArasi + .5 + (kural.alistirma ? Math.min(2.5, S.golsuz / 30) : 0); orta(p, oh); return; }
        }
        var iyiYer = p.pos.x < -HL + 9 && Math.abs(p.pos.z) < 5;
        var acikKose = iyiYer && (!baski || yak.p.pos.x > p.pos.x + .4);
        if (p.pos.x < -HL + 14 && sutHazir && (acikKose || Math.random() < (iyiYer ? .68 : p.pos.x > -HL + 11 ? .12 : .30))) {
          S.rakipSutT = S.oyunT + kural.sutArasi + (kural.alistirma ? Math.min(2.5, S.golsuz / 30) + (S.skor[1] >= S.skor[0] ? 1 : 0) : 0);
          sut(p, 0.5, false); return;
        }
        if ((iyiYer && !sutHazir && baski) || (baski && Math.random() < 0.6) || Math.random() < 0.16) {
          var h = pasHedefiSec(p); if (h && (baski || h.pos.x < p.pos.x - 1)) { pasVer(p, h, hatAcikMi(p.pos.x, p.pos.z, h.pos.x, h.pos.z, biz) < 0.9); return; } // boşsa yalnız ileri pas
        }
        if (!iyiYer && Math.random() < 0.045) { // beceriksiz-sevimli: top ayağından kaçar
          vur(p, Math.sin(p.yon) * 4.5, 0.6, Math.cos(p.yon) * 4.5, 'pas', 0.2); p.vurusBekle = 0.8; return;
        }
      }
      return;
    }
    if (top.pasHedef === p && !top.sahip) { kos(p, bx + top.vel.x * 0.3 - p.pos.x, bz + top.vel.z * 0.3 - p.pos.z, hz0, 0.05); return; }
    if (S.baslamaBekle > 0) { kos(p, Math.max(p.ev[0], 3.4) - p.pos.x, p.ev[1] - p.pos.z, hz0 * 0.6, 0.3); return; } // başlama vuruşu: yuvarlağın dışında bekle
    var ey = enYakin(onlar, bx, bz, true);
    if (!onlarda && ey && ey.p === p) {
      var surucu = bizde ? top.sahip : null;
      var kestir = surucu && !surucu.kaleci && ey.d < 7 ? kural.reaksiyon : 0;
      var kesX = kestir ? Math.min(HL - 1, bx + Math.max(0, surucu.vel.x) * kestir + .35) : bx;
      var kesZ = kestir ? bz + surucu.vel.z * kestir : bz;
      kos(p, kesX - p.pos.x, kesZ - p.pos.z, hz0, bizde ? .25 : .05);
      // penguenler topa karın üstü kayarak girer (yalnız görünüş; kapma şansı aynı)
      if (S.rakip === 'penguen' && ey.d < 2.4 && ey.d > 1.2 && !(p.kayT > 0) && (p.kayBekle || 0) <= 0 && Math.random() < 0.8 * dt) {
        p.kayT = 0.55; p.kayBekle = 3.5;
        if (window.KARAKTER && KARAKTER.animler && KARAKTER.animler.indexOf('kay') >= 0) ozel(p, 'kay', 0.6); else ozel(p, 'pas', 0.5);
      }
      if (p.kayT > 0) { p.kayT -= dt; var kd2 = Math.max(0.1, ey.d); p.istek.set((bx - p.pos.x) / kd2 * hz0 * 1.5, 0, (bz - p.pos.z) / kd2 * hz0 * 1.5); }
      if (p.kayBekle > 0) p.kayBekle -= dt;
      if (bizde && ey.d < 1.45 && p.kapBekle <= 0) {
        var oran = top.sahip.kim === 'feza' ? 1.65 : 1.9; // rakip arada topu kapıp atak yapsın
        if (top.sahip.koruma > 0) oran = 0;
        if (!kural.alistirma) oran *= kural.pres;
        else {
          if (S.skor[0] - S.skor[1] >= 2) oran *= 1.5;
          if (S.golsuz > 60) oran *= .5;
        }
        if (Math.random() < oran * dt) kap(p, top.sahip);
      }
      return;
    }
    // mevki
    var hx = p.ev[0] + bx * 0.5, hz = p.ev[1] * (S.rakip === 'ayi' ? 0.6 : 0.85) + bz * 0.25; // ayıcıklar tombul tombul omuz omuza
    if (onlarda) {
      var c0 = top.sahip;
      if (p.rol === 'forvet' || p.rol === 'kanat') {
        hx = c0.pos.x - (p.rol === 'forvet' ? 4 : 3);
        var tersKanat = Math.abs(c0.pos.z) > 1.4 ? (c0.pos.z > 0 ? -1 : 1) : (p.ev[1] < 0 ? -1 : 1);
        hz = p.rol === 'kanat' ? tersKanat * (HW - 3) : c0.pos.z * .3;
      }
      if (kanattaMi(c0) && (p.rol === 'forvet' || p.rol === 'orta')) { hx = -HL + (p.rol === 'forvet' ? 4.5 : 7.5); hz = (c0.pos.z > 0 ? -1 : 1) * (p.rol === 'forvet' ? 0.6 : 1.8); }
      if (p.rol === 'orta' && !kanattaMi(c0)) { hx = c0.pos.x + 2.5; hz = c0.pos.z + (c0.pos.z > 0 ? -4 : 4); } // destek: arkada pas için boşta
    }
    if (p.rol === 'defans') hx = kis(HL - 5 - (HL - bx) * 0.3, -2, HL - 3);
    if (bizde && top.sahip.pos.x > -2) {
      // savunma: biri top ile kale arasına girer, orta saha da yaklaşır
      if (p.rol === 'defans') { hx = Math.min(HL - 1.8, top.sahip.pos.x + 2.6); hz = top.sahip.pos.z * 0.55; }
      if (p.rol === 'orta') {
        var alici = top.sahip === biz[0] ? biz[1] : biz[0];
        hx = kis(bx + (alici.pos.x - bx) * .65 + .8, bx + 1, HL - 2.2);
        hz = bz + (alici.pos.z - bz) * .65;
      }
      hx = kis(hx, -HL + 2.5, HL - 1.8); hz = kis(hz, -HW + 1.2, HW - 1.2);
      kos(p, hx - p.pos.x, hz - p.pos.z, hz0 * 0.85, 0.3);
      if (d2(p.pos.x, p.pos.z, bx, bz) < 0.9 && p.kapBekle <= 0 && !(top.sahip.koruma > 0) && Math.random() < 0.3 * dt) kap(p, top.sahip);
      return;
    }
    hx = kis(hx, -HL + 2.5, HL - 2); hz = kis(hz, -HW + 1.2, HW - 1.2);
    kos(p, hx - p.pos.x, hz - p.pos.z, hz0 * 0.75, 0.5);
  }

  // ---------- kontrol edilen oyuncu ----------
  function kontrolGuncelle(p, dt) {
    var gx = girdi.x, gz = girdi.z, gl = Math.hypot(gx, gz);
    if (gl > 1) { gx /= gl; gz /= gl; gl = 1; }
    var hiz = p.hizMax * (top.sahip === p ? 0.86 : 1);
    if (gl > 0.08) {
      bosGirdiT = 0;
      // gevşek top yakın ve aynı yöndeyse hafif mıknatıs
      if (!top.sahip) {
        var dx = top.pos.x - p.pos.x, dz = top.pos.z - p.pos.z, d = Math.hypot(dx, dz);
        if (top.pasHedef === p && d > 0.1) { gx = gx * 0.35 + dx / d * 0.65; gz = gz * 0.35 + dz / d * 0.65; } // pas bana geliyor: topa yönel
        else if (d < 3 && d > 0.1 && (dx * gx + dz * gz) / d > 0.55 * gl) { gx = gx * 0.6 + dx / d * 0.4 * gl; gz = gz * 0.6 + dz / d * 0.4 * gl; }
        else if (d > 9 && !ekrandaMi(p.pos)) { gx = gx * 0.4 + dx / d * 0.6; gz = gz * 0.4 + dz / d * 0.6; } // ekrandan çıkacak kadar uzaklaştıysa topa doğru çekilir
      }
      p.istek.set(gx * hiz, 0, gz * hiz);
    } else {
      bosGirdiT += dt;
      p.istek.set(0, 0, 0);
      // dokunulmuyorsa: çok yakındaki gevşek topa kendisi uzan
      // dokunulmuyorsa boştaki topa kendiliğinden yavaşça yürür (yakınsa biraz daha hızlı)
      if (top.pasHedef === p && !top.sahip) {
        // pas bana geliyor: topa doğru koşup kesin karşıla
        kos(p, top.pos.x + top.vel.x * 0.35 - p.pos.x, top.pos.z + top.vel.z * 0.35 - p.pos.z, hiz, 0.05);
      } else if (!top.sahip && !top.kaleIci && (S.durum === 'oyun' || S.durum === 'altin')) {
        var dtop = d2(p.pos.x, p.pos.z, top.pos.x, top.pos.z);
        kos(p, top.pos.x - p.pos.x, top.pos.z - p.pos.z, hiz * (dtop < 2.5 ? 0.6 : 0.4), 0.05);
      }
      // Feza olmayan topçu bir süre (2,6 sn) dokunulmazsa topu Feza'ya verir (pası hemen geri almaz)
      if (kural.alistirma && top.sahip === p && p.kim !== 'feza' && bosGirdiT > 1.6 && S.oyunT - (p.aldiT || 0) > 2.6 && !OTO) { pasVer(p, biz[0], false); yildizEkle(5); bosGirdiT = 0; }
    }
    // düğmeler
    var pasBas = girdi.pas && !onceki.pas, sutBas = girdi.sut && !onceki.sut, sutBirak = !girdi.sut && onceki.sut;
    if (top.orta && !top.sahip && (pasBas || sutBas)) { if (top.orta.hedef === p) top.orta.basti = true; pasBas = false; sutBas = false; } // orta geliyor: düğme = kafa vur!
    // kanattan (kale çizgisine yakın) PAS ya da dar açıdan ŞUT → ceza sahasındaki arkadaşa orta (kafa golü fırsatı)
    if (top.sahip === p && (pasBas || (kural.alistirma && sutBas && !S.yildizHazir && Math.abs(p.pos.z) > 3.8 && p.pos.x > HL - 7.5 && Math.random() < 0.65)) && kanattaMi(p)) {
      var oh = ortaHedefi(p); if (oh) { orta(p, oh); yildizEkle(10); pasBas = false; sutBas = false; sutBasT = -1; }
    }
    if (pasBas) {
      if (top.sahip === p) {
        var h = pasHedefiSec(p, gx, gz);
        if (h) {
          var lob = hatAcikMi(p.pos.x, p.pos.z, h.pos.x, h.pos.z, onlar) < 0.9 || (h.kim === 'piril' && h.pos.x > HL - 12 && Math.random() < 0.6);
          pasVer(p, h, lob, true);
        }
      } else if (top.sahip && top.sahip.takim === 1) {
        kapDene(p);
      } else if (!top.sahip && d2(p.pos.x, p.pos.z, top.pos.x, top.pos.z) < 1.4 && top.pos.y < 1.2) {
        sahipOl(p); var h2 = pasHedefiSec(p, gx, gz); if (h2) pasVer(p, h2, false, true);
      } else if (!top.sahip && top.pasHedef && top.pasHedef.takim === 1 && top.sonVuran && top.sonVuran.takim === 1 && top.pos.y < 1.2) {
        p.kesNiyet = 0.9; // rakip pası yolda: PAS = araya gir (topa uzanır, ulaşınca alır — farkla öndeyken de)
      } else if (!top.sahip && !top.kaleIci) {
        p.pasNiyet = 1.3; p.pasNiyetBit = S.oyunT + 1.3; p.sutNiyet = 0; // boş top uzakta: PAS = topa koş, ilk dokunuşta arkadaşa ver ("bastım, olmadı" olmasın)
      }
    }
    if (top.sahip === p) {
      if (sutBas && S.yildizHazir) { yildizSutu(p); sutBasT = -1; }
      else if (sutBas) sutBasT = 0;
      if (sutBasT >= 0) {
        sutBasT += dt; sutGuc = Math.min(1, sutBasT / 0.8);
        if (sutBirak || sutBasT > 1.3) { sut(p, sutGuc, false); sutBasT = -1; sutGuc = 0; }
      }
    } else {
      // top bizde değilken ŞUT: rakipteyse PAS gibi topu kapar; boştaysa topa koşup ilk dokunuşta vurur
      if (sutBas) {
        if (top.sahip && top.sahip.takim === 1) kapDene(p);
        else if (!top.sahip) { p.sutNiyet = 1.3; if (top.pasHedef && top.pasHedef.takim === 1) p.kesNiyet = 0.9; }
      }
      sutBasT = -1; sutGuc = 0;
    }
    niyetler(p, dt, gl, hiz);
    // ceza sahası yakınında topu alan arkadaş çoğunlukla Feza'ya verir (Feza boşa çıkar, golü o atar)
    if (kural.alistirma && top.sahip === p && p.kim !== 'feza' && p.pos.x > HL - 13 && gl < .16 && !girdi.pas && !girdi.sut && sutBasT < 0) {
      p.tutT += dt;
      if (p.tutT > (p.aldiKimden === 'feza' ? 2.6 : 0.6)) { // Feza'dan yeni aldıysa hemen geri vermez (pas boşa çıkmasın)
        p.tutT = -99;
        var fz = biz[0], fr = enYakin(onlar, fz.pos.x, fz.pos.z, true);
        var ortaYeri = kanattaMi(p) || (yandanMi(p) && Math.abs(p.pos.z - fz.pos.z) > 2.2); // yandan da orta: kafa golü maçta 1-2 kez kendiliğinden olsun
        if (ortaYeri && Math.abs(fz.pos.z) < 4.5 && fz.pos.x > HL - 10 && fz.pos.x < HL - 2.5 && Math.random() < (kanattaMi(p) ? 0.75 : 0.4) && (kanattaMi(p) || S.oyunT > (S.sonOrtaT || -99) + 12)) { S.sonOrtaT = S.oyunT; orta(p, fz); yildizEkle(10); }
        else if (Math.random() < 0.8 && (!fr || fr.d > 1.2) && d2(fz.pos.x, fz.pos.z, p.pos.x, p.pos.z) < 14) { pasVer(p, fz, hatAcikMi(p.pos.x, p.pos.z, fz.pos.x, fz.pos.z, onlar) < 1.0); yildizEkle(10); }
      }
    }
    if (p.sutNiyet > 0) {
      p.sutNiyet -= dt;
      if (top.sahip === p) { p.sutNiyet = 0; sut(p, 0.55, false); }
      else if (top.sahip) p.sutNiyet = 0;
      else if (gl < 0.08) kos(p, top.pos.x - p.pos.x, top.pos.z - p.pos.z, hiz, 0.05);
    }
    if (p.pasNiyet > 0) {
      p.pasNiyet = Math.min(p.pasNiyet - dt, (p.pasNiyetBit || 0) - S.oyunT); // eski (başka oyuncudayken kalmış) niyet sonradan tetiklenmesin
      if (top.sahip === p) { p.pasNiyet = 0; var h3 = pasHedefiSec(p, gx, gz); if (h3) pasVer(p, h3, hatAcikMi(p.pos.x, p.pos.z, h3.pos.x, h3.pos.z, onlar) < 0.9, true); }
      else if (top.sahip || p.sutNiyet > 0) p.pasNiyet = 0;
      else if (gl < 0.08) kos(p, top.pos.x - p.pos.x, top.pos.z - p.pos.z, hiz, 0.05);
    }
    // yalnız parmakla sürükleyen çocuk: topla kalenin dibinde kaleye doğru koşup ~0,9 sn düğmeye basmadıysa kendiliğinden orta güçte şut
    if (kural.alistirma && top.sahip === p && !OTO && sutBasT < 0 && (S.durum === 'oyun' || S.durum === 'altin') && p.pos.x > HL - 9.5 && Math.abs(p.pos.z) < 5.5 && gx > 0.2 && S.oyunT - (p.aldiT || 0) > 0.4) {
      otoSutT += dt;
      if (otoSutT > (p.pos.x > HL - 4 ? 0.45 : 0.75)) { otoSutT = 0; sut(p, 0.6, false); SAY.otoSut = (SAY.otoSut || 0) + 1; }
    } else otoSutT = 0;
    if (girdi.pas || girdi.sut) otoSutT = -0.6; // düğmeye basan çocuğun kontrolünü bozmasın
    if (p.atilT > 0) { p.atilT -= dt; p.istek.multiplyScalar(1.4); }
  }

  function kapDene(p) {
    var d3 = d2(p.pos.x, p.pos.z, top.pos.x, top.pos.z);
    if (d3 < 1.7 && !top.sahip.kaleci && !(top.sahip.koruma > 0)) { kap(p, top.sahip); p.kapNiyet = 0; } // oyuncu ışınlanmaz: top ayağına kayar (topGuncelle yumuşak çeker)
    else { p.kapNiyet = 1.5; p.atilT = 0.3; } // mıknatıs: topa koşar, yetişince kapar
  }
  function niyetler(p, dt, gl, hiz) {
    if (p.kesNiyet > 0) {
      p.kesNiyet -= dt;
      if (top.sahip) p.kesNiyet = 0;
      else if (gl < 0.08 && !(p.sutNiyet > 0)) { var pt = 0.3; kos(p, top.pos.x + top.vel.x * pt - p.pos.x, top.pos.z + top.vel.z * pt - p.pos.z, hiz, 0.05); }
    }
    if (p.kapNiyet > 0) {
      p.kapNiyet -= dt;
      if (!top.sahip || top.sahip.takim !== 1 || top.sahip.kaleci) p.kapNiyet = 0;
      else {
        if (gl < 0.08) kos(p, top.pos.x - p.pos.x, top.pos.z - p.pos.z, hiz, 0.05);
        if (d2(p.pos.x, p.pos.z, top.pos.x, top.pos.z) < 1.7 && !(top.sahip.koruma > 0)) kapDene(p);
      }
    }
  }

  // ---------- hareket ----------
  function hareket(p, dt) {
    if (p.yavasT > 0) { p.yavasT -= dt; p.istek.multiplyScalar(p.takim === 0 ? 0.6 : 0.35); } // top elinden alınan Feza'nın koşusu kısa ve hafif yavaşlar (parmak altında "takıldı" hissi olmasın)
    var ivme = p.kaleci && p.dalis ? 16 : 9;
    var k = Math.min(1, ivme * dt);
    p.vel.x += (p.istek.x - p.vel.x) * k; p.vel.z += (p.istek.z - p.vel.z) * k;
    p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt;
    var xl = p.kaleci ? HL - 0.2 : HL - 0.4;
    p.pos.x = kis(p.pos.x, -xl, xl); p.pos.z = kis(p.pos.z, -HW + 0.4, HW - 0.4);
    var h = Math.hypot(p.vel.x, p.vel.z);
    var hedefYon = h > 0.35 ? Math.atan2(p.vel.x, p.vel.z) : (p.yonHedef != null ? p.yonHedef : p.yon);
    if (p.kaleci && (p.dalis || p.yatT > 0 || p.kalkT > 0)) { hedefYon = p.takim === 0 ? Math.PI / 2 : -Math.PI / 2; p.yon = hedefYon; } // dalışta sahaya dönük kalır
    if (p.ucanSon > 0) { hedefYon = p.yon; } // uçan kafada yön sabit (başıyla topa)
    if (top.sahip === p && h < 0.35 && !p.kaleci) hedefYon = p.yon;
    var fark = hedefYon - p.yon; while (fark > Math.PI) fark -= 2 * Math.PI; while (fark < -Math.PI) fark += 2 * Math.PI;
    p.yon += fark * Math.min(1, dt * (top.sahip === p ? 9 : 7));
    p.yonHedef = null;
  }
  function ayir() {
    for (var tur = 0; tur < 2; tur++) // iki tur: üç oyuncu üst üste yığıldığında da tam ayrılsın (Feza+Pırıl+tavşan tek gövde görünüyordu)
    for (var i = 0; i < oy.length; i++) for (var j = i + 1; j < oy.length; j++) {
      var a = oy[i], b = oy[j], dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = dx * dx + dz * dz;
      var en = a.takim !== b.takim ? 1.0 : 0.8; // rakipler birbirinin içine girmesin (Feza'nın iri başı yüzünden 0,85'te üst üste binmiş görünüyordu)
      if (d < en * en && d > 1e-6) {
        d = Math.sqrt(d); var it = (en - d) * 0.5, nx = dx / d, nz = dz / d;
        var wa = top.sahip === a ? 0.3 : 1, wb = top.sahip === b ? 0.3 : 1;
        a.pos.x -= nx * it * wa; a.pos.z -= nz * it * wa; b.pos.x += nx * it * wb; b.pos.z += nz * it * wb;
      }
    }
  }
  function gorselGuncelle(p, dt) {
    var g = p.k.grup;
    // çizim ara değerlemesi için önceki/son adım konumu (OYUN.ara); ışınlanmada (dizilis, kupa) atlama
    var ny = p.ucusT > 0 ? Math.sin(Math.max(0, p.ucusT - dt) / 0.6 * Math.PI) * 0.5 : 0;
    if (p.gx == null || Math.abs(p.pos.x - p.gx) + Math.abs(p.pos.z - p.gz) > 1.5) { p.gx0 = p.pos.x; p.gz0 = p.pos.z; p.gy0 = ny; }
    else { p.gx0 = p.gx; p.gz0 = p.gz; p.gy0 = p.gy; }
    p.gx = p.pos.x; p.gz = p.pos.z; p.gy = ny;
    g.position.x = p.pos.x; g.position.z = p.pos.z;
    if (p.ucusT > 0) { p.ucusT -= dt; } g.position.y = ny;
    if (p.k.bakis) { try { p.k.bakis(p.yon); } catch (e) { } } else g.rotation.y = p.yon;
    if (p.animT > 0) { p.animT -= dt; if (p.animT <= 0) p.ozelAnim = null; }
    if (p.elT > 0) p.elT -= dt;
    if (!p.ozelAnim) {
      var h = Math.hypot(p.vel.x, p.vel.z);
      // koş ↔ dur arasında gidip gelmesin (eşik aralığı): koşan 0,22'nin altına inince durur, duran 0,6'yı geçince koşar
      var kosuyor = p.anim === 'kos' || p.anim === 'dripling';
      var esik = kosuyor ? 0.22 : 0.6;
      // yön değiştirirken hız bir anlığına sıfırdan geçer: koşu hemen "dur"a dönmesin (0,18 sn bekler)
      if (kosuyor && h <= esik) { p.durT = (p.durT || 0) + dt; if (p.durT < 0.18) h = esik + 0.01; } else p.durT = 0;
      if (p.kaleci && (h < 0.7 || (p.anim === 'kaleci_bekle' && h < 1.8) || top.sahip === p && h < 0.6)) anim(p, top.sahip === p ? 'dur' : 'kaleci_bekle'); // kaleci küçük yan adımlarda hazır duruşta kayar (koş-bekle arasında gidip gelmez)
      else if (top.sahip === p && h > (kosuyor ? 0.2 : 0.35)) anim(p, 'dripling', { hiz: Math.min(1.3, h / 5) });
      else if (h > esik) anim(p, 'kos', { hiz: Math.min(1.3, h / 5) });
      else anim(p, 'dur');
    }
    try { if (p.k.guncelle) p.k.guncelle(dt, p.vel); } catch (e) { hata(e); }
  }

  // ---------- akış ----------
  function durumYap(d) { S.durum = d; S.durumT = 0; OYUN.durum = d; emit('durum', d); }

  function baslamaDizilisi(baslatan) {
    for (var i = 0; i < oy.length; i++) {
      var p = oy[i], x = p.ev[0], z = p.ev[1];
      if (p.takim === 0) x = Math.min(x, -1.2); else x = Math.max(x, 1.2);
      p.pos.set(x, 0, z); p.vel.set(0, 0, 0); p.dalis = null; p.ozelAnim = null; p.animT = 0; p.ucusT = 0; p.yatT = 0; p.kalkT = 0; p.ucanT = 0;
      p.yon = p.takim === 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    var b = baslatan === 0 ? biz[0] : onlar[0];
    b.pos.set(baslatan === 0 ? -0.55 : 0.55, 0, 0);
    top.pos.set(0, R, 0); top.vel.set(0, 0, 0); top.sahip = null; top.kaleIci = 0; top.atis = null; top.pasHedef = null; top.egri = 0; S.yildizBekle = null; top.orta = null;
    sahipOl(b);
    S.sonUzakSut = -99;
    kontrol = baslatan === 0 ? biz[0] : biz[0];
    b.tutT = 0;
    S.baslamaBekle = baslatan === 0 ? 2.2 : 0; // bizim başlama vuruşumuzda rakipler ilk dokunuşa (ya da ~2 sn) kadar orta yuvarlağın dışında bekler
  }

  function basla(rakip) {
    S.rakip = Object.prototype.hasOwnProperty.call(MAC, rakip) ? rakip : 'penguen';
    kural = MAC[S.rakip];
    S.kazanan = OYUN.kazanan = null;
    olculeriAl();
    BIZ_T[4].ev[0] = -HL + 0.7; ONLAR_T[4].ev[0] = HL - 0.7;
    S.basladi = true; S.skor = [0, 0]; S.devre = 1; S.kalan = SURE; S.golsuz = 0; S.yildiz = 0; S.yildizHazir = false; S.yildizSay = 0; S.yildizKilit = 0; S.kafaT = 0; S.sonBuyukEk = -9; S.sonOrtaT = -99; S.sonKurtarT = null; S.sonUcarakT = null; for (var sk in SAY) delete SAY[sk]; S.kurtarKarar = [0, 0]; S.sahiplik = [0, 0];
    S.golBiz = 0; S.golFeza = 0; S.golOnlar = 0; S.ihlal = 0; S.ihlalOnlendi = 0; S.takilma = 0; S.kenar = 0; S.altinT = 0; S.kupaT = -1;
    S.direkSay = 0; S.sutSay = [0, 0]; S.kurtaris = [0, 0]; S.molada = false; S.sayac = 0; S.golsuzSut = 0; S.rakipSutT = 0;
    S.surprizler = [rnd(25, SURE * 0.9), SURE + rnd(20, SURE * 0.8)];
    S.oyunT = 0; S.gecenToplam = 0;
    takimlariKur();
    baslamaDizilisi(0);
    // kısa tanıtım: takımlar yerinde zıplar/el sallar, sonra düdük
    durumYap('tanitim');
    S.tanitimSure = (ATLA || OTO) ? 1.2 : 3.2;
    for (var i = 0; i < oy.length; i++) {
      var p = oy[i]; if (p.kaleci) continue;
      ozel(p, p.takim === 0 ? (i % 2 ? 'zipla' : 'el') : 'sevin', S.tanitimSure + 0.3);
      p.yon = 0; // kameraya dön
    }
    try { if (window.KAMERA && KAMERA.odak) KAMERA.odak({ x: 0, y: 0.8, z: 0 }, { uzaklik: 13, sure: S.tanitimSure, aci: 20 }); } catch (e) { hata(e); }
    emit('sure', { kalan: Math.ceil(S.kalan), devre: S.devre });
    yayinla();
  }
  function tanitimBitir() {
    for (var i = 0; i < oy.length; i++) { oy[i].ozelAnim = null; oy[i].animT = 0; oy[i].yon = oy[i].takim === 0 ? Math.PI / 2 : -Math.PI / 2; }
    try { if (window.KAMERA && KAMERA.odak) KAMERA.odak(null); } catch (e) { }
    onceki.pas = true; onceki.sut = true; sutBasT = -1;
    durumYap('oyun');
    emit('duduk', { tur: 'basla' });
  }

  function golOldu(takim) {
    S.skor[takim]++;
    var kim = top.sonVuran ? top.sonVuran.kim : (takim === 0 ? 'feza' : 'r1');
    if (top.sonVuran && top.sonVuran.takim !== takim) kim = takim === 0 ? 'feza' : 'r1';
    var yildiz = !!(top.atis && top.atis.yildiz) || (olaylar.indexOf('yildizSutu') >= 0 && S._sonYildizT > S.oyunT - 3);
    SAY['gol_' + (S.sonVurusTur || '?')] = (SAY['gol_' + (S.sonVurusTur || '?')] || 0) + 1;
    if (S.sonAtis && S.sonAtis.yanlis && takim === 0) SAY.yanlisGol = (SAY.yanlisGol || 0) + 1;
    if (takim === 0) { S.golBiz++; S.golsuz = 0; S.golsuzSut = 0; if (kim === 'feza') S.golFeza++; }
    else S.golOnlar++;
    if (kural.alistirma && S.skor[1] > S.skor[0]) S.ihlal++;
    S.sonGolcu = bul(kim); S.golTakim = takim;
    top.atis = null;
    emit('gol', { takim: takim === 0 ? 'biz' : 'onlar', kim: kim, skor: [S.skor[0], S.skor[1]], yildiz: yildiz, tur: yildiz ? 'yildiz' : (S.sonVurusTur === 'kafa' || S.sonVurusTur === 'ucanKafa' || S.sonVurusTur === 'sut') ? S.sonVurusTur : 'diger' });
    var altin = S.durum === 'altin';
    durumYap('gol');
    S.golSonrasi = altin ? 'bitti' : 'oyun';
    if (S.sonGolcu) odak(S.sonGolcu.pos, 2.6, { tur: 'gol', kim: kim });
    // kutlama
    for (var i = 0; i < oy.length; i++) {
      var p = oy[i];
      if (p === S.sonGolcu) ozel(p, 'dans', 3.2);
      else if (p.takim === takim && !p.kaleci) { p.ozelAnim = 'kutla'; p.animT = 3.2; p.anim = ''; anim(p, varAnim('kosSevin') ? 'kosSevin' : 'sevin', { hiz: 1 }); }
      else if (p.takim === takim) ozel(p, 'sevin', 3.2);
      else if (p.kaleci && p.animT > 0 && (p.ozelAnim === 'ucarak_kurtar' || p.ozelAnim === 'havada_tut' || p.ozelAnim === 'yumrukla' || p.ozelAnim === 'kaleci_atla')) { p.dalis = null; } // dalış bitsin (yere düşsün), sonra kendiliğinden durur
      else if (p.kaleci && (takim === 0 ? (S.sonAtis && S.sonAtis.yanlis) : Math.random() < 0.5) && varAnim('kapaklan')) ozel(p, 'kapaklan', 1.8);
      else ozel(p, takim === 1 ? 'dur' : 'uzul', 3.2);
    }
    if (takim === 1) ozel(biz[0], 'dur', 3);
  }

  function golDurumu(dt) {
    // takım golcüye koşar, top ağda kalır
    topGuncelle(dt);
    var g = S.sonGolcu, yuva = 0;
    for (var i = 0; i < oy.length; i++) {
      var p = oy[i];
      if (g && p.takim === S.golTakim && p !== g && !p.kaleci) {
        // golcünün yanına/arkasına koşar (kamera önden bakıyor: golcünün yüzünü kapatmasın)
        var sx = yuva === 2 ? 0 : (yuva === 0 ? -1.05 : 1.05), sz = yuva === 2 ? -1.0 : -0.45; yuva++;
        var dx = g.pos.x + sx - p.pos.x, dz = g.pos.z + sz - p.pos.z, d = Math.hypot(dx, dz);
        if (d > 0.35) p.istek.set(dx / d * Math.min(4.5, d * 3), 0, dz / d * Math.min(4.5, d * 3));
        else { p.istek.set(0, 0, 0); if (p.ozelAnim === 'kutla') anim(p, varAnim('saril') ? 'saril' : 'sevin'); }
        p.yonHedef = d > 0.35 ? Math.atan2(dx, dz) : Math.atan2(g.pos.x - p.pos.x, g.pos.z - p.pos.z);
      } else if (p === g) { p.istek.set(0, 0, 0); p.yonHedef = 0; }
      else if (g && p.takim !== S.golTakim && !p.kaleci) {
        // rakip takım sevinen kalabalığın içine girmesin: 3,2 m uzaklaşır
        var ux = p.pos.x - g.pos.x, uz = p.pos.z - g.pos.z, ud = Math.hypot(ux, uz) || 0.01;
        if (ud < 3.2) p.istek.set(ux / ud * 3, 0, uz / ud * 3); else p.istek.set(0, 0, 0);
      }
      else p.istek.set(0, 0, 0);
      hareket(p, dt);
    }
    ayir();
    if (S.durumT > 3.1) {
      if (S.golSonrasi === 'bitti') return bitis();
      baslamaDizilisi(S.golTakim === 0 ? 1 : 0);
      if (S.devre < 3 && S.kalan < 3) { S.kalan = 0; durumYap('oyun'); devreSonu(); return; } // yarının bitmesine <3 sn: başlama vuruşu yok, doğrudan düdük
      durumYap(S.devre === 3 ? 'altin' : 'oyun');
      emit('duduk', { tur: 'basla' });
    }
  }

  function devreSonu() {
    emit('duduk', { tur: 'devre' });
    if (S.devre === 1) { durumYap('devre'); return; }
    if (URL_P.has('altin')) S.skor[1] = S.skor[0]; // test bayrağı: Altın Gol'ü zorla (eşitlik)
    if (S.skor[0] !== S.skor[1]) return bitis();
    // eşit → Altın Gol
    S.devre = 3; S.altinT = 0;
    baslamaDizilisi(0); // Altın Gol ortadan, bizim başlama vuruşumuzla başlar (çocuk ne olduğunu anlasın)
    durumYap('altin');
  }
  function bitis() {
    S.kazanan = OYUN.kazanan = S.skor[0] > S.skor[1] ? 'biz' : 'onlar';
    emit('duduk', { tur: 'bitis' });
    emit('macSonu', { kazanan: S.kazanan, rakip: S.rakip, skor: S.skor.slice() });
    durumYap('bitti'); S.kupaT = 1.5;
    for (var i = 0; i < oy.length; i++) { oy[i].istek.set(0, 0, 0); oy[i].dalis = null; }
  }

  function oyunAdimi(dt) {
    S.oyunT += dt;
    if (S.durum === 'oyun') {
      S.kalan -= dt;
      var sn = Math.ceil(Math.max(0, S.kalan));
      if (sn !== S._sonSn) { S._sonSn = sn; emit('sure', { kalan: sn, devre: S.devre }); }
    } else { S.altinT += dt; }
    S.golsuz += dt;
    if (S.baslamaBekle > 0) S.baslamaBekle -= dt;
    // sürpriz
    var gecen = (S.devre - 1) * SURE + (SURE - S.kalan);
    for (var si = 0; si < S.surprizler.length; si++) if (S.surprizler[si] > 0 && gecen > S.surprizler[si]) {
      S.surprizler[si] = -1; emit('surpriz', { tur: Math.random() < 0.5 ? 'kelebek' : 'ordek' });
    }
    for (var i = 0; i < oy.length; i++) { var p = oy[i]; if (p.vurusBekle > 0) p.vurusBekle -= dt; if (p.kapBekle > 0) p.kapBekle -= dt; if (p.koruma > 0) p.koruma -= dt; if (p.ucanT > 0) p.ucanT -= dt; if (p.ucanSon > 0) p.ucanSon -= dt; }
    girdiOku();
    kontrolSec();
    yildizBekleGuncelle(dt);
    for (i = 0; i < oy.length; i++) {
      p = oy[i];
      if (p.kaleci) kaleciGuncelle(p, dt);
      else if (p === kontrol) { if (!(S.yildizBekle && S.yildizBekle.p === p)) kontrolGuncelle(p, dt); }
      else if (p.takim === 0) bizAI(p, dt);
      else onlarAI(p, dt);
      if (top.orta && p === top.orta.hedef && !top.sahip) ortaKos(p);
      if (p.ucanSon > 0) { // uçan kafa: 0,45 sn başıyla ileri atılış, sonra karın üstü kayış, sonra yerinde kalkış
        var uk = p.ucanT > 0 ? (p.ucanHiz == null ? 6.5 : p.ucanHiz) : p.ucanSon > 0.85 ? 2 * (p.ucanSon - 0.85) / 0.4 : 0;
        p.istek.set(Math.sin(p.yon) * uk, 0, Math.cos(p.yon) * uk); if (uk === 0) p.vel.set(0, 0, 0);
      }
      hareket(p, dt);
    }
    onceki.pas = girdi.pas; onceki.sut = girdi.sut;
    ayir();
    topGuncelle(dt);
    ortaGuncelle(dt);
    topAlma();
    // pası ayakla karşılama (top ~0,25 sn uzaktayken)
    var ph = top.pasHedef;
    if (ph && !top.sahip && ph.takim === 0 && !ph.kaleci && top.karsilaPas !== top.pasT0 && varAnim('karsila') && !top.orta && !(ph.ucanT > 0) && !(ph.animT > 0 && (ph.ozelAnim === 'ucan_kafa' || ph.ozelAnim === 'kafa_zipla' || ph.ozelAnim === 'kafa'))) { // orta/kafa sırasında 'karşılama' kafa hareketini ezmesin
      var hzt = Math.hypot(top.vel.x, top.vel.z), dk = d2(ph.pos.x, ph.pos.z, top.pos.x, top.pos.z);
      if (hzt > 0.5 && dk / hzt < 0.25 && top.pos.y < 0.8) { top.karsilaPas = top.pasT0; ozel(ph, 'karsila', 0.55); }
    }
    if (top.sahip) { S.sahiplik = S.sahiplik || [0, 0]; S.sahiplik[top.sahip.takim] += dt; }
    if (top.sahip && top.sahip.takim === 0 && !top.sahip.kaleci && Math.hypot(top.sahip.vel.x, top.sahip.vel.z) > 1) yildizEkle(2 * dt); // topla koşmak da doldurur
    else if (top.sahip && top.sahip.takim === 0) yildizEkle(0.4 * dt);
    // takılma ölçümü
    var hs = Math.hypot(top.vel.x, top.vel.z);
    if (!top.sahip && !top.kaleIci && hs < 0.4) {
      S.durgunT += dt;
      var ey = enYakin(oy, top.pos.x, top.pos.z, false);
      if (ey && ey.d < 2.5) S.durgunT = Math.min(S.durgunT, 1);
      if (S.durgunT > 5) { S.takilma++; S.durgunT = 0; top.vel.set(-top.pos.x * 0.3, 2, -top.pos.z * 0.3); }
    } else S.durgunT = 0;
    var kenarda = Math.abs(top.pos.z) > HW - 0.5 || Math.abs(top.pos.x) > HL - 0.3;
    if (kenarda && !top.kaleIci && !top.sahip) { S.kenarT += dt; if (S.kenarT > 4) { S.kenar++; S.kenarT = 0; top.vel.set(-Math.sign(top.pos.x) * 3, 2, -Math.sign(top.pos.z) * 3); } }
    else S.kenarT = 0;
    // Yıldız Şutu sürerken düdük biraz bekler (en çok 3 sn) — şut boşa gitmesin
    var yildizSuruyor = S.yildizBekle || (S.sonVurusTur === 'yildiz' && S.oyunT - (top.vurT || -9) < 2.5 && !top.sahip);
    if (S.durum === 'oyun' && S.kalan <= 0 && !(yildizSuruyor && S.kalan > -3)) devreSonu();
  }

  function guncelle(dt) {
    if (!dt || dt <= 0) return;
    DT = dt;
    if (ATLA && !S.basladi && S.durum === 'baslik') basla(URL_P.get('rakip'));
    // gerçek karakterler sonradan gelirse yer tutucuyu değiştir
    S.modelDene = (S.modelDene || 0) - dt;
    if (oy.length && !oy[0].gercek && window.KARAKTER && KARAKTER.olustur && S.modelDene <= 0) { S.modelDene = 3; for (var m = 0; m < oy.length; m++) { modelKur(oy[m]); } }
    if (top.mesh && !top.mesh.parent) { var sc = sahne(); if (sc) sc.add(top.mesh); }
    if (!S.basladi || S.molada || S.dondur) { yayinla(); return; }
    S.durumT += dt;
    S.sayac += dt;
    switch (S.durum) {
      case 'oyun': case 'altin': oyunAdimi(dt); break;
      case 'gol': golDurumu(dt); break;
      case 'tanitim':
        var gi = window.GIRDI || {};
        if (S.durumT > S.tanitimSure || (S.durumT > 0.6 && (gi.pas === true || gi.sut === true || gi.aktif === true))) tanitimBitir();
        break;
      case 'devre':
        for (var i = 0; i < oy.length; i++) { oy[i].istek.set(0, 0, 0); hareket(oy[i], dt); }
        if (S.durumT > 4) {
          S.devre = 2; S.kalan = SURE; baslamaDizilisi(1); durumYap('oyun'); emit('duduk', { tur: 'basla' });
        }
        break;
      case 'bitti':
        topGuncelle(dt);
        if (S.kupaT > 0) {
          S.kupaT -= dt;
          if (S.kupaT <= 0) {
            var galip = S.kazanan === 'biz' ? biz : onlar, diger = galip === biz ? onlar : biz;
            var podyumX = [0, -1.1, 1.1, -2.2, 2.2];
            for (var j = 0; j < galip.length; j++) {
              var p = galip[j];
              ozel(p, j === 0 ? 'kupa' : 'sevin', 9999);
              p.pos.set(podyumX[j], 0, j === 0 ? .3 : j < 3 ? -.2 : -.6);
              p.vel.set(0, 0, 0); p.yon = 0;
              diger[j].pos.set(-3 + j * 1.5, 0, -3.5);
              diger[j].vel.set(0, 0, 0); ozel(diger[j], 'dur', 9999);
            }
            emit('kupa', { kim: galip[0].kim, kazanan: S.kazanan, rakip: S.rakip, skor: S.skor.slice() });
            top.sahip = null; top.kaleIci = 0; top.pos.set(3.2, R, 1.6); top.vel.set(0, 0, 0);
            try { if (window.KAMERA && KAMERA.odak) KAMERA.odak(galip[0].pos, { uzaklik: 5, sure: 6, aci: 15 }); } catch (e) { hata(e); }
          }
        }
        for (var k = 0; k < oy.length; k++) { oy[k].istek.set(0, 0, 0); hareket(oy[k], dt); oy[k].yon = S.kupaT <= 0 ? 0 : oy[k].yon; }
        break;
    }
    for (var n = 0; n < oy.length; n++) gorselGuncelle(oy[n], dt);
    if (top.mesh) {
      top.mesh.position.copy(top.pos);
      if (!top.g1 || top.g1.distanceTo(top.pos) > 3) { top.g0 = (top.g0 || new V3()).copy(top.pos); top.g1 = (top.g1 || new V3()).copy(top.pos); }
      else { top.g0.copy(top.g1); top.g1.copy(top.pos); }
    }
    S.gorselKare = window.ZAMAN ? ZAMAN.kare : -1;
    yayinla();
  }

  // çizimden hemen önce (çekirdek çağırır): oyuncuları ve topu son iki adım arasında çizer → 120 Hz / düzensiz karede kesik kesik görünmez.
  // Son adımı oyun.js yapmadıysa (mola, tekrar, başlık) hiçbir şeye dokunmaz.
  function ara(a) {
    if (!S.basladi || S.molada || S.dondur || !window.ZAMAN || S.gorselKare !== ZAMAN.kare) return;
    a = a > 1 ? 1 : a < 0 ? 0 : a;
    for (var i = 0; i < oy.length; i++) {
      var p = oy[i], g = p.k && p.k.grup; if (!g || p.gx == null) continue;
      g.position.x = p.gx0 + (p.gx - p.gx0) * a; g.position.z = p.gz0 + (p.gz - p.gz0) * a; g.position.y = p.gy0 + (p.gy - p.gy0) * a;
    }
    if (top.mesh && top.g1) top.mesh.position.lerpVectors(top.g0, top.g1, a);
  }

  function yayinla() {
    OYUN.durum = S.durum; OYUN.skor = S.skor; OYUN.kalan = Math.max(0, S.kalan); OYUN.devre = S.devre; OYUN.yildiz = S.yildiz;
    OYUN.kontrol = kontrol; OYUN.sutGuc = sutGuc; OYUN.rakip = S.rakip; OYUN.sahip = top.sahip ? top.sahip.kim : null;
  }

  function baslat() {
    olculeriAl();
    top.mesh = topMeshKur();
    var sc = sahne(); if (sc) sc.add(top.mesh);
    top.mesh.position.copy(top.pos);
    // başlık ekranında oyuncular sahada dursun (arka plan)
    takimlariKur();
    for (var i = 0; i < oy.length; i++) { oy[i].pos.set(oy[i].ev[0], 0, oy[i].ev[1]); gorselGuncelle(oy[i], 0.016); }
    yayinla();
  }
  function sifirla() { S.kazanan = OYUN.kazanan = null; S.basladi = false; S.durum = 'baslik'; OYUN.durum = 'baslik'; }

  var OYUN = window.OYUN = {
    pasSecenegi: pasSecenegi,
    durum: 'baslik', rakip: S.rakip, kazanan: null, top: top, skor: S.skor, kalan: SURE, devre: 1, yildiz: 0, kontrol: null, sutGuc: 0,
    basla: basla,
    ara: ara,
    mola: function (b) {
      if (b === undefined) b = !S.molada;
      if (b && !S.molada) { S.molada = true; S.oncekiDurum = S.durum; emit('durum', 'mola'); }
      else if (!b && S.molada) { S.molada = false; emit('durum', S.durum); }
    },
    oyuncular: function () { return oy; },
    dondur: function (b) { S.dondur = !!b; }, // yalnız test görüntüsü için: olay yaymadan dondurur
    topKonum: function () { return top.pos; },
    topHiz: function () { return top.vel; },
    kontrolEdilen: function () { return kontrol ? kontrol.kim : null; },
    oyuncuKonum: function (kim) { var p = bul(kim); return p ? p.pos : null; },
    devam: function () { if (S.durum === 'devre') S.durumT = 99; if (S.molada) OYUN.mola(false); },
    baslik: function () { S.kazanan = OYUN.kazanan = null; S.basladi = false; S.molada = false; durumYap('baslik'); },
    hud: function () {
      var kp = kontrol ? kontrol.pos : null;
      return {
        skor: S.skor, kazanan: S.kazanan, kalan: Math.max(0, S.kalan), devreSure: SURE, devre: Math.min(2, S.devre), altin: S.devre === 3, rakip: S.rakip,
        sahip: top.sahip ? (top.sahip.takim === 0 ? 'biz' : 'onlar') : null, kontrol: kontrol ? kontrol.kim : null,
        kontrolPoz: kp, yildiz: S.yildiz / 100, yildizHazir: S.yildizHazir, sutGuc: sutGuc, durum: S.durum
      };
    },
    bilgi: function () {
      return {
        durum: S.durum, skor: S.skor.slice(), kazanan: S.kazanan, devre: S.devre, kalan: +S.kalan.toFixed(1), rakip: S.rakip,
        top: [+top.pos.x.toFixed(2), +top.pos.y.toFixed(2), +top.pos.z.toFixed(2)], sahip: top.sahip ? top.sahip.kim : null,
        kontrol: kontrol ? kontrol.kim : null, yildiz: S.yildiz, golBiz: S.golBiz, golFeza: S.golFeza, golOnlar: S.golOnlar,
        ihlal: S.ihlal, ihlalOnlendi: S.ihlalOnlendi || 0, takilma: S.takilma, kenar: S.kenar, sut: S.sutSay.slice(), kurtaris: S.kurtaris.slice(),
        gercekModel: oy.length ? oy[0].gercek : false, kurtarKarar: S.kurtarKarar || [0, 0], yildizSut: S.yildizSay || 0, say: SAY, sahiplik: (S.sahiplik || [0, 0]).map(function (v) { return Math.round(v); }), olaylar: olaylar.slice()
      };
    },
    _S: S,
    // yalnız test görüntüsü için: belirli bir anı zorla (oyun akışında kullanılmaz)
    _test: {
      sut: function (kim, x, z, guc) { var p = bul(kim); if (!p) return; p.pos.set(x, 0, z); top.sahip = null; top.pos.set(x + (p.takim === 0 ? 0.5 : -0.5), R, z); sahipOl(p); p.yon = p.takim === 0 ? Math.PI / 2 : -Math.PI / 2; sut(p, guc == null ? 0.6 : guc, false); return top.atis; },
      orta: function (kim, hedefKim, x, z, hx, hz) { var p = bul(kim), h = bul(hedefKim); if (!p || !h) return; if (hx != null) { h.pos.set(hx, 0, hz); h.vel.set(0, 0, 0); } p.pos.set(x, 0, z); top.sahip = null; top.pos.set(x, R, z); sahipOl(p); orta(p, h); return top.orta && { ucan: top.orta.ucan, T: top.orta.T }; }
    }
  };

  if (window.FUTBOL && FUTBOL.sistem) FUTBOL.sistem('oyun', { baslat: baslat, guncelle: guncelle, sifirla: sifirla });
  else OYUN._sistem = { baslat: baslat, guncelle: guncelle, sifirla: sifirla };
})();
