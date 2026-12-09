/* Feza Futbol — çekirdek: renderer, sahne, yayın kamerası, sabit adımlı döngü, zaman, girdi, olay yolu, test kancaları.
   Globaller: FUTBOL, OLAY, GIRDI, KAMERA, ZAMAN, SAHNE  (klasik betik, ES module yok) */
(function () {
'use strict';
var ADIM = 1 / 60;
var SAHA_X = 16, SAHA_Z = 10;          // yarı boy / yarı en (32 × 20 m)

// ---------------------------------------------------------------- URL bayrakları
var q = (location.search || '').replace(/^\?/, '').split('&');
var BAYRAK = { sessiz: false, atla: false, oto: false, hiz: 1, rakip: null, sure: null, test: false };
q.forEach(function (p) {
  if (!p) return;
  var kv = p.split('='), k = decodeURIComponent(kv[0]), v = kv.length > 1 ? decodeURIComponent(kv[1]) : '';
  if (k === 'sessiz' || k === 'atla' || k === 'oto' || k === 'test') BAYRAK[k] = true;
  else if (k === 'hiz') BAYRAK.hiz = Math.max(0.25, Math.min(16, parseFloat(v) || 1));
  else if (k === 'sure') BAYRAK.sure = parseFloat(v) || null;
  else if (k === 'rakip') BAYRAK.rakip = (v === 'ayi' || v === 'penguen' || v === 'tavsan') ? v : null;
  else BAYRAK[k] = v === '' ? true : v;
});

// ---------------------------------------------------------------- hatalar
var hatalar = [];
function hata(yer, e) {
  var m = yer + ': ' + (e && (e.stack || e.message) || String(e));
  m = m.split('\n').slice(0, 3).join(' | ');
  if (hatalar.indexOf(m) < 0 && hatalar.length < 40) { hatalar.push(m); try { console.error('[FUTBOL] ' + m); } catch (x) {} }
}
window.addEventListener('error', function (ev) { hata('pencere', ev.error || ev.message); });

// ---------------------------------------------------------------- OLAY
var dinleyici = {};
var OLAY = {
  on: function (ad, fn) { (dinleyici[ad] = dinleyici[ad] || []).push(fn); return function () { OLAY.off(ad, fn); }; },
  off: function (ad, fn) { var l = dinleyici[ad]; if (!l) return; var i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); },
  once: function (ad, fn) { var off = OLAY.on(ad, function (v) { off(); fn(v); }); return off; },
  emit: function (ad, veri) {
    var l = dinleyici[ad]; if (!l || !l.length) return;
    l = l.slice();
    for (var i = 0; i < l.length; i++) { try { l[i](veri); } catch (e) { hata('olay ' + ad, e); } }
  }
};

// ---------------------------------------------------------------- ZAMAN
var yavasK = 1, yavasKalan = 0;
var ZAMAN = {
  dt: ADIM,            // bu adımın oyun süresi (ağır çekimde küçülür)
  adim: ADIM,          // sabit adım (gerçek)
  gercekDt: ADIM,      // son karenin gerçek süresi
  t: 0,                // toplam oyun süresi
  gercekT: 0,
  olcek: 1,            // anlık zaman ölçeği (ağır çekim)
  kare: 0,
  yavas: function (k, sn) { yavasK = Math.max(0.05, Math.min(1, k == null ? 0.35 : k)); yavasKalan = sn == null ? 0.6 : sn; }
};

// ---------------------------------------------------------------- renderer + sahne
var tuval = document.createElement('canvas');
tuval.id = 'ff-tuval';
tuval.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;display:block;touch-action:none;z-index:0;';
var renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: tuval, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
} catch (e) { hata('renderer', e); }
var tabanPR = Math.min(window.devicePixelRatio || 1, 2), prOlcek = 1;
if (renderer) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(tabanPR);
  renderer.setClearColor(0x9fd4f0, 1);
}
var sahne = new THREE.Scene();
var kamera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.3, 400);
kamera.position.set(0, 12, 16);
kamera.lookAt(0, 0, 0);
sahne.add(kamera);

var SAHNE = { sahne: sahne, kamera: kamera, renderer: renderer, tuval: tuval,
  ekle: function (o) { sahne.add(o); return o; }, cikar: function (o) { sahne.remove(o); } };

function boyutla() {
  var w = window.innerWidth, h = window.innerHeight;
  kamera.aspect = w / h;
  // dar/dik ekranlarda biraz daha geniş görüş
  kamera.fov = kamera.aspect < 1.25 ? 42 : 35;
  kamera.updateProjectionMatrix();
  if (renderer) { renderer.setPixelRatio(tabanPR * prOlcek); renderer.setSize(w, h, false); }
}
window.addEventListener('resize', boyutla);
window.addEventListener('orientationchange', function () { setTimeout(boyutla, 200); });

// ---------------------------------------------------------------- GIRDI
function dugmeYeni() { return { basildi: false, birakildi: false, tutuluyor: false, sure: 0, sonSure: 0, _t0: 0 }; }
var GIRDI = {
  hx: 0, hz: 0,              // dünya yönünde hareket (-1..1), kameraya göre çevrilmiş
  ekranX: 0, ekranY: 0,      // ham joystick (sağ +, aşağı +)
  aktif: false,              // parmak/tuş ile yön veriliyor mu
  x: 0, z: 0, yon: { x: 0, z: 0 },      // hx/hz ile aynı (OYUN bu adları okur)
  // pas/sut/mola: BASILI mı (bool; çok kısa dokunuş da en az bir adım true kalır). Ayrıntı: GIRDI.d.pas = {basildi, birakildi, tutuluyor, sure, sonSure}
  pas: false, sut: false, mola: false,
  pasBasildi: false, pasBirakildi: false, pasSure: 0,
  sutBasildi: false, sutBirakildi: false, sutSure: 0,
  molaBasildi: false, molaBirakildi: false, molaSure: 0,
  d: { pas: dugmeYeni(), sut: dugmeYeni(), mola: dugmeYeni() },
  joy: { aktif: false, ox: 0, oy: 0, x: 0, y: 0 },
  joyR: 70,
  kaynak: 'yok',             // 'dokunma' | 'klavye' | 'yok'
  dugme: function (ad, basili) {
    var d = GIRDI.d[ad]; if (!d) return;
    var simdi = performance.now() / 1000;
    if (basili) {
      if (d.tutuluyor) return;
      d.tutuluyor = true; d.basildi = true; d._t0 = simdi; d.sure = 0;
      OLAY.emit('girdi', { ad: ad, basili: true });
      // P / Esc: molayı aç-kapa (yalnız maç sırasında)
      if (ad === 'mola' && window.OYUN && typeof OYUN.mola === 'function' && /^(oyun|altin|mola|gol)$/.test(FUTBOL.durumu)) {
        try { OYUN.mola(); } catch (e) { hata('mola', e); }
      }
    } else {
      if (!d.tutuluyor) return;
      d.tutuluyor = false; d.birakildi = true; d.sonSure = d.sure = simdi - d._t0;
      OLAY.emit('girdi', { ad: ad, basili: false, sure: d.sonSure });
    }
    dugmeYansit();
  },
  bas: function (ad) { GIRDI.dugme(ad, true); },
  birak: function (ad) { GIRDI.dugme(ad, false); },
  sifirla: function () {
    ['pas', 'sut', 'mola'].forEach(function (a) { var d = GIRDI.d[a]; d.basildi = d.birakildi = d.tutuluyor = false; d.sure = 0; });
    joyBitir(); tuslar = {}; GIRDI.hx = GIRDI.hz = GIRDI.x = GIRDI.z = 0; dugmeYansit();
  }
};
var DUGMELER = ['pas', 'sut', 'mola'];
function dugmeYansit() {
  for (var i = 0; i < 3; i++) {
    var a = DUGMELER[i], d = GIRDI.d[a];
    GIRDI[a] = d.tutuluyor || d.basildi;
    GIRDI[a + 'Basildi'] = d.basildi; GIRDI[a + 'Birakildi'] = d.birakildi; GIRDI[a + 'Sure'] = d.sure;
  }
}
function kenarTemizle() {
  DUGMELER.forEach(function (a) { var d = GIRDI.d[a]; d.basildi = false; d.birakildi = false; });
}
function surelerGuncelle() {
  var simdi = performance.now() / 1000;
  DUGMELER.forEach(function (a) { var d = GIRDI.d[a]; if (d.tutuluyor) d.sure = simdi - d._t0; });
  dugmeYansit();
}

// --- dokunmatik joystick (sol yarıda, dokunulan yerde belirir)
var joyId = null;
function joyBitir() { joyId = null; GIRDI.joy.aktif = false; GIRDI.ekranX = GIRDI.ekranY = 0; }
var dugmeIdleri = {};   // pointerId -> düğme adı
var DUGME_SEC = ['#ff-pas', '#btn-pas', '#ff-sut', '#btn-sut'];
function dugmeBul(hedef, x, y) {
  var el = hedef && hedef.closest ? hedef.closest('#ff-pas,#btn-pas,#ff-sut,#btn-sut,[data-ff-dugme]') : null;
  if (el) {
    var ad = el.getAttribute('data-ff-dugme') || (/sut/.test(el.id) ? 'sut' : /pas/.test(el.id) ? 'pas' : null);
    return ad === 'pas' || ad === 'sut' ? ad : 'diger';
  }
  // küçük parmak düğmenin hemen yanına bastıysa: en yakın düğme (kenardan 34 px'e kadar) sayılır
  if (oyunda() && x > innerWidth * 0.5 && !etkilesimli(hedef)) {
    var en = null, enD = 34;
    for (var i = 0; i < DUGME_SEC.length; i++) {
      var de = document.querySelector(DUGME_SEC[i]); if (!de || getComputedStyle(de).visibility === 'hidden') continue;
      var r = de.getBoundingClientRect(); if (r.width < 10) continue;
      var cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2, dd = Math.hypot(x - cx, y - cy) - Math.min(r.width, r.height) / 2;
      if (dd < enD) { enD = dd; en = /sut/.test(DUGME_SEC[i]) ? 'sut' : 'pas'; }
    }
    if (en) return en;
  }
  // arayüz düğmeleri yoksa: sağ alt bölgeler
  if (!document.querySelector('#ff-pas,#btn-pas,#ff-sut,#btn-sut') && oyunda()) {
    var w = innerWidth, h = innerHeight;
    if (x > w * 0.5 && y > h * 0.45) return x > w * 0.8 ? 'sut' : (x > w * 0.6 ? 'pas' : null);
  }
  return null;
}
function etkilesimli(hedef) {
  return hedef && hedef.closest && hedef.closest('button,a,input,select,label,[data-tikla],[role=button]');
}
function oyunda() { var d = FUTBOL.durumu; return d === 'oyun' || d === 'altin' || d === 'gol' || d === 'tanitim'; }

