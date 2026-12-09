/* Ek animasyonlar (kaleci uçarak kurtarış, uçan kafa vb.) — karakterler.js'ten SONRA yüklenir.
   Kayıt: KARAKTER.ekAnim(ad, sureSn, function poz(k, Q, t, ops) {...}, function bilbo(k, t) { return {on, arka, bas, ic}; }, vurusOrani)
   Q kanalları: KARAKTER.C (ör. Q[C.bY], Q[C.bRX]...), dinlenme pozu KARAKTER.REST.
   Animasyonlar (süre sn / temas anı sn):
     ucarak_kurtar 1.25 / 0.40  ops {yon: +1 kendi solu, -1 sağı; yuk: 0 yerden .. 1 üst köşe}  — yatay uçuş, yana düşüş, kayış, kalkış
     havada_tut    1.00 / 0.40  — zıplayıp yüksek topu tutar, göğsüne sarar
     yumrukla      0.80 / 0.30  — zıplayıp iki yumrukla topu uzaklaştırır
     kalk          0.50         ops {yon} — yerde yan yatarken hızla kalkar
     ucan_kafa     1.30 / 0.36  ops {yon, yuk} — öne doğru yatay uçarak kafa vuruşu, karnının üstüne iner, kayar, kalkar
     kafa_zipla    0.80 / 0.36  — zıplar, geriye yaylanır, başını öne çakar
   Kök (oyuncunun sahadaki yeri) oyun.js'te hareket eder; buradaki pozlar yüksekliği, yatışı ve uzuvları verir. */
