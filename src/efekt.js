/* Feza Futbol — EFEKT (sahibi: EFEKT)
 * Yalnız OLAY'ları dinler. Havuzlu parçacıklar (kare başına yeni nesne yok), toplam ~12 çizim çağrısı.
 * Ayar: EFEKT.ayar = { acik, miktar (0..1 parçacık çarpanı), golge, iz, kontrol, tema, kutlama }
 */
(function () {
  'use strict';
  var T = window.THREE;
  var E = window.EFEKT = {
    // basYildiz: başın üstündeki 3B yıldız — ARAYUZ zaten aynı yerde yıldız+ok gösteriyor, ikisi birden olmasın diye kapalı
    ayar: { acik: true, miktar: 1, golge: true, iz: true, kontrol: true, tema: true, kutlama: true, basYildiz: false, pasCizgi: true, cimIzi: true, tekrarCerceve: true },
    hazir: false, olcum: {}
  };
  if (!T) { E.hata = 'THREE yok'; return; }

  // ---------- yardımcılar: sahne, kamera, oyun verisi (sözleşmede adlar kesin değil; birkaç olası adı dene) ----------
  function sahne() {
    var S = window.SAHNE;
    if (S) { if (S.isScene) return S; if (S.sahne && S.sahne.isScene) return S.sahne; if (S.scene && S.scene.isScene) return S.scene; }
    return null;
  }
  function kamera() {
    var K = window.KAMERA, S = window.SAHNE;
    if (K) { if (K.isCamera) return K; if (K.kamera && K.kamera.isCamera) return K.kamera; if (K.cam && K.cam.isCamera) return K.cam; if (K.camera && K.camera.isCamera) return K.camera; }
    if (S) { if (S.kamera && S.kamera.isCamera) return S.kamera; if (S.camera && S.camera.isCamera) return S.camera; if (S.cam && S.cam.isCamera) return S.cam; }
    return null;
  }
  function v3(o) { // çeşitli biçimlerden konum çıkar
    if (!o) return null;
    if (o.isVector3) return o;
    if (o.isObject3D) return o.position;
    var a = o.p || o.poz || o.pos || o.konum || o.position;
    if (a && a.isVector3) return a;
    if (a && typeof a.x === 'number') return a;
    var g = o.grup || o.mesh || o.model || (o.k && o.k.grup);
    if (g && g.position) return g.position;
    if (typeof o.x === 'number' && typeof o.z === 'number') return o;
    return null;
  }
  var _topYedek = null;
  function topKonum() {
    var O = window.OYUN;
    try {
      if (O) {
        if (typeof O.topKonum === 'function') { var r = O.topKonum(); if (r) return r; }
        var t = v3(O.top); if (t) return t;
      }
    } catch (e) {}
    if (window.FUTBOL && FUTBOL.top && typeof FUTBOL.top.x === 'number') return FUTBOL.top;
    if (!_topYedek) { var s = sahne(); if (s) _topYedek = s.getObjectByName('top') || null; }
    return _topYedek ? _topYedek.position : null;
  }
  function oyuncuBul(kim) {
    var O = window.OYUN; if (!O || !kim) return null;
    try {
      if (typeof O.oyuncuKonum === 'function') { var r = O.oyuncuKonum(kim); if (r) return r; }
      var L = O.oyuncular || O.oyuncu || O.takimlar;
      if (typeof L === 'function') L = L();
      if (L) {
        if (L[kim]) return v3(L[kim]);
        var arr = Array.isArray(L) ? L : null;
        if (!arr && L.biz) arr = [].concat(L.biz || [], L.onlar || []);
        if (arr) for (var i = 0; i < arr.length; i++) { var o = arr[i]; if (o && (o.kim === kim || o.id === kim || o.ad === kim)) return v3(o); }
      }
    } catch (e) {}
    return null;
  }
  function kontrolKim() {
    var O = window.OYUN;
    if (!O) return (window.FUTBOL && typeof FUTBOL.kontrol === 'string') ? FUTBOL.kontrol : null;
    try {
      if (typeof O.kontrolEdilen === 'function') return O.kontrolEdilen();
      if (window.FUTBOL && typeof FUTBOL.kontrol === 'string') return FUTBOL.kontrol;
      var k = O.kontrol || O.kontrolEdilenKim || O.secili || O.aktif;
      if (typeof k === 'string') return k;
      if (k && (k.kim || k.id)) return k.kim || k.id;
    } catch (e) {}
    return null;
  }
  function rakipTema() {
    if (window.FUTBOL && FUTBOL.rakip) return FUTBOL.rakip;
    if (window.OYUN && OYUN.rakip) return OYUN.rakip;
    if (window.SAHA && SAHA.temaAdi) return SAHA.temaAdi;
    if (window.SAHA && typeof SAHA.tema === 'string') return SAHA.tema;
    var m = /[?&]rakip=(\w+)/.exec(location.search); return m ? m[1] : (E._tema || 'ayi');
  }
  function sahaBoy() { var S = window.SAHA; return (S && (S.boy || S.uzunluk || S.L)) || 32; }
  function sahaEn() { var S = window.SAHA; return (S && typeof S.en === 'number' && S.en) || 20; }
  function kaleEn() { var S = window.SAHA; return (S && (S.kaleGen || S.kaleEn || S.kaleGenislik)) || 5; }
  function kaleYuk() { var S = window.SAHA; return (S && (S.kaleYuk || S.kaleYukseklik)) || 2; }

  // ---------- dokular (kodla, canvas) ----------
  function canvasDoku(boy, ciz) {
    var c = document.createElement('canvas'); c.width = c.height = boy;
    ciz(c.getContext('2d'), boy); var t = new T.CanvasTexture(c);
    if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace; return t;
  }
  var dokuYumusak = canvasDoku(64, function (g, n) { // yumuşak yuvarlak (toz, kar, ışıltı)
    var r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,0.75)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, n, n);
  });
  var dokuGolge = canvasDoku(64, function (g, n) {
    var r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    r.addColorStop(0, 'rgba(0,0,0,0.9)'); r.addColorStop(0.55, 'rgba(0,0,0,0.55)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, n, n);
  });
  var dokuHalka = canvasDoku(128, function (g, n) { // yumuşak halka
    var r = g.createRadialGradient(n / 2, n / 2, n * 0.28, n / 2, n / 2, n / 2);
    r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.45, 'rgba(255,255,255,1)'); r.addColorStop(0.7, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, n, n);
  });

  // örnek başına saydamlık (aAlfa) ekleyen malzeme
  function alfaMalzeme(opt) {
    var m = new T.MeshBasicMaterial(opt);
    m.onBeforeCompile = function (sh) {
      sh.vertexShader = 'attribute float aAlfa;\nvarying float vAlfa;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlfa = aAlfa;');
      sh.fragmentShader = 'varying float vAlfa;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vAlfa;');
    };
    m.customProgramCacheKey = function () { return 'alfa1'; };
    return m;
  }

  // ---------- parçacık havuzu (InstancedMesh, tek çizim çağrısı) ----------
  var _m = new T.Matrix4(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _s = new T.Vector3(), _p = new T.Vector3(), _e = new T.Euler(), _zEks = new T.Vector3(0, 0, 1), _c = new T.Color();
  function Havuz(geo, mat, N) {
    this.N = N; this.mesh = new T.InstancedMesh(geo, mat, N);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.alfa = new Float32Array(N); this.aAttr = new T.InstancedBufferAttribute(this.alfa, 1); this.aAttr.setUsage(T.DynamicDrawUsage);
    geo.setAttribute('aAlfa', this.aAttr);
    this.mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(N * 3), 3); this.mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    this.p = new Float32Array(N * 3); this.v = new Float32Array(N * 3);
    this.omur = new Float32Array(N); this.max = new Float32Array(N); this.boy = new Float32Array(N);
    this.rot = new Float32Array(N * 3); this.rotV = new Float32Array(N * 3);
    this.yer = new Float32Array(N); this.surt = new Float32Array(N); this.bill = new Uint8Array(N); this.sal = new Float32Array(N);
    this.son = 0; this.canli = 0; this.ilk = 0; // ilk: ayrılmış yuva sayısı
    _m.makeScale(0, 0, 0); for (var i = 0; i < N; i++) this.mesh.setMatrixAt(i, _m);
    this.mesh.count = 0;
  }
  // o: {x,y,z, vx,vy,vz, omur, boy, renk(hex), yer(çekim), surt, bill(1=kameraya dön), donus, sal(salınım)}
  Havuz.prototype.ekle = function (o) {
    var i = -1, N = this.N;
    for (var k = 0; k < N - this.ilk; k++) { var j = this.ilk + ((this.son + k) % (N - this.ilk)); if (this.omur[j] <= 0) { i = j; break; } }
    if (i < 0) return -1;
    this.bos = false;
    this.son = (i - this.ilk + 1) % (N - this.ilk);
    var i3 = i * 3;
    this.p[i3] = o.x; this.p[i3 + 1] = o.y; this.p[i3 + 2] = o.z;
    this.v[i3] = o.vx || 0; this.v[i3 + 1] = o.vy || 0; this.v[i3 + 2] = o.vz || 0;
    this.omur[i] = this.max[i] = o.omur || 1; this.boy[i] = o.boy || 0.1;
    this.yer[i] = o.yer || 0; this.surt[i] = o.surt || 0; this.bill[i] = o.bill ? 1 : 0; this.sal[i] = o.sal || 0;
    var d = o.donus || 0;
    this.rot[i3] = Math.random() * 6.28; this.rot[i3 + 1] = Math.random() * 6.28; this.rot[i3 + 2] = Math.random() * 6.28;
    this.rotV[i3] = (Math.random() - 0.5) * d; this.rotV[i3 + 1] = (Math.random() - 0.5) * d; this.rotV[i3 + 2] = (Math.random() - 0.5) * d;
    if (o.rot) { this.rot[i3] = o.rot[0]; this.rot[i3 + 1] = o.rot[1]; this.rot[i3 + 2] = o.rot[2]; this.rotV[i3] = this.rotV[i3 + 1] = this.rotV[i3 + 2] = 0; }
    this.amax = this.amax || new Float32Array(N); this.amax[i] = o.alfa == null ? 1 : o.alfa;
    this.cek = this.cek || new Float32Array(N * 4); // çekim noktası (toplanma / mıknatıs): x,y,z,güç
    this.cek[i * 4 + 3] = 0; this.ref = this.ref || []; this.ref[i] = o.cekRef || null;
    if (o.cek || o.cekRef) { var c0 = o.cekRef || o.cek; this.cek[i * 4] = c0.x; this.cek[i * 4 + 1] = c0.y + (o.cekY || 0); this.cek[i * 4 + 2] = c0.z; this.cek[i * 4 + 3] = o.cekGuc || 6; this.cekY = this.cekY || new Float32Array(N); this.cekY[i] = o.cekY || 0; }
    _c.set(o.renk == null ? 0xffffff : o.renk); this.mesh.instanceColor.setXYZ(i, _c.r, _c.g, _c.b);
    this.mesh.instanceColor.needsUpdate = true;
    this.fade = this.fade || new Float32Array(N); this.fade[i] = o.solma == null ? 0.35 : o.solma; // ömrün son kesrinde solar
    this.buyu = this.buyu || new Float32Array(N); this.buyu[i] = o.buyu || 0;
    if (i + 1 > this.mesh.count) this.mesh.count = i + 1;
    return i;
  };
  Havuz.prototype.guncelle = function (dt, kam, zaman) {
    // boş havuz (ayrılmış yuvası yoksa): her kare tamponları yeniden göndermeye gerek yok
    if (this.bos && this.ilk === 0) { this.mesh.visible = false; return; }
    var enSon = this.ilk, canli = 0, N = this.N;
    for (var i = this.ilk; i < N; i++) {
      if (this.omur[i] <= 0) continue;
      this.omur[i] -= dt;
      if (this.omur[i] <= 0) { _m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, _m); this.alfa[i] = 0; continue; }
      canli++; enSon = i + 1;
      var i3 = i * 3, s = this.surt[i], i4 = i * 4;
      if (this.cek && this.cek[i4 + 3] > 0) { // hedefe doğru çekil (toplanma, mıknatıs)
        var rf = this.ref[i]; if (rf) { this.cek[i4] = rf.x; this.cek[i4 + 1] = rf.y + this.cekY[i]; this.cek[i4 + 2] = rf.z; }
        var cg = this.cek[i4 + 3];
        this.v[i3] = (this.cek[i4] - this.p[i3]) * cg; this.v[i3 + 1] = (this.cek[i4 + 1] - this.p[i3 + 1]) * cg; this.v[i3 + 2] = (this.cek[i4 + 2] - this.p[i3 + 2]) * cg;
      }
      this.v[i3 + 1] -= this.yer[i] * dt;
      if (s) { var f = Math.max(0, 1 - s * dt); this.v[i3] *= f; this.v[i3 + 1] *= f; this.v[i3 + 2] *= f; }
      this.p[i3] += this.v[i3] * dt; this.p[i3 + 1] += this.v[i3 + 1] * dt; this.p[i3 + 2] += this.v[i3 + 2] * dt;
      if (this.p[i3 + 1] < 0.02) { this.p[i3 + 1] = 0.02; this.v[i3 + 1] = 0; this.v[i3] *= 0.8; this.v[i3 + 2] *= 0.8; }
      this.rot[i3] += this.rotV[i3] * dt; this.rot[i3 + 1] += this.rotV[i3 + 1] * dt; this.rot[i3 + 2] += this.rotV[i3 + 2] * dt;
      var sal = this.sal[i], ox = 0, oz = 0;
      if (sal) { ox = Math.sin(zaman * 1.7 + i) * sal; oz = Math.cos(zaman * 1.3 + i * 0.7) * sal; }
      var k = this.omur[i] / this.max[i], fd = this.fade[i];
      var a = fd > 0 && k < fd ? k / fd : 1;
      var g = 1 - k; var bas = Math.min(1, g * 12); // hızlı açılış
      var boy = this.boy[i] * (this.buyu[i] ? (1 + this.buyu[i] * g) : bas);
      if (this.bill[i] && kam) {
        _q.copy(kam.quaternion); _q2.setFromAxisAngle(_zEks, this.rot[i3 + 2]); _q.multiply(_q2);
      } else { _e.set(this.rot[i3], this.rot[i3 + 1], this.rot[i3 + 2]); _q.setFromEuler(_e); }
      // kameraya çok yaklaşan parça (yakın plan / kupa kamerası) ekranı kocaman bir lekeyle kapatmasın: 3 m içinde solar, 1,2 m içinde hiç çizilmez
      if (kam) {
        var kdx = this.p[i3] + ox - kam.position.x, kdy = this.p[i3 + 1] - kam.position.y, kdz = this.p[i3 + 2] + oz - kam.position.z, kd2 = kdx * kdx + kdy * kdy + kdz * kdz;
        if (kd2 < 9) { var kd = Math.sqrt(kd2); a *= Math.max(0, (kd - 1.2) / 1.8); if (a <= 0) boy = 0; }
      }
      _p.set(this.p[i3] + ox, this.p[i3 + 1], this.p[i3 + 2] + oz); _s.set(boy, boy, boy);
      _m.compose(_p, _q, _s); this.mesh.setMatrixAt(i, _m); this.alfa[i] = a * this.amax[i];
    }
    this.canli = canli; this.bos = canli === 0;
    this.mesh.count = Math.max(this.ilk, enSon);
    this.mesh.instanceMatrix.needsUpdate = true; this.aAttr.needsUpdate = true;
    this.mesh.visible = this.mesh.count > 0;
  };
  Havuz.prototype.temizle = function () {
    for (var i = this.ilk; i < this.N; i++) { this.omur[i] = 0; _m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, _m); this.alfa[i] = 0; }
    this.mesh.count = this.ilk; this.mesh.instanceMatrix.needsUpdate = true;
  };

  // yıldız biçimi
  function yildizGeo(r1, r2, n) {
    var sh = new T.Shape();
    for (var i = 0; i < n * 2; i++) { var a = Math.PI / 2 + i * Math.PI / n, r = i % 2 ? r2 : r1; var x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) sh.lineTo(x, y); else sh.moveTo(x, y); }
    sh.closePath(); return new T.ShapeGeometry(sh);
  }

  function birlestir(list) { // basit geometri birleştirme (konum + dizin)
    var pos = [], ind = [], ofs = 0;
    list.forEach(function (g) {
      var p = g.attributes.position.array; for (var i = 0; i < p.length; i++) pos.push(p[i]);
      var ix = g.index.array; for (i = 0; i < ix.length; i++) ind.push(ix[i] + ofs);
      ofs += g.attributes.position.count; g.dispose();
    });
    var o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setIndex(ind); return o;
  }

  // ---------- RENKLER ----------
  var R = {
    turuncu: 0xff8a1f, lacivert: 0x1f3a8a, beyaz: 0xffffff, altin: 0xffd23a, altinAcik: 0xfff1a8,
    ot: [0x5fae45, 0x76c25a, 0x4c9a3a], toz: 0xe8dcc0,
    rakip: { ayi: [0x8b5a2b, 0xf3e3c3], penguen: [0x42c2f0, 0xffffff, 0x2b2f3a], tavsan: [0xff9cc8, 0xffffff] },
    balon: [0xff8a1f, 0x2f57d6, 0xffd23a, 0xff5c8a, 0x48c774, 0x9a6bff],
    neseli: [0xff8a1f, 0xff8a1f, 0x2f57d6, 0xffd23a, 0xff6fa5, 0x4fd18b, 0x5cc8ff, 0xffffff]   // gol konfetisi: takım rengi ağırlıklı, gökkuşağı serpiştirmeli
  };
  function sec(a) { return a[(Math.random() * a.length) | 0]; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function m() { return E.ayar.acik ? Math.max(0, Math.min(1.5, E.ayar.miktar)) : 0; }
  function adet(n) { var k = n * m(); return k <= 0 ? 0 : Math.max(1, Math.round(k)); }

  // ---------- nesneler ----------
  var kok, H = {}, golge, ayakGolge = null, iz, izGeo, izPoz, izAlfa, IZN = 28, izGecmis, kHalka, kYildiz, pHalka, darbe = [], agParla, direkCiz, direkPoz, balonlar;
  var durum = 'baslik', zaman = 0, buyukBitis = 0, buyukAd = '';
  var topOnce = new T.Vector3(), topHiz = new T.Vector3(), topVar = false, topHizBoy = 0;
  var pasAdayKim = null, pasAdayT = 0;
  var izSifirla = false, hizliT = 0, yildizT = 0, pasBekle = null, pasHedefKim = null, pasT = 0, agT = 0, direkT = 0, kupaT = 0, kupaYagT = 0, kupaSpawn = 0;
  var sonAg = { x: 16, y: 1, z: 0, t: -9 }, temaBirikim = 0, yildizYuvalar = [0, 1, 2];

  function kur() {
    var s = sahne(); if (!s) return false;
    kok = new T.Group(); kok.name = 'efekt'; s.add(kok);

    // 1) kare parçalar: konfeti, ot, yaprak (tek çizim)
    H.kare = new Havuz(new T.PlaneGeometry(1, 0.62), alfaMalzeme({ side: T.DoubleSide, transparent: true, depthWrite: false }), 260);
    // 2) yıldızlar (tek çizim) — ilk 3 yuva topun etrafında dönen yıldızlara ayrılmış
    H.yildiz = new Havuz(yildizGeo(0.5, 0.22, 5), alfaMalzeme({ side: T.DoubleSide, transparent: true, depthWrite: false }), 160);
    H.yildiz.ilk = 3;
    // 3) yumuşak lekeler: toz, kar, tohum, ışıltı (tek çizim)
    H.puf = new Havuz(new T.PlaneGeometry(1, 1), alfaMalzeme({ map: dokuYumusak, transparent: true, depthWrite: false }), 200);
    // 4) ışıltı (toplamalı karışım) — kutlama parıltısı, ağ parlaması
    H.isik = new Havuz(new T.PlaneGeometry(1, 1), alfaMalzeme({ map: dokuYumusak, transparent: true, depthWrite: false }), 90);
    // 5) yere yatık şeritler: pas kesik çizgisi, çim izi (tek çizim)
    var yg = new T.PlaneGeometry(1, 0.28); yg.rotateX(-Math.PI / 2);
    H.yer = new Havuz(yg, alfaMalzeme({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 120);
    H.yer.mesh.renderOrder = 3;
    // 6) hız çizgileri (uçan kafa): ince uzun beyaz şeritler, kameraya dönük (tek çizim)
    H.cizgi = new Havuz(new T.PlaneGeometry(1, 0.07), alfaMalzeme({ transparent: true, depthWrite: false, side: T.DoubleSide }), 40);
    for (var k in H) kok.add(H[k].mesh);

    // top gölgesi
    golge = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: dokuGolge, transparent: true, depthWrite: false, opacity: 0.4 }));
    golge.rotation.x = -Math.PI / 2; golge.renderOrder = 2; golge.visible = false; kok.add(golge);
    // oyuncuların ayak altı yumuşak gölgeleri (tek çizim; havada küçülür)
    var ag = new T.PlaneGeometry(1, 1); ag.rotateX(-Math.PI / 2);
    ayakGolge = new T.InstancedMesh(ag, new T.MeshBasicMaterial({ map: dokuGolge, transparent: true, depthWrite: false, opacity: 0.4, polygonOffset: true, polygonOffsetFactor: -1 }), 16);
    ayakGolge.renderOrder = 1; ayakGolge.frustumCulled = false; ayakGolge.count = 0; ayakGolge.instanceMatrix.setUsage(T.DynamicDrawUsage); kok.add(ayakGolge);

    // hız izi şeridi
    izGeo = new T.BufferGeometry(); izPoz = new Float32Array(IZN * 2 * 3); izAlfa = new Float32Array(IZN * 2);
    izGeo.setAttribute('position', new T.BufferAttribute(izPoz, 3).setUsage(T.DynamicDrawUsage));
    izGeo.setAttribute('aAlfa', new T.BufferAttribute(izAlfa, 1).setUsage(T.DynamicDrawUsage));
    var ind = []; for (var i = 0; i < IZN - 1; i++) { var a = i * 2; ind.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    izGeo.setIndex(ind);
    iz = new T.Mesh(izGeo, alfaMalzeme({ color: 0xffffff, transparent: true, depthWrite: false, side: T.DoubleSide }));
    iz.frustumCulled = false; iz.visible = false; iz.renderOrder = 4; kok.add(iz);
    izGecmis = []; for (i = 0; i < IZN; i++) izGecmis.push(new T.Vector3());

    // kontrol halkası + başın üstünde yıldız
    kHalka = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: dokuHalka, color: 0xffa640, transparent: true, depthWrite: false, opacity: 0.95 }));
    kHalka.rotation.x = -Math.PI / 2; kHalka.renderOrder = 3; kHalka.visible = false; kok.add(kHalka);
    kYildiz = new T.Mesh(yildizGeo(0.21, 0.095, 5), new T.MeshBasicMaterial({ color: 0xffc93a, side: T.DoubleSide }));
    var kenar = new T.Mesh(yildizGeo(0.265, 0.125, 5), new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }));
    kenar.position.z = -0.01; kYildiz.add(kenar); // beyaz kenar (2. çizim; okunurluk için)
    kYildiz.visible = false; kok.add(kYildiz);
    // pas hedef halkası
    pHalka = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: dokuHalka, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0 }));
    pHalka.rotation.x = -Math.PI / 2; pHalka.renderOrder = 3; pHalka.visible = false; kok.add(pHalka);
    // vuruş darbe halkaları (2'li havuz)
    for (i = 0; i < 2; i++) {
      var d = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: dokuHalka, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0 }));
      d.visible = false; d.renderOrder = 4; d.userData.t = 0; d.userData.max = 0.3; d.userData.boy = 1; kok.add(d); darbe.push(d);
    }
    // ağ parlaması
    agParla = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: dokuYumusak, color: 0xffe066, transparent: true, depthWrite: false, opacity: 0, side: T.DoubleSide }));
    agParla.rotation.y = Math.PI / 2; agParla.visible = false; agParla.renderOrder = 4; kok.add(agParla);
    // direk titreme çizgileri ("boing")
    // kameraya dönük 6 kısa kalın çizgi (iki yanda üçer, dışa doğru eğik) — tek çizim
    var parca = [];
    for (var dj = 0; dj < 6; dj++) {
      var yan = dj < 3 ? -1 : 1, sira = dj % 3, cg = new T.PlaneGeometry(0.34, 0.06);
      cg.rotateZ(yan * (sira - 1) * -0.45); cg.translate(yan * (0.42 + (sira === 1 ? 0.06 : 0)), (sira - 1) * 0.3, 0); parca.push(cg);
    }
    var dgeo = birlestir(parca);
    direkCiz = new T.Mesh(dgeo, new T.MeshBasicMaterial({ color: 0xffe14d, transparent: true, depthWrite: false, depthTest: false, opacity: 0, side: T.DoubleSide }));
    direkCiz.frustumCulled = false; direkCiz.visible = false; direkCiz.renderOrder = 6; kok.add(direkCiz);
    // balonlar (tek çizim)
    var bg = new T.SphereGeometry(0.32, 12, 9); bg.scale(1, 1.18, 1);
    balonlar = new T.InstancedMesh(bg, new T.MeshStandardMaterial({ roughness: 0.35, metalness: 0 }), 8);
    balonlar.instanceColor = new T.InstancedBufferAttribute(new Float32Array(24), 3);
    balonlar.frustumCulled = false; balonlar.count = 0; balonlar.visible = false; kok.add(balonlar);
    balonlar.userData.b = []; for (i = 0; i < 8; i++) balonlar.userData.b.push({ x: 0, y: 0, z: 0, v: 0, t: 0, f: 0 });
    E.hazir = true; return true;
  }

  // ---------- efekt fonksiyonları (dışarıdan da çağrılabilir: deneme sayfası) ----------
  function buyukMu(ad, sure) { // aynı anda en çok 1 büyük efekt
    if (zaman < buyukBitis && buyukAd !== ad) return false;
    buyukBitis = zaman + sure; buyukAd = ad; return true;
  }
  var BIZ = { feza: 1, piril: 1, bilbo: 1, baba: 1, hala: 1 };
  function darbeHalka(x, y, z, boy, sure, renk) {
    var d = darbe[0].userData.t <= darbe[1].userData.t ? darbe[0] : darbe[1];
    d.material.color.setHex(renk || 0xffffff);
    d.position.set(x, Math.max(0.05, y), z); d.userData.t = d.userData.max = sure; d.userData.boy = boy; d.visible = true;
  }
  function otParca(x, z, n, guc) {
    for (var i = 0; i < n; i++) H.kare.ekle({ x: x + rnd(-0.15, 0.15), y: 0.06, z: z + rnd(-0.15, 0.15), vx: rnd(-1.2, 1.2) * guc, vy: rnd(1.6, 2.8) * guc, vz: rnd(-1.2, 1.2) * guc, omur: rnd(0.45, 0.7), boy: rnd(0.07, 0.11), renk: sec(R.ot), yer: 9, donus: 14 });
  }
  function puf(x, z, n, boy, renk, alfa) {
    for (var i = 0; i < n; i++) { var a = Math.random() * 6.28, h = rnd(0.6, 1.4); H.puf.ekle({ x: x + Math.cos(a) * 0.12, y: 0.12, z: z + Math.sin(a) * 0.12, vx: Math.cos(a) * h, vy: rnd(0.3, 0.8), vz: Math.sin(a) * h, omur: rnd(0.35, 0.55), boy: boy || 0.4, buyu: 1.2, solma: 0.8, surt: 4, bill: 1, renk: renk || R.toz, alfa: alfa == null ? 1 : alfa }); }
  }

  E.vurus = function (d) {
    if (!E.hazir || !E.ayar.acik) return;
    var tp = topKonum(); var x = d && d.x != null ? d.x : (tp ? tp.x : 0), y = d && d.y != null ? d.y : 0.2, z = d && d.z != null ? d.z : (tp ? tp.z : 0);
    var tur = (d && d.tur) || 'sut', guc = Math.max(0.3, Math.min(1.5, (d && d.guc) || 1));
    if (tur === 'pas') {
      darbeHalka(x, 0.06, z, 0.55, 0.22);
      var bizden = d && BIZ[d.kim]; // pas çizgisi ve hedef halkası yalnız bizim takımın pasında
      if (bizden) { pasSonT = zaman; pasSonKimden = d.kim; pasBekle = { kim: d.kim, t: 0.06, hedef: BIZ[d.hedef] ? d.hedef : null }; pasCizgi(x, z, BIZ[d.hedef] ? d.hedef : null); }
      return;
    }
    if (tur === 'yildiz') { // tek parlak şok halkası + uzun altın iz
      E.yildizIzi(); darbeHalka(x, Math.min(y, 0.5), z, 3.2, 0.5, 0xffd84a);
      otParca(x, z, adet(4), 1.1); return;
    }
    darbeHalka(x, Math.min(y, 0.5), z, tur === 'kafa' ? 0.9 : 1.1 + 0.4 * guc, 0.3);
    if (tur !== 'kafa') otParca(x, z, adet(tur === 'yildiz' ? 4 : 3 + (guc > 1 ? 1 : 0)), 0.8 + 0.3 * guc);
    hizliT = tur === 'degaj' ? 0.5 : 0.8; sutGucIz = tur === 'sut' ? guc : 0;
    // vuruş anı: ayakta kısa, küçük beyaz parlama (topun arkasında kalır, topu kapatmaz)
    if (tur === 'sut') isikPatla(x, Math.max(0.2, Math.min(y, 0.6)), z, 0.55 + 0.25 * Math.min(1, guc), 0xfffbe6, 0.14);
    sutIsikT = (tur === 'sut' && d && BIZ[d.kim]) ? 0.55 : 0;   // bizim şutumuz: izin üstünde birkaç minik ışıltı
  };
  var sutIsikT = 0, sutGucIz = 0;
  // iyi pas: arkadaş topu alınca ayağında minik, kısa bir ışıltı (5 küçük yıldız, 0,45 sn) — her pasta değil, yalnız bizim pasımız yerine ulaşınca
  var pasSonT = -9, pasSonKimden = null;
  E.topAl = function (d) {
    if (!E.hazir || !E.ayar.acik || !d || !BIZ[d.kim]) return;
    if (zaman - pasSonT > 2.2 || d.kim === pasSonKimden) return;
    pasSonT = -9;
    var p = oyuncuBul(d.kim) || topKonum(); if (!p) return;
    E.olcum.pasIsilti = (E.olcum.pasIsilti || 0) + 1;
    for (var i = 0; i < adet(5); i++) {
      var a = i / 5 * 6.28 + rnd(0, 0.6);
      H.yildiz.ekle({ x: p.x + Math.cos(a) * 0.3, y: rnd(0.35, 0.7), z: p.z + Math.sin(a) * 0.3, vx: Math.cos(a) * 0.9, vy: rnd(1.4, 2.1), vz: Math.sin(a) * 0.9, omur: rnd(0.5, 0.6), boy: rnd(0.16, 0.2), renk: sec([R.altin, R.altin, R.altinAcik]), yer: 4, surt: 2, bill: 1, donus: 6, solma: 0.4 }); // altın ve biraz iri: yeşil çimde soluk beyaz noktalar okunmuyordu
    }
  };
  // gölgelendiricileri önceden hazırla: ilk şut/gol/direk anında (özellikle iPad'de) kısa takılma olmasın.
  // Gizli nesneler bir anlığına görünür sayılıp derlenir (çizilmez), dokular önceden yüklenir.
  var isitildi = {};
  E.isit = function (anahtar) {
    var S = window.SAHNE, Rr = S && S.renderer, s = sahne(), k = kamera();
    if (!Rr || !s || !k || typeof Rr.compile !== 'function') return false;
    if (anahtar && isitildi[anahtar]) return false;
    var gizli = [], dokular = [];
    s.traverse(function (o) {
      if (!o.visible) { gizli.push(o); o.visible = true; }
      var mt = o.material; if (!mt) return;
      var L = Array.isArray(mt) ? mt : [mt];
      for (var i = 0; i < L.length; i++) { var x = L[i]; if (!x) continue; ['map', 'alphaMap', 'emissiveMap', 'normalMap'].forEach(function (a) { if (x[a] && x[a].isTexture && dokular.indexOf(x[a]) < 0) dokular.push(x[a]); }); }
    });
    var t0 = performance.now();
    try { Rr.compile(s, k); if (Rr.initTexture) for (var j = 0; j < dokular.length; j++) Rr.initTexture(dokular[j]); }
    catch (e) { E.sonHata = 'isit: ' + (e && e.message || e); }
    for (var g = 0; g < gizli.length; g++) gizli[g].visible = false;
    if (anahtar) isitildi[anahtar] = 1;
    E.olcum.isitMs = Math.round(performance.now() - t0); E.olcum.isitGizli = gizli.length;
    return true;
  };
  E.topKap = function (d) {
    if (!E.hazir || !E.ayar.acik) return;
    var tp = topKonum(); if (!tp) return; puf(tp.x, tp.z, adet(3), 0.34);
    // küçük "mıknatıs" kıvılcımları: topun çevresinden topa doğru çekilir
    for (var i = 0; i < adet(6); i++) {
      var a = i / 6 * 6.28 + rnd(0, 0.5), r = rnd(0.7, 0.95);
      H.isik.ekle({ x: tp.x + Math.cos(a) * r, y: tp.y + rnd(0, 0.35), z: tp.z + Math.sin(a) * r, cekRef: tp, cekGuc: 9, omur: 0.28, boy: 0.13, renk: 0xffe066, bill: 1, solma: 0.4 });
    }
  };
  E.yildizIzi = function () { yildizT = 1.6; hizliT = 1.6; };
  // Yıldız Şutu öncesi toplanma: Feza'nın ayağında yıldızlar toplanır
  E.toplanma = function (d) {
    if (!E.hazir || !E.ayar.acik) return;
    var p = oyuncuBul(d && d.kim) || topKonum(), tp = topKonum() || p; if (!p) return;
    for (var i = 0; i < adet(12); i++) {
      var a = i / 12 * 6.28, r = rnd(1.1, 1.6);
      H.yildiz.ekle({ x: p.x + Math.cos(a) * r, y: rnd(0.2, 1.3), z: p.z + Math.sin(a) * r, cekRef: tp, cekGuc: 8, omur: rnd(0.32, 0.42), boy: rnd(0.24, 0.34), renk: sec([R.altin, R.altinAcik]), bill: 1, donus: 8, solma: 0.3 });
    }
  };
  // gol tekrarı: ekran kenarında hafif film şeridi çerçevesi (HTML; çizim çağrısı yok, dokunmayı engellemez)
  var tekrarEl = null, tekrarAcik = false;
  function tekrarKur() {
    if (tekrarEl || !document.body) return tekrarEl;
    var d = document.createElement('div'); d.id = 'ff-efekt-tekrar';
    d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:1;';
    var delik = 'repeating-linear-gradient(90deg, rgba(255,255,255,0) 0 14px, rgba(255,255,255,0.55) 14px 26px, rgba(255,255,255,0) 26px 40px)';
    function serit(ust) {
      var s = document.createElement('div');
      s.style.cssText = 'position:absolute;left:0;right:0;height:5.5%;' + (ust ? 'top:0;' : 'bottom:0;') +
        'background-color:rgba(20,24,40,0.55);background-image:' + delik + ';background-size:40px 36%;background-position:0 50%;background-repeat:repeat-x;' +
        'transform:translateY(' + (ust ? '-100%' : '100%') + ');transition:transform .3s ease;';
      d.appendChild(s); return s;
    }
    d._u = serit(true); d._a = serit(false);
    var kenar = document.createElement('div'); // köşelerde yumuşak kararma
    kenar.style.cssText = 'position:absolute;inset:0;box-shadow:inset 0 0 90px rgba(10,14,30,0.35);opacity:0;transition:opacity .3s ease;';
    d.appendChild(kenar); d._k = kenar;
    var flas = document.createElement('div');
    flas.style.cssText = 'position:absolute;inset:0;background:#fff;opacity:0;transition:opacity .25s ease;';
    d.appendChild(flas); d._f = flas;
    document.body.appendChild(d); tekrarEl = d; return d;
  }
  // tekrar başlarken: havadaki gol konfetisi/yıldızları, balonlar ve ağ parlaması hemen kalkar (kameranın önünü kapatmasın);
  // bitince yeniden başlatılmaz. Yıldız golü tekrarında top yine altın iz bırakır.
  var tekrarSahneAcik = false, tekrarYildiz = false;
  E.tekrarSahne = function (ac, yildiz) {
    if (!E.hazir || ac === tekrarSahneAcik) return;
    tekrarSahneAcik = ac; tekrarYildiz = ac && yildiz;
    if (ac) {
      H.kare.temizle(); H.yildiz.temizle(); H.isik.temizle(); H.puf.temizle();
      balonlar.count = 0; balonlar.visible = false; agT = 0; agParla.visible = false;
      darbe[0].visible = darbe[1].visible = false; darbe[0].userData.t = darbe[1].userData.t = 0;
      kupaT = kupaYagT = 0; direkT = 0; direkCiz.visible = false;
      izSifirla = true; iz.visible = false; topVar = false;
    } else { yildizT = 0; hizliT = 0; izSifirla = true; iz.visible = false; topVar = false; golSonrasiYagmur(); }
  };
  // tekrar bitince takım sarılırken başlarının üstünden yavaşça süzülen renkli konfeti (ilk patlama tekrarın altında kalıyordu).
  // Yalnız bizim golümüzden sonra; yüzlerin önünü kapatmasın diye halka biçiminde ve baş hizasının üstünde başlar, kısa sürer.
  var sonGol = { t: -99, kim: null };
  function golSonrasiYagmur() {
    if (!E.ayar.acik || !E.ayar.kutlama || zaman - sonGol.t > 9) return;
    var p = oyuncuBul(sonGol.kim) || oyuncuBul('feza'); sonGol.t = -99; if (!p) return;
    for (var i = 0, n = adet(46); i < n; i++) {
      var a = Math.random() * 6.28, r = rnd(0.9, 2.6);
      H.kare.ekle({ x: p.x + Math.cos(a) * r, y: rnd(2.6, 3.6), z: p.z + Math.sin(a) * r, vx: rnd(-0.3, 0.3), vy: rnd(0.4, 1.4), vz: rnd(-0.3, 0.3), omur: rnd(1.8, 2.3), boy: rnd(0.11, 0.16), renk: sec(R.neseli), yer: 1.6, surt: 1.2, donus: 7, sal: 0.25, solma: 0.3 });
    }
  }
  E.tekrar = function (ac) {
    ac = !!ac && E.ayar.acik && E.ayar.tekrarCerceve;
    var d = tekrarKur(); if (!d || ac === tekrarAcik) return;
    tekrarAcik = ac;
    d._u.style.transform = ac ? 'translateY(0)' : 'translateY(-100%)';
    d._a.style.transform = ac ? 'translateY(0)' : 'translateY(100%)';
    d._k.style.opacity = ac ? '1' : '0';
    // temiz geçiş: kısa beyaz parlayıp söner (başta ve sonda)
    d._f.style.transition = 'none'; d._f.style.opacity = ac ? '0.35' : '0.5';
    void d._f.offsetWidth; d._f.style.transition = 'opacity .3s ease'; d._f.style.opacity = '0';
  };
  // pas: yerde, topun gideceği yere doğru kısa kesik çizgi
  function pasCizgi(x, z, hedef) {
    var p = hedef ? oyuncuBul(hedef) : null;
    if (!p || !E.ayar.pasCizgi) return;
    var vx = 0, vz = 0, L = (window.OYUN && typeof OYUN.oyuncular === 'function') ? OYUN.oyuncular() : null;
    if (L && L.length) for (var j = 0; j < L.length; j++) if (L[j].kim === hedef && L[j].vel) { vx = L[j].vel.x * 0.4; vz = L[j].vel.z * 0.4; }
    var dx = p.x + vx - x, dz = p.z + vz - z, u = Math.sqrt(dx * dx + dz * dz); if (u < 1.2) return;
    var ux = dx / u, uz = dz / u, yaw = Math.atan2(-dz, dx), adim = 0.75, n = Math.min(14, Math.floor((u - 0.6) / adim));
    for (var i = 1; i <= n; i++) {
      var s = i * adim;
      H.yer.ekle({ x: x + ux * s, y: 0.035, z: z + uz * s, rot: [0, yaw, 0], omur: 0.55 + i * 0.035, boy: 0.42, renk: 0xffffff, alfa: 0.8, solma: 0.5 });
    }
  }
  E.gol = function (d) {
    if (!E.hazir || !E.ayar.acik || !E.ayar.kutlama) return;
    var biz = !d || d.takim !== 'onlar';
    var L = sahaBoy() / 2, kx = biz ? L : -L, yon = biz ? 1 : -1;
    var ax = kx + yon * 0.6, ay = 1, az = 0, ky = kaleYuk();
    if (zaman - sonAg.t < 2.5 && Math.abs(sonAg.x) > L * 0.7) { ax = sonAg.x; ay = sonAg.y; az = sonAg.z; }
    if (biz) {
      if (!buyukMu('gol', 2.6)) return;
      sonGol.t = zaman; sonGol.kim = d && d.kim;
      agFlas(kx + yon * 0.7, az, 1);
      var ys = !!(d && d.yildiz) || yildizT > 0; // Yıldız Şutu golü: konfetinin yerini altın yıldız patlaması alır
      if (ys) {
        yildizT = 0;
        for (i = 0; i < adet(24); i++) { var ya = i / 24 * 6.28, yh = rnd(2.5, 4.5);
          H.yildiz.ekle({ x: kx + yon * 0.4, y: ky + rnd(-0.5, -0.1), z: az, vx: -yon * Math.abs(Math.cos(ya)) * yh * 0.25, vy: Math.sin(ya) * yh * 0.7 + 3.2, vz: Math.cos(ya) * yh, omur: rnd(1.6, 2.2), boy: rnd(0.18, 0.28), renk: sec([R.altin, R.altin, R.altinAcik]), yer: 4, surt: 1.6, bill: 1, donus: 5, solma: 0.35 }); }
        darbeHalka(kx - yon * 0.4, 1.1, az, 2.6, 0.45, 0xffd84a);   // 4,5 m'lik halka yakın planda ekranın çeyreğini sarıya boyuyordu
      }
      var n = adet(ys ? 25 : 110), i, ren = R.neseli;
      for (i = 0; i < n; i++) {
        var a = rnd(-1.2, 1.2), h = rnd(3, 7.5);
        // patlama kalenin içinden, üst direğin hizasından fışkırır: atlayan kalecinin ve direğin önünü kapatmaz
        H.kare.ekle({ x: kx + yon * 0.4, y: ky + rnd(-0.1, 0.4), z: az + rnd(-1.2, 1.2), vx: -yon * rnd(-0.4, 1.2), vy: h, vz: Math.sin(a) * rnd(1, 4.2), omur: rnd(2.2, 3.0), boy: rnd(0.12, 0.18), renk: sec(ren), yer: 6.5, surt: 1.4, donus: 9, solma: 0.3 });
      }
      for (i = 0; i < (ys ? 0 : adet(22)); i++) H.yildiz.ekle({ x: kx + yon * 0.4, y: ky + rnd(-0.1, 0.4), z: az + rnd(-1, 1), vx: -yon * rnd(-0.4, 1.1), vy: rnd(3.5, 7), vz: rnd(-3.5, 3.5), omur: rnd(2.2, 2.9), boy: rnd(0.22, 0.32), renk: sec([R.altin, R.turuncu, R.altin]), yer: 6, surt: 1.4, donus: 6, solma: 0.3 });
      balonUcur(adet(6));
      // kafa golü: atanın başının üstünde kısa, dönen altın yıldız tacı (uçan kafada biraz daha büyük)
      var tur = d && d.tur;
      if (!ys && (tur === 'kafa' || tur === 'ucanKafa')) {
        var kp = oyuncuBul(d.kim);
        if (kp) { var nt = tur === 'ucanKafa' ? 9 : 6;
          for (i = 0; i < adet(nt); i++) { var ta = i / nt * 6.28;
            H.yildiz.ekle({ x: kp.x + Math.cos(ta) * 0.5, y: 1.5, z: kp.z + Math.sin(ta) * 0.5, vx: Math.cos(ta) * 0.6, vy: 2.2, vz: Math.sin(ta) * 0.6, omur: 1.1, boy: tur === 'ucanKafa' ? 0.26 : 0.22, renk: sec([R.altin, R.altinAcik, R.turuncu]), yer: 2.2, surt: 1.5, bill: 1, donus: 6, solma: 0.4 }); }
          isikPatla(kp.x, 1.6, kp.z, 1.4, 0xffe27a, 0.35); }
      }
    } else { // rakip golü: küçük ve sakin
      agFlas(kx + yon * 0.7, az, 0.35);
      var rr = R.rakip[rakipTema()] || R.rakip.ayi;
      for (var j = 0; j < adet(18); j++) H.kare.ekle({ x: kx + yon * 0.4, y: ky + rnd(-0.1, 0.3), z: az + rnd(-1, 1), vx: -yon * rnd(0.3, 1.8), vy: rnd(2, 4), vz: rnd(-1.5, 1.5), omur: rnd(1.4, 1.9), boy: rnd(0.1, 0.14), renk: sec(rr), yer: 6, surt: 1.4, donus: 7 });
    }
  };
  function agFlas(x, z, guc) {
    agParla.position.set(x, kaleYuk() * 0.5, z); agParla.scale.set(kaleEn() * 1.1, kaleYuk() * 1.3, 1);
    agParla.userData.guc = guc; agT = 0.5; agParla.visible = true;
  }
  function balonUcur(n) {
    var B = balonlar.userData.b, L = sahaBoy() / 2;
    for (var i = 0; i < Math.min(n, 8); i++) {
      var b = B[i], yan = Math.random() < 0.5 ? -1 : 1;
      b.x = rnd(-L * 0.8, L * 0.8); b.z = yan * (sahaEn() / 2 + rnd(2, 3.5)); b.y = rnd(0.5, 1.5); b.v = rnd(1.4, 2.2); b.t = rnd(3.5, 4.5); b.f = Math.random() * 6;
      _c.set(R.balon[i % R.balon.length]); balonlar.instanceColor.setXYZ(i, _c.r, _c.g, _c.b);
    }
    balonlar.instanceColor.needsUpdate = true; balonlar.count = Math.min(n, 8); balonlar.visible = n > 0;
  }
  E.kurtaris = function (d) {
    if (!E.hazir || !E.ayar.acik) return;
    var p = oyuncuBul(d && d.kaleci) || topKonum(); if (!p) return;
    puf(p.x, p.z, adet(4), 0.38, null, 0.5);   // küçük, yarı saydam toz (büyük bulanık "kir lekesi" olmasın)
    if (d && d.takim === 'onlar') return;   // rakip kaleci kurtarınca yalnız toz: altın yıldız yalnız Bilbo'nun kurtarışına (sevinç bizim tarafta)
    // altın yıldızlar topun eldivene değdiği yerden kısa ve hızlı saçılır (kalecinin gövdesine yapışık küme gibi durmasın)
    var tp = topKonum() || p, ty = Math.max(0.5, Math.min(2.2, tp.y != null ? tp.y : 0.9));
    yildizCelenk(tp.x, ty, tp.z, adet(5), 2.3, [R.altin, R.altinAcik], 0.19, 0.24);
  };
  // ---------- yeni anlar: uçarak kurtarış, uçan kafa, kafa vuruşu, kalecinin topu tutması ----------
  function oyuncuObj(kim) {
    var O = window.OYUN; if (!O || !kim || typeof O.oyuncular !== 'function') return null;
    var L = O.oyuncular(); if (!L) return null;
    for (var i = 0; i < L.length; i++) if (L[i] && (L[i].kim === kim || L[i].id === kim)) return L[i];
    return null;
  }
  function konumAl(d) { // olay verisinden nokta: pos > oyuncu > top
    var p = d && (d.pos || (typeof d.x === 'number' ? d : null)); if (p && typeof p.x === 'number') return p;
    return (d && oyuncuBul(d.kim)) || topKonum();
  }
  function isikPatla(x, y, z, boy, renk, omur) { H.isik.ekle({ x: x, y: y, z: z, omur: omur || 0.22, boy: boy, renk: renk || 0xffffff, bill: 1, buyu: 0.9, solma: 0.7 }); }
  function yildizCelenk(x, y, z, n, hiz, renkler, boy, r0) { // r0: merkezden biraz dışarıda başla (topu kapatmasın)
    for (var i = 0; i < n; i++) { var a = i / n * 6.28 + rnd(-0.2, 0.2);
      r0 = r0 || 0; H.yildiz.ekle({ x: x + Math.cos(a) * r0, y: y, z: z + Math.sin(a) * r0, vx: Math.cos(a) * hiz, vy: rnd(0.8, 1.8), vz: Math.sin(a) * hiz, omur: rnd(0.55, 0.75), boy: boy || 0.17, renk: sec(renkler || [R.altin, R.altinAcik]), yer: 2.5, surt: 3, bill: 1, donus: 5, solma: 0.45 }); }
  }
  var dusus = [], kafaSon = -9, ucanSon = -9, ucan = { kim: null, t: 0, ox: 0, oz: 0 };
  E.ucarakKurtaris = function (d) {
    if (!E.hazir || !E.ayar.acik) return;
    var p = konumAl(d); if (!p) return;
    var y = Math.max(0.3, Math.min(2.2, p.y != null ? p.y : 0.8));
    // eldiven parlaması (kısa beyaz-sarı ışık) + küçük halka
    isikPatla(p.x, y, p.z, 0.5, 0xfff3b0, 0.2);
    darbeHalka(p.x, y, p.z, 0.75, 0.25, 0xffffff);
    // ileride yere düştüğü yerde çim ve toz fışkırması (oyuncunun o anki yerinde)
    dusus.push({ kim: d && d.kim, t: 0.26, x: p.x, z: p.z });
    if (dusus.length > 3) dusus.shift();
  };
  function dususGuncelle(dt) {
    for (var i = dusus.length - 1; i >= 0; i--) {
      var u = dusus[i]; u.t -= dt; if (u.t > 0) continue;
      var q = oyuncuBul(u.kim) || u; dusus.splice(i, 1);
      otParca(q.x, q.z, adet(7), 1.15); puf(q.x, q.z, adet(5), 0.55, 0xdcc89a, 0.55); darbeHalka(q.x, 0.06, q.z, 1.3, 0.3, 0xf3e6c4);
    }
  }
  E.kaleciTuttu = function (d) {
    if (!E.hazir || !E.ayar.acik) return;
    var p = topKonum() || konumAl(d); if (!p) return;
    isikPatla(p.x, Math.max(0.3, p.y), p.z, 0.6, 0xffffff, 0.18);
  };
  E.kafaVurus = function (d) {
    if (!E.hazir || !E.ayar.acik) return;
    if (zaman - kafaSon < 0.25) return; kafaSon = zaman;
    var p = konumAl(d); if (!p) return;
    var y = Math.max(0.6, p.y != null ? p.y : 1.2);
    yildizCelenk(p.x, y, p.z, adet(BIZ[d && d.kim] ? 5 : 3), 1.3, null, null, 0.18);
    // topun başa değdiği an: topun yanında kısa beyaz "pof" halkası (temas net okunsun; küçük, topu kapatmaz)
    var tp = topKonum();
    if (tp && BIZ[d && d.kim]) darbeHalka(tp.x, Math.max(0.6, tp.y), tp.z, 0.8, 0.22, 0xffffff);
  };
  // orta: topun havadaki yayı kısa, yumuşak bir izle okunur (yalnız bizim ortamızda; ayrı büyük efekt yok)
  E.orta = function (d) {
    if (!E.hazir || !E.ayar.acik || !d || d.takim === 'onlar') return;
    hizliT = Math.max(hizliT, 0.75);
  };
  E.ucanKafa = function (d) {
    if (!E.hazir || !E.ayar.acik) return;
    var p = konumAl(d); if (!p) return;
    var y = Math.max(0.4, p.y != null ? p.y : 0.8);
    ucanSon = zaman; kafaSon = zaman; // kafaVurus aynı anda gelirse ikinci kez patlatma
    yildizCelenk(p.x, y, p.z, adet(BIZ[d && d.kim] ? 6 : 3), 1.8, [R.altin, R.altinAcik, R.beyaz], 0.2, 0.18);
    isikPatla(p.x, y, p.z, 0.8, 0xfff1a8, 0.22);
    ucan.kim = d && d.kim; ucan.t = 0.42; // bir süre arkasında hız çizgileri
    var o = oyuncuObj(ucan.kim); if (o && o.pos) { ucan.ox = o.pos.x; ucan.oz = o.pos.z; }
    hizliT = Math.max(hizliT, 0.6);
  };
  var _cv = new T.Vector3(), _cv2 = new T.Vector3();
  function ucanGuncelle(dt, kam) {
    if (ucan.t <= 0) return; ucan.t -= dt;
    var o = oyuncuObj(ucan.kim); if (!o || !o.pos || !kam) { ucan.t = 0; return; }
    var vx = o.vel ? o.vel.x : (o.pos.x - ucan.ox) / dt, vz = o.vel ? o.vel.z : (o.pos.z - ucan.oz) / dt;
    ucan.ox = o.pos.x; ucan.oz = o.pos.z;
    var h = Math.sqrt(vx * vx + vz * vz); if (h < 1) { vx = 1; vz = 0; h = 1; }
    var ux = vx / h, uz = vz / h;
    // ekrandaki hareket yönü → çizgilerin açısı
    _cv.set(o.pos.x, 0.6, o.pos.z).project(kam); _cv2.set(o.pos.x + ux, 0.6, o.pos.z + uz).project(kam);
    var aci = Math.atan2(_cv2.y - _cv.y, (_cv2.x - _cv.x) * (kam.aspect || 1));
    if (Math.random() < dt * 40 * m()) {
      var yan = rnd(-0.35, 0.35), geri = rnd(0.4, 0.9);
      H.cizgi.ekle({ x: o.pos.x - ux * geri - uz * yan, y: rnd(0.35, 0.95), z: o.pos.z - uz * geri + ux * yan, vx: ux * 1.5, vz: uz * 1.5, omur: rnd(0.16, 0.24), boy: rnd(0.55, 0.85), renk: 0xffffff, alfa: 0.85, rot: [0, 0, aci], bill: 1, solma: 0.6, buyu: 0.01 });
    }
  }
  E.direk = function (d) {
    if (!E.hazir || !E.ayar.acik) return;
    var tp = topKonum(); direkCiz.userData.p = direkCiz.userData.p || new T.Vector3(); direkCiz.userData.p.set(d && d.x != null ? d.x : (tp ? tp.x : 0), d && d.y != null ? d.y : 1, d && d.z != null ? d.z : (tp ? tp.z : 0));
    direkT = 0.55; direkCiz.visible = true;
  };
  var kupaSahibi = 'feza';
  E.kupa = function (sonuc) {
    if (!E.hazir || !E.ayar.acik || !E.ayar.kutlama) return;
    kupaSahibi = sonuc && sonuc.kim || 'feza';
    buyukBitis = 0; buyukMu('kupa', 7); kupaT = 7; kupaYagT = 6;
  };
  E.ag = function (d) {
    if (!d) return;
    var yeni = zaman - sonAg.t > 0.6;
    sonAg.x = d.x; sonAg.y = d.y; sonAg.z = d.z; sonAg.t = zaman;
    // topun ağa değdiği yerde tek, kısa beyaz dalga (ağın "pof" diye esnediği okunsun); art arda sekmelerde tekrar etmez
    if (yeni && E.hazir && E.ayar.acik && !tekrarSahneAcik && typeof d.x === 'number') {
      var gg = Math.max(0.4, Math.min(1, d.guc || 0.7));
      darbeHalka(d.x, Math.max(0.3, d.y || 0.8), d.z || 0, 0.9 + 0.7 * gg, 0.32, 0xffffff);
    }
  };
  E.temizle = function () {
    if (!E.hazir) return;
    for (var k in H) H[k].temizle();
    pasAdayKim = null; pasAdayT = 0;
    hizliT = yildizT = agT = direkT = kupaT = kupaYagT = pasT = 0; pasBekle = null; buyukBitis = 0; dusus.length = 0; ucan.t = 0;
    balonlar.count = 0; balonlar.visible = false; agParla.visible = false; direkCiz.visible = false; pHalka.visible = false;
    darbe[0].visible = darbe[1].visible = false; darbe[0].userData.t = darbe[1].userData.t = 0;
    for (var i = 0; i < 3; i++) { H.yildiz.omur[i] = 0; _m.makeScale(0, 0, 0); H.yildiz.mesh.setMatrixAt(i, _m); }
    topVar = false; tekrarSahneAcik = tekrarYildiz = false; if (tekrarAcik) E.tekrar(false);
  };

  // oyuncuların ayak altı gölgesi: çizilen model konumundan (yumuşak, sade; havada küçülüp açılır)
  function ayakGolgeleri() {
    if (!ayakGolge) return;
    var L = (E.ayar.golge && window.OYUN && typeof OYUN.oyuncular === 'function') ? OYUN.oyuncular() : null, n = 0;
    if (L) for (var i = 0; i < L.length && n < 16; i++) {
      var p = L[i]; if (!p) continue;
      var g = p.k && p.k.grup, x, y, z;
      if (g) { if (!g.visible || (g.parent && g.parent.visible === false)) continue; x = g.position.x; y = g.position.y; z = g.position.z; if (g.parent && !g.parent.isScene) { g.getWorldPosition(_p); x = _p.x; y = _p.y; z = _p.z; } }
      else if (p.pos) { x = p.pos.x; y = p.pos.y; z = p.pos.z; } else continue;
      var b = (p.tip === 'baba' ? 1.15 : p.tip === 'piril' ? 0.8 : 0.92) / (1 + Math.max(0, y) * 0.9);
      _p.set(x, 0.02, z); _q.identity(); _s.set(b, 1, b * 0.85); _m.compose(_p, _q, _s); ayakGolge.setMatrixAt(n++, _m);
    }
    ayakGolge.count = n; ayakGolge.visible = n > 0;
    if (n) ayakGolge.instanceMatrix.needsUpdate = true;
  }
  // hızlı koşuda arkada kısa, silinen çim izi (çok hafif)
  var izSay = new Float32Array(16), izYan = new Uint8Array(16);
  function cimIzi(dt) {
    if (!E.ayar.cimIzi || !window.OYUN || typeof OYUN.oyuncular !== 'function') return;
    var L = OYUN.oyuncular(); if (!L || !L.length) return;
    for (var i = 0; i < L.length && i < 16; i++) {
      var p = L[i]; if (!p || !p.pos || !p.vel) continue;
      var vx = p.vel.x, vz = p.vel.z, h2 = vx * vx + vz * vz;
      if (h2 < 20 || p.pos.y > 0.15) { izSay[i] = 0; continue; }
      izSay[i] -= dt; if (izSay[i] > 0) continue;
      izSay[i] = 0.11; izYan[i] ^= 1;
      var h = Math.sqrt(h2), ux = vx / h, uz = vz / h, yan = izYan[i] ? 0.11 : -0.11;
      H.yer.ekle({ x: p.pos.x - ux * 0.25 - uz * yan, y: 0.03, z: p.pos.z - uz * 0.25 + ux * yan, rot: [0, Math.atan2(-uz, ux), 0], omur: 0.7, boy: 0.3, renk: 0x2f6a2a, alfa: 0.22 * m(), solma: 0.8 });
    }
  }

  // ---------- kare güncellemesi ----------
  var _a = new T.Vector3(), _b = new T.Vector3(), _yan = new T.Vector3(), _kb = new T.Vector3();
  function guncelle(dt) {
    if (!E.hazir) { if (!kur()) return; }
    if (!(dt > 0)) return; dt = Math.min(dt, 0.1);
    zaman += dt;
    var kam = kamera(), acik = E.ayar.acik;
    kok.visible = acik; if (!acik) return;
    var tp = topKonum(), oyunda = durum === 'oyun' || durum === 'altin' || durum === 'gol';

    // top hızı ve gölgesi
    if (tp) {
      if (topVar) { topHiz.set(tp.x - topOnce.x, tp.y - topOnce.y, tp.z - topOnce.z).multiplyScalar(1 / dt); topHizBoy = topHiz.length(); if (topHizBoy > 60) topHizBoy = 0; }
      topOnce.set(tp.x, tp.y, tp.z); topVar = true;
      var h = Math.max(0, tp.y - 0.22);
      golge.visible = E.ayar.golge && durum !== 'baslik';
      if (golge.visible) {
        var k = 1 / (1 + h * 0.35); var b = 0.62 * (0.55 + 0.45 * k);
        golge.position.set(tp.x, 0.015, tp.z); golge.scale.set(b, b, 1); golge.material.opacity = 0.48 * (0.25 + 0.75 * k);
      }
    } else golge.visible = false;
    ayakGolgeleri();

    // hız izi
    hizliT = Math.max(0, hizliT - dt); yildizT = Math.max(0, yildizT - dt);
    if (tekrarSahneAcik) { hizliT = 0.3; if (tekrarYildiz) yildizT = 0.3; } // tekrarda hızlı top yine iz bırakır
    izGuncelle(tp, kam, dt);

    // normal şut: topun arkasında seyrek, yumuşak krem ışıltılar (kısa; topu kapatmaz)
    if (sutIsikT > 0) {
      sutIsikT -= dt;
      if (tp && topHizBoy > 6 && !tekrarSahneAcik && Math.random() < dt * 30 * m())
        H.isik.ekle({ x: tp.x + rnd(-0.1, 0.1), y: tp.y + rnd(-0.08, 0.12), z: tp.z + rnd(-0.1, 0.1), vy: rnd(0.2, 0.6), omur: rnd(0.25, 0.35), boy: rnd(0.12, 0.18), renk: sec([0xfff4c4, 0xffe27a]), bill: 1, solma: 0.7 });
    }
    // Yıldız Şutu: altın yıldız izi + topun etrafında dönen 3 yıldız
    var Y = H.yildiz;
    if (yildizT > 0 && tp) {
      if (Math.random() < dt * 40 * m()) Y.ekle({ x: tp.x + rnd(-0.12, 0.12), y: tp.y + rnd(-0.12, 0.12), z: tp.z + rnd(-0.12, 0.12), vy: rnd(0, 0.5), omur: rnd(0.4, 0.6), boy: rnd(0.14, 0.22), renk: sec([R.altin, R.altinAcik]), bill: 1, donus: 6, solma: 0.7 });
      for (var s = 0; s < 3; s++) {
        var aci = zaman * 9 + s * 2.094, yr = 0.45, kk = Math.min(1, yildizT * 3);
        _p.set(tp.x + Math.cos(aci) * yr, tp.y + Math.sin(aci * 0.5 + s) * 0.15, tp.z + Math.sin(aci) * yr);
        if (kam) { _q.copy(kam.quaternion); _q2.setFromAxisAngle(_zEks, aci); _q.multiply(_q2); } else _q.identity();
        var bb = 0.26 * kk; _s.set(bb, bb, bb); _m.compose(_p, _q, _s); Y.mesh.setMatrixAt(s, _m); Y.alfa[s] = 1;
        _c.set(R.altin); Y.mesh.instanceColor.setXYZ(s, _c.r, _c.g, _c.b);
      }
      Y.mesh.instanceColor.needsUpdate = true;
    } else { for (s = 0; s < 3; s++) { _m.makeScale(0, 0, 0); Y.mesh.setMatrixAt(s, _m); Y.alfa[s] = 0; } }

    // vuruş darbe halkaları
    for (var i = 0; i < 2; i++) {
      var d = darbe[i]; if (!d.visible) continue;
      d.userData.t -= dt; if (d.userData.t <= 0) { d.visible = false; continue; }
      var g = 1 - d.userData.t / d.userData.max, sc = d.userData.boy * (0.35 + 0.9 * g);
      d.scale.set(sc, sc, sc); d.material.opacity = 0.9 * (1 - g);
      if (kam) d.quaternion.copy(kam.quaternion);
    }

    // kontrol edilen oyuncu
    var kim = ((durum === 'oyun' || durum === 'altin') && E.ayar.kontrol) ? kontrolKim() : null, kp = kim ? oyuncuBul(kim) : null;
    if (kp) {
      kHalka.visible = true; kYildiz.visible = !!E.ayar.basYildiz;
      var nab = 1 + Math.sin(zaman * 4) * 0.05;
      kHalka.position.set(kp.x, 0.025, kp.z); kHalka.scale.set(1.35 * nab, 1.35 * nab, 1);
      kYildiz.position.set(kp.x, 1.72 + Math.abs(Math.sin(zaman * 3.2)) * 0.14, kp.z);
      if (kam) { kYildiz.quaternion.copy(kam.quaternion); }
    } else kHalka.visible = kYildiz.visible = false;

    // pas hedefi
    if (pasBekle) { pasBekle.t -= dt; if (pasBekle.t <= 0) { var ph = window.OYUN && OYUN.top && OYUN.top.pasHedef;
      pasHedefKim = pasBekle.hedef || (ph && ph.kim && ph.takim === 0 ? ph.kim : null) || pasTahmin(pasBekle.kim, tp); pasBekle = null; if (pasHedefKim) pasT = 0.8; } }
    if (pasT > 0) {
      pasT -= dt; var pp = oyuncuBul(pasHedefKim);
      if (pp && pasT > 0) { pHalka.material.color.setHex(0xffffff); pHalka.visible = true; var gg = 1 - pasT / 0.8; pHalka.position.set(pp.x, 0.03, pp.z); var ps = 1.5 - 0.3 * gg; pHalka.scale.set(ps, ps, 1); pHalka.material.opacity = 0.85 * Math.min(1, pasT * 4); }
      else pHalka.visible = false;
    } else if (kim && window.OYUN && OYUN.sahip === kim && OYUN.pasSecenegi) {
      // Pas düğmesinin mavisi, baskı altındaki oyuncuya oyun alanında bir çıkış gösterir.
      pasAdayT -= dt;
      if (pasAdayT <= 0) { pasAdayT = 0.16; pasAdayKim = OYUN.pasSecenegi(); }
      var bos = pasAdayKim && oyuncuBul(pasAdayKim);
      pHalka.visible = !!bos;
      if (bos) {
        pHalka.position.set(bos.x, 0.035, bos.z);
        pHalka.scale.set(1.62, 1.62, 1);
        pHalka.material.color.setHex(0x8bdfff);
        pHalka.material.opacity = 0.65 + 0.12 * Math.sin(zaman * 4);
      }
    } else {
      pasAdayKim = null; pasAdayT = 0; pHalka.visible = false;
    }

    // ağ parlaması
    if (agT > 0) { agT -= dt; var ga = Math.max(0, agT / 0.5); agParla.material.opacity = ga * ga * 0.9 * (agParla.userData.guc || 1); if (agT <= 0) agParla.visible = false; }

    // direk titremesi
    if (direkT > 0) {
      direkT -= dt; var dk = Math.max(0, direkT / 0.55), sal = Math.sin(zaman * 50) * 0.12 * dk;
      if (kam) direkCiz.quaternion.copy(kam.quaternion);
      direkCiz.position.copy(direkCiz.userData.p); direkCiz.translateX(sal);
      var dsc = 1 + 0.15 * Math.sin(zaman * 35); direkCiz.scale.set(dsc, 1, 1);
      direkCiz.material.opacity = Math.min(1, dk * 1.6);
      if (direkT <= 0) direkCiz.visible = false;
    }

    // balonlar
    if (balonlar.count) {
      var B = balonlar.userData.b, hep = 0;
      for (i = 0; i < balonlar.count; i++) {
        var bl = B[i]; bl.t -= dt; if (bl.t <= 0) { _m.makeScale(0, 0, 0); balonlar.setMatrixAt(i, _m); continue; }
        hep++; bl.y += bl.v * dt; var bs = Math.min(1, bl.t * 1.5);
        _p.set(bl.x + Math.sin(zaman * 1.3 + bl.f) * 0.3, bl.y, bl.z); _q.setFromAxisAngle(_zEks, Math.sin(zaman * 1.6 + bl.f) * 0.15); _s.set(bs, bs, bs);
        _m.compose(_p, _q, _s); balonlar.setMatrixAt(i, _m);
      }
      balonlar.instanceMatrix.needsUpdate = true; if (!hep) { balonlar.count = 0; balonlar.visible = false; }
    }

    // kupa: yavaş yağan altın yıldızlar + kupanın etrafında dönen ışıltı
    if (kupaT > 0) {
      kupaT -= dt; kupaYagT -= dt;
      var merkez = oyuncuBul(kupaSahibi) || tp || _kb.set(0, 0, 0);
      if (kupaYagT > 0) {
        kupaSpawn += dt * 7 * m();
        while (kupaSpawn >= 1) { kupaSpawn -= 1; H.yildiz.ekle({ x: merkez.x + rnd(-5, 5), y: rnd(4.5, 6), z: merkez.z + rnd(-3.5, 3.5), vy: -rnd(0.9, 1.4), omur: 4.2, boy: rnd(0.18, 0.26), renk: sec([R.altin, R.altinAcik]), bill: 1, donus: 2, sal: 0.25, solma: 0.25 }); }
      }
      if (Math.random() < dt * 22 * m()) {
        var ka = zaman * 3.2 + (Math.random() < 0.5 ? 0 : 3.14), kr = 0.55;
        H.isik.ekle({ x: merkez.x + Math.cos(ka) * kr, y: 2.0 + Math.sin(zaman * 2) * 0.1, z: merkez.z + Math.sin(ka) * kr, vy: 0.15, omur: 0.6, boy: 0.2, renk: 0xffcf3a, bill: 1, solma: 0.9 });
      }
    }

    if (durum === 'oyun' || durum === 'altin') cimIzi(dt);
    if (dusus.length) dususGuncelle(dt);
    if (ucan.t > 0) ucanGuncelle(dt, kam);
    // tema parçacıkları (çok az, arka planda)
    if (E.ayar.tema && (oyunda || durum === 'tanitim' || durum === 'baslik' || durum === 'bitti')) temaGuncelle(dt, kam);

    for (var key in H) H[key].guncelle(dt, kam, zaman);
    // ayrılmış yıldız yuvaları
    H.yildiz.mesh.instanceMatrix.needsUpdate = true;
    if (yildizT > 0) H.yildiz.mesh.count = Math.max(H.yildiz.mesh.count, 3), H.yildiz.mesh.visible = true;
  }

  function izGuncelle(tp, kam, dt) {
    var goster = E.ayar.iz && tp && (yildizT > 0 || (hizliT > 0 && topHizBoy > 7));
    if (!tp) { iz.visible = false; return; }
    // geçmişi kaydır
    // ağır çekimde de iz aynı uzunlukta kalsın: top 9 cm'den az ilerlediyse yalnız baş noktayı taşı (yoksa iz kısa, kalın bir kutu gibi görünüyordu)
    var dx0 = tp.x - izGecmis[1].x, dy0 = tp.y - izGecmis[1].y, dz0 = tp.z - izGecmis[1].z;
    if (izSifirla || dx0 * dx0 + dy0 * dy0 + dz0 * dz0 > 0.0081) for (var i = IZN - 1; i > 0; i--) izGecmis[i].copy(izGecmis[i - 1]);
    izGecmis[0].set(tp.x, tp.y, tp.z);
    if (izSifirla || izGecmis[0].distanceToSquared(izGecmis[1]) > 9) { // tekrar başı / top ışınlandı: izi baştan başlat
      izSifirla = false; for (i = 1; i < IZN; i++) izGecmis[i].copy(izGecmis[0]);
    }
    if (!goster) { if (iz.visible) { iz.userData.son = (iz.userData.son || 0.2) - dt; if (iz.userData.son <= 0) iz.visible = false; } if (!iz.visible) { for (i = 1; i < IZN; i++) izGecmis[i].copy(izGecmis[0]); return; } }
    else { iz.visible = true; iz.userData.son = 0.15; }
    // normal şut izi: güçlü şutta biraz daha uzun ve belirgin (açık çimde de seçilsin), topun kendisinden daha ince kalır
    var gold = yildizT > 0, guclu = sutGucIz > 0.75, gen = gold ? 0.27 : (guclu ? 0.25 : 0.22), nUz = gold ? IZN : (guclu ? 18 : 15);
    iz.material.color.setHex(gold ? 0xffc93a : 0xfff4c4);   // normal şut: yumuşak krem-sarı iz (beyazdan daha sıcak, neşeli)
    var kpos = kam ? kam.position : _kb.set(0, 20, 20), sonuk = goster ? 1 : Math.max(0, iz.userData.son / 0.15);
    for (i = 0; i < IZN; i++) {
      var p = izGecmis[i], q = izGecmis[Math.min(IZN - 1, i + 1)], o = izGecmis[Math.max(0, i - 1)];
      _a.subVectors(o, q); if (_a.lengthSq() < 1e-6) _a.set(1, 0, 0);
      _b.subVectors(kpos, p); _yan.crossVectors(_a, _b).normalize();
      var k = Math.max(0, 1 - i / (nUz - 1)), w = gen * (0.2 + 0.8 * k);
      izPoz[i * 6] = p.x + _yan.x * w; izPoz[i * 6 + 1] = p.y + _yan.y * w; izPoz[i * 6 + 2] = p.z + _yan.z * w;
      izPoz[i * 6 + 3] = p.x - _yan.x * w; izPoz[i * 6 + 4] = p.y - _yan.y * w; izPoz[i * 6 + 5] = p.z - _yan.z * w;
      izAlfa[i * 2] = izAlfa[i * 2 + 1] = (gold ? 0.85 : 0.72) * k * k * sonuk;
    }
    izGeo.attributes.position.needsUpdate = true; izGeo.attributes.aAlfa.needsUpdate = true;
  }

  function pasTahmin(kimden, tp) {
    if (!tp || topHizBoy < 1) return null;
    var adlar = ['feza', 'piril', 'bilbo', 'baba', 'hala'], en = null, enP = -1;
    _a.set(topHiz.x, 0, topHiz.z).normalize();
    for (var i = 0; i < adlar.length; i++) {
      if (adlar[i] === kimden) continue; var p = oyuncuBul(adlar[i]); if (!p) continue;
      _b.set(p.x - tp.x, 0, p.z - tp.z); var u = _b.length(); if (u < 0.5) continue;
      var c = _b.dot(_a) / u; var puan = c - u * 0.01; if (c > 0.8 && puan > enP) { enP = puan; en = adlar[i]; }
    }
    return en;
  }

  function temaGuncelle(dt, kam) {
    var tema = rakipTema(), L = sahaBoy() / 2, sinir = Math.round(14 * m());
    var hepsi = tema === 'ayi' ? H.kare.canliTema || 0 : H.puf.canliTema || 0;
    temaBirikim += dt * 1.6 * m();
    if (temaBirikim < 1) return; temaBirikim -= 1;
    var cx = kam ? kam.position.x * 0.6 : 0;
    var x = cx + rnd(-L * 0.9, L * 0.9), z = rnd(-9, 9), sayac = E._temaSay || (E._temaSay = { n: 0, t: 0 });
    // canlı sayısını kabaca sınırla
    if (zaman - sayac.t > 7) { sayac.n = 0; sayac.t = zaman; }
    if (sayac.n >= sinir) return; sayac.n++;
    if (tema === 'penguen') H.puf.ekle({ x: x, y: rnd(5, 7), z: z, vx: rnd(-0.2, 0.2), vy: -rnd(0.5, 0.8), omur: 7, boy: rnd(0.15, 0.2), renk: 0xffffff, bill: 1, sal: 0.35, solma: 0.2 });
    else if (tema === 'tavsan') H.puf.ekle({ x: x, y: rnd(0.4, 1.5), z: z, vx: rnd(0.2, 0.5), vy: rnd(0.15, 0.3), omur: 7, boy: rnd(0.1, 0.14), renk: 0xfffbea, bill: 1, sal: 0.4, solma: 0.3 });
    else H.kare.ekle({ x: x, y: rnd(4, 6), z: z, vx: rnd(0.2, 0.6), vy: -rnd(0.4, 0.7), omur: 8, boy: rnd(0.14, 0.2), renk: sec([0xe0882c, 0xc9a13a, 0x8fbf4a, 0xd46a2a]), sal: 0.5, donus: 2.5, solma: 0.2 });
  }

  // ---------- olaylar ----------
  function dinle() {
    var O = window.OLAY; if (!O || !O.on) return false;
    function g(f) { return function (d) { try { f(d); } catch (e) { E.sonHata = String(e && e.message || e); } }; }
    O.on('durum', g(function (d) {
      durum = typeof d === 'string' ? d : (d && (d.d || d.durum || d.ad)) || durum;
      if (durum === 'baslik' || durum === 'tanitim') E.temizle();
      if (durum === 'tekrar') E.tekrar(true); else if (tekrarAcik && durum !== 'gol') E.tekrar(false);
    }));
    O.on('vurus', g(E.vurus));
    O.on('yildizSutu', g(function (d) { if (E.hazir) { E.toplanma(d); E.yildizIzi(); } }));
    O.on('tekrar', g(function (d) {
      var t = typeof d === 'string' ? d : (d && (d.tur || d.d)), ac = d && d.aktif != null ? !!d.aktif : (t !== 'bitir' && t !== false);
      E.tekrarSahne(ac, !!(d && d.yildiz)); E.tekrar(ac);
    }));
    O.on('golTekrar', g(function (d) { var ac = !!(d && d.acik); E.tekrarSahne(ac, !!(d && d.yildiz)); E.tekrar(ac); }));
    O.on('topKap', g(E.topKap));
    O.on('topAl', g(E.topAl));
    // maçın ilk karesinde (ve rakip/tema değişince) gölgelendiricileri önceden derle → ilk gol/şut anında takılma yok
    O.on('durum', g(function (d) { var dd = typeof d === 'string' ? d : (d && (d.d || d.durum || d.ad)); if (dd === 'oyun' || dd === 'tanitim') E.isit(dd + '_' + rakipTema()); }));
    O.on('gol', g(E.gol));
    O.on('ag', g(E.ag));
    O.on('kurtaris', g(E.kurtaris));
    O.on('ucarakKurtaris', g(E.ucarakKurtaris));
    O.on('kaleciTuttu', g(E.kaleciTuttu));
    O.on('kafaVurus', g(E.kafaVurus));
    O.on('ucanKafa', g(E.ucanKafa));
    O.on('orta', g(E.orta));
    O.on('direk', g(E.direk));
    O.on('kupa', g(E.kupa));
    return true;
  }

  // ölçüm: E.olc() → çizim çağrısı ve canlı parçacık sayısı
  E.olc = function () {
    var r = window.SAHNE && (SAHNE.renderer || SAHNE.r || SAHNE.cizici);
    var o = { canli: {} }; for (var k in H) o.canli[k] = H[k].canli;
    if (r && r.info) o.cizim = r.info.render.calls;
    var c = 0; if (kok) kok.traverse(function (x) { if ((x.isMesh || x.isLine) && x.visible) c++; }); o.efektCizim = c;
    return o;
  };
  E._durum = function () { return durum; };
  E.guncelle = guncelle;

  var sistem = {
    baslat: function () { dinle() || (E._dinlemeYok = true); kur(); },
    guncelle: function (dt) { guncelle(dt); },
    sifirla: function () { E.temizle(); }
  };
  if (window.FUTBOL && typeof FUTBOL.sistem === 'function') FUTBOL.sistem('efekt', sistem);
  else E.sistem = sistem; // deneme sayfası elle çağırır
})();
