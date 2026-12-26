/* Bütün sesler: vuruşlar, kale, düdük, tribün, rakipler, sürprizler, müzik, anlatıcı. Sahibi: ses ajanı. Yalnız olay dinler.
   Dosyalar base64 paket (file:// altında da çalışır): sesler/efekt.js, muzik_<ad>.js (sesler/uretim/*.py üretir), anlatici.js (gen_voice.py).
   Kendisi yükler: açılış perdesi kalkınca, MV.nefes ile küçük parçalarla. Yalnız seçili yerin müziği bellekte durur; anlatıcı sözü söyleneceği an çözülür.
   ?sessiz : hiç ses bağlamı açılmaz, ses dosyası yüklenmez.   ?sessiz&seskayit : (yalnız deneme) hoparlöre BAĞLANMADAN çalışır; SES.kaydet() çıkan sesi, SES.gunluk söylenenleri, SES.olaylar çalınanları verir.
   Dışarıya: SES.ac() (=kilitAc) · SES.ayarla(açık mı) · SES.soyle(anahtar | [anahtarlar]) · SES.cal(ad,{guc,hiz,x,z,gecik}) · SES.sus()
   Anahtar bir küme adı olabilir ('gol_feza' → gol_feza1..5; hepsi bitmeden aynısı yinelenmez).
   Anlatıcı: üst üste binmez, iki söz arası en az ARA sn (gol beklemez), geciken söz söylenmez. */