window.addEventListener('pointerdown', function (e) {
  // gol tekrarı: ekrana dokununca atlanır (düğmeler kendi işini yapar)
  if (tk.aktif && !(e.target && e.target.closest && e.target.closest('button,[data-tikla],[role=button]'))) {
    // ilk ~0,8 sn'deki dokunuşlar (sevinçle ekrana vuran çocuk) tekrarı atlatmaz; sonra dokunuş atlar
    if (ZAMAN.gercekT - tk.basT > 0.8) tekrarAtla();
    if (e.pointerType !== 'mouse') e.preventDefault(); return;
  }
  var ad = dugmeBul(e.target, e.clientX, e.clientY);
  if (ad === 'pas' || ad === 'sut') {
    // aynı düğme hâlâ basılı sayılıyorsa (kaybolan parmak kalkışı / ikinci parmak): önce bırak → yeni basış kaçmaz, düğme takılı kalmaz
    if (GIRDI.d[ad].tutuluyor) { for (var pid in dugmeIdleri) if (dugmeIdleri[pid] === ad) delete dugmeIdleri[pid]; GIRDI.dugme(ad, false); }
    dugmeIdleri[e.pointerId] = ad; GIRDI.dugme(ad, true); GIRDI.kaynak = 'dokunma';
    if (e.pointerType !== 'mouse') e.preventDefault();
    return;
  }
  if (ad === 'diger' || etkilesimli(e.target)) return;
  if (joyId === null && e.clientX < innerWidth * 0.5 && oyunda()) {
    joyId = e.pointerId;
    var j = GIRDI.joy; j.aktif = true; j.ox = j.x = e.clientX; j.oy = j.y = e.clientY;
    GIRDI.kaynak = 'dokunma';
    if (e.pointerType !== 'mouse') e.preventDefault();
  }
}, { capture: true, passive: false });
window.addEventListener('pointermove', function (e) {
  if (e.pointerId !== joyId) return;
  var j = GIRDI.joy, R = GIRDI.joyR;
  j.x = e.clientX; j.y = e.clientY;
  var dx = j.x - j.ox, dy = j.y - j.oy, d = Math.hypot(dx, dy);
  if (d > R) { j.ox = j.x - dx / d * R; j.oy = j.y - dy / d * R; dx = j.x - j.ox; dy = j.y - j.oy; d = R; }
  // küçük parmak: kısa sürükleme yeter — yarıçapın ~%62'sinde (≈43 px) tam hız; ölü bölge küçük titremeleri yutar
  var n = d / R, olu = 0.12;
  var g = n < olu ? 0 : Math.min(1, (n - olu) / (0.62 - olu));
  GIRDI.ekranX = d > 0 ? dx / d * g : 0; GIRDI.ekranY = d > 0 ? dy / d * g : 0;
  if (e.pointerType !== 'mouse') e.preventDefault();
}, { capture: true, passive: false });
function birakma(e) {
  var ad = dugmeIdleri[e.pointerId];
  if (ad) { delete dugmeIdleri[e.pointerId]; GIRDI.dugme(ad, false); }
  if (e.pointerId === joyId) joyBitir();
}
window.addEventListener('pointerup', birakma, true);
window.addEventListener('pointercancel', birakma, true);
window.addEventListener('blur', function () { GIRDI.sifirla(); });
// iOS: sayfa kaymasın/yakınlaşmasın
document.addEventListener('touchmove', function (e) { if (e.touches.length > 1 || joyId !== null) e.preventDefault(); }, { passive: false });
document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
document.addEventListener('dblclick', function (e) { e.preventDefault(); });

// --- klavye (yedek)
var tuslar = {};
var TUS_PAS = { KeyX: 1, KeyZ: 1 }, TUS_SUT = { Space: 1, KeyC: 1 };
window.addEventListener('keydown', function (e) {
  if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  tuslar[e.code] = true; GIRDI.kaynak = 'klavye';
  if (e.repeat) { if (/Arrow|Space/.test(e.code)) e.preventDefault(); return; }
  if (TUS_PAS[e.code]) GIRDI.dugme('pas', true);
  if (TUS_SUT[e.code]) GIRDI.dugme('sut', true);
  if (e.code === 'KeyP' || e.code === 'Escape') GIRDI.dugme('mola', true);
  if (/Arrow|Space/.test(e.code)) e.preventDefault();
});
window.addEventListener('keyup', function (e) {
  tuslar[e.code] = false;
  if (TUS_PAS[e.code] && !(tuslar.KeyX || tuslar.KeyZ)) GIRDI.dugme('pas', false);
  if (TUS_SUT[e.code] && !(tuslar.Space || tuslar.KeyC)) GIRDI.dugme('sut', false);
  if (e.code === 'KeyP' || e.code === 'Escape') GIRDI.dugme('mola', false);
});

// ekran yönünü dünya yönüne çevir (kameranın yere izdüşümü)
var _ileri = new THREE.Vector3();
function yonGuncelle() {
  var sx = GIRDI.ekranX, sy = GIRDI.ekranY;
  if (joyId === null) {
    var kx = (tuslar.KeyD || tuslar.ArrowRight ? 1 : 0) - (tuslar.KeyA || tuslar.ArrowLeft ? 1 : 0);
    var ky = (tuslar.KeyS || tuslar.ArrowDown ? 1 : 0) - (tuslar.KeyW || tuslar.ArrowUp ? 1 : 0);
    var kl = Math.hypot(kx, ky); sx = kl ? kx / kl : 0; sy = kl ? ky / kl : 0;
  }
  kamera.getWorldDirection(_ileri); _ileri.y = 0;
  if (_ileri.lengthSq() < 1e-6) _ileri.set(0, 0, -1);
  _ileri.normalize();
  // sağ = ileri × yukarı
  var rx = -_ileri.z, rz = _ileri.x;
  GIRDI.hx = sx * rx + (-sy) * _ileri.x;
  GIRDI.hz = sx * rz + (-sy) * _ileri.z;
  var l = Math.hypot(GIRDI.hx, GIRDI.hz);
  if (l > 1) { GIRDI.hx /= l; GIRDI.hz /= l; }
  GIRDI.aktif = l > 0.01;
  GIRDI.x = GIRDI.yon.x = GIRDI.hx; GIRDI.z = GIRDI.yon.z = GIRDI.hz;
}

// ---------------------------------------------------------------- KAMERA (yayın kamerası)
var V = THREE.Vector3;
function yay(d, h, v, omega, dt) {          // kritik sönümlü yay (skaler): d=değer nesnesi alanı yerine dizi kullanılır
  var x = d - h, exp = Math.exp(-omega * dt);
  var tmp = (v + omega * x) * dt;
  return [h + (x + tmp) * exp, (v - omega * tmp) * exp];
}
// yayın kamerasının eğimi ve uzaklık çarpanı (ebeveyn: "biraz daha yukarı, çok olmasın"); test: ?kaci=42&kuzak=1.03
// önce 38° / 1,0 idi; 43° / 1,03 → kamera ~%14 daha yüksek, 5° daha dik; oyuncu boyu neredeyse aynı
var KAM_ACI = parseFloat(BAYRAK.kaci) || 43, KAM_UZAK = parseFloat(BAYRAK.kuzak) || 1.03;
var kam = {
  hedef: new V(0, 0, 0), hedefHiz: new V(),       // yumuşatılmış bakış noktası
  ist: new V(0, 0, 0), istUzak: 17.5,             // hedefin ön yumuşatılmış hâli (top sahip değiştirince kamera sarsılmasın)
  uzak: 17.5, uzakHiz: 0, aci: KAM_ACI * Math.PI / 180, aciHiz: 0,
  odakK: 0, odakKHiz: 0, odak: null, odakSure: 0, odakUzak: 7, odakAci: 22 * Math.PI / 180, odakYon: 0,
  odakNokta: new V(), agNokta: new V(), sonraki: null, sonrakiO: null, gecisT: 0, gecisPoz: new V(), gecisBak: new V(), sonBak: new V(), odakTur: null, odakBakY: 0.7, sarsGuc: 0, sarsSure: 0, sarsT: 0,
  sonOdakEmri: -1, odakYonTaban: 0, emX: 0, emZ: 0
};
var _topV = new V(), _tvel = new V(), _ist = new V(), _poz = new V(), _bak = new V(), _tmp = new V(), _odakPoz = new V();
// vurgu: uçarak kurtarış / uçan kafa anında kısa, yumuşak yaklaşma (kaleci/kafacı + top birlikte); oyun durmaz, kontrol edilen oyuncu kadrajda kalır
var vurgu = { T: 0, sure: 0, kim: null, nokta: new V(), uzakK: 1, k: 0, sonYavas: -99 };
// orta: kenardan ceza alanına yapılan ortada ortayı yapan ve ceza alanı birlikte görünsün
var orta = { T: 0, takim: 0, kim: null, nokta: new V() };
var _vn = new V();

function topOku() {
  // OYUN'dan topun yerini oku (birkaç olası ad); FUTBOL.top da yazılabilir
  var t = null, v = null;
  try {
    var O = window.OYUN;
    if (O) {
      if (typeof O.topKonum === 'function') t = O.topKonum();
      else if (O.top) t = O.top.pos || O.top.konum || O.top.poz || O.top.position || O.top.p || O.top;
      if (typeof O.topHiz === 'function') v = O.topHiz();
      else if (O.top) v = O.top.vel || O.top.hiz || O.top.v || O.top.velocity || null;
    }
  } catch (e) { hata('kamera topOku', e); }
  if (!t || typeof t.x !== 'number') t = FUTBOL.top;
  _topV.set(t.x || 0, t.y || 0, t.z || 0);
  if (v && typeof v.x === 'number') _tvel.set(v.x, v.y || 0, v.z || 0);
  else if (typeof t.vx === 'number') _tvel.set(t.vx, t.vy || 0, t.vz || 0);
  else _tvel.set(0, 0, 0);
  FUTBOL.top.x = _topV.x; FUTBOL.top.y = _topV.y; FUTBOL.top.z = _topV.z;
}
function kimOku() {
  try {
    var O = window.OYUN;
    if (O && typeof O.kontrolEdilen === 'function') { var k = O.kontrolEdilen(); if (k) FUTBOL.kontrol = k; }
    else if (O && O.kontrol && O.kontrol.kim) FUTBOL.kontrol = O.kontrol.kim;
    if (O && O.skor && O.skor.length === 2) FUTBOL.skor = O.skor;
    if (O && typeof O.kalan === 'number') FUTBOL.sure = O.kalan;
    if (O && O.devre) FUTBOL.devre = O.devre;
    if (O && typeof O.hud === 'function') {
      var h = O.hud();
      if (h) {
        if (h.skor) FUTBOL.skor = h.skor;
        if (typeof h.kalan === 'number') FUTBOL.sure = h.kalan;
        if (h.kontrol) FUTBOL.kontrol = h.kontrol;
        FUTBOL.kontrolPoz = h.kontrolPoz || null;
        if (h.sahip !== undefined) FUTBOL.sahip = h.sahip;
        if (h.rakip) FUTBOL.rakip = h.rakip;
      }
    }
  } catch (e) { hata('kamera kimOku', e); }
}
function noktaOku(h, out) {
  if (!h) return false;
  if (typeof h === 'function') { try { h = h(); } catch (e) { return false; } if (!h) return false; }
  if (h.isObject3D) { h.getWorldPosition(out); return true; }
  if (typeof h.x === 'number') { out.set(h.x, h.y || 0, h.z || 0); return true; }
  if (typeof h === 'string' && window.OYUN && typeof OYUN.oyuncuKonum === 'function') {
    var p = OYUN.oyuncuKonum(h); if (p) { out.set(p.x, p.y || 0, p.z || 0); return true; }
  }
  return false;
}