(function () {
  if (typeof KARAKTER === 'undefined' || !KARAKTER.ekAnim) return;
  const C = KARAKTER.C, REST = KARAKTER.REST, Y = KARAKTER.yard || {};
  const cl = Y.cl || ((v, a, b) => (v < a ? a : v > b ? b : v));
  const sst = Y.sst || ((a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); });
  const bump = Y.bump || ((u, a, b) => (u <= a || u >= b ? 0 : Math.sin(Math.PI * (u - a) / (b - a))));
  const TAU = Math.PI * 2;
  const SURE = { ucarak_kurtar: 1.25, havada_tut: 1.0, yumrukla: 0.8, kalk: 0.5, ucan_kafa: 1.3, kafa_zipla: 0.8 };
  const yonOf = o => (o && o.yon < 0 ? -1 : 1);
  const yukOf = o => cl(o && o.yuk != null ? +o.yuk || 0 : 0.5, 0, 1);

  // uçuş yüksekliği eğrisi: çömel (0..ta) → kalkış (ta..tp, yavaşlayarak yükselir) → düşüş (tp..tl, yer çekimiyle) → yerde → kalkış (k0..1)
  function ucusY(u, piv, tepe, yer, ta, tp, tl, k0) {
    let h;
    if (u < ta) h = piv - 0.1 * piv * sst(0, ta, u);
    else if (u < tp) { const a = (u - ta) / (tp - ta); h = piv * 0.9 + (tepe - piv * 0.9) * (1 - (1 - a) * (1 - a)); }
    else if (u < tl) { const b = (u - tp) / (tl - tp); h = tepe + (yer - tepe) * b * b; }
    else h = yer + 0.06 * piv * bump(u, tl, tl + 0.1);
    if (u > k0) h = h + (piv - h) * sst(k0, 1, u);
    return h - piv;
  }

  // ══════════ UÇARAK KURTARIŞ ══════════
  function ucarakKurtar(k, Q, t, o) {
    const u = t / SURE.ucarak_kurtar, yon = yonOf(o), yuk = yukOf(o), tip = k.tip, boy = k.boy, piv = boy * 0.45;
    Q.set(REST);
    k._ucU = u; k._ucZ = k.zaman || 0; k._ucYon = yon; k._ucBX = 0;   // 'kalk' nereden başlayacağını bilsin (uçuş kendi kalkışına başladıysa yeniden yere yatmasın)
    const hazir = bump(u, 0, 0.11), yat = sst(0.03, 0.2, u) * (1 - sst(0.78, 0.97, u));
    const uzan = sst(0.02, 0.18, u) * (1 - sst(0.55, 0.7, u)), sar = sst(0.55, 0.7, u) * (1 - sst(0.8, 0.95, u)), kalk = bump(u, 0.76, 1);
    Q[C.mutlu] = 0.6 + 0.4 * sar;
    if (tip === 'bilbo') {   // büyük gerilmiş sıçrayış: yöne döner, burun önde uçar, yan yatarak iner
      const don = sst(0.0, 0.12, u) * (1 - sst(0.82, 1, u));
      Q[C.bRY] = yon * 1.4 * don;
      Q[C.bY] = ucusY(u, piv, 0.62 + 0.7 * yuk, 0.12, 0.06, 0.24, 0.44, 0.8);
      Q[C.bRX] = -0.4 * bump(u, 0.05, 0.26) + 0.35 * bump(u, 0.24, 0.48);
      // yüksek kameradan "dikilmiş" okunmasın: yan yatış uçuşun başında başlar (sırt/karın değil yan gövde görünür), inişte tam yana yatar
      Q[C.bRZ] = -yon * (0.55 * sst(0.06, 0.22, u) + 0.6 * sst(0.36, 0.5, u)) * (1 - sst(0.78, 0.96, u));
      Q[C.bZ] = 0.25 * sst(0.1, 0.4, u) * (1 - sst(0.75, 1, u));
      Q[C.bX] = -yon * 0.3 * sst(0.04, 0.3, u) * (1 - sst(0.78, 1, u)); k._ucBX = Q[C.bX];   // topa doğru daha uzağa atılır (pençe topa değsin)
      Q[C.sq] = -0.12 * bump(u, 0.12, 0.45) - 0.12 * hazir - 0.1 * bump(u, 0.46, 0.58);
      Q[C.mutlu] = 1;
      return;
    }
    if (tip === 'piril') {   // süzülerek yana uçar
      Q[C.bX] = yon * 0.7 * sst(0.05, 0.35, u) * (1 - sst(0.6, 1, u)); Q[C.bY] = 0.3 * bump(u, 0.05, 0.9) + 0.2 * yuk * bump(u, 0.05, 0.7);
      Q[C.bRZ] = -yon * 0.9 * yat; Q[C.kanat] = 1; return;
    }
    if (tip === 'penguen') {   // torpido gibi karnının üstünde uçar ve buzda kayar gibi kayar
      const don = sst(0.0, 0.12, u) * (1 - sst(0.82, 1, u)), yatP = sst(0.04, 0.22, u) * (1 - sst(0.8, 0.97, u));
      Q[C.bRY] = yon * 1.0 * don; Q[C.bRX] = 1.5 * yatP;
      Q[C.bX] = yon * 0.45 * sst(0.04, 0.3, u) * (1 - sst(0.78, 1, u)); k._ucBX = Q[C.bX];   // kısa gövde: topa daha uzağa atılır (eldiven/yüzgeç topa değsin)   // tam yana değil çapraz (sahaya doğru): yayın kamerasında torpido gövdesi görünsün
      Q[C.bY] = ucusY(u, piv, piv * 1.05 + 0.65 * yuk, boy * 0.16, 0.06, 0.22, 0.42, 0.8);
      Q[C.aLZ] = 0.4 + 2.3 * yatP; Q[C.aRZ] = -0.4 - 2.3 * yatP; Q[C.aLX] = Q[C.aRX] = 0;
      Q[C.tLX] = Q[C.tRX] = 0.6 * yatP; Q[C.kRX] = -1.0 * yatP; Q[C.sq] = -0.1 * hazir - 0.08 * bump(u, 0.44, 0.56) + 0.05 * bump(u, 0.12, 0.4);
      Q[C.aLZ] += 0.25 * Math.sin(t * 22) * bump(u, 0.5, 0.78); Q[C.aRZ] -= 0.25 * Math.sin(t * 22) * bump(u, 0.5, 0.78);   // kayarken yüzgeç çırpar
      return;
    }
    // insansılar + ayı + tavşan: yana tam boy uçuş
    const tepe = piv * 0.95 + 0.08 + yuk * boy * 0.75 + (tip === 'tavsan' ? 0.15 : 0), yer = boy * 0.17;
    Q[C.bY] = ucusY(u, piv, tepe, yer, 0.06, 0.22, 0.42, 0.8);
    // topa uzanma: kurtarış, kaleci topa ~1,2 m kala sayılıyor → kısa gövdeliler (penguen, ayıcık) daha uzağa atılır ki eldiven topa değsin
    const uzak = 0.3 + (tip === 'penguen' ? 0.3 : tip === 'ayi' ? 0.22 : tip === 'tavsan' ? 0.06 : 0.1);
    Q[C.bX] = yon * uzak * sst(0.04, 0.3, u) * (1 - sst(0.78, 1, u));
    k._ucBX = Q[C.bX];
    Q[C.bRZ] = -yon * (1.48 * yat + 0.1 * bump(u, 0.4, 0.55));
    // yayın kamerasından yana dalış derinlikte kısalıyor (dik görünüyor): gövde sahaya doğru çapraz uzansın → uçan beden ekranda yatay okunur
    Q[C.bRY] = -yon * 0.55 * yat;
    Q[C.bRX] = 0.12 * yat - 0.3 * hazir * 0 + 0.4 * kalk;
    if (tip === 'ayi') Q[C.bRX] += -yon * TAU * sst(0.5, 0.76, u);   // tombul ayıcık yere inince bir tur yuvarlanır
    // kollar: başın üstünden topa uzanır (gövde yatınca kollar yana, topa doğru), sonra topu göğse sarar
    const ust = yon > 0 ? 'R' : 'L';
    Q[C.aLX] = -0.6 * hazir - 3.0 * uzan - 1.3 * sar; Q[C.aRX] = -0.6 * hazir - 3.0 * uzan - 1.3 * sar;
    const kolV = tip === 'feza' ? 0.35 : 0.1;   // Feza'nın kocaman başı kolları saklamasın: kollar başın iki yanından V gibi uzanır
    Q[C.aLZ] = 0.14 + 0.35 * hazir + kolV * uzan + 0.1 * sar; Q[C.aRZ] = -0.14 - 0.35 * hazir - kolV * uzan - 0.1 * sar;
    Q[C.aLY] = -0.55 * sar; Q[C.aRY] = 0.55 * sar; Q[C.fL] = -0.25 * (1 - uzan) - 1.3 * sar; Q[C.fR] = -0.25 * (1 - uzan) - 1.3 * sar;
    if (ust === 'R') { Q[C.aRX] += 0.45 * uzan; Q[C.aRZ] -= 0.25 * uzan; } else { Q[C.aLX] += 0.45 * uzan; Q[C.aLZ] += 0.25 * uzan; }   // üstteki kol biraz önde (iki el topu kavrar)
    // bacaklar: itiş için çömelir, uçarken gergin (üstteki bacak yukarıda), kalkarken diz
    const ucus = sst(0.05, 0.16, u) * (1 - sst(0.76, 0.9, u));
    Q[C.tLX] = -0.5 * hazir + 0.08 * ucus - 1.1 * kalk; Q[C.tRX] = -0.5 * hazir - 0.25 * ucus - 0.5 * kalk;
    Q[C.sL] = 0.9 * hazir + 0.15 * ucus + 1.5 * kalk; Q[C.sR] = 0.9 * hazir + 0.45 * ucus + 0.8 * kalk;
    if (ust === 'R') Q[C.tRZ] = -0.35 * ucus; else Q[C.tLZ] = 0.35 * ucus;
    if (tip === 'tavsan') { Q[C.tLX] = Q[C.tRX] = 0.35 * ucus - 0.5 * hazir - 0.9 * kalk; Q[C.sL] = Q[C.sR] = 0.3 * ucus + 0.9 * hazir + 1.2 * kalk; Q[C.tLZ] = Q[C.tRZ] = 0; }
    Q[C.kRZ] = yon * 0.45 * yat; Q[C.kRX] = -0.2 * uzan + 0.35 * sar; Q[C.cRZ] = -yon * 0.12 * uzan;
    Q[C.sq] = -0.1 * hazir + 0.06 * bump(u, 0.06, 0.34) - 0.1 * bump(u, 0.4, 0.52);
    Q[C.kanat] = yat;
  }
  function ucarakKurtarBilbo(k, t) {
    const u = t / SURE.ucarak_kurtar, ucus = sst(0.04, 0.15, u) * (1 - sst(0.42, 0.52, u)), yerde = sst(0.44, 0.54, u) * (1 - sst(0.8, 0.95, u));
    return { on: -1.7 * ucus - 1.0 * yerde, arka: 1.3 * ucus + 0.5 * yerde, bas: -0.35 * ucus + 0.2 * yerde, ic: 0.35 * yerde };
  }

  // ══════════ HAVADA TUT ══════════
  function havadaTut(k, Q, t) {
    const u = t / SURE.havada_tut, tip = k.tip, piv = k.boy * 0.45;
    Q.set(REST);
    const hazir = bump(u, 0, 0.16), h = bump(u, 0.12, 0.68), uzan = sst(0.1, 0.3, u) * (1 - sst(0.4, 0.56, u)), sar = sst(0.42, 0.56, u), in_ = bump(u, 0.64, 0.8);
    Q[C.bY] = -0.12 * piv * hazir / 0.45 * 0.45 + (0.55 + (tip === 'tavsan' ? 0.25 : 0)) * h * Math.min(1, piv / 0.5) - 0.06 * in_;
    Q[C.sq] = -0.1 * hazir + 0.08 * bump(u, 0.12, 0.35) - 0.1 * in_;
    Q[C.mutlu] = 0.4 + 0.6 * sst(0.6, 0.8, u);
    if (tip === 'bilbo') { Q[C.bY] = -0.06 * hazir + 0.75 * h; Q[C.bRX] = -0.9 * h; Q[C.sq] = Q[C.sq] - 0.05 * h; Q[C.mutlu] = 1; return; }
    if (tip === 'piril') { Q[C.bY] = 0.5 * h; Q[C.kanat] = 1; return; }
    const sal = Math.sin(t * 9) * sst(0.75, 0.85, u);
    Q[C.aLX] = Q[C.aRX] = -0.5 * hazir - 2.95 * uzan - 1.35 * sar; Q[C.aLZ] = 0.14 + 0.25 * uzan + 0.05 * sar; Q[C.aRZ] = -0.14 - 0.25 * uzan - 0.05 * sar;
    Q[C.aLY] = -0.55 * sar; Q[C.aRY] = 0.55 * sar; Q[C.fL] = Q[C.fR] = -0.25 - 0.2 * uzan - 1.25 * sar;
    Q[C.tLX] = -0.45 * hazir - 0.9 * h * sar - 0.25 * h; Q[C.tRX] = -0.45 * hazir - 0.4 * h; Q[C.sL] = 0.9 * hazir + 1.3 * h * sar + 0.3 * h + 0.6 * in_; Q[C.sR] = 0.9 * hazir + 0.7 * h + 0.6 * in_;
    Q[C.bRX] = -0.18 * uzan + 0.22 * sar * (1 - sst(0.8, 1, u)) + 0.1 * in_; Q[C.kRX] = -0.55 * uzan + 0.35 * sar; Q[C.bRZ] = 0.12 * sal; Q[C.hRY] = 0.15 * sal;
    if (tip === 'penguen') { Q[C.aLX] = Q[C.aRX] = 0; Q[C.aLZ] = 0.3 + 2.4 * uzan + 0.9 * sar; Q[C.aRZ] = -Q[C.aLZ]; }
  }
  function havadaTutBilbo(k, t) {
    const u = t / SURE.havada_tut, h = bump(u, 0.12, 0.68), sar = sst(0.42, 0.56, u) * (1 - sst(0.85, 1, u));
    return { on: -2.1 * h * (1 - sar) - 1.3 * sar, arka: 0.6 * h, bas: -0.5 * h * (1 - sar) + 0.3 * sar, ic: -0.15 * sar };
  }

  // ══════════ YUMRUKLA ══════════
  function yumrukla(k, Q, t) {
    const u = t / SURE.yumrukla, tip = k.tip, piv = k.boy * 0.45;
    Q.set(REST);
    const hazir = bump(u, 0, 0.18), h = bump(u, 0.12, 0.78), kur = sst(0.1, 0.28, u) * (1 - sst(0.3, 0.4, u)), vur = sst(0.3, 0.4, u) * (1 - sst(0.6, 0.85, u)), in_ = bump(u, 0.76, 0.95);
    Q[C.bY] = -0.06 * hazir + 0.5 * h * Math.min(1, piv / 0.5) - 0.05 * in_;
    Q[C.sq] = -0.1 * hazir + 0.1 * vur - 0.09 * in_; Q[C.mutlu] = vur;
    if (tip === 'bilbo') { Q[C.bY] = 0.6 * h; Q[C.bRX] = -0.6 * kur + 0.25 * vur; Q[C.bZ] = 0.3 * vur; Q[C.mutlu] = 1; return; }
    if (tip === 'piril') { Q[C.bY] = 0.45 * h; Q[C.bZ] = 0.2 * vur; Q[C.kanat] = 1; return; }
    Q[C.bZ] = 0.15 * vur;
    // iki yumruk: önce omuzda bükülü, sonra yukarı-ileri dimdik
    Q[C.aLX] = Q[C.aRX] = -1.5 * kur - 2.55 * vur - 0.4 * hazir; Q[C.aLZ] = 0.14 + 0.35 * kur - 0.05 * vur; Q[C.aRZ] = -Q[C.aLZ];
    Q[C.aLY] = -0.25 * vur; Q[C.aRY] = 0.25 * vur; Q[C.fL] = Q[C.fR] = -1.9 * kur - 0.05 * vur - 0.25 * (1 - kur - vur);
    Q[C.bRX] = -0.2 * kur + 0.18 * vur; Q[C.kRX] = -0.5 * kur - 0.2 * vur; Q[C.cRX] = -0.15 * kur + 0.12 * vur;
    Q[C.tLX] = -0.5 * hazir - 0.6 * h; Q[C.tRX] = -0.5 * hazir + 0.25 * h; Q[C.sL] = 0.9 * hazir + 1.1 * h + 0.5 * in_; Q[C.sR] = 0.9 * hazir + 0.5 * h + 0.5 * in_;
    if (tip === 'penguen') { Q[C.aLX] = Q[C.aRX] = 0; Q[C.aLZ] = 0.3 + 1.0 * kur + 2.4 * vur; Q[C.aRZ] = -Q[C.aLZ]; }
  }
  function yumruklaBilbo(k, t) {
    const u = t / SURE.yumrukla, h = bump(u, 0.12, 0.78), vur = sst(0.3, 0.4, u) * (1 - sst(0.6, 0.85, u));
    return { on: -1.9 * h, arka: 0.7 * h, bas: -0.3 * h + 0.5 * vur, ic: 0 };
  }

  // ══════════ KALK (yerden hızla kalkış) ══════════
  function kalkPoz(k, Q, t, o) {
    const u = t / SURE.kalk, tip = k.tip, boy = k.boy, piv = boy * 0.45;
    Q.set(REST);
    // başlangıçta ne kadar yerde yatıyor: uçarak kurtarış kendi kalkışının ortasında kesildiyse oradan devam et (yere geri yatıp ikinci kez kalkmasın)
    const bas0 = (k.zaman || 0) - t;
    if (k._kalkBas == null || Math.abs(bas0 - k._kalkBas) > 0.05) { k._kalkBas = bas0; k._kalkA = (k._ucZ != null && Math.abs(bas0 - k._ucZ) < 0.12) ? 1 - sst(0.79, 0.97, k._ucU || 0) : 1; k._kalkYon = (k._ucZ != null && Math.abs(bas0 - k._ucZ) < 3) ? (k._ucYon || 1) : 1; k._kalkX = (k._ucZ != null && Math.abs(bas0 - k._ucZ) < 0.12) ? (k._ucBX || 0) : 0; }
    const A = k._kalkA, yon = (o && o.yon) ? yonOf(o) : (k._kalkYon || 1);   // oyun 'kalk'a yön vermiyor: uçuşun yattığı yana göre kalk (ters yana dönüp sıçramasın)
    const yat = A * (1 - sst(0.05, 0.55, u)), diz = (0.35 + 0.65 * A) * bump(u, 0.15, 0.85), hop = bump(u, 0.62, 0.95);
    const yer = (tip === 'bilbo' ? 0.12 : tip === 'penguen' ? boy * 0.16 : boy * 0.17);
    Q[C.bY] = (yer - piv) * A * (1 - sst(0.1, 0.7, u)) + 0.06 * hop;
    Q[C.mutlu] = 0.6 + 0.4 * hop; Q[C.sq] = -0.06 * bump(u, 0.5, 0.7) + 0.06 * hop;
    Q[C.bX] = (k._kalkX || 0) * (1 - sst(0.0, 0.7, u));   // uçuşun yana uzanmış yerinden kalkar (gövde yana sıçramasın)
    if (tip === 'bilbo') { Q[C.bRZ] = -yon * 1.15 * yat; Q[C.bRY] = yon * 1.4 * A * (1 - sst(0.2, 0.9, u)); Q[C.bZ] = 0.22 * yat; return; }
    if (tip === 'penguen') { Q[C.bRX] = 1.5 * yat; Q[C.bRY] = yon * A * (1 - sst(0.2, 0.9, u)); Q[C.aLZ] = 0.4 + 2 * yat; Q[C.aRZ] = -Q[C.aLZ]; Q[C.tLX] = Q[C.tRX] = 0.6 * yat; return; }
    if (tip === 'piril') { Q[C.kanat] = 1; return; }
    Q[C.bRZ] = -yon * 1.48 * yat; Q[C.bRY] = -yon * 0.55 * yat; Q[C.bRX] = 0.45 * diz;   // uçuştaki sahaya çapraz duruştan kalkar (dönüş sıçramasın)
    Q[C.tLX] = -1.1 * diz; Q[C.sL] = 1.6 * diz; Q[C.tRX] = -0.5 * diz; Q[C.sR] = 0.9 * diz;
    Q[C.aLX] = Q[C.aRX] = -0.6 * diz; Q[C.aLZ] = 0.14 + 0.6 * hop; Q[C.aRZ] = -0.14 - 0.6 * hop; Q[C.kRZ] = yon * 0.45 * yat; Q[C.kRX] = -0.2 * hop;
  }
  function kalkBilbo(k, t) { const u = t / SURE.kalk, y = (k._kalkA != null ? k._kalkA : 1) * (1 - sst(0.05, 0.55, u)); return { on: -0.8 * y, arka: 0.4 * y, bas: 0, ic: 0 }; }

  // ══════════ UÇAN KAFA ══════════
  function ucanKafa(k, Q, t, o) {
    const u = t / SURE.ucan_kafa, yon = yonOf(o), yuk = yukOf(o), tip = k.tip, boy = k.boy, piv = boy * 0.45;
    Q.set(REST);
    const hazir = bump(u, 0, 0.12), yat = sst(0.04, 0.2, u) * (1 - sst(0.72, 0.92, u)), kalk = bump(u, 0.7, 1);   // erken yatar: temastan önce top göğsün önünden geçmesin, baş öne uzansın
    const temas = 0.28, carp = bump(u, temas - 0.04, temas + 0.12), geri = sst(0.12, 0.24, u) * (1 - sst(0.24, 0.3, u));
    Q[C.mutlu] = 0.5 + 0.5 * sst(0.26, 0.34, u);
    if (tip === 'piril') {   // süzülerek ileri atılır, başla vurur, havada kalır
      const h = bump(u, 0.05, 0.85);
      Q[C.bY] = 0.15 * h + 0.3 * yuk * h; Q[C.bRX] = 0.6 * yat - 0.3 * geri + 0.3 * carp; Q[C.bZ] = 0.45 * h; Q[C.bRZ] = -yon * 0.2 * yat; Q[C.kanat] = 1; Q[C.sq] = 0.06 * carp;
      return;
    }
    if (tip === 'bilbo') {
      Q[C.bY] = ucusY(u, piv, 0.35 + 0.5 * yuk, 0.2, 0.1, 0.28, 0.5, 0.78); Q[C.bRX] = -0.3 * geri + 0.3 * carp; Q[C.bZ] = 0.3 * yat; Q[C.mutlu] = 1;
      return;
    }
    const tepe = 0.32 + 0.55 * yuk + boy * 0.12, yer = boy * 0.13;
    Q[C.bY] = ucusY(u, piv, tepe, yer, 0.1, 0.28, 0.5, 0.76);
    Q[C.bRX] = 1.5 * yat + 0.35 * hazir + 0.12 * carp - 0.2 * geri;
    Q[C.bRZ] = -yon * 0.15 * yat;
    Q[C.bZ] = 0.2 * sst(0.05, 0.26, u) * (1 - sst(0.7, 1, u));
    // baş: uçarken öne bakar (gövde yatık, baş kalkık), temasta öne çakar
    Q[C.kRX] = -1.0 * yat + 0.45 * carp - 0.45 * geri; Q[C.cRX] = -0.25 * yat + 0.15 * carp;
    // kollar: uçarken geride-yanda (kanat gibi), inişte öne uzanıp kayar, kalkarken yere iter
    const uc = sst(0.08, 0.2, u) * (1 - sst(0.42, 0.52, u)), kay = sst(0.44, 0.54, u) * (1 - sst(0.72, 0.86, u));
    Q[C.aLX] = Q[C.aRX] = 0.7 * uc - 2.7 * kay - 0.9 * kalk + 0.8 * hazir;
    Q[C.aLZ] = 0.14 + 0.9 * uc + 0.35 * kay; Q[C.aRZ] = -Q[C.aLZ];
    Q[C.fL] = Q[C.fR] = -0.15 - 0.25 * kay - 0.6 * kalk;
    if (tip === 'penguen') { Q[C.aLX] = Q[C.aRX] = 0; Q[C.aLZ] = 0.4 + 1.2 * uc + 2.3 * kay; Q[C.aRZ] = -Q[C.aLZ]; }
    // bacaklar: itiş, uçarken geride düz + dizler bükük (çizgi film), kayarken ayaklar havada sallanır
    const tek = Math.sin(t * 16) * kay;
    Q[C.tLX] = -0.6 * hazir + 0.25 * yat - 1.0 * kalk; Q[C.tRX] = 0.3 * hazir + 0.35 * yat - 0.4 * kalk;
    Q[C.sL] = 0.9 * hazir + 0.5 * uc + (0.9 + 0.5 * tek) * kay + 1.5 * kalk; Q[C.sR] = 0.3 * hazir + 0.3 * uc + (0.9 - 0.5 * tek) * kay + 0.8 * kalk;
    Q[C.tLZ] = 0.12 * yat; Q[C.tRZ] = -0.12 * yat;
    Q[C.sq] = -0.1 * hazir + 0.08 * bump(u, 0.1, 0.3) - 0.12 * bump(u, 0.48, 0.6) + 0.06 * carp;
    Q[C.kanat] = yat;
  }
  function ucanKafaBilbo(k, t) {
    const u = t / SURE.ucan_kafa, uc = sst(0.06, 0.18, u) * (1 - sst(0.5, 0.6, u));
    return { on: -1.6 * uc, arka: 1.2 * uc, bas: -0.3 * uc + 0.4 * bump(u, 0.24, 0.4), ic: 0 };
  }

  // ══════════ ZIPLAYARAK KAFA ══════════
  function kafaZipla(k, Q, t) {
    const u = t / SURE.kafa_zipla, tip = k.tip, piv = k.boy * 0.45;
    Q.set(REST);
    // oyun vuruşu ~0,15-0,36 sn arasında yapabiliyor: hızlı kalkış, tepede kısa asılı kalış (kafa her iki anda da topun yüksekliğinde)
    const hazir = bump(u, 0, 0.1), h = sst(0.04, 0.24, u) * (1 - sst(0.56, 0.88, u)), in_ = bump(u, 0.84, 1);
    const geri = sst(0.08, 0.2, u) * (1 - sst(0.24, 0.32, u)), ileri = sst(0.24, 0.32, u) * (1 - sst(0.62, 0.88, u));
    Q[C.bY] = -0.08 * hazir + (0.36 + (tip === 'tavsan' ? 0.12 : 0)) * h * Math.min(1, piv / 0.5) - 0.06 * in_;   // ölçüm: top çoğu zaman 1,1-1,4 m'de → alçak zıplama, kafa topa iner
    Q[C.sq] = -0.12 * hazir + 0.1 * bump(u, 0.14, 0.36) - 0.1 * in_ + 0.05 * ileri;
    Q[C.mutlu] = ileri;
    if (tip === 'bilbo') { Q[C.bY] = 0.55 * h; Q[C.bRX] = -0.4 * geri + 0.3 * ileri; Q[C.mutlu] = 1; return; }
    if (tip === 'piril') { Q[C.bY] = 0.35 * h; Q[C.bRX] = -0.3 * geri + 0.6 * ileri; Q[C.kanat] = 1; return; }
    Q[C.bRX] = -0.4 * geri + 0.5 * ileri; Q[C.cRX] = -0.3 * geri + 0.35 * ileri; Q[C.kRX] = -0.65 * geri + 0.7 * ileri;
    Q[C.aLX] = Q[C.aRX] = 0.4 * geri - 0.5 * ileri - 0.4 * hazir; Q[C.aLZ] = 0.14 + 1.0 * h; Q[C.aRZ] = -Q[C.aLZ];
    Q[C.fL] = Q[C.fR] = -0.3 - 0.4 * h;
    Q[C.tLX] = -0.5 * hazir + 0.3 * geri - 0.35 * ileri - 0.1 * h; Q[C.tRX] = -0.5 * hazir + 0.35 * geri - 0.2 * ileri;
    Q[C.sL] = 0.9 * hazir + 1.3 * geri + 0.5 * h + 0.5 * in_; Q[C.sR] = 0.9 * hazir + 1.1 * geri + 0.4 * h + 0.5 * in_;
    if (tip === 'penguen') { Q[C.aLX] = Q[C.aRX] = 0; Q[C.aLZ] = 0.3 + 1.6 * h; Q[C.aRZ] = -Q[C.aLZ]; }
  }
  function kafaZiplaBilbo(k, t) {
    const u = t / SURE.kafa_zipla, h = sst(0.04, 0.24, u) * (1 - sst(0.56, 0.88, u));
    return { on: -1.2 * h, arka: 0.6 * h, bas: -0.4 * sst(0.08, 0.2, u) * (1 - sst(0.24, 0.32, u)) + 0.5 * bump(u, 0.24, 0.6), ic: 0 };
  }

  try {
    KARAKTER.ekAnim('ucarak_kurtar', SURE.ucarak_kurtar, ucarakKurtar, ucarakKurtarBilbo, 0.32);
    KARAKTER.ekAnim('havada_tut', SURE.havada_tut, havadaTut, havadaTutBilbo, 0.4);
    KARAKTER.ekAnim('yumrukla', SURE.yumrukla, yumrukla, yumruklaBilbo, 0.37);
    KARAKTER.ekAnim('kalk', SURE.kalk, kalkPoz, kalkBilbo);
    KARAKTER.ekAnim('ucan_kafa', SURE.ucan_kafa, ucanKafa, ucanKafaBilbo, 0.28);
    KARAKTER.ekAnim('kafa_zipla', SURE.kafa_zipla, kafaZipla, kafaZiplaBilbo, 0.45);
    KARAKTER.ekSure = SURE;
  } catch (e) { if (typeof console !== 'undefined') console.warn('anim_ek', e); }
})();
