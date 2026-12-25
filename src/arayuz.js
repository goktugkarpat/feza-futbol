/* Feza Futbol maç arayüzü: skor parçası, PAS / ŞUT, sürükleme çemberi, ipucu eli, gol patlaması, mola, devre arası, maç sonu.
   Yalnız OYUN.hud() okur ve olay dinler; basışları GIRDI (girdi.js) toplar, burası düğmelerin görünüşünü verir. Resimler ikon.js. Giriş ekranı giris.js'tedir.
   Yalnız transform/opacity canlanır; DOM'a değer değişince yazılır. Sahibi: hud. */
(function () {
  'use strict';
  var W = window, D = document, I = W.IKON, K = {}, kok = null, B = 1;
  var S = { durum: '', rakip: 'penguen', skor: [0, 0], gor: [0, 0], devre: 1, kalan: 120, sure: 120, yildiz: 0, hazir: false, altin: false, mola: false, ses: true, tekrar: false };
  var OYNANIR = { oyun: 1, altin: 1 }, HUDLU = { tanitim: 0, oyun: 1, gol: 1, tekrar: 1, mola: 1, altin: 1 };
  function hata(e) { try { if (W.FUTBOL && FUTBOL.hata) FUTBOL.hata('arayuz', e); else console.error(e); } catch (x) { } }
  function dene(f) { try { return f(); } catch (e) { hata(e); } }
  function yay(ad, v) { dene(function () { if (W.OLAY) OLAY.emit(ad, v); }); }
  function dinle(ad, f) { if (W.OLAY) OLAY.on(ad, function (v) { dene(function () { f(v); }); }); }
  function el(etk, s, ic, ana) { var d = D.createElement(etk); d.className = s || ''; if (ic) d.innerHTML = ic; if (ana) ana.appendChild(d); return d; }
  function sinif(d, s, v) { v = !!v; if (d['_' + s] === v) return; d['_' + s] = v; d.classList.toggle(s, v); }
  function tekrarla(d, s) { d.classList.remove(s); void d.offsetWidth; d.classList.add(s); }
  var saat = []; function sonra(f, sn) { var z = setTimeout(function () { dene(f); }, sn * 1000); saat.push(z); return z; }
  function saatSil() { saat.forEach(clearTimeout); saat.length = 0; }
  var bayrak = function (a) { return new RegExp('[?&]' + a + '(=|&|$)').test(location.search); };

  /* ---------- menü düğmeleri: bırakınca çalışır, yanlış/çift dokunuşu yutar ---------- */
  var kilitT = 0; function kilitle(sn) { kilitT = performance.now() + sn * 1000; }
  function dugme(ana, s, ikon, etiket, is) {
    var d = el('button', 'ffd ' + s, '<i>' + I.dugme(ikon) + '</i>', ana), id = null, son = 0; d.type = 'button'; d.setAttribute('aria-label', etiket);
    function calis() { var t = performance.now(); if (t - son < 350 || t < kilitT) return; son = t; yay('arayuz', { ad: 'dugme' }); dene(function () { if (W.SES && SES.kilitAc) SES.kilitAc(); }); dene(is); }
    d.addEventListener('pointerdown', function (e) { e.stopPropagation(); if (id !== null) return; id = e.pointerId; try { d.setPointerCapture(id); } catch (x) { } d.classList.add('bas'); });
    d.addEventListener('pointerup', function (e) { if (e.pointerId !== id) return; id = null; d.classList.remove('bas'); var r = d.getBoundingClientRect(), p = 16; if (e.clientX > r.left - p && e.clientX < r.right + p && e.clientY > r.top - p && e.clientY < r.bottom + p) calis(); });
    ['pointercancel', 'lostpointercapture'].forEach(function (a) { d.addEventListener(a, function (e) { if (e.pointerId === id) { id = null; d.classList.remove('bas'); } }); });
    d.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); e.stopPropagation(); calis(); } });
    return d;
  }
  function oyunDugmesi(ad, s, ic, etiket) { // girdi.js data-ff-dugme'yi okur; biz yalnız ezilmeyi gösteririz
    var d = el('div', 'ffo ' + s, ic, K.kontrol), id = null; d.setAttribute('data-ff-dugme', ad); d.setAttribute('role', 'button'); d.setAttribute('aria-label', etiket);
    d.addEventListener('pointerdown', function (e) { if (id !== null) return; id = e.pointerId; d.classList.add('bas'); tekrarla(d, 'hale'); ipucuBitti(ad); });
    function birak(e) { if (e.pointerId === id) { id = null; d.classList.remove('bas'); } }
    ['pointerup', 'pointercancel'].forEach(function (a) { W.addEventListener(a, birak, true); });
    return d;
  }
  var CEV = 2 * Math.PI * 46;
  function halka(s, r, kal) { return '<svg class="' + s + '" viewBox="0 0 100 100" fill="none" aria-hidden="true"><circle cx="50" cy="50" r="' + r + '" stroke="#2b1540" stroke-width="' + (kal + 4.5) + '"/><circle cx="50" cy="50" r="' + r + '" stroke="#6d5a92" stroke-width="' + kal + '"/><circle class="dol" cx="50" cy="50" r="' + r + '" stroke-width="' + kal + '" stroke-linecap="round" transform="rotate(-90 50 50)" pathLength="100" stroke-dasharray="0 100"/></svg>'; }

  /* ---------- kuruluş ---------- */
  function skorKur(ana, s) {
    var o = { kap: el('div', 'ffs ' + s, '', ana) };
    o.arma = el('div', 'ffs-arma', I.arma('biz'), o.kap); o.biz = el('div', 'ffs-say', '', o.kap);
    o.orta = el('div', 'ffs-orta', halka('ffs-sure', 42, 11) + '<div class="ffs-top">' + I.top('yildiz') + '</div><div class="ffs-dev"><b></b><b></b></div>', o.kap);
    o.onlar = el('div', 'ffs-say', '', o.kap); o.rakip = el('div', 'ffs-arma', '', o.kap); return o;
  }
  function kur() {
    if (kok || !I) return; kok = K.kok = el('div', 'ff', '', D.body); kok.id = 'ff-arayuz';
    K.skor = skorKur(kok, 'hud'); K.dol = K.skor.orta.querySelector('.dol');
    K.dur = dugme(kok, 'dur', 'mola', 'Mola', molaAc);
    K.kontrol = el('div', 'ffk', '', kok);
    K.pas = oyunDugmesi('pas', 'pas', '<i><span class="a">' + I.dugme('pas') + '</span><span class="b">' + I.dugme('miknatis') + '</span></i>', 'Pas');
    K.sut = oyunDugmesi('sut', 'sut', '<div class="sut-isin">' + isin('#ffe14d') + '</div>' + halka('sut-halka', 46, 5) + '<i><span class="a">' + I.dugme('sut') + '</span><span class="b">' + I.dugme('sutYildiz') + '</span></i>', 'Şut');
    K.sutDol = K.sut.querySelector('.dol');
    K.joy = el('div', 'joy', '<div class="joy-t"></div><div class="joy-y"><svg viewBox="0 0 40 40"><path d="M9 25L20 13L31 25" fill="none" stroke="#2b1540" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 25L20 13L31 25" fill="none" stroke="#ffd23a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg></div><div class="joy-p">' + I.top('yildiz') + '</div>', kok);
    K.joyP = K.joy.querySelector('.joy-p'); K.joyY = K.joy.querySelector('.joy-y');
    K.el = el('div', 'ipucu', '<div class="ip-iz"></div><div class="ip-dal"></div><div class="ip-el">' + I.el() + '</div>', kok);
    K.gol = el('div', 'gol', '<div class="gol-p">' + isin('#ffd23a') + '</div><div class="gol-y">' + I.yildiz() + '</div><div class="gol-t"></div>', kok); K.golT = K.gol.querySelector('.gol-t');
    // gol tekrarının film simgesi ve dokununca atlaması tekrar.js'tedir; burada yalnız skor ve düğmeler gizlenir
    // devre arası: karakterler görünür kalsın; büyük skor üstte, ▶ sağ altta (halkası dolunca kendiliğinden devam)
    K.devre = el('div', 'ekr devre', '', kok); K.dSkor = skorKur(K.devre, 'buyuk'); K.devam = dugme(K.devre, 'devam', 'oynat', 'Devam', devam); K.devam.insertAdjacentHTML('afterbegin', halka('devam-h', 46, 5));
    K.devre.addEventListener('pointerdown', function () { if (performance.now() > kilitT) devam(); });
    // mola
    K.mola = el('div', 'ekr mola', '', kok); var k = el('div', 'kart', '', K.mola); dugme(k, 'm1', 'oynat', 'Devam', molaKapat);
    var r = el('div', 'sira', '', k); dugme(r, 'm2', 'yeniden', 'Yeniden başla', function () { molaBitir(); basla(); }); K.sesD = dugme(r, 'm2', 'ses', 'Ses', function () { sesAyarla(!S.ses); }); dugme(r, 'm2', 'ev', 'Ana ekran', function () { molaBitir(); eve(); });
    K.mola.addEventListener('pointerdown', function (e) { if (e.target === K.mola && performance.now() > kilitT) molaKapat(); });
    // maç sonu
    K.son = el('div', 'ekr son', '', kok); K.sSkor = skorKur(K.son, 'buyuk'); K.odul = el('div', 'odul', '', K.son);
    var a = el('div', 'alt', '', K.son); dugme(a, 's2', 'ev', 'Ana ekran', eve); dugme(a, 's1', 'yeniden', 'Bir daha', basla);
    try { if (localStorage.getItem('ff-ses') === '0' && !bayrak('sessiz')) sesAyarla(false); } catch (e) { }
    rakip(S.rakip); skorYaz(true); olc(); W.addEventListener('resize', olc); W.addEventListener('orientationchange', olc);
    D.addEventListener('visibilitychange', function () { if (D.hidden && OYNANIR[S.durum] && !S.mola) molaAc(); });
  }
  function isin(renk) { var s = '<svg viewBox="-50 -50 100 100" aria-hidden="true">'; for (var i = 0; i < 12; i++) s += '<path d="M0 0L-7 -49Q0 -54 7 -49Z" transform="rotate(' + i * 30 + ')" fill="' + (i % 2 ? '#fff6c8' : renk) + '"/>'; return s + '</svg>'; }
  function olc() { var w = W.innerWidth, h = W.innerHeight; B = Math.max(.56, Math.min(1.15, Math.min(w / 1194, h / 1024))); kok.style.setProperty('--b', B.toFixed(3)); kok.classList.toggle('kisa', h < 520); kok.classList.toggle('dik', h > w); }

  /* ---------- skor ---------- */
  function rakip(ad) { if (!ad || !I) return; S.rakip = ad; [K.skor, K.dSkor, K.sSkor].forEach(function (o) { if (o && o.r !== ad) { o.r = ad; o.rakip.innerHTML = I.madalyon(ad); } }); }
  function sayiYaz(d, n) { if (d._n !== n) { d._n = n; d.innerHTML = I.rakam(n); } }
  function skorYaz(hepsi) { var o = K.skor; sayiYaz(o.biz, S.gor[0]); sayiYaz(o.onlar, S.gor[1]); if (hepsi) [K.dSkor, K.sSkor].forEach(function (o) { sayiYaz(o.biz, S.skor[0]); sayiYaz(o.onlar, S.skor[1]); }); }
  function gol(v) { // yıldız-top patlar, skora uçar, rakam büyüyüp hoplar
    var biz = !v || v.takim === 'biz', i = biz ? 0 : 1; if (v && v.skor) { S.skor = v.skor.slice(); } S.gor = S.skor.slice(); S.gor[i] = Math.max(0, S.gor[i] - 1); skorYaz(true);
    K.golT.innerHTML = biz ? I.top(v && v.yildiz ? 'gokkusagi' : 'yildiz') : I.madalyon(S.rakip);
    var G = Math.min(W.innerHeight * .24, W.innerWidth * .3), Y = K.skor.kap.getBoundingClientRect().bottom + 10 + .82 * G; K.gol.style.setProperty('--g', G.toFixed(0) + 'px'); K.gol.style.top = Y.toFixed(0) + 'px'; // ışınların en geniş hâli bile skorun altında kalır
    // golcü yıldızın arkasında kalacaksa patlama yana kayar
    var X = W.innerWidth / 2, q = dene(function () { var k = v && v.kim, p = OYUN.oyuncuKonum(k && k.kim || k); return p && W.KAMERA && KAMERA.ekran({ x: p.x, y: 1, z: p.z }); });
    if (q && Math.abs(q.x - X) < G * .85 && Math.abs(q.y - Y) < G * .95) X = q.x > X ? q.x - G * 1.05 : q.x + G * 1.05; K.gol.style.left = X.toFixed(0) + 'px';
    var h = (biz ? K.skor.biz : K.skor.onlar).getBoundingClientRect(); K.gol.style.setProperty('--gx', (h.left + h.width / 2 - X).toFixed(0) + 'px'); K.gol.style.setProperty('--gy', (h.top + h.height / 2 - Y).toFixed(0) + 'px');
    K.gol.className = 'gol ' + (biz ? 'biz' : 'onlar'); void K.gol.offsetWidth; K.gol.classList.add('acik'); golSaat = GOL_SN; golKim = i; K.gol.style.setProperty('--t', '0s');
  }
  var GOL_SN = .5, golSaat = 0, golKim = 0;
  function golVar() { golSaat = 0; K.gol.className = 'gol'; S.gor = S.skor.slice(); skorYaz(); tekrarla(golKim ? K.skor.onlar : K.skor.biz, 'hop'); }

  /* ---------- durumlar ---------- */
  function oynar() { return OYNANIR[S.durum] && !S.mola && !S.tekrar; }
  function durum(d) {
    var o = S.durum; if (d === 'mola') { S.mola = true; } else { S.durum = d; S.mola = false; }
    if (d === o && d !== 'mola') { goster(); return; }
    if (d === 'tanitim' || d === 'baslik') { saatSil(); S.skor = [0, 0]; S.gor = [0, 0]; S.altin = false; skorYaz(true); K.son.classList.remove('dugmeli'); K.odul.innerHTML = ''; K.gol.className = 'gol'; golSaat = 0; oy.kalan = -1; }
    if (d !== 'gol' && d !== 'mola' && o === 'gol') { K.gol.className = 'gol'; if (golSaat) golVar(); }
    if (d === 'tanitim' || (d === 'oyun' && o !== 'gol' && o !== 'tekrar' && o !== 'devre' && o !== 'mola')) yil0 = kupaYildiz(S.rakip); // maç başındaki yıldız sayısı
    if (d === 'altin') { S.altin = true; tekrarla(K.skor.orta, 'hop'); }
    if (d === 'devre') { S.gor = S.skor.slice(); skorYaz(true); kilitle(.6); devreT = 0; }
    if (d === 'bitti') { S.gor = S.skor.slice(); skorYaz(true); kilitle(1.4); K.son.classList.remove('dugmeli'); sonra(function () { K.son.classList.add('dugmeli'); }, 1.6); sonuc(null); }
    goster();
  }
  function goster() {
    var d = S.durum; S.tekrar = d === 'tekrar' || !!(W.TEKRAR && TEKRAR.aktif); sinif(kok, 'hudlu', HUDLU[d]); sinif(kok, 'oynar', oynar()); sinif(kok, 'altin', S.altin); sinif(kok, 'filmde', S.tekrar);
    sinif(K.devre, 'acik', d === 'devre' && !S.mola); sinif(K.mola, 'acik', S.mola); sinif(K.son, 'acik', d === 'bitti');
    if (!oynar()) { ['bas', 'hale'].forEach(function (s) { K.pas.classList.remove(s); K.sut.classList.remove(s); }); ipucuGizle(); }
  }
  function sonuc(v) { // kupa olayı gelince ödüller; gelmezse yalnız kazanan belli olur
    var kz = v && v.kazanan || (S.skor[0] > S.skor[1] ? 'biz' : S.skor[1] > S.skor[0] ? 'onlar' : ''); if (v && v.skor) { S.skor = v.skor.slice(); S.gor = S.skor.slice(); skorYaz(true); }
    sinif(K.sSkor.kap, 'k0', kz === 'biz'); sinif(K.sSkor.kap, 'k1', kz === 'onlar'); if (!v) return;
    if (typeof v.oncekiYildiz === 'number') yil0 = v.oncekiYildiz;
    var P = []; if (kz === 'biz') { P.push(I.kupa(v.rakip || S.rakip) + '<div class="od-y">' + [0, 1, 2].map(function (i) { return '<span class="' + (i < yil0 ? 'dolu' : '') + '">' + I.yildiz(true) + '<b>' + I.yildiz() + '</b></span>'; }).join('') + '</div>'); if (v.yeniTop) P.push(I.top(v.yeniTop === true ? 'yildiz' : v.yeniTop)); } else P.push(I.madalya());
    K.odul.innerHTML = ''; P.forEach(function (h, i) { var o = el('div', 'od' + (i || v.yeniKupa ? ' yeni' : ''), '<div class="od-i">' + isin('#ffd23a') + '</div><div class="od-n">' + h + '</div>', K.odul); o.style.setProperty('--g', (.9 + i * .7) + 's'); });
    if (kz === 'biz') sonra(function () { yildizUc(v); }, 1.9);
  }
  /* kupa yıldızları: kazanılan yıldız skordan kalkar, ekranın üst şeridinden uçup kupadaki yuvasına konar (yüzlerin üstünden geçmez, dokunuşu engellemez) */
  var yil0 = 0;
  function kupaYildiz(r) { return dene(function () { var n = W.MV && MV.kupaYildiz ? +MV.kupaYildiz(r) : 0; return Math.max(0, Math.min(3, n | 0)); }) || 0; }
  function yildizUc(v) {
    if (S.durum !== 'bitti') return; var n = v.yildiz !== undefined && v.yildiz !== true && v.yildiz !== false ? Math.max(0, Math.min(3, v.yildiz | 0)) : kupaYildiz(v.rakip || S.rakip), Y = K.odul.querySelectorAll('.od-y span'), i = n - 1;
    for (var j = 0; j < i; j++) if (Y[j]) Y[j].classList.add('dolu'); if (n <= yil0 || !Y[i]) return;
    var a = K.sSkor.arma.getBoundingClientRect(), b = Y[i].getBoundingClientRect(), g = a.width * .8, x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.left + b.width / 2, y1 = b.top + b.height / 2, u = el('div', 'uc-y', I.yildiz(), K.son); u.style.width = g + 'px'; u.style.left = u.style.top = -g / 2 + 'px';
    function kon() { if (u.parentNode) u.remove(); if (S.durum !== 'bitti') return; Y[i].classList.add('dolu', 'yeniy'); yay('arayuz', { ad: 'kupaYildiz', n: n }); if (n === 3) K.odul.firstChild.classList.add('yeni', 'tam'); }
    if (!u.animate) return kon(); var K0 = [], q, t; for (q = 0; q <= 12; q++) { t = q / 12; var e = t * t * (3 - 2 * t); K0.push({ transform: 'translate(' + (x0 + (x1 - x0) * e).toFixed(1) + 'px,' + (y0 + (y1 - y0) * e * e * e).toFixed(1) + 'px) scale(' + (t < .2 ? .3 + t * 5 : 1.3 - (t - .2) / .8 * (1.3 - b.width / g)).toFixed(3) + ') rotate(' + (e * 360).toFixed(0) + 'deg)' }); }
    var A = u.animate(K0, { duration: 950, fill: 'forwards' }); A.onfinish = kon; A.oncancel = function () { u.remove(); };
  }
  var devreT = 0;
  function devam() { if (S.durum !== 'devre') return; dene(function () { if (W.OYUN && OYUN.devam) OYUN.devam(); }); }
  function basla() { S.skor = [0, 0]; dene(function () { OYUN.basla(S.rakip); }); }
  function eve() { dene(function () { OYUN.baslik(); }); }
  function molaAc() { if (S.mola || !(OYNANIR[S.durum] || S.durum === 'gol')) return; kilitle(.35); dene(function () { OYUN.mola(true); }); S.mola = true; goster(); }
  function molaBitir() { dene(function () { OYUN.mola(false); }); S.mola = false; goster(); }
  function molaKapat() { if (S.mola) molaBitir(); }
  function sesAyarla(v) { S.ses = v; K.sesD.firstChild.innerHTML = I.dugme(v ? 'ses' : 'sessiz'); dene(function () { if (W.SES && SES.ayarla) SES.ayarla(v); }); if (!bayrak('sessiz')) try { localStorage.setItem('ff-ses', v ? '1' : '0'); } catch (e) { } }

  /* ---------- sürükleme çemberi ---------- */
  function joyCiz() {
    var g = W.GIRDI, j = g && g.joy, a = !!(j && j.aktif && oynar()); sinif(K.joy, 'acik', a); if (!a) return;
    var dx = j.x - j.ox, dy = j.y - j.oy, u = Math.sqrt(dx * dx + dy * dy), R = 62 * B, k = u > R ? R / u : 1;
    K.joy.style.transform = 'translate3d(' + (j.ox | 0) + 'px,' + (j.oy | 0) + 'px,0)'; K.joyP.style.transform = 'translate3d(' + (dx * k).toFixed(1) + 'px,' + (dy * k).toFixed(1) + 'px,0) rotate(' + (dx * 1.6).toFixed(0) + 'deg)';
    sinif(K.joyY, 'acik', u > 12); if (u > 12) K.joyY.style.transform = 'rotate(' + (Math.atan2(dx, -dy) * 57.296).toFixed(0) + 'deg)';
  }

  /* ---------- ipucu eli: sürükle → ŞUT → PAS; her biri bir kez, başarınca gider ---------- */
  var ip = { adim: 9, t: 0, sur: 0, acik: '', sutsuz: 0 }, ADIM = ['surukle', 'sut', 'pas'];
  function ipucuOku() { var n = 0; dene(function () { var o = W.KAYIT && KAYIT.oku && KAYIT.oku(); n = o && +o.ipucu || 0; }); if (!n) try { n = +localStorage.getItem('ff-ipucu') || 0; } catch (e) { } ip.kapali = bayrak('oto') && !bayrak('ipucu'); ip.adim = ip.kapali ? 9 : bayrak('ipucu') ? 0 : n; ip.t = 0; ip.sur = 0; }
  function ipucuYaz() { if (bayrak('sessiz')) return; try { localStorage.setItem('ff-ipucu', ip.adim); } catch (e) { } }
  function ipucuGizle() { if (!ip.acik) return; ip.acik = ''; K.el.className = 'ipucu'; }
  function ipucuBitti(ad) { if (ad === 'sut') { ip.sutsuz = 0; if (ip.adim !== 1) { if (ip.acik === 'sut') ipucuGizle(); return; } } if (ADIM[ip.adim] !== ad || !oynar()) return; ip.adim++; ip.t = -2.5; ipucuGizle(); ipucuYaz(); }
  function ipucu(dt) {
    if (ip.kapali || !oynar()) return; var g = W.GIRDI, a = ADIM[ip.adim]; ip.t += dt;
    // şutu unutan çocuk: 20 sn ŞUT'a basılmadıysa ve top bizdeyken kaleye 8 m'den yakınsak el ŞUT'u yeniden gösterir (basınca gider, sayaç baştan)
    if (g && g.sut && g.sut.tutuluyor) ipucuBitti('sut'); else ip.sutsuz += dt;
    if (ip.adim !== 1 && ip.sutsuz > 20) { var yakin = S.sahip !== 'onlar' && S.x > (ip.acik === 'sut' ? 3.5 : 5); if (yakin && (S.sahip === 'biz' || ip.acik === 'sut')) { ipucuKoy('sut'); return; } if (ip.acik === 'sut') ipucuGizle(); }
    if (ip.adim > 2) return;
    if (a === 'surukle') { if (g && g.joy && g.joy.aktif && (Math.abs(g.x) + Math.abs(g.z)) > .3) { ip.sur += dt; if (ip.sur > .7) { ipucuBitti(a); return; } } }
    var uygun = ip.t > .8 && (a === 'surukle' || (S.sahip === 'biz' && (a === 'pas' || S.x > -2 || ip.t > 8)));
    if (!uygun) { if (ip.acik && a !== 'surukle' && S.sahip === 'onlar') ipucuGizle(); return; } ipucuKoy(a);
  }
  function ipucuKoy(a) {
    if (ip.acik === a) return; ip.acik = a;
    var x = W.innerWidth * .07 + 34 * B, y = W.innerHeight - 64 - 128 * B; if (a !== 'surukle') { var r = K[a].getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
    K.el.style.transform = 'translate3d(' + x.toFixed(0) + 'px,' + y.toFixed(0) + 'px,0)'; K.el.className = 'ipucu acik ' + a; yay('ipucu', { adim: a });
  }

  /* ---------- her kare ---------- */
  var oy = { yil: -1, kalan: -1, dev: -1 }, karsi = 0;
  function herKare(dt) {
    if (!kok) return; dt = Math.min(dt || .016, .1); var h = null; if (W.OYUN && OYUN.hud) try { h = OYUN.hud(); } catch (e) { h = null; }
    if (h) {
      if (h.durum && h.durum !== S.durum && !S.mola) durum(h.durum); if (h.rakip && h.rakip !== S.rakip) rakip(h.rakip);
      if (h.skor && (h.skor[0] !== S.skor[0] || h.skor[1] !== S.skor[1])) { S.skor = [h.skor[0], h.skor[1]]; if (!golSaat) S.gor = S.skor.slice(); skorYaz(true); }
      S.kalan = h.kalan; S.sure = h.devreSure || S.sure; S.yildiz = h.yildiz || 0; S.sahip = h.sahip; S.x = h.kontrolPoz ? h.kontrolPoz.x : 0; if (h.altin !== undefined) S.altin = !!h.altin; S.devre = h.devre || 1;
      var y = h.yildizHazir ? 100 : Math.round(Math.min(1, S.yildiz) * 50) * 2; if (y !== oy.yil) { if (y > oy.yil && oy.yil >= 0) tekrarla(K.sut, 'art'); oy.yil = y; K.sutDol.setAttribute('stroke-dasharray', y + ' 100'); K.sutDol.style.opacity = y ? 1 : 0; }
      if (!!h.yildizHazir !== S.hazir) { S.hazir = !!h.yildizHazir; sinif(K.sut, 'yildizli', S.hazir); if (S.hazir) tekrarla(K.sut, 'hop'); }
      var kal = S.altin ? 100 : Math.ceil(Math.max(0, S.kalan / S.sure) * 100); if (kal !== oy.kalan) { oy.kalan = kal; K.dol.setAttribute('stroke-dasharray', kal + ' 100'); sinif(K.skor.orta, 'az', !S.altin && S.kalan <= 15); }
      if (S.devre !== oy.dev) { oy.dev = S.devre; [K.skor, K.dSkor].forEach(function (o) { var b = o.orta.querySelectorAll('b'); b[0].className = 'v'; b[1].className = S.devre > 1 ? 'v' : ''; }); }
      if (S.sahip === 'onlar') karsi = Math.min(.3, karsi + dt); else if (S.sahip === 'biz') karsi = 0; sinif(K.pas, 'kap', karsi > .18);
      var g = h.sutGuc > .05 ? Math.min(1, h.sutGuc) : 0; if (Math.abs(g - (oy.g || 0)) > .04 || (!g && oy.g)) { oy.g = g; K.sut.style.setProperty('--guc', g.toFixed(2)); }
      sinif(kok, 'altin', S.altin);
    }
    if (golSaat > 0) { if ((golSaat -= dt) <= 0) golVar(); else K.gol.style.setProperty('--t', (golSaat - GOL_SN).toFixed(3) + 's'); } // patlama oyun saatine bağlı: yakın plan (.6 sn) başlamadan biter
    if (S.durum === 'devre') { devreT = Math.min(1, devreT + dt / 4); K.devam.querySelector('.dol').setAttribute('stroke-dasharray', Math.round(devreT * 100) + ' 100'); }
    joyCiz(); ipucu(dt);
  }
  W.ARAYUZ = { kur: kur, herKare: herKare, olc: olc, oge: K, ipucuSifirla: function () { ip.kapali = false; ip.adim = 0; ip.t = 0; ip.sur = 0; ip.sutsuz = 0; }, _ip: ip, kapali: function () { return S.mola; }, _S: S };
  dinle('durum', durum); dinle('rakip', function (v) { rakip(v && v.rakip || v); }); dinle('gol', gol); dinle('kupa', sonuc); dinle('tekrar', function () { if (kok) goster(); });
  var kuruldu = false; function hazirla() { if (kuruldu) return; kuruldu = true; dene(kur); ipucuOku(); durum(W.OYUN && OYUN.durum || 'baslik'); }
  if (W.FUTBOL && FUTBOL.sistem) FUTBOL.sistem('arayuz', { sira: 80, kur: hazirla, baslat: hazirla, herKare: herKare, sifirla: function () { } });
  else hazirla();
})();