var ODAK_TUR = {
  gol: { uzaklik: 10.5, aci: 36, bakY: 1.0 },   // biraz yüksekten: önde sarılan arkadaş golcünün yüzünü kapatmasın kupa: { uzaklik: 10, aci: 28, bakY: 1.4 }, yildiz: { uzaklik: 9, aci: 24 }, kurtaris: { uzaklik: 7, aci: 22 }
};
var KAMERA = {
  kamera: kamera,
  mod: 'yayin',     // 'yayin' | 'baslik'
  // hedef: Vector3 / Object3D / {x,y,z} / kim ('feza') / fonksiyon; o: {uzaklik, sure, aci (derece), yon (derece, yatay)}
  // ayrıca odak(hedef, sn, {tur:'gol'|'kupa'|'yildiz'|'kurtaris'}) biçimi de olur
  odak: function (hedef, o, ek) {
    if (typeof o === 'number') { var sn = o; o = {}; if (ek) for (var a in ek) o[a] = ek[a]; o.sure = sn; }
    o = o || {};
    kam.sonraki = null;
    if (!hedef) { kam.odak = null; kam.odakSure = 0; return; }
    // maç bittiyse (kupa töreni) her yakın plan kupa kadrajıdır ve tören boyunca sürer
    if (FUTBOL.durumu === 'bitti') o = { tur: 'kupa', sure: 9999 };
    // uzaktan gol: önce ağa giren top (1 sn), sonra golcü
    else if (o.tur === 'gol' && !o._ikinci && noktaOku(hedef, _tmp) && Math.hypot(_tmp.x - FUTBOL.top.x, _tmp.z - FUTBOL.top.z) > 6) {
      kam.sonraki = hedef; kam.sonrakiO = { tur: 'gol', sure: Math.max(1.2, (o.sure || 2.6) - 0.6), _ikinci: true };
      kam.agNokta.set(FUTBOL.top.x, 0.3, FUTBOL.top.z);
      var sonraki = kam.sonraki, sonrakiO = kam.sonrakiO;
      KAMERA.odak(kam.agNokta, { uzaklik: 8, sure: 1.1, aci: 24, yon: FUTBOL.top.x > 0 ? -35 : 35, bakY: 0.8 });
      kam.sonraki = sonraki; kam.sonrakiO = sonrakiO;
      return;
    }
    var hazir = ODAK_TUR[o.tur] || {};
    kam.odak = hedef;
    kam.odakSure = o.sure == null ? 2 : o.sure;
    kam.odakUzak = o.uzaklik || hazir.uzaklik || 7;
    kam.odakAci = (o.aci != null ? o.aci : hazir.aci != null ? hazir.aci : 22) * Math.PI / 180;
    var yon = o.yon != null ? o.yon : hazir.yon || 0;
    // gol/kupa: hedef sahanın ucundaysa kamerayı biraz sahanın içine çevir (kale ağı arkada görünsün)
    if (o.yon == null && (o.tur === 'gol' || o.tur === 'kupa') && noktaOku(hedef, _tmp)) yon = THREE.MathUtils.clamp(-_tmp.x * 2, -30, 30);
    kam.odakYon = kam.odakYonTaban = yon * Math.PI / 180; kam.odakTur = o.tur || null; kam.odakBakY = o.bakY != null ? o.bakY : hazir.bakY != null ? hazir.bakY : 0.7;
    kam.sonOdakEmri = ZAMAN.kare;
    noktaOku(hedef, kam.odakNokta);
  },
  odakBitir: function () { kam.odakSure = 0; },
  sars: function (guc, sn) { kam.sarsGuc = Math.min(1, Math.max(kam.sarsGuc, guc == null ? 0.4 : guc)); kam.sarsSure = kam.sarsT = sn == null ? 0.3 : sn; },
  aniden: function () { kam._ani = true; },        // bir sonraki karede yumuşatmadan yerine geç
  ayar: function (aci, uzakK) {                    // test: yayın kamerasının eğimi (derece) ve uzaklık çarpanı
    if (aci) { KAM_ACI = aci; kam.aci = aci * Math.PI / 180; }
    if (uzakK) KAM_UZAK = uzakK;
    kam._ani = true; return { aci: KAM_ACI, uzak: KAM_UZAK };
  },
  guncelle: kameraGuncelle
};

