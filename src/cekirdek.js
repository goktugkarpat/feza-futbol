/* Çekirdek: MV (ortak araçlar, PU'daki gibi), FUTBOL (sistemler, döngü, açılış), OLAY, ZAMAN, SAHNE. Klasik betik; ES module yok. Sahibi: motor. */
(function () {
  'use strict';
  var ADIM = 1 / 60, Q = new URLSearchParams(location.search), dokunmatik = /iPad|iPhone|Android/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
  var MV = window.MV = {
    q: Q, sessiz: Q.has('sessiz'), oto: Q.has('oto'), pc: Q.has('pc') || (!Q.has('ipad') && !dokunmatik), surum: window.MV_SURUM || '',
    hatalar: [], eksik: [], hazir: false, kalite: 1, ctx: null, model: window.MV_MODEL = window.MV_MODEL || {}
  };
  /* ---------- hatalar: oyun durmaz, listeye yazılır ---------- */
  function hata(yer, e) {
    if (e === undefined) { e = yer; yer = ''; }
    var s = ((yer ? yer + ': ' : '') + (e && (e.stack || e.message) || e)).split('\n').slice(0, 4).join(' | ').slice(0, 500);
    if (MV.hatalar.indexOf(s) < 0 && MV.hatalar.length < 40) { MV.hatalar.push(s); console.error('[FUTBOL] ' + s); }
  }
  MV.hata = function (e, yer) { hata(yer || '', e); };                 // PU sırası (e, yer); FUTBOL.hata(yer, e)
  addEventListener('error', function (e) { if (e.error || e.message) hata('pencere' + (e.filename ? ' ' + e.filename.split('/').pop() + ':' + e.lineno : ''), e.error || e.message); }); addEventListener('unhandledrejection', function (e) { hata('söz', e.reason || 'bilinmiyor'); });
  /* ---------- olay hattı: OLAY.on/emit = MV.on/olay (aynı hat) ---------- */
  var dinle = {};
  var OLAY = window.OLAY = {
    on: function (ad, f) { (dinle[ad] = dinle[ad] || []).push(f); return function () { OLAY.off(ad, f); }; },
    off: function (ad, f) { var a = dinle[ad], i = a ? a.indexOf(f) : -1; if (i >= 0) { a = dinle[ad] = a.slice(); a.splice(i, 1); } },
    once: function (ad, f) { var k = OLAY.on(ad, function (v) { k(); f(v); }); return k; },
    emit: function (ad, v) { var a = dinle[ad]; if (a) for (var i = 0; i < a.length; i++) try { a[i](v); } catch (e) { hata('olay ' + ad, e); } }
  };
  MV.on = OLAY.on; MV.olay = OLAY.emit;
  /* ---------- küçük araçlar ---------- */
  MV.kis = function (x, a, b) { return x < a ? a : x > b ? b : x; }; MV.kar = function (a, b, t) { return a + (b - a) * t; };
  MV.yum = function (a, b, x) { x = MV.kis((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  MV.yak = function (a, b, hiz, dt) { return a + (b - a) * (1 - Math.exp(-hiz * dt)); };
  MV.rasgele = function (tohum) { var s = (tohum | 0) || 1; return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  MV.rnd = MV.rasgele(Q.has('tohum') || MV.sessiz ? +(Q.get('tohum') || 7) : (Date.now() & 0xffffff));
  /* oyun dosyasının adresi; yayında sürüm damgası ekler (eski önbellekten eski dosya gelmesin). Sonradan dosya yükleyen herkes bunu kullanır: s.src = MV.yol('sesler/x.js') */
  MV.yol = function (u) { return MV.surum && /^https?:$/.test(location.protocol) ? u + (u.indexOf('?') < 0 ? '?' : '&') + 's=' + MV.surum : u; };

  /* ---------- URL bayrakları (FUTBOL.bayrak) ---------- */
  var B = { sessiz: false, atla: false, oto: false, hiz: 1, rakip: null, sure: null, test: false };
  Q.forEach(function (v, k) { B[k] = v === '' ? true : v; });
  B.hiz = MV.kis(parseFloat(B.hiz) || 1, .25, 16); B.sure = parseFloat(B.sure) || null; if (!/^(ayi|penguen|tavsan)$/.test(B.rakip)) B.rakip = null;

  /* ---------- zaman ---------- */
  var yavasK = 1, yavasKalan = 0, donKalan = 0;
  var ZAMAN = window.ZAMAN = {
    t: 0, gercekT: 0, dt: ADIM, adim: ADIM, gercekDt: ADIM, olcek: 1, kare: 0,      // t: oyun süresi · dt: bu adımın oyun süresi (ağır çekimde küçülür)
    yavas: function (k, sn) { yavasK = MV.kis(k == null ? .35 : k, .05, 1); yavasKalan = sn == null ? .6 : sn; },
    don: function (sn) { donKalan = Math.max(donKalan, sn || 0); }                  // vuruş donması: guncelle durur, herKare sürer
  };
  MV.zaman = { get t() { return ZAMAN.t; }, get gercek() { return ZAMAN.gercekT; }, get olcek() { return ZAMAN.olcek; } };

  /* ---------- iş bölücü: uzun iş ekranı dondurmasın ----------
     await MV.nefes(ms): bu parçada ms'den çok çalışıldıysa ara verir. Açılışta 9 ms, girişte/molada 4, maçta 2,5; 0 = kesin ara ver. Ekran kartına çizen parça bir nefesin hemen ardından gelsin. */
  var kanal = new MessageChannel(), bek = [], dilim = 0, pompa = false, sonKare = 0, donguT = -1e9;
  function dongude() { return !document.hidden && performance.now() - donguT < 250; }
  function uyandir() { var f = bek.shift(); dilim = performance.now(); if (f) f(); }
  function iste() {
    if (pompa) return; pompa = true; var t = performance.now(); if (t - sonKare < 50 || document.hidden) return kanal.port2.postMessage(0);
    var bir = function () { if (!bir) return; bir = null; clearTimeout(z); sonKare = performance.now(); kanal.port2.postMessage(0); }, z = setTimeout(function () { bir && bir(); }, 60); requestAnimationFrame(function () { bir && bir(); });
  }
  kanal.port1.onmessage = function () { pompa = false; if (!bek.length) return; uyandir(); if (bek.length && !dongude()) iste(); };
  setInterval(function () { if (bek.length && !dongude()) iste(); }, 200);          // döngü durursa (arka plan, elle deneme) bekleyen iş kalmasın
  MV.nefes = function (ms) {
    if (ms === undefined) ms = !MV.hazir ? 9 : /^(baslik|mola|devre|bitti)$/.test(FUTBOL.durumu) ? 4 : 2.5; if (ms > 0 && performance.now() - dilim < ms) return Promise.resolve();
    return new Promise(function (t) { bek.push(t); if (!dongude()) iste(); });
  };
  /* dosya yüklenirken yapılan ağır kurulum: MV.kurBol(function* () { … yield; … }) */
  MV.kurulum = []; MV.kurBol = function (g) { if (MV.parcali) MV.kurulum.push(g); else for (var i = g(); !i.next().done;); };
  MV.kurulumBitir = async function (pay) { var n = MV.kurulum.length, k = 0; while (MV.kurulum.length) { try { for (var i = MV.kurulum.shift()(); !i.next().done;) await MV.nefes(); } catch (e) { hata('kurulum', e); } if (pay) pay(++k / n); await MV.nefes(); } };
  MV.hazirlik = [];                                                  // perde altında sırayla beklenecek ek hazırlıklar: MV.hazirlik.push(async function (ctx) { … })
  MV.b64 = async function (b) { var n = b.length, u = new Uint8Array(n / 4 * 3 - (b.endsWith('==') ? 2 : b.endsWith('=') ? 1 : 0)), P = 65536; for (var i = 0, y = 0; i < n; i += P) { var s = atob(b.substr(i, P)), m = s.length; for (var j = 0; j < m; j++) u[y++] = s.charCodeAt(j); await MV.nefes(); } return u; };
  /* betik indir (bir kez); olmayan dosya hata sayılmaz, false döner */
  MV.betik = function (u) { return new Promise(function (t) { var e = document.createElement('script'); e.async = true; e.src = MV.yol(u); e.onload = function () { t(true); }; e.onerror = function () { t(false); }; document.body.appendChild(e); }); };
  /* model/<ad>.js → MV_MODEL.<ad> = base64 GLB; yalnız gerekince iner */
  var inen = {};
  MV.modelGetir = function (ad) { return MV.model[ad] ? Promise.resolve() : inen[ad] || (inen[ad] = MV.betik('model/' + ad + '.js').then(function (o) { inen[ad] = null; if (!o) MV.eksik.push(ad); })); };
  MV.modelYukle = async function (ad) {
    await MV.modelGetir(ad); var b = MV.model[ad]; if (!b) return null; MV.model[ad] = null; // metin kopyası bellekte durmasın
    var u = await MV.b64(b), y = new THREE.GLTFLoader(); if (THREE.MeshoptDecoder) y.setMeshoptDecoder(THREE.MeshoptDecoder); await MV.nefes(0); var g = await y.parseAsync(u.buffer, ''); await MV.nefes(0); return g;
  };
  /* iPad'in üst saat şeridi ve alt ana ekran çizgisi: {ustPx, altPx} içinde dokunulacak/önemli şey olmaz. &serit gösterir */
  MV.guvenli = { ustPx: 36, altPx: 64 };
  function guvenliOlc() {
    if (!document.body) return; var g = MV.guvenli, d = document.createElement('div'); d.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)'; document.body.appendChild(d);
    var k = getComputedStyle(d), u = parseFloat(k.paddingTop) || 0, b = parseFloat(k.paddingBottom) || 0; d.remove(); g.ustPx = Math.max(u, 24) + 12; g.altPx = Math.max(b + 44, 64);
    if (Q.has('serit')) { var e = document.getElementById('serit') || document.body.appendChild(document.createElement('div')); e.id = 'serit'; e.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:99;box-sizing:border-box;border:solid #0009;border-width:' + g.ustPx + 'px 0 ' + g.altPx + 'px'; }
  }

  /* ---------- çizici, sahne, kamera (hemen kurulur: MV.ctx ve SAHNE dosyalar yüklenirken hazırdır) ---------- */
  var kap = document.getElementById('sahne') || document.body.insertBefore(Object.assign(document.createElement('div'), { id: 'sahne' }), document.body.firstChild);
  kap.style.cssText += ';position:fixed;inset:0;z-index:0;touch-action:none';
  var sahne = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(30, 4 / 3, .3, 400), r = null;
  sahne.background = new THREE.Color('#8fd3f4'); kamera.position.set(0, 8, 15.6); kamera.lookAt(0, .4, 0); sahne.add(kamera);
  try { r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: MV.sessiz }); } catch (e) { hata('ekran kartı', e); }
  if (r) {
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.debug.checkShaderErrors = Q.has('denetle');   // &denetle: gölgelendirici hatasını konsola yazar
    r.domElement.id = 'ff-tuval'; r.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none'; kap.appendChild(r.domElement);
    r.domElement.addEventListener('contextmenu', function (e) { e.preventDefault(); }); r.domElement.addEventListener('webglcontextlost', function (e) { e.preventDefault(); yenile(); });
  }
  (function (e) { if (e) e.classList.add('canli'); })(document.getElementById('acilis'));   // perdedeki top şimdi zıplamaya başlar
  MV.ctx = { cizici: r, sahne: sahne, kamera: kamera, dtGercek: 0 };
  window.SAHNE = { sahne: sahne, kamera: kamera, cizici: r, renderer: r, tuval: r && r.domElement, ekle: function (o) { sahne.add(o); return o; }, cikar: function (o) { sahne.remove(o); } };
  function boyut() {
    var w = MV.en = kap.clientWidth || innerWidth, h = MV.boy = kap.clientHeight || innerHeight;
    if (MV.ekranOlcu) MV.ekranOlcu.value.x = h; kamera.aspect = w / h; kamera.updateProjectionMatrix(); guvenliOlc();
    if (r) { r.setPixelRatio(Math.min(devicePixelRatio || 1, MV.pc ? 3 : 2) * MV.kalite); r.setSize(w, h, false); }
    for (var i = 0; i < S.length; i++) if (S[i].s.boyut && S[i].hazir) try { S[i].s.boyut(w, h); } catch (e) { hata(S[i].ad + '.boyut', e); }
  }

  /* ---------- sistemler ----------
     FUTBOL.sistem(ad, {sira, async kur(ctx), guncelle(dt), herKare(dtGercek), sifirla(), boyut(w,h)})
       guncelle: oyun adımı, dt ≤ 1/60 (60 Hz'de tam 1/60; ağır çekimde küçülür, donmada ve molada çağrılmaz). Hep verilen dt'yi kullan.
       herKare : ekrana her çizimden önce bir kez, gerçek süreyle (molada ve ağır çekimde de)
     FUTBOL.tekrar doğruyken 'oyun' sisteminin guncelle'si çağrılmaz (gol tekrarı).
     MV.ekle({ad, sira, kur, guncelle(dt,t)}): PU biçimi; guncelle çizimden önce kare başına bir kez, oyun süresiyle. */
  var S = [], M = [], SIRA = { girdi: 10, oyun: 20, karakter: 30, karakterler: 30, saha: 40, efekt: 50, kamera: 60, ses: 70, arayuz: 80 }, basladi = false, birik = 0;
  function sirala(a, b) { return a.sira - b.sira; }
  async function kurBir(k) {
    if (k.basladi) return; k.basladi = true; var f = k.s.kur || k.s.baslat;
    try { if (f) await sinirli(f.call(k.s, MV.ctx), k.ad); k.hazir = true; if (k.s.boyut) k.s.boyut(MV.en, MV.boy); } catch (e) { hata(k.ad + '.kur', e); k.hazir = true; }
  }
  function sinirli(soz, ad) { if (!soz || !soz.then) return soz; return Promise.race([soz, new Promise(function (t) { setTimeout(function () { t('gec!'); }, 45000); })]).then(function (s) { if (s === 'gec!') hata('hazırlık bitmedi, beklenmiyor', ad); }); }
  MV.ekle = function (m) { var k = { ad: m.ad, sira: m.sira || 50, s: m, hazir: false }; M.push(k); M.sort(sirala); if (basladi) kurBir(k); };
  function bilgiOyun() { try { return window.OYUN && OYUN.bilgi ? OYUN.bilgi() : null; } catch (e) { hata('OYUN.bilgi', e); return null; } }
  var fps = 60, fN = 0, fT = 0;
  var FUTBOL = window.FUTBOL = {
    surum: 2, bayrak: B, durumu: 'baslik', skor: [0, 0], sure: 0, devre: 1, rakip: B.rakip, kontrol: null, tekrar: false, top: { x: 0, y: .3, z: 0 },
    sahne: sahne, kamera: kamera, renderer: r, hata: hata,
    sistem: function (ad, s) {
      if (!s) return; for (var i = 0; i < S.length; i++) if (S[i].ad === ad) { hata('sistem', 'aynı adla iki kez kayıt: ' + ad); return; }
      var k = { ad: ad, sira: s.sira || SIRA[ad] || 55, s: s, hazir: false }; S.push(k); S.sort(sirala); if (basladi) kurBir(k);
    },
    sifirla: function () { ZAMAN.olcek = 1; yavasKalan = donKalan = 0; for (var i = 0; i < S.length; i++) if (S[i].s.sifirla) try { S[i].s.sifirla(); } catch (e) { hata(S[i].ad + '.sifirla', e); } },
    adim: function (sn) { var n = Math.max(1, Math.round((sn || ADIM) / ADIM)); for (var i = 0; i < n; i++) { ilerle(ADIM); herKare(ADIM); } FUTBOL.ciz(); return 0; },   // deneme: eşzamanlı ilerlet + bir kare çiz
    ciz: function () { modulKare(); if (r && !MV.kayip) try { r.render(sahne, kamera); } catch (e) { hata('ciz', e); } },
    bilgi: function () {
      var o = { durum: FUTBOL.durumu, skor: FUTBOL.skor.slice(), sure: FUTBOL.sure, devre: FUTBOL.devre, rakip: FUTBOL.rakip }; Object.assign(o, bilgiOyun());
      o.hatalar = MV.hatalar.slice(); o.eksik = MV.eksik.slice(); o.fps = Math.round(fps); o.cizim = r ? r.info.render.calls : 0; o.ucgen = r ? r.info.render.triangles : 0; o.doku = r ? r.info.memory.textures : 0; o.kalite = MV.kalite; o.t = +ZAMAN.t.toFixed(2);
      o.sistemler = S.map(function (k) { return k.ad; }); return o;
    }
  };
  /* bir oyun adımı: dtG gerçek süre (≤ 1/60) */
  function ilerle(dtG) {
    if (donKalan > 0) { donKalan -= dtG; ZAMAN.olcek = 0; return; }
    if (yavasKalan > 0) { yavasKalan -= dtG; ZAMAN.olcek = yavasK; } else ZAMAN.olcek = 1;
    if (FUTBOL.durumu === 'mola') return;
    var dt = ZAMAN.dt = dtG * ZAMAN.olcek; ZAMAN.t += dt; ZAMAN.kare++; birik += dt;
    for (var i = 0; i < S.length; i++) { var k = S[i]; if (k.hazir && k.s.guncelle && !(FUTBOL.tekrar && k.ad === 'oyun')) try { k.s.guncelle(dt); } catch (e) { hata(k.ad + '.guncelle', e); } }
  }
  function herKare(dtG) {
    ZAMAN.gercekT += dtG; ZAMAN.gercekDt = MV.ctx.dtGercek = dtG;
    try { var O = window.OYUN, p = O && O.topKonum && O.topKonum(); if (p) { FUTBOL.top.x = p.x; FUTBOL.top.y = p.y; FUTBOL.top.z = p.z; } if (O && O.kontrolEdilen) FUTBOL.kontrol = O.kontrolEdilen(); if (O && O.ara && !FUTBOL.tekrar) O.ara(1); } catch (e) { hata('oyun okuma', e); }
    for (var i = 0; i < S.length; i++) { var k = S[i]; if (k.hazir && k.s.herKare) try { k.s.herKare(dtG); } catch (e) { hata(k.ad + '.herKare', e); } }
    if (KAMERA.yedek) KAMERA.herKare(dtG);
  }
  function modulKare() { var dt = birik; birik = 0; for (var i = 0; i < M.length; i++) if (M[i].hazir && M[i].s.guncelle) try { M[i].s.guncelle(dt, ZAMAN.t); } catch (e) { hata(M[i].ad, e); } }
  OLAY.on('durum', function (d) { if (d && typeof d === 'object') d = d.d || d.durum; if (typeof d === 'string') FUTBOL.durumu = d; });
  OLAY.on('rakip', function (a) { FUTBOL.rakip = a; }); OLAY.on('gol', function (g) { if (g && g.skor) FUTBOL.skor = g.skor.slice(); }); OLAY.on('sure', function (s) { if (s) { if (typeof s.kalan === 'number') FUTBOL.sure = s.kalan; if (s.devre) FUTBOL.devre = s.devre; } });

  /* yedek kamera: src/kamera.js gelince window.KAMERA onunkidir */
  var bos = function () { }, yk = { x: 0, z: 0 };
  window.KAMERA = { yedek: true, kamera: kamera, odak: bos, odakBitir: bos, birak: bos, giris: bos, itme: bos, sars: bos, aniden: bos, tekrarAtla: bos,
    ekran: function (v) { var p = v.clone().project(kamera); return { x: (p.x + 1) / 2 * MV.en, y: (1 - p.y) / 2 * MV.boy }; },
    herKare: function (dt) { yk.x = MV.yak(yk.x, MV.kis(FUTBOL.top.x, -9, 9), 3, dt); yk.z = MV.yak(yk.z, FUTBOL.top.z * .5, 3, dt); kamera.position.set(yk.x, .6 + 17.5 * Math.sin(.471), yk.z + 17.5 * Math.cos(.471)); kamera.lookAt(yk.x, .6, yk.z); } };

  /* ---------- uyarlamalı çözünürlük (yalnız iPad ayarı) ---------- */
  var UY = { n: 0, top: 0, bekle: 2, once: 0, bitti: false }, BAS = [1, .85, .72];
  function uyarla(dt) {
    if (MV.pc || UY.bitti || bek.length || !/^(oyun|altin)$/.test(FUTBOL.durumu)) return; if (dt > .1) { UY.n = UY.top = 0; return; }
    if (UY.bekle > 0) { UY.bekle -= dt; return; } UY.n++; UY.top += dt; if (UY.top < 1.5) return;
    var o = UY.top / UY.n; UY.n = UY.top = 0; var i = BAS.indexOf(MV.kalite);
    if (UY.once && o > UY.once * .93) { MV.kalite = BAS[i - 1]; UY.bitti = true; boyut(); return; } UY.once = 0;   // işe yaramadı (düşük güç kipi): geri al
    if (o > .0195) { if (i + 1 < BAS.length) { UY.once = o; MV.kalite = BAS[i + 1]; UY.bekle = .6; boyut(); } else UY.bitti = true; }
  }
  /* ekran kartı bağlamı düşerse (iPad'de bellek daralınca): perde gelsin, sayfa kendini yenilesin; art arda en çok 3 kez */
  function yenile() {
    MV.kayip = true; perde(true); if (document.hidden) return;
    clearTimeout(yenile.z); yenile.z = setTimeout(function () {
      if (document.hidden) return; var k = [0, 0]; try { k = JSON.parse(sessionStorage.getItem('futbolYenile')) || k; } catch (e) { }
      var t = Date.now(), n = t - k[0] < 30000 ? k[1] + 1 : 1; if (n > 3) return; try { sessionStorage.setItem('futbolYenile', JSON.stringify([t, n])); } catch (e) { return; } location.reload();
    }, 500);
  }
  /* internetsiz çalışma: yeni sürüm bütünüyle indikten SONRA etkinleşir; bir sonraki açılışta görünür.
     Oyun döngüsü ekran kartını doldurunca tarayıcı yeni sürüm sorusunu ~60 sn erteliyor (ölçüldü). Bu yüzden eski kopyası olan cihazda (denetleyen var) açılışın başında,
     ilk kez açan cihazda ise oyunun kendi dosyaları indikten sonra (perde altında) çağrılır; döngü başlamadan en çok 700 ms beklenir. */
  var icSoz = null;
  function internetsiz() {
    if (icSoz) return bekleKisa(icSoz);
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol) || Q.has('sw0')) return;
    var soz = navigator.serviceWorker.register('sw.js').then(function (k) {
      function gec() { if (!k.waiting) return; if (!MV.sessiz && window.SES && SES.hazir === false && performance.now() < 60000) return setTimeout(gec, 2000); k.waiting.postMessage('gec'); }
      gec(); k.addEventListener('updatefound', function () { var y = k.installing; if (y) y.addEventListener('statechange', function () { if (y.state === 'installed') gec(); }); });
      document.addEventListener('visibilitychange', function () { if (!document.hidden && navigator.onLine) k.update().catch(bos); });
      if (navigator.onLine && k.active && !k.installing && !k.waiting) return k.update().catch(bos);   // aynı adresle yeniden kayıt yeni sürüme bakmaz: açıkça sor
    }).catch(bos);
    try { if (navigator.storage && navigator.storage.persist && !MV.pc) navigator.storage.persist().catch(bos); } catch (e) { }
    return bekleKisa(icSoz = soz);
  }
  function bekleKisa(p) { return Promise.race([p, new Promise(function (t) { setTimeout(t, 700); })]); }
  /* ---------- yükleme perdesi (#acilis, index.html): ışık dizisi gerçek hazırlık payı kadar dolar ---------- */
  var pay = 0, GERCEK = !MV.sessiz || Q.has('acilis'), H = document.documentElement.classList;   // sessiz denemede perde hemen kalkar; görmek için &acilis
  function yuk(k) { if (k < pay + .004 && k < 1 && pay) return; pay = MV.kis(k, 0, 1); OLAY.emit('yukle', { k: pay }); }
  MV.yuk = yuk; OLAY.on('yukle', function (v) { if (window.PERDE) PERDE(v.k); });
  function perde(kapali) { var e = document.getElementById('acilis'); clearTimeout(perde.z); if (kapali) { if (e) e.style.display = ''; H.remove('acildi', 'bitti'); pay = 0; yuk(.02); } else { H.add('acildi'); perde.z = setTimeout(function () { if (e) e.style.display = 'none'; }, GERCEK ? 450 : 0); } }
  function hazirla() { boyut(); addEventListener('resize', boyut); addEventListener('orientationchange', function () { setTimeout(boyut, 350); }); if (window.ResizeObserver) new ResizeObserver(function () { if (MV.hazir && !MV.kayip && (kap.clientWidth !== MV.en || kap.clientHeight !== MV.boy)) { boyut(); FUTBOL.ciz(); } }).observe(kap); }
  FUTBOL.basla = async function () {
    if (basladi) return; basladi = true; document.addEventListener('visibilitychange', function () { if (MV.kayip) yenile(); }); if (!r) return yenile();
    if (navigator.serviceWorker && navigator.serviceWorker.controller) internetsiz();
    hazirla(); var L = M.concat(S), i; yuk(.35);
    for (i = 0; i < L.length; i++) { await MV.nefes(3); await kurBir(L[i]); if (MV.derle) MV.derle(sahne).catch(function (e) { hata('derleme', e); }); yuk(.36 + .24 * (i + 1) / L.length); }
    for (i = 0; i < MV.hazirlik.length; i++) { await MV.nefes(0); try { await sinirli(MV.hazirlik[i](MV.ctx), 'hazırlık ' + i); } catch (e) { hata('hazırlık', e); } yuk(.6 + .05 * (i + 1) / MV.hazirlik.length); }
    await MV.nefes(0); boyut(); if (MV.isit) try { await sinirli(MV.isit(function (k) { yuk(.65 + .33 * k); }), 'ısıtma'); } catch (e) { hata('ısıtma', e); } if (MV.kayip) return;
    await MV.nefes(0); MV.hazir = true; OLAY.emit('hazir'); await internetsiz(); donguBasla();
    if (GERCEK) await otur(); yuk(1); if (GERCEK) { H.add('bitti'); await new Promise(function (t) { setTimeout(t, 420); }); } if (MV.kayip) return;
    perde(false); OLAY.emit('acildi'); H.add('ff-hazir'); window.hazir = true;
  };
  /* deneme sayfası: yalnız o sayfada kayıtlı sistemleri kurar, döngüyü başlatır, window.hazir=true yapar. await FUTBOL.deneme(async () => { … }) */
  FUTBOL.deneme = async function (f) { if (basladi) return; basladi = true; hazirla(); var L = M.concat(S); try { await MV.kurulumBitir(); for (var i = 0; i < L.length; i++) await kurBir(L[i]); if (f) await f(MV.ctx); boyut(); FUTBOL.ciz(); } catch (e) { hata('deneme', e); } MV.hazir = true; donguBasla(); H.add('ff-hazir'); window.hazir = true; };
  /* perde altında oyun döner: ilk ağır kareler görünmeden biter; perde en az ~1,2 sn durur */
  function otur() { return new Promise(function (t) { var n = 0, s = 0, b = performance.now(); (function f(z) { var a = z - s; s = z; n = a > 0 && a < 30 ? n + 1 : 0; var g = performance.now(); if (document.hidden || g - (window.MV_T0 || 0) > 850 && (n >= 8 || g - b > 900)) return t(); requestAnimationFrame(f); })(0); setTimeout(t, 1500); }); }
  function donguBasla() {
    /* zaman damgası titremesini düzelt (60 Hz'e yakınsa tam 1/60 ver, farkı yavaşça öde). Kare süresi eşit parçalara bölünür: her ekranda (60/120 Hz) kare başına düzgün ilerler.
       iPad 120 Hz verir ve kareler yetişmezse her ikinci kare atlanır → düzenli 60. */
    var son = 0, borc = 0, yari = false, tek = false, yavas = 0, hizli = 0;
    (function dongu(t) {
      requestAnimationFrame(dongu); if (document.hidden || MV.kayip) { son = 0; borc = 0; if (bek.length) iste(); return; } donguT = performance.now();
      if (yari && (tek = !tek)) return;
      var ham = son ? (t - son) / 1000 : ADIM; son = t; if (ham <= 0) return;
      if (!MV.pc && !yari) { if (ham < .0105) hizli++; else if (ham < .03) { if (hizli > 60 && ++yavas > 40) yari = true; } if (hizli > 1200) { hizli = 61; yavas = 0; } }
      fN++; fT += ham; if (fT >= 1) { fps = fN / fT; fN = fT = 0; }
      var dt = Math.min(ham, 1 / 20); if (Math.abs(ham - ADIM) < .0035) { borc += ham - ADIM; var o = borc * .08; borc -= o; dt = ADIM + o; if (Math.abs(o) < 3e-4) dt = ADIM; }
      var T = dt * B.hiz, n = Math.max(1, Math.ceil(T / ADIM - .05)); for (var i = 0; i < n; i++) ilerle(T / n);
      herKare(dt); FUTBOL.ciz(); uyarla(ham); if (bek.length) uyandir();
    })(0);
  }
})();
