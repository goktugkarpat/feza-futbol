/* BAHÇE (tavşanlar): sabah göğü, yel değirmeni, havuç tarlaları, beyaz çit, pembe çiçekli ağaçlar, tepecik ev, ördek ailesi, kelebekler.
   Sürpriz: yerden gülen dev havuç çıkar, 10 sn topu "boing" diye sektirir, geri çekilir. Süs çantası YERCIZ, yer_orman.js'tedir. Sahibi: yer_yesil. */
(function () {
  'use strict';
  if (!window.YERCIZ) return;
  const { PI, V, K, sik, yum, uT, uPus, Yigin, mat, carp, boyaM, cizgiM, sekil, kalip, kutu, torna, boru, yuva, kemerS, bulutlar, zemin, yerHaritasi, zeminAg, tas, agac, cali, cizgiEkle, suru, yuz, COK, rv, geri } = YERCIZ;
  const TAC_B = [{ tur: 'agac', murekkep: '#1f4a45', koyu: '#33995a', orta: '#5cc063', acik: '#98de6c', isik: '#dcf68c' }, { tur: 'agac', murekkep: '#7d2f68', koyu: '#d86fa8', orta: '#f796c3', acik: '#ffc0db', isik: '#ffe8f2', cicek: '#fff6fa' }, { tur: 'top', murekkep: '#355a30', koyu: '#6cb044', orta: '#9ed653', acik: '#cdee70', isik: '#f4fca8' }, { tur: 'cali', murekkep: '#1f4a45', koyu: '#3a9c58', orta: '#66c264', acik: '#a4e272', isik: '#e4f898', cicek: '#fff4f8' }];
  const TURUNCU = '#ff7f1f', TUR2 = '#ffa53e', KREM = '#fff3dc', MERCAN = '#ff6f6b', AH = '#d99a5c';
  let D = null;
  /* havuç: yere gömülü omuz + yaprak püskülü. s: ölçek; acik: gövdenin görünen payı (0 = yalnız omuz) */
  const govdeL = [[0, 0], [.10, .02], [.20, .22], [.31, .60], [.40, 1.05], [.455, 1.42], [.462, 1.58], [.44, 1.72], [.38, 1.84], [.28, 1.92], [.14, 1.95], [0, 1.95]];
  const yaprakS = L => MV.supur(4, 4, t => V(0, L * Math.sin(.35 * t) / .35, L * (1 - Math.cos(.35 * t)) / .35), t => .125 * Math.pow(Math.sin(PI * K(.1, 1, Math.pow(t, .8))), .8) + .004, t => .045 * (1 - t) + .006, () => ({ x: V(-1, 0, 0), y: V(0, 0, 1) })); // uzaktaki küçük havuçların sade yaprağı
  function havuc(Y, M, sade, cizgi) {
    const n = sade ? 9 : 26, e = (g, o) => Y.ekle(g, Object.assign({}, o, { M: o.M ? carp(M, o.M) : M }));
    e(torna(sade === 1 ? govdeL.slice(4) : govdeL, n), { id: sade ? 0 : 11, renk: TURUNCU, renk2: TUR2, kalin: cizgi });
    if (!sade) for (const [a, h, w] of [[.9, .62, .5], [-1.1, .95, .6], [2.3, 1.2, .6], [-.55, .36, .5], [1.25, 1.42, .45], [-2.4, .7, .7]]) { const R = K(.31, .47, yum(.5, 1.5, h)) + .004, L = []; for (let i = 0; i <= 4; i++) { const q = a + (i / 4 - .5) * w; L.push([Math.sin(q) * R, h + .015 * Math.sin(i * 1.5), Math.cos(q) * R]); } e(boru(L, t => .017 * Math.sin(PI * K(.1, .9, t)), 4, 6), { id: 10, renk: '#d95a14', kalin: 0 }); }
    const yp = sade ? [[0, .1, 1], [2.1, .5, .8], [4.2, .5, .85]] : [[0, .05, 1.05], [.8, .55, .85], [2.0, .6, .8], [3.2, .55, .9], [4.4, .6, .85], [5.5, .5, .8]];
    for (const [a, eg, l] of yp) e(sade ? yaprakS(.85 * l) : MV.yaprak(.85 * l, .15, .35, .05), { id: 7, renk: '#4fb04a', renk2: '#a6e05c', uv: (x, y, z, u, v) => [(u < .5 ? u - .25 : .75 - u) * 2, v], sal: (x, y) => y * .06, M: carp(mat(0, 1.88, 0, 0, a, 0), mat(0, 0, .06, eg)), kalin: cizgi });
  }
  /* tarla sırası: kabarık toprak, içinden bakan havuçlar */
  function sira(Y, r, x0, x1, z, n) {
    const L = x1 - x0; Y.ekle(MV.supur(16, 10, t => V(K(x0, x1, t), .02, z + .05 * Math.sin(t * 9)), t => .06 + .20 * Math.pow(Math.sin(PI * K(.04, .96, t)), .3) + .02 * Math.sin(t * 40), t => .10 + .40 * Math.pow(Math.sin(PI * K(.04, .96, t)), .3), () => ({ x: V(0, 1, 0), y: V(0, 0, 1) })), { id: 4, renk: '#b0764e', uv: (a, b, c) => [a * 1.4, c * 2 + b * 2] });
    for (let i = 0; i < n; i++) { const s = .62 + .16 * r(); havuc(Y, mat(x0 + L * (i + .5) / n, .10 - 1.50 * s, z, (r() - .5) * .2, r() * 6, (r() - .5) * .24, s), 1); }
  }
  function cit(Y, x0, z0, x1, z1) { // beyaz, sivri başlı çit
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / .46), a = Math.atan2(-(z1 - z0), x1 - x0), k = kalip(sekil([[-.14, 0], [.14, 0], [.14, .86], [0, 1.08], [-.14, .86]]), .09, 0, 2);
    for (let i = 0; i <= n; i++) { const t = i / n; Y.ekle(k, { id: 0, renk: '#e4ddf0', renk2: '#fffdf6', M: mat(K(x0, x1, t), -.03, K(z0, z1, t), 0, a, .03 * Math.sin(i * 2.7)) }); }
    for (const h of [.30, .68]) Y.ekle(kutu(L, .13, .07, .02), { id: 0, renk: '#f6f0f4', M: mat((x0 + x1) / 2, h, (z0 + z1) / 2, 0, a, 0).multiply(mat(0, 0, -.07)), kalin: 2 });
  }
  const DEG = { x: .1, y: 3.05, z: -11.35 }; // pervane göbeği
  function degirmen(Y) {
    const M = mat(DEG.x, 0, -12.9), e = (g, o) => Y.ekle(g, Object.assign({}, o, { M: o.M ? carp(M, o.M) : M })), cev = k => (x, y, z, u) => [u * k, y];
    e(torna([[0, -.1], [1.62, -.1], [1.66, .30], [1.52, .78], [1.40, .82]], 26), { id: 4, renk: '#c9c0d6', uv: cev(8) });
    e(torna([[1.42, .75], [1.26, 1.9], [1.10, 3.1], [1.04, 3.7]], 26), { id: 3, renk: KREM, uv: cev(6) });
    e(torna([[1.335, 1.45], [1.36, 1.5], [1.30, 1.95], [1.26, 2.0]], 26), { id: 0, renk: '#8fdcf2', kalin: 2 });
    e(torna([[1.36, 3.55], [1.42, 3.68], [1.20, 4.1], [.80, 4.75], [.35, 5.4], [0, 5.65]], 26), { id: 1, renk: MERCAN, uv: (x, y, z, u) => [u * 14, (y - 3) * 2.2] }); e(torna([[0, 3.6], [1.38, 3.55]], 20), { id: 0, renk: '#b84a5e', kalin: 0 }); e(yuva(.17), { id: 11, renk: '#ffd05a', M: mat(0, 5.72, 0) });
    e(kalip(kemerS(.92, 1.42), .22, .05, 10), { id: 4, renk: '#e8b58a', uv: (x, y) => [x * 2, y * 2], M: mat(0, .02, 1.42, -.08) }); e(kalip(kemerS(.66, 1.22), .10, .03, 10), { id: 2, renk: '#45c4bd', uv: (x, y) => [x * 4, y], M: mat(0, .02, 1.55, -.08), kalin: 2 }); e(yuva(.06), { id: 11, renk: '#ffd05a', M: mat(.2, .62, 1.62), kalin: 2 });
    for (const s of [-1, 1]) { e(torna([[0, 0], [.24, .02], [.30, .30], [.33, .32], [.28, .36], [0, .33]], 16), { id: 0, renk: '#e0774a', M: mat(s * .98, 0, 1.62) }); for (let i = 0; i < 6; i++) e(yuva(.13, 1, .9, .9, 8, 6), { id: 9, renk: ['#ff9cc4', '#ffe07a', '#ffffff'][i % 3], uv: (x, y) => [x, y * 3 + .5], M: mat(s * .98 + .17 * Math.cos(i * 1.05), .45 + .08 * (i % 2), 1.62 + .17 * Math.sin(i * 1.05)), kalin: 2 }); }
    e(boru([[0, 3.05, .9], [0, 3.05, 1.5]], .12, 8, 2), { id: 0, renk: '#a8693e' });
  }
  function kanatGeo() {
    const Y = Yigin(3); for (let i = 0; i < 4; i++) { const M = mat(0, 0, 0, 0, 0, i * PI / 2), e = (g, o) => Y.ekle(g, Object.assign({}, o, { M: carp(M, o.M || mat(0, 0, 0)) }));
      e(boru([[0, 0, 0], [0, 2.35, 0]], t => K(.07, .04, t), 6, 3), { id: 0, renk: '#a8693e' }); e(kalip(sekil([[.06, .5], [.62, .55], [.66, 2.15], [.60, 2.25], [.06, 2.25]]), .06, .02, 2), { id: 6, renk: i % 2 ? '#ff8f7a' : '#ffc653', uv: (x, y) => [y / .29 + .2, 0], M: mat(0, 0, .02), kalin: 3 }); for (const h of [.55, 1.1, 1.65, 2.2]) e(kutu(.64, .05, .05, .012), { id: 0, renk: '#a8693e', M: mat(.34, h, .07), kalin: 0 }); }
    Y.ekle(yuva(.22, 1, 1, .7, 16, 12), { id: 11, renk: '#ffd05a', M: mat(0, 0, .08) }); return Y.bit();
  }
  /* tavşan evi: çimenli tepecik, yuvarlak kapı, baca, kulak biçimli pencere süsü */
  function ev(Y, x, z, s, ry) {
    const M = mat(x, 0, z, 0, ry, 0, s), e = (g, o) => Y.ekle(g, Object.assign({}, o, { M: o.M ? carp(M, o.M) : M }));
    e(torna([[2.05, -.15], [1.95, .35], [1.65, 1.0], [1.12, 1.52], [.55, 1.76], [0, 1.82]], 30), { id: 14, renk: '#86cf58', uv: (x, y, z, u, v) => [u * 9, v * 4] });
    const F = mat(0, .70, 1.80, -.30); e(new THREE.TorusGeometry(.62, .12, 8, 26), { id: 4, renk: '#e8c7a8', uv: (x, y) => [Math.atan2(y, x) * 2.6, 0], M: F }); e(yuva(.60, 1, 1, .16, 24, 12), { id: 2, renk: '#ff8a4a', uv: (x, y) => [x * 4, y], M: carp(F, mat(0, 0, -.02)), kalin: 2 }); e(yuva(.075), { id: 11, renk: '#ffe07a', M: carp(F, mat(.32, -.02, .13)), kalin: 2 });
    e(yuva(.16, 1, 1, .5, 12, 8), { id: 5, renk: '#ffffff', M: carp(F, mat(0, .24, .06)), kalin: 2 });
    for (const q of [-1, 1]) { const P = carp(mat(0, 0, 0, 0, q * .78), mat(0, 1.0, 1.62, -.50)); e(new THREE.TorusGeometry(.25, .06, 7, 18), { id: 0, renk: '#fff6e2', M: P, kalin: 2 }); e(yuva(.24, 1, 1, .2, 14, 8), { id: 5, renk: '#ffffff', M: P, kalin: 0 }); }
    for (const q of [-1, 1]) { const g = MV.supur(10, 10, t => V(q * (.16 + .22 * t), 1.75 + 1.05 * t, -.1), t => .02 + .20 * Math.pow(Math.sin(PI * K(.08, .97, t)), .7), t => .02 + .11 * Math.pow(Math.sin(PI * K(.08, .97, t)), .7), () => ({ x: V(1, 0, 0), y: V(0, 0, 1) })); e(g, { id: 0, renk: '#fff6f0', renk2: '#ffffff' }); e(MV.supur(8, 8, t => V(q * (.19 + .18 * t), 1.95 + .72 * t, .0), t => .01 + .10 * Math.sin(PI * K(.1, .95, t)), t => .05, () => ({ x: V(1, 0, 0), y: V(0, 0, 1) })), { id: 0, renk: '#ffb0cf', kalin: 0 }); }
    e(torna([[.14, 0], [.14, .55], [.20, .58], [.20, .70], [0, .70]], 12), { id: 4, renk: '#e8a07a', uv: (x, y, z, u) => [u * 5, y * 2.4], M: mat(-.95, 1.35, -.2) });
  }
  /* el arabası dolusu havuç */
  function araba(Y, x, z, ry) {
    const M = mat(x, 0, z, 0, ry), e = (g, o) => Y.ekle(g, Object.assign({}, o, { M: o.M ? carp(M, o.M) : M }));
    e(kalip(sekil([[-.80, .42], [.62, .42], [.92, 1.0], [-1.0, 1.0]]), .95, .06, 2), { id: 2, renk: '#6fc7e8', uv: (a, b) => [b * 5, a] }); for (const s of [-1, 1]) { e(boru([[.5, .55, s * .42], [-.9, .66, s * .46], [-1.75, .92, s * .48]], .055, 6, 5), { id: 0, renk: AH }); e(boru([[-.72, .45, s * .36], [-.86, 0, s * .40]], .05, 6, 2), { id: 0, renk: AH }); }
    e(new THREE.TorusGeometry(.27, .09, 8, 20), { id: 0, renk: '#5b4a7a', M: mat(.95, .32, 0) }); e(yuva(.12, 1, 1, .9), { id: 11, renk: '#ffd05a', M: mat(.95, .32, 0), kalin: 2 });
    [[-.55, .95, .16, 1.35], [-.1, 1.0, -.18, 1.5], [.3, .98, .15, 1.62], [-.25, 1.2, .08, 1.75], [.1, 1.22, .2, 1.2]].forEach(([a, b, c, q], i) => havuc(Y, carp(M, mat(a + .5, b, c, 0, 0, q, .55)), true, 2));
  }
  async function kur(G) {
    YERCIZ.hazirla(); const nefes = MV.nefes || (async () => { }), Y = Yigin(3), TL = [], r = MV.rasgele(7), e = o => { G.add(o); return o; }; D = { G, zaman: 0 };
    e(bulutlar([[0, -36, 26, -84, 34], [1, 8, 32, -82, 22], [2, 40, 25, -80, 20], [3, -64, 28, -82, 20], [4, 70, 34, -84, 26], [0, 30, 52, -86, 40], [2, -14, 46, -84, 22]], '#ffffff')); await nefes();
    degirmen(Y); await nefes();
    /* köşeler: havuç tarlaları, tepecik evler, el arabası */
    for (const s of [-1, 1]) {
      sira(Y, r, s > 0 ? 12.2 : -15.4, s > 0 ? 15.4 : -12.2, -10.35, 5); sira(Y, r, s > 0 ? 12.4 : -15.8, s > 0 ? 15.8 : -12.4, -11.35, 5); await nefes();
      sira(Y, r, s > 0 ? 16.4 : -19.2, s > 0 ? 19.2 : -16.4, 4.2, 4); sira(Y, r, s > 0 ? 16.4 : -19.2, s > 0 ? 19.2 : -16.4, 5.4, 4); await nefes();
    }
    ev(Y, 14.6, -14.0, 1.12, -.12); ev(Y, -18.2, -3.4, 1.05, PI / 2 - .5); ev(Y, 18.4, -2.6, 1.0, -PI / 2 + .6); araba(Y, 17.0, -8.4, -.35); araba(Y, -16.9, -8.2, PI + .3); await nefes();
    cit(Y, -11.4, -14.35, -3.2, -14.35); cit(Y, 3.4, -14.35, 11.4, -14.35); cit(Y, -17.6, -12.6, -12.0, -13.2); cit(Y, 17.4, -13.2, 19.8, -10.4); cit(Y, -19.8, -9.8, -17.8, -12.4); await nefes();
    /* taşlar */
    for (const [x, z, s] of [[-2.6, -10.4, .30], [2.7, -10.5, .34], [-16.4, 1.2, .32], [16.5, 1.6, .34], [15.6, 7.4, .36], [-15.7, 7.6, .36]]) tas(Y, x, 0, z, s, '#b9b3cf', '#ebe8f6');
    const AG = [[-6.4, -16.4, 2.6, 1.0, 5.4, 1], [-10.6, -16.0, 2.3, .95, 5.0, 2], [6.6, -16.2, 2.4, .95, 5.2, 2], [10.4, -17.2, 2.8, 1.0, 5.6, 1], [-14.8, -14.6, 2.2, 1.0, 5.2, 1], [-3.2, -17.6, 2.8, 1.0, 5.4, 0], [3.6, -18.2, 2.8, 1.0, 5.6, 1], [18.8, -14.6, 2.6, 1.05, 5.6, 1], [-20.6, -8.0, 2.4, 1.05, 5.6, 0], [21.0, -7.0, 2.4, 1.05, 5.6, 2], [21.8, .8, 2.4, 1.05, 5.6, 1], [-21.8, 1.0, 2.4, 1.05, 5.6, 1], [-21.4, 6.8, 2.4, 1, 5.4, 2], [21.4, 7.0, 2.4, 1, 5.4, 0]];
    for (const [x, z, h, k, en, hu] of AG) { agac(Y, TL, r, x, z, h, k * .8, en, hu, hu === 1 ? '#a8736a' : '#b07a50'); await nefes(); }
    for (let i = 0; i < 26; i++) { const a = -.1 + (PI + .2) * (i + .5) / 26, R = 30 + 9 * r(), x = -Math.cos(a) * R * 1.15, z = -Math.sin(a) * R; if (z > 2) continue; const en = 3.6 + 2 * r(); TL.push([x, zemin(x, z) + en * .40, z, [0, 2, 1, 2][i % 4], en, r() < .5 ? -1 : 1, 1]); }
    for (const s of [-1, 1]) for (let i = 0; i < 14; i++) { const x = s * (25 + (i % 2) * 5 + 2 * r()), z = 3 + i * 1.6 + r(), en = 4.6 + 2 * r(); TL.push([x, zemin(x, z) + en * .40, z, [0, 1, 2, 0, 1][i % 5], en, r() < .5 ? -1 : 1, 1]); }
    for (const [x, z, en] of [[-8.4, -14.9, 2.5], [-4.8, -14.9, 2.2], [5.0, -14.9, 2.2], [8.8, -14.9, 2.5], [-2.3, -13.4, 1.9], [2.5, -13.5, 1.9], [-12.6, -13.9, 2.4], [-19.4, -11.4, 2.6], [20.0, -4.8, 2.4], [-20.0, -5.8, 2.4], [19.8, 2.0, 2.2], [-19.8, 2.0, 2.2]]) cali(TL, x, z, en, 3, r);
    cizgiEkle(e(new THREE.Group()), Y.bit(), .5); await nefes();
    const H = yerHaritasi(AG.map(([x, z, , k]) => [x + .4, z + .2, 1.5 * k, .6 * k]).concat([[.7, -11.9, 2.4, 1.1], [14.9, -12.9, 2.4, .9], [17.3, -8.2, 1.5, .6], [-16.6, -8.0, 1.5, .6], [-17.6, -3.0, 1.9, 1.7], [18.6, -2.2, 1.9, 1.7]]), [[1.3, [[.1, -10.9], [.3, -9.2]]], [1.3, [[-16.4, 9], [-16.3, 2], [-16.4, -5], [-14, -9.2]]], [1.3, [[16.4, 9], [16.3, 2], [16.4, -5], [14, -9.2]]], [.9, [[15.4, -1.5], [17.2, -1.7]]], [.9, [[-15.4, -2.2], [-17, -2.5]]]]);
    e(zeminAg(H, { a: '#9ad65a', b: '#aee06c', acik: '#cdf084', koyu: '#74bf52', top1: '#f8dca6', top2: '#ecc588' }, `
      vec2 w=q*.78; w.x+=sin(w.y*.35)*1.6; w.y+=sin(w.x*.22+1.)*1.3; vec2 H2=vec2(9.,6.5), t=w/H2; t.x+=.37*floor(t.y); vec2 i=floor(t), f=fract(t); float s=hs(i+2.), e=min(min(f.x,1.-f.x)*H2.x,min(f.y,1.-f.y)*H2.y);
      vec3 ye=mix(${rv('#96d470')},${rv('#bae27c')},hs(i+5.)); c=ye; float yo2=hs(i+7.)*2.-1., m=(w.x*.8+w.y*yo2)*1.05, kk=abs(fract(m)-.5); vec3 ci=s<.26?${rv('#ffa8c6')}:s<.46?${rv('#ffb257')}:s<.62?${rv('#beaaf6')}:s<.74?${rv('#ffde6e')}:ye*1.1;
      c=mix(c,ci,(1.-ks(.27+.12*(gr(vec2(m*2.,(w.y-w.x*yo2)*2.6))-.5),kk))*.92); float ce=e-.13*abs(sin((w.x+w.y)*2.7)); c=mix(c,${rv('#70ba6c')},1.-ks(.34,ce)); c=mix(c,${rv('#98d47c')},1.-ks(.17,ce));`)); await nefes();
    e(YERCIZ.tacAg(TL, YERCIZ.tacDoku(TAC_B, 17))); await nefes();
    /* çiçekler: 4,5 papatya, 6-8 lale, 9 lavanta, 10 mavi, 11 sarı */
    const BA = [], BO = [], ko = (x, z, k, s) => (z > 0 ? BO : BA).push([x, zemin(x, z), z, k, s, r() < .5 ? -1 : 1, .96 + .08 * r()]);
    for (let i = 0; i < 190; i++) { const yan = i % 4, s = r() < .5 ? -1 : 1, x = yan ? s * (15.9 + 4.4 * r()) : -3.4 + 6.8 * r(), z = yan ? -9.6 + 18 * r() : -9.7 - .9 * r(); if (yan && ((z > 3.4 && z < 6.2 && Math.abs(x) < 19.4) || Math.hypot(Math.abs(x) - 18.3, z + 3) < 2.4 || Math.hypot(Math.abs(x) - 17, z + 8.3) < 1.7)) continue; ko(x, z, [4, 6, 0, 5, 9, 7, 8, 1, 10, 11][i % 10], .46 + .24 * r()); }
    for (let i = 0; i < 60; i++) { const x = (i % 2 ? 1 : -1) * (3.4 + 8 * r()); ko(x, -14.05 + .1 * r(), [6, 9, 4, 8, 7, 5][i % 6], .5 + .2 * r()); }
    for (let i = 0; i < 90; i++) ko(-20 + 40 * r(), 9.9 + 5 * r(), [14, 5, 13, 4, 3, 11][i % 6], .36 + .2 * r());
    const bd = YERCIZ.bitkiDoku(); e(YERCIZ.bitkiAg(BA, bd, -10)); e(YERCIZ.bitkiAg(BO, bd, 6)); e(YERCIZ.ucusan()).name = 'ucusan'; await nefes();
    /* pervane */
    D.per = e(new THREE.Group()); D.per.position.set(DEG.x, DEG.y, DEG.z); D.per.rotation.x = -.06; D.kan = new THREE.Group(); D.per.add(D.kan); cizgiEkle(D.kan, kanatGeo(), 0);
    /* kelebekler */
    const A = Yigin(2); A.ekle(yuva(.05, 3.0, 1, 1, 10, 8), { id: 0, renk: '#6b4a80', kalin: 1.5 }); for (const s of [-1, 1]) { const kn = (L, renk) => { const g = kalip(sekil(L), .025, .008, 5); g.rotateX(s > 0 ? PI / 2 : -PI / 2); A.ekle(g, { id: 9, renk, uv: (x, y, z) => [x, .3 + Math.abs(z) * 1.6], sal: s, kalin: 2 }); }; kn([[-.02, 0], [.04, .30, .26, .36], [.38, .30, .28, .14], [.18, .02, .08, 0]], '#ffffff'); kn([[-.10, 0], [-.30, .10, -.26, .24], [-.14, .32, -.02, .16], [.02, .06, .0, 0]], '#ffe9a8'); }
    D.kel = e(suru(A.bit(), 6, 2, '9.')); ['#ff9cc8', '#8fd0ff', '#ffc857', '#c3a2ff', '#ff9a7a', '#ffffff'].forEach((c, i) => D.kel.ag.setColorAt(i, new THREE.Color(c)));
    D.KE = [[-1.5, 1.3, -10.2, 1.6], [2.2, 1.6, -10.4, 1.4], [13.6, 1.4, -10.2, 1.8], [-13.6, 1.4, -10.2, 1.8], [16.4, 1.3, -4, 1.6], [-16.4, 1.3, -4, 1.6]];
    /* ördek ailesi: değirmenin önünde gezinir */
    const og = YERCIZ.ordekGeo(), h = { hareket: YERCIZ.ORDEK }; D.ord = e(new THREE.InstancedMesh(og, boyaM(h), 3)); const ok = new THREE.InstancedMesh(MV.sadeGeo(og, .5), cizgiM(2, h), 3); ok.instanceMatrix = D.ord.instanceMatrix; D.ord.instanceMatrix.setUsage(THREE.DynamicDrawUsage); D.ord.frustumCulled = ok.frustumCulled = false; e(ok); D.ox = -2; D.oy = 1; D.oyon = 1;
    surprizKur(e); await nefes(); guncelle(0);
  }
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = V(0, 0, 0), _s = V(1, 1, 1);
  function guncelle(dt) {
    if (!D) return; uT.value += dt; const t = D.zaman += dt; uPus.value.set('#d8f0fa'); D.kan.rotation.z -= dt * .55;
    for (let i = 0; i < 6; i++) { const [x, y, z, R] = D.KE[i], a = t * (.35 + .05 * i) * (i % 2 ? 1 : -1) + i * 1.7, dx = -Math.sin(a) * (i % 2 ? 1 : -1); _p.set(x + Math.cos(a) * R, y + .35 * Math.sin(t * 1.3 + i * 2) + .08 * Math.sin(t * 5 + i), z + Math.sin(a) * R * .3); _e.set(.55, (dx > 0 ? -.5 : PI + .5) + .3 * Math.sin(t + i), .25); _s.setScalar(1.05); _m.compose(_p, _q.setFromEuler(_e), _s); D.kel.ag.setMatrixAt(i, _m); } D.kel.ag.instanceMatrix.needsUpdate = true;
    D.ox += dt * .42 * D.oy; if (D.ox > 2.6) D.oy = -1; else if (D.ox < -2.6) D.oy = 1; D.oyon += (D.oy - D.oyon) * (1 - Math.exp(-4 * dt));
    for (let i = 0; i < 3; i++) { const x = D.ox - D.oyon * (i ? .35 + i * .48 : 0), s = i ? .42 : .74; _p.set(x, .02 + Math.abs(Math.sin(x * 3.2)) * .03, -9.95 - (i % 2) * .12); _e.set(0, (1 - D.oyon) * PI / 2 - .35 * D.oyon, .05 * Math.sin(x * 3.2)); _s.setScalar(s); _m.compose(_p, _q.setFromEuler(_e), _s); D.ord.setMatrixAt(i, _m); } D.ord.instanceMatrix.needsUpdate = true;
  }
  /* ---------- sürpriz: gülen dev havuç ---------- */
  const S = { aktif: false, x: 0, z: 0, t: 0, h: 0, yay: 0, hiz: 0, ex: 0, ez: 0, sure: 11.6, sonra: 0 }, R = .62;
  const SEK = { sek: [0, 0], guc: 9.5 }, IT = { it: [0, 0], pay: 0 };
  function surprizKur(e) {
    const g = S.grup = e(new THREE.Group()); g.name = 'surpriz_havuc'; g.visible = false; const Y = Yigin(3); havuc(Y, mat(0, -.62, 0, 0, 0, 0, 1.32), false); yuz(Y, mat(0, 1.12, .575, .10), 1.0, '#ff5f6a'); S.hav = new THREE.Group(); cizgiEkle(S.hav, Y.bit(), 0); g.add(S.hav);
    const T = Yigin(3); for (let i = 0; i < 11; i++) { const a = i / 11 * 2 * PI; T.ekle(yuva(.25 + .06 * (i % 3), 1.15, .72, 1, 10, 7), { id: 4, renk: i % 2 ? '#b0764e' : '#c48a5c', uv: (x, y, z) => [x * 3, y * 3], M: mat(Math.cos(a) * .66, .02, Math.sin(a) * .66, 0, a) }); } T.ekle(torna([[.70, .03], [.35, .05], [0, .05]], 18), { id: 0, renk: '#7d4f3c', kalin: 0 }); S.top = new THREE.Group(); cizgiEkle(S.top, T.bit(), 0); g.add(S.top);
    S.dip = new THREE.Mesh(new THREE.CircleGeometry(1.0, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#3b2a5c', transparent: true, opacity: .30, depthWrite: false })); S.dip.position.set(.18, .012, .06); S.dip.renderOrder = -6; g.add(S.dip);
   
  }
  const surpriz = {
    tur: 'havuc', get aktif() { return S.aktif; }, get x() { return S.x; }, get z() { return S.z; }, r: R,
    baslat(o) { if (!S.grup) return; S.aktif = true; S.t = S.h = S.yay = S.hiz = 0; const rn = MV.rnd || Math.random; S.x = o && o.x != null ? o.x : (rn() < .5 ? -1 : 1) * (2.5 + 4 * rn()); S.z = o && o.z != null ? o.z : rn() * 7 - 3.5; S.grup.position.set(S.x, 0, S.z); S.grup.visible = true; this.guncelle(0); },
    guncelle(dt) {
      if (!S.aktif) return; const t = S.t += dt, cik = t < .9 ? 0 : geri((t - .9) / .5), in_ = yum(10.9, 11.4, t); S.h = cik * (1 - in_); S.sonra = Math.max(0, S.sonra - dt);
      S.hiz += (-S.yay * 420 - S.hiz * 9) * dt; S.yay += S.hiz * dt; const y = sik(S.yay, -.3, .3), titre = t < .9 ? Math.sin(t * 46) * .05 * yum(.1, .8, t) : 0, nef = .018 * Math.sin(t * 5);
      S.hav.position.y = -2.75 * (1 - S.h); S.hav.visible = S.h > .02; S.hav.scale.set(1 + y * .55 - nef, 1 - y + nef, 1 + y * .55 - nef); S.hav.rotation.set(S.ez * y * 1.1, .10 * Math.sin(t * 1.3), -S.ex * y * 1.1 + .05 * Math.sin(t * 2.6));
      const tp = yum(0, .5, t) * (1 - yum(11.2, 11.6, t)); S.top.scale.set(tp, tp * (1 + .3 * Math.abs(titre) * 10), tp); S.top.rotation.y = titre * .6; S.top.position.x = titre * .5; S.dip.scale.setScalar(Math.max(.01, tp)); if (t > S.sure) this.bitir();
    },
    bitir() { S.aktif = false; S.h = 0; if (S.grup) S.grup.visible = false; },
    /* top: {sek:[nx,nz], guc} (birim yön, havuçtan dışa); oyuncu: {it:[nx,nz], pay} (pay metre dışarı itilir) */
    etki(o) {
      if (!S.aktif || S.h < .35) return null; const p = o.pos || o, top = !o.tip && !o.rol, dx = p.x - S.x, dz = p.z - S.z, d = Math.hypot(dx, dz) || 1e-4, sin = R + (top ? .30 : .32); if (d > sin || (p.y || 0) > 2.4) return null;
      if (!top) { IT.it[0] = dx / d; IT.it[1] = dz / d; IT.pay = sin - d; return IT; }
      SEK.sek[0] = dx / d; SEK.sek[1] = dz / d; if (S.sonra <= 0) { S.ex = -dx / d; S.ez = -dz / d; S.hiz = 5.2; S.sonra = .15; } return SEK;
    }
  };
  const YER = window.YER = window.YER || {}, tanim = { kur, guncelle, surpriz, muzik: 'bahce', renk: { cim1: '#9ad65a', cim2: '#aee06c', cizgi: '#fffdf2', gok1: '#4fb0f2', gok2: '#a9def8', disYok: true, dis: '#9ad65a', direk: '#ff8a2e', direkSerit: '#fff6e2', pano1: '#ff9cc4', pano2: '#fff6e2', tribun1: '#fff3dc', tribun2: '#8fdcf2', ortam: '#ffffff' } };
  if (YER.tanim) YER.tanim('bahce', tanim); else (YER.liste = YER.liste || {}).bahce = tanim;
})();