function tasma(v, ust, alt) { return v > ust ? v - ust : v < alt ? v - alt : 0; }
function kameraGuncelle(dt) {
  if (dt <= 0) return;
  dt = Math.min(dt, 0.1);
  if (tk.aktif) { tkKamera(dt); return; }
  topOku(); kimOku();
  var durum = FUTBOL.durumu;
  // gol kutlaması bitip yakın plan kapanınca kadraj ağdaki topu değil orta noktayı (başlama vuruşunu) beklesin
  if (durum === 'gol' && kam.odakSure <= 0 && !kam.sonraki) { _topV.set(0, 0.2, 0); _tvel.set(0, 0, 0); }
  if (durum === 'baslik') {
    // giriş ekranı: sahanın üstünde yavaş, sakin bir süzülüş
    var a = ZAMAN.gercekT * 0.06;
    _poz.set(Math.sin(a) * 6, 13, 22 + Math.cos(a) * 2);
    kamera.position.lerp(_poz, kam._ani ? 1 : 1 - Math.exp(-2 * dt));
    _bak.set(Math.sin(a) * 3, 0, 0);
    kamera.lookAt(_bak); kam._ani = false; kam.sonBak.copy(_bak);
    kam.hedef.set(0, 0, 0); kam.hedefHiz.set(0, 0, 0); kam.ist.set(0, 0, 0);
    return;
  }
  // --- bakış noktası: top + hıza göre hafif öne bakış
  var ileri = 0.45;
  // hücum yönüne önden bak: top bizdeyse rakip kale tarafı açık görünsün (Feza ekranın sol-ortasında, önü açık)
  var onde = FUTBOL.sahip === 'biz' ? 5.5 : FUTBOL.sahip === 'onlar' ? -1 : 2;
  _ist.set(_topV.x + THREE.MathUtils.clamp(_tvel.x * ileri, -4, 4) + onde, 0,
    _topV.z * 0.55 + THREE.MathUtils.clamp(_tvel.z * ileri * 0.5, -2, 2) + 1.3);   // +z: oyun ekranda biraz yukarıda, sağ alttaki düğmelerin üstünde
  // saha kenarlarında dur; kale ekranın ortasına yakın gelsin (düğmelerin altında kalmasın)
  var yarimGenis = Math.tan(kamera.fov * Math.PI / 360) * kamera.aspect * kam.uzak;
  var xs = Math.max(0, SAHA_X - yarimGenis * 0.22);
  _ist.x = THREE.MathUtils.clamp(_ist.x, -xs, xs);
  _ist.z = THREE.MathUtils.clamp(_ist.z, -3, 5);
  // Feza (ya da bizden biri) topu sürerken biraz yakınlaş
  var biz = FUTBOL.sahip === 'biz' || (FUTBOL.kim && !/^r\d/.test(FUTBOL.kim));
  var tabanUzak = (FUTBOL.kim === 'feza' ? 17 : biz ? 17.8 : 18.5) * (kamera.aspect < 1.3 ? 1.12 : 1) * KAM_UZAK;
  // vurgu (uçarak kurtarış / uçan kafa): bakış noktası kaleci/kafacı ile topun ortasına kayar, kamera biraz yaklaşır
  // (aşağıdaki kadraj hesabı top ve kontrol edilen oyuncuyu yine her an içeride tutar)
  vurgu.k = 0;
  if (vurgu.T > 0 && (durum === 'oyun' || durum === 'altin')) {
    vurgu.T -= dt;
    var gecen = vurgu.sure - vurgu.T;
    vurgu.k = Math.max(0, Math.min(1, gecen / 0.18, vurgu.T / 0.35));
    vurgu.k = vurgu.k * vurgu.k * (3 - 2 * vurgu.k);
    if (vurgu.kim) noktaOku(vurgu.kim, vurgu.nokta);
    _vn.set((vurgu.nokta.x + _topV.x) / 2, 0, (vurgu.nokta.z + _topV.z) / 2);
    _ist.x += (_vn.x - _ist.x) * 0.7 * vurgu.k;
    _ist.z += (_vn.z * 0.55 + 1.3 - _ist.z) * 0.5 * vurgu.k;
  } else vurgu.T = 0;
  var istUzak = tabanUzak;
  // --- kadraj: top (her zaman) + kontrol edilen oyuncu (her zaman) + hücumda rakip kale; sığmazsa biraz uzaklaş
  var tanG = Math.tan(kamera.fov * Math.PI / 360) * kamera.aspect, M = 0.7, uzakTavan = 1.3;
  var kp = FUTBOL.kontrolPoz, kpVar = kp && typeof kp.x === 'number' && FUTBOL.durumu !== 'bitti' && FUTBOL.durumu !== 'gol';
  // rakip kaleci topu elinde tutuyorsa top oyunda değil: bizimkiler geride kalmasın diye biraz daha geniş bak
  try { var sh0 = window.OYUN && OYUN.top && OYUN.top.sahip; if (sh0 && sh0.kaleci && sh0.takim !== 0) { M = 0.78; uzakTavan = 1.5; } } catch (e0) {}
  var tx = _topV.x, mn = tx, mx = tx;
  if (kpVar) { mn = Math.min(mn, kp.x); mx = Math.max(mx, kp.x); }
  // orta: ortayı yapan + ortanın gittiği ceza alanı birlikte kadrajda (gerekirse biraz uzaklaş)
  var ortaVar = false;
  if (orta.T > 0 && (durum === 'oyun' || durum === 'altin')) {
    orta.T -= dt; ortaVar = true;
    if (orta.kim) noktaOku(orta.kim, orta.nokta);
    var kutuX = orta.takim === 0 ? SAHA_X - 3.5 : -SAHA_X + 3.5;
    mn = Math.min(mn, kutuX, orta.nokta.x); mx = Math.max(mx, kutuX, orta.nokta.x);
    uzakTavan = Math.max(uzakTavan, 1.4);
  } else orta.T = 0;
  // vurgu: uçan kaleci / kafacı da kadraj kenarına sıkışmasın
  if (vurgu.k > 0.2) { mn = Math.min(mn, vurgu.nokta.x); mx = Math.max(mx, vurgu.nokta.x); }
  var kaleX = SAHA_X + 0.3, kaleIste = (FUTBOL.sahip === 'biz' && tx > 2) || (FUTBOL.sahip !== 'onlar' && tx > 7);
  var mxK = kaleIste ? Math.max(mx, kaleX) : mx;
  var gerek = (mxK - mn) / (2 * M * tanG);
  if (gerek > tabanUzak * uzakTavan && kaleIste) { gerek = (mx - mn) / (2 * M * tanG); mxK = mx; kaleIste = false; }
  istUzak = Math.min(tabanUzak * uzakTavan, Math.max(tabanUzak, gerek));
  var hw = M * tanG * Math.max(kam.uzak, 1);
  var lo = mxK - hw, hi = mn + hw;
  if (lo <= hi) _ist.x = THREE.MathUtils.clamp(_ist.x, lo, hi);
  else _ist.x = THREE.MathUtils.clamp((mn + mx) / 2, tx - hw, tx + hw);   // ikisi sığmıyor: top öncelikli, oyuncuya doğru
  // derinlik: yakın kenar (ekranın altı, düğmeler) — top ve oyuncu ekranın alt kenarına fazla inmesin
  // (uzak kenar: ekranın üstündeki skor şeridinin altına girmesin; yakın kenar öncelikli)
  // havadaki top ekranda yukarı çıkar: yüksekliğini uzak kenar hesabına kat (yüksek top ekranın üstünden kaçmasın)
  // sınırlar kameranın eğimine göre: ekranın aynı yüksekliği (merkezden ~10,8° yukarı / ~8,6° aşağı) = 38°'de 7,2 m / 3,6 m
  var sA = Math.sin(kam.aci), cA = Math.cos(kam.aci);
  var uzakD = kam.uzak * (sA / Math.tan(kam.aci - 0.188) - cA), yakin = kam.uzak * (cA - sA / Math.tan(kam.aci + 0.150));
  var enYakinZ = _topV.z, enUzakZ = _topV.z - 1.3 * Math.max(0, _topV.y - 0.3);
  if (kpVar) { enYakinZ = Math.max(enYakinZ, kp.z); enUzakZ = Math.min(enUzakZ, kp.z); }
  if (ortaVar) { enYakinZ = Math.max(enYakinZ, orta.nokta.z); enUzakZ = Math.min(enUzakZ, orta.nokta.z, 0); }
  _ist.z = Math.min(_ist.z, enUzakZ + uzakD);
  _ist.z = Math.min(6.5, Math.max(_ist.z, enYakinZ - yakin));
  if (kam._ani) { kam.hedef.copy(_ist); kam.hedefHiz.set(0, 0, 0); kam.ist.copy(_ist); kam.istUzak = istUzak; kam.uzak = istUzak; kam.uzakHiz = 0; }
  // top kadrajın kenarına yaklaştıkça takip hızlanır (uzun paslarda top ekrandan kaçmasın)
  var tamG = tanG * Math.max(kam.uzak, 1), e = Math.abs(tx - kam.hedef.x) / tamG;
  var kenar = Math.max(THREE.MathUtils.clamp((e - 0.5) / 0.35, 0, 1), vurgu.k * 0.6, ortaVar ? 0.35 : 0);
  var w = 3.2 + 5 * kenar;
  var golSonu = durum === 'gol' && kam.odakSure <= 0 && !kam.sonraki;   // kutlama bitti: başlama vuruşuna erken ve yumuşak dön
  if (golSonu) w = 5;
  // ön yumuşatma: top sahibi değişince / vuruşta istenen nokta birden metrelerce sıçrar; yay bunu ani bir silkinmeyle izlerdi.
  // Önce kısa bir süzgeçten geçir (kare hızından bağımsız), sonra yay → kamera hiç silkinmeden, akıcı kayar.
  var sz = golSonu ? 1 : 1 - Math.exp(-(6 + 14 * kenar) * dt);   // gol sonrası orta noktaya dönüş eskisi kadar çabuk
  if (kam._ani) { kam.emX = kam.emZ = 0; }
  _ist.x += kam.emX; _ist.z += kam.emZ;   // kenar emniyetinin yumuşak kaydırması
  kam.ist.x += (_ist.x - kam.ist.x) * sz; kam.ist.z += (_ist.z - kam.ist.z) * sz;
  kam.istUzak += (istUzak - kam.istUzak) * (1 - Math.exp(-3 * dt));
  var r = yay(kam.hedef.x, kam.ist.x, kam.hedefHiz.x, w, dt); kam.hedef.x = r[0]; kam.hedefHiz.x = r[1];
  r = yay(kam.hedef.z, kam.ist.z, kam.hedefHiz.z, w * 0.8, dt); kam.hedef.z = r[0]; kam.hedefHiz.z = r[1];
  // güvenlik: top asla kadrajın %85'inden dışarı çıkmasın (maç akarken)
  var sinir = 0.85 * tamG;
  if (durum !== 'gol' && durum !== 'bitti') {
    if (tx - kam.hedef.x > sinir) { kam.hedef.x = tx - sinir; kam.hedefHiz.x = Math.max(kam.hedefHiz.x, _tvel.x); }
    else if (kam.hedef.x - tx > sinir) { kam.hedef.x = tx + sinir; kam.hedefHiz.x = Math.min(kam.hedefHiz.x, _tvel.x); }
  }
  r = yay(kam.uzak, kam.istUzak, kam.uzakHiz, kam.istUzak > kam.uzak ? 2.2 : 1.2, dt); kam.uzak = r[0]; kam.uzakHiz = r[1];

  // --- yakın plan (odak) karışımı
  if (kam.odakSure > 0) {
    if (!(kam.odakTur === 'kupa' && durum === 'bitti')) kam.odakSure -= dt;
    if (kam.odakSure <= 0 && kam.sonraki) { var sh = kam.sonraki; kam.sonraki = null; KAMERA.odak(sh, kam.sonrakiO); }
    // gol sevinci yakın planı başlama vuruşuna kadar sürer: kutlama bitince kamera henüz kimsenin olmadığı boş orta sahaya kaymasın
    // (başlama vuruşunda oyuncular yerine dizilir, kamera kısa bir geçişle oraya gelir)
    if (kam.odakSure <= 0 && kam.odakTur === 'gol' && durum === 'gol') kam.odakSure = 0.02;
    if (kam.odak) noktaOku(kam.odak, kam.odakNokta);
    if (kam.odakTur === 'gol' && durum === 'gol') golYonu(dt);
  }
  var odakIst = kam.odakSure > 0 ? 1 : 0;
  r = yay(kam.odakK, odakIst, kam.odakKHiz, golSonu ? 4.5 : 3.0, dt); kam.odakK = Math.max(0, Math.min(1, r[0])); kam.odakKHiz = r[1];

  var ac = kam.aci, uz = kam.uzak * (1 - (1 - vurgu.uzakK) * vurgu.k);
  _poz.set(kam.hedef.x, uz * Math.sin(ac), kam.hedef.z + uz * Math.cos(ac));
  _bak.set(kam.hedef.x, 0.4, kam.hedef.z);
  if (kam.odakK > 0.001) {
    var k = kam.odakK * kam.odakK * (3 - 2 * kam.odakK);
    var on = kam.odakNokta;
    var oa = kam.odakAci, ou = kam.odakUzak, oy = kam.odakYon;
    _odakPoz.set(on.x + Math.sin(oy) * ou * Math.cos(oa), on.y + 0.6 + ou * Math.sin(oa), on.z + Math.cos(oy) * ou * Math.cos(oa));
    _poz.lerp(_odakPoz, k);
    _tmp.set(on.x, on.y + kam.odakBakY, on.z);
    _bak.lerp(_tmp, k);
  }
  // sarsıntı (çok hafif)
  if (kam.sarsT > 0) {
    kam.sarsT -= dt;
    var s = kam.sarsGuc * 0.12 * Math.max(0, kam.sarsT / kam.sarsSure), tt = ZAMAN.gercekT * 40;
    _poz.x += Math.sin(tt * 1.3) * s; _poz.y += Math.sin(tt * 1.7 + 1) * s * 0.7;
    if (kam.sarsT <= 0) kam.sarsGuc = 0;
  }
  // giriş ekranından maça yumuşak geçiş
  if (kam.gecisT > 0) {
    kam.gecisT = Math.max(0, kam.gecisT - dt);
    var gk = 1 - kam.gecisT / (kam.gecisSure || 1.6);
    // kısa geçiş (başlama vuruşu): hızlı başlayıp yumuşak biter → Feza ve top hemen ekrana gelir; uzun geçiş (girişten maça): yumuşak başla-bitir
    gk = kam.gecisSure < 1 ? 1 - (1 - gk) * (1 - gk) * (1 - gk) : gk * gk * (3 - 2 * gk);
    _poz.lerpVectors(kam.gecisPoz, _poz, gk); _bak.lerpVectors(kam.gecisBak, _bak, gk);
  }
  kamera.position.copy(_poz);
  kamera.lookAt(_bak);
  // emniyet: maç akarken top (yüksek top / uzun yumruk-degaj dahil) ya da çocuğun yönettiği oyuncu ekran kenarına yaklaşırsa kadraj o yöne kayar.
  // İki kademe: kenara yaklaşınca YUMUŞAK (kalıcı küçük kaydırma, yay üstünden süzülür → silkinme yok);
  // yalnız gerçekten taşmak üzereyken (çok hızlı top) aynı karede SERT düzeltme.
  var emnK = 1 - Math.exp(-6 * dt), emnS = Math.exp(-0.9 * dt);
  if ((durum === 'oyun' || durum === 'altin') && kam.odakK < 0.05 && kam.gecisT <= 0) {
    kamera.updateMatrixWorld();
    _tmp.copy(_topV).project(kamera);
    if (_tmp.z < 1) {
      var tamY = Math.tan(kamera.fov * Math.PI / 360) * uz, gX = tamY * kamera.aspect, gZ = tamY * 1.3;
      var kq = FUTBOL.kontrolPoz, kVar = kq && typeof kq.x === 'number' && !BAYRAK.kpYok;
      if (kVar) { _vn.set(kq.x, 0.5, kq.z).project(kamera); if (_vn.z >= 1) kVar = false; }
      // yumuşak kademe
      var sx = tasma(_tmp.x, 0.78, -0.78), sz2 = tasma(_tmp.y, 0.66, -0.8);
      if (kVar) {
        var kx = tasma(_vn.x, 0.86, -0.86);
        // oyuncuya doğru kayarken top karşı kenardan çıkmasın
        if (kx > 0) kx = Math.min(kx, Math.max(0, _tmp.x - sx + 0.8)); else if (kx < 0) kx = Math.max(kx, Math.min(0, _tmp.x - sx - 0.8));
        if (kaleIste && kx < 0) kx = 0;   // hücumda oyuncu için kaleyi kadrajdan atma
        if (!sx) sx = kx;
      }
      if (sx) kam.emX += sx * gX * emnK; else kam.emX *= emnS;
      if (sz2) kam.emZ -= sz2 * gZ * emnK; else kam.emZ *= emnS;
      // sert kademe
      var dx = tasma(_tmp.x, 0.9, -0.9) * gX, dz = -tasma(_tmp.y, 0.78, -0.9) * gZ;
      if (dx || dz) {
        FUTBOL._kayma = (FUTBOL._kayma || 0) + 1;
        kam.hedef.x += dx; kam.hedef.z += dz; kam.ist.x += dx; kam.ist.z += dz;
        kam.emX += dx; kam.emZ += dz;
        _poz.x += dx; _poz.z += dz; _bak.x += dx; _bak.z += dz;
        kamera.position.copy(_poz); kamera.lookAt(_bak);
      }
    } else { kam.emX *= emnS; kam.emZ *= emnS; }
  } else { kam.emX *= emnS; kam.emZ *= emnS; }
  kam.emX = THREE.MathUtils.clamp(kam.emX, -8, 8); kam.emZ = THREE.MathUtils.clamp(kam.emZ, -5, 5);
  kam.sonBak.copy(_bak);
  kam._ani = false;
  onuKapatanlar(kam.odakK > 0.35 ? kam.odakNokta : null);
}

