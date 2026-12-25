/* Girdi: sürükleme (sol yarı), PAS/ŞUT/mola düğmeleri (data-ff-dugme), sahneye dokunma, klavye yedeği. Sahibi: motor.
   GIRDI.x/z : kameraya göre dünya yönü, boy 0..1 · GIRDI.aktif · GIRDI.joy {aktif, ox, oy, x, y} (piksel; çemberi arayüz çizer)
   GIRDI.pas / .sut / .mola : {tutuluyor, basildi, birakildi, sure}   basildi/birakildi bir oyun adımı boyunca doğrudur (en kısa dokunuş da kaçmaz); sure saniye, bırakılınca son süre kalır
   d.sahneden : basış düğmeden değil sahneye dokunmaktan geldi · mola düğmesinin tıklamasını arayüz bağlar (OYUN.mola); klavyede P/Esc'i burası çağırır
   GIRDI.dokunSahne = function (px, py) → 'sut' | 'pas' | null : sağ yarıda düğme dışına dokununca, sol yarıda kısa dokunuş kalkınca sorulur; oyun.js doldurur (kaleye dokun = şut, arkadaşa dokun = pas) */
(function () {
  'use strict';
  var AD = ['pas', 'sut', 'mola'], R = 70;
  function yeni() { return { tutuluyor: false, basildi: false, birakildi: false, sure: 0, sahneden: false, t0: 0 }; }
  var G = window.GIRDI = {
    x: 0, z: 0, hx: 0, hz: 0, ekranX: 0, ekranY: 0, aktif: false, kaynak: 'yok', joyR: R, joy: { aktif: false, ox: 0, oy: 0, x: 0, y: 0 },
    pas: yeni(), sut: yeni(), mola: yeni(), dokunSahne: null,
    dugme: function (ad, basili, sahneden) {
      var d = G[ad]; if (!d) return; var t = performance.now() / 1000;
      if (basili) { if (d.tutuluyor) return; d.tutuluyor = d.basildi = true; d.birakildi = false; d.sahneden = !!sahneden; d.t0 = t; d.sure = 0; }
      else { if (!d.tutuluyor) return; d.tutuluyor = false; d.birakildi = true; d.sure = t - d.t0; }
      OLAY.emit('girdi', { ad: ad, basili: basili, sure: d.sure });
      if (ad === 'mola' && basili && G.kaynak === 'klavye' && window.OYUN && OYUN.mola && /^(oyun|altin|mola|gol)$/.test(FUTBOL.durumu)) try { OYUN.mola(); } catch (e) { FUTBOL.hata('mola', e); }
    },
    bas: function (ad) { G.dugme(ad, true); }, birak: function (ad) { G.dugme(ad, false); },
    sifirla: function () { AD.forEach(function (a) { var d = G[a]; d.tutuluyor = d.basildi = d.birakildi = false; d.sure = 0; }); joyBitir(); tus = {}; kimde = {}; kisa = {}; G.x = G.z = G.hx = G.hz = 0; G.aktif = false; yansit(); }
  };
  var joyId = null, kimde = {}, tus = {};
  function yansit() { for (var i = 0; i < 3; i++) { var e = document.querySelectorAll('[data-ff-dugme="' + AD[i] + '"]'); for (var j = 0; j < e.length; j++) e[j].classList.toggle('basili', G[AD[i]].tutuluyor); } }
  function joyBitir() { joyId = null; G.joy.aktif = false; G.ekranX = G.ekranY = 0; }
  function macta() { return /^(oyun|altin|gol|tanitim)$/.test(FUTBOL.durumu) && !FUTBOL.tekrar; }
  function tikli(h) { return h && h.closest && h.closest('button,a,input,select,label,[data-tikla],[role=button]'); }
  /* hangi düğme: üstündeki, ya da küçük parmak hemen yanına bastıysa en yakını (kenardan 34 px) */
  function dugmeBul(h, x, y) {
    var e = h && h.closest ? h.closest('[data-ff-dugme]') : null; if (e) return e.getAttribute('data-ff-dugme'); if (!macta() || x < innerWidth * .5 || tikli(h)) return null;
    var L = document.querySelectorAll('[data-ff-dugme="pas"],[data-ff-dugme="sut"]'), en = null, enD = 34;
    for (var i = 0; i < L.length; i++) { var b = L[i].getBoundingClientRect(); if (b.width < 10 || getComputedStyle(L[i]).visibility === 'hidden') continue; var d = Math.hypot(x - (b.left + b.right) / 2, y - (b.top + b.bottom) / 2) - Math.min(b.width, b.height) / 2; if (d < enD) { enD = d; en = L[i].getAttribute('data-ff-dugme'); } }
    return en;
  }
  var AYAR = { capture: true, passive: false };
  var kisa = {};                                                     // sol yarıda başlayan parmaklar: kısa ve kıpırtısız kalkarsa dokunuş sayılır (arkadaşa dokun = pas), yoksa sürüklemedir
  addEventListener('pointerdown', function (e) {
    var x = e.clientX, y = e.clientY, ad = dugmeBul(e.target, x, y), sahneden = false;
    if (!ad && tikli(e.target)) return;
    if (!ad && macta() && x < innerWidth * .5) kisa[e.pointerId] = { x: x, y: y, t: performance.now() };
    if (!ad && macta() && joyId === null && x < innerWidth * .5) { joyId = e.pointerId; var j = G.joy; j.aktif = true; j.ox = j.x = x; j.oy = j.y = y; G.ekranX = G.ekranY = 0; G.kaynak = 'dokunma'; if (e.pointerType !== 'mouse') e.preventDefault(); return; }
    if (!ad && macta() && x >= innerWidth * .5 && G.dokunSahne) { try { ad = G.dokunSahne(x, y); } catch (h) { FUTBOL.hata('dokunSahne', h); } sahneden = true; }
    if (!G[ad] || AD.indexOf(ad) < 0) return;
    if (G[ad].tutuluyor) { for (var p in kimde) if (kimde[p] === ad) delete kimde[p]; G.dugme(ad, false); }   // kaybolan parmak kalkışı düğmeyi kilitlemesin
    kimde[e.pointerId] = ad; G.kaynak = 'dokunma'; G.dugme(ad, true, sahneden); yansit(); if (e.pointerType !== 'mouse') e.preventDefault();
  }, AYAR);
  addEventListener('pointermove', function (e) {
    var b = kisa[e.pointerId]; if (b && Math.hypot(e.clientX - b.x, e.clientY - b.y) > 12) delete kisa[e.pointerId];
    if (e.pointerId !== joyId) return; var j = G.joy; j.x = e.clientX; j.y = e.clientY; var dx = j.x - j.ox, dy = j.y - j.oy, d = Math.hypot(dx, dy);
    if (d > R) { j.ox = j.x - dx / d * R; j.oy = j.y - dy / d * R; dx = j.x - j.ox; dy = j.y - j.oy; d = R; }    // çember parmağı izler
    var g = MV.kis((d / R - .12) / .5, 0, 1); G.ekranX = d ? dx / d * g : 0; G.ekranY = d ? dy / d * g : 0; if (e.pointerType !== 'mouse') e.preventDefault();   // kısa sürükleme (~43 px) tam hız
  }, AYAR);
  function kalkti(e) { var ad = kimde[e.pointerId]; if (ad) { delete kimde[e.pointerId]; G.dugme(ad, false); yansit(); } if (e.pointerId === joyId) joyBitir();
    var b = kisa[e.pointerId]; delete kisa[e.pointerId]; if (!b || e.type !== 'pointerup' || performance.now() - b.t > 230 || !macta() || !G.dokunSahne) return;
    try { ad = G.dokunSahne(e.clientX, e.clientY); } catch (h) { FUTBOL.hata('dokunSahne', h); ad = null; } if (ad && G[ad] && !G[ad].tutuluyor) { G.dugme(ad, true, true); G.dugme(ad, false); } }
  addEventListener('pointerup', kalkti, true); addEventListener('pointercancel', kalkti, true); addEventListener('blur', function () { G.sifirla(); }); document.addEventListener('visibilitychange', function () { if (document.hidden) G.sifirla(); });
  document.addEventListener('touchmove', function (e) { if (e.cancelable && (e.touches.length > 1 || joyId !== null)) e.preventDefault(); }, { passive: false });
  ['gesturestart', 'dblclick', 'contextmenu'].forEach(function (a) { document.addEventListener(a, function (e) { e.preventDefault(); }); });
  /* klavye (yedek): ok/WASD, X/Z pas, boşluk/C şut, P/Esc mola */
  var T = { KeyX: 'pas', KeyZ: 'pas', Space: 'sut', KeyC: 'sut', KeyP: 'mola', Escape: 'mola' };
  addEventListener('keydown', function (e) { tus[e.code] = true; if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (e.repeat) return; G.kaynak = 'klavye'; if (T[e.code]) { G.dugme(T[e.code], true); yansit(); } });
  addEventListener('keyup', function (e) { tus[e.code] = false; if (T[e.code]) { G.dugme(T[e.code], false); yansit(); } });
  var il = new THREE.Vector3();
  function k(a, b) { return tus[a] || tus[b] ? 1 : 0; }
  FUTBOL.sistem('girdi', {
    sira: 10,
    guncelle: function () {
      var t = performance.now() / 1000; for (var i = 0; i < 3; i++) { var d = G[AD[i]]; if (d.tutuluyor) d.sure = t - d.t0; }
      var sx = G.ekranX, sy = G.ekranY; if (joyId === null) { sx = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'); sy = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp'); var l = Math.hypot(sx, sy); if (l > 1) { sx /= l; sy /= l; } }
      SAHNE.kamera.getWorldDirection(il); il.y = 0; if (il.lengthSq() < 1e-6) il.set(0, 0, -1); il.normalize();
      G.x = G.hx = -sx * il.z - sy * il.x; G.z = G.hz = sx * il.x - sy * il.z; G.aktif = Math.hypot(sx, sy) > .01;
    },
    sifirla: G.sifirla
  });
  FUTBOL.sistem('girdi-son', { sira: 990, guncelle: function () { for (var i = 0; i < 3; i++) G[AD[i]].basildi = G[AD[i]].birakildi = false; } });   // bütün sistemler gördükten sonra
})();
