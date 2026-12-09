// Feza Futbol — ARAYUZ: giriş ekranı, HUD, PAS/ŞUT düğmeleri, joystick görünümü, gol/devre/mola/kupa perdeleri.
// Okuma gerektiren yazı yok: her şey resim, simge, renk. DOM'u kendisi kurar (index.html'de kapsayıcı gerekmez).
(function () {
  'use strict';
  var W = window, D = document;
  var OUT = '#2a2140';
  var RAKIPLER = [
    { id: 'ayi', ad: 'Ayılar', zorluk: 'Alıştırma maçı, kaybetme yok', a: '#b0703f', b: '#f6e1bf' },
    { id: 'penguen', ad: 'Penguenler', zorluk: 'Normal maç', a: '#33406b', b: '#e8f4ff' },
    { id: 'tavsan', ad: 'Tavşanlar', zorluk: 'Zor maç', a: '#ff86b4', b: '#fff1f7' }
  ];
  var DEVAM_DURUM = { oyun: 1, gol: 1, altin: 1, tanitim: 1 };

  // ---------- durum ----------
  var S = {
    durum: 'baslik', rakip: 'penguen', skor: [0, 0], kalan: 120, devreSure: 120, devre: 1,
    sahip: null, yildiz: 0, yildizHazir: false, sutGuc: 0, sutBasT: 0, sesAcik: true,
    pasBas: false, sutBas: false, molaAcik: false
  };
  try {
    var kay = localStorage.getItem('ff-rakip-secimi');
    // Önceki sürüm ilk açılışta Ayı'yı kendiliğinden kaydederdi. Eski Tavşan tercihi bilinçliydi.
    if (!kay && localStorage.getItem('ff-rakip') === 'tavsan') kay = 'tavsan';
    if (kay === 'ayi' || kay === 'penguen' || kay === 'tavsan') S.rakip = kay;
    if (localStorage.getItem('ff-ses') === '0') S.sesAcik = false;
  } catch (e) {}
  var URLP = String(location.search || '');
  var mR = URLP.match(/[?&]rakip=(ayi|penguen|tavsan)/);
  if (mR) S.rakip = mR[1];
  if (/[?&]sessiz/.test(URLP)) S.sesAcik = false;

  // ---------- küçük yardımcılar ----------
  function el(etiket, sinif, html, ebeveyn) {
    var e = D.createElement(etiket);
    if (sinif) e.className = sinif;
    if (html) e.innerHTML = html;
    if (ebeveyn) ebeveyn.appendChild(e);
    return e;
  }
  function guvenli(f) { try { return f(); } catch (e) { hata(e); } }
  function hata(e) {
    try { var b = W.FUTBOL && W.FUTBOL.bilgi && W.FUTBOL.bilgi(); if (b && b.hatalar) b.hatalar.push('arayuz: ' + (e && e.message || e)); } catch (_) {}
    if (W.console) console.warn('arayuz', e);
  }
  function yay(ad, veri) { try { if (W.OLAY && W.OLAY.emit) W.OLAY.emit(ad, veri); } catch (e) { hata(e); } }
  function yildizYol(cx, cy, R, r, n) {
    n = n || 5; var s = '';
    for (var i = 0; i < n * 2; i++) {
      var a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r : R;
      s += (i ? 'L' : 'M') + (cx + Math.cos(a) * q).toFixed(1) + ' ' + (cy + Math.sin(a) * q).toFixed(1);
    }
    return s + 'Z';
  }
  function patlamaYol(cx, cy, R, r, n) { return yildizYol(cx, cy, R, r, n); }

  // ---------- çizimler (SVG) ----------
  var SVG = {};
  // kafa golü rozeti: top kafaya değiyor (ucan: kafa yatay, arkasında hız çizgileri = uçan kafa)
  SVG.kafa = function (ucan) {
    var top = SVG.top().replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    var hx = ucan ? 70 : 60, hy = ucan ? 66 : 80, tx = ucan ? 27 : 60, ty = ucan ? 50 : 31;
    var sac = ucan ? '<path d="M' + (hx + 4) + ' ' + (hy - 27) + 'A27 27 0 0 1 ' + (hx + 4) + ' ' + (hy + 27) + 'Q' + (hx + 14) + ' ' + hy + ' ' + (hx + 4) + ' ' + (hy - 27) + 'Z" fill="#6b4226"/>'
                   : '<path d="M' + (hx - 27) + ' ' + (hy - 2) + 'A27 27 0 0 1 ' + (hx + 27) + ' ' + (hy - 2) + 'Q' + hx + ' ' + (hy - 14) + ' ' + (hx - 27) + ' ' + (hy - 2) + 'Z" fill="#6b4226"/>';
    var gx = ucan ? -9 : 0, gy = ucan ? 0 : 6;
    var yuz = '<circle cx="' + (hx - 9 + gx) + '" cy="' + (hy + gy - 2) + '" r="3.6" fill="' + OUT + '"/><circle cx="' + (hx + 7 + gx) + '" cy="' + (hy + gy - 2) + '" r="3.6" fill="' + OUT + '"/>' +
              '<path d="M' + (hx - 9 + gx) + ' ' + (hy + gy + 8) + 'Q' + (hx - 1 + gx) + ' ' + (hy + gy + 15) + ' ' + (hx + 7 + gx) + ' ' + (hy + gy + 8) + '" stroke="' + OUT + '" stroke-width="3.5" fill="none" stroke-linecap="round"/>';
    var hiz = ucan ? '<path d="M100 54H116M104 68H118M100 82H114" stroke="' + OUT + '" stroke-width="5" stroke-linecap="round"/>' : '';
    var vur = ucan ? '<path d="M44 30L50 36M42 70L49 64" stroke="#ff8a1f" stroke-width="5" stroke-linecap="round"/>'
                   : '<path d="M32 48L40 52M88 48L80 52" stroke="#ff8a1f" stroke-width="5" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="56" fill="#fff4c8" stroke="' + OUT + '" stroke-width="6"/>' + hiz +
      '<circle cx="' + hx + '" cy="' + hy + '" r="27" fill="#ffd2a6" stroke="' + OUT + '" stroke-width="5"/>' + sac + yuz + vur +
      '<g transform="translate(' + tx + ' ' + ty + ') scale(.42) translate(-50 -50)">' + top + '</g></svg>';
  };
  SVG.top = function () {
    var p = '';
    for (var i = 0; i < 5; i++) {
      var a = -Math.PI / 2 + i * 2 * Math.PI / 5;
      var x1 = 50 + Math.cos(a) * 15, y1 = 50 + Math.sin(a) * 15, x2 = 50 + Math.cos(a) * 34, y2 = 50 + Math.sin(a) * 34;
      p += '<path d="M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + 'L' + x2.toFixed(1) + ' ' + y2.toFixed(1) + '" stroke="' + OUT + '" stroke-width="4"/>';
      var x3 = 50 + Math.cos(a) * 46, y3 = 50 + Math.sin(a) * 46;
      p += '<circle cx="' + x3.toFixed(1) + '" cy="' + y3.toFixed(1) + '" r="10" fill="' + OUT + '"/>';
    }
    return '<svg viewBox="0 0 100 100" class="ff-top-svg"><defs><clipPath id="ffTopK' + (SVG._n = (SVG._n || 0) + 1) + '"><circle cx="50" cy="50" r="43"/></clipPath></defs>' +
      '<circle cx="50" cy="50" r="43" fill="#fff"/><g clip-path="url(#ffTopK' + SVG._n + ')">' + p +
      '<path d="' + yildizYol(50, 50, 17, 17, 5).replace(/L/g, 'L') + '" fill="' + OUT + '"/>' +
      '<ellipse cx="36" cy="30" rx="12" ry="7" fill="#fff" opacity=".55" transform="rotate(-30 36 30)"/></g>' +
      '<circle cx="50" cy="50" r="43" fill="none" stroke="' + OUT + '" stroke-width="6"/></svg>';
  };
  SVG.armaBiz = function () {
    return '<svg viewBox="0 0 100 100" class="ff-arma-svg">' +
      '<path d="M50 5 L89 17 Q92 62 50 95 Q8 62 11 17 Z" fill="#ff8a1f" stroke="' + OUT + '" stroke-width="6" stroke-linejoin="round"/>' +
      '<path d="M50 12 L83 22 Q84 60 50 87 Z" fill="#23408e"/>' +
      '<path d="' + yildizYol(50, 49, 28, 12) + '" fill="#ffd93b" stroke="' + OUT + '" stroke-width="5" stroke-linejoin="round"/>' +
      '<ellipse cx="30" cy="24" rx="9" ry="4" fill="#fff" opacity=".45" transform="rotate(-18 30 24)"/></svg>';
  };
  SVG.ayi = function () {
    var o = 'stroke="' + OUT + '" stroke-width="5"';
    return '<svg viewBox="0 0 100 100" class="ff-arma-svg">' +
      '<circle cx="22" cy="26" r="15" fill="#9a5b32" ' + o + '/><circle cx="22" cy="26" r="7" fill="#f3d3a8"/>' +
      '<circle cx="78" cy="26" r="15" fill="#9a5b32" ' + o + '/><circle cx="78" cy="26" r="7" fill="#f3d3a8"/>' +
      '<circle cx="50" cy="56" r="37" fill="#b0703f" ' + o + '/>' +
      '<ellipse cx="50" cy="71" rx="18" ry="14" fill="#f6e1bf" stroke="' + OUT + '" stroke-width="3"/>' +
      '<ellipse cx="50" cy="64" rx="7.5" ry="5.5" fill="' + OUT + '"/>' +
      '<path d="M50 69v5M43 76q7 5 14 0" stroke="' + OUT + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<circle cx="35" cy="50" r="5" fill="' + OUT + '"/><circle cx="65" cy="50" r="5" fill="' + OUT + '"/>' +
      '<circle cx="36.5" cy="48.5" r="1.8" fill="#fff"/><circle cx="66.5" cy="48.5" r="1.8" fill="#fff"/>' +
      '<ellipse cx="26" cy="64" rx="6" ry="4" fill="#ff8f8f" opacity=".55"/><ellipse cx="74" cy="64" rx="6" ry="4" fill="#ff8f8f" opacity=".55"/></svg>';
  };
  SVG.penguen = function () {
    return '<svg viewBox="0 0 100 100" class="ff-arma-svg">' +
      '<ellipse cx="50" cy="53" rx="39" ry="40" fill="#273152" stroke="' + OUT + '" stroke-width="5"/>' +
      '<path d="M50 38C38 22 16 34 21 58C25 80 43 89 50 89C57 89 75 80 79 58C84 34 62 22 50 38Z" fill="#fff"/>' +
      '<circle cx="37" cy="55" r="5" fill="' + OUT + '"/><circle cx="63" cy="55" r="5" fill="' + OUT + '"/>' +
      '<circle cx="38.5" cy="53.5" r="1.8" fill="#fff"/><circle cx="64.5" cy="53.5" r="1.8" fill="#fff"/>' +
      '<path d="M39 65Q50 59 61 65Q50 79 39 65Z" fill="#ffa02e" stroke="' + OUT + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<ellipse cx="27" cy="67" rx="5.5" ry="3.5" fill="#ff9fb4" opacity=".7"/><ellipse cx="73" cy="67" rx="5.5" ry="3.5" fill="#ff9fb4" opacity=".7"/>' +
      '<ellipse cx="36" cy="24" rx="9" ry="4" fill="#fff" opacity=".3" transform="rotate(-20 36 24)"/></svg>';
  };
  SVG.tavsan = function () {
    var o = 'stroke="' + OUT + '" stroke-width="5"';
    return '<svg viewBox="0 0 100 100" class="ff-arma-svg">' +
      '<g transform="rotate(-13 34 30)"><ellipse cx="34" cy="26" rx="11" ry="25" fill="#fff" ' + o + '/><ellipse cx="34" cy="28" rx="5" ry="17" fill="#ffa6c8"/></g>' +
      '<g transform="rotate(13 66 30)"><ellipse cx="66" cy="26" rx="11" ry="25" fill="#fff" ' + o + '/><ellipse cx="66" cy="28" rx="5" ry="17" fill="#ffa6c8"/></g>' +
      '<circle cx="50" cy="63" r="31" fill="#fff" ' + o + '/>' +
      '<circle cx="39" cy="59" r="5" fill="' + OUT + '"/><circle cx="61" cy="59" r="5" fill="' + OUT + '"/>' +
      '<circle cx="40.5" cy="57.5" r="1.8" fill="#fff"/><circle cx="62.5" cy="57.5" r="1.8" fill="#fff"/>' +
      '<path d="M45 68h10l-5 5z" fill="#ff6fa4" stroke="' + OUT + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M50 73v4M44 79q6 4 12 0" stroke="' + OUT + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="30" cy="72" rx="6" ry="4" fill="#ff9fc4" opacity=".7"/><ellipse cx="70" cy="72" rx="6" ry="4" fill="#ff9fc4" opacity=".7"/></svg>';
  };
  // rakip kartının arka planı: o takımın sahasının küçük resmi
  SVG.tema = function (id) {
    var s = '<svg viewBox="0 0 250 150" preserveAspectRatio="xMidYMax slice">';
    var o = 'stroke="' + OUT + '" stroke-width="3" stroke-linejoin="round"';
    if (id === 'ayi') {
      s += '<rect width="250" height="150" fill="#bfe6ff"/>' +
        '<path d="M0 70Q60 40 125 62T250 58V150H0Z" fill="#7cc35a"/>';
      [[30, 56, 26], [78, 46, 30], [176, 48, 30], [222, 58, 24]].forEach(function (t) {
        s += '<rect x="' + (t[0] - 4) + '" y="' + t[1] + '" width="8" height="22" fill="#8a5a33" ' + o + '/>' +
          '<circle cx="' + t[0] + '" cy="' + (t[1] - t[2] * 0.4) + '" r="' + t[2] + '" fill="#3f9a4a" ' + o + '/>';
      });
      s += '<rect y="96" width="250" height="54" fill="#9bd56f"/><path d="M0 96H250" stroke="#fff" stroke-width="4" opacity=".8"/>';
    } else if (id === 'penguen') {
      s += '<rect width="250" height="150" fill="#cfe9ff"/>' +
        '<path d="M0 72L40 40L80 70L130 30L180 68L215 44L250 66V150H0Z" fill="#fff" ' + o + '/>' +
        '<path d="M120 38L130 30L140 38L134 42L130 38L126 42Z" fill="#e3f1ff"/>' +
        '<rect y="96" width="250" height="54" fill="#a9dd8a"/><path d="M0 96Q30 88 60 96T120 96T180 96T250 94V100H0Z" fill="#fff"/>';
      [[30, 22], [70, 14], [196, 20], [228, 30], [100, 52], [160, 46]].forEach(function (p) { s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.5" fill="#fff"/>'; });
    } else {
      s += '<rect width="250" height="150" fill="#ffe7f1"/>' +
        '<path d="M0 66Q70 46 130 62T250 54V150H0Z" fill="#b98352"/>' +
        '<path d="M0 80H250M0 92H250" stroke="#9a6a40" stroke-width="3"/>';
      [20, 56, 92, 158, 194, 230].forEach(function (x, i) {
        var y = 62 + (i % 2) * 10;
        s += '<path d="M' + x + ' ' + y + 'l-6 -12h12z" fill="#ff8a1f" ' + o + '/>' +
          '<path d="M' + x + ' ' + (y - 12) + 'l-5 -9M' + x + ' ' + (y - 12) + 'l0 -11M' + x + ' ' + (y - 12) + 'l5 -9" stroke="#3faa4a" stroke-width="4" stroke-linecap="round"/>';
      });
      s += '<rect y="96" width="250" height="54" fill="#9bd56f"/><path d="M0 96H250" stroke="#fff" stroke-width="4" opacity=".8"/>';
    }
    return s + '</svg>';
  };
  SVG.el = function () {
    // işaret parmağı uzatılmış sevimli el (parmak ucu sol üstte ~ (30,8))
    return '<svg viewBox="0 0 100 120" width="90" height="108" style="width:90px;height:108px"><path d="M22 10Q22 2 30 2Q38 2 38 10V50Q42 44 49 46Q55 47 56 53Q60 48 67 50Q72 52 73 58Q78 55 84 58Q90 62 89 72V88Q89 112 64 114H48Q30 114 22 98L8 70Q4 62 10 58Q16 55 22 62Z" fill="#ffd9b8" stroke="' + OUT + '" stroke-width="6" stroke-linejoin="round"/>' +
      '<path d="M56 54V70M73 60V72" stroke="' + OUT + '" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M26 8Q30 5 34 8" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/>' +
      '<rect x="26" y="96" width="54" height="22" rx="8" fill="#ff8a1f" stroke="' + OUT + '" stroke-width="6"/></svg>';
  };
  SVG.arma = function (id) { return id === 'biz' ? SVG.armaBiz() : (SVG[id] || SVG.ayi)(); };
  SVG.oynat = function () { return '<svg viewBox="0 0 100 100"><path d="M34 20Q30 18 30 24V76Q30 82 35 80L80 54Q85 50 80 46Z" fill="#fff" stroke="' + OUT + '" stroke-width="7" stroke-linejoin="round"/></svg>'; };
  SVG.yeniden = function () { return '<svg viewBox="0 0 100 100"><path d="M74 36A28 28 0 1 0 78 62" fill="none" stroke="' + OUT + '" stroke-width="17" stroke-linecap="round"/><path d="M74 36A28 28 0 1 0 78 62" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="M60 16L84 34L58 44Z" fill="#fff" stroke="' + OUT + '" stroke-width="5" stroke-linejoin="round"/></svg>'; };
  SVG.ev = function () { return '<svg viewBox="0 0 100 100"><path d="M50 14L88 48H77V84H23V48H12Z" fill="#fff" stroke="' + OUT + '" stroke-width="7" stroke-linejoin="round"/><rect x="42" y="58" width="16" height="26" rx="3" fill="#ff8a1f" stroke="' + OUT + '" stroke-width="5"/></svg>'; };
  SVG.mola = function () { return '<svg viewBox="0 0 100 100"><rect x="26" y="20" width="17" height="60" rx="6" fill="#fff" stroke="' + OUT + '" stroke-width="6"/><rect x="57" y="20" width="17" height="60" rx="6" fill="#fff" stroke="' + OUT + '" stroke-width="6"/></svg>'; };
  SVG.ses = function () {
    return '<svg viewBox="0 0 100 100"><path d="M16 38H32L52 20V80L32 62H16Z" fill="#fff" stroke="' + OUT + '" stroke-width="6" stroke-linejoin="round"/>' +
      '<g class="ff-ses-dalga" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"><path d="M64 38Q71 50 64 62"/><path d="M74 28Q88 50 74 72"/></g>' +
      '<g class="ff-ses-carpi" stroke="#ff4d5e" stroke-width="9" stroke-linecap="round"><path d="M64 36L88 64M88 36L64 64"/></g></svg>';
  };
  SVG.pas = function () {
    return '<svg viewBox="0 0 100 100"><circle cx="22" cy="66" r="12" fill="#fff" stroke="' + OUT + '" stroke-width="4"/>' +
      '<path d="M24 50Q48 14 76 40" fill="none" stroke="' + OUT + '" stroke-width="15" stroke-linecap="round"/>' +
      '<path d="M24 50Q48 14 76 40" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-dasharray="2 12"/>' +
      '<path d="M64 30L88 48L66 58Z" fill="#fff" stroke="' + OUT + '" stroke-width="4" stroke-linejoin="round"/>' +
      '<circle cx="78" cy="72" r="13" fill="#ffd93b" stroke="' + OUT + '" stroke-width="4"/><path d="' + yildizYol(78, 72, 7, 3) + '" fill="' + OUT + '"/></svg>';
  };
  SVG.kap = function () {
    // mıknatıs: topu kendine çeker
    return '<svg viewBox="0 0 100 100"><path d="M18 22H38V54Q38 66 50 66Q62 66 62 54V22H82V54Q82 86 50 86Q18 86 18 54Z" fill="#ff4d5e" stroke="' + OUT + '" stroke-width="5" stroke-linejoin="round"/>' +
      '<rect x="18" y="22" width="20" height="14" fill="#e8eef8" stroke="' + OUT + '" stroke-width="5"/><rect x="62" y="22" width="20" height="14" fill="#e8eef8" stroke="' + OUT + '" stroke-width="5"/>' +
      '<g transform="translate(50 30) scale(.24) translate(-50 -50)"><circle cx="50" cy="50" r="40" fill="#fff" stroke="' + OUT + '" stroke-width="10"/><path d="' + yildizYol(50, 50, 16, 16) + '" fill="' + OUT + '"/></g>' +
      '<path d="M40 10L44 18M60 10L56 18M50 6V14" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>';
  };
  SVG.sut = function () {
    return '<svg viewBox="0 0 100 100"><g stroke="#fff" stroke-width="7" stroke-linecap="round"><path d="M8 36H34"/><path d="M4 52H30"/><path d="M10 68H34"/></g>' +
      '<g transform="translate(62 52) scale(.66) translate(-50 -50)">' + SVG.top().replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '') + '</g></svg>';
  };

  // ---------- DOM kurulum ----------
  var K = {}; // öğeler
  var sonMenuDokunusu = null;
  function menuDugmesi(dugme, uygula, uygunHedef) {
    var parmak = null;
    function uygun(hedef) {
      return dugme.contains(hedef) && (!uygunHedef || uygunHedef(hedef));
    }
    dugme.addEventListener('pointerdown', function (e) {
      if (!uygun(e.target)) return;
      if (e.pointerType === 'mouse') { sonMenuDokunusu = null; return; }
      if (parmak !== null || e.button !== 0) return;
      parmak = e.pointerId;
      try { dugme.setPointerCapture(parmak); } catch (_) {}
      e.preventDefault();
    });
    dugme.addEventListener('pointerup', function (e) {
      if (parmak !== e.pointerId) return;
      parmak = null;
      e.preventDefault();
      sonMenuDokunusu = { x: e.clientX, y: e.clientY, an: performance.now() };
      // Yakalanmış olay sürüklemede de düğmeye döner. Parmağın gerçekten kalktığı öğeyi denetle.
      if (uygun(D.elementFromPoint(e.clientX, e.clientY))) uygula(e);
    });
    function iptal(e) { if (parmak === e.pointerId) parmak = null; }
    dugme.addEventListener('pointercancel', iptal);
    dugme.addEventListener('lostpointercapture', iptal);
    dugme.addEventListener('click', function (e) {
      if (!uygun(e.target)) return;
      // Safari aynı dokunuşun click olayını yeni açılan perdeye de yollayabilir.
      if (e.detail && sonMenuDokunusu && performance.now() - sonMenuDokunusu.an < 750 &&
          Math.hypot(e.clientX - sonMenuDokunusu.x, e.clientY - sonMenuDokunusu.y) < 18) return;
      uygula(e);
    });
  }
  function dugmeOlay(e, ad) {
    yay('arayuzDokun', { ne: ad });
    // hafif tık sesi (rakip kartı kendi sesini çalar; pas/şut oyun sesleriyle duyulur)
    if (ad !== 'rakip' && ad !== 'pas' && ad !== 'sut') guvenli(function () { var s = W.SES; if (s && typeof s.tik === 'function') s.tik(); });
  }
  function rakipSesi(id) {
    guvenli(function () {
      var s = W.SES; if (!s) return;
      if (typeof s.kilitAc === 'function') s.kilitAc();
      if (typeof s.rakipSec === 'function') s.rakipSec(id);
    });
  }

  function kur() {
    var kok = el('div', 'ff-ui', '', D.body); kok.id = 'ff-ui'; K.kok = kok;
    // Odak bir düğmedeyken boşluk tuşu düğmeyi çalıştırır; sahadaki şut girdisine iletilmez.
    function dugmeKlavyesi(e) {
      if (e.code === 'Space' && e.target.closest('button')) e.stopPropagation();
    }
    kok.addEventListener('keydown', dugmeKlavyesi);
    kok.addEventListener('keyup', dugmeKlavyesi);
    // ---- giriş ekranı ----
    var b = el('div', 'ff-ekran ff-baslik', '', kok); K.baslik = b;
    var menu = el('div', 'ff-giris-duzen', '', b);
    var logo = el('div', 'ff-logo', '', menu);
    el('div', 'ff-logo-yildizlar', '<svg viewBox="0 0 600 220" preserveAspectRatio="none">' +
      '<path d="' + yildizYol(40, 60, 26, 11) + '" class="y1"/><path d="' + yildizYol(565, 48, 22, 9) + '" class="y2"/>' +
      '<path d="' + yildizYol(80, 180, 15, 6) + '" class="y3"/><path d="' + yildizYol(525, 175, 17, 7) + '" class="y1"/>' +
      '<path d="' + yildizYol(300, 16, 12, 5) + '" class="y2"/></svg>', logo);
    el('div', 'ff-logo-ust', '<span>F</span><span>E</span><span>Z</span><span>A</span>', logo);
    el('div', 'ff-logo-alt', '<span>F</span><span>U</span><span>T</span><span>B</span><span class="ff-logo-top">' + SVG.top() + '</span><span>L</span>', logo);
    var kartlar = el('div', 'ff-kartlar', '', menu); K.kartlar = [];
    RAKIPLER.forEach(function (R, i) {
      var k = el('button', 'ff-kart', '', kartlar);
      k.type = 'button'; k.setAttribute('aria-label', R.ad + '. ' + R.zorluk); k.dataset.rakip = R.id;
      k.style.setProperty('--ka', R.a); k.style.setProperty('--kb', R.b); k.style.setProperty('--gec', (i * 0.12) + 's');
      el('div', 'ff-kart-zemin', '<div class="ff-kart-tema">' + SVG.tema(R.id) + '</div>', k);
      var res = el('div', 'ff-kart-resim', SVG.arma(R.id), k);
      el('div', 'ff-kart-arma', SVG.arma(R.id), k);
      var seviye = el('span', 'ff-kart-zorluk', '', k);
      seviye.setAttribute('aria-hidden', 'true');
      for (var seviyeNo = 0; seviyeNo < 3; seviyeNo++) {
        el('i', seviyeNo <= i ? 'dolu' : '', '', seviye);
      }
      el('div', 'ff-kart-isaret', '<svg viewBox="0 0 100 100"><path d="' + yildizYol(50, 52, 44, 19) + '" fill="#ffd93b" stroke="' + OUT + '" stroke-width="7" stroke-linejoin="round"/></svg>', k);
      k.addEventListener('click', function () { rakipSec(R.id, true); rakipSesi(R.id); dugmeOlay(null, 'rakip'); });
      K.kartlar.push({ el: k, id: R.id, resim: res });
    });
    var basla = el('button', 'ff-basla', '<span class="ff-basla-ic">' + SVG.oynat() + '</span>', menu);
    basla.type = 'button'; basla.setAttribute('aria-label', 'basla');
    basla.addEventListener('click', baslat);
    // BAŞLA'nın iki yanında: solda Feza'nın takımı, sağda seçilen rakip
    var tb = el('div', 'ff-takim ff-takim-biz', '', menu);
    K.takimRes = el('div', 'ff-takim-res', '', tb);
    el('div', 'ff-takim-arma', SVG.arma('biz'), tb);
    var tr = el('div', 'ff-takim ff-takim-onlar', '', menu);
    K.rakipRes = el('div', 'ff-takim-res', '', tr);
    K.rakipArma = el('div', 'ff-takim-arma', SVG.arma(S.rakip), tr);
    K.basla = basla;

    // ---- HUD ----
    var h = el('div', 'ff-hud', '', kok); K.hud = h;
    var sk = el('div', 'ff-skor', '', h);
    K.armaBiz = el('div', 'ff-skor-arma', SVG.arma('biz'), sk);
    K.sayiBiz = el('div', 'ff-skor-sayi', '0', sk);
    var saat = el('div', 'ff-saat', '', sk);
    K.pasta = el('div', 'ff-pasta', '<div class="ff-pasta-top">' + SVG.top() + '</div>', saat);
    var nk = el('div', 'ff-devre-nokta', '', saat);
    K.nokta1 = el('i', 'dolu', '', nk); K.nokta2 = el('i', '', '', nk);
    K.sayiOnlar = el('div', 'ff-skor-sayi', '0', sk);
    K.armaOnlar = el('div', 'ff-skor-arma', SVG.arma(S.rakip), sk);
    // yıldız göstergesi
    // altın sıvı: yıldızın içi alttan yukarı dalgalı dolar
    var dalga = 'M-100 0Q-87.5 -7 -75 0T-50 0T-25 0T0 0T25 0T50 0T75 0T100 0T125 0T150 0V130H-100Z';
    K.yildizKutu = el('div', 'ff-yildiz', '<svg viewBox="0 0 100 100"><defs><clipPath id="ffYk"><path d="' + yildizYol(50, 53, 46, 21) + '"/></clipPath>' +
      '<linearGradient id="ffYgr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff07a"/><stop offset=".08" stop-color="#ffd21f"/><stop offset=".6" stop-color="#ffab12"/><stop offset="1" stop-color="#ff8a00"/></linearGradient></defs>' +
      '<g clip-path="url(#ffYk)"><rect x="0" y="0" width="100" height="100" fill="#b9b2dc" opacity=".95"/>' +
      '<g id="ffYsivi" transform="translate(0 100)"><path class="ff-dalga2" d="' + dalga + '" fill="#ffb21c" opacity=".7"/><path class="ff-dalga" d="' + dalga + '" fill="url(#ffYgr)"/></g></g>' +
      '<path d="' + yildizYol(50, 53, 46, 21) + '" fill="none" stroke="' + OUT + '" stroke-width="6" stroke-linejoin="round"/>' +
      '<ellipse cx="38" cy="36" rx="7" ry="4" fill="#fff" opacity=".6" transform="rotate(-30 38 36)"/></svg>', h);
    K.yildizRect = K.yildizKutu.querySelector('#ffYsivi');
    // dolunca yıldızdan ŞUT düğmesine akan ışık
    K.isik = el('div', 'ff-isik', '<i></i><i></i><i></i>', kok);
    // öğretici el
    // otomatik oyunda hiç kurulmaz; boyutlar satır içi sabit (stil dosyası eski/geç gelse de dev olmasın); yalnız gösterirken görünür
    var otoMu = /[?&]oto/.test(URLP) || !!(W.FUTBOL && W.FUTBOL.bayrak && W.FUTBOL.bayrak.oto);
    if (!otoMu) {
      K.ogret = el('div', 'ff-ogret', '<div class="ff-ogret-iz" style="width:120px;height:120px"></div>' +
        '<div class="ff-ogret-el" style="width:90px;height:108px;overflow:hidden">' + SVG.el() + '</div>', kok);
      K.ogret.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;overflow:visible;pointer-events:none;z-index:6;display:none';
    }
    // gol tekrarı: atla düğmesi
    K.atla = el('button', 'ff-kucuk ff-atla', '<svg viewBox="0 0 100 100"><path d="M14 22L50 50L14 78Z M50 22L86 50L50 78Z" fill="#fff" stroke="' + OUT + '" stroke-width="6" stroke-linejoin="round"/></svg>', kok);
    K.atla.type = 'button'; K.atla.setAttribute('aria-label', 'atla'); K.atla.style.display = 'none';
    K.atla.addEventListener('click', function () { tekrarAtla(); dugmeOlay(null, 'atla'); });
    // ses + mola
    var sag = el('div', 'ff-sagust', '', kok); K.sagust = sag;
    K.ses = el('button', 'ff-kucuk ff-ses-d', SVG.ses(), sag); K.ses.type = 'button'; K.ses.setAttribute('aria-label', 'ses');
    K.ses.addEventListener('click', function () { sesAyarla(!S.sesAcik); dugmeOlay(null, 'ses'); });
    K.molaD = el('button', 'ff-kucuk ff-mola-d', SVG.mola(), sag); K.molaD.type = 'button'; K.molaD.setAttribute('aria-label', 'mola');
    menuDugmesi(K.molaD, function () { molaAc(); dugmeOlay(null, 'mola'); });
    // PAS / ŞUT
    var kd = el('div', 'ff-kontrol', '', kok); K.kontrol = kd;
    K.pas = el('div', 'ff-dugme ff-pas', '<div class="ff-dugme-ic"><div class="ff-ikon ff-ikon-pas">' + SVG.pas() + '</div><div class="ff-ikon ff-ikon-kap">' + SVG.kap() + '</div></div>', kd);
    K.pas.id = 'ff-pas';
    K.sut = el('div', 'ff-dugme ff-sut', '<svg class="ff-halka" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" class="ff-halka-z"/><circle cx="50" cy="50" r="46" class="ff-halka-d" pathLength="100"/></svg>' +
      '<div class="ff-dugme-ic"><div class="ff-ikon">' + SVG.sut() + '</div></div>' +
      '<div class="ff-sut-yildizlar"><svg viewBox="0 0 100 100"><path d="' + yildizYol(50, 4, 7, 3) + '"/><path d="' + yildizYol(96, 50, 6, 2.6) + '"/><path d="' + yildizYol(50, 96, 7, 3) + '"/><path d="' + yildizYol(4, 50, 6, 2.6) + '"/></svg></div>', kd);
    K.sut.id = 'ff-sut';
    K.halka = K.sut.querySelector('.ff-halka-d');
    dugmeBagla(K.pas, 'pas'); dugmeBagla(K.sut, 'sut');
    // joystick
    K.joy = el('div', 'ff-joy', '<div class="ff-joy-ok">' + '<svg viewBox="0 0 100 100"><path d="M50 4L60 16H40ZM50 96L60 84H40ZM4 50L16 40V60ZM96 50L84 40V60Z" fill="#fff" opacity=".8"/></svg></div><div class="ff-joy-top"></div>', kok);
    K.joyTop = K.joy.querySelector('.ff-joy-top');
    // kontrol edilen oyuncunun işareti
    // başın üstünde zıplayan turuncu ok (EFEKT ayağın altındaki halkayı çizer)
    K.isaret = el('div', 'ff-isaret', '<svg viewBox="0 0 100 120"><path d="M30 8H70V54H92L50 112L8 54H30Z" fill="#ff8a1f" stroke="' + OUT + '" stroke-width="9" stroke-linejoin="round"/>' +
      '<path d="M38 16H50V58" fill="none" stroke="#ffc48a" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="' + yildizYol(50, 40, 17, 7.5) + '" fill="#ffd93b" stroke="' + OUT + '" stroke-width="4" stroke-linejoin="round"/></svg>', kok);

    // ---- gol logosu ----
    var gol = el('div', 'ff-gol', '', kok); K.gol = gol;
    var gi = el('div', 'ff-gol-ic', '', gol);
    el('div', 'ff-gol-patlama', '<svg viewBox="0 0 200 200"><path d="' + patlamaYol(100, 100, 98, 70, 14) + '" fill="#ffd93b" stroke="' + OUT + '" stroke-width="6" stroke-linejoin="round"/><path d="' + patlamaYol(100, 100, 80, 60, 14) + '" fill="#ffb21c"/></svg>', gi);
    el('div', 'ff-gol-yazi', '<span>G</span><span class="ff-gol-o">' + SVG.top() + '</span><span>L</span>', gi);
    K.golArma = el('div', 'ff-gol-arma', SVG.arma('biz'), gi);
    K.golKafa = el('div', 'ff-gol-kafa', '', gi);   // kafa / uçan kafa golünde GOL'ün sağında küçük rozet

    // ---- altın gol işareti ----
    K.altin = el('div', 'ff-altin', '<div class="ff-altin-top">' + SVG.top() + '</div>', kok);

    // ---- devre arası ----
    var pd = el('div', 'ff-ekran ff-perde', '', kok); K.perde = pd;
    var pk = el('div', 'ff-kutu', '', pd);
    var ps = el('div', 'ff-perde-skor', '', pk);
    K.pArmaBiz = el('div', 'ff-perde-arma', SVG.arma('biz'), ps);
    K.pSayi = el('div', 'ff-perde-sayi', '0 - 0', ps);
    K.pArmaOnlar = el('div', 'ff-perde-arma', SVG.arma(S.rakip), ps);
    el('div', 'ff-devre-nokta ff-buyuk', '<i class="dolu"></i><i></i>', pk);
    K.perdeD = el('button', 'ff-yuvarlak ff-yesil ff-buyuk-d ff-nabiz', SVG.oynat(), pk); K.perdeD.type = 'button'; K.perdeD.setAttribute('aria-label', 'devam');
    menuDugmesi(K.perdeD, function () { devreDevam(); dugmeOlay(null, 'devam'); });

    // ---- mola ----
    var md = el('div', 'ff-ekran ff-mola', '', kok); K.mola = md;
    var mk = el('div', 'ff-kutu ff-mola-kutu', '', md);
    var m1 = el('button', 'ff-yuvarlak ff-yesil ff-buyuk-d', SVG.oynat(), mk); m1.type = 'button'; m1.setAttribute('aria-label', 'devam');
    // ▶ büyük ve tek başına üstte; yeniden/ev/ses küçük ve aşağıda ayrı sırada (rastgele dokunuş maçı baştan başlatmasın)
    var mAlt = el('div', 'ff-mola-alt', '', mk);
    var m2 = el('button', 'ff-yuvarlak ff-mavi', SVG.yeniden(), mAlt); m2.type = 'button'; m2.setAttribute('aria-label', 'yeniden');
    var m3 = el('button', 'ff-yuvarlak ff-turuncu', SVG.ev(), mAlt); m3.type = 'button'; m3.setAttribute('aria-label', 'giris');
    menuDugmesi(m1, function () { molaKapat(); dugmeOlay(null, 'devam'); });
    // baştan-başla / ev yalnız görünen dairenin içine dokununca (kenara sürtünen rastgele dokunuş maçı kaybettirmesin)
    function daireIci(e, d) {
      if (e.type === 'click' && e.detail === 0) return true;
      var r = d.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      return Math.sqrt(dx * dx + dy * dy) <= r.width * 0.42;
    }
    menuDugmesi(m2, function (e) { if (!daireIci(e, m2)) return; molaKapat(true); macBaslat(); dugmeOlay(null, 'yeniden'); });
    menuDugmesi(m3, function (e) { if (!daireIci(e, m3)) return; molaKapat(true); girise(); dugmeOlay(null, 'giris'); });
    // kutunun dışına (karartılmış alana) dokunmak = maça devam
    menuDugmesi(md, function () { if (S.molaAcik) { molaKapat(); dugmeOlay(null, 'devam'); } }, function (hedef) { return hedef === md; });
    // ses düğmesi maç sırasında üstte gizli (çocuk yanlışlıkla kapatmasın); molada burada
    K.sesM = el('button', 'ff-kucuk ff-ses-d ff-mola-ses', SVG.ses(), mAlt); K.sesM.type = 'button'; K.sesM.setAttribute('aria-label', 'ses');
    menuDugmesi(K.sesM, function () { sesAyarla(!S.sesAcik); dugmeOlay(null, 'ses'); });

    // ---- maç sonu / kupa ----
    var sn = el('div', 'ff-ekran ff-son', '', kok); K.son = sn;
    var kon = el('div', 'ff-konfeti', '', sn);
    var renk = ['#ff8a1f', '#ffd93b', '#3e7bff', '#ff5d8f', '#44d17a', '#a46bff'];
    for (var i = 0; i < 20; i++) { // 3B konfeti de var: ekran konfetisi az ve küçük (sade)
      var c = el('i', i % 3 === 0 ? 'yuv' : '', '', kon);
      c.style.left = (Math.random() * 100).toFixed(1) + '%';
      c.style.background = renk[i % renk.length];
      c.style.animationDelay = (-Math.random() * 4).toFixed(2) + 's';
      c.style.animationDuration = (3 + Math.random() * 2.5).toFixed(2) + 's';
      c.style.setProperty('--s', (Math.random() * 2 - 1).toFixed(2));
    }
    var ss = el('div', 'ff-son-skor', '', sn);
    ss.setAttribute('role', 'img');
    K.sonSkor = ss;
    K.kazananNisani = el('span', 'ff-kazanan-nisani', '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#fff5ba" stroke="' + OUT + '" stroke-width="2.6"/><g fill="#ffd34a" stroke="' + OUT + '" stroke-width="2" stroke-linejoin="round"><path d="M11 12H7v3q0 6 7 6m15-9h4v3q0 6-7 6" fill="none"/><path d="M11 10h18l-2 9q-1 5-6 6v3l4 2v2H15v-2l4-2v-3q-6-1-7-7z"/></g></svg>');
    K.sArmaBiz = el('div', 'ff-perde-arma', SVG.arma('biz'), ss);
    K.sSayi = el('div', 'ff-perde-sayi', '0 - 0', ss);
    K.sArmaOnlar = el('div', 'ff-perde-arma', SVG.arma(S.rakip), ss);
    K.odul = el('div', 'ff-odul', '', sn);
    var sd = el('div', 'ff-son-dugmeler', '', sn);
    var s1 = el('button', 'ff-yuvarlak ff-yesil ff-buyuk-d', SVG.yeniden(), sd); s1.type = 'button'; s1.setAttribute('aria-label', 'Tekrar oyna');
    var s2 = el('button', 'ff-yuvarlak ff-turuncu', SVG.ev(), sd); s2.type = 'button'; s2.setAttribute('aria-label', 'Ana menüye dön');
    menuDugmesi(s1, function () { macBaslat(); dugmeOlay(null, 'yeniden'); });
    menuDugmesi(s2, function () { girise(); dugmeOlay(null, 'giris'); });

    // uygulamadan çıkınca (ana ekran, başka uygulama) maç molada beklesin; dönünce çocuk ▶ ile sürdürür
    var gizlendi = false;
    function gizlenince() {
      var gizli = D.hidden || D.visibilityState === 'hidden';
      if (gizli) gizlendi = true;
      if (gizlendi && kontrolAcik()) guvenli(molaAc);   // tekrar/tanıtım anında gizlendiyse dönüşte molaya al
      if (!gizli) gizlendi = false;
    }
    D.addEventListener('visibilitychange', gizlenince);
    W.addEventListener('pagehide', function () { if (kontrolAcik()) guvenli(molaAc); });
    rakipSec(S.rakip, false);
    sesGoster();
    joystickBagla();
    durumGoster('baslik');
  }

  // ---------- düğmeler → GIRDI ----------
  function girdiBas(ad, v) {
    var g = W.GIRDI; if (!g) return;
    try { if (typeof g.dugme === 'function') g.dugme(ad, v); else g[ad] = v; } catch (e) { hata(e); }
  }
  function dugmeBagla(d, ad) {
    d.setAttribute('data-ff-dugme', ad);
    var aktif = null;
    function bas(e) {
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      if (aktif !== null) return;
      aktif = e.pointerId;
      try { d.setPointerCapture(e.pointerId); } catch (_) {}
      d.classList.add('basili');
      if (ad === 'sut') { S.sutBas = true; S.sutBasT = performance.now(); } else S.pasBas = true;
      girdiBas(ad, true); dugmeOlay(null, ad);
    }
    function birak(e) {
      if (aktif === null || (e && e.pointerId !== aktif)) return;
      aktif = null; d.classList.remove('basili');
      if (ad === 'sut') S.sutBas = false; else S.pasBas = false;
      girdiBas(ad, false);
    }
    d.addEventListener('pointerdown', bas);
    d.addEventListener('pointerup', birak);
    d.addEventListener('pointercancel', birak);
    d.addEventListener('lostpointercapture', birak);
    d.addEventListener('touchstart', function (e) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); }, { passive: false });
    d.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  // ---------- joystick görünümü ----------
  var J = { aktif: false, id: null, ox: 0, oy: 0, x: 0, y: 0, R: 70 };
  function joystickBagla() {
    W.addEventListener('pointerdown', function (e) {
      if (!kontrolAcik() || J.aktif) return;
      if (e.clientX > W.innerWidth * 0.55) return;
      var t = e.target;
      if (t && t.closest && t.closest('[data-ff-dugme],button,.ff-ekran.acik')) return;
      J.aktif = true; J.id = e.pointerId; J.ox = J.x = e.clientX; J.oy = J.y = e.clientY;
    }, true);
    W.addEventListener('pointermove', function (e) { if (J.aktif && e.pointerId === J.id) { J.x = e.clientX; J.y = e.clientY; } }, true);
    function bit(e) { if (J.aktif && e.pointerId === J.id) { J.aktif = false; J.id = null; } }
    W.addEventListener('pointerup', bit, true);
    W.addEventListener('pointercancel', bit, true);
  }
  function joyCiz() {
    var g = W.GIRDI, a = false, ox = 0, oy = 0, dx = 0, dy = 0, R = (g && g.joyR) || J.R;
    var gj = g && (g.joy || g.joystick);
    if (gj && typeof gj === 'object' && ('aktif' in gj) && ('ox' in gj)) {
      a = !!gj.aktif; ox = gj.ox; oy = gj.oy; dx = gj.x - gj.ox; dy = gj.y - gj.oy;
    } else if (J.aktif) { a = true; ox = J.ox; oy = J.oy; dx = J.x - J.ox; dy = J.y - J.oy; }
    a = a && kontrolAcik();
    if (a !== K.joy._a) { K.joy._a = a; K.joy.classList.toggle('acik', a); }
    if (!a) return;
    var u = Math.sqrt(dx * dx + dy * dy); if (u > R) { dx *= R / u; dy *= R / u; }
    K.joy.style.transform = 'translate(' + (ox | 0) + 'px,' + (oy | 0) + 'px)';
    K.joyTop.style.transform = 'translate(' + (dx | 0) + 'px,' + (dy | 0) + 'px)';
  }

  // ---------- giriş / akış ----------
  function rakipSec(id, sesli) {
    S.rakip = id;
    if (sesli) { try { localStorage.setItem('ff-rakip-secimi', id); } catch (e) {} }
    K.kartlar.forEach(function (k) {
      var s = k.id === id; k.el.classList.toggle('secili', s); k.el.setAttribute('aria-pressed', String(s));
      if (s && sesli) { k.el.classList.remove('zipla'); void k.el.offsetWidth; k.el.classList.add('zipla'); }
    });
    var h = SVG.arma(id);
    K.armaOnlar.innerHTML = h; K.pArmaOnlar.innerHTML = h; K.sArmaOnlar.innerHTML = h;
    if (K.rakipArma) {
      K.rakipArma.innerHTML = h;
      var u = ONIZ[id];
      K.rakipRes.innerHTML = u ? '<img alt="" src="' + u + '">' : '<div class="ff-takim-yedek">' + h + '</div>';
      if (sesli) { K.rakipRes.classList.remove('zipla'); void K.rakipRes.offsetWidth; K.rakipRes.classList.add('zipla'); }
    }
    K.kok.setAttribute('data-rakip', id);
  }
  function baslat() {
    dugmeOlay(null, 'basla');
    guvenli(function () { if (W.SES && W.SES.kilitAc) W.SES.kilitAc(); });
    if (K.baslik.classList.contains('gidiyor')) return;
    // kısa geçiş: logo yukarı, kartlar aşağı uçar, seçilen rakip öne zıplar
    K.baslik.classList.add('gidiyor');
    setTimeout(function () { macBaslat(); }, 420);
  }
  function macBaslat() {
    S.skor = [0, 0]; S.devre = 1; S.kalan = S.devreSure; S.yildiz = 0; S.sahip = null;
    skorGoster(); odulTemizle();
    // önceki maçtan kalanlar (altın saat, gol rozeti, parlayan rakam) yeni maça taşınmasın
    K.pasta.classList.remove('altin'); K.altin.classList.remove('acik');
    clearTimeout(golZaman); clearTimeout(golPopZaman); K.gol.classList.remove('acik', 'kapan');
    K.sayiBiz.classList.remove('pop'); K.sayiOnlar.classList.remove('pop');
    var O = W.OYUN, ok = false;
    guvenli(function () {
      if (O && typeof O.basla === 'function') { O.basla(S.rakip); ok = true; }
      else if (W.FUTBOL && typeof W.FUTBOL.macBasla === 'function') { W.FUTBOL.macBasla(S.rakip); ok = true; }
    });
    if (!ok) yay('basla', { rakip: S.rakip });
    if (S.durum === 'baslik' || S.durum === 'bitti' || S.durum === 'mola') durumGoster('tanitim');
  }
  function girise() {
    var ok = false;
    guvenli(function () { if (W.OYUN && typeof W.OYUN.baslik === 'function') { W.OYUN.baslik(); ok = true; } });
    if (!ok) yay('baslikIstek', {});
    durumGoster('baslik');
  }
  function molaAc() {
    if (!kontrolAcik() && S.durum !== 'devre') return;
    S.molaAcik = true;
    guvenli(function () { if (W.OYUN && W.OYUN.mola) W.OYUN.mola(true); else if (W.FUTBOL && W.FUTBOL.mola) W.FUTBOL.mola(true); });
    K.mola.classList.add('acik');
    K.kok.classList.add('molada');
  }
  function molaKapat(sessizce) {
    S.molaAcik = false;
    K.mola.classList.remove('acik'); K.kok.classList.remove('molada');
    if (!sessizce) guvenli(function () { if (W.OYUN && W.OYUN.mola) W.OYUN.mola(false); else if (W.FUTBOL && W.FUTBOL.mola) W.FUTBOL.mola(false); });
    else guvenli(function () { if (W.OYUN && W.OYUN.mola) W.OYUN.mola(false); });
  }
  function devreDevam() {
    guvenli(function () { if (W.OYUN && W.OYUN.devam) W.OYUN.devam(); });
    K.perde.classList.remove('acik');
  }
  function kontrolAcik() { return !!DEVAM_DURUM[S.durum] && S.durum !== 'tanitim' && !S.molaAcik; }

  // ---------- ses ----------
  function sesAyarla(v) {
    S.sesAcik = v;
    try { localStorage.setItem('ff-ses', v ? '1' : '0'); } catch (e) {}
    guvenli(function () {
      var s = W.SES; if (!s) return;
      if (typeof s.ayarla === 'function') s.ayarla(v);
      else if (typeof s.sesAyarla === 'function') s.sesAyarla(v);
      else if (v && typeof s.ac === 'function') s.ac();
      else if (!v && typeof s.kapat === 'function') s.kapat();
      else s.acik = v;
      if (v && s.kilitAc) s.kilitAc();
    });
    sesGoster();
  }
  function sesGoster() { K.ses.classList.toggle('kapali', !S.sesAcik); if (K.sesM) K.sesM.classList.toggle('kapali', !S.sesAcik); }

  // ---------- durum ekranları ----------
  var sonZaman = null, golZaman = null, altinZaman = null;
  function durumGoster(d, sonuc) {
    var once = S.durum; S.durum = d;
    if (d === 'tanitim' && once !== 'tanitim') guvenli(ogretMacBasi);
    if (d === 'tekrar') TK.olay = true; else if (once === 'tekrar') TK.olay = false;
    if (d === 'baslik') K.baslik.classList.remove('gidiyor');
    K.kok.setAttribute('data-durum', d);
    K.baslik.classList.toggle('acik', d === 'baslik');
    var hudAcik = d !== 'baslik' && d !== 'bitti';
    K.hud.classList.toggle('acik', hudAcik);
    K.sagust.classList.toggle('oyunda', hudAcik);
    K.kontrol.classList.toggle('acik', d === 'oyun' || d === 'altin' || d === 'gol');
    K.perde.classList.toggle('acik', d === 'devre');
    if (d === 'mola') { S.molaAcik = true; K.mola.classList.add('acik'); K.kok.classList.add('molada'); }
    else if (once === 'mola' || d === 'baslik' || d === 'bitti') { S.molaAcik = false; K.mola.classList.remove('acik'); K.kok.classList.remove('molada'); }
    if (d === 'devre' || d === 'bitti' || d === 'baslik' || d === 'tanitim') { clearTimeout(golZaman); K.gol.classList.remove('acik', 'kapan'); }
    if (d === 'devre') { K.pSayi.textContent = S.skor[0] + ' - ' + S.skor[1]; }
    if (d === 'altin') altinGoster();
    clearTimeout(sonZaman);
    if (d === 'bitti') {
      K.son.classList.remove('acik');
      sonZaman = setTimeout(function () {
        sonGoster(sonuc || (W.OYUN && W.OYUN.hud && W.OYUN.hud()) || S);
      }, 1300);
    } else K.son.classList.remove('acik');
    if (d === 'baslik') {
      K.gol.classList.remove('acik', 'kapan');
      S.skor = [0, 0]; skorGoster();
      onizlemeIste();
    }
  }
  function skorGoster() {
    K.sayiBiz.textContent = S.skor[0]; K.sayiOnlar.textContent = S.skor[1];
  }
  function golGoster(v) {
    var biz = v && v.takim === 'biz';
    K.golArma.innerHTML = SVG.arma(biz ? 'biz' : S.rakip);
    K.gol.classList.toggle('onlar', !biz);
    var kafaTur = biz && v && (v.tur === 'ucanKafa' ? 'ucan' : v.tur === 'kafa' ? 'kafa' : '');
    if (kafaTur) K.golKafa.innerHTML = SVG.kafa(kafaTur === 'ucan');
    K.gol.classList.toggle('kafa', !!kafaTur);
    var hedef = biz ? K.sayiBiz : K.sayiOnlar;
    // rozet sahanın üstüne gelmesin: skor kutusunun hemen yanına (biz solda, onlar sağda), dikeyde skorla aynı hizaya
    try {
      var skEl = K.hud && K.hud.querySelector('.ff-skor'), ana = K.gol.offsetParent;
      if (skEl && ana) {
        var sr = skEl.getBoundingClientRect(), ar = ana.getBoundingClientRect(), hr = hedef.getBoundingClientRect();
        if (sr.width > 0) {
          var cx = biz ? sr.left - (kafaTur ? 129 : 76) : sr.right + 103, cy = (sr.top + sr.bottom) / 2;
          K.gol.style.left = Math.round(cx - ar.left) + 'px';
          K.gol.style.top = Math.round(cy - ar.top - (biz ? 69 : 57)) + 'px';
          K.gol.style.setProperty('--gx', Math.round((hr.left + hr.right) / 2 - cx) + 'px');
        }
      }
    } catch (e) {}
    K.gol.classList.remove('acik', 'kapan'); void K.gol.offsetWidth; K.gol.classList.add('acik');
    // rozet skora uçup vardığında rakam değişir ve parlar (çocuk "gol → skor arttı" bağını görür)
    clearTimeout(golZaman); clearTimeout(golPopZaman);
    if (biz) K.sayiBiz.textContent = Math.max(0, S.skor[0] - 1); else K.sayiOnlar.textContent = Math.max(0, S.skor[1] - 1);
    golPopZaman = setTimeout(function () {
      skorGoster();
      hedef.classList.remove('pop'); void hedef.offsetWidth; hedef.classList.add('pop');
    }, biz ? 900 : 700);
    golZaman = setTimeout(function () { K.gol.classList.remove('acik', 'kapan'); }, biz ? 1120 : 870);
  }
  var golPopZaman = null;
  function altinGoster() {
    K.altin.classList.remove('acik'); void K.altin.offsetWidth; K.altin.classList.add('acik');
    K.pasta.classList.add('altin');
    clearTimeout(altinZaman); altinZaman = setTimeout(function () { K.altin.classList.remove('acik'); }, 1450);
  }
  var odulZaman = [];
  function odulTemizle() { odulZaman.forEach(clearTimeout); odulZaman = []; K.odul.innerHTML = ''; }
  function sonGoster(sonuc) {
    var skor = sonuc.skor || S.skor, rakip = sonuc.rakip || S.rakip;
    var kazanan = sonuc.kazanan;
    var rakipTakim = RAKIPLER.find(function (r) { return r.id === rakip; });
    var rakipAd = rakipTakim ? rakipTakim.ad : 'Rakip takım';
    var biz = kazanan === 'biz', onlar = kazanan === 'onlar';
    K.sSayi.textContent = skor[0] + ' - ' + skor[1];
    K.sArmaOnlar.innerHTML = SVG.arma(rakip);
    K.sArmaBiz.classList.toggle('kazandi', biz);
    K.sArmaOnlar.classList.toggle('kazandi', onlar);
    K.kazananNisani.remove();
    if (biz || onlar) (biz ? K.sArmaBiz : K.sArmaOnlar).appendChild(K.kazananNisani);
    K.sonSkor.setAttribute('aria-label', 'Feza’nın takımı ' + skor[0] + ', ' + rakipAd + ' ' + skor[1] +
      (biz ? '. Feza’nın takımı kazandı.' : onlar ? '. ' + rakipAd + ' kazandı.' : '.'));
    odulTemizle();
    K.son.classList.add('acik');
    if (!biz) return;
    var ys = [];
    for (var i = 0; i < 3; i++) ys.push(el('i', 'ff-odul-y' + (i === 1 ? ' orta' : ''), '<svg viewBox="0 0 100 100"><path d="' + yildizYol(50, 53, 46, 21) + '" stroke="' + OUT + '" stroke-width="6" stroke-linejoin="round"/></svg>', K.odul));
    ys.forEach(function (y, i) { odulZaman.push(setTimeout(function () { y.classList.add('dolu'); }, 700 + i * 420)); });
  }

  // ---------- 3B önizlemeler (rakip kartları) ----------
  var onizYapildi = false, onizDeneme = 0, ONIZ = {};
  function onizlemeIste() { if (!onizYapildi && onizDeneme < 3) setTimeout(onizleme, 250); }
  function onizleme() {
    if (onizYapildi || onizDeneme >= 3) return;
    onizDeneme++;
    var T = W.THREE, KR = W.KARAKTER;
    if (!T || !KR || typeof KR.olustur !== 'function') return;
    var r;
    try { r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); } catch (e) { return; }
    var basari = 0;
    try {
      var w = 300, h = 330;
      r.setPixelRatio(1); r.setSize(w, h, false); r.setClearColor(0x000000, 0);
      if (T.SRGBColorSpace) r.outputColorSpace = T.SRGBColorSpace;
      var sc = new T.Scene();
      sc.add(new T.HemisphereLight(0xffffff, 0x9a8a7a, 2.4));
      var dl = new T.DirectionalLight(0xffffff, 2.2); dl.position.set(2, 4, 5); sc.add(dl);
      var cam = new T.PerspectiveCamera(28, w / h, 0.05, 60);
      var sifir = new T.Vector3(), kutu = new T.Box3(), boy = new T.Vector3(), mer = new T.Vector3();
      var cek = function (tip, takim, anim, aci) {
        var k = null;
        try { k = KR.olustur(tip, takim); if (!k || !k.grup) k = null; } catch (e) { k = null; }
        if (!k) return null;
        try { if (k.anim) k.anim(anim || 'sevin'); } catch (e) {}
        try { for (var f = 0; f < 18; f++) if (k.guncelle) k.guncelle(1 / 60, sifir); } catch (e) {}
        try { if (k.bakis) k.bakis(aci || 0); } catch (e) {}
        k.grup.position.set(0, 0, 0);
        k.grup.updateMatrixWorld(true);
        sc.add(k.grup);
        kutu.setFromObject(k.grup); kutu.getSize(boy); kutu.getCenter(mer);
        var yuk = Math.max(boy.y, boy.x * 1.1, 0.3);
        var d = (yuk * 0.54) / Math.tan(T.MathUtils.degToRad(14));
        cam.position.set(mer.x + d * 0.28, mer.y + yuk * 0.12, mer.z + d);
        cam.lookAt(mer.x, mer.y, mer.z);
        r.render(sc, cam);
        var url = r.domElement.toDataURL('image/png');
        sc.remove(k.grup);
        return url;
      };
      RAKIPLER.forEach(function (R, ri) {
        var url = cek(R.id, 'onlar');
        if (!url) return;
        ONIZ[R.id] = url;
        var kk = K.kartlar[ri];
        kk.resim.innerHTML = '<img alt="" src="' + url + '">';
        kk.el.classList.add('resimli');
        basari++;
      });
      // Feza'nın takımı: Pırıl, Feza (ortada, önde), Bilbo
      var biz = '';
      [['piril', -0.35], ['feza', 0], ['bilbo', 0.5]].forEach(function (p) {
        var u = cek(p[0], 'biz', p[0] === 'bilbo' ? 'dur' : 'sevin', p[1]);
        if (u) biz += '<img alt="" class="ff-tk-' + p[0] + '" src="' + u + '">';
      });
      if (biz) K.takimRes.innerHTML = biz;
      rakipSec(S.rakip, false);
    } catch (e) { hata(e); }
    try { r.dispose(); if (r.forceContextLoss) r.forceContextLoss(); } catch (e) {}
    if (basari) onizYapildi = true;
  }

  // ---------- kare güncellemesi ----------
  var V3 = null, sonYildiz = -1, sonPasta = -1, sonHalka = -1, sonSahip = '', sonHazir = null, sahipAday = '', sahipAdayT = 0;
  function kameraBul() {
    var Kc = W.KAMERA, T = W.THREE;
    if (!Kc) return null;
    if (Kc.isCamera) return Kc;
    return Kc.kamera || Kc.cam || Kc.k || Kc.camera || null;
  }
  // ---------- yıldızdan ŞUT'a akan ışık ----------
  function merkez(e) { var r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
  function isikYerles() {
    var a = merkez(K.yildizKutu), b = merkez(K.sut);
    var st = K.isik.style;
    st.setProperty('--x0', a[0].toFixed(0) + 'px'); st.setProperty('--y0', a[1].toFixed(0) + 'px');
    st.setProperty('--x1', b[0].toFixed(0) + 'px'); st.setProperty('--y1', b[1].toFixed(0) + 'px');
    st.setProperty('--xm', ((a[0] + b[0]) / 2).toFixed(0) + 'px'); st.setProperty('--ym', (Math.min(a[1], b[1]) + (b[1] - a[1]) * 0.3).toFixed(0) + 'px');
  }

  // ---------- yazısız öğretici (el resmi) ----------
  var OG = { acik: false, ilk: false, oynadi: false, basT: 0, sonT: 0, sesT: -1e9, onceki: '' };
  function ogretMacBasi() {
    var n = 0; try { n = parseInt(localStorage.getItem('ff-ogret') || '0', 10) || 0; localStorage.setItem('ff-ogret', String(n + 1)); } catch (e) {}
    OG.ilk = n < 3; OG.oynadi = false; OG.basT = 0;
  }
  function ogretYerles() {
    var w = W.innerWidth, h = W.innerHeight, s = merkez(K.sut), st = K.ogret.style;
    st.setProperty('--ax', (w * 0.2).toFixed(0) + 'px'); st.setProperty('--ay', (h * 0.66).toFixed(0) + 'px');
    st.setProperty('--bx', (w * 0.34).toFixed(0) + 'px'); st.setProperty('--by', (h * 0.5).toFixed(0) + 'px');
    st.setProperty('--sx', s[0].toFixed(0) + 'px'); st.setProperty('--sy', s[1].toFixed(0) + 'px');
  }
  function ogretSoyle(adim) {
    guvenli(function () {
      var s = W.SES;
      if (s && typeof s.ogret === 'function') s.ogret(adim);
      else yay('ogretici', { adim: adim });
    });
  }
  function ogretGoster(v) {
    if (!K.ogret) return;
    if (v === OG.acik) return;
    OG.acik = v;
    if (v) {
      // önce konum/boyut, sonra görünür (ilk karede dev/yanlış yerde görünmesin)
      ogretYerles();
      K.ogret.style.display = 'block';
      void K.ogret.offsetWidth;
      var t = performance.now();
      if (t - OG.sesT > 20000) {
        OG.sesT = t;
        ogretSoyle('surukle');                       // el sürüklerken
        clearTimeout(OG.sutZ);
        OG.sutZ = setTimeout(function () { if (OG.acik) ogretSoyle('sut'); }, 2400);   // el ŞUT'a dokunurken
      }
    }
    K.ogret.classList.toggle('acik', v);
    K.sut.classList.toggle('ogret', v);
    if (!v) K.ogret.style.display = 'none';
  }
  function ogretGuncelle() {
    var B = W.FUTBOL && W.FUTBOL.bayrak;
    if (!K.ogret || (B && B.oto)) { ogretGoster(false); return; }
    var t = performance.now(), Gi = W.GIRDI;
    var girdi = !!(Gi && (Gi.aktif || Gi.pas || Gi.sut || (Gi.joy && Gi.joy.aktif))) || S.sutBas || S.pasBas || J.aktif;
    var oyunda = S.durum === 'oyun' && !S.molaAcik && !TK.aktif;
    if (oyunda && OG.onceki !== 'oyun') OG.sonT = t;      // oyuna (yeniden) girince 8 sn saymaya baştan başla
    OG.onceki = oyunda ? 'oyun' : S.durum;
    if (girdi) { OG.sonT = t; OG.oynadi = true; ogretGoster(false); return; }
    if (!oyunda) { ogretGoster(false); return; }
    if (!OG.basT) OG.basT = t;
    var goster = (OG.ilk && !OG.oynadi && t - OG.basT < 15000) || (t - OG.sonT > 8000);
    ogretGoster(goster);
  }

  // ---------- gol tekrarı ----------
  var TK = { aktif: false, olay: false };
  function bayrakTekrar(o) {
    if (!o) return false;
    var v = o.tekrar;
    if (v === true) return true;
    if (v && typeof v === 'object' && v.aktif === true) return true;
    if (o.tekrarda === true) return true;
    return false;
  }
  function tekrarGuncelle() {
    var a = TK.olay || bayrakTekrar(W.FUTBOL) || bayrakTekrar(W.KAMERA);
    if (S.durum === 'baslik' || S.durum === 'bitti' || S.durum === 'devre') a = false;
    if (a !== TK.aktif) { TK.aktif = a; K.atla.style.display = a ? '' : 'none'; void K.atla.offsetWidth; K.kok.classList.toggle('tekrarda', a); }
  }
  function tekrarAtla() {
    var ok = false;
    guvenli(function () {
      if (W.FUTBOL && typeof W.FUTBOL.tekrarAtla === 'function') { W.FUTBOL.tekrarAtla(); ok = true; }
      else if (W.KAMERA && typeof W.KAMERA.tekrarAtla === 'function') { W.KAMERA.tekrarAtla(); ok = true; }
    });
    if (!ok) yay('tekrarAtla', {});
    TK.olay = false;
  }

  function kontrolPozBul(O) {
    var kn = O && O.kontrol; if (!kn) return null;
    var o = kn.oyuncu || kn.o || null, kim = typeof kn === 'string' ? kn : kn.kim;
    var L = O.oyuncular;
    if (!o && L && kim) {
      if (L[kim]) o = L[kim];
      else if (L.length) for (var i = 0; i < L.length; i++) if (L[i] && (L[i].kim === kim || L[i].id === kim)) { o = L[i]; break; }
    }
    if (!o && (kn.pos || kn.poz)) o = kn;
    if (!o) return null;
    return o.pos || o.poz || (o.k && o.k.grup && o.k.grup.position) || (o.grup && o.grup.position) || null;
  }
  function hudOku() {
    var O = W.OYUN, h = null;
    if (O && typeof O.hud === 'function') { try { h = O.hud(); } catch (e) { h = null; } }
    if (!h && O) {
      // OYUN'un düz alanları: yildiz 0..100, sutGuc 0..1, kontrol {kim, ...}
      if (typeof O.yildiz === 'number') S.yildiz = O.yildiz > 1.001 ? O.yildiz / 100 : O.yildiz;
      if (typeof O.yildizHazir === 'boolean') S.yildizHazir = O.yildizHazir;
      else if (typeof O.yildiz === 'number') S.yildizHazir = O.yildiz >= 99.9;
      if (typeof O.sutGuc === 'number') S.sutGuc = O.sutGuc;
      S.kontrolPoz = kontrolPozBul(O);
      return null;
    }
    if (!h) return null;
    if (h.skor && (h.skor[0] !== S.skor[0] || h.skor[1] !== S.skor[1])) { S.skor[0] = h.skor[0]; S.skor[1] = h.skor[1]; skorGoster(); }
    if (typeof h.kalan === 'number') S.kalan = h.kalan;
    if (typeof h.devreSure === 'number' && h.devreSure > 0) S.devreSure = h.devreSure;
    if (h.devre) S.devre = h.devre;
    if ('sahip' in h) S.sahip = h.sahip;
    if (typeof h.yildiz === 'number') S.yildiz = h.yildiz;
    if ('yildizHazir' in h) S.yildizHazir = !!h.yildizHazir;
    if (typeof h.sutGuc === 'number') S.sutGuc = h.sutGuc;
    S.kontrolPoz = h.kontrolPoz || kontrolPozBul(O);
    return h;
  }
  // şut ipucu: top bizde ve rakip kalesine yakınken ~1 sn şut basılmazsa ŞUT düğmesi nabız gibi parlar (joystick basılıyken de)
  var ipT = 0, ipAcik = false, ipBiz = 0;
  function sutIpucu() {
    var Gi = W.GIRDI, kp = S.kontrolPoz, simdi = performance.now();
    if (S.sahip === 'biz') ipBiz = simdi;   // top sahipliği anlık gidip gelir: kısa boşluklarda (0,6 sn) bizde say
    var uygun = S.durum === 'oyun' && !S.molaAcik && !S.yildizHazir && S.sahip !== 'onlar' && simdi - ipBiz < 600 && kp && kp.x > 5 && !(S.sutBas || (Gi && Gi.sut));
    if (!uygun) { ipT = 0; if (ipAcik) { ipAcik = false; K.sut.classList.remove('ipucu'); } return; }
    if (!ipT) ipT = simdi;
    if (!ipAcik && simdi - ipT > 1100) { ipAcik = true; K.sut.classList.add('ipucu'); }
  }
  function guncelle() {
    if (!K.kok) return;
    var h = hudOku();
    if (S.durum === 'baslik') return;
    // süre pastası
    var p = Math.max(0, Math.min(1, S.kalan / (S.devreSure || 1)));
    if (Math.abs(p - sonPasta) > 0.002) { sonPasta = p; K.pasta.style.setProperty('--p', p.toFixed(3)); K.pasta.classList.toggle('az', p < 0.2); }
    if (h && typeof h.altin === 'boolean' && h.altin !== K.pasta._altin) { K.pasta._altin = h.altin; K.pasta.classList.toggle('altin', h.altin); }
    K.nokta2.className = S.devre >= 2 ? 'dolu' : '';
    // yıldız göstergesi
    var y = S.yildizHazir ? 1 : Math.max(0, Math.min(1, S.yildiz));
    if (Math.abs(y - sonYildiz) > 0.004) {
      // yumuşak yükselme: hedefe doğru kayar
      sonYildiz = sonYildiz < 0 ? y : sonYildiz + (y - sonYildiz) * 0.12;
      if (Math.abs(y - sonYildiz) < 0.005) sonYildiz = y;
      // dolmadan önce yıldızın tepesi hep boş kalır (%70'te "doldu" sanılmasın); tam dolu yalnız Yıldız Şutu hazırken
      var ty = S.yildizHazir && sonYildiz > 0.97 ? 1 : 90 - Math.min(sonYildiz, 0.99) * 66;
      K.yildizRect.setAttribute('transform', 'translate(0 ' + ty.toFixed(1) + ')');
    }
    if (S.yildizHazir !== sonHazir) {
      sonHazir = S.yildizHazir; K.yildizKutu.classList.toggle('dolu', sonHazir); K.sut.classList.toggle('altin', sonHazir);
      if (sonHazir) isikYerles();
      K.isik.classList.toggle('acik', sonHazir);
    }
    ogretGuncelle();
    tekrarGuncelle();
    sutIpucu();
    // pas / kap simgesi
    // top çekişmede gidip gelirken düğme yanıp sönmesin: yeni durum ~0,25 sn sürerse değişir
    var sh = S.sahip === 'onlar' ? 'onlar' : 'biz';
    if (sh !== sonSahip) {
      var simdi = performance.now();
      if (sh !== sahipAday) { sahipAday = sh; sahipAdayT = simdi; }
      if (sonSahip === '' || simdi - sahipAdayT > 250) { sonSahip = sh; K.pas.classList.toggle('kap', sh === 'onlar'); }
    } else sahipAday = sh;
    // şut halkası
    var Gi = W.GIRDI, sb = S.sutBas || !!(Gi && Gi.sut), pb = S.pasBas || !!(Gi && Gi.pas);
    if (sb !== K.sut._b) { K.sut._b = sb; K.sut.classList.toggle('basili', sb); if (sb && !S.sutBas) S.sutBasT = performance.now(); }
    if (pb !== K.pas._b) { K.pas._b = pb; K.pas.classList.toggle('basili', pb); }
    var oG = W.OYUN && typeof W.OYUN.sutGuc === 'number';
    var g = sb ?((oG || (h && typeof h.sutGuc === 'number')) ? S.sutGuc : Math.min(1, (performance.now() - S.sutBasT) / 900)) : 0;
    if (Math.abs(g - sonHalka) > 0.01) { sonHalka = g; K.halka.style.strokeDashoffset = (100 - g * 100).toFixed(1); }
    joyCiz();
    isaretCiz(h);
  }
  // HUD kutuları (ekran px; 20 karede bir tazelenir, kare başına yeni nesne yok)
  var HK = [], hkSay = 0, HK_EL = null;
  function hudKutuTazele() {
    if (hkSay-- > 0 && HK.length) return;
    hkSay = 20;
    if (!HK_EL) HK_EL = [K.hud.querySelector('.ff-skor'), K.yildizKutu, K.sagust, K.pas, K.sut];
    for (var i = 0; i < HK_EL.length; i++) {
      var r = HK_EL[i].getBoundingClientRect(), j = i * 4, p = 10;
      HK[j] = r.left - p; HK[j + 1] = r.top - p; HK[j + 2] = r.right + p; HK[j + 3] = r.bottom + p;
    }
  }
  function carpar(x0, y0, x1, y1) {
    for (var j = 0; j < HK.length; j += 4) {
      if (HK[j + 2] <= HK[j]) continue;   // görünmeyen öğe (boyut 0)
      if (x0 < HK[j + 2] && x1 > HK[j] && y0 < HK[j + 3] && y1 > HK[j + 1]) return true;
    }
    return false;
  }
  function isaretCiz(h) {
    var goster = false;
    var kp = S.kontrolPoz;
    if (kp && kontrolAcik() && W.THREE) {
      var cam = kameraBul();
      if (cam) {
        if (!V3) V3 = new W.THREE.Vector3();
        V3.set(kp.x, 1.85, kp.z);
        V3.project(cam);
        if (V3.z < 1 && V3.x > -1.1 && V3.x < 1.1 && V3.y > -1.1 && V3.y < 1.1) {
          var cv = D.querySelector('canvas');
          var rc = cv ? cv.getBoundingClientRect() : { left: 0, top: 0, width: W.innerWidth, height: W.innerHeight };
          var sx = rc.left + (V3.x * 0.5 + 0.5) * rc.width, sy = rc.top + (-V3.y * 0.5 + 0.5) * rc.height;
          // HUD'la çakışırsa: önce yana (oyuncuyu gösterir), sonra ayağın altına; hiçbiri olmazsa gizle
          hudKutuTazele();
          // titreme olmasın: yana/alta geçtiyse başın üstüne ancak HUD'dan belirgin (24 px) uzaklaşınca döner
          var pay = K.isaret._mod ? 24 : 0;
          var tx = sx, ty = sy, aci = 0, ok = !carpar(sx - 26 - pay, sy - 72 - pay, sx + 26 + pay, sy + 2);
          if (!ok) { tx = sx + 20; ty = sy + 42; aci = 90; ok = !carpar(tx - 2, ty - 26, tx + 72, ty + 26); }
          if (!ok) { tx = sx - 20; ty = sy + 42; aci = -90; ok = !carpar(tx - 72, ty - 26, tx + 2, ty + 26); }
          if (!ok) {
            V3.set(kp.x, 0, kp.z); V3.project(cam);
            tx = rc.left + (V3.x * 0.5 + 0.5) * rc.width; ty = rc.top + (-V3.y * 0.5 + 0.5) * rc.height + 8; aci = 180;
            ok = !carpar(tx - 26, ty - 2, tx + 26, ty + 72);
          }
          if (ok) {
            K.isaret.style.transform = 'translate(' + tx.toFixed(0) + 'px,' + ty.toFixed(0) + 'px)' + (aci ? ' rotate(' + aci + 'deg)' : '');
            goster = true; K.isaret._mod = aci;
          }
        }
      }
    }
    if (goster !== K.isaret._g) { K.isaret._g = goster; K.isaret.classList.toggle('acik', goster); }
  }

  // ---------- olaylar ----------
  function olaylariBagla() {
    var O = W.OLAY; if (!O || !O.on) return;
    O.on('durum', function (d) { guvenli(function () { durumGoster(typeof d === 'string' ? d : (d && (d.d || d.durum)) || 'oyun'); }); });
    O.on('gol', function (v) {
      guvenli(function () {
        if (v && v.skor) { S.skor[0] = v.skor[0]; S.skor[1] = v.skor[1]; skorGoster(); }
        golGoster(v);
      });
    });
    O.on('sure', function (v) {
      if (!v) return;
      if (v.devre && v.devre !== S.devre) { S.devre = v.devre; S.devreSure = 0; K.pasta.classList.remove('altin'); }
      if (typeof v.kalan === 'number') { S.kalan = v.kalan; if (v.kalan > S.devreSure) S.devreSure = v.kalan; }
    });
    O.on('topAl', function (v) { if (v && v.kim) S.sahip = /^r\d/.test(v.kim) ? 'onlar' : 'biz'; });
    O.on('topKap', function (v) { if (v && v.kim) S.sahip = /^r\d/.test(v.kim) ? 'onlar' : 'biz'; });
    O.on('yildizDoldu', function () { S.yildizHazir = true; S.yildiz = 1; });
    O.on('tekrar', function (v) {
      var t = typeof v === 'string' ? v : (v && typeof v === 'object' ? (v.aktif === false ? 'bitir' : (v.tur || v.d)) : v);
      TK.olay = !(t === false || t === 'bitir' || t === 'bitti' || t === 'son');
    });
    O.on('yildizSutu', function () { S.yildizHazir = false; S.yildiz = 0; });
    O.on('vurus', function (v) {
      if (!v || !v.kim) return;
      var hiz = (W.OYUN && W.OYUN.hud) ? 0 : (v.tur === 'pas' ? 0.08 : 0.06);
      if (/^r\d/.test(v.kim)) { S.sahip = null; return; }
      if (hiz && !S.yildizHazir) S.yildiz = Math.min(0.99, S.yildiz + hiz);
    });
  }

  // ---------- kayıt ----------
  var ARAYUZ = W.ARAYUZ = {
    durum: function () { return S.durum; },
    rakip: function () { return S.rakip; },
    S: S,
    // test kancası: ARAYUZ.goster('gol'|'devre'|'mola'|'bitti'|'oyun'|'baslik', veri)
    goster: function (d, v) {
      if (d === 'gol') { if (v && v.skor) { S.skor = v.skor.slice(); skorGoster(); } golGoster(v || { takim: 'biz' }); return; }
      if (d === 'mola') { durumGoster('oyun'); molaAc(); return; }
      durumGoster(d, v);
    },
    onizleme: function () { onizYapildi = false; onizDeneme = 0; onizleme(); }
  };
  var kuruldu = false;
  function hazirla() {
    if (kuruldu) return; kuruldu = true;
    guvenli(kur);
    guvenli(olaylariBagla);
    guvenli(function () { var d = W.FUTBOL && W.FUTBOL.durumu; if (d && d !== S.durum) durumGoster(d); });
    onizlemeIste();
  }
  var sis = {
    baslat: function () { hazirla(); },
    guncelle: function (dt) { guvenli(guncelle); },
    sifirla: function () { S.skor = [0, 0]; S.yildiz = 0; S.yildizHazir = false; if (K.kok) skorGoster(); }
  };
  if (W.FUTBOL && typeof W.FUTBOL.sistem === 'function') {
    try { W.FUTBOL.sistem('arayuz', sis); } catch (e) { hata(e); }
    // çekirdek baslat'ı çağırmazsa da kurulsun
    if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', function () { setTimeout(hazirla, 0); });
    else setTimeout(hazirla, 0);
  } else {
    // çekirdek yoksa kendi döngümüzle çalış
    var dongu = function () { guvenli(guncelle); requestAnimationFrame(dongu); };
    var ilk = function () { hazirla(); requestAnimationFrame(dongu); };
    if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', ilk); else ilk();
  }
})();
