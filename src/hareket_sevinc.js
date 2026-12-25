/* Feza Futbol · sevinçler, üzülmeler, giriş hareketleri (HAREKET kanalları: PLAN §5.5)
   Vuruş 120 bpm: B(t) = yarım saniyede bir tık. Döngüler 1 ya da 2 saniye, hep vuruşta başlar. */
(function () {
  'use strict';
  const H_ = window.HAREKET; if (!H_ || !H_.ekle) { console.warn('hareket_sevinc: HAREKET yok'); return; }
  const PI = Math.PI, T2 = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max;
  const kis = (x, a, b) => x < a ? a : x > b ? b : x, kar = (a, b, w) => a + (b - a) * w;
  const yum = (a, b, x) => { x = kis((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const mod = (x, n) => ((x % n) + n) % n;
  const tas = q => { q = kis(q, 0, 1); const u = q - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };      // hedefi hafif aşıp oturur
  const vurgu = t => { const q = mod(t, .5) / .5; return Math.exp(-5 * q); };                                // vuruş anında 1, söner
  const hop = q => q <= 0 || q >= 1 ? 0 : 4 * q * (1 - q);
  const el = (h, s, x, y, z) => { if (s) { h.rx = x; h.ry = y; h.rz = z; } else { h.lx = x; h.ly = y; h.lz = z; } };
  const eller = (h, x, y, z) => { el(h, 0, x, y, z); el(h, 1, x, y, z); };
  const ay = (h, s, x, y, z, p) => { if (s) { h.arx = -x; h.ary = y; h.arz = z; h.arp = p || 0; } else { h.alx = x; h.aly = y; h.alz = z; h.alp = p || 0; } }; // x dışa +
  const yuz = (h, gul, cene, kas, yanak) => { h.gul = gul; h.cene = cene; h.kas = kas; h.yanak = yanak ?? max(0, gul) * .8; };
  const canli = (h, e) => { h.kulak = e; h.kuyruk = e; h.kanat = e; };
  /* yerinde koşu ayağı: f devir */
  function kos(h, f, a, yuk) { for (const s of [0, 1]) { const q = mod(f + s * .5, 1), g = q * T2; ay(h, s, .05, -1 + max(0, sin(g)) * yuk, cos(g) * a, max(0, sin(g)) * .5); } }
  /* zıplayış (q 0..1, y: boy oranı): çök, uç, kon. Havada ayaklar gövdeyle gelir. */
  function zip(h, q, y, bacak) {
    if (q < .2) { const w = yum(0, .16, q); h.ky -= .055 * w; h.ez -= .10 * w; }
    else if (q < .8) { const u = (q - .2) / .6, k = hop(u); h.ky += y * k; h.ez += .12 * (1 - 2 * abs(u - .5)); if (bacak) bacak(k, u); return k; }
    else { const w = 1 - yum(.8, 1, q); h.ky -= .055 * w; h.ez -= .13 * w; }
    return 0;
  }
  /* omuz: omuzun gövde ortasına uzaklığı (kol boyu); eller göğsün önünde buluşsun diye. bacakO: bacağın boya oranı, Feza = 1 */
  const omuz = k => { if (!k || !k.uz || !k.uz.L || !k.uz.L.kol) return .35; return k._omz || (k._omz = kis(abs(k.uz.L.a.p0.x) / k.uz.L.kol, .1, .75)); };
  const bacakO = k => k && k.bacakM ? kis(1.2 * Math.pow(k.bacakM / k.boy / .216, 3), .3, 1.5) : 1;
  const ekle = (ad, sure, dongu, f, gec, ek) => H_.ekle(ad, Object.assign({ sure, dongu, gec: gec ?? .14, f: /^uzul/.test(ad) ? f : (h, p, t, v, k) => { f(h, p, t, v, k); if (h.ky < 0) h.ky *= bacakO(k); } }, ek || {}));

  /* ---------------- Feza'nın sekiz sevinci ---------------- */
  /* 1 uçak: kollar kanat, sağa sola süzülerek koşar */
  ekle('sevin1', 2, true, (h, p, t) => {
    const y = sin(t * PI), b = abs(sin(t * T2 * 2));
    kos(h, t * 2, .42, .42); h.ky = .035 * b; h.kx = .22 * y; h.kz = .07 * sin(t * T2);
    h.rol = -.34 * cos(t * PI); h.yaw = .30 * cos(t * PI); h.gpit = .16; h.bpit = -.16; h.brol = .20 * cos(t * PI);
    el(h, 0, .98, .12, -.10); el(h, 1, .98, .12, -.10); yuz(h, 1, .55, .5); canli(h, .9);
  });
  /* 2 dizüstü kayış (3 sn): atlayıp kayar, geriye yaslanır, kollarıyla pompalar, ayağa fırlar, yumruk sallar */
  ekle('sevin2', 3, true, (h, p, t) => {
    const u = mod(t, 3), g = yum(.08, .34, u) * (1 - yum(1.62, 1.84, u)), y = sin((u - .45) * T2), a = max(0, y), b = max(0, -y), f = yum(1.66, 1.90, u) * (1 - yum(2.80, 3, u)), hv = hop((u - 1.70) / .56), s = sin((u - 2.2) * T2), dn = yum(2.2, 2.35, u) * (1 - yum(2.85, 3, u));
    if (u < .14) kos(h, u * 3, .5, .4); else for (const i of [0, 1]) { const q = i ? max(0, -s) : max(0, s); ay(h, i, .08 + .70 * g + .30 * hv + .10 * dn, kar(-1, -.45, g) + .16 * hv + .26 * q * dn, -.40 * g + .12 * q * dn, .9 * g + .5 * hv); }
    h.kz = -.42 * (1 - yum(0, .95, u)) + .12 * yum(.3, 1, u) - .54 * yum(1.9, 3, u); h.ky = .15 * hop((u - .04) / .34) - .115 * g + .16 * hv - .05 * hop((u - 2.24) / .18) + .03 * abs(s) * dn;
    const yas = yum(.30, .62, u) * (1 - yum(.78, 1.02, u)) + yum(1.18, 1.36, u) * (1 - yum(1.50, 1.64, u));   // iki kez geriye yaslanır
    h.gpit = -.44 * yas + .22 * g * (1 - yas) - .08 * f; h.pit = -.16 * yas; h.bpit = .30 * yas - .16 * g * (1 - yas) - .14 * hv; h.grol = .22 * y * g * (1 - yas) + .12 * s * dn; h.gyaw = -.20 * y * g * (1 - yas); h.brol = -.12 * y * g - .10 * s * dn;
    h.kx = .06 * s * dn; h.rol = .08 * s * dn; h.ez = -.10 * hop((u - .34) / .22) + .08 * yas - .13 * hop((u - 1.56) / .2) + .12 * hv - .10 * hop((u - 2.24) / .2);
    const e = (i, q) => { const x = kar(.25, kar(.52 + .30 * q, .92, yas), g), yy = kar(-.8, kar(-.30 + 1.15 * q, .42, yas), g), z = kar(.1, kar(.40 - .2 * q, -.05, yas), g), q2 = i ? max(0, -s) : max(0, s); el(h, i, kar(x, kar(.42, .56, 1 - dn), f), kar(yy, kar(.95, -.25 + 1.2 * q2, dn), f), kar(z, .16, f)); }; e(0, a); e(1, b);
    yuz(h, 1, .55 + .45 * max(yas, hv), .7); canli(h, .6 + .4 * hv);
  });
  /* 3 robot: her vuruşta köşeli yeni duruş, arada kıpırtısız */
  const ROB = [[.66, .52, .05, .62, -.60, .05, .32, .10], [.62, -.60, .05, .66, .52, .05, -.32, -.10], [.62, -.02, .55, .62, -.02, .55, 0, .16], [.80, .30, 0, .80, -.55, 0, .20, -.16]];
  ekle('sevin3', 2, true, (h, p, t) => {
    const i = Math.floor(t / .5 + 1e-4), q = tas(mod(t, .5) / .15), a = ROB[mod(i - 1, 4)], b = ROB[mod(i, 4)], m = n => kar(a[n], b[n], t < .5 && i === 0 ? min(1, q) : q);
    el(h, 0, m(0), m(1), m(2)); el(h, 1, m(3), m(4), m(5)); h.byaw = m(6); h.grol = m(7); h.gyaw = -m(6) * .5;
    const s = mod(i, 2), k = hop(mod(t, .5) / .28); ay(h, s, .10, -1 + .30 * k, .10 * k, 0); ay(h, 1 - s, .10, -1, 0, 0);
    h.ky = -.02 * vurgu(t); h.brol = -m(7) * .6; yuz(h, .8, mod(i, 2) ? .45 : .1, i % 4 === 2 ? 1 : .2); h.sas = .25; canli(h, .2);
  }, .1);
  /* 4 hızlı takla (yarım saniyeden kısa), zıpla, yıldız ol; yıldızken iki yana yaylan */
  ekle('sevin4', 2, true, (h, p, t) => {
    const u = mod(t, 2); h.sert = 1;
    const top = yum(0, .10, u) * (1 - yum(.42, .54, u)), y = yum(.50, .64, u) * (1 - yum(1.82, 2, u)), v = vurgu(t), w = sin((u - .9) * T2) * yum(.85, 1, u) * y, a = max(0, w), b = max(0, -w);
    h.pit = T2 * yum(.06, .52, u); h.ky = -.10 * top + .20 * hop((u - .06) / .48) + .20 * hop((u - .52) / .36) - .035 * hop((u - .86) / .2) + .03 * abs(w);
    h.ez = -.10 * top + .10 * hop((u - .54) / .3) - .10 * hop((u - .86) / .2); h.kz = -.14 + .14 * yum(.06, .5, u) - .14 * yum(1.7, 2, u);
    h.gpit = .55 * top; h.bpit = .40 * top - .10 * y; for (const i of [0, 1]) ay(h, i, .10 * top + .66 * y, -1 + .45 * top + .24 * y + .24 * (i ? a : b), .34 * top, .3 * top);
    eller(h, .25 + .10 * top + .52 * y, -.9 + .35 * top + 1.50 * y + .10 * v * y, .1 + .52 * top); h.rol = .20 * w; h.kx = -.05 * w; h.brol = -.10 * w; yuz(h, 1, .35 + .6 * y, .3 + .5 * y); h.kirp = top > .6 ? 1 : 0; canli(h, y);
  });
  /* 5 göbek dansı: kalça çember çizer, bir el göbekte, öteki başın yanında döner */
  ekle('sevin5', 1, true, (h, p, t) => {
    const g = t * T2, c = cos(g), s = sin(g), m = mod(t, 4), w = yum(1.7, 2, m) * (1 - yum(3.7, 4, m)), e = (i, a) => el(h, i, kar(.60 + .12 * c, .02, a) + .30 * a * (1 - a), kar(.62 + .12 * s, -.50 + .06 * s, a), kar(.12, .50 + .04 * c, a));
    h.kx = .055 * c; h.kz = .035 * s; h.rol = .13 * c; h.grol = -.30 * c; h.gpit = -.14 + .10 * s; h.brol = .14 * c; h.byaw = .10 * s; h.ky = -.045 - .012 * cos(g * 2);
    ay(h, 0, .30, -.96, 0, 0); ay(h, 1, .30, -.96, 0, 0);
    e(0, 1 - w); e(1, w); h.ez = .04 * cos(g * 2);
    yuz(h, 1, .35 + .25 * abs(s), .5, 1); canli(h, .8);
  });
  /* 6 kalp: iki el göğsün önünde birleşir, kalp vuruşta öne atar */
  ekle('sevin6', 2, true, (h, p, t, V_, K_) => {
    const v = vurgu(t), y = sin(t * PI), g = yum(0, .25, t);
    eller(h, kar(.4, -.02, g), kar(-.3, -.08 + .06 * v, g), .62 + .22 * v); if (K_) esya(K_, "kalp"); 
    h.kx = .05 * y; h.rol = -.09 * y; h.brol = .24 * y; h.gpit = -.06 + .10 * v; h.ky = -.012 + .022 * abs(cos(t * T2)); h.ez = .05 * v;
    const s = y > 0 ? 1 : 0, k = yum(.25, .85, abs(y)); ay(h, s, .08, -1 + .42 * k, -.42 * k, .9 * k); ay(h, 1 - s, .04, -1, 0, 0);
    yuz(h, 1, .15 + .2 * v, .55, 1); h.kirp = mod(t, 4) > 3.0 && mod(t, 4) < 3.35 ? 1 : 0; canli(h, .5);
  });
  /* 7 gökyüzünü göster ve zıpla: her saniye bir kol, diz yukarı */
  ekle('sevin7', 2, true, (h, p, t) => {
    const u = mod(t, 1), s = Math.floor(mod(t, 2)); 
    const k = zip(h, u, .20, k => { ay(h, s, .06, -1 + .55 * k, .42 * k, .5 * k); ay(h, 1 - s, .04, -1, -.12 * k, .7 * k); });
    const a = yum(.08, .30, u) * (1 - yum(.82, 1, u)), A = 1 - s;
    el(h, A, .34 + .9 * a * (1 - a), kar(-.3, .98, a), .16); el(h, 1 - A, .46, -.46, .02); h.grol = (A ? -1 : 1) * -.12 * a; h.bpit = -.24 * a; h.brol = (A ? 1 : -1) * .10 * a; h.gpit = -.06;
    yuz(h, 1, .3 + .6 * max(k, a * .5), .8); canli(h, k);
  });
  /* 8 tavuk dansı: iri iri kanat çırpar, yana yana seker, başıyla gagalar, popo sallar */
  ekle('sevin8', 2, true, (h, p, t) => {
    const f = .5 - .5 * cos(t * T2 * 2), g = mod(t, .5) / .5, y = sin(t * PI), q = sin(t * T2 * 2), n = Math.floor(mod(t, 1) / .5), k = hop(g / .7);
    eller(h, .22 + .52 * f, -.62 + .86 * f, .12 - .16 * f);
    h.ky = -.12 * (1 - k) + .07 * k; h.ez = .07 * k - .06 * (1 - k); h.kx = .17 * y; h.gpit = .38 - .22 * k; h.bpit = -.36 + .34 * hop(g / .5); h.rol = .15 * q * (1 - k * .5); h.gyaw = -.32 * q; h.byaw = .10 * y; h.brol = -.12 * q;
    ay(h, n, .42, -.84 + .34 * k, .16 * k, -.2 * k); ay(h, 1 - n, .42, -.90 + .06 * k, -.08 * k, .4 * k);
    yuz(h, 1, .9 * hop(g / .5), .7); h.kanat = 1; h.kuyruk = 1; h.kulak = .7;
  }, .12);

  /* ---------------- takım ---------------- */
  /* sarıl: kollar öne-yana açık, yaylanıp sallanır */
  ekle('saril', 1, true, (h, p, t, v, k) => {
    const f = k && k.no ? k.no * .13 : 0, g = (t + f) * T2, y = sin(g); eller(h, .34, .16 + .06 * y, .66); h.gpit = .16; h.bpit = -.12; h.brol = .16 * y; h.rol = .06 * y; h.ky = .035 * abs(sin(g)); 
    ay(h, 0, .14, -1 + .10 * max(0, y), 0, .2 * max(0, y)); ay(h, 1, .14, -1 + .10 * max(0, -y), 0, .2 * max(0, -y)); yuz(h, 1, .35, .5, 1); h.kirp = mod(t + f, 2) > 1.1 ? 1 : 0; canli(h, .9);
  });
  /* kollar havada kutlamaya koşar */
  ekle('kutla_kos', .5, true, (h, p, t, v, k) => {
    const n = 2.3, g = t * n * T2; kos(h, t * n, .62, .48); h.ky = .045 * abs(sin(g)); h.pit = .12; h.bpit = -.12; h.gyaw = .12 * sin(g);
    el(h, 0, .46 + .10 * sin(g), .82, .12); el(h, 1, .46 - .10 * sin(g), .82, .12); yuz(h, 1, .8, .6); canli(h, 1);
  }, .1);
  /* hadi: iki el çırpış, sonra yumruk */
  ekle('hadi', 1.3, false, (h, p, t, v, k) => {
    const c = t < .72 ? .5 + .5 * cos(t * T2 / .3) : 0, y = yum(.72, .92, t) * (1 - yum(1.12, 1.3, t)), z = yum(0, .1, t) * (1 - yum(1.15, 1.3, t)), i = 1 - yum(.66, .76, t);
    eller(h, kar(.25, (k ? .06 - omuz(k) : -.10) + .36 * c, z * i), kar(-.9, -.12, z * i), kar(.1, .78, z * i));
    if (y > 0 || i < 1) { el(h, 1, .62, kar(-.5, .62, y), .26); el(h, 0, .34, -.45, .22); } h.gpit = .10 * z; h.ky = -.02 * z + .035 * y; h.ez = .05 * y; h.brol = .06 * sin(t * 9) * z;
    yuz(h, .75, .15 + .55 * y, -.35 + .8 * y, .5); canli(h, .4);
  }, .1);
  ekle('alkis', 1, true, (h, p, t, v, k) => {
    const f = k && k.no ? k.no * .07 : 0, c = .5 + .5 * cos((t + f) * T2 * 2), y = sin((t + f) * T2), w = omuz(k);
    eller(h, .06 - w + .55 * c, -.12 + .04 * y, Math.sqrt(max(.3, .90 - w * w))); h.grol = .06 * y; h.brol = -.09 * y; h.ky = .012 * abs(y) - .008; h.gpit = .04; yuz(h, .9, .25 + .2 * (1 - c), .4); canli(h, .4);
  });
  /* kupa: iki elle başın üstünde taşır, her vuruşta kaldırır; kupayı çizen, yerini k.elKonum ile bulur */
  ekle('kupa', 2, true, (h, p, t) => {
    const g = tas(kis((t - .25) / .45, 0, 1)), v = vurgu(t), y = sin(t * PI);
    eller(h, .26, kar(-.35, .92 + .06 * v, g), kar(.55, .22, g));  h.ky = -.05 * hop(t / .5) + .05 * abs(sin(t * T2)) * g; h.rol = -.07 * y * g; h.brol = .10 * y; h.bpit = -.16 * g; h.gpit = -.06 * g; h.yaw = .16 * y;
    const a = max(0, sin(t * T2)) * g, b = max(0, -sin(t * T2)) * g; ay(h, 0, .12, -1 + .22 * a, .10 * a, .3 * a); ay(h, 1, .12, -1 + .22 * b, .10 * b, .3 * b); yuz(h, 1, .5 + .4 * v, .8, 1); canli(h, .8);
  });
  ekle('el_sik', 1, true, (h, p, t) => {
    const g = yum(0, .22, t), y = sin(t * T2 * 2); el(h, 1, kar(.25, .02, g), kar(-.9, -.32 + .10 * y, g), kar(.1, .80, g)); h.gyaw = .14 * g; h.gpit = .10 * g; h.bpit = .06 * y; h.brol = .08 * g; h.ky = .008 * y; yuz(h, .85, .2, .3); canli(h, .4);
  });
  /* meyve suyu: bardağı ağzına götürür, içer, ohh der */
  ekle('ic_meyvesuyu', 4, true, (h, p, t, v, k) => {
    if (k) esya(k, 'bardak'); const u = mod(t + (k && k.no ? k.no * .37 : 0), 4), g = yum(.4, .9, u) * (1 - yum(2.5, 2.95, u)), o = yum(2.8, 3.0, u) * (1 - yum(3.6, 3.95, u)), y = sin(t * PI);
    el(h, 1, kar(.22, -.02, g), kar(-.34, .16, g), kar(.60, .56, g)); el(h, 0, .42, -.50, .06);  h.bpit = -.24 * g - .08 * o; h.gpit = -.08 * g; h.ky = -.006 + .006 * y + .02 * o; h.rol = .03 * y; h.brol = .10 * o;
    yuz(h, .5 + .5 * o - .3 * g, .12 * g * (.5 + .5 * sin(t * 18)) + .55 * o, .2 + .4 * o, .4 + .6 * g); h.kirp = g > .8 ? 1 : 0; canli(h, .2 + .5 * o);
  }, .2);

  /* küçük eşyalar: yalnız kendi hareketi sürerken görünür (bardak sağ elde, kalp iki elin arasında) */
  const EG = {}, HANGI = { bardak: 'ic_meyvesuyu', kalp: 'sevin6' };
  function esya(k, ad) {
    const L = k._esya || (k._esya = {}); if (L[ad] || !window.THREE || !k.grup || !k.elKonum) return; L[ad] = 1;
    try {
      if (!EG[ad]) { const m = c => window.MV && MV.boya ? MV.boya({ renk: c, isl: .3 }) : new THREE.MeshBasicMaterial({ color: c });
        if (ad === 'bardak') EG[ad] = [[new THREE.CylinderGeometry(.075, .058, .17, 14), m('#ff9a2e')], [new THREE.CylinderGeometry(.080, .080, .028, 14).translate(0, .09, 0), m('#fffaf0')], [new THREE.CylinderGeometry(.011, .011, .17, 6).translate(.025, .15, 0).rotateZ(-.12), m('#e23b4e')]];
        else { const s = new THREE.Shape(); s.moveTo(0, -.12); s.bezierCurveTo(-.05, -.07, -.15, -.01, -.13, .07); s.bezierCurveTo(-.11, .14, -.02, .13, 0, .06); s.bezierCurveTo(.02, .13, .11, .14, .13, .07); s.bezierCurveTo(.15, -.01, .05, -.07, 0, -.12); EG[ad] = [[new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: true, bevelThickness: .03, bevelSize: .025, bevelSegments: 4, curveSegments: 10 }).translate(0, 0, -.015), m('#ff4f86')]]; } }
      const b = new THREE.Group(), v = new THREE.Vector3(), w = new THREE.Vector3(), g = k.guncelle; for (const [q, m] of EG[ad]) b.add(window.MV && MV.parca ? MV.parca(q, m, 2.5) : new THREE.Mesh(q, m)); k.grup.add(b);
      k.guncelle = function (dt, x, z) { g.call(k, dt, x, z); const a = k.animAd === HANGI[ad]; b.visible = a; if (!a) return; k.elKonum('R', v); k.grup.worldToLocal(v);
        if (ad === 'bardak') { b.position.set(v.x, v.y + .03, v.z + .05); b.rotation.x = k.h.bpit * 2.6; }
        else { k.elKonum('L', w); k.grup.worldToLocal(w); v.add(w).multiplyScalar(.5); b.position.set(v.x, v.y - .05, v.z + .10); b.scale.setScalar(yum(.12, .32, k.t) * (.80 + .32 * vurgu(k.t))); b.rotation.z = .16 * sin(k.t * PI); } };
    } catch (e) { if (window.FUTBOL && FUTBOL.hata) FUTBOL.hata('sevinc eşya', e); }
  }

  /* ---------------- rakipler ---------------- */
  /* ayı: göbeğini hoplatarak iki yana yaylanır, kollar yanda daire */
  ekle('sevin_ayi', 1, true, (h, p, t, v, k) => {
    const g = (t + (k && k.no ? k.no * .1 : 0)) * T2, y = sin(g), b = abs(sin(g)); h.rol = .20 * y; h.kx = .05 * y; h.grol = -.10 * y; h.gpit = -.20; h.bpit = .10; h.brol = .12 * y; h.ky = .03 * b; h.ez = -.09 * cos(g * 2);
    el(h, 0, .30, -.42 + .16 * y, .52); el(h, 1, .30, -.42 - .16 * y, .52); ay(h, 0, .20, -1 + .20 * max(0, y), 0, 0); ay(h, 1, .20, -1 + .20 * max(0, -y), 0, 0); yuz(h, 1, .6, .4, 1); canli(h, .8);
  });
  /* penguen: kanatlar geride, paytak döner, sonra minik hoplar */
  ekle('sevin_penguen', 2, true, (h, p, t, v, k) => {
    const u = t + (k && k.no ? k.no * .12 : 0), y = sin(u * T2 * 2), a = mod(u, 2) < 1; h.rol = .24 * y; h.ky = a ? .012 * abs(y) : .09 * abs(sin(u * T2)); h.yaw = a ? .45 * sin(u * T2) : 0; h.brol = -.14 * y; h.bpit = -.14;
    const f = .5 + .5 * sin(u * T2 * 4); eller(h, .80, a ? -.42 : -.20 + .55 * f, a ? -.30 : 0); ay(h, 0, .12, -1 + .30 * max(0, y), .1, 0); ay(h, 1, .12, -1 + .30 * max(0, -y), .1, 0); yuz(h, 1, .7, .5); canli(h, 1);
  });
  /* tavşan: yüksek zıpla, havada bacak aç, kulaklar savrulur */
  ekle('sevin_tavsan', 1, true, (h, p, t, v, k) => {
    const u = mod(t + (k && k.no ? k.no * .15 : 0), 1), s = Math.floor(mod(t, 2)) ? 1 : -1; const y = zip(h, u, .30, q => { ay(h, 0, .10 + .42 * q, -1 + .22 * q, 0, .5 * q); ay(h, 1, .10 + .42 * q, -1 + .22 * q, 0, .5 * q); });
    eller(h, .40 + .35 * y, -.35 + 1.05 * y, .22); h.rol = .14 * s * y; h.bpit = -.10 * y; yuz(h, 1, .3 + .6 * y, .7); canli(h, 1);
  });
  /* ayı üzülür: pat diye oturur, başını kaşır, omuz silker */
  ekle('uzul_ayi', 2, true, (h, p, t) => {
    const o = yum(.12, .42, t), s = yum(.75, 1.0, t) * (1 - yum(1.75, 1.95, t));  h.ky = .05 * hop(t / .25) - .24 * o; h.ez = -.16 * hop((t - .38) / .28);
    for (const i of [0, 1]) ay(h, i, .28 * o, kar(-1, -.16, o), .92 * o, -.9 * o); const c = sin(t * T2 * 3);
    el(h, 1, kar(.42, .62, s), kar(-.55, .72 + .07 * c, s), kar(.25, .16, s)); el(h, 0, .42, -.62, .22); h.gpit = .10 * o; h.brol = -.20 * s + .06 * c * s; h.bpit = .10; h.byaw = .20 * sin(t * PI / 2);
    yuz(h, -.35, .12, .65, .2); h.sas = .35 * (1 - yum(.5, .9, t)); h.kulak = .1; h.kuyruk = 0; h.kanat = 0;
  });
  /* penguen üzülür: göbeğinin üstüne pat, ayakları ve kanatlarıyla yeri tıpırdatır */
  ekle('uzul_penguen', 2, true, (h, p, t) => {
    const d = yum(.18, .52, t), y = sin(t * T2 * 2) * d;  h.pit = 1.42 * d; h.ky = .06 * hop(t / .45) - .22 * d; h.ez = -.12 * hop((t - .50) / .26); h.bpit = -.85 * d; h.brol = .10 * sin(t * PI) * d; h.byaw = .25 * sin(t * PI) * d;
    el(h, 0, .72, -.20 + .20 * y, .20); el(h, 1, .72, -.20 - .20 * y, .20); ay(h, 0, .10, -.95, -.30 * max(0, y), .8 * d); ay(h, 1, .10, -.95, -.30 * max(0, -y), .8 * d);
    yuz(h, -.3, .25, .7, .3); h.sas = .5 * (1 - yum(.6, 1, t)); h.kanat = .5; h.kuyruk = .4; h.kulak = 0;
  });
  /* tavşan üzülür: kulaklar düşer, eller belde, ayağını tıp tıp vurur, üfler */
  ekle('uzul_tavsan', 2, true, (h, p, t) => {
    const g = yum(0, .3, t), u = mod(t, 2), f = hop(mod(t, .25) / .25) * (u < 1.3 ? 1 : 0), o = yum(1.3, 1.5, u) * (1 - yum(1.8, 2, u)); eller(h, .44, kar(-.8, -.48, g), .04); 
    h.gpit = .10 * g - .16 * o; h.bpit = .20 * g - .30 * o; h.brol = .14 * g; h.byaw = .30 * g * (1 - o); h.ky = -.02 * g + .02 * o; h.ez = .05 * o; ay(h, 0, .16, -1, .22, -.45 * f); ay(h, 1, .10, -1, 0, 0);
    yuz(h, -.4 + .3 * o, .25 * o, -.45 + .8 * o, .8 * o); h.kulak = 0; h.kuyruk = .1; h.kanat = 0;
  });

  /* ---------------- giriş ekranı ---------------- */
  /* top sektirme. Değme anları (sn): sağ ayak 0 · sol ayak .5 · sağ diz 1 · baş 1.5 · sol diz 2 · (2.5 = sağ ayak)
     Yerler karakterin kendi ekseninde, boy oranı: x sola, y yukarı, z öne. Top yanlardan geçer, yüzü örtmez; tepe ≤ 1.30 boy. */
  const SK = 2.5, DG = [
    { t: 0, n: 'A', s: 1, x: -.24, y: .25, z: .13 }, { t: .5, n: 'A', s: 0, x: .24, y: .25, z: .13 }, { t: 1, n: 'D', s: 1, x: -.23, y: .37, z: .13 },
    { t: 1.5, n: 'B', s: 0, x: 0, y: 1.13, z: .03 }, { t: 2, n: 'D', s: 0, x: .23, y: .37, z: .13 }, { t: 2.5, n: 'A', s: 1, x: -.24, y: .25, z: .13 }];
  const yakin = (u, c, a, b) => { let d = u - c; if (d > SK / 2) d -= SK; if (d < -SK / 2) d += SK; return d < 0 ? yum(-a, 0, d) : 1 - yum(0, b, d); };
  ekle('sektir', SK, true, (h, p, t, v, k) => {
    const u = mod(t, SK); if (k) k.sektirT = t;
    const A1 = yakin(u, 0, .22, .24), A0 = yakin(u, .5, .22, .24), D1 = yakin(u, 1, .24, .26), D0 = yakin(u, 2, .24, .26), B = yakin(u, 1.5, .12, .20), hz = yakin(u, 1.32, .22, .16), y = topY(u), ust = yum(.55, 1.05, y);
    ay(h, 0, .08 + .66 * A0 + .62 * D0, -1 + .42 * A0 + .72 * D0, .52 * A0 + .30 * D0, -.35 * A0 + .5 * D0); ay(h, 1, .08 + .66 * A1 + .62 * D1, -1 + .42 * A1 + .72 * D1, .52 * A1 + .30 * D1, -.35 * A1 + .5 * D1);
    const L = A0 + D0, R = A1 + D1; h.ky = -.012 - .040 * hz * (1 - B) + .030 * B; h.ez = -.05 * hz * (1 - B) + .05 * B; h.kx = .035 * (R - L); h.rol = .10 * (L - R); h.grol = -.05 * (L - R); h.gpit = .05 * (L + R) - .06 * hz;
    h.bpit = kar(.10, -.22, ust) + .14 * B; h.brol = -.08 * (L - R); h.gzx = topYer(u, 1.6).x * 3; h.gzy = kar(-.8, .9, ust);
    el(h, 0, .74, -.18 + .50 * L + .20 * B, .05); el(h, 1, .74, -.18 + .50 * R + .20 * B, .05);
    yuz(h, .85, .15 + .40 * B + .1 * (D0 + D1), .3 + .4 * ust, .6); canli(h, .3 + .4 * B);
  }, .2);
  const _s = { x: 0, y: 0, z: 0 };
  function topYer(u, boy) {
    u = mod(u, SK); let i = 0; while (i < 4 && u >= DG[i + 1].t) i++; const a = DG[i], b = DG[i + 1], S = b.t - a.t, q = (u - a.t) / S;
    _s.x = kar(a.x, b.x, b.n === 'B' ? q * q * q : a.n === 'B' ? 1 - (1 - q) * (1 - q) * (1 - q) : q); _s.z = kar(a.z, b.z, q); _s.y = kar(a.y, b.y, q) + .5 * (a.n === 'B' || b.n === 'B' ? 9.8 : 6.4) / boy * S * S * q * (1 - q); return _s;
  }
  function topY(u) { return topYer(u, 1.6).y; }
  /* topun merkezi (metre, karakterin kendi ekseninde; grup.localToWorld ile dünyaya). t boşsa k'nin son sektirme anı. */
  H_.sektirTop = (t, v3, k) => { const boy = (k && k.boy) || 1.6, y = topYer(t ?? (k && k.sektirT) ?? 0, boy); return v3.set(y.x * boy, y.y * boy, y.z * boy); };
  H_.sektirDegme = DG; H_.sektirSure = SK;

  ekle('selam', 1.8, false, (h, p, t) => {
    const g = yum(0, .22, t) * (1 - yum(1.5, 1.8, t)), y = sin(t * T2 * 2); el(h, 1, kar(.25, .58 + .20 * y, g), kar(-.9, .66, g), kar(.1, .22, g)); h.rol = .06 * g; h.brol = -.16 * g + .04 * y * g; h.gpit = -.04 * g; h.ky = .018 * abs(sin(t * T2)) * g; ay(h, 1, .10, -1 + .10 * g, -.06 * g, .4 * g);
    yuz(h, .4 + .6 * g, .45 * g, .7 * g); canli(h, .8 * g);
  });
  /* ısınma: esne sağ-sol, sonra diz çekerek zıpla */
  ekle('isin', 4, true, (h, p, t, v, k) => {
    const u = mod(t + (k && k.no ? k.no * .6 : 0), 4);
    if (u < 2) { const y = sin(u * PI), a = abs(y), s = y > 0 ? 0 : 1; h.grol = -.34 * y; h.rol = -.08 * y; h.brol = -.10 * y; el(h, s, .22, kar(-.2, .92, a), .10); el(h, 1 - s, .42, -.48, .04); ay(h, 0, .28, -.97, 0, 0); ay(h, 1, .28, -.97, 0, 0); h.ky = -.015; }
    else { const f = (u - 2) * 2, y = sin(f * PI), a = max(0, y), b = max(0, -y); ay(h, 0, .08, -1 + .48 * a, .42 * a, .4 * a); ay(h, 1, .08, -1 + .48 * b, .42 * b, .4 * b); h.ky = .045 * abs(y); el(h, 0, .36, -.45 + .35 * b, .30 * b); el(h, 1, .36, -.45 + .35 * a, .30 * a); h.gyaw = .12 * y; }
    yuz(h, .7, .15, .2); canli(h, .4);
  }, .18);
  /* tribün: otururken/ayakta yaylanıp kol dalgası; faz: k.no ya da veri.faz */
  ekle('tribun', 2, true, (h, p, t, v, k) => {
    const u = mod(t + ((v && v.faz) || (k && k.no ? k.no * .23 : 0)), 2), q = u / 1, y = zip(h, kis(q, 0, 1), .14), a = u < 1 ? yum(.1, .35, u) * (1 - yum(.8, 1, u)) : 0, c = .5 + .5 * cos(u * T2 * 2);
    if (u < 1) eller(h, .42, kar(-.3, .88, a), .15); else eller(h, (k ? .06 - omuz(k) : -.08) + .30 * c, -.08, .78); h.rol = u < 1 ? 0 : .05 * sin(u * T2); h.brol = .08 * sin(u * T2); yuz(h, 1, .3 + .5 * a, .5); canli(h, .4 + .6 * y);
  });
})();
