/* Havada ve kalede: kaleci dalışları, kafa, uçan kafa, zıplama, süzülme. Sahibi: hareket ajanı. (poz yazımı: hareket_oyun.js)
   yon: +1 kendi soluna, -1 sağına (hareketler +1'e göre yazıldı, -1 aynalanır). yuk: 0 yerden, 1 üst köşe.
   Oyuncunun sahadaki yatay yerini oyun/kaleci taşır; burada yalnız yükseklik, yatış ve uzuvlar var. */
(function () {
  'use strict';
  const { TAU, PI, kis, yum, tepe, bitir } = HAREKET.yard, poz = HAREKET.poz, sin = Math.sin, cos = Math.cos, abs = Math.abs;
  const bi = k => k.tip === 'bilbo', pe = k => k.tip === 'penguen', ta = k => k.tip === 'tavsan';

  /* hazır bekleyiş: çömelik, eller açık, ağırlık iki ayak arasında; yana kayıyorsa küçük yan adımlar */
  HAREKET.ekle('kaleci_bekle', { sure: 1, dongu: true, gec: .14, f(h, p, t, v, k) {
    const hz = k.hiz || 0, g = kis(hz / 2.5, 0, 1), s = sin(TAU * p), hop = abs(sin(TAU * p * (g > .2 ? 2 : 1)));
    h.ky = -.1 + .035 * hop; h.ez = -.05 + .06 * hop; h.gpit = .26; h.bpit = -.24; h.grol = .05 * s; h.rol = .04 * s;
    h.alx = .3 + .14 * g * s; h.arx = .3 - .14 * g * s; h.aly = -1 + .22 * g * Math.max(0, cos(TAU * p)); h.ary = -1 + .22 * g * Math.max(0, -cos(TAU * p));
    h.lx = h.rx = .74 + .05 * hop; h.ly = -.28 + .1 * s; h.ry = -.28 - .1 * s; h.lz = h.rz = .45;
    h.kas = -.25; h.gul = .35; h.kuyruk = 1; h.kulak = .6; h.kanat = .3; bitir(h, k, 1, 0); h.sert = 1;
  } });

  const UC = { bas: 0, rol: -1.42, lx: .16, ly: .97, lz: .12, rx: .1, ry: .95, rz: .28 };
  /* yana dalış: çök → it → yatay uçuş (gövde uzar) → yan üstü iniş, kayış → toparlan */
  poz('kaleci_atla', { hile: false, bak: false, sure: 1.25, temas: .38, gec: .05, yonlu: true }, [
    [0, { yat: 0, bas: 1, rol: 0, ky: -.06, pit: 0 }],
    [.1, { ky: -.17, ez: -.16, rol: -.16, alx: .4, arx: .2, gpit: .28, bpit: -.2, lx: .5, ly: -.5, lz: -.3, rx: .5, ry: -.5, rz: -.2, kas: -.6, bas: 1 }],
    [.2, { ky: .06, ez: .16, rol: -.75, gpit: 0, bas: .3, alx: .3, aly: -.95, arx: .05, ary: -1, arz: -.1, lx: .35, ly: .75, lz: .3, rx: .3, ry: .6, rz: .4, cene: .5, brol: .3 }],
    [.38, Object.assign({ yat: 0, ky: .16, ez: .2, grol: -.1, alx: .05, aly: -.98, alz: -.1, alp: 1, arx: .28, ary: -.72, arz: -.32, arp: .8, brol: .35, bpit: -.1, sas: .3, cene: .8, kas: .2, kx: .12 }, UC)],
    [.58, { yat: 1, rol: -1.55, ez: -.12, lx: .2, ly: .9, lz: .3, rx: .1, ry: .82, rz: .5, alz: .1, arz: .25, ary: -.7, brol: .2, kas: -.4, kx: .16 }],
    [.68, { yat: .93, ez: .05, rol: -1.42 }],
    [.86, { yat: 1, ez: 0, rol: -1.45, pit: .05, bas: 0, alz: .3, aly: -.75, arz: .45, ary: -.6, lx: .25, ly: .5, lz: .6, rx: .15, ry: .35, rz: .75, gul: .6, cene: .2, kas: .2, kx: .14 }],
    [1.03, { yat: .5, rol: -.6, pit: .2, bas: .5, alx: .25, alz: .25, aly: -.8, arz: .3, ary: -.8, alp: 0, arp: 0, gpit: .5, lx: .6, ly: -.5, lz: .5, rx: .5, ry: -.3, rz: .6 }],
    [1.16, { yat: 0, ky: -.09, rol: 0, pit: 0, bas: 1, ez: -.06, gpit: .3, lx: .6, ly: -.4, rx: .6, ry: -.4, gul: .7 }]
  ], (h, t, v, k) => {
    const y = v.yuk === undefined ? .5 : kis(v.yuk, 0, 1), u = tepe(.1, .6, t);
    h.ky += u * (y * (ta(k) ? .85 : .6) - (y < .3 ? .16 : 0));
    if (y < .3) { h.lx += .15 * u; h.lz += .2 * u; }
    if (pe(k)) { const w = yum(.12, .34, t) * (1 - yum(.9, 1.1, t)); h.yaw += .95 * w; h.pit += 1.45 * w; h.rol *= 1 - w; h.bpit -= .7 * w; h.ly += .2 * sin(t * 24) * tepe(.55, .95, t); h.ry -= .2 * sin(t * 24) * tepe(.55, .95, t); }   // torpido
    if (k.tip === 'ayi') h.yaw += 0; else if (bi(k)) { h.kuyruk = 1; h.kulak = 1; }
    h.kanat = u;
  });

  /* zıplayıp topu yakalar, göğsüne sarar, sallar */
  poz('kaleci_tut', { sure: 1, temas: .3, gec: .06 }, [
    [.1, { ky: -.14, ez: -.14, gpit: .2, alx: .18, arx: .18, lx: .5, ly: -.5, lz: .4, rx: .5, ry: -.5, rz: .4, bpit: -.4, bas: 1 }],
    [.3, { ky: .24, ez: .15, gpit: -.14, bas: 0, alz: .3, aly: -.7, alp: .6, arz: -.12, ary: -.95, arp: .9, lx: .2, ly: .85, lz: .45, rx: .2, ry: .85, rz: .45, bpit: -.45, cene: .5 }],
    [.46, { ky: .05, ez: .03, gpit: .15, bas: .6, aly: -.95, ary: -1, alz: .12, arz: 0, lx: .05, ly: -.1, lz: .62, rx: .05, ry: -.25, rz: .62, bpit: .1 }],
    [.56, { ky: -.12, ez: -.13, gpit: .32, bas: 1, alx: .18, arx: .18, aly: -1, ary: -1, alp: 0, arp: 0, lx: -.05, ly: -.2, lz: .55, rx: -.05, ry: -.38, rz: .55, bpit: .3, gul: .9, kirp: .2 }],
    [.72, { ky: 0, ez: .04, gpit: .05, grol: .14, brol: .2, lx: -.05, ly: -.18, lz: .55, rx: -.05, ry: -.36, rz: .55, bpit: .28, gul: 1, kirp: .9, yanak: 1 }],
    [.86, { grol: -.14, brol: -.2, lx: -.05, ly: -.18, lz: .55, rx: -.05, ry: -.36, rz: .55, bpit: .25, gul: 1, kirp: .9, yanak: 1 }],
    [1, { grol: 0, brol: 0, lx: .05, ly: -.25, lz: .55, rx: .05, ry: -.4, rz: .55, bpit: 0, gul: 1, kirp: 0 }]
  ], (h, t, v, k) => { h.kuyruk = 1; if (ta(k)) h.ky += .25 * tepe(.1, .54, t); });

  /* parmak ucuyla çeler: tek el dimdik, geriye yay */
  poz('kaleci_cel', { sure: .85, temas: .28, gec: .05, yonlu: true }, [
    [.1, { ky: -.15, ez: -.15, rol: -.1, gpit: .2, alx: .3, arx: .2, lx: .5, ly: -.4, lz: .1, rx: .5, ry: -.5, rz: -.3, bpit: -.35, kas: -.4, bas: 1 }],
    [.28, { ky: .3, ez: .22, rol: -.62, gpit: -.2, bas: 0, alx: .05, aly: -1, alz: -.1, alp: 1, arx: .35, ary: -.55, arz: -.35, arp: .7, lx: .12, ly: 1, lz: .12, rx: .8, ry: -.1, rz: -.3, bpit: -.35, brol: .3, cene: .8, kas: .5 }],
    [.48, { ky: .06, ez: .02, rol: -.34, gpit: 0, bas: .5, aly: -1, ary: -.85, arz: .1, lx: .5, ly: .6, rx: .85, ry: .1, bpit: -.1 }],
    [.6, { ky: -.13, ez: -.13, rol: -.05, gpit: .3, bas: 1, alx: .28, arx: .25, ary: -1, alp: 0, arp: 0, lx: .8, ly: 0, rx: .8, ry: -.1, gul: .8, cene: .2 }],
    [.73, { ky: .015, ez: .04, rol: 0, gpit: .05, lx: .6, ly: -.4, rx: .6, ry: -.4, gul: 1 }]
  ], (h, t, v, k) => { if (v.yuk !== undefined) h.ky += (v.yuk - .5) * .4 * tepe(.1, .58, t); if (ta(k)) h.ky += .2 * tepe(.1, .58, t); });

  /* elle hızlı atış (sağ el) */
  poz('kaleci_at', { sure: .65, temas: .24, gec: .06 }, [
    [.12, { ky: -.05, ez: -.05, yaw: -.4, gyaw: -.45, gpit: -.18, arz: -.45, ary: -1, arx: .1, alz: .4, aly: -.72, alp: -.3, rx: .55, ry: .55, rz: -.55, lx: .5, ly: .35, lz: .75, byaw: .7, kas: -.3 }],
    [.24, { ky: 0, ez: .06, yaw: .1, gyaw: .25, gpit: .12, arz: -.6, ary: -.92, arp: .7, alz: .6, aly: -.98, alp: 0, rx: .3, ry: .7, rz: .68, lx: .8, ly: -.1, lz: 0, byaw: -.2, cene: .7, kas: -.3 }],
    [.36, { ky: -.09, ez: -.05, yaw: .3, gyaw: .5, gpit: .42, arz: -.35, ary: -.7, arp: .9, alz: .5, aly: -1, rx: 0, ry: -.4, rz: .85, lx: .75, ly: .1, lz: -.5, byaw: -.5, bpit: -.3, gul: .9 }],
    [.52, { ky: -.01, yaw: .1, gyaw: .1, gpit: .1, arz: .2, ary: -1, arp: 0, alz: 0, rx: .45, ry: -.5, rz: .3, lx: .5, ly: -.5, lz: 0, gul: .8 }]
  ], (h, t, v, k) => { h.kuyruk = 1; });

  /* ── komik gol yeme biçimleri ── */
  /* ters yöne kahramanca uçar, yerde "top nerede?" diye geriye bakar, eliyle alnına vurur. yon = uçtuğu (yanlış) yön */
  poz('kaleci_ters', { hile: false, bak: false, sure: 1.6, gec: .05, yonlu: true }, [
    [0, { yat: 0, bas: 1, rol: 0 }],
    [.1, { ky: -.17, ez: -.16, rol: -.15, alx: .4, arx: .2, gpit: .25, lx: .5, ly: -.5, lz: -.2, rx: .5, ry: -.5, rz: -.2, kas: -.6, gul: .6, bas: 1 }],
    [.34, Object.assign({ yat: 0, ky: .26, ez: .2, alx: .35, aly: -.8, alz: .3, arx: .35, ary: -.75, arz: -.4, alp: 1, arp: 1, brol: .3, gul: 1, kirp: .9, cene: .6 }, UC)],
    [.58, { yat: 1, ez: -.16, rol: -1.55, ly: .85, ry: .8, rz: .4, kirp: .8 }],
    [.7, { yat: .92, ez: .06, kirp: 0, gul: .5, cene: 0 }],
    [.86, { yat: 1, ez: 0, rol: -1.35, bas: 0, byaw: -.7, brol: .5, sas: 1, cene: .6, kas: 1, gul: 0, rx: .5, ry: .3, rz: .5, aly: -.7, alz: .4, ary: -.7, arz: -.1 }],
    [1.05, { yat: 1, rol: -1.1, byaw: -.9, sas: 1, kas: 1, cene: .5, rx: .1, ry: .55, rz: .5 }],
    [1.13, { rx: -.1, ry: .62, rz: .42, kirp: .9, sas: .2, ez: -.05 }],
    [1.25, { yat: .9, rol: -.9, bas: .2, byaw: -.3, kirp: .7, rx: -.1, ry: .6, rz: .42, gul: .2 }],
    [1.45, { yat: 0, ky: -.09, rol: 0, bas: 1, gpit: .3, byaw: 0, brol: 0, kirp: 0, gul: .4, kas: .6, aly: -1, ary: -1, alz: 0, arz: 0, alp: 0, arp: 0, lx: .5, ly: -.6, rx: .5, ry: -.6, rz: .2 }]
  ], (h, t, v, k) => { if (pe(k)) { const w = yum(.12, .34, t) * (1 - yum(1.15, 1.4, t)); h.yaw += .9 * w; h.pit += 1.4 * w; h.rol *= 1 - w; } });

  /* bacak arası: geç kapanır, sonra eğilip bacaklarının arasından geriye bakar */
  poz('kaleci_bacak', { sure: 1.6, temas: .16, gec: .05 }, [
    [.12, { ky: -.15, ez: -.1, alx: .6, arx: .6, aly: -.95, ary: -.95, gpit: .2, lx: .8, ly: 0, lz: .3, rx: .8, ry: 0, rz: .3, sas: .6, cene: .4 }],
    [.28, { ky: -.2, ez: -.12, alx: .5, arx: .5, aly: -.95, ary: -.95, gpit: .8, lx: .1, ly: -.95, lz: .25, rx: .1, ry: -.95, rz: .25, bpit: .3, sas: 1, cene: .7, kas: .8 }],
    [.46, { ky: -.05, ez: .05, alx: .1, arx: .1, aly: -1, ary: -1, gpit: .5, lx: .3, ly: -.8, rx: .3, ry: -.8, sas: .7 }],
    [.7, { ky: -.07, alx: .42, arx: .42, aly: -.98, ary: -.98, gpit: 1.45, bpit: .9, lx: .3, ly: .3, lz: .6, rx: .3, ry: .3, rz: .6, sas: 1, cene: .6, kas: 1 }],
    [.85, { ky: -.07, grol: .12, gpit: 1.45, bpit: .9 }], [1, { grol: -.12, gpit: 1.45 }],
    [1.15, { ky: -.07, grol: 0, alx: .42, arx: .42, aly: -.98, ary: -.98, gpit: 1.4, bpit: .85, lx: .3, ly: .3, lz: .6, rx: .3, ry: .3, rz: .6, sas: .9, cene: .4, kas: 1 }],
    [1.38, { ky: .01, ez: .05, alx: .12, arx: .12, aly: -1, ary: -1, gpit: -.05, bpit: -.1, lx: .75, ly: -.25, lz: .3, rx: .75, ry: -.25, rz: .3, sas: 0, kas: .8, gul: .35 }]   // "ne yapayım" omuz silkmesi
  ]);

  /* eldiveni havada kalır: boşa kapar, ellerine şaşkın bakar */
  poz('kaleci_eldiven', { sure: 1.5, temas: .26, gec: .05 }, [
    [.1, { ky: -.13, ez: -.13, gpit: .2, lx: .5, ly: -.4, lz: .2, rx: .5, ry: -.4, rz: .2, bpit: -.3, bas: 1 }],
    [.28, { ky: .28, ez: .2, gpit: -.2, bas: 0, alz: .2, aly: -.75, arz: -.2, ary: -.9, alp: .8, arp: .8, lx: .3, ly: .92, lz: .2, rx: .3, ry: .92, rz: .2, bpit: -.4, cene: .6 }],
    [.38, { ky: .2, lx: .02, ly: .9, lz: .35, rx: .02, ry: .9, rz: .35 }],
    [.54, { ky: -.14, ez: -.15, gpit: .3, bas: 1, alx: .2, arx: .2, alz: 0, arz: 0, aly: -1, ary: -1, alp: 0, arp: 0, lx: .2, ly: -.2, lz: .7, rx: .2, ry: -.2, rz: .7, bpit: .3, sas: .4 }],
    [.72, { ky: 0, ez: .03, gpit: .04, lx: .25, ly: .0, lz: .75, rx: .25, ry: .0, rz: .75, bpit: .35, byaw: .25, sas: 1, cene: .5, kas: 1 }],
    [.92, { byaw: -.25, bpit: .35, sas: 1, cene: .6 }], [1.05, { byaw: 0, bpit: .2, sas: 1, lx: .25, ly: 0, lz: .75, rx: .25, ry: 0, rz: .75, kas: 1 }],
    [1.22, { byaw: 0, bpit: -.55, gpit: -.12, lx: .55, ly: -.2, lz: .5, rx: .55, ry: -.2, rz: .5, sas: .7, cene: .4 }]
  ]);

  /* topla birlikte ağa: topa sarılır, geriye takla atar, oturur */
  poz('kaleci_yuvarlan', { hile: false, bak: false, sure: 1.6, temas: .12, gec: .05 }, [
    [0, { pit: 0, yat: 0, bas: 1 }],
    [.12, { ky: -.08, ez: -.1, gpit: .35, lx: .05, ly: -.2, lz: .6, rx: .05, ry: -.3, rz: .6, alz: .2, arz: .2, sas: .8, cene: .6, bas: 1 }],
    [.28, { yat: .75, pit: -1.1, bas: 0, gpit: .7, bpit: .6, alz: .75, arz: .7, aly: -.35, ary: -.3, alx: .2, arx: .2, lx: 0, ly: -.15, lz: .55, rx: 0, ry: -.3, rz: .55, sas: 1 }],
    [.5, { yat: .55, pit: -PI, ez: -.06 }], [.72, { yat: .75, pit: -5.2, ez: 0, gpit: .7, bpit: .6 }],
    [.88, { yat: 1, pit: -TAU - .15, ez: -.16, gpit: .2, bpit: 0, alx: .32, arx: .32, alz: .93, arz: .93, aly: -.12, ary: -.12, alp: -.35, arp: -.35, lx: 0, ly: -.2, lz: .55, rx: 0, ry: -.35, rz: .55, sas: .6 }],
    [1, { yat: 1, ez: .04, brol: .25 }], [1.15, { yat: 1, pit: -TAU - .1, bas: 0, ez: 0, brol: -.25, alz: .93, arz: .93, aly: -.12, ary: -.12, alx: .32, arx: .32, alp: -.35, arp: -.35, gpit: .12, kirp: .5, gul: .5, sas: .2 }],
    [1.42, { yat: 0, ky: -.12, pit: -TAU + .1, bas: 1, gpit: .4, alx: .15, arx: .15, alz: 0, arz: .1, aly: -1, ary: -1, alp: 0, arp: 0, lx: .5, ly: -.4, lz: .4, rx: .5, ry: -.4, rz: .4, brol: 0, gul: .5 }],
    [1.6, { pit: -TAU }]
  ]);

  /* ══════════ KAFA ══════════ */
  poz('kafa', { sure: .8, temas: .36, gec: .05 }, [
    [.1, { ky: -.15, ez: -.16, gpit: .25, alx: .12, arx: .12, lx: .5, ly: -.6, lz: -.45, rx: .5, ry: -.6, rz: -.45, bpit: -.4, kas: -.3, bas: 1 }],
    [.27, { ky: .26, ez: .18, gpit: -.38, pit: -.1, bas: 0, alz: -.35, aly: -.75, arz: -.45, ary: -.65, alp: .9, arp: .9, lx: .8, ly: .3, lz: .35, rx: .8, ry: .3, rz: .35, bpit: -.5, kas: -.6 }],
    [.36, { ky: .3, ez: .05, gpit: .4, pit: .12, bas: 0, alz: .3, aly: -.8, arz: .2, ary: -.85, alp: .5, arp: .5, lx: .75, ly: -.2, lz: -.5, rx: .75, ry: -.2, rz: -.5, bpit: .35, kirp: 1, cene: .3 }],
    [.48, { ky: .14, gpit: .3, bpit: .15, kirp: .2, bas: .3, alz: .1, arz: 0, aly: -.95, ary: -.95 }],
    [.6, { ky: -.13, ez: -.14, gpit: .3, pit: 0, bas: 1, alx: .16, arx: .16, aly: -1, ary: -1, alp: 0, arp: 0, lx: .75, ly: -.1, lz: .2, rx: .75, ry: -.1, rz: .2, bpit: -.2, kirp: 0, gul: .9 }],
    [.71, { ky: .015, ez: .04, gpit: 0, gul: 1, lx: .5, ly: -.5, rx: .5, ry: -.5 }]
  ], (h, t, v, k) => { if (v.yuk) h.ky += v.yuk * .35 * tepe(.1, .58, t); if (ta(k)) { h.ky += .18 * tepe(.1, .58, t); h.kulak = 1; } });

  /* uçan kafa: balık gibi öne dalış, karın üstü iniş ve kayış, zıplayıp kalkış */
  poz('ucan_kafa', { hile: false, bak: false, sure: 1.3, temas: .36, gec: .05 }, [
    [0, { yat: 0, pit: 0, bas: 1 }],
    [.1, { ky: -.15, ez: -.15, gpit: .4, arz: -.5, ary: -.85, alz: .25, lx: .5, ly: -.5, lz: -.5, rx: .5, ry: -.5, rz: -.5, bpit: -.5, kas: -.5, bas: 1 }],
    [.24, { ky: .14, ez: .18, pit: .95, gpit: 0, bas: 0, alz: -.25, aly: -.95, arz: -.1, ary: -1, alp: 1.1, arp: 1.1, lx: .85, ly: .1, lz: -.2, rx: .85, ry: .1, rz: -.2, bpit: -.95 }],
    [.36, { yat: 0, ky: .12, ez: .1, pit: 1.48, gpit: .06, bas: 0, alz: -.2, aly: -.97, arz: .05, ary: -.97, lx: .92, ly: -.15, lz: -.3, rx: .92, ry: -.15, rz: -.3, bpit: -.5, kirp: .9, cene: .4, kas: -.6 }],
    [.56, { yat: 1, ky: 0, pit: 1.62, gpit: -.25, ez: -.12, bas: 0, alz: -.5, aly: -.8, arz: -.45, ary: -.8, lx: .7, ly: .6, lz: .1, rx: .7, ry: .6, rz: .1, bpit: -1, kirp: 0, sas: .3 }],
    [.68, { yat: .94, ez: .06, pit: 1.55 }],
    [.86, { yat: 1, ez: 0, pit: 1.55, gpit: -.3, bas: 0, alz: -.65, aly: -.6, arz: -.25, ary: -.92, lx: .6, ly: .5, lz: .3, rx: .6, ry: .5, rz: .3, bpit: -1, gul: 1, cene: .6 }],
    [1.02, { yat: .55, pit: .75, gpit: .1, bas: .4, alz: .3, aly: -.55, arz: .15, ary: -.65, alp: .2, arp: .2, lx: .4, ly: -.3, lz: .8, rx: .4, ry: -.3, rz: .8, bpit: -.6 }],
    [1.15, { yat: 0, ky: -.12, pit: 0, gpit: .35, bas: 1, alx: .15, arx: .15, alz: 0, arz: 0, aly: -1, ary: -1, alp: 0, arp: 0, lx: .6, ly: -.3, lz: .3, rx: .6, ry: -.3, rz: .3, ez: -.08, bpit: -.2, gul: 1 }]
  ], (h, t, v, k) => { h.ky += (v.yuk || 0) * .5 * tepe(.08, .56, t); h.kanat = 1; h.kulak = 1; });

  /* olduğu yerde sevinçsiz sade zıplayış (kartopunun üstünden hoplama vb.) */
  poz('zipla', { sure: .62, gec: .05 }, [
    [.1, { ky: -.15, ez: -.16, gpit: .22, alx: .1, arx: .1, lx: .5, ly: -.6, lz: -.45, rx: .5, ry: -.6, rz: -.45, bas: 1 }],
    [.3, { ky: .36, ez: .1, gpit: -.05, bas: 0, alz: .25, aly: -.58, arz: .1, ary: -.68, alp: .5, arp: .6, lx: .8, ly: .55, lz: .15, rx: .8, ry: .55, rz: .15, gul: 1, cene: .7 }],
    [.47, { ky: -.12, ez: -.15, gpit: .28, bas: 1, alx: .16, arx: .16, alz: 0, arz: 0, aly: -1, ary: -1, alp: 0, arp: 0, lx: .7, ly: 0, rx: .7, ry: 0, gul: 1 }],
    [.55, { ky: .015, ez: .04, gpit: 0 }]
  ], (h, t, v, k) => { h.ky += ((v.yuk || 0) * .4 + (ta(k) ? .25 : 0)) * tepe(.1, .46, t); h.kanat = 1; h.kulak = 1; });

  /* havada süzülme: Pırıl kanatla uçar gibi, ötekiler uçak kollarıyla */
  HAREKET.ekle('suzul', { sure: 1.6, dongu: true, gec: .2, f(h, p, t, v, k) {
    const s = sin(TAU * p), c = cos(TAU * p);
    h.ky = .3 + .05 * s; h.pit = .55; h.bpit = -.45; h.rol = .12 * c; h.brol = -.08 * c; h.ez = .04 * s;
    h.lx = .92; h.ly = .25 + .1 * s - .1 * c; h.lz = .05; h.rx = .92; h.ry = .25 + .1 * s + .1 * c; h.rz = .05;
    h.alx = .06; h.arx = .06; h.aly = -.95; h.alz = -.18 + .08 * s; h.ary = -.9; h.arz = -.3 - .08 * s; h.alp = h.arp = 1;
    h.gul = 1; h.cene = .3; h.kanat = 1; h.kulak = .8; h.kuyruk = .8; bitir(h, k, 0, 0); h.sert = 1;
  } });
})();