// gol sevinci yakın planı: koşup gelen arkadaşlar golcünün önüne (kameraya sırtı dönük) dizilirse kamera yavaşça yana döner;
// golcü kameraya bakar (+z), bu yüzden yalnız ön yarıda (±55°) en az kapatılan açıyı seçer
function golYonu(dt) {
  if (!window.OYUN || typeof OYUN.oyuncular !== 'function') return;
  var liste; try { liste = OYUN.oyuncular(); } catch (e) { return; }
  if (!liste) return;
  var on = kam.odakNokta, enIyi = kam.odakYonTaban, enAz = 1e9;
  for (var c = -55; c <= 55; c += 11) {
    var a = c * Math.PI / 180, sx = Math.sin(a), sz = Math.cos(a), ceza = Math.abs(a - kam.odakYonTaban) * 0.2 + Math.abs(a - kam.odakYon) * 0.15;
    for (var i = 0; i < liste.length; i++) {
      var p = liste[i]; if (!p || !p.pos || !p.kim || /^r\d/.test(p.kim)) continue;
      var dx = p.pos.x - on.x, dz = p.pos.z - on.z, d = Math.hypot(dx, dz);
      if (d < 0.25 || d > 4) continue;                       // golcünün kendisi / uzaktakiler
      var ileri = dx * sx + dz * sz; if (ileri <= 0.1) continue;   // golcünün arkasında/yanında: kapatmaz
      var yan = Math.abs(dx * sz - dz * sx);
      if (yan < 0.85) ceza += (0.85 - yan) * (1 + 1 / Math.max(0.6, ileri));
    }
    if (ceza < enAz) { enAz = ceza; enIyi = a; }
  }
  kam.odakYon += (enIyi - kam.odakYon) * (1 - Math.exp(-2.2 * dt));
}

// yakın planda kamera ile hedef arasında kalıp görüntüyü kapatan oyuncuları o an gizle (sonra geri aç)
var gizli = [];
var _d1 = new V(), _d2 = new V();
function onuKapatanlar(hedef) {
  var i;
  for (i = 0; i < gizli.length; i++) gizli[i].visible = true;
  gizli.length = 0;
  if (!hedef || !window.OYUN || typeof OYUN.oyuncular !== 'function') return;
  var liste; try { liste = OYUN.oyuncular(); } catch (e) { return; }
  if (!liste) return;
  _d1.subVectors(hedef, kamera.position); var L = _d1.length(); if (L < 0.5) return; _d1.divideScalar(L);
  for (i = 0; i < liste.length; i++) {
    var p = liste[i], g = p && p.k && p.k.grup; if (!g || !g.visible) continue;
    // görünen yer (tekrarda kayıttan gelen konum; maçta p.pos ile aynı)
    _d2.set(g.position.x, 0.7, g.position.z).sub(kamera.position);
    var t = _d2.dot(_d1);                       // ışın boyunca uzaklık
    if (t <= 0 || t > L - 2.2) continue;         // hedefin yakınındakiler (takım) görünür kalsın
    var yan = Math.sqrt(Math.max(0, _d2.lengthSq() - t * t));
    if (yan < 0.6 * t + 1.0 || t < 4) { g.visible = false; gizli.push(g); }
  }
}

// ---------------------------------------------------------------- FUTBOL (sistemler, döngü, test kancaları)
var sistemler = [];   // {ad, s, basladi}
var basladi = false;
var fps = 60, fpsSay = 0, fpsT = 0, kareMsTop = 0, kareMsN = 0, iyiSn = 0;

function oyunBilgi() {
  try { return window.OYUN && typeof OYUN.bilgi === 'function' ? OYUN.bilgi() : null; } catch (e) { hata('OYUN.bilgi', e); return null; }
}
function sistemBaslat(k) {
  if (k.basladi) return;
  k.basladi = true;
  if (typeof k.s.baslat === 'function') { try { k.s.baslat(); } catch (e) { hata(k.ad + '.baslat', e); k.hata = true; } }
}

var FUTBOL = {
  surum: 1,
  bayrak: BAYRAK,
  durumu: 'baslik',
  skor: [0, 0], sure: 0, devre: 1, rakip: BAYRAK.rakip || null,
  top: { x: 0, y: 0.22, z: 0, vx: 0, vy: 0, vz: 0 },   // OYUN yazabilir (ya da OYUN.topKonum() verir)
  kim: null,          // topu kim sürüyor (topAl/topKap olaylarından)
  kontrol: null, sahip: null,
  sahne: sahne, kamera: kamera, renderer: renderer,
  sistem: function (ad, s) {
    if (!s) return;
    for (var i = 0; i < sistemler.length; i++) if (sistemler[i].ad === ad) { hata('sistem', 'aynı adla iki kez kayıt: ' + ad); return; }
    var k = { ad: ad, s: s, basladi: false, hata: false };
    sistemler.push(k);
    if (basladi) sistemBaslat(k);
  },
  hata: hata,
  basla: function () {
    if (basladi) return;
    basladi = true;
    boyutla();
    for (var i = 0; i < sistemler.length; i++) sistemBaslat(sistemler[i]);
    // SAHA ışık koymadıysa yedek ışık (sayfa kara görünmesin)
    var isik = false; sahne.traverse(function (o) { if (o.isLight) isik = true; });
    if (!isik) { var h = new THREE.HemisphereLight(0xffffff, 0x557744, 2.2); h.name = 'yedekIsik'; sahne.add(h); }
    KAMERA.aniden();
    isit();
    son = performance.now();
    requestAnimationFrame(dongu);
    try { document.documentElement.classList.add('ff-hazir'); } catch (e) {}
  },
  sifirla: function () {
    GIRDI.sifirla();
    ZAMAN.olcek = 1; yavasKalan = 0; kam.odakSure = 0; kam.odakK = 0; kam.sarsT = 0;
    for (var i = 0; i < sistemler.length; i++) {
      var k = sistemler[i];
      if (typeof k.s.sifirla === 'function') { try { k.s.sifirla(); } catch (e) { hata(k.ad + '.sifirla', e); } }
    }
    KAMERA.aniden();
  },
  adim: function (sn) {               // test: sn saniye oyunu eşzamanlı ilerlet, sonra bir kare çiz
    var n = Math.max(1, Math.round((sn || ADIM) / ADIM));
    for (var i = 0; i < n; i++) { sabitAdim(); kameraGuncelle(ADIM); }
    ciz();
    return FUTBOL.bilgi();
  },
  bilgi: function () {
    var t = FUTBOL.top;
    return {
      durum: FUTBOL.durumu, fps: Math.round(fps), skor: (FUTBOL.skor || [0, 0]).slice(), sure: FUTBOL.sure, devre: FUTBOL.devre,
      rakip: FUTBOL.rakip, hatalar: hatalar.slice(),
      sistemler: sistemler.map(function (k) { return k.ad + (k.hata ? '!' : ''); }),
      top: { x: +(+t.x).toFixed(2), y: +(+t.y).toFixed(2), z: +(+t.z).toFixed(2) },
      kim: FUTBOL.kim, kontrol: FUTBOL.kontrol, oyun: oyunBilgi(), tekrar: !!FUTBOL.tekrar,
      cizim: renderer ? renderer.info.render.calls : 0, ucgen: renderer ? renderer.info.render.triangles : 0,
      cozunurluk: +(tabanPR * prOlcek).toFixed(2), hiz: BAYRAK.hiz, t: +ZAMAN.t.toFixed(2),
      dusukGuc: !!FUTBOL.dusukGuc, ilkKareMs: FUTBOL.ilkKareMs || null
    };
  },
  ciz: function () { ciz(); }
};