(function () {
  'use strict';
  var MV = window.MV || {}, Q = MV.q || new URLSearchParams(location.search), sessiz = Q.has('sessiz'), KAYIT = Q.has('seskayit'), KAPALI = sessiz && !KAYIT, AC = window.AudioContext || window.webkitAudioContext, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  var c = null, N = {}, T = {}, bas = {}, canli = [], sonCal = {}, sonSec = {}, gizli = false, az = null, acikMi = true, PAY = .15, ARA = 5, SOZ_EN = 10, uyandi = 0, takili = 0;
  function rs(a, b) { return a + (b - a) * Math.random(); } function kis(x, a, b) { return x < a ? a : x > b ? b : x; } function simdi() { return performance.now() / 1000; }
  function hata(yer, e) { if (window.FUTBOL && FUTBOL.hata) FUTBOL.hata('ses.' + yer, e); else console.error(yer, e); }
  function dinle(ad, f) { OLAY.on(ad, function (v) { if (KAPALI || !AC) return; f(v === undefined || v === null ? {} : v); }); }

  /* ---------- oyunun hâli (olaylardan) ---------- */
  var BIZ = { feza: 1, piril: 1, bilbo: 1, baba: 1, hala: 1 }, YER = { ayi: 'orman', penguen: 'kar', tavsan: 'bahce' };
  var mod = 'baslik', tema = YER[window.FUTBOL && FUTBOL.rakip] ? FUTBOL.rakip : 'penguen', O = yeniMac(), macN = 0;
  function yeniMac() { return { yari: 0, yariBas: true, pasHedef: '', pasT: -9, vurT: -9, golT: -99, heyecan: 0, surpriz: '', altin: false, sevinc: 0, dokun: 0, calim: 0, kalan: 99 }; }
  function bizMi(k) { return !!BIZ[k]; } function yer() { return YER[tema]; }
  function oynar() { return mod === 'oyun' || mod === 'altin'; }

  /* ---------- dosyalar ---------- */
  function betikTek(ad) { var u = 'sesler/' + ad + '.js'; if (MV.betik) return MV.betik(u); return new Promise(function (r) { var s = document.createElement('script'); s.src = u; s.onload = function () { r(true); }; s.onerror = function () { r(false); }; document.head.appendChild(s); }); }
  /* bağlantı kopuksa dosya yeniden istenir; bir kez deneyip vazgeçmek oyunu sessiz bırakır */
  async function betik(ad) { for (var i = 0; i < 6; i++) { if (await betikTek(ad)) return true; await new Promise(function (r) { setTimeout(r, 700 * (i + 1)); }); } return false; }
  function nefes(ms) { return MV.nefes ? MV.nefes(ms) : new Promise(function (r) { setTimeout(r, 0); }); }
  async function bayt(b) { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b).buffer; if (MV.b64) return (await MV.b64(b)).buffer; var i = atob(b), u = new Uint8Array(i.length); for (var k = 0; k < u.length; k++) u[k] = i.charCodeAt(k); return u.buffer; }
  async function coz(b64, hz) { try { var o = az[hz] || (az[hz] = new OAC(1, 1, hz)), y = await bayt(b64); return await new Promise(function (r) { var p = o.decodeAudioData(y, r, function () { r(null); }); if (p && p.catch) p.catch(function () { r(null); }); }); } catch (e) { return null; } }
  function baslangic(b) { var x = b.getChannelData(0), n = Math.min(x.length, b.sampleRate * .12 | 0); for (var i = 0; i < n; i++) if (x[i] > .004 || x[i] < -.004) return Math.max(0, i / b.sampleRate - .001); return 0; } // mp3 başındaki boşluğu atla
  var ONCE = /^(dugme|ac$|baslat|silme|topsec|sut|gsut|pas|dokun|topal|duduk|sekme)/, basladi = false, yerNo = 0;
  async function yukle() {
    if (!OAC || basladi) return; basladi = true; az = {};
    var muz = muzikGetir('giris'); if (await betik('efekt')) {
      var E = window.SES_EFEKT, L = Object.keys(E); L.sort(function (a, b) { return ONCE.test(b) - ONCE.test(a); });
      for (var i = 0; i < L.length; i += 4) { await nefes(0); await Promise.all(L.slice(i, i + 4).map(async function (k) { var b = await coz(E[k], k.slice(0, 6) === 'ortam_' ? 32000 : 44100); E[k] = null; if (b) { T[k] = b; bas[k] = baslangic(b); } })); }
    }
    await nefes(0); await betik('anlatici'); await muz; kumele(); SES.hazir = true; await yerGetir(); await muzikGetir('sevinc');
  }
  /* müzik metni bellekte kalmaz: yer yeniden seçilince dosya yeniden okunur (zaten önbellekte) */
  async function muzikGetir(ad) {
    if (T['m_' + ad + '_a']) return true; await nefes(0); if (!(window.SES_MUZIK && SES_MUZIK[ad]) && !await betik('muzik_' + ad)) return false; var M = SES_MUZIK[ad]; if (!M) return false; delete SES_MUZIK[ad];
    var a = await coz(M.a, 32000); M.a = null; await nefes(0); var b = await coz(M.b, 32000); if (!a || !b) return false; mz.sure[ad] = M.s; T['m_' + ad + '_b'] = b; T['m_' + ad + '_a'] = a; return true;
  }
  async function yerGetir() {
    if (!SES.hazir) return; var no = ++yerNo, ad = yer(); await new Promise(function (r) { setTimeout(r, mod === 'baslik' ? 900 : 0); }); if (no !== yerNo) return; // madalyonlar arasında gezinirken boşuna yükleme
    await muzikGetir(ad); Object.keys(YER).forEach(function (t) { var y = YER[t]; if (y !== yer()) { delete T['m_' + y + '_a']; delete T['m_' + y + '_b']; } });
  }

  /* ---------- ses yolu: efekt → sıkıştırıcı ┐   müzik + tribün (süzgeç, kısma) ┼→ tepe sınırlayıcı → çıkış   söz (netlik) ┘ ---------- */
  function K(g, h) { var n = c.createGain(); n.gain.value = g; if (h) n.connect(h); return n; }
  function KS(esik, oran, on, bir, diz) { var k = c.createDynamicsCompressor(); k.threshold.value = esik; k.ratio.value = oran; k.attack.value = on; k.release.value = bir; k.knee.value = diz; return k; }
  function suz(tur, f, q, g) { var b = c.createBiquadFilter(); b.type = tur; b.frequency.value = f; if (q) b.Q.value = q; if (g) b.gain.value = g; return b; }
  function yak(p, v, sn) { p.setTargetAtTime(v, c.currentTime, sn); }
  function oturum() { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { } }
  function kurBaglam() {
    oturum(); c = new AC({ latencyHint: 'interactive' }); N = {}; canli = []; trb = null; sonCal = {};
    N.cikis = K(1); if (KAYIT) kayitKur(); else N.cikis.connect(c.destination);
    var lim = KS(-4, 20, .002, .1, 0); lim.connect(K(.86, N.cikis)); N.son = K(.8, lim);
    var sk = KS(-15, 3.2, .006, .14, 9); sk.connect(K(.72, N.son)); N.efKis = K(1, sk); N.efekt = K(1, N.efKis);
    N.mSuz = suz('lowpass', 18000, .5); N.mSuz.connect(N.son); N.mVur = K(1, N.mSuz); N.mKis = K(1, N.mVur); N.muzik = K(.62, N.mKis); N.tribun = K(1, N.mKis);
    var s1 = suz('highpass', 130, .7), s2 = suz('peaking', 2700, .8, 3), s3 = KS(-22, 2.2, .005, .15, 10); s1.connect(s2); s2.connect(s3); s3.connect(K(.95, N.son)); N.soz = K(1, s1);
    c.onstatechange = function () { if (c && c.state === 'running') uyandi = simdi(); };
  }

  /* ---------- tek seferlik sesler ---------- */
  function cesit(ad) { if (T[ad]) return ad; var n = 0; while (T[ad + (n + 1)]) n++; if (!n) return null; var i = 1 + (Math.random() * n | 0); if (n > 1 && i === sonSec[ad]) i = i % n + 1; sonSec[ad] = i; return ad + i; }
  var yv = null; function yon(x, z) { try { if (!window.THREE || !window.KAMERA || !KAMERA.ekran || !MV.en) return 0; yv = yv || new THREE.Vector3(); yv.set(x, .5, z || 0); var e = KAMERA.ekran(yv), v = e.x / MV.en * 2 - 1; return isFinite(v) ? kis(v, -1, 1) * .5 : 0; } catch (e) { return 0; } }
  function calisir() { return c && c.state === 'running' && !gizli && acikMi; }
  function cal(ad, o) { // o: {guc, hiz, x, z (dünya), gecik, ara, sabit}
    if (!calisir()) return null; o = o || {}; var t = c.currentTime; if (o.ara && t - (sonCal[ad] === undefined ? -9 : sonCal[ad]) < o.ara) return null; var a = cesit(ad); if (!a) return null; sonCal[ad] = t;
    if (canli.length > 24) { var e = canli.shift(); try { e.k.gain.setTargetAtTime(0, t, .012); e.s.stop(t + .06); } catch (x) { } }
    var s = c.createBufferSource(), k = c.createGain(), son = k; s.buffer = T[a]; s.playbackRate.value = (o.hiz || 1) * (o.sabit ? 1 : rs(.955, 1.045)); k.gain.value = o.guc === undefined ? 1 : o.guc; s.connect(k);
    if (o.x !== undefined && c.createStereoPanner) { var q = c.createStereoPanner(); q.pan.value = yon(o.x, o.z); k.connect(q); son = q; }
    son.connect(N.efekt); s.start(t + (o.gecik || 0), bas[a] || 0); var z = { s: s, k: k, ad: ad }; canli.push(z); s.onended = function () { var i = canli.indexOf(z); if (i >= 0) canli.splice(i, 1); son.disconnect(); };
    if (SES.olaylar) SES.olaylar.push([+(simdi() + (o.gecik || 0)).toFixed(2), a, +k.gain.value.toFixed(2)]); return z;
  }
  function sustur(re, sn) { if (!c) return; var t = c.currentTime; canli.forEach(function (z) { if (re.test(z.ad)) try { z.k.gain.setTargetAtTime(0, t, sn || .06); z.s.stop(t + (sn || .06) * 6); } catch (e) { } }); }
  function yerAc(v, sn, geri) { if (!c) return; var t = c.currentTime, g = N.mVur.gain; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, .03); g.setTargetAtTime(1, t + sn, geri || .15); } // büyük sese müzikte yer açar
  function top() { return window.FUTBOL && FUTBOL.top || { x: 0, z: 0 }; }

  /* ---------- top ve vuruş ---------- */
  dinle('kurulma', function (v) { if (bizMi(v.kim)) cal('kurul', { guc: .6, ara: .25 }); });
  dinle('vurus', function (v) {
    var g = v.guc === undefined ? .5 : v.guc > 1.5 ? kis(v.guc / 22, .2, 1) : v.guc, b = bizMi(v.kim), u = b ? 1 : .72, t = simdi(), tur = v.tur; O.vurT = t;
    if (tur === 'pas') { cal('pas', { guc: .8 * u, x: v.x, z: v.z }); O.pasHedef = b && v.hedef ? v.hedef.kim || v.hedef : ''; O.pasT = t; return; }
    if (tur === 'kafa' || tur === 'ucanKafa') { cal('kafa', { guc: .85 * u, x: v.x, z: v.z, ara: .12 }); if (b) soyle('kafa1', { onem: 0, omur: .6, gecik: .1, olasi: .4 }); return; }
    if (tur === 'yildiz') return;                                      // yildizSutu olayı çalar
    cal(b && g > .72 || tur === 'uzun' ? 'gsut' : 'sut', { guc: (.62 + .4 * g) * u, hiz: 1.08 - .12 * g, x: v.x, z: v.z, ara: .08 }); yerAc(.6, .18);
    if (b && v.kim === 'feza' && tur !== 'degaj') cal('feza_guc', { guc: .55, ara: 3, gecik: .02 }); if (b && tur === 'sut') soyle('sut', { onem: 0, omur: .5, gecik: .1, olasi: .16 });
  });
  dinle('kafaVurus', function (v) { cal('kafa', { guc: .8, ara: .12 }); });
  dinle('yildizSutu', function () { cal('yildiz_sut', { guc: 1, sabit: true, ara: 1 }); yerAc(.12, 1.3, .4); soyle('yildiz_sut', { onem: 2, omur: .8, gecik: .1, ara: .3, hemen: true }); });
  dinle('yildizDoldu', function () { cal('yildiz_dol', { guc: .85, sabit: true, ara: 2 }); yerAc(.45, .8); soyle('yildiz_hazir', { onem: 2, omur: 5, gecik: .7, ara: 1.2 }); });
  dinle('topAl', function (v) {
    var t = simdi(), b = bizMi(v.kim), p = top(), pasti = b && O.pasHedef === v.kim && t - O.pasT < 3; cal(b ? 'topal' : 'dokun', { guc: b ? .6 : .5, x: p.x, z: p.z, ara: .15 }); if (!b || !oynar()) { O.pasHedef = ''; return; }
    if (pasti) { O.pasHedef = ''; soyle('pas', { onem: 1, omur: .8, gecik: .1, olasi: .3, ara: 7 }); } else if (v.kim !== 'bilbo') soyle('top_' + v.kim, { onem: 0, omur: .8, gecik: .25, olasi: .3, ara: 12 });
  });
  dinle('topKap', function (v) { var b = bizMi(v.kim), p = top(); O.pasHedef = ''; if (b) { cal('kap', { guc: .85, x: p.x, z: p.z, ara: .4 }); soyle('kapma', { onem: 1, omur: 1, gecik: .2, olasi: .5, ara: 6 }); } else cal('kaptirdi', { guc: .45, x: p.x, z: p.z, ara: 5 }); });
  dinle('kapGeliyor', function (v) { if (!v.kimden || v.kimden === 'feza' || v.kimden === (window.FUTBOL && FUTBOL.kontrol)) cal('geliyor', { guc: .4, ara: 6, sabit: true }); });
  dinle('calim', function (v) {
    var p = top(), d = simdi(); O.calim++; cal('hop', { guc: .9, x: p.x, z: p.z, ara: .5 }); cal('popo', { guc: .7, x: p.x, z: p.z, gecik: .32, ara: .8 }); cal('sas_' + tema, { guc: .55, x: p.x, z: p.z, gecik: .42, ara: 1 }); if (O.calim % 2) cal('feza_kikir', { guc: .5, gecik: .6, ara: 5 });
    soyle(O.calim % 3 === 0 ? 'gul_' + tema : 'calim', { onem: 1, omur: 1.3, gecik: .45, ara: 5, olasi: O.calim < 3 ? 1 : .6 });
  });
  dinle('sekme', function (v) {
    var g = v.guc || 0; if (g < .1) return; if (O.surpriz === 'havuc' && v.y > .12 && Math.abs(v.x) < 11.5) { cal('boing', { guc: .8, x: v.x, z: v.z, ara: .2 }); soyle('surpriz_havuc2', { onem: 1, omur: 1.5, gecik: .3, ara: 5, olasi: .7 }); return; }
    if (simdi() - O.vurT > .07) cal('sekme', { guc: .25 + .6 * g, hiz: 1.06 - .12 * g, x: v.x, z: v.z, ara: .09 });
  });
  dinle('adim', function (v) { if (oynar() && v.kim === (window.FUTBOL && FUTBOL.kontrol && (FUTBOL.kontrol.kim || FUTBOL.kontrol) || 'feza')) cal(tema === 'penguen' ? 'adim_kar' : 'adim_cim', { guc: .45, x: v.x, z: v.z, ara: .12 }); });
  dinle('orta', function (v) { if (bizMi(v.kim)) soyle('orta1', { onem: 0, omur: .7, gecik: .15, olasi: .7, ara: 6 }); });
  dinle('ucanKafa', function (v) { cal('ucus', { guc: .7, ara: .4 }); if (bizMi(v.kim)) soyle('ucankafa1', { onem: 1, omur: .8, gecik: .1, ara: 4 }); });

  /* ---------- kale ---------- */
  dinle('ag', function (v) { cal('ag', { guc: .55 + .5 * (v.guc || .5), x: v.x, z: v.z, ara: .4 }); });
  dinle('direk', function (v) { cal('direk', { guc: .95, x: v.x, z: v.z, ara: .3 }); yerAc(.5, .4); var t = simdi(); setTimeout(function () { if (O.golT > t || !oynar()) return; cal('uuu', { guc: .7, ara: 2 }); if (v.x > 0) soyle('direk', { onem: 2, omur: 1.2, gecik: .1, ara: 2.5 }); }, 420); }); // direkten girdiyse 'uuu' yok
  dinle('atlayis', function () { cal('ucus', { guc: .6, ara: .5 }); });
  dinle('kurtaris', function (v) {
    var b = v.takim === 'biz' || bizMi(v.kaleci), p = top(); cal('eldiven', { guc: .9, x: p.x, z: p.z, ara: .3 }); if (v.ucarak) cal('ucus', { guc: .55, x: p.x, z: p.z, ara: .5 });
    if (b) { cal('bilbo_hav', { guc: .6, gecik: .35, ara: 1.5 }); if (Math.random() < .5) cal('kopek_op', { guc: .55, gecik: .95, ara: 4 }); cal('alkis', { guc: .4, gecik: .3, ara: 4 }); soyle(v.ucarak && Math.random() < .5 ? 'ucarak1' : 'kurtaris', { onem: 1, omur: 1.5, gecik: .55, ara: 4, olasi: .8 }); }
    else { cal('uuu', { guc: .55, gecik: .15, ara: 3 }); if (Math.random() < .5) cal('sev_' + tema, { guc: .4, gecik: .4, ara: 5 }); soyle('kurtarisR', { onem: 1, omur: 1.5, gecik: .55, ara: 5, olasi: .55 }); }
  });

  /* ---------- gol ve sevinç ---------- */
  dinle('gol', function (v) {
    var b = v.takim === 'biz', k = bizMi(v.kim) ? v.kim : 'biz', n; O.golT = simdi(); O.pasHedef = ''; sozSil(/./); soz.dizi = null;
    if (!b) { cal('golonlar', { guc: .7, sabit: true, gecik: .25 }); cal('sev_' + tema, { guc: .65, gecik: .5 }); cal('golses_kucuk', { guc: .5, gecik: .1 }); yerAc(.4, 1, .3); soyle('gol_' + tema, { onem: 3, omur: 2.5, gecik: .7, ara: .2, hemen: true }); return; }
    O.sevinc++; O.dokun = 0; cal('golses', { guc: .95, gecik: .05 }); cal('golmuz', { guc: .85, sabit: true, gecik: .35 }); yerAc(.08, 2.2, .3); [.4, .9, 1.7].forEach(function (g) { cal('konfeti', { guc: rs(.3, .5), gecik: g }); });
    cal(k === 'piril' ? 'piril_sevin' : k === 'bilbo' ? 'bilbo_sevin' : 'feza_sevin', { guc: .6, gecik: .9 }); cal('alkis', { guc: .5, gecik: 2.2 }); cal('piril_sevin', { guc: .4, gecik: 2.1 }); if (O.sevinc % 2) cal('bilbo_hav', { guc: .4, gecik: 2.8 });
    n = v.yildiz ? 'gol_yildiz' : v.gelisine && Math.random() < .75 ? 'gol_gelisine' : (v.kafa || v.tur === 'kafa' || v.tur === 'ucanKafa') && Math.random() < .75 ? 'gol_kafa' : k === 'biz' ? 'gol_biz1' : 'gol_' + k;
    soyle(n, { onem: 3, omur: 2.5, gecik: .55, ara: .1, hemen: true }); if (macN < 3 && O.sevinc < 3) sonraSoyle('dans1', 3.3, 'gol');
  });
  dinle('sevincDokun', function () { O.dokun++; cal('dans', { guc: .8, ara: .12 }); if (O.dokun % 2) cal('feza_kikir', { guc: .5, gecik: .15, ara: .9 }); if (O.dokun === 1) sozSil(/^dans1/); if (O.dokun === 2 && O.sevinc < 4) soyle('dans2', { onem: 1, omur: 1, gecik: .3, ara: 1.2 }); else if (O.dokun === 4) soyle('dans3', { onem: 1, omur: 1.2, gecik: .3, ara: 2 }); });
  function sonraSoyle(ad, sn, hal) { setTimeout(function () { if (mod === hal && !O.dokun) soyle(ad, { onem: 1, omur: 1.2, ara: .8 }); }, sn * 1000); }

  /* ---------- maçın akışı ---------- */
  dinle('durum', function (d) {
    if (typeof d === 'object') d = d.d || d.durum; var e = mod; if (typeof d !== 'string' || d === e) return; mod = d;
    if (d === 'mola') { sozSus(); return; } if (e === 'mola' && d !== 'baslik' && d !== 'tanitim') return;
    if (d === 'baslik') { sustur(/^(kupa|golmuz|golses|alkis|konfeti|ritim)/, .1); sozSus(); if (macN) soyle('giris4', { onem: 1, omur: 3, gecik: 1.2, ara: 1 }); }
    else if (d === 'tanitim') { macN++; O = yeniMac(); sustur(/^(kupa|golmuz|golses|alkis|konfeti|ritim)/, .1); sozSus(); yerGetir().catch(function (x) { hata('yer', x); }); cal('baslat', { guc: .7, sabit: true }); cal('hazirol', { guc: .8, sabit: true, gecik: .6 }); cal('sev_' + tema, { guc: .5, gecik: 1.9 }); cal('feza_sevin', { guc: .5, gecik: 2.5 }); soyle('tanitim_' + tema, { onem: 2, omur: 2.5, gecik: .7, ara: .1 }); }
    else if (d === 'devre') { O.yariBas = true; cal('alkis', { guc: .5, gecik: .5 }); cal('ritim', { guc: .5, gecik: 2, sabit: true }); sozSil(/./); soyle('devre', { onem: 2, omur: 3, gecik: .9, ara: .3 }); }
    else if (d === 'altin' && !O.altin) { O.altin = true; O.yariBas = false; cal('altin', { guc: .85, sabit: true, gecik: .5 }); cal('ritim', { guc: .6, sabit: true, gecik: 1.6 }); soyle('altin', { onem: 3, omur: 4, gecik: .8, ara: .2 }); }
    else if (d === 'tekrar') { sozSil(/^dans/); cal('film', { guc: .7, ara: .5 }); soyle('izle', { onem: 1, omur: 1, gecik: .15, ara: .8, olasi: .45 }); }
    else if (d === 'oyun' && e === 'gol') sustur(/^(golmuz|golses|konfeti)/, .2);
  });
  dinle('tekrar', function (v) { if (v.aktif && mod !== 'tekrar') { cal('film', { guc: .7, ara: .5 }); soyle('izle', { onem: 1, omur: 1, gecik: .15, ara: .8, olasi: .45 }); } });
  dinle('duduk', function (v) {
    var t = v.tur; if (t === 'bitis' || t === 'son') { cal('duduk_son', { guc: .6, sabit: true }); sozSil(/./); return; } if (t === 'devre') { cal('duduk_kisa', { guc: .6, sabit: true }); return; }
    cal(O.yariBas ? 'duduk_bas' : 'duduk_kisa', { guc: .55, sabit: true, ara: .5 }); if (!O.yariBas) { if (O.bizGol) soyle('ovgu', { onem: 1, omur: 1.2, gecik: .7, ara: 3, olasi: .4 }); return; } O.yariBas = false; O.yari++; cal('alkis', { guc: .4, gecik: .3 }); if (!O.altin) soyle(O.yari === 1 ? 'basla' : 'ikinci', { onem: 2, omur: 2.5, gecik: .55, ara: .3 });
  });
  dinle('sure', function (v) { O.kalan = v.kalan; if (v.kalan > 0 && v.kalan <= 5 && mod === 'oyun') cal('saniye', { guc: .7, hiz: v.kalan === 1 ? 1.2 : 1, sabit: true, ara: .5 }); if (v.kalan === 20 && mod === 'oyun') cal('ritim', { guc: .5, sabit: true, ara: 10 }); });
  var SUR = { recel: 'recel', kartopu: 'kartopu', havuc: 'havuc', ayi: 'recel', penguen: 'kartopu', tavsan: 'havuc', orman: 'recel', kar: 'kartopu', bahce: 'havuc' };
  dinle('surpriz', function (v) {
    if (v.tur === 'kelebek' || v.tur === 'ordek') return; var s = SUR[v.tur] || SUR[tema]; if (v.evre === 'bitti') { O.surpriz = ''; return; }
    if (O.surpriz === s || simdi() - (O.surT || -99) < 6) return; O.surT = simdi(); O.surpriz = s; cal(s, { guc: .95, sabit: true }); yerAc(.5, 1); soyle('surpriz_' + s + '1', { onem: 2, omur: 3, gecik: .6, ara: 1 }); if (s === 'kartopu') { cal('kartopu', { guc: .7, gecik: 2.2, hiz: .92, sabit: true }); }
    setTimeout(function () { if (O.surpriz === s && oynar() && s !== 'havuc') soyle('surpriz_' + s + '2', { onem: 1, omur: 2, ara: 2.5 }); }, 4600);
  });
  dinle('devTop', function (v) { if (v.evre === 'bitti') { cal('popo', { guc: .4 }); return; } cal('boing', { guc: .9, hiz: .75, sabit: true, ara: 1 }); yerAc(.5, .8); soyle('devtop', { onem: 2, omur: 2.5, gecik: .45, ara: 1 }); });
  dinle('kupa', function (v) {
    var b = v.kazanan === 'biz', L; sozSil(/./); if (!b) { cal('kupa_onlar', { guc: .85, sabit: true, gecik: .1 }); cal('sev_' + tema, { guc: .6, gecik: 1 }); cal('alkis', { guc: .6, gecik: .8 }); yerAc(.1, 3.4, .5); soyleDizi(macN % 2 ? ['madalya1', 'tekrar'] : ['madalya2'], { onem: 3, omur: 6, gecik: 1.6, ara: .3 }); return; }
    cal('kupa', { guc: .95, sabit: true, gecik: .1 }); yerAc(.04, 7, .6); cal('golses', { guc: .8, gecik: .3 }); cal('golses', { guc: .7, gecik: 3 }); cal('alkis', { guc: .6, gecik: 2 }); cal('alkis', { guc: .6, gecik: 4.6 }); for (var i = 0; i < 6; i++) cal('konfeti', { guc: rs(.25, .5), gecik: .4 + i * .8 + rs(0, .3) });
    ['feza_sevin', 'piril_sevin', 'bilbo_sevin'].forEach(function (a, j) { cal(a, { guc: .5, gecik: 1.6 + j * .8 }); });
    L = [secGrup('kupa')]; var y = v.yeniTop === true ? { ayi: 'bal', penguen: 'kartopu', tavsan: 'havuc' }[v.rakip || tema] : v.yeniTop; if (v.altin && v.yeniYildiz !== false) L.push(secGrup('altinkupa')); if (y) { L.push('yenitop_' + y); cal('yenitop', { guc: .8, sabit: true, gecik: 4.4 }); } else if (L.length < 2) L.push(v.yeniKupa ? 'rafta1' : v.yeniYildiz ? 'yeniyildiz1' : 'son1');
    soyleDizi(L, { onem: 3, omur: 6, gecik: 1.2, ara: .3, bosluk: y ? 1.4 : .8 });
  });

  /* ---------- giriş ekranı, düğmeler, ipuçları ---------- */
  dinle('rakip', function (a) { if (a && typeof a === 'object') a = a.ad || a.rakip; if (!YER[a]) return; var y = a !== tema; tema = a; if (y) yerGetir().catch(function (x) { hata('yer', x); }); if (mod !== 'baslik' || !calisir() || simdi() - uyandi < .3) return; cal('silme', { guc: .7, ara: .2 }); cal('sev_' + a, { guc: .7, gecik: .3, ara: .4 }); if (soz.gecmis.length && y) soyle('rakip_' + a, { onem: 2, omur: 1.5, gecik: .4, ara: 0, hemen: true }); });
  dinle('topSec', function () { cal('topsec', { guc: .85, ara: .1 }); });
  dinle('arayuz', function (v) { cal(v.ad === 'ac' || v.ad === 'kapat' || v.ad === 'baslat' ? v.ad : 'dugme', { guc: .75, ara: .08 }); });
  dinle('ipucu', function (v) { var a = v.adim || v.ad || v.tur; if (a) soyle('ogret_' + a, { onem: 2, omur: 4, gecik: .3, ara: 1 }); });

  /* ---------- müzik: iki katman aynı anda döner; ezgi savunmada dinlenir, hücumda açılır. Tribün uğultusu heyecanla yükselir ---------- */
  var mz = { sure: {}, calan: null }, trb = null, EZGI = [1, .75, .35, 1, .55, .9];
  function muzikBasla(ad) {
    var t = c.currentTime, e = mz.calan, y = { ad: ad, t0: t + (e ? .3 : .08), L: {} }; if (e) kapa(e, .25);
    ['a', 'b'].forEach(function (q) { var s = c.createBufferSource(), k = K(0, N.muzik); s.buffer = T['m_' + ad + '_' + q]; s.loop = true; s.loopStart = PAY; s.loopEnd = PAY + mz.sure[ad]; s.connect(k); s.start(y.t0, PAY); s.onended = function () { k.disconnect(); }; y.L[q] = { s: s, k: k, v: 0 }; }); mz.calan = y;
  }
  function kapa(e, sn) { var t = c.currentTime; for (var a in e.L) { var q = e.L[a]; q.k.gain.cancelScheduledValues(t); q.k.gain.setTargetAtTime(0, t, sn); q.s.stop(t + sn * 6); } }
  function pay(a, v, sn) { var q = mz.calan && mz.calan.L[a]; if (q && Math.abs(q.v - v) > .01) { q.v = v; yak(q.k.gain, v, sn); } }
  var trbV = -1, trbT = 0;
  function muzikYuru(dt) {
    var g = simdi() - O.golT, sev = (mod === 'gol' || mod === 'tekrar') && O.sevinc && g > 2.1 && O.bizGol || mod === 'bitti' && O.kazandi, ad = mod === 'baslik' ? 'giris' : sev ? 'sevinc' : mod === 'bitti' ? 'giris' : mod === 'mola' && mz.calan ? mz.calan.ad : yer(), m = mz.calan;
    if (!m || m.ad !== ad) { if (T['m_' + ad + '_a']) { muzikBasla(ad); m = mz.calan; } else if (m && m.ad !== 'giris' && ad !== 'sevinc') { kapa(m, .5); m = mz.calan = null; } }
    if (m) { var tur = Math.max(0, Math.floor((c.currentTime - m.t0) / 8)), huc = top().x > 5; pay('a', 1, .3); pay('b', m.ad === 'giris' || m.ad === 'sevinc' || O.altin ? 1 : huc ? 1 : EZGI[tur % EZGI.length] * .8, huc ? .25 : .7); }
    if (!trb && T.ortam_tribun) { trb = { s: c.createBufferSource(), k: K(0, N.tribun) }; trb.s.buffer = T.ortam_tribun; trb.s.loop = true; trb.s.loopStart = .06; trb.s.loopEnd = T.ortam_tribun.duration - .06; trb.s.connect(trb.k); trb.s.start(); trbV = -1; }
    if (trb && c.currentTime - trbT > .2) { trbT = c.currentTime; var h = kis((Math.abs(top().x) - 5) / 7, 0, 1); O.heyecan += (h - O.heyecan) * .25; var v = mod === 'baslik' ? .12 : mod === 'mola' ? .1 : .4 + .45 * O.heyecan + (O.altin || O.kalan < 20 ? .15 : 0); if (Math.abs(v - trbV) > .02) { trbV = v; yak(trb.k.gain, v, .35); } }
    var dur = mod === 'mola', sz = dur ? 650 : FUTBOL.tekrar || mod === 'tekrar' ? 2600 : 18000; if (sz !== mz.sz) { mz.sz = sz; yak(N.mSuz.frequency, sz, .12); }
    var ks = soz.calan ? .36 : dur ? .6 : 1; if (ks !== mz.kisma) { mz.kisma = ks; yak(N.mKis.gain, ks, ks < 1 ? .07 : .35); } var ek = soz.calan ? .6 : 1; if (ek !== mz.ek) { mz.ek = ek; yak(N.efKis.gain, ek, .08); }
  }
  dinle('gol', function (v) { O.bizGol = v.takim === 'biz'; }); dinle('kupa', function (v) { var b = v.kazanan === 'biz'; setTimeout(function () { O.kazandi = b; }, 6800); });

  /* ---------- anlatıcı ---------- */
  var soz = { calan: null, ad: '', onem: 0, izin: 0, son: -99, bek: null, dizi: null, gecmis: [], menu: false }, KUME = {}, TORBA = {}, sozSira = [];
  function kumele() { Object.keys(window.SES_ANLATICI || {}).forEach(function (k) { var g = k.replace(/\d+$/, ''); if (g !== k) (KUME[g] = KUME[g] || []).push(k); }); }
  function secGrup(ad) { // kümeden seç: torba boşalmadan aynısı gelmez
    if (window.SES_ANLATICI && SES_ANLATICI[ad]) return ad; var L = KUME[ad]; if (!L) return null; var t = TORBA[ad]; if (!t || !t.length) { t = TORBA[ad] = L.slice().sort(function () { return Math.random() - .5; }); if (t.length > 1 && t[t.length - 1] === soz.ad) t.unshift(t.pop()); } return t[t.length - 1];
  }
  function sozVar(ad) { return !!(window.SES_ANLATICI && SES_ANLATICI[ad]); }
  function sozHazirla(ad) {
    var a = 's_' + ad; if (T[a] || !az || !sozVar(ad) || sozSira.indexOf(ad) >= 0) return; sozSira.push(ad);
    coz(SES_ANLATICI[ad].b, 24000).then(function (b) { if (b) T[a] = b; else sozSira.splice(sozSira.indexOf(ad), 1); while (sozSira.length > SOZ_EN) delete T['s_' + sozSira.shift()]; });
  }
  function sozSil(re) { if (soz.bek && re.test(soz.bek.ad)) soz.bek = null; }
  /* onem: 3 mutlaka, 0 sohbet · omur: bu süre içinde sıra gelmezse söylenmez (geciken söz yersiz kalır) · ara: son sözden sonra en az bu kadar sn (yoksa ARA) · hemen: çalan daha önemsiz sözü keser */
  function soyle(ad, o) {
    if (KAPALI || !AC) return false; if (Array.isArray(ad)) return soyleDizi(ad, o || { onem: 2, omur: 5, ara: .5 }); o = o || { onem: 2, omur: 4, ara: .5 }; var t = simdi(), onem = o.onem || 0; if (o.olasi !== undefined && Math.random() > o.olasi) return false;
    ad = secGrup(ad); if (!ad) return false; var b = t + (o.gecik || 0);
    if (onem < 2 && (soz.calan || b < (o.ara === undefined ? soz.izin : soz.son + o.ara) || soz.gecmis.slice(-3).indexOf(ad) >= 0)) return false; if (soz.bek && soz.bek.onem > onem && soz.bek.bit > t) return false;
    if (soz.calan && soz.ad === ad) return false; if (o.hemen && soz.calan && soz.onem <= onem) sozSus(); if (onem >= 2 && !o.zincir) soz.dizi = null; sozHazirla(ad); soz.bek = { ad: ad, onem: onem, bas: b, bit: b + (o.omur || 2), ara: o.ara }; return true;
  }
  function soyleDizi(L, o) { L = L.map(secGrup).filter(Boolean); if (!L.length || !soyle(L[0], o)) return false; soz.dizi = L.length > 1 ? { L: L.slice(1), onem: o.onem, bosluk: o.bosluk || .3 } : null; return true; }
  function sozYuru() {
    var q = soz.bek, t = simdi(); if (soz.calan) return; if (!q) { var d = soz.dizi; if (d && t > soz.son + d.bosluk) { var a = d.L.shift(); if (!d.L.length) soz.dizi = null; soyle(a, { onem: d.onem, omur: 5, gecik: .1, ara: .3, zincir: true }); } return; }
    if (t > q.bit) { soz.bek = null; return; } if (t < q.bas || t < (q.ara === undefined ? soz.izin : soz.son + q.ara) || t < uyandi + .35) return; if (!T['s_' + q.ad]) return sozHazirla(q.ad); soz.bek = null; sozCal(q.ad); soz.onem = q.onem;
  }
  function sozCal(ad) {
    var b = T['s_' + ad]; if (!b || !calisir() || soz.calan) return; var s = c.createBufferSource(), k = K(1, N.soz), z = { s: s, k: k }, g = TORBA[ad.replace(/\d+$/, '')]; if (g && g.indexOf(ad) >= 0) g.splice(g.indexOf(ad), 1);
    s.buffer = b; s.connect(k); s.start(c.currentTime + .05); soz.calan = z; soz.ad = ad; soz.gecmis.push(ad); if (soz.gecmis.length > 8) soz.gecmis.shift(); if (SES.gunluk) SES.gunluk.push([+simdi().toFixed(2), ad, +b.duration.toFixed(2), mod]);
    s.onended = function () { k.disconnect(); if (soz.calan === z) { soz.calan = null; soz.son = simdi(); soz.izin = soz.son + ARA; } };
  }
  function sozSus() { soz.bek = null; soz.dizi = null; var z = soz.calan; if (!z || !c) return; soz.calan = null; soz.son = simdi(); soz.izin = soz.son + ARA; try { z.k.gain.setTargetAtTime(0, c.currentTime, .04); z.s.stop(c.currentTime + .25); } catch (e) { } }

  /* ---------- açma, kesinti, arka plan ---------- */
  function ac() {
    if (KAPALI || !AC || !acikMi) return; if (!c) kurBaglam(); if (gizli) return; oturum();
    if (c.state !== 'running') {
      var b = c; c.resume().catch(function () { }); try { var s = c.createBufferSource(); s.buffer = c.createBuffer(1, 64, 22050); s.connect(N.cikis); s.start(0); } catch (e) { }
      setTimeout(function () { if (c === b && !gizli && acikMi && c.state !== 'running') { if (++takili >= 2) { takili = 0; yenidenKur(); } } else takili = 0; }, 900); // iPad'de telefon/Siri sonrası takılı kalırsa: sonraki dokunuşta yeni bağlam
    }
  }
  function yenidenKur() { try { c.onstatechange = null; c.close(); } catch (e) { } c = null; mz.calan = null; mz.sz = mz.kisma = mz.ek = undefined; soz.calan = null; trb = null; }
  function gizle(g) { if (g === gizli) return; gizli = g; if (!c) return; if (g) { sozSus(); try { c.suspend(); } catch (e) { } } else setTimeout(function () { if (!gizli) ac(); }, 60); }
  function ayarla(v) { acikMi = v !== false && v !== 0; if (!c) return acikMi; if (!acikMi) { sozSus(); try { c.suspend(); } catch (e) { } } else ac(); return acikMi; } // mola ekranındaki ses düğmesi
  if (!KAPALI) {
    document.addEventListener('visibilitychange', function () { gizle(document.hidden); }); addEventListener('pagehide', function () { gizle(true); }); addEventListener('pageshow', function () { gizle(document.hidden); });
    ['pointerdown', 'pointerup', 'touchend', 'keydown'].forEach(function (a) { addEventListener(a, function () { if (!c || c.state !== 'running') { if (gizli && !document.hidden) gizli = false; ac(); } }, { capture: true, passive: true }); });
  }

  /* ---------- deneme: hoparlöre gitmeden çıkan sesi topla ---------- */
  var kay = null;
  function kayitKur() { var p = c.createScriptProcessor(4096, 2, 2), bos = c.createMediaStreamDestination(); N.cikis.connect(p); p.connect(bos); N._p = p; p.onaudioprocess = function (e) { if (!kay) return; for (var i = 0; i < 2; i++) kay[i].push(new Float32Array(e.inputBuffer.getChannelData(i))); }; }
  function kaydet(basla) { if (!KAYIT) return null; if (basla) { kay = [[], []]; return c && c.sampleRate; } var k = kay; kay = null; if (!k || !k[0].length) return null; var n = k[0].length * 4096, o = new Int16Array(n * 2); for (var j = 0; j < 2; j++) k[j].forEach(function (b, i) { for (var q = 0; q < 4096; q++) o[(i * 4096 + q) * 2 + j] = kis(b[q], -1, 1) * 32767; }); var u = new Uint8Array(o.buffer), s = ''; for (var i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }

  var SES = window.SES = {
    hazir: KAPALI ? undefined : false, sessiz: sessiz, ac: ac, kilitAc: ac, ayarla: ayarla, acik: function (v) { return v === undefined ? acikMi : ayarla(v); }, acikMi: function () { return acikMi; }, cal: cal, tik: function () { cal('dugme', { guc: .75, ara: .08 }); }, soyle: soyle, sus: sozSus, kaydet: kaydet, gunluk: KAYIT ? [] : null, olaylar: KAYIT ? [] : null,
    get durumu() { return { baglam: c && c.state, hz: c && c.sampleRate, ses: canli.length, tampon: Object.keys(T).length, bayt: Object.keys(T).reduce(function (s, k) { return s + (T[k] ? T[k].length * T[k].numberOfChannels * 4 : 0); }, 0), muzik: mz.calan && mz.calan.ad, soz: soz.ad, mod: mod, tema: tema, gizli: gizli, acik: acikMi }; }
  };
  if (KAPALI || !AC) return;
  function git() { yukle().catch(function (e) { hata('yukle', e); }); }
  OLAY.on('acildi', function () { setTimeout(git, 400); }); OLAY.on('hazir', function () { setTimeout(git, 4000); }); // perde kalkınca; olay gelmezse yedek
  var karsilandi = false;
  FUTBOL.sistem('ses', { sira: 70, herKare: function (dt) {
    if (!calisir()) return; if (mod !== FUTBOL.durumu && FUTBOL.durumu) mod = FUTBOL.durumu;
    if (!karsilandi && SES.hazir) { karsilandi = true; if (mod === 'baslik') soyle('giris', { onem: 2, omur: 6, gecik: .5, ara: 0 }); }
    sozYuru(); muzikYuru(dt);
  } });
})();
