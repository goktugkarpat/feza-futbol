/* Oyun hareketleri: durma, koşu, dripling, çalım, pas, şut, düşme-kalkma. Sahibi: hareket ajanı.
   Hareketler anahtar pozlarla yazılır: HAREKET.poz(ad, {sure, temas, gec, ...}, [[an(sn), {kanal: değer}], ...], ek).
   İşaretler: pit + öne, yaw + kendi soluna, rol + tepe sağa; el (dışa, yukarı, ileri) kol boyu; ayak (dışa, yukarı, ileri) bacak boyu.
   Yardımcı kanallar: bas 1 = ayak yere göre (çömelince yerde kalır), 0 = kalçaya göre; yat 0..1 = kalça yere iner. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max;
  const kis = (v, a, b) => v < a ? a : v > b ? b : v, kar = (a, b, t) => a + (b - a) * t;
  const yum = (a, b, x) => { const t = kis((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const tepe = (a, b, x) => x <= a || x >= b ? 0 : sin(PI * (x - a) / (b - a));
  const sar = a => { a = (a + PI) % TAU; return (a < 0 ? a + TAU : a) - PI; };
  const KAN = ['ky', 'kz', 'kx', 'yaw', 'pit', 'rol', 'gyaw', 'gpit', 'grol', 'byaw', 'bpit', 'brol', 'ez',
    'lx', 'ly', 'lz', 'rx', 'ry', 'rz', 'alx', 'aly', 'alz', 'alp', 'arx', 'ary', 'arz', 'arp',
    'gul', 'cene', 'kas', 'kirp', 'sas', 'yanak', 'kulak', 'kuyruk', 'kanat', 'bas', 'yat'];
  const DIN = { lx: .25, ly: -.9, lz: .1, rx: .25, ry: -.9, rz: .1, aly: -1, ary: -1, bas: 1 };
  const CIFT = [['lx', 'rx'], ['ly', 'ry'], ['lz', 'rz'], ['alx', 'arx'], ['aly', 'ary'], ['alz', 'arz'], ['alp', 'arp']];
  const TERS = ['kx', 'yaw', 'rol', 'gyaw', 'grol', 'byaw', 'brol'];

  /* anahtar pozları kanal eğrilerine çevir (aşmayan kübik: anahtarlar arasında taşma yok, tepe noktaları yumuşak) */
  function derle(K, sure, dongu, tut) {
    const iz = [], son = K[K.length - 1][0];
    for (const c of KAN) {
      const T = [], D = [], d0 = DIN[c] || 0;
      for (const [t, o] of K) if (o[c] !== undefined) { T.push(t); D.push(o[c]); }
      if (!T.length) continue;
      if (dongu) { if (T[0] > 0) { T.unshift(0); D.unshift(D[0]); } if (T[T.length - 1] < sure) { T.push(sure); D.push(D[0]); } }
      else { if (T[0] > 0) { T.unshift(0); D.unshift(d0); } if (!tut && T[T.length - 1] < sure) { T.push(max(sure, son)); D.push(d0); } }
      const n = T.length, M = new Array(n).fill(0);
      for (let i = 1; i < n - 1; i++) {
        const a = (D[i] - D[i - 1]) / (T[i] - T[i - 1] || 1e-6), b = (D[i + 1] - D[i]) / (T[i + 1] - T[i] || 1e-6);
        M[i] = a * b <= 0 ? 0 : 2 * a * b / (a + b);
      }
      iz.push({ c, T: Float32Array.from(T), D: Float32Array.from(D), M: Float32Array.from(M), n });
    }
    return iz;
  }
  function oku(z, t) {
    const T = z.T, n = z.n; if (t <= T[0]) return z.D[0]; if (t >= T[n - 1]) return z.D[n - 1];
    let i = 1; while (T[i] < t) i++;
    const a = i - 1, L = T[i] - T[a], u = (t - T[a]) / (L || 1e-6), u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * z.D[a] + (u3 - 2 * u2 + u) * L * z.M[a] + (3 * u2 - 2 * u3) * z.D[i] + (u3 - u2) * L * z.M[i];
  }
  const bacak = k => k.bacakM || k.bacak || k.boy * .3, kalca = k => k.kalcaY ? k.kalcaY / k.boy : k.P && k.P.govde && k.B ? k.P.govde.p0.y / k.B : .33;
  const kalin = k => k.tip === 'ayi' ? .19 : k.tip === 'penguen' ? .2 : k.tip === 'piril' ? .16 : .13;
  /* yardımcı kanalları gerçek kanallara çevir */
  function bitir(h, k, bas, yat) {
    const b = bacak(k), kal = kalca(k);
    if (yat) h.ky += (kalin(k) - kal - h.ky) * yat;
    if (bas) { const d = h.ky * k.boy / b * bas; h.aly -= d; h.ary -= d; }
    h.arx = -h.arx;   // bu dosyalarda ayak x'i dışa +; iskelet mutlak ister (+x sol)
    h.yaw = sar(h.yaw); h.pit = sar(h.pit); h.rol = sar(h.rol);
  }
  function ayna(h) {
    for (const [a, b] of CIFT) { const g = h[a]; h[a] = h[b]; h[b] = g; }
    for (const c of TERS) h[c] = -h[c];
  }
  const Y = { TAU, PI, kis, kar, yum, tepe, sar, bitir, ayna, bacak };
  /* ek(h, t, v, k, p): eğrilerden sonra, yere oturtmadan önce ince ayar */
  function poz(ad, o, K, ek) {
    const iz = derle(K, o.sure, o.dongu, o.tut);
    HAREKET.ekle(ad, Object.assign({ gec: .08 }, o, {
      f(h, p, t, v, k) {
        const s = o.dongu ? t % o.sure : p * o.sure; let bas = 1, yat = 0;
        for (let i = 0; i < iz.length; i++) { const z = iz[i], d = oku(z, s); if (z.c === 'bas') bas = d; else if (z.c === 'yat') yat = d; else h[z.c] = d; }
        h.sert = 1;
        if (ek) ek(h, s, v || BOS, k, p);
        if (o.vurus && bacak(k) > .45) {   // uzun bacak topun içinden geçmesin: temas anında ayak topun arkasında
          const w = 1 - yum(.02, .09, abs(s - o.temas)), c = .45 / bacak(k); h.arz *= 1 - w * (1 - c); h.arx *= 1 - w * (1 - c); h.ary += (-.88 - h.ary) * w * .8;
        }
        if (o.yonlu && v && v.yon < 0) ayna(h);   // ayak:'L' aynasını iskelet yapar
        bitir(h, k, bas, yat);
      }
    }));
  }
  const BOS = {};
  HAREKET.poz = poz; HAREKET.yard = Y;

  /* ══════════ DURMA ══════════ */
  HAREKET.ekle('dur', { sure: 2.4, dongu: true, gec: .16, f(h, p, t, v, k) {
    const y = k.huy || BOS, s = sin(TAU * p), s2 = sin(TAU * p * .5 + (k.no || 0)), sal = 1 + (y.sallan || 0) * 2;
    h.ky = -.012 + .007 * s; h.ez = .012 * s; h.grol = .03 * s2 * sal; h.rol = .012 * s2 * sal; h.brol = -.05 * s2; h.bpit = .02 * s; h.gpit = .04;
    h.lx = h.rx = .36 + .04 * s; h.ly = h.ry = -.8 + .025 * s; h.lz = h.rz = .16; h.alx = h.arx = .1; h.alz = .06; h.arz = -.05;
    h.gul = .45; h.kuyruk = .4; h.kulak = .25; h.kanat = .25; bitir(h, k, 1, 0);
  } });

  /* ══════════ KOŞU ══════════ faz: 0..1 = iki adım; ayak yerdeyken gövde ne kadar giderse o kadar geri kayar → kaymaz */
  const hizi = k => max(.2, k.hiz === undefined ? 5 : k.hiz), gucu = z => kis(z / 5.5, .12, 1.1);
  const yerPay = g => kar(.6, .3, min(1, g));
  function acik(k, g, top) { return kar(.3, .87, min(1, g)) * (top ? .88 : 1) * kar(1, (k.huy || BOS).adim || 1, .35); }
  function yol(k, top) {   // tam döngüde (iki adım) gidilen yol, metre
    const z = hizi(k), g = gucu(z), b = 2 * acik(k, g, top) * bacak(k) / yerPay(g); return max(b, z / ((k.huy || BOS).ziplama ? 3 : 3.9));   // çok kısa bacakta titreme olmasın
  }
  let _z = 0, _y = 0, _p = 0;
  let _uc = 0, _bo = 0, _pk = 1;   // ayak ucu uzunluğu ve bilek yüksekliği (bacak boyu biriminde)
  function ayakOlcu(k) { const u = k.uz && k.uz.L; _uc = u && u.f && u.birim ? .7 * u.uc / u.birim : .2; _bo = u && u.f && u.birim ? .5 * u.f.p0.y / u.birim : .08; }
  function ayak(u, s, a, kalk) {
    let dz = 0;
    if (u < s) { const w = u / s; _z = a * (1 - 2 * w); _y = -1; _p = -.22 * (1 - yum(0, .22, w)) + .7 * _pk * yum(.62, 1, w); }
    else {   // havada: kalkarken ve inerken kısa süre yerle aynı hızda gider → sürtünmez
      const w = (u - s) / (1 - s), m = 2 * a * (1 - s) / s, d = .2, e = 1 - w; _z = -a * cos(PI * w);
      if (w < d) dz = -m * w * (1 - w / d) * (1 - w / d); else if (e < d) dz = m * e * (1 - e / d) * (1 - e / d);
      _y = -1 + kalk * Math.pow(sin(PI * w), .7); _p = kar(.7 * _pk, -.22, yum(.08, .75, w));
    }
    const sp = sin(max(0, _p)), cp = 1 - cos(max(0, _p));   // topuk kalkınca ayak ucu olduğu yerde kalsın
    _y += _uc * sp - _bo * cp; _z += dz + _uc * cp + _bo * sp;
  }
  function kosu(h, f, k, top) {
    const y = k.huy || BOS, g = gucu(hizi(k)), kolC = y.kol === undefined ? 1 : y.kol, hop = y.ziplama || 0, sal = y.sallan || 0;
    const Y2 = yol(k, top) / 2 / bacak(k), kisa = 1 - yum(.24, .34, bacak(k)), s = min(yerPay(g), (.95 - .17 * kisa) / Y2), a = Y2 * s,   // adım bacağa sığmıyorsa ayak yerde daha kısa kalır, kaymaz
      yk = k.tip === 'penguen',   // göbeği yere yakın: gövde yükselir, ayak alçaktan ve dıştan geçer (göbeğin içinden değil)
      kalk = yk ? .2 : kar(.2, .58, min(1, g)) * (1 + .35 * kisa), on = .2 * kisa;   // kısa bacak: ayak daha çok kalkar ve öne çıkar, göbeğin altında kaybolmaz
    ayakOlcu(k); _pk = yk ? .3 : 1;
    if (hop) {   // tavşan: iki ayak birlikte iter, uçar, birlikte iner
      const u = f, d = (u - s) / (1 - s), uc = u > s ? 4 * d * (1 - d) : 0, com = u < s ? sin(PI * u / s) : 0;
      ayak(u, s, a, kalk * .7); h.alz = _z + .1 + on; h.aly = _y; h.alp = _p; ayak((u + .955) % 1, s, a, kalk * .7); h.arz = _z - .1 + on; h.ary = _y; h.arp = _p; h.alx = h.arx = .14;
      h.ky = hop * g * uc - .07 * com; h.ez = .09 * uc - .1 * com; h.gpit = .3 * g - .22 * uc + .12 * com; h.bpit = -.8 * h.gpit;
      const c = sin(TAU * (u - s)); h.lx = h.rx = .45 + .18 * uc; h.ly = h.ry = -.5 + .4 * uc * g; h.lz = h.rz = .35 - .3 * c * g; h.kulak = 1;
      const b = u > s ? 1 - uc : 1; bitir2(h, k, b);
    } else {
      ayak(f, s, a, kalk); h.alz = _z + on; h.aly = _y; h.alp = _p; ayak((f + .5) % 1, s, a, kalk); h.arz = _z + on; h.ary = _y; h.arp = _p;
      const q = TAU * (2 * f - s), c = cos(TAU * (f - .05)), alc = cos(q);   // c>0: sol bacak önde
      h.ky = -(.028 + .034 * alc) * min(1, g) * (1 + sal * 1.5); if (yk) h.ky = .06 - .02 * alc * min(1, g); h.ez = -.035 * alc * g * (1 + sal * 2);
      h.gpit = (top ? .1 : .2) * g; h.bpit = -.7 * h.gpit + (top ? .13 : 0); h.gyaw = .24 * c * g * (1 - sal); h.byaw = -h.gyaw * .9;
      const yan = cos(TAU * (f - s / 2)); h.rol = -(.03 + sal * .55) * yan * min(1, g + .2); h.grol = -h.rol * .5; h.brol = -h.rol * .45; h.kx = (.01 + sal * .05) * yan;
      h.alx = h.arx = (sal ? .16 : -.02) + .12 * kisa; if (yk) h.alx = h.arx = .42;
      const lu = -c, ru = c, yu = top ? .16 : 0;   // kol karşı bacakla; önde dirsek bükük ve yukarı, arkada geride açık
      h.lx = .4 + yu + .06 * abs(c) + sal * .6; h.lz = .12 + .52 * lu * g * kolC; h.ly = -.55 + .3 * max(0, lu) * g + .06 * min(0, -lu) + yu * .6;
      h.rx = .4 + yu + .06 * abs(c) + sal * .6; h.rz = .12 + .52 * ru * g * kolC; h.ry = -.55 + .3 * max(0, ru) * g + .06 * min(0, -ru) + yu * .6;
      h.kulak = .6 * g; bitir2(h, k, 1);
    }
    h.gul = top ? .7 : .5; h.cene = .18 * g; h.kas = top ? .2 : 0; h.kuyruk = .6; h.kanat = .5 + .4 * g; h.sert = 1;
  }
  function bitir2(h, k, b) { bitir(h, k, b, 0); }
  HAREKET.ekle('kos', { sure: 1, dongu: true, gec: .12, adim: k => yol(k, false), f(h, p, t, v, k) { kosu(h, p, k, false); } });
  HAREKET.ekle('dripling', { sure: 1, dongu: true, gec: .12, adim: k => yol(k, true), f(h, p, t, v, k) { kosu(h, p, k, true); } });

  /* pas isteyen arkadaş: durur ya da koşarken tek kol yukarıda sallanır */
  HAREKET.ekle('el_kaldir', { sure: .8, dongu: true, gec: .14, f(h, p, t, v, k) {
    const hz = k.hiz || 0, s = sin(TAU * p);
    if (hz > .6) { const e = k._hT, dt = e === undefined || t < e ? 1 / 60 : min(t - e, .06); k._hT = t; k.faz = ((k.faz || 0) + hz * dt / yol(k, false)) % 1; kosu(h, k.faz, k, false); }
    else { h.ky = -.02 + .022 * abs(s); h.alx = h.arx = .16; h.lx = .5; h.ly = -.6; h.lz = .2; bitir(h, k, 1, 0); h.sert = 1; }
    h.rx = .42 + .24 * s; h.ry = .86 - .05 * abs(s); h.rz = .16; h.grol = (h.grol || 0) + .1; h.brol = -.08; h.gul = .9; h.cene = .45; h.kas = .4; h.kulak = .7; h.kuyruk = 1;
  } });

  /* ══════════ ŞUT VE PAS ══════════ (sağ ayakla yazıldı, ayak:'L' aynalar) */
  poz('sut', { vurus: true, sure: .55, temas: .16, gec: .05 }, [
    [0, { arz: -.1, alz: .02 }],
    [.09, { arz: -.84, ary: -.5, arx: .12, arp: .9, alz: .3, alx: .1, ky: -.05, ez: -.06, yaw: -.22, gyaw: -.3, gpit: .06, lx: .85, ly: -.05, lz: .4, rx: .55, ry: -.55, rz: -.5, bpit: .22, byaw: .3, kas: -.5, gul: .1 }],
    [.16, { arz: .62, ary: -.8, arx: 0, arp: .55, alz: .02, ky: -.03, ez: .04, yaw: .04, gyaw: .1, gpit: -.14, lx: .85, ly: -.15, lz: -.1, rx: .7, ry: -.45, rz: .1, bpit: .28, byaw: 0, kas: -.6, cene: .5 }],
    [.27, { arz: .92, ary: -.22, arx: -.18, arp: .4, alz: -.16, alp: .5, ky: .03, ez: .09, yaw: .3, gyaw: .38, gpit: -.3, rol: .04, lx: .6, ly: -.35, lz: .55, rx: .8, ry: -.2, rz: -.55, bpit: .1, byaw: -.4, kas: .3, gul: .9, cene: .6 }],
    [.4, { arz: .5, ary: -.72, arx: 0, arp: -.1, alz: -.2, alp: .3, ky: -.045, ez: -.05, yaw: .16, gyaw: .12, gpit: .12, lx: .55, ly: -.5, lz: .3, rx: .6, ry: -.5, rz: 0, bpit: -.05, byaw: -.1, gul: .8, cene: .2 }],
    [.55, { arz: .1, alz: -.08, gpit: .05, lx: .4, ly: -.7, lz: .2, rx: .4, ry: -.7, rz: .1, gul: .7 }]
  ], (h, t, v, k) => { if (k.tip === 'ayi') { h.ky -= .03 * tepe(0, .16, t); h.ez -= .06 * tepe(0, .16, t); } });

  /* güçlü/yıldız şutu: daha büyük kurulma, vuruşta iki ayak da havada, bir ayak üstünde hoplayarak iniş */
  poz('sut_guclu', { vurus: true, sure: .85, temas: .24, gec: .06 }, [
    [0, { arz: 0 }],
    [.13, { arz: -.93, ary: -.28, arx: .2, arp: 1, alz: .42, alx: .12, ky: -.1, ez: -.13, yaw: -.4, gyaw: -.5, gpit: -.1, lx: .8, ly: .5, lz: .3, rx: .7, ry: -.2, rz: -.65, bpit: .25, byaw: .6, kas: -.8, gul: 0 }],
    [.18, { arz: -.88, ary: -.36, alz: .3, ky: -.06, yaw: -.3, gyaw: -.42, ez: -.05 }],
    [.24, { arz: .66, ary: -.76, arx: 0, arp: .6, alz: .02, alp: .2, ky: .0, ez: .08, yaw: .08, gyaw: .16, gpit: -.2, pit: -.05, lx: .9, ly: 0, lz: -.2, rx: .7, ry: -.4, rz: .2, bpit: .3, byaw: 0, kas: -.8, cene: .7, bas: 1 }],
    [.38, { arz: .96, ary: .12, arx: -.2, arp: .5, aly: -.86, alz: -.4, alp: .9, ky: .13, ez: .16, yaw: .5, gyaw: .5, gpit: -.3, pit: -.2, lx: .7, ly: -.1, lz: .6, rx: .85, ry: .15, rz: -.5, bpit: .2, byaw: -.6, kas: .5, gul: 1, cene: .9, bas: 0 }],
    [.54, { arz: .55, ary: -.6, arx: .1, arp: 0, aly: -1, alz: .05, alp: -.1, ky: -.09, ez: -.13, yaw: .32, gyaw: .1, gpit: .26, pit: 0, lx: .85, ly: -.05, lz: .3, rx: .85, ry: -.05, rz: .1, bpit: -.2, byaw: -.2, gul: 1, cene: .4, bas: 1 }],
    [.68, { arz: .2, ary: -.94, alz: -.05, ky: .015, ez: .04, yaw: .1, gpit: 0, lx: .55, ly: -.45, rx: .55, ry: -.45, gul: 1 }]
  ], (h, t, v, k) => { if (k.tip === 'tavsan') h.ky += .1 * tepe(.2, .56, t); });

  poz('pas', { vurus: true, sure: .42, temas: .12, gec: .05 }, [
    [.07, { arz: -.52, ary: -.74, arx: .2, arp: .1, alz: .16, alx: .08, ky: -.03, yaw: -.14, gyaw: -.16, gpit: .08, lx: .7, ly: -.4, lz: .3, rx: .55, ry: -.6, rz: -.25, bpit: .15, byaw: .1 }],
    [.12, { arz: .56, ary: -.88, arx: .06, arp: -.2, alz: 0, ky: -.02, yaw: .06, gyaw: .05, gpit: 0, lx: .7, ly: -.4, lz: 0, rx: .6, ry: -.55, rz: .1, bpit: .12, byaw: 0, kas: .2 }],
    [.21, { arz: .74, ary: -.55, arx: -.1, arp: -.25, alz: -.1, ky: .012, ez: .03, yaw: .16, gyaw: .16, gpit: -.1, lx: .6, ly: -.4, lz: .4, rx: .75, ry: -.3, rz: -.1, bpit: -.08, byaw: -.1, gul: .9, kas: .4 }],
    [.32, { arz: .3, ary: -.92, arp: 0, ky: -.02, gpit: .05, lx: .45, ly: -.65, rx: .5, ry: -.6, gul: .8 }]
  ]);

  /* gelişine: bekletmeden, gövde yana yatar, bacak yandan savrulur */
  poz('gelisine', { vurus: true, sure: .6, temas: .14, gec: .04 }, [
    [.07, { arz: -.62, ary: -.5, arx: .55, arp: .5, alz: .1, alx: -.05, ky: -.04, ez: -.05, yaw: -.5, gyaw: -.3, rol: -.18, lx: .95, ly: .1, lz: .2, rx: .6, ry: -.3, rz: -.5, byaw: .6, bpit: .1, kas: -.5 }],
    [.14, { arz: .6, ary: -.74, arx: .14, arp: .4, alz: 0, ky: .0, ez: .05, yaw: .05, gyaw: .1, rol: -.34, gpit: -.05, lx: .95, ly: -.1, lz: -.1, rx: .8, ry: 0, rz: .1, byaw: 0, bpit: .12, cene: .6, kas: -.6 }],
    [.27, { arz: .8, ary: -.3, arx: -.4, arp: .4, alz: -.1, alp: .5, ky: .05, ez: .1, yaw: .75, gyaw: .4, rol: -.24, gpit: -.12, lx: .7, ly: -.2, lz: .5, rx: .9, ry: .2, rz: -.4, byaw: -.9, gul: 1, cene: .7, kas: .5 }],
    [.42, { arz: .35, ary: -.86, arx: .1, arp: 0, alz: -.1, ky: -.06, ez: -.08, yaw: .4, rol: 0, gpit: .14, lx: .7, ly: -.3, rx: .7, ry: -.3, byaw: -.3, gul: 1, cene: .3 }]
  ], (h, t, v, k) => { if (bacak(k) > .45) h.rol *= .45; });

  /* orta: topun altına girer, gövde geriye kavis yapar, kollar kanat gibi */
  poz('orta', { vurus: true, sure: .65, temas: .18, gec: .06 }, [
    [.1, { arz: -.8, ary: -.55, arx: .35, arp: .8, alz: .28, ky: -.07, ez: -.07, yaw: -.5, gyaw: -.3, gpit: .05, lx: .95, ly: .15, lz: .2, rx: .6, ry: -.4, rz: -.5, byaw: .5, bpit: .2, kas: -.3 }],
    [.18, { arz: .66, ary: -.86, arx: .1, arp: .3, alz: 0, ky: -.04, ez: .03, yaw: 0, gyaw: 0, gpit: -.22, rol: -.12, lx: .95, ly: .1, lz: -.1, rx: .8, ry: -.2, rz: .1, byaw: 0, bpit: .3, cene: .4 }],
    [.33, { arz: .85, ary: .02, arx: -.3, arp: 0, alz: -.18, alp: .6, ky: .05, ez: .13, yaw: .5, gyaw: .25, gpit: -.4, rol: -.1, lx: .9, ly: .4, lz: .3, rx: .95, ry: .3, rz: -.3, byaw: -.4, bpit: -.3, gul: .9, cene: .5, kas: .6 }],
    [.48, { arz: .4, ary: -.85, arx: 0, arp: 0, alz: -.1, ky: -.05, ez: -.06, yaw: .25, gpit: .1, lx: .6, ly: -.4, rx: .6, ry: -.4, bpit: -.25, gul: .9 }]
  ]);

  /* topu yumuşatarak alma */
  poz('karsila', { sure: .36, temas: .1, gec: .06 }, [
    [.1, { arz: .62, ary: -.7, arx: .06, arp: -.35, alz: -.12, ky: -.02, ez: .03, gpit: -.05, lx: .7, ly: -.35, lz: .2, rx: .7, ry: -.35, rz: .1, bpit: .25, kas: .3 }],
    [.2, { arz: .28, ary: -.9, arp: .1, alz: -.06, ky: -.06, ez: -.06, gpit: .14, lx: .6, ly: -.5, lz: .2, rx: .6, ry: -.5, rz: .2, bpit: .22, gul: .7 }]
  ]);

  /* ══════════ TOP SAVAŞI ══════════ */
  poz('hazirlan', { sure: .55, gec: .08 }, [   // rakip "geliyorum!" der: hop, kollar açık, tek ayak havada
    [.1, { ky: -.1, ez: -.13, gpit: .2, lx: .55, ly: -.5, lz: -.3, rx: .55, ry: -.5, rz: -.3, alx: .2, arx: .2, kas: -.4 }],
    [.24, { ky: .13, ez: .12, gpit: -.12, lx: .8, ly: .55, lz: .2, rx: .8, ry: .55, rz: .2, alx: .3, arx: .25, arz: .5, ary: -.45, arp: -.3, aly: -.92, alp: .6, cene: .6, gul: .6, kas: -.6, bas: 0, kulak: 1, kanat: 1 }],
    [.36, { ky: -.05, ez: -.09, aly: -1, alp: 0, arz: .55, ary: -.5, bas: 1, lx: .85, ly: .4, rx: .85, ry: .4, gpit: -.02 }],
    [.46, { ky: 0, ez: .03, arz: .62, ary: -.42, arp: -.4, alx: .15, lx: .85, ly: .5, rx: .85, ry: .5, rol: .06, gpit: -.1, cene: .5, kas: -.6 }],
    [.55, { arz: .5, ary: -.8, lx: .8, ly: .1, rx: .8, ry: .1, gpit: .15, ky: -.04 }]
  ]);

  const kapBiz = [   // uzun hamleyle ayak uzatma
    [.06, { ky: -.05, ez: -.05, gpit: .1, arz: -.25, ary: -.85, lx: .6, ly: -.4, rx: .6, ry: -.4 }],
    [.16, { ky: -.2, kz: .07, ez: .03, gpit: .1, arz: .9, ary: -.96, arp: -.35, alz: -.72, alp: .8, lx: .9, ly: .0, lz: -.2, rx: .85, ry: -.1, rz: .2, bpit: .15, kas: -.5, cene: .4 }],
    [.27, { ky: -.21, kz: .07, gpit: .2, arz: .7, ary: -1, arp: 0, alz: -.75, alp: .8, lx: .9, ly: .15, lz: -.1, rx: .85, ry: .05, rz: .1, gul: .8 }],
    [.42, { ky: -.07, kz: .02, gpit: .14, arz: .3, alz: -.35, aly: -.9, alp: .3, lx: .6, ly: -.4, rx: .6, ry: -.4, gul: .9 }]
  ];
  /* rakip: kapma anına (.55) dek "geliyorum!" der: kollar yukarı açık, iki kısa hop, titreyen eller; son .14 sn'de ayağını uzatır */
  const kapRak = [
    [.06, { ky: -.1, ez: -.12, gpit: .16, lx: .8, ly: .1, lz: .1, rx: .8, ry: .1, rz: .1, alx: .2, arx: .2, kas: -.5, bas: 1 }],
    [.15, { ky: .11, ez: .1, gpit: -.06, lx: .8, ly: .75, lz: .1, rx: .8, ry: .75, rz: .1, alx: .3, arx: .3, aly: -.85, ary: -.85, alp: .5, arp: .5, bas: 0, cene: .6, gul: .6, kas: -.6 }],
    [.24, { ky: -.05, ez: -.1, gpit: .06, lx: .9, ly: .6, rx: .9, ry: .6, aly: -1, ary: -1, alp: 0, arp: 0, bas: 1 }],
    [.33, { ky: .09, ez: .09, gpit: -.06, lx: .8, ly: .8, rx: .8, ry: .8, alx: .3, arx: .3, aly: -.88, ary: -.7, arz: -.3, alp: .5, arp: .5, bas: 0, cene: .6, gul: .6 }],
    [.42, { ky: -.07, ez: -.08, gpit: .1, lx: .9, ly: .6, rx: .9, ry: .6, aly: -1, ary: -.75, arz: -.4, alp: 0, bas: 1 }],
    [.55, { ky: -.12, kz: .06, ez: .03, gpit: .1, lx: .9, ly: .4, lz: -.1, rx: .9, ry: .4, rz: .1, alx: .1, arx: 0, arz: .9, ary: -.95, arp: -.3, alz: -.5, alp: .6, kas: -.5, cene: .5, gul: .6 }]
  ];
  const izB = derle(kapBiz, .55), izR = derle(kapRak, .55, false, true);
  HAREKET.ekle('kap', { sure: .55, temas: .16, gec: .05, f(h, p, t, v, k) {
    const rak = k.takim !== undefined && k.takim !== 'biz', iz = rak ? izR : izB, s = p * .55; let bas = 1;
    for (let i = 0; i < iz.length; i++) { const z = iz[i], d = oku(z, s); if (z.c === 'bas') bas = d; else h[z.c] = d; }
    if (rak) { const w = tepe(.1, .5, s), n = sin(s * 46); h.ly += .14 * n * w; h.ry -= .14 * n * w; h.rol += .05 * n * w; h.kulak = 1; h.kuyruk = 1; h.kanat = 1; }
    h.sert = 1; bitir(h, k, bas, 0);
  } });

  const kayIns = [[0, { gpit: .1 }],
    [.12, { ky: -.13, gpit: -.1, arz: .7, ary: -.85, alz: -.3, lx: .8, ly: -.3, rx: .7, ry: -.3, rz: -.4, bas: 1 }],
    [.26, { yat: 1, pit: -.5, rol: .22, yaw: .12, bas: 0, arz: .72, ary: -.68, arx: .05, arp: -.5, alz: .28, aly: -.42, alx: .35, alp: .3, gpit: .28, lx: .75, ly: .55, lz: .2, rx: .7, ry: -.35, rz: -.55, bpit: .1, gul: .7, cene: .6, kas: -.2, ez: .06 }],
    [.58, { yat: 1, pit: -.42, rol: .18, yaw: .1, bas: 0, arz: .7, ary: -.7, arp: -.4, alz: .3, aly: -.4, alx: .35, gpit: .32, lx: .8, ly: .4, lz: .2, rx: .7, ry: -.4, rz: -.5, gul: 1, cene: .6 }],
    [.74, { yat: .45, pit: -.1, rol: .05, bas: .6, arz: .4, ary: -.85, arp: 0, alz: -.1, aly: -.8, gpit: .4, lx: .6, ly: -.3, lz: .3, rx: .6, ry: -.5, rz: .1 }],
    [.9, { yat: 0, pit: 0, bas: 1 }]];
  const kayPen = [[0, {}],
    [.07, { ky: -.08, ez: -.14, gpit: .25, lx: .6, ly: -.3, lz: -.5, rx: .6, ry: -.3, rz: -.5 }],
    [.15, { ky: .02, pit: 1.1, ez: .1, bas: 0, bpit: -.6, lx: .9, ly: .1, lz: -.1, rx: .9, ry: .1, rz: -.1, alz: -.3, arz: -.3, aly: -.9, ary: -.9 }],
    [.23, { yat: 1, pit: 1.5, ez: .08, bas: 0, bpit: -1, lx: .95, ly: -.1, lz: -.1, rx: .95, ry: -.1, rz: -.1, alp: 1.2, arp: 1.2, gul: 1, cene: .7 }],
    [.75, { yat: 1, pit: 1.5, ez: .02, bas: 0, bpit: -.9, alp: 1.2, arp: 1.2, lx: .9, ly: 0, rx: .9, ry: 0, gul: 1, cene: .6 }],
    [.83, { yat: .4, pit: .7, ez: -.08, bas: .4, bpit: -.3, lx: .7, ly: -.6, lz: .4, rx: .7, ry: -.6, rz: .4 }],
    [.9, { yat: 0, pit: 0, bas: 1, ez: .05 }]];
  /* kayarak top alma; penguen göbek üstü kayar (yerde ~.6 sn kalır) */
  const izI = derle(kayIns, .9), izP = derle(kayPen, .9);
  HAREKET.ekle('kay', { sure: .9, temas: .26, gec: .06, f(h, p, t, v, k) {
    const pen = k.tip === 'penguen', iz = pen ? izP : izI, s = p * .9; let bas = 1, yat = 0;
    for (const z of iz) { const d = oku(z, s); if (z.c === 'bas') bas = d; else if (z.c === 'yat') yat = d; else h[z.c] = d; }
    if (pen) { const c = sin(t * 26) * tepe(.22, .8, s); h.ly += .25 * c; h.ry += .25 * c; h.rol = .12 * sin(t * 9) * tepe(.22, .8, s); h.kanat = 1; }
    h.sert = 1; bitir(h, k, bas, yat);
  } });

  /* ══════════ ÇALIM ══════════ */
  poz('donus_topla', { hile: false, bak: false, sure: .6, gec: .05 }, [
    [0, { yaw: 0 }],
    [.1, { yaw: .5, ky: -.07, ez: -.08, arz: .55, ary: -.6, arp: .3, gpit: .1, lx: .8, ly: -.2, lz: .3, rx: .85, ry: -.2, bpit: .25, byaw: .4, gul: .6 }],
    [.3, { yaw: PI, ky: .02, ez: .07, arz: -.4, ary: -.6, arp: .8, alp: .7, aly: -.92, gpit: -.05, lx: .95, ly: .25, lz: 0, rx: .95, ry: .25, rz: 0, bpit: .1, byaw: .7, gul: 1, cene: .5 }],
    [.48, { yaw: TAU - .35, ky: -.05, ez: -.06, arz: .4, ary: -.9, arp: 0, alp: 0, aly: -1, alz: -.35, gpit: .14, lx: .85, ly: 0, rx: .8, ry: -.1, byaw: .25, gul: 1, cene: .4 }],
    [.6, { yaw: TAU, byaw: 0 }]
  ]);
  /* top tabanın altında çekilir, iki ayak değiştirerek tam tur (Feza'nın en havalı çalımı) */
  poz('calim_don', { hile: false, bak: false, sure: .8, gec: .05 }, [
    [0, { yaw: 0 }],
    [.12, { yaw: -.2, ky: -.05, ez: -.05, arz: .72, ary: -.5, arp: -.1, gpit: -.05, lx: .85, ly: 0, lz: .2, rx: .8, ry: -.3, rz: -.2, bpit: .3, gul: .5, kas: .4 }],
    [.26, { yaw: 1.4, ky: -.1, ez: -.08, arz: -.2, ary: -.55, arp: .4, alp: .6, gpit: .12, rol: -.12, lx: .9, ly: .3, lz: 0, rx: .9, ry: -.2, rz: 0, bpit: .3, byaw: .5 }],
    [.42, { yaw: 3.6, ky: .05, ez: .1, arz: .1, ary: -.7, arp: .7, alz: .62, aly: -.55, alp: .1, gpit: -.1, rol: .1, lx: .95, ly: .4, rx: .95, ry: .4, byaw: .7, gul: 1, cene: .7 }],
    [.6, { yaw: 5.9, ky: -.08, ez: -.1, arz: .45, ary: -1, arp: 0, alz: -.4, aly: -.95, alp: .5, gpit: .2, rol: 0, lx: .8, ly: -.1, rx: .8, ry: -.1, byaw: .3, gul: 1, cene: .5 }],
    [.8, { yaw: TAU, byaw: 0, gul: 1 }]
  ]);
  /* bacak arası: ayak ucuyla dürt, sonra yandan hoplayarak dolaş */
  poz('calim_bacak', { sure: .75, temas: .14, gec: .05 }, [
    [.07, { arz: -.35, ary: -.75, arp: .6, ky: -.05, ez: -.05, gpit: .12, lx: .7, ly: -.3, rx: .7, ry: -.3, bpit: .2, kas: .5 }],
    [.14, { arz: .66, ary: -.86, arp: .3, ky: -.04, gpit: -.05, lx: .8, ly: -.1, lz: .1, rx: .8, ry: -.2, bpit: .25, gul: .7 }],
    [.27, { arz: .2, ary: -.95, arx: .55, arp: 0, alx: .35, alz: -.1, ky: -.11, ez: -.12, rol: .24, yaw: -.3, gpit: .12, lx: .9, ly: .3, rx: .7, ry: -.5, byaw: .4, gul: 1 }],
    [.42, { arz: .3, ary: -.6, arx: .1, alx: .2, alz: -.35, aly: -.8, alp: .8, ky: .085, ez: .1, rol: -.16, yaw: .35, gpit: -.05, lx: .9, ly: .5, rx: .9, ry: .5, bas: 0, byaw: -.2, gul: 1, cene: .8 }],
    [.58, { arz: .4, ary: -1, arx: 0, alx: .05, alz: -.3, aly: -1, alp: .3, ky: -.07, ez: -.08, rol: 0, yaw: .1, gpit: .2, lx: .6, ly: -.3, rx: .6, ry: -.3, bas: 1, gul: 1, cene: .3 }]
  ]);

  /* ══════════ SENDELEME, POPO ÜSTÜ DÜŞME, KALKMA ══════════ */
  poz('sendele', { sure: .4, gec: .04 }, [
    [.09, { rol: .24, gpit: .3, ky: -.03, ez: -.06, arx: .4, arz: .3, ary: -.9, alz: -.3, aly: -.75, lx: .95, ly: .5, lz: .1, rx: .9, ry: -.2, rz: .3, brol: -.25, sas: .9, cene: .5, kas: .8 }],
    [.2, { rol: -.18, gpit: -.14, ky: .015, ez: .05, arx: .1, arz: -.2, ary: -.8, alx: .3, alz: .3, aly: -1, lx: .9, ly: -.1, lz: .3, rx: .95, ry: .6, rz: 0, brol: .2, sas: .7, cene: .4 }],
    [.31, { rol: .06, gpit: .1, ky: -.04, ez: -.04, arz: .15, ary: -1, alz: 0, lx: .7, ly: -.3, rx: .7, ry: -.2, sas: .2, gul: .4 }]
  ]);
  const OTUR = { yat: 1, pit: -.12, bas: 0, alx: .32, arx: .32, aly: -.12, ary: -.12, alz: .93, arz: .93, alp: -.35, arp: -.35, gpit: .1, lx: .55, ly: -.75, lz: -.15, rx: .55, ry: -.75, rz: -.15 };
  poz('otur_dus', { sure: 1, gec: .04, tut: true }, [
    [0, { yat: 0, pit: 0, bas: 1 }],
    [.1, { ky: .05, pit: -.3, bas: 0, alz: .65, aly: -.7, arz: .85, ary: -.35, arx: .2, alx: .15, gpit: -.05, lx: .85, ly: .6, lz: .3, rx: .85, ry: .7, rz: .2, sas: 1, cene: .8, kas: 1 }],
    [.24, { yat: 1, pit: -.5, alx: .4, arx: .4, alz: .72, aly: .5, arz: .75, ary: .42, alp: -.3, arp: -.3, ez: -.2, gpit: .35, lx: .9, ly: .3, lz: .3, rx: .9, ry: .3, rz: .3, sas: 1, cene: .6, bas: 0 }],
    [.34, { yat: .82, ez: .08, pit: -.3 }],
    [.46, Object.assign({ ez: -.08, sas: .8, cene: .2, brol: .12 }, OTUR)],
    [.64, { ez: 0, brol: -.16, byaw: .3 }], [.82, { brol: .12, byaw: -.3, sas: .4, kas: .5 }],
    [1, Object.assign({ ez: 0, brol: 0, byaw: 0, gul: .3, sas: .2, cene: 0, kas: .3 }, OTUR)]
  ], (h, t, v, k) => { if (k.tip === 'ayi') h.rol = .35 * sin((t - .24) * 11) * yum(.2, .3, t) * (1 - yum(.5, 1, t)); });   // ayı iki yana yuvarlanır
  poz('kalk', { sure: .5, gec: .06 }, [
    [0, Object.assign({}, OTUR)],
    [.14, { yat: .8, pit: .15, bas: .3, alx: .25, arx: .25, alz: .3, arz: .5, aly: -.5, ary: -.6, alp: 0, arp: 0, gpit: .55, lx: .5, ly: -.6, lz: .5, rx: .5, ry: -.6, rz: .5, ez: -.1, kas: -.3 }],
    [.28, { yat: 0, ky: -.13, pit: 0, bas: 1, alx: .15, arx: .15, alz: 0, arz: .1, aly: -1, ary: -1, gpit: .4, lx: .6, ly: -.3, lz: .4, rx: .6, ry: -.3, rz: .4, ez: -.08 }],
    [.39, { ky: .025, ez: .07, gpit: -.06, alp: .3, arp: .3, lx: .6, ly: -.3, lz: .1, rx: .6, ry: -.3, rz: .1, gul: .6 }]
  ]);
})();