// olaylardan durum takibi
OLAY.on('durum', function (d) {
  if (d && typeof d === 'object') d = d.d || d.durum;
  if (typeof d !== 'string') return;
  var onceki = FUTBOL.durumu;
  FUTBOL.durumu = d;
  if (d === 'baslik') KAMERA.aniden();
  else if (onceki === 'baslik') { isit(); kam.gecisT = kam.gecisSure = 1.6; kam.gecisPoz.copy(kamera.position); kam.gecisBak.copy(kam.sonBak); kam.odakK = 0; kam.odakKHiz = 0; }
  // golden / devre arasından sonra başlama vuruşu: kadraj ortaya kısa, yumuşak bir süzülüşle gelsin (sahayı boydan boya kaymasın)
  else if ((d === 'oyun' || d === 'altin') && (onceki === 'gol' || onceki === 'tekrar' || onceki === 'devre')) {
    // golden sonra: sevinç yakın planı başlama vuruşuna kadar sürdüğü için doğrudan (televizyondaki gibi) kesme → Feza ve top ilk karede ekranda
    kam.gecisT = kam.gecisSure = onceki === 'devre' ? 0.5 : 0; kam.gecisPoz.copy(kamera.position); kam.gecisBak.copy(kam.sonBak);
    kam.odakSure = 0; kam.odakK = 0; kam.odakKHiz = 0; kam.sonraki = null; kam._ani = true;
  }
});
OLAY.on('gol', function (g) {
  if (g && g.skor) FUTBOL.skor = g.skor.slice();
  var emir = kam.sonOdakEmri;
  ZAMAN.yavas(0.35, 0.6);
  // OYUN/başkası bu adımda yakın plan istemediyse: topa (ağa) kısa yakın plan
  golBekleyen = { emir: emir, x: FUTBOL.top.x, y: FUTBOL.top.y, z: FUTBOL.top.z };
  if (g && g.yildiz) KAMERA.sars(0.5, 0.35); else KAMERA.sars(0.25, 0.25);
});
var golBekleyen = null;
OLAY.on('sure', function (s) { if (s) { if (typeof s.kalan === 'number') FUTBOL.sure = s.kalan; if (s.devre) FUTBOL.devre = s.devre; } });
OLAY.on('topAl', function (v) { if (v && v.kim) FUTBOL.kim = v.kim; });
OLAY.on('topKap', function (v) { if (v && v.kim) FUTBOL.kim = v.kim; });
OLAY.on('vurus', function (v) { FUTBOL.kim = null; if (v && v.tur === 'yildiz') KAMERA.sars(0.35, 0.3); });
OLAY.on('rakip', function (r) { FUTBOL.rakip = r; });
// --- yeni anlar: uçarak kurtarış, uçan kafa, orta
function macAkiyor() { var d = FUTBOL.durumu; return (d === 'oyun' || d === 'altin') && !tk.aktif; }
function takimNo(t) { return t === 1 || t === 'onlar' ? 1 : 0; }
function vurguBaslat(v, sn, uzakK, yavasK, yavasSn) {
  if (!macAkiyor()) return;
  vurgu.kim = v && v.kim || null;
  if (v && v.pos && typeof v.pos.x === 'number') vurgu.nokta.set(v.pos.x, v.pos.y || 0, v.pos.z || 0);
  else if (!(vurgu.kim && noktaOku(vurgu.kim, vurgu.nokta))) vurgu.nokta.copy(_topV);
  vurgu.T = vurgu.sure = sn; vurgu.uzakK = uzakK;
  // kısa, hafif ağır çekim (en çok 4 sn'de bir: art arda kurtarışlarda oyun ağırlaşmasın; hızlandırılmış testte yok)
  if (yavasK && BAYRAK.hiz <= 1 && ZAMAN.gercekT - vurgu.sonYavas > 4 && yavasKalan <= 0) { vurgu.sonYavas = ZAMAN.gercekT; ZAMAN.yavas(yavasK, yavasSn); }
}
OLAY.on('ucarakKurtaris', function (v) { vurguBaslat(v, 0.95, 0.88, 0.4, 0.42); });
OLAY.on('ucanKafa', function (v) {
  vurguBaslat(v, 1.0, 0.87, 0.38, 0.5);
  orta.T = 0;
  if (v && v.pos) { tk.kafaPos.set(v.pos.x, v.pos.y || 0, v.pos.z || 0); tk.kafaKare = tkKare; tk.kafaUcan = true; tk.kafaKim = v.kim || null; }
});
OLAY.on('kafaVurus', function (v) {
  orta.T = 0;
  if (v && v.pos && !(tk.kafaUcan && tkKare - tk.kafaKare < 3)) { tk.kafaPos.set(v.pos.x, v.pos.y || 0, v.pos.z || 0); tk.kafaKare = tkKare; tk.kafaUcan = false; tk.kafaKim = v.kim || null; }
});
OLAY.on('orta', function (v) {
  if (!macAkiyor()) return;
  orta.T = 1.6; orta.takim = takimNo(v && v.takim); orta.kim = v && v.kim || null;
  if (!(orta.kim && noktaOku(orta.kim, orta.nokta))) orta.nokta.copy(_topV);
});
OLAY.on('topAl', function () { orta.T = Math.min(orta.T, 0.25); });
OLAY.on('topKap', function () { orta.T = Math.min(orta.T, 0.25); });

// ---------------------------------------------------------------- GOL TEKRARI
// Son ~3,3 sn'nin top + oyuncu konumları halka bellekte; bizim golümüzden ~1 sn sonra ağır çekim tekrar (dokununca atlanır).
var TK_N = 200, TK_OY = 12, TK_A = 7 + TK_OY * 10;
var tkVeri = new Float32Array(TK_N * TK_A), tkAnim = new Array(TK_N * TK_OY), tkKare = 0, tkSay = 0;
var tkYedek = new Float32Array(7 + TK_OY * 16), tkYedekAnim = new Array(TK_OY);
var tk = { aktif: false, bekle: 0, golKare: -1, c: 0, bas: 0, son: 0, hiz: 0.6, yildiz: false, kamTur: 0, golSay: 0,
  ilk: true, agSallandi: false, liste: null, kamPoz: new V(), kamBak: new V(), topX: 0,
  tur: null, kafaPos: new V(), kafaKare: -999, kafaUcan: false, kafaC: -1 };
