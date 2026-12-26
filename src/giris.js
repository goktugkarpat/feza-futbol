/* Giriş ekranı: 3B sahnede Feza top sektirir, arkadaşları yanında, seçili rakip arkada ısınır. Üstte şişme harfli ad, altta rakip madalyonları, dev top ▶, kupa rafı ve top seçimi.
   KAYIT da burada (localStorage.fezaFutbol1). Dışa: GIRIS {ac, kapat, acik, topSvg, kadraj}, KAYIT {oku, yaz}. Sahibi: giris. */
(function () {
  'use strict';
  var W = window, MV = W.MV || {}, Q = MV.q || new URLSearchParams(location.search), INK = '#2b1540', PI = Math.PI;
  var sessiz = Q.has('sessiz'), hata = function (yer, e) { try { W.FUTBOL && FUTBOL.hata ? FUTBOL.hata('giris.' + yer, e) : console.error(yer, e); } catch (x) { } };
  var dene = function (yer, f) { try { return f(); } catch (e) { hata(yer, e); } };
  var yay = function (ad, v) { dene('olay ' + ad, function () { (W.OLAY ? OLAY.emit : MV.olay)(ad, v); }); };
  var dinle = function (ad, f) { dene('on ' + ad, function () { (W.OLAY ? OLAY.on : MV.on)(ad, f); }); };
  var kis = function (x, a, b) { return x < a ? a : x > b ? b : x; }, yum = function (x) { x = kis(x, 0, 1); return x * x * (3 - 2 * x); };

  /* ---------- kayıt ---------- */
  var ANAHTAR = 'fezaFutbol1', bellek = null, yazar = !sessiz || Q.has('kayit');
  var KAYIT = W.KAYIT = {
    oku: function () {
      if (bellek) return bellek; var o = null; if (yazar) try { o = JSON.parse(localStorage.getItem(ANAHTAR)); } catch (e) { }
      if (!o || typeof o !== 'object') o = {}; var k = o.kupa || {}; o.kupa = { ayi: +k.ayi || 0, penguen: +k.penguen || 0, tavsan: +k.tavsan || 0 };
      if (!Array.isArray(o.acik) || o.acik.indexOf('yildiz') < 0) o.acik = ['yildiz']; o.acik = o.acik.filter(function (a) { return TOPLAR.indexOf(a) >= 0; });
      if (o.acik.indexOf(o.top) < 0) o.top = 'yildiz'; o.sevinc = +o.sevinc || 0; if (!RAKIP[o.rakip]) o.rakip = 'penguen';
      if (Q.has('hepsi')) { o.kupa = { ayi: 1, penguen: 2, tavsan: 1 }; o.acik = TOPLAR.slice(); }
      return bellek = o;
    },
    yaz: function (o) { var b = KAYIT.oku(); if (o && o !== b) for (var a in o) b[a] = o[a]; if (yazar) try { localStorage.setItem(ANAHTAR, JSON.stringify(b)); } catch (e) { } return b; }
  };
  var TOPLAR = ['yildiz', 'bal', 'kartopu', 'havuc', 'gokkusagi'], SIRA = ['ayi', 'penguen', 'tavsan'];
  var RAKIP = {
    ayi: { yer: 'orman', ad: 'Ayıcıklar', renk: ['#12b5b0', '#0b7f8c', '#7ff0e4'], zemin: ['#ffe9a8', '#8fd06a', '#5fae4a'] },
    penguen: { yer: 'kar', ad: 'Penguenler', renk: ['#e23b4e', '#a81f43', '#ff9ba0'], zemin: ['#ffc9e6', '#b9b8f5', '#dff3ff'] },
    tavsan: { yer: 'bahce', ad: 'Tavşanlar', renk: ['#ff5fa8', '#c5327f', '#ffb8da'], zemin: ['#bdeaff', '#c6f08c', '#7fcb52'] }
  };

  /* ---------- harfler: kalın çizgi iskeletleri · taban y=100 ---------- */
  var HARF = {
    F: [64, 'M13 100V14H55M13 57H47'], E: [64, 'M55 14H13V100H55M13 57H47'], Z: [68, 'M12 14H56L12 100H58'], A: [74, 'M11 100L37 14L63 100M21 72H53'],
    U: [72, 'M12 14V66C12 89 21 100 36 100C51 100 60 89 60 66V14'], T: [70, 'M10 14H60M35 14V100'], O: [98, ''], L: [60, 'M13 14V100H52'],
    B: [70, 'M13 14V100H34C66 100 66 56 34 56H14M13 14H31C59 14 59 56 31 56']
  };
  var R = { kirmizi: ['#ff4f6e', '#c9265a', '#ff97a4'], turuncu: ['#ff9f1c', '#de6a0a', '#ffd07a'], sari: ['#ffdc34', '#f0a312', '#fff3a0'], yesil: ['#86d83a', '#3f9f30', '#c9f58a'], deniz: ['#31cfc8', '#128d9e', '#98f3e6'], mavi: ['#45aefc', '#2470d6', '#a8dcff'], mor: ['#b07cf8', '#7440cc', '#dcc0ff'], pembe: ['#ff79b8', '#d8408c', '#ffbede'] };
  function svg(vb, ic, sinif) { return '<svg class="' + (sinif || '') + '" viewBox="' + vb + '" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ic + '</svg>'; }
  function harfCiz(h, renk) {
    var g = HARF[h], d = g[1], r = R[renk], kal = 25; if (h === 'O') return svg('-10 -20 118 165', '<g transform="translate(49 57)"><ellipse cy="8" rx="54" ry="54" fill="' + INK + '"/>' + topIc('yildiz', 47, .5, .35) + '</g>');
    var p = function (c, w, x, y, e) { return '<path d="' + d + '" stroke="' + c + '" stroke-width="' + w + '"' + (x || y ? ' transform="translate(' + x + ' ' + y + ')"' : '') + (e || '') + '/>'; };
    return svg('-10 -20 ' + (g[0] + 20) + ' 165', p(INK, kal + 14, 0, 8) + p(INK, kal + 13, 0, 0) + p(r[1], kal, 0, 0) + p(r[0], kal - 6, -1.2, -2.4) + p(r[2], kal * .3, -3.4, -5, ' opacity=".75"') + p('#fff', 5, -5, -6, ' stroke-dasharray="19 10 .1 900" stroke-dashoffset="-4" opacity=".96"'));
  }

  /* ---------- top çizimi: gerçek futbol topu deseni (kesik yirmiyüzlü) düzleme izdüşürülür ---------- */
  var FI = (1 + Math.sqrt(5)) / 2, KOSE = [], KENAR = [];
  (function () { [-1, 1].forEach(function (a) { [-FI, FI].forEach(function (b) { KOSE.push([0, a, b], [a, b, 0], [b, 0, a]); }); }); for (var i = 0; i < 12; i++) for (var j = 0; j < 12; j++) if (i !== j && uz(KOSE[i], KOSE[j]) < 2.1) KENAR.push([i, j]); })();
  function uz(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
  var kimlik = 0, TR = {
    yildiz: { ac: ['#ffffff', '#fff6e2', '#e3d3ea'], bes: '#24397a', koyu: '#17265a', sus: '#ffd23a', dikis: '#8f7fae' },
    bal: { ac: ['#ff9aa8', '#ff4a68', '#d01e4e'], bes: '#56b24c', koyu: '#2f7d38', sus: '#fff4d6', dikis: '#b81a42' }, // çilek topu (kayıttaki adı değişmedi)
    kartopu: { ac: ['#ffffff', '#e4f5ff', '#a9cdf2'], bes: '#69b4f2', koyu: '#3f86d4', sus: '#ffffff', dikis: '#7fb0e2' },
    havuc: { ac: ['#ffc070', '#ff8a24', '#d9560c'], bes: '#5cba3c', koyu: '#36882e', sus: '#c8f58a', dikis: '#b8470c' },
    gokkusagi: { ac: ['#ffffff', '#fff4fb', '#d9c4f2'], bes: ['#ff4f6e', '#ff9f1c', '#ffdc34', '#5ccb3a', '#31b7f0', '#a46cf5'], koyu: '', sus: '#ffffff', dikis: '#9a84c4' }
  };
  function topIc(tur, r, dx, dy, bos) { // bos: ortadaki bu yarıçapa kadar beşgen çizme (▶ yuvası)
    var T = TR[tur] || TR.yildiz, cx = Math.cos(dx), sx = Math.sin(dx), cy = Math.cos(dy), sy = Math.sin(dy), n = 'gt' + (++kimlik), s = '';
    function don(v) { var k = 1 / Math.hypot(v[0], v[1], v[2]), x = v[0] * k, y = v[1] * k, z = v[2] * k, X = x * cy + z * sy, Z = z * cy - x * sy; return [X, y * cx - Z * sx, y * sx + Z * cx]; }
    function yay2(a, b, m) { var c = []; for (var i = 0; i <= m; i++) { var t = i / m; c.push(don([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t])); } return c; }
    function yol(L) { return L.map(function (q, i) { return (i ? 'L' : 'M') + (q[0] * r).toFixed(1) + ' ' + (-q[1] * r).toFixed(1); }).join(''); }
    var ucte = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
    s += '<defs><radialGradient id="' + n + '" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="' + T.ac[0] + '"/><stop offset=".52" stop-color="' + T.ac[1] + '"/><stop offset="1" stop-color="' + T.ac[2] + '"/></radialGradient><clipPath id="' + n + 'k"><circle r="' + r + '"/></clipPath></defs>';
    s += '<circle r="' + r * 1.13 + '" fill="' + INK + '"/><circle r="' + r + '" fill="url(#' + n + ')"/><g clip-path="url(#' + n + 'k)">'; var d = '';
    KENAR.forEach(function (k) { if (k[0] > k[1]) return; var L = yay2(ucte(KOSE[k[0]], KOSE[k[1]], .34), ucte(KOSE[k[0]], KOSE[k[1]], .66), 5); if (L[2][2] > -.05) d += yol(L); });
    s += '<path d="' + d + '" stroke="' + T.dikis + '" stroke-width="' + r * .035 + '"/>';
    KOSE.forEach(function (m, i) {
      var M = don(m); if (M[2] < -.32) return; if (bos && Math.hypot(M[0], M[1]) < bos) return;
      var kom = KENAR.filter(function (k) { return k[0] === i; }).map(function (k) { return ucte(m, KOSE[k[1]], .35); }), bir = don(m), eks = Math.abs(bir[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
      var u = capraz(eks, bir), v = capraz(bir, u); kom = kom.map(function (p) { var q = don(p); return { p: p, a: Math.atan2(q[0] * v[0] + q[1] * v[1] + q[2] * v[2], q[0] * u[0] + q[1] * u[1] + q[2] * u[2]) }; }).sort(function (a, b) { return a.a - b.a; });
      var L = [], ren = Array.isArray(T.bes) ? T.bes[i % 6] : T.bes; kom.forEach(function (q, j) { L = L.concat(yay2(q.p, kom[(j + 1) % 5].p, 5)); });
      s += '<path d="' + yol(L) + 'Z" fill="' + ren + '" stroke="' + (T.koyu || INK) + '" stroke-width="' + r * .045 + '"/>';
      if (M[2] > .25) { var Y = [], S = kom.map(function (q) { return q.p; }); for (var j = 0; j < 5; j++) { Y.push(don(ucte(m, S[j], .62))); var o = ucte(S[j], S[(j + 1) % 5], .5); Y.push(don(ucte(m, o, .34))); } s += '<path d="' + yol(Y) + 'Z" fill="' + T.sus + '" stroke="' + T.sus + '" stroke-width="' + r * .035 + '"/>'; }
    });
    s += '<path d="M' + -r + ' 0A' + r + ' ' + r + ' 0 0 0 ' + r + ' 0A' + r * 1.12 + ' ' + r * 1.02 + ' 0 0 1 ' + -r + ' 0Z" transform="rotate(-28)" fill="#5a2a8a" opacity=".26"/></g>';
    s += '<path d="M' + -r * .74 + ' ' + -r * .3 + 'A' + r * .8 + ' ' + r * .8 + ' 0 0 1 ' + -r * .28 + ' ' + -r * .75 + '" stroke="#fff" stroke-width="' + r * .11 + '" opacity=".95"/><circle cx="' + -r * .05 + '" cy="' + -r * .81 + '" r="' + r * .055 + '" fill="#fff"/>'; return s;
  }
  function capraz(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function topSvg(tur, sinif) { return svg('-60 -60 120 124', '<circle cy="5" r="56.5" fill="' + INK + '"/>' + topIc(tur, 50, .42, .3), sinif); }

  /* ---------- düğme resimleri ---------- */
  function oynatSvg() { // dev top; ortası turuncu göbek ve beyaz ▶
    var s = '<circle cy="10" r="108" fill="' + INK + '"/>' + topIc('yildiz', 96, .0, .0, .45), i, g = 'go' + (++kimlik);
    s += '<defs><radialGradient id="' + g + '" cx=".42" cy=".3" r=".8"><stop offset="0" stop-color="#ffc04a"/><stop offset=".6" stop-color="#ff8a1e"/><stop offset="1" stop-color="#e65a10"/></radialGradient></defs><circle r="65" fill="' + INK + '"/><circle r="58" fill="url(#' + g + ')"/>';
    for (i = 0; i < 12; i++) { var a = i / 12 * 2 * PI, b = a + .22; s += '<path d="M0 0L' + (57 * Math.cos(a)).toFixed(1) + ' ' + (57 * Math.sin(a)).toFixed(1) + 'L' + (57 * Math.cos(b)).toFixed(1) + ' ' + (57 * Math.sin(b)).toFixed(1) + 'Z" fill="#ffd77a" opacity=".38"/>'; }
    s += '<path d="M-47-20A51 51 0 0 1-20-47" stroke="#fff3c8" stroke-width="7" opacity=".9"/>';
    var u = 'M-16-29L31 0L-16 29Z'; s += '<path d="' + u + '" transform="translate(0 5)" fill="' + INK + '" stroke="' + INK + '" stroke-width="27"/><path d="' + u + '" fill="' + INK + '" stroke="' + INK + '" stroke-width="26"/><path d="' + u + '" fill="#fff" stroke="#fff" stroke-width="13"/><path d="M-12 27L30 2" stroke="#d9cdf0" stroke-width="6"/>';
    return svg('-110 -110 220 232', s);
  }
  function halkaSvg(r, id) { return '<defs><linearGradient id="' + id + '" x1=".2" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="' + r[2] + '"/><stop offset=".45" stop-color="' + r[0] + '"/><stop offset="1" stop-color="' + r[1] + '"/></linearGradient></defs><circle r="53" stroke="' + INK + '" stroke-width="16"/><circle r="53" stroke="url(#' + id + ')" stroke-width="9"/><path d="M-50-18A53 53 0 0 1-18-50" stroke="#fff" stroke-width="3.8" opacity=".92"/><path d="M50 18A53 53 0 0 1 18 50" stroke="' + r[1] + '" stroke-width="3" opacity=".6"/>'; }
  function madalyon(ad) {
    var r = RAKIP[ad], z = r.zemin, n = 'gm' + ad;
    return '<span class="yuva" style="background:radial-gradient(circle at 50% 18%,#fff8 0,#fff0 46%),linear-gradient(' + z[0] + ' 0 34%,' + z[1] + ' 62%,' + z[2] + ')"><img src="resim/giris_yuz_' + ad + '.webp" alt="" draggable="false"></span>' +
      svg('-62 -62 124 130', '<circle cy="6" r="53" stroke="' + INK + '" stroke-width="16"/>' + halkaSvg(r.renk, n), 'hl') + svg('-62 -62 124 130', '<circle cy="6" r="53" stroke="' + INK + '" stroke-width="16"/>' + halkaSvg(['#ffc62e', '#ee8f10', '#fff0a0'], n + 's') + '<path d="M-13-68H13L0-48Z" stroke="' + INK + '" stroke-width="15" fill="' + INK + '"/><path d="M-13-68H13L0-48Z" fill="#ff8a1e" stroke="#ff8a1e" stroke-width="5"/><path d="M-11-68H4" stroke="#ffd9a0" stroke-width="4"/>', 'hs') + '<span class="gyl"></span>';
  }
  var YIL = (function () { var s = ''; for (var i = 0; i < 10; i++) { var a = -PI / 2 + i * PI / 5, r = i % 2 ? 18 : 36; s += (i ? 'L' : 'M') + (Math.cos(a) * r).toFixed(1) + ' ' + (Math.sin(a) * r).toFixed(1); } return s + 'Z'; })();
  /* rakipte kazanılan yıldız sayısı 0..3 (oyun.js: MV.kupaYildiz); yoksa eski kayıttaki kupa 1 sayılır */
  function yildizSay(ad) { var n = 0; if (MV.kupaYildiz) dene('kupaYildiz', function () { n = +MV.kupaYildiz(ad) || 0; }); else n = KAYIT.oku().kupa[ad] ? 1 : 0; return kis(Math.round(n), 0, 3); }
  var YILDIZ3 = function (n) { // madalyonun altında üç yuva: boş yuva belli, kazanılan altın
    return svg('-62 -62 124 130', [-1, 0, 1].map(function (i) { var a = PI / 2 - i * .62, x = (Math.cos(a) * 53).toFixed(1), y = (Math.sin(a) * 53 + 11).toFixed(1), t = 'translate(' + x + ' ' + y + ') rotate(' + -i * 14 + ') scale(' + (i ? .42 : .48) + ')', dolu = i + 1 < n;
      return '<g transform="' + t + '"><g class="y' + (i + 2) + (dolu ? ' dolu' : '') + '"><path d="' + YIL + '" fill="' + INK + '" stroke="' + INK + '" stroke-width="25"/><path d="' + YIL + '" fill="' + (dolu ? '#ffd52e' : '#6d5596') + '" stroke="' + (dolu ? '#ffd52e' : '#d9ccf2') + '" stroke-width="' + (dolu ? 9 : 5) + '"/>' + (dolu ? '<path d="M-13-10L-4-27" stroke="#fffbe0" stroke-width="7"/><path d="M27 1L15 13L18 28" stroke="#f5a614" stroke-width="6"/>' : '') + '</g></g>'; }).join(''));
  };
  var MADEN = [null, ['#ffd0a0', '#e0905a', '#a9552c', '#e0905a'], ['#ffffff', '#cfd9ee', '#8796bd', '#cfd9ee'], ['#fff6b0', '#ffd02e', '#f0920f', '#ffc62e']]; // 1 tunç, 2 gümüş, 3 altın
  function kupaSvg(ad, var_) { // boyalı altın kupa; kazanılmamışsa sade gölge
    var r = RAKIP[ad].renk, g = 'gk' + ad, govde = 'M-29-46H29C29-14 20 5 8 10V22H20V36H-20V22H-8V10C-20 5-29-14-29-46Z', kulp = 'M-29-38H-43C-43-16-34-6-22-5M29-38H43C43-16 34-6 22-5', s;
    if (!var_) return svg('-54 -56 108 104', '<path d="' + kulp + '" stroke="' + INK + '" stroke-width="9" opacity=".5"/><path d="' + govde + '" fill="#5d3f86" stroke="' + INK + '" stroke-width="8" opacity=".55"/><path transform="translate(0 -22) scale(.4)" d="' + YIL + '" fill="#fff" stroke="#fff" stroke-width="8" opacity=".4"/>');
    var m = MADEN[kis(var_ | 0, 1, 3)]; s = '<defs><linearGradient id="' + g + '"><stop offset="0" stop-color="' + m[0] + '"/><stop offset=".35" stop-color="' + m[1] + '"/><stop offset="1" stop-color="' + m[2] + '"/></linearGradient></defs>';
    s += '<g transform="translate(0 3)"><path d="' + kulp + '" stroke="' + INK + '" stroke-width="20"/><path d="' + govde + '" fill="' + INK + '" stroke="' + INK + '" stroke-width="13"/></g><path d="' + kulp + '" stroke="' + INK + '" stroke-width="19"/><path d="' + kulp + '" stroke="' + m[3] + '" stroke-width="8"/><path d="' + govde + '" fill="url(#' + g + ')" stroke="' + INK + '" stroke-width="6.5"/>';
    s += '<path d="M-20 29H20" stroke="' + r[0] + '" stroke-width="8"/><path d="M-20-39C-20-24-17-12-12-4" stroke="#fffbe0" stroke-width="5.5"/><circle cy="-24" r="17" fill="' + INK + '"/><circle cy="-24" r="13.5" fill="' + r[0] + '"/>';
    return svg('-54 -56 108 104', s) + '<img src="resim/giris_yuz_' + ad + '.webp" alt="" draggable="false">';
  }
  var RAF = svg('0 0 300 46', '<path d="M8 12H292V26H8Z" transform="translate(0 7)" fill="' + INK + '" stroke="' + INK + '" stroke-width="13"/><path d="M42 26V38M258 26V38" stroke="' + INK + '" stroke-width="24"/><path d="M42 26V37M258 26V37" stroke="#b8672c" stroke-width="12"/><path d="M8 12H292V26H8Z" fill="#d98a42" stroke="' + INK + '" stroke-width="12"/><path d="M8 12H292V26H8Z" fill="#d98a42" stroke="#d98a42" stroke-width="2"/><path d="M8 10H292" stroke="#ffc680" stroke-width="5"/><path d="M30 20H96M130 23H190M214 19H268" stroke="#b8672c" stroke-width="3"/>');

  /* ---------- sayfa ---------- */
  var kok, el = {}, med = {}, H = 0, G = 0, O = {}, kuruldu = false, acik = false, rakip = 'penguen', mesgul = false, son = 0;
  function yap(ad, sinif, ana, ic) { var d = document.createElement('div'); d.className = sinif || ''; if (ic) d.innerHTML = ic; (ana || kok).appendChild(d); if (ad) el[ad] = d; return d; }
  function oynat(d, K, sure, ek) { return d && d.animate ? d.animate(K, Object.assign({ duration: sure, easing: 'ease-out' }, ek || {})) : null; }
  function hopla(d, g) { oynat(d, [{ transform: 'none' }, { transform: 'scale(' + (1 + g) + ',' + (1 - g) + ')', offset: .18 }, { transform: 'translateY(' + -g * 110 + '%) scale(' + (1 - g * .5) + ',' + (1 + g) + ')', offset: .46 }, { transform: 'scale(' + (1 + g * .6) + ',' + (1 - g * .6) + ')', offset: .76 }, { transform: 'none' }], 460); }
  function dugme(ana, sinif, ic, etiket, is) {
    var d = document.createElement('button'), id = null, t0 = 0; d.type = 'button'; d.className = 'gd ' + sinif; d.setAttribute('aria-label', etiket); d.innerHTML = '<i>' + ic + '</i>'; ana.appendChild(d);
    var birak = function () { id = null; d.classList.remove('bas'); }, calis = function () { var t = performance.now(); if (!acik || t - t0 < 260) return; t0 = t; yay('dugme', { ad: etiket }); dene(etiket, is); };
    d.addEventListener('pointerdown', function (e) { e.stopPropagation(); if (id !== null) return; id = e.pointerId; try { d.setPointerCapture(id); } catch (x) { } d.classList.add('bas'); });
    d.addEventListener('pointerup', function (e) { if (e.pointerId !== id) return; birak(); var k = d.getBoundingClientRect(), p = 26; if (e.clientX > k.left - p && e.clientX < k.right + p && e.clientY > k.top - p && e.clientY < k.bottom + p) calis(); });
    ['pointercancel', 'lostpointercapture'].forEach(function (a) { d.addEventListener(a, function (e) { if (e.pointerId === id) birak(); }); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) calis(); } }); return d;
  }
  var SATIR = [['FEZA FUTBOL'], ['FEZA', 'FUTBOL']], RENK = 'kirmizi turuncu sari yesil deniz mavi mor pembe sari yesil'.split(' '), kurulu = -1;
  var gen = function (s) { var t = 0; for (var i = 0; i < s.length; i++) t += (s[i] === ' ' ? 26 : HARF[s[i]][0]) + 3; return (t + 16) / 100; };
  function baslikKur(j) {
    if (j === kurulu) return; kurulu = j; el.baslik.innerHTML = ''; var n = 0;
    SATIR[j].forEach(function (s) {
      var d = yap(null, 'gst', el.baslik), top = gen(s) * 100, x = 8; d.style.width = top / 100 + 'em';
      s.split('').forEach(function (h) {
        var g = h === ' ' ? 26 : HARF[h][0]; if (h !== ' ') {
          var o = (x + g / 2) / top * 2 - 1, q = yap(null, 'ghf' + (h === 'O' ? ' o' : ''), d, harfCiz(h, RENK[n])); q.style.width = (g + 20) / 100 + 'em'; q.style.left = (x - 10) / 100 + 'em';
          q.style.setProperty('--y', (o * o * (j ? .07 : .10)).toFixed(3) + 'em'); q.style.setProperty('--a', (o * 6 + (n % 2 ? 2 : -2)).toFixed(1) + 'deg'); q.style.setProperty('--g', (n * .05).toFixed(2) + 's'); n++;
        } x += g + 3;
      });
    });
  }
  /* kadraj: Feza'nın ayağı ekranın neresinde (fy), boyu ekranın kaçta kaçı (fh) */
  function olc() {
    G = innerWidth; H = innerHeight; var k = G / H, kisa = H < 560 && k > 1.2, yatay = k > 1.02; O = { kisa: kisa, yatay: yatay };
    O.fh = kisa ? .42 : yatay ? .385 : .275; O.fy = kisa ? .885 : yatay ? .70 : .622; O.kay = kisa ? .055 : 0; O.genis = kisa ? .86 : yatay ? kis(k / 1.333, .8, 1.3) : .76; O.arka = kisa ? 1.12 : yatay ? O.genis : .8; O.geri = yatay ? 0 : -.7;
    var b = kisa ? kis(H / 620, .55, 1) : Math.min(yatay ? H / 1024 : H / 1194, G / (yatay ? 1240 : 800)), st = kok.style;
    var j = yatay ? 0 : 1, en = Math.min(G * .92, yatay ? 1010 * b : 9999), boy = kisa ? H * .155 : yatay ? H * .2 : H * .1, fs = Math.min(en / Math.max.apply(0, SATIR[j].map(gen)), boy);
    baslikKur(j); el.baslik.style.fontSize = fs.toFixed(1) + 'px'; F.harf = 0; st.setProperty('--b', b.toFixed(3)); kok.dataset.duzen = kisa ? 'kisa' : yatay ? 'yatay' : 'dikey';
  }
  function rafKur(yeni) {
    var v = KAYIT.oku(); el.kupalar.innerHTML = ''; SIRA.forEach(function (a) { var n = yildizSay(a), k = dugme(el.kupalar, 'gkupa' + (n ? ' var' : '') + (n > 2 ? ' altin' : ''), kupaSvg(a, n), 'kupa ' + RAKIP[a].ad, function () { hopla(k.firstChild, .16); if (n) { parla(k); oyna('feza', sevinc()); } else rakipSec(a); }); if (yeni === a) { oynat(k, [{ transform: 'translateY(-300%) scale(1.6)' }, { transform: 'none' }], 800, { easing: 'cubic-bezier(.34,1.45,.5,1)', delay: 500, fill: 'backwards' }); } });
    topGoster();
  }
  /* madalyonlardaki yıldızlar; gördüğünden fazlaysa yenisi yuvasına uçup parlar */
  var gorulen = null; function yildizGoster() {
    var once = gorulen; gorulen = {}; SIRA.forEach(function (a) {
      var n = gorulen[a] = yildizSay(a), y = med[a].querySelector('.gyl'); y.innerHTML = YILDIZ3(n); med[a].classList.toggle('altin', n > 2); med[a].setAttribute('aria-label', RAKIP[a].ad + ', ' + n + ' yıldız');
      if (once && n > once[a]) { var g = y.querySelector('.y' + n); oynat(g, [{ transform: 'translateY(-190px) scale(3.4) rotate(-200deg)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: 'scale(.8)', offset: .74 }, { transform: 'scale(1.35)', offset: .86 }, { transform: 'none' }], 900, { delay: 650, fill: 'backwards', easing: 'ease-in' }); setTimeout(function () { if (acik) { parla(med[a]); hopla(med[a].firstChild, .1); } }, 1330); }
    });
  }
  function topGoster() { var v = KAYIT.oku(); el.topDg.firstChild.innerHTML = '<span class="gtop">' + topSvg(v.top) + '</span><span class="gnokta">' + (v.acik.length > 1 ? v.acik.map(function (a) { return '<b class="' + (a === v.top ? 'on' : '') + '"></b>'; }).join('') : '') + '</span>'; }
  function parla(d) { var k = d.getBoundingClientRect(); yildizSac(k.left + k.width / 2, k.top + k.height / 2, 7, k.width * .9); }
  function yildizSac(x, y, n, uzak) { // küçük yıldızlar: her dokunuşun karşılığı
    for (var i = 0; i < n; i++) (function (i) { var d = yap(null, 'gyz', el.sus, svg('-50 -50 100 100', '<path d="' + YIL + '" fill="' + ['#ffd52e', '#ff8bc4', '#7fe3ff'][i % 3] + '" stroke="' + INK + '" stroke-width="12"/>')), a = i / n * 6.283 + Math.random() * .6, m = uzak * (.6 + Math.random() * .5); d.style.left = x + 'px'; d.style.top = y + 'px';
      var A = oynat(d, [{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) translate(' + Math.cos(a) * m + 'px,' + Math.sin(a) * m + 'px) scale(1) rotate(120deg)', opacity: 1, offset: .6 }, { transform: 'translate(-50%,-50%) translate(' + Math.cos(a) * m * 1.1 + 'px,' + (Math.sin(a) * m * 1.1 + uzak * .3) + 'px) scale(0) rotate(200deg)', opacity: 1 }], 620); if (A) A.onfinish = function () { d.remove(); }; else d.remove(); })(i);
  }
  function kur() {
    kok = document.createElement('div'); kok.id = 'giris'; document.body.appendChild(kok); rakip = Q.get('rakip') || KAYIT.oku().rakip; if (!RAKIP[rakip]) rakip = 'penguen';
    yap('isik', 'gisik'); yap('baslik', 'gbaslik'); el.baslik.setAttribute('role', 'heading'); el.baslik.setAttribute('aria-label', 'Feza Futbol'); yap('alt', 'galt'); yap('mad', 'gmad', el.alt);
    SIRA.forEach(function (a) { med[a] = dugme(el.mad, 'gm', madalyon(a), RAKIP[a].ad, function () { rakipSec(a); }); });
    el.oynat = dugme(el.alt, 'goynat', oynatSvg(), 'Oyna', basla); yap('raf', 'graf', el.alt); yap('dolap', 'gdolap', el.raf); yap('kupalar', 'gkupalar', el.dolap); yap(null, 'gtahta', el.dolap, RAF);
    el.topDg = dugme(el.raf, 'gtopdg', '', 'Top seç', topSec); yap('sus', 'gsus'); yap('silme', 'gsilme', null, topSvg('yildiz'));
    kok.addEventListener('pointerdown', function (e) { if (acik && !mesgul) dene('dokun', function () { sahneDokun(e.clientX, e.clientY); }); });
    addEventListener('resize', olc); addEventListener('orientationchange', function () { setTimeout(olc, 300); }); addEventListener('keydown', function (e) { if (acik && !mesgul && (e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); basla(); } });
    olc(); rafKur(); yildizGoster(); secGoster(); kuruldu = true;
  }
  function secGoster() { SIRA.forEach(function (a) { med[a].classList.toggle('sec', a === rakip); med[a].setAttribute('aria-pressed', a === rakip); }); }

  /* top silmesi: dev top yuvarlanıp ekranı kapar, arkada iş biter, top öbür yandan çıkar */
  async function silme(is) {
    var d = el.silme, c = 1.18 * Math.hypot(G, H), y = 'translate(-50%,-50%) translateX(', s = function (x, a) { return y + x + 'px) rotate(' + a + 'deg)'; }, u = (c * 1.13 + G) / 2 + 20; d.style.width = d.style.height = c * 1.13 + 'px'; d.style.visibility = 'visible'; mesgul = true;
    var a = oynat(d, [{ transform: s(-u, -70) }, { transform: s(0, 0) }], 210, { easing: 'cubic-bezier(.3,.2,.5,1)', fill: 'both' }); if (a) await a.finished.catch(function () { });
    var don = oynat(d, [{ transform: s(0, 0) }, { transform: s(0, 360) }], 1400, { easing: 'linear', iterations: 99, fill: 'both' }); try { await is(); } catch (e) { hata('silme', e); }
    if (don) don.cancel(); a = oynat(d, [{ transform: s(0, 0) }, { transform: s(u, 70) }], 230, { easing: 'cubic-bezier(.5,0,.8,.7)', fill: 'both' }); if (a) await a.finished.catch(function () { }); d.style.visibility = 'hidden'; mesgul = false;
  }
  var istenen = null;
  async function rakipSec(ad) {
    hopla(med[ad].firstChild, .12); if (ad === rakip) { rakipSelam(); parla(med[ad]); return; } if (mesgul) { istenen = ad; return; }
    rakip = ad; KAYIT.yaz({ rakip: ad }); secGoster(); yay('rakip', ad);
    await silme(async function () { await yerKur(ad); }); rakipSelam(); if (istenen && istenen !== rakip) { ad = istenen; istenen = null; rakipSec(ad); } istenen = null;
  }
  function topSec() { var v = KAYIT.oku(), i = v.acik.indexOf(v.top), y = v.acik[(i + 1) % v.acik.length], degisti = y !== v.top; KAYIT.yaz({ top: y }); topGoster(); hopla(el.topDg.firstChild, .16); parla(el.topDg); if (degisti) yay('topSec', y); topYenile(); F.topHop = 1; oyna('feza', 'selam'); }
  /* top çekilince saha boş görünmesin: ilk oyuncu kadraja girene dek (en çok .6 sn) bekle */
  function gorununce() { var b = performance.now(); return new Promise(function (t) { (function f() { var g = performance.now() - b, var_ = false; if (g > 170) dene('gorununce', function () { var K = (MV.ctx || SAHNE).kamera; MAC.oy.forEach(function (p) { if (p.takim !== 1 && p.k && p.k.grup.visible) { v3.copy(p.k.grup.position); v3.y += .8; v3.project(K); if (Math.abs(v3.x) < .86 && Math.abs(v3.y) < .95 && v3.z < 1) var_ = true; } }); }); if (var_ || g > 600) t(); else setTimeout(f, 30); })(); }); }
  async function basla() {
    if (!acik || mesgul) return; hopla(el.oynat.firstChild, .1); parla(el.oynat); oyna('feza', sevinc()); // yazı, karakterler ve sahne topun arkasında birlikte değişir
    await silme(async function () { dene('basla', function () { OYUN.basla(rakip); }); if (acik && W.FUTBOL && FUTBOL.durumu !== 'baslik') kapat(); await gorununce(); });
  }

  /* ---------- 3B sahne ---------- */
  var F = { grup: null, kadro: {}, rak: {}, t: 0, top: null, topHop: 0, tepki: 0 }, v3 = null, v3b = null;
  /* yer: [x, z, yön] metre; Feza ortada, kamera +z tarafında */
  var KADRO = { feza: [0, 0, 0, 5], piril: [-1.5, -.8, .22, 7], bilbo: [1.6, -1.35, -.2, 1], baba: [-3.25, -3.6, .28, 4], hala: [3.05, -3.3, -.28, 8] }, RYER = [[-1.4, -5, .2], [1.4, -5, -.2], [0, -6.2, PI / 2]];
  var BOY = { feza: 1.6, piril: 1.35, bilbo: 1.55, baba: 2.15, hala: 1.95, ayi: 1.55, penguen: 1.4, tavsan: 1.45 };
  function sevinc() { F.sev = ((F.sev || 0) % 8) + 1; return 'sevin' + F.sev; }
  function oyuncuKur(tip, takim, y, ek, gizli) { var k = KARAKTER.olustur(tip, takim, ek), a = { k: k, tip: tip, x: y[0], z: y[1], yon: y[2], ozel: 0, ad: '', bekle: 2 + Math.random() * 4 }; if (gizli) k.grup.visible = false; F.grup.add(k.grup); k.grup.rotation.y = a.yon; return a; }
  async function kadroKur() {
    if (F.grup || !W.KARAKTER || !W.THREE || !(MV.ctx || W.SAHNE)) return; F.grup = new THREE.Group(); F.grup.name = 'giris'; F.grup.visible = acik; (MV.ctx || SAHNE).sahne.add(F.grup); v3 = new THREE.Vector3(); v3b = new THREE.Vector3();
    var L = Object.keys(KADRO); try { await KARAKTER.yukle(L.concat([rakip])); } catch (e) { hata('yukle', e); }
    L.forEach(function (t) { dene('kur ' + t, function () { F.kadro[t] = oyuncuKur(t, 'biz', KADRO[t], { no: KADRO[t][3], kaleci: t === 'bilbo' }); }); }); topYenile();
  }
  async function rakipKur(ad) { // gizli ve tek tek kurulur; yalnız seçili olan yerKur'da açılır
    if (!F.grup || F.rak[ad]) return; var L = []; for (var i = 0; i < RYER.length; i++) { if (MV.nefes) await MV.nefes(0); dene('kur ' + ad, function () { L.push(oyuncuKur(ad, ad, RYER[i], { no: [9, 6, 3][i] }, true)); }); } F.rak[ad] = L;
  }
  var isinan = {}; function rakipHazir(ad) { // kur + ekran kartında ısıt: silme kalkınca takılma ve siyah kare olmasın
    return isinan[ad] || (isinan[ad] = (async function () { await KARAKTER.yukle([ad]); await rakipKur(ad); var L = F.rak[ad] || []; for (var i = 0; i < L.length; i++) { if (MV.isitParca) await MV.isitParca(L[i].k.grup); } })().catch(function (e) { hata('rakip hazırlık', e); }));
  }
  var onden = 0; async function ondenHazirla() { if (onden++ || !W.KARAKTER || !F.grup) return; for (var i = 0; i < 3; i++) { if (MV.nefes) await MV.nefes(0); await rakipHazir(SIRA[i]); } }
  async function yerKur(ad) {
    if (W.SAHA && SAHA.tema) try { await SAHA.tema(RAKIP[ad].yer); } catch (e) { hata('tema', e); }
    if (W.KARAKTER) { try { await KARAKTER.yukle([ad]); } catch (e) { hata('yukle', e); } await rakipHazir(ad); } for (var a in F.rak) F.rak[a].forEach(function (r) { r.k.grup.visible = a === ad; }); golgeler();
  }
  function topYenile() {
    if (!F.grup) return; var tur = KAYIT.oku().top; if (F.top) { F.grup.remove(F.top); F.top = null; }
    dene('top', function () { F.top = W.EFEKT && EFEKT.topYap ? EFEKT.topYap(tur) : yedekTop(tur); F.grup.add(F.top); }); golgeler();
  }
  function yedekTop(tur) { var g = new THREE.SphereGeometry(.3, 24, 16), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: TR[tur].ac[1] })); return m; }
  function oyna(tip, ad, veri) { var a = F.kadro[tip]; if (a) oyna2(a, ad, veri); }
  function oyna2(a, ad, veri) { dene('anim ' + ad, function () { var s = a.k.sure ? a.k.sure(ad) : 1.2; a.k.anim(ad, veri || {}); a.ad = ad; a.ozel = kis(s || 1.2, .6, 2.6); if (a.k.duygu) a.k.duygu('mutlu'); }); }
  function rakipSelam() { (F.rak[rakip] || []).forEach(function (a, i) { oyna2(a, i === 1 ? 'sevin_' + rakip : 'selam'); }); }
  function dongu(a, ad, veri) { if (a.ad !== ad) { a.ad = ad; if (ad === 'sektir') F.sekT = 0; a.k.anim(ad, veri || {}); } }
  function sahneDokun(x, y) {
    var en = null, eu = 1e9; if (F.grup) { var hepsi = Object.keys(F.kadro).map(function (t) { return F.kadro[t]; }).concat(F.rak[rakip] || []); hepsi.forEach(function (a) { v3.copy(a.k.grup.position); v3.y += (BOY[a.tip] || 1.5) * .5; F.grup.localToWorld(v3); ekran(v3); var r = (BOY[a.tip] || 1.5) * F.pxm * (a.z < -3 ? .55 : .8) * .62, d = Math.hypot((x - v3.x) * 1.35, y - v3.y) / r; if (d < 1.05 && d < eu) { eu = d; en = a; } }); }
    yildizSac(x, y, en ? 6 : 4, en ? 90 : 46); if (!en) { F.bak = 1.2; F.bx = x; F.by = y; return; }
    if (en.tip === 'feza') oyna2(en, sevinc()); else if (en.tip === 'piril') oyna2(en, (F.pi ^= 1) ? 'suzul' : 'sevin3'); else if (en.tip === 'bilbo') oyna2(en, (F.bi ^= 1) ? 'sevin5' : 'sevin8'); else if (RAKIP[en.tip]) oyna2(en, 'sevin_' + en.tip); else oyna2(en, en.tip === 'baba' ? 'sevin5' : 'sevin6');
    yay('sevincDokun', { n: F.sev || 1, giris: true, kim: en.tip });
  }
  function ekran(v) { v.project((MV.ctx || SAHNE).kamera); v.x = (v.x + 1) / 2 * G; v.y = (1 - v.y) / 2 * H; return v; }
  function sahneAdim(dt) {
    if (!F.grup) return; if (!F.harf) { F.harf = 1; harfOlc(); } F.grup.visible = acik; F.t += dt; F.sekT = (F.sekT || 0) + dt; var t = F.t, fz = F.kadro.feza, a, k, i;
    /* top: Feza sektirir; özel hareket yaparken top yukarı kaçar, sonra geri gelir */
    if (F.top) {
      var ok = false; if (W.HAREKET && HAREKET.sektirTop && fz) { HAREKET.sektirTop(F.sekT, v3b); ok = isFinite(v3b.x + v3b.y + v3b.z); } if (!ok) { var p = t / .62 % 1; v3b.set(Math.sin(t * .8) * .06, .55 + 1.15 * 4 * p * (1 - p) * .75, .46); }
      F.tepki += ((fz && fz.ozel > 0 ? 1 : 0) - F.tepki) * (1 - Math.exp(-7 * dt)); if (F.topHop > 0) F.topHop = Math.max(0, F.topHop - dt / .9);
      v3b.y += F.tepki * (2.05 + Math.sin(t * 5) * .12 - v3b.y) + Math.sin((1 - F.topHop) * PI) * (F.topHop > 0 ? .5 : 0); v3b.x += F.tepki * (.75 - v3b.x); if (F.pxm) { var tavan = Math.max(1.72, ((O.fy * H - yaziAlti(G * (.5 + O.kay), 40)) / F.pxm) - .22), bas = tavan - .3; if (v3b.y > bas) v3b.y = bas + .3 * (1 - Math.exp(-(v3b.y - bas) / .3)); }
      F.top.scale.setScalar(.68); F.top.position.copy(v3b); F.top.rotation.x += dt * 5; F.top.rotation.z += dt * 1.3;
    }
    for (var ad in F.kadro) {
      a = F.kadro[ad]; k = a.k; k.grup.position.set(a.x * (ad === 'feza' ? 1 : O.kisa && a.z < -2 ? 1 : O.genis || 1), 0, a.z + (ad === 'feza' ? 0 : O.geri || 0)); if (a.ozel > 0) { a.ozel -= dt; if (a.ozel <= 0) a.ad = ''; }
      if (a.ozel <= 0) { dongu(a, ad === 'feza' ? 'sektir' : 'dur'); if (ad !== 'feza' && (a.bekle -= dt) < 0) { a.bekle = 4.5 + Math.random() * 5; oyna2(a, { piril: ['selam', 'zipla', 'alkis'], bilbo: ['alkis', 'selam'], baba: ['selam', 'isin'], hala: ['selam', 'zipla'] }[ad][Math.floor(t) % 2]); } }
      if (k.bakis) { if (F.bak > 0 && F.dn) k.bakis(F.dn.x, F.dn.y, F.dn.z); else if (ad !== 'feza' && Math.sin(t * .7 + a.x * 2) > .25 && F.top) k.bakis(F.grup.position.x + v3b.x, v3b.y, F.grup.position.z + v3b.z + .6); else k.bakis(null); }
      adimla(a, dt, 0, 0);
    }
    if (F.bak > 0) F.bak -= dt;
    var L = F.rak[rakip]; if (L) for (i = 0; i < L.length; i++) {
      a = L[i]; k = a.k; if (a.ozel > 0) { a.ozel -= dt; if (a.ozel <= 0) a.ad = ''; } var hx = 0;
      if (i < 2) { k.grup.position.set(a.x * (O.arka || 1), 0, a.z); if (a.ozel <= 0) { dongu(a, 'isin'); if ((a.bekle -= dt) < 0) { a.bekle = 3 + Math.random() * 4; oyna2(a, i ? 'zipla' : 'selam'); } } }
      else { var uc = 4.6 * (O.genis || 1); a.y = a.y || 1; if (a.ozel <= 0) { hx = a.y * 2.6; a.x += hx * dt; if (a.x > uc) a.y = -1; if (a.x < -uc) a.y = 1; dongu(a, 'kos', { hiz: 2.6 }); a.yon += (a.y * PI / 2 * .8 - a.yon) * (1 - Math.exp(-6 * dt)); } else a.yon += (0 - a.yon) * (1 - Math.exp(-8 * dt)); k.grup.position.set(a.x, 0, a.z); k.grup.rotation.y = a.yon; }
      adimla(a, dt, hx, 0);
    }
  }
  /* yazının altı: başın geldiği yerdeki harflerin alt kenarı (px); olc() yeniler */
  var HK = []; function harfOlc() { HK = [].map.call(el.baslik.querySelectorAll('.ghf'), function (h) { var k = h.getBoundingClientRect(); return [k.left, k.right, k.top + k.height * .9]; }); }
  function yaziAlti(x, r) { var y = 0; for (var i = 0; i < HK.length; i++) if (HK[i][1] > x - r && HK[i][0] < x + r && HK[i][2] > y) y = HK[i][2]; return y; }
  /* zıplayanın yüzü yazının arkasına girmesin: sıçrama, baş yazıya değmeyecek kadar alçalır (ayak yere batmaz) */
  function yuzAcik(a) {
    var k = a.k, g = k.grup, e = k.kalip && k.kalip.eKafa; if (!e || !k.hazir || !k.kafaKonum) return 0; var K = (MV.ctx || SAHNE).kamera, r = e.r.y * k.olcek, bx, by, px;
    k.kafaKonum(v3); px = H / (2 * Math.tan(K.fov * PI / 360) * v3.distanceTo(K.position)); ekran(v3); bx = v3.x; by = v3.y - r * .85 * px; var fazla = yaziAlti(bx, r * px * .9) + 6 - by; a.alin = r * px * .4; if (fazla <= 0) return -fazla;
    k.ayakKonum('L', v3); var y = v3.y; k.ayakKonum('R', v3); y = Math.max(0, Math.min(y, v3.y) - .06); g.position.y -= Math.min(y, fazla / px); return Math.min(0, y * px - fazla);
  }
  function adimla(a, dt, hx, hz) { if (!a.k.guncelle) return; try { a.k.guncelle(dt, hx, hz); a.pay = yuzAcik(a); } catch (e) { if (!a.hatali) { a.hatali = 1; hata('guncelle ' + a.tip, e); } } }
  /* kamera: Feza'nın ayağı fy'de, boyu fh kadar; hafif salınır */
  function kameraAdim(dt) {
    var K = (MV.ctx || W.SAHNE || {}).kamera; if (!K || !F.grup) return; var ta = Math.tan(K.fov * PI / 360), boy = 1.6 / O.fh, d = boy / (2 * ta), y = (O.fy - .5) * boy, h = 1.25, s = Math.sin(F.t * .32) * .16; F.pxm = H / boy; var P = F.grup.position;
    F.giris = Math.min(1, (F.giris || 0) + dt / 1.1); var g = 1 - yum(F.giris); var kx = -O.kay * G / F.pxm; K.position.set(P.x + kx + s, h + g * .7, P.z + d + g * 2.2); K.up.set(0, 1, 0); K.lookAt(P.x + kx + s * .35, y, P.z); if (K.updateMatrixWorld) K.updateMatrixWorld();
    if (F.bak > 0) { F.dn = F.dn || new THREE.Vector3(); F.dn.set(F.bx / G * 2 - 1, 1 - F.by / H * 2, .5).unproject(K).sub(K.position).normalize().multiplyScalar(d * .7).add(K.position); }
  }

  /* yerdeki yumuşak gölgeler (efekt.js çizer): yalnız giriş açıkken */
  function golgeler() {
    var E = W.EFEKT, L = E && E.golgeEk; if (!L) return; for (var i = L.length - 1; i >= 0; i--) if (L[i].giris) L.splice(i, 1); if (!acik || !F.grup) return;
    var koy = function (a) { L.push({ grup: a.k.grup, r: (BOY[a.tip] || 1.5) * .29, giris: 1 }); }; Object.keys(F.kadro).forEach(function (t) { koy(F.kadro[t]); }); (F.rak[rakip] || []).forEach(koy); if (F.top) L.push({ grup: F.top, r: .2, giris: 1 });
  }
  function digerleri(gor) { dene('oyuncular', function () { if (W.MAC && MAC.oy) MAC.oy.forEach(function (p) { if (p.k && p.k.grup) p.k.grup.visible = gor; }); if (W.TOP && TOP.mesh) TOP.mesh.visible = gor; }); }
  function ac() {
    if (!kuruldu) kur(); if (acik) return; acik = true; F.giris = 0; kok.classList.add('acik'); olc(); if (F.grup) F.grup.visible = true; dene('kamera', function () { W.KAMERA && KAMERA.giris && KAMERA.giris(true); });
    digerleri(false); var yeni = GIRIS.yeniKupa; GIRIS.yeniKupa = null; rafKur(yeni); yildizGoster(); topYenile(); yay('girisAcildi', {});
  }
  function kapat() { if (!acik) return; acik = false; kok.classList.remove('acik'); if (F.grup) F.grup.visible = false; golgeler(); digerleri(true); dene('kamera', function () { W.KAMERA && KAMERA.giris && KAMERA.giris(false); }); }
  var GIRIS = W.GIRIS = { ac: ac, kapat: kapat, topSvg: topSvg, kupaSvg: kupaSvg, yildizla: function () { rafKur(); yildizGoster(); }, kadraj: O, sec: rakipSec, F: F, get acik() { return acik; }, get rakip() { return rakip; }, yeniKupa: null,
    async kur3b() { await kadroKur(); await yerKur(rakip); }, adim: function (dt) { if (!acik) return; dene('sahne', function () { sahneAdim(dt); }); dene('kam', function () { kameraAdim(dt); }); } };
  dinle('durum', function (d) { d = d && d.d || d; if (d === 'baslik') ac(); else kapat(); });
  dinle('acildi', function () { if (acik) setTimeout(ondenHazirla, 1200); });
  dinle('kupa', function (v) { if (v && v.yeniKupa) GIRIS.yeniKupa = v.rakip; });
  if (W.FUTBOL && FUTBOL.sistem) FUTBOL.sistem('giris', { sira: 65, kur: async function () { kur(); await kadroKur(); await yerKur(rakip); if (!Q.has('atla') && (!FUTBOL.durumu || FUTBOL.durumu === 'baslik')) ac(); }, herKare: function (dt) { GIRIS.adim(dt); } });
})();