var _tq1 = new THREE.Quaternion(), _tq2 = new THREE.Quaternion(), _tv = new V(), _tp = new V();
function tkKaydet() {
  var O = window.OYUN; if (!O || !O.top || !O.top.pos || typeof O.oyuncular !== 'function') return;
  var d = FUTBOL.durumu; if (d !== 'oyun' && d !== 'altin' && d !== 'gol') return;
  var liste; try { liste = O.oyuncular(); } catch (e) { return; }
  if (!liste) return;
  var s = tkKare % TK_N, b = s * TK_A, t = O.top, m = t.mesh;
  tkVeri[b] = t.pos.x; tkVeri[b + 1] = t.pos.y; tkVeri[b + 2] = t.pos.z;
  if (m) { tkVeri[b + 3] = m.quaternion.x; tkVeri[b + 4] = m.quaternion.y; tkVeri[b + 5] = m.quaternion.z; tkVeri[b + 6] = m.quaternion.w; }
  else { tkVeri[b + 3] = tkVeri[b + 4] = tkVeri[b + 5] = 0; tkVeri[b + 6] = 1; }
  for (var i = 0; i < TK_OY; i++) {
    var p = liste[i], ai = s * TK_OY + i;
    if (!p || !p.k || !p.k.grup) { tkAnim[ai] = null; continue; }
    var k = p.k, g = k.grup, o = b + 7 + i * 10;
    tkVeri[o] = g.position.x; tkVeri[o + 1] = g.position.y; tkVeri[o + 2] = g.position.z;
    tkVeri[o + 3] = typeof k.yaw === 'number' ? k.yaw : g.rotation.y;
    tkVeri[o + 4] = p.vel ? p.vel.x : 0; tkVeri[o + 5] = p.vel ? p.vel.z : 0;
    tkVeri[o + 6] = k.at || 0; tkVeri[o + 7] = k.ops ? k.ops.hiz || 0 : 0; tkVeri[o + 8] = k.ops ? (k.ops.yon == null ? 1 : k.ops.yon) : 1;
    tkAnim[ai] = k.animAd || 'dur';
  }
  tkKare++; if (tkSay < TK_N) tkSay++;
}
function aciLerp(a, b, t) { var d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * t; }
function tkBaslat() {
  var O = window.OYUN; if (!O || !O.top || typeof O.oyuncular !== 'function') return;
  var ilk = tkKare - tkSay;
  var kafaTk = !tk.yildiz && (tk.tur === 'kafa' || tk.tur === 'ucanKafa');
  if (kafaTk && tk.kafaC < 0) tk.kafaC = Math.max(ilk, tk.golKare - 18);   // kafa anı bilinmiyorsa: golden ~0,3 sn önce
  tk.bas = Math.max(ilk, tk.golKare - Math.round((tk.yildiz ? 1.8 : kafaTk ? 1.7 : 1.35) * 60));
  if (kafaTk) tk.bas = Math.max(ilk, Math.min(tk.golKare - 60, tk.kafaC - 50));   // kafadan ~0,8 sn önce başlar (ortanın son kısmı)
  tk.son = Math.min(tkKare - 1, tk.golKare + 20);
  if (tk.son - tk.bas < 40) return;
  var liste; try { liste = O.oyuncular(); } catch (e) { return; }
  tk.liste = liste;
  onuKapatanlar(null);   // yakın planın geçici gizlediklerini önce aç (gizli hâl yedeğe girmesin)
  // şimdiki hâli sakla (tekrar bitince geri konur)
  var t = O.top, m = t.mesh;
  tkYedek[0] = t.pos.x; tkYedek[1] = t.pos.y; tkYedek[2] = t.pos.z;
  if (m) { tkYedek[3] = m.quaternion.x; tkYedek[4] = m.quaternion.y; tkYedek[5] = m.quaternion.z; tkYedek[6] = m.quaternion.w; }
  for (var i = 0; i < TK_OY; i++) {
    var p = liste[i]; tkYedekAnim[i] = null;
    if (!p || !p.k || !p.k.grup) continue;
    var k = p.k, g = k.grup, o = 7 + i * 16;
    tkYedek[o] = g.position.x; tkYedek[o + 1] = g.position.y; tkYedek[o + 2] = g.position.z; tkYedek[o + 3] = g.rotation.y;
    tkYedek[o + 4] = k.yaw || 0; tkYedek[o + 5] = k.hedefYaw || 0; tkYedek[o + 6] = k.bakisT || 0; tkYedek[o + 7] = k.at || 0;
    tkYedek[o + 8] = k.ops ? k.ops.hiz || 0 : 0; tkYedek[o + 9] = k.ops ? (k.ops.yon == null ? 1 : k.ops.yon) : 1;
    tkYedek[o + 10] = k._vurdu ? 1 : 0; tkYedek[o + 11] = k.animBitti ? 1 : 0; tkYedek[o + 12] = g.visible ? 1 : 0;
    tkYedekAnim[i] = k.animAd || 'dur';
  }
  tk.c = tk.bas; tk.basT = ZAMAN.gercekT; tk.aktif = true; tk.ilk = true; tk.agSallandi = false; tk.hAn = 0;
  tk.kamTur = tk.yildiz ? 0 : kafaTk ? 2 : (tk.golSay++ % 2);
  tk.hiz = tk.yildiz ? 0.55 : 0.62;
  if (kafaTk) {
    // kafa anının yeri (kayıttan): yandan alçak kamera bunun önüne kurulur
    var kb = ((tk.kafaC % TK_N) + TK_N) % TK_N * TK_A;
    tk.kafaPos.set(tkVeri[kb], tkVeri[kb + 1], tkVeri[kb + 2]);
  }
  FUTBOL.tekrar = KAMERA.tekrar = true;
  kamera.fov = kamera.aspect < 1.25 ? 36 : 30; kamera.updateProjectionMatrix();
  OLAY.emit('tekrar', { aktif: true, tur: 'basla', yildiz: tk.yildiz });
  OLAY.emit('golTekrar', { acik: true, yildiz: tk.yildiz });
  tk.oncekiDurum = FUTBOL.durumu;
  OLAY.emit('durum', 'tekrar');
}
function tkUygula(c) {
  var O = window.OYUN, liste = tk.liste; if (!O || !liste) return;
  var f0 = Math.floor(c), f1 = Math.min(f0 + 1, tk.son), a = c - f0;
  var b0 = (f0 % TK_N) * TK_A, b1 = (f1 % TK_N) * TK_A, t = O.top;
  t.pos.set(tkVeri[b0] + (tkVeri[b1] - tkVeri[b0]) * a, tkVeri[b0 + 1] + (tkVeri[b1 + 1] - tkVeri[b0 + 1]) * a, tkVeri[b0 + 2] + (tkVeri[b1 + 2] - tkVeri[b0 + 2]) * a);
  if (t.mesh) {
    _tq1.set(tkVeri[b0 + 3], tkVeri[b0 + 4], tkVeri[b0 + 5], tkVeri[b0 + 6]); _tq2.set(tkVeri[b1 + 3], tkVeri[b1 + 4], tkVeri[b1 + 5], tkVeri[b1 + 6]);
    t.mesh.position.copy(t.pos); t.mesh.quaternion.copy(_tq1).slerp(_tq2, a);
  }
  var dt = ADIM * (tk.hAn || tk.hiz);
  for (var i = 0; i < TK_OY; i++) {
    var p = liste[i], ad = tkAnim[(f0 % TK_N) * TK_OY + i];
    if (!p || !p.k || !p.k.grup || !ad) continue;
    var k = p.k, g = k.grup, o0 = b0 + 7 + i * 10, o1 = b1 + 7 + i * 10;
    var yaw = aciLerp(tkVeri[o0 + 3], tkVeri[o1 + 3], a);
    try {
      if (k.animAd !== ad && typeof k.anim === 'function') k.anim(ad, { hiz: tkVeri[o0 + 7], yon: tkVeri[o0 + 8] });
      k.at = tkVeri[o0 + 6]; if (k.ops) { k.ops.hiz = tkVeri[o0 + 7]; k.ops.yon = tkVeri[o0 + 8]; }
      k._vurdu = true; k.yaw = k.hedefYaw = yaw; k.bakisT = 1;
      _tv.set(tkVeri[o0 + 4], 0, tkVeri[o0 + 5]);
      if (typeof k.guncelle === 'function') k.guncelle(dt, _tv);
    } catch (e) { hata('tekrar oyuncu', e); }
    g.position.set(tkVeri[o0] + (tkVeri[o1] - tkVeri[o0]) * a, tkVeri[o0 + 1] + (tkVeri[o1 + 1] - tkVeri[o0 + 1]) * a, tkVeri[o0 + 2] + (tkVeri[o1 + 2] - tkVeri[o0 + 2]) * a);
    g.rotation.y = yaw; g.visible = true;
  }
  // top ağa girerken ağ yeniden sallansın
  if (!tk.agSallandi && f0 >= tk.golKare - 2) {
    tk.agSallandi = true;
    try { if (window.SAHA && typeof SAHA.agSalla === 'function') SAHA.agSalla(t.pos.x > 0 ? 1 : 0, t.pos, 1); } catch (e) { hata('tekrar ağ', e); }
  }
}
function tkAdim() {
  // kafa golü tekrarı: kafa anına yaklaşırken yavaşlar (uçuş net görünsün), sonra topun ağa gidişi normal ağır çekim
  var h = tk.hiz;
  if (tk.kamTur === 2 && tk.kafaC >= 0) { var u = Math.abs(tk.c - tk.kafaC); h = u < 28 ? 0.3 + (tk.hiz - 0.3) * Math.max(0, (u - 10) / 18) : tk.hiz; }
  tk.c += h; tk.hAn = h;
  if (tk.c >= tk.son) { tkBitir(); return; }
  tkUygula(tk.c);
}
function tkBitir(disaridan) {
  if (!tk.aktif) return;
  tk.aktif = false;
  onuKapatanlar(null);   // tekrar kamerasının gizlediklerini geri aç
  if (!disaridan && FUTBOL.durumu === 'tekrar' && tk.oncekiDurum) OLAY.emit('durum', tk.oncekiDurum);   // maç kaldığı durumdan sürer
  var O = window.OYUN, liste = tk.liste;
  if (O && O.top && liste) {
    var t = O.top, m = t.mesh;
    t.pos.set(tkYedek[0], tkYedek[1], tkYedek[2]);
    if (m) { m.position.copy(t.pos); m.quaternion.set(tkYedek[3], tkYedek[4], tkYedek[5], tkYedek[6]); }
    for (var i = 0; i < TK_OY; i++) {
      var p = liste[i]; if (!p || !p.k || !p.k.grup || !tkYedekAnim[i]) continue;
      var k = p.k, g = k.grup, o = 7 + i * 16;
      try { if (k.animAd !== tkYedekAnim[i] && typeof k.anim === 'function') k.anim(tkYedekAnim[i], { hiz: tkYedek[o + 8], yon: tkYedek[o + 9] }); } catch (e) { hata('tekrar geri', e); }
      g.position.set(tkYedek[o], tkYedek[o + 1], tkYedek[o + 2]); g.rotation.y = tkYedek[o + 3];
      k.yaw = tkYedek[o + 4]; k.hedefYaw = tkYedek[o + 5]; k.bakisT = tkYedek[o + 6]; k.at = tkYedek[o + 7];
      if (k.ops) { k.ops.hiz = tkYedek[o + 8]; k.ops.yon = tkYedek[o + 9]; }
      k._vurdu = tkYedek[o + 10] > 0; k.animBitti = tkYedek[o + 11] > 0; g.visible = true;
    }
  }
  tk.liste = null;
  FUTBOL.tekrar = KAMERA.tekrar = false;
  boyutla();
  GIRDI.sifirla();
  OLAY.emit('tekrar', { aktif: false, tur: 'bitir' });
  OLAY.emit('golTekrar', { acik: false });
}
function tekrarAtla() { if (tk.aktif) tkBitir(); else tk.bekle = 0; }
OLAY.on('tekrarAtla', tekrarAtla);
FUTBOL.tekrar = KAMERA.tekrar = false;
FUTBOL.tekrarAtla = KAMERA.tekrarAtla = tekrarAtla;
OLAY.on('gol', function (g) {
  if (!g || g.takim !== 'biz' || tk.aktif || BAYRAK.tekrarYok) return;
  tk.golKare = tkKare; tk.yildiz = !!g.yildiz; tk.bekle = 1.0;
  tk.golKim = g.kim || null;   // golü atan: tekrar boyunca kadrajda ve önü açık tutulur
  // kafa golü: son 2,5 sn içindeki kafa vuruşu (olay yayılmadıysa gol türünden)
  var kafa = g.tur ? (g.tur === 'kafa' || g.tur === 'ucanKafa') : (tkKare - tk.kafaKare < 150);
  tk.tur = kafa ? (g.tur === 'ucanKafa' || (g.tur !== 'kafa' && tk.kafaUcan) ? 'ucanKafa' : 'kafa') : (g.tur || null);
  tk.kafaC = kafa && tkKare - tk.kafaKare < 150 ? tk.kafaKare : -1;
});
OLAY.on('durum', function (d) {
  if (d && typeof d === 'object') d = d.d || d.durum;
  if (d !== 'gol' && d !== 'tekrar') { tk.bekle = 0; if (tk.aktif) tkBitir(true); }
  // güvenlik: maç sürerken bütün oyuncular kesin görünür
  if (d === 'oyun' || d === 'altin' || d === 'bitti' || d === 'devre') {
    onuKapatanlar(null);
    try { var l = window.OYUN && OYUN.oyuncular && OYUN.oyuncular(); if (l) for (var i = 0; i < l.length; i++) if (l[i] && l[i].k && l[i].k.grup) l[i].k.grup.visible = true; } catch (e) { hata('görünürlük', e); }
  }
});
// golü atanın tekrardaki (kayıttan gelen) yeri; bilinmiyorsa null
function tkGolcu() {
  if (!tk.golKim || !tk.liste) return null;
  for (var i = 0; i < tk.liste.length; i++) { var p = tk.liste[i]; if (p && p.kim === tk.golKim && p.k && p.k.grup) return p.k.grup.position; }
  return null;
}
// tekrar kamerası: kalenin önü-yanından (yıldız şutunda hep) ya da yandan alçak açı; topu yumuşakça izler
function tkKamera(dt) {
  var O = window.OYUN; if (!O || !O.top) return;
  var B = O.top.pos, sg = 1;   // tekrar yalnız bizim gollerimizde: kale hep +x ucunda
  if (tk.ilk) tk.topX = B.x;
  tk.topX += (B.x - tk.topX) * (1 - Math.exp(-3 * dt));
  // 0: kalenin önü-yanından, biraz yüksekten (ağın arkasından değil: ağ ekranı kapatmasın, gelenlerin yüzü görünsün)
  if (tk.kamTur === 0) _tp.set(sg * (SAHA_X - 1.5), 4.2, 9.2);
  else if (tk.kamTur === 2) {
    // kafa / uçan kafa golü: tam yandan, alçak (göz hizası) — kafacının uçuşu ve topun kaleye gidişi yatay görünür
    var kp = tk.kafaPos, ucan = tk.tur === 'ucanKafa';
    // uzaktan kafada kamera biraz geri ve kaleye doğru kayar → kafacı da kale de kadrajda
    var kd = Math.max(0, SAHA_X - kp.x - 6);
    var mx = kp.x + (SAHA_X - kp.x) * (0.33 + Math.min(0.12, kd * 0.02)) + (B.x - kp.x) * 0.15;
    _tp.set(THREE.MathUtils.clamp(mx, -SAHA_X + 2, SAHA_X - 1.5), (ucan ? 1.8 : 2.2) + Math.min(1.2, kd * 0.12), THREE.MathUtils.clamp(kp.z, -4, 4) + 8.8 + Math.min(4, kd * 0.5));
  }
  else _tp.set(THREE.MathUtils.clamp(tk.topX - sg * 3.5, -SAHA_X + 2, SAHA_X - 3), 2.2, THREE.MathUtils.clamp(B.z, -6, 6) + 7.5);
  _tmp.set(B.x, Math.max(0.5, B.y * 0.7 + 0.35), B.z);
  if (tk.kamTur === 2) {   // orta gelirken de kafacı kadrajda; bakış biraz kaleye kayık → kale de görünür
    _tv.set(tk.kafaPos.x, 0.8, tk.kafaPos.z); _tmp.lerp(_tv, 0.4);
    _tmp.x += (SAHA_X - _tmp.x) * 0.15; _tmp.z *= 0.8;
  } else {   // diğer tekrarlar: bakış biraz kaleye doğru → top kenarda/havadayken de kale (ve golcü) kadrajda, boş sahaya bakılmaz
    _tmp.x += (SAHA_X - _tmp.x) * 0.22; _tmp.z *= 0.8;
    // tekrarın ilk yarısında bakış golcüye de çekilir (top uzakta/havadayken bile kimin attığı görünsün), sonra topa bırakır
    var gk = tkGolcu();
    if (gk && tk.son > tk.bas) {
      var ilerle = (tk.c - tk.bas) / Math.max(1, tk.golKare - tk.bas), w = 0.35 * Math.max(0, 1 - ilerle * 1.4);
      if (w > 0) { _tv.set(gk.x, 0.9, gk.z); _tmp.lerp(_tv, w); }
    }
  }
  if (tk.ilk) { tk.kamPoz.copy(_tp); tk.kamBak.copy(_tmp); tk.ilk = false; }
  tk.kamPoz.lerp(_tp, 1 - Math.exp(-3 * dt));
  tk.kamBak.lerp(_tmp, 1 - Math.exp(-7 * dt));
  kamera.position.copy(tk.kamPoz);
  kamera.lookAt(tk.kamBak);
  onuKapatanlar(tk.kamBak);
  // golcü ile kamera arasındaki görüş çizgisine giren oyuncular gizlenir (her tekrar türünde: kahraman kimsenin arkasında kalmasın)
  var gk2 = tk.kamTur === 2 ? null : tkGolcu();
  if (gk2 && tk.liste) {
    var L2 = tk.liste, cx2 = kamera.position.x, cz2 = kamera.position.z, sx2 = gk2.x - cx2, sz2 = gk2.z - cz2, sl2 = sx2 * sx2 + sz2 * sz2 || 1;
    for (var j = 0; j < L2.length; j++) {
      var p2 = L2[j], g2 = p2 && p2.k && p2.k.grup; if (!g2 || !g2.visible || p2.kim === tk.golKim) continue;
      var u2 = ((g2.position.x - cx2) * sx2 + (g2.position.z - cz2) * sz2) / sl2, ex2 = cx2 + sx2 * u2 - g2.position.x, ez2 = cz2 + sz2 * u2 - g2.position.z;
      if (u2 > 0.05 && u2 < 0.93 && ex2 * ex2 + ez2 * ez2 < 0.95 * 0.95) { g2.visible = false; gizli.push(g2); }
    }
  }
  // kafa golü tekrarı: kafacının önünde (kamera tarafında) duran oyuncular o an gizlenir → uçuş açıkça görünsün
  if (tk.kamTur === 2 && tk.liste) {
    var kp = tk.kafaPos, L = tk.liste, kg = null;
    for (var i = 0; i < L.length; i++) if (L[i] && L[i].kim === tk.kafaKim && L[i].k && L[i].k.grup) kg = L[i].k.grup.position;
    // kafacının ŞU ANKİ yeri ile kamera arasındaki görüş çizgisine yakın (önünden geçen) oyuncular da gizlenir
    var cx = kamera.position.x, cz = kamera.position.z, hx = kg ? kg.x : kp.x, hz = kg ? kg.z : kp.z, sx = hx - cx, sz = hz - cz, sl = sx * sx + sz * sz || 1;
    for (var i = 0; i < L.length; i++) {
      var p = L[i], g = p && p.k && p.k.grup; if (!g || !g.visible || p.kim === tk.kafaKim) continue;
      var gp = g.position;
      var u = ((gp.x - cx) * sx + (gp.z - cz) * sz) / sl, ex = cx + sx * u - gp.x, ez = cz + sz * u - gp.z;
      var cizgide = u > 0.05 && u < 0.97 && ex * ex + ez * ez < 1.1 * 1.1;
      if (cizgide || (gp.z > kp.z + 0.5 && gp.z < kamera.position.z - 0.5 && Math.abs(gp.x - kp.x) < 2.6)) { g.visible = false; gizli.push(g); }
    }
  }
}

function sabitAdim() {
  surelerGuncelle();
  if (yavasKalan > 0) { yavasKalan -= ADIM; ZAMAN.olcek = yavasK; if (yavasKalan <= 0) ZAMAN.olcek = 1; }
  else ZAMAN.olcek = 1;
  ZAMAN.dt = ADIM * ZAMAN.olcek;
  ZAMAN.t += ZAMAN.dt;
  ZAMAN.kare++;
  yonGuncelle();
  if (tk.bekle > 0) { tk.bekle -= ADIM; if (tk.bekle <= 0) { tk.bekle = 0; tkBaslat(); } }
  if (tk.aktif) { try { tkAdim(); } catch (e) { hata('tekrar', e); tkBitir(); } }
  for (var i = 0; i < sistemler.length; i++) {
    var k = sistemler[i];
    if (tk.aktif && k.ad === 'oyun') continue;      // tekrar sırasında maç donar
    if (typeof k.s.guncelle === 'function') {
      try { k.s.guncelle(ZAMAN.dt); } catch (e) { hata(k.ad + '.guncelle', e); k.hata = true; }
    }
  }
  if (!tk.aktif) tkKaydet();
  if (golBekleyen) {
    if (kam.sonOdakEmri === golBekleyen.emir && kam.sonOdakEmri !== ZAMAN.kare) {
      var gx = golBekleyen.x;
      KAMERA.odak({ x: gx, y: 0.3, z: golBekleyen.z * 0.6 }, { uzaklik: 9, sure: 1.3, aci: 24, yon: gx > 0 ? -25 : 25 });
    }
    golBekleyen = null;
  }
  kenarTemizle();
}

// ısıtma: sahnedeki (gizli efektler dahil) bütün malzemelerin çizim programlarını baştan hazırla →
// ilk gol/konfeti/yıldız şutunda iPad'de "derleme takılması" olmasın
function isit() {
  if (!renderer || typeof renderer.compile !== 'function') return;
  try { renderer.compile(sahne, kamera); } catch (e) { hata('isit', e); }
}
FUTBOL.isit = isit;
function ciz() {
  if (!renderer) return;
  try { renderer.render(sahne, kamera); } catch (e) { hata('ciz', e); }
}

var olcumBitti = false, olcTop = 0, olcN = 0;
function dusukGuc() {
  if (FUTBOL.dusukGuc) return;
  FUTBOL.dusukGuc = true;
  tabanPR = Math.min(tabanPR, 1.5); boyutla();
  sahne.traverse(function (o) {
    if (o.isLight && o.castShadow && o.shadow && o.shadow.mapSize.x > 512) {
      o.shadow.mapSize.set(512, 512);
      if (o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; }
    }
  });
}
FUTBOL.dusukGucAc = dusukGuc;
var son = 0, birikim = 0;
function dongu(simdi) {
  requestAnimationFrame(dongu);
  var gdt = Math.min(0.1, Math.max(0, (simdi - son) / 1000));
  son = simdi;
  ZAMAN.gercekDt = gdt; ZAMAN.gercekT += gdt;
  // kare hızı ve kendiliğinden düşen çözünürlük
  fpsSay++; fpsT += gdt; kareMsTop += gdt * 1000; kareMsN++;
  // düşük güç yolu: ilk 3 sn'nin kare süresi uzunsa gölge 512 ve piksel oranı en çok 1,5
  if (!olcumBitti && !document.hidden) {
    if (ZAMAN.gercekT > 0.6) { olcTop += gdt * 1000; olcN++; }
    if (ZAMAN.gercekT > 3.6) { olcumBitti = true; FUTBOL.ilkKareMs = +(olcTop / Math.max(1, olcN)).toFixed(1); if (FUTBOL.ilkKareMs > 18.5 || BAYRAK.dusuk) dusukGuc(); }
  }
  if (fpsT >= 1) {
    fps = fpsSay / fpsT;
    var ort = kareMsTop / kareMsN;
    if (!document.hidden && ZAMAN.gercekT > 3) {
      if (ort > 21 && prOlcek > 0.6) { prOlcek = Math.max(0.6, prOlcek * 0.85); boyutla(); iyiSn = 0; }
      else if (ort < 15.5 && prOlcek < 1) { if (++iyiSn >= 4) { prOlcek = Math.min(1, prOlcek * 1.12); boyutla(); iyiSn = 0; } }
      else iyiSn = 0;
    }
    fpsSay = 0; fpsT = 0; kareMsTop = 0; kareMsN = 0;
  }
  // ekran tazeleme yakalama: 60/120/30 Hz ekranda kare süresi ±1–2 ms oynar; ham süreyle bir karede 0, sonrakinde 2 adım çalışır
  // (oyuncular bir kare donup sonra sıçrar = "takılma"). Tazeleme süresine yakın ölçümü tam o süreye yuvarla → her karede eşit adım.
  var gA = gdt;
  if (Math.abs(gdt - ADIM) < 0.004) gA = ADIM;
  else if (Math.abs(gdt - ADIM * 0.5) < 0.002) gA = ADIM * 0.5;
  else if (Math.abs(gdt - ADIM * 2) < 0.006) gA = ADIM * 2;
  birikim += gA * BAYRAK.hiz;
  var en = Math.ceil(8 * BAYRAK.hiz), n = 0;
  while (birikim >= ADIM - 1e-6 && n < en) { sabitAdim(); birikim -= ADIM; n++; }
  if (birikim < 0) birikim = 0;
  if (n >= en) birikim = 0;
  try { kameraGuncelle(gA * (BAYRAK.hiz > 1 ? Math.min(BAYRAK.hiz, 3) : 1)); } catch (e) { hata('kamera', e); }
  // çizimden hemen önce oyuncular/top son iki adım arasına yerleşir (120 Hz ve düzensiz karelerde akıcı)
  if (window.OYUN && typeof OYUN.ara === 'function' && !tk.aktif) { try { OYUN.ara(Math.min(1, birikim / ADIM)); } catch (e) { hata('ara', e); } }
  ciz();
}

// ---------------------------------------------------------------- dışa aç
window.FUTBOL = FUTBOL; window.OLAY = OLAY; window.GIRDI = GIRDI; window.KAMERA = KAMERA; window.ZAMAN = ZAMAN; window.SAHNE = SAHNE;
document.body.appendChild(tuval);
boyutla();
})();
