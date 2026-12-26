/* Efektler: top görünüşü, gölgeler, işaret halkaları, şut izi, yıldız şutu, toz, konfeti. Sahibi: efekt ajanı.
   Yalnız olay dinler (PLAN §5.9). Bütün parçacıklar örneklenmiş dörtgenlerdir; biçimler gölgelendiricide mürekkep çizgisiyle hesaplanır, her boyda keskindir.
   Havuz sabittir, oyun sırasında nesne üretmez. Çizim: yer 1 · parçacık 1 · üst işaret 1 · kapalı top halkası 1 · kurdele 1 · top 2 = en çok 7.
   Dışarıya: EFEKT.buyuk(ad, sn) → bool (büyük efekt kilidi) · EFEKT.topYap(tur?) → yeni top (THREE.Group) · EFEKT.lekeYap(r) → yer gölgesi ağı · EFEKT.topSec(ad) · EFEKT.golgeEk (dizi: {x,y,z,r} ya da {grup,r}; oyun dışı karakterlerin gölgesi)
             EFEKT.konfeti(sn, renkler) · EFEKT.yildizlar(x,y,z,n) · EFEKT.toz(x,y,z,n,boy) · EFEKT.temizle() · EFEKT.ayar */
(function () {
  'use strict';
  const PI = Math.PI, IKI = PI * 2, ALAN = 16, EN_COK = 340;
  const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const C = { beyaz: hex('#ffffff'), krem: hex('#fff6d8'), sari: hex('#ffd83a'), turuncu: hex('#ff8a1e'), kiremit: hex('#e2590e'), mavi: hex('#3fb4ff'), acikMavi: hex('#bdeaff'), lacivert: hex('#1d2f63'), pembe: hex('#ff6fa8'), yesil: hex('#6fcf4d'), koyuYesil: hex('#3f9a3c'), mor: hex('#a86bff'), golge: hex('#43208a'), kirmizi: hex('#f0485a'), turkuaz: hex('#22c5bf'), toprak: hex('#e9dcb4'), tozKoyu: hex('#b9b878'), kar: hex('#ffffff'), karKoyu: hex('#b4cdf4') };
  const BIZIM = [C.turuncu, C.sari, C.mavi, C.pembe, C.beyaz, C.yesil, C.turuncu], ONLAR = { ayi: [C.turkuaz, C.krem], penguen: [C.kirmizi, C.beyaz], tavsan: [C.pembe, C.beyaz] };
  const koyuB = new Map(), koyu = c => { let k = koyuB.get(c); if (!k) koyuB.set(c, k = [c[0] * .88, c[1] * .68, c[2] * .76 + .06]); return k; }; koyuB.set(C.beyaz, hex('#ffe08a')); koyuB.set(C.sari, hex('#ffa51f')); koyuB.set(C.krem, hex('#ffd76a'));
  const YILDIZ = 0, PIRIL = 1, KALP = 2, KAGIT = 3, HALKA = 4, PATLAMA = 5, CIZGI = 9, PUF = 11, KIRIK = 13, YAPRAK = 15, GOLGE = 20, BENIM = 21, NOKTALI = 22, OK = 23, SARMAL = 24, DISK = 25;
  const SERBEST = 0, BUYUR = 1, KABAR = 2, EKRAN = 3, YORUNGE = 4;

  const E = window.EFEKT = { ayar: { acik: true, miktar: 1, golge: true, iz: true, kontrol: true }, hazir: false, golgeEk: [], topAdi: 'yildiz', olcum: {} };

  /* ---------- parçacık çizimi ---------- */
  const TEPE = `
  in vec2 kose; in vec4 iA,iB,iC,iD; out vec2 vQ; out float vY; flat out vec4 fB,fC,fD; flat out vec2 fI;
  void main(){
    float tip=iB.z, w=iD.w; vec2 y=iB.xy+w*(tip<.5||tip==2.?1.8:tip==1.?4.2:1.7)+.015; vQ=kose*y;
    float s=sin(iA.w), c=cos(iA.w); vec2 d=vec2(c*vQ.x-s*vQ.y, s*vQ.x+c*vQ.y);
  #ifdef YER
    gl_Position=projectionMatrix*viewMatrix*vec4(iA.x+d.x,iA.y,iA.z-d.y,1.); vY=1.;
  #else
    vY=iA.y+d.x*viewMatrix[1][0]+d.y*viewMatrix[1][1];
    vec4 m=tip>=99.5?vec4(iA.xyz,1.):viewMatrix*vec4(iA.xyz,1.); gl_Position=projectionMatrix*vec4(m.xy+d,m.z,1.);
    vec4 q=projectionMatrix*vec4(m.xy,min(m.z+YAKIN,-.3),1.); gl_Position.z=q.z/q.w*gl_Position.w;       // derinlikte biraz öne: yere ve ayağa gömülmez
  #endif
    fB=iB; if(tip>=99.5) fB.z-=100.; fC=iC; fD=iD; fI=vec2(c*-.55+s*.83, s*.55+c*.83);
  }`;
  const BOYA = `
  precision highp float; out vec4 cikis; in vec2 vQ; in float vY; flat in vec4 fB,fC,fD; flat in vec2 fI;
  const vec3 MU=vec3(43.,21.,64.)/255.; float uPx;
  float k(float d){ return clamp(.5-d/uPx,0.,1.); }
  float hs(float n){ return fract(sin(n*91.7)*437.58); }
  float yildiz(vec2 p,float r,float rf){ const vec2 a=vec2(.809017,-.587785),b=vec2(-.809017,-.587785); p.x=abs(p.x); p-=2.*max(dot(a,p),0.)*a; p-=2.*max(dot(b,p),0.)*b; p.x=abs(p.x); p.y-=r;
    vec2 ba=rf*vec2(-a.y,a.x)-vec2(0.,1.); float h=clamp(dot(p,ba)/dot(ba,ba),0.,r); return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y); }
  float kalp(vec2 p){ p.x=abs(p.x); if(p.y+p.x>1.) return length(p-vec2(.25,.75))-.35355; vec2 e=p-vec2(0.,1.),f=p-.5*max(p.x+p.y,0.); return sqrt(min(dot(e,e),dot(f,f)))*sign(p.x-p.y); }
  float sm(float a,float b,float r){ float h=max(r-abs(a-b),0.)/r; return min(a,b)-h*h*r*.25; }
  float puf(vec2 q,float R,float s){ float d=length(q)-R*.56; for(int i=0;i<6;i++){ float f=float(i),a=f*1.0472+s*1.7; d=sm(d,length(q-vec2(cos(a),sin(a))*R*.56)-R*(.30+.14*hs(f+s)),R*.05); } return d; }
  float ucgen(vec2 p,float r){ const float q=1.7320508; p.x=abs(p.x)-r; p.y=p.y+r/q; if(p.x+q*p.y>0.) p=vec2(p.x-q*p.y,-q*p.x-p.y)*.5; p.x-=clamp(p.x,-2.*r,0.); return -length(p)*sign(p.y); }
  void main(){
  #ifdef ARKA
    if(vY<.02) discard;                                                                               // zemin topu örtmüş sayılmasın
  #endif
    uPx=max(length(vec2(dFdx(vQ.x),dFdy(vQ.x))),length(vec2(dFdx(vQ.y),dFdy(vQ.y))))+1e-5;
    vec2 q=vQ, h=fB.xy; float tip=fB.z, prm=fB.w, w=fD.w, d=1., al=fC.a, del=1.; vec3 c=fC.rgb;
    if(tip<.5){ float r=h.x*.86,t=h.x*.14; d=yildiz(q,r,.56)-t; float g=yildiz(q+fI*h.x*.17,r,.56)-t; c=mix(fD.rgb,c,k(g)); c=mix(c,vec3(1.),k(length((q-fI*h.x*.36))-h.x*.12)*.95); }
    else if(tip<1.5){ vec2 p=abs(q); if(p.x>p.y) p=p.yx; float r=h.x; vec2 a=vec2(0.,r), b=vec2(.235*r), e=normalize(b-a); d=dot(p-a,vec2(-e.y,e.x)); c=mix(fD.rgb,c,step(0.,dot(q,fI))); }
    else if(tip<2.5){ float s=h.x*1.62; d=kalp(q/s+vec2(0.,.56))*s; float g=kalp((q+fI*h.x*.2)/s+vec2(0.,.56))*s; c=mix(fD.rgb,c,k(g)); c=mix(c,vec3(1.),k(length((q-vec2(-.42,.36)*h.x))-h.x*.15)); }
    else if(tip<3.5){ // konfeti: kıvrık şerit, yuvarlak pul ya da kâğıt
      if(prm>2.){ float y=clamp(q.y/h.y,-1.,1.), e=q.x-sin(y*4.2+prm)*h.x*.62; d=max(abs(e)*.62-h.x*.26,abs(q.y)-h.y); c=mix(fD.rgb,c,step(0.,cos(y*4.2+prm))); }
      else if(prm>1.){ d=(length(q/h)-1.)*min(h.x,h.y); } else { vec2 e=abs(q)-h; d=length(max(e,0.))+min(max(e.x,e.y),0.); } }
    else if(tip<4.5){ float l=length(q),R=h.x-prm; d=abs(l-R)-prm; c=mix(c,fD.rgb,k(R+prm*.25-l)); }
    else if(tip<5.5){ // çizgi roman patlaması; prm ortadan açılan delik
      float a=atan(q.y,q.x)/6.28318*11., i=floor(a), f=abs(fract(a)-.5)*2.; i=mod(i+11.,11.); float R=mix(.80+.20*hs(i+3.),.60,smoothstep(.02,.98,f)), l=length(q/h); d=(l-R)*h.x*.9; del=k((prm*1.04-l*mix(1.,1.14,f))*h.x);
      c=mix(c,fD.rgb,k((l-R*.76)*h.x)); c=mix(c,vec3(1.),k((l-R*.50)*h.x)); }
    else if(tip<9.5){ float u=clamp(q.y/h.y*.5+.5,0.,1.), R=h.x*sqrt(max(4.*u*(1.-u),0.))*mix(.5,1.,u); d=max(abs(q.x)-R,abs(q.y)-h.y)*.9; }
    else if(tip<11.5){ // pofuduk toz; tam kısmı tohum, kesri dağılma
      float s=floor(prm), e=fract(prm), R=h.x; d=puf(q,R,s); c=mix(fD.rgb,c,k(puf(q-fI*R*.20,R*.93,s))); c=mix(c,vec3(1.),k(puf(q-fI*R*.44,R*.60,s+2.))*.55); del=1.-smoothstep(.35,.98,e); }
    else if(tip<13.5){ d=-9.; for(int i=0;i<5;i++){ float f=float(i),a=f*1.2566+hs(f+prm)*.7; d=max(d,dot(q,vec2(cos(a),sin(a)))-h.x*(.52+.42*hs(f*3.+prm))); } c=mix(fD.rgb,c,step(0.,dot(q,vec2(.45,.89))-h.x*.10*sin(prm))); }
    else if(tip<15.5){ float y=q.y/h.y, R=h.x*(1.-y*y)*(1.+.3*y); d=max(abs(q.x)-R,abs(q.y)-h.y)*.8; c=mix(fD.rgb,c,step(0.,q.x)); }
    else if(tip<20.5){ float l=length(q/h); float A=(1.-smoothstep(prm,1.,l))*al; cikis=vec4(c*A,A); return; }                                              // gölge: kenarı az yumuşak mor leke
    else if(tip<21.5){ // kontrol halkası: dolgun turuncu halka + baktığı yönde ok ucu (q.y ileri)
      float R=h.x*.72,l=length(q); d=abs(l-R)-h.x*.085; float o=ucgen(vec2(q.x,q.y-h.x*.90),h.x*.17)-h.x*.03; c=mix(c,fD.rgb,k(R+h.x*.02-l)*step(0.,d+h.x*.17)*step(0.,o)); d=min(d,o); float ic=(1.-k(d-w))*k(l-R)*.20; float A=k(d-w); vec3 r=mix(MU,c,k(d));
      cikis=vec4(r*A+fC.rgb*ic,A+ic)*al; return; }
    else if(tip<22.5){ // pas halkası: yuvarlak noktalar
      float n=10., a=atan(q.y,q.x), m=6.28318/n, b=(fract(a/m)-.5)*m, l=length(q), R=h.x*.80; d=length(vec2(l*cos(b)-R,l*sin(b)))-h.x*.135; c=mix(fD.rgb,c,k(length(vec2(l*cos(b)-R,l*sin(b))+fI*h.x*.04)-h.x*.10)); }
    else if(tip<23.5){ // baş üstü ok (aşağı bakar)
      vec2 p=vec2(q.x,-q.y); d=ucgen(p,h.x*.62)-h.x*.24; c=mix(fD.rgb,c,k(ucgen(p-vec2(-.05,-.10)*h.x,h.x*.56)-h.x*.18)); c=mix(c,vec3(1.),k(length((q-vec2(-.42,.42)*h.x)*vec2(.6,1.))-h.x*.11)); }
    else if(tip<24.5){ // çalım sarmalı: içten dışa kalınlaşan üç kollu toz çizgisi
      float l=length(q)/h.x, a=atan(q.y,q.x), f=abs(fract((a+l*4.6)/6.28318*3.)-.5)*2.; d=((1.-f)*l*1.05-.34*l*(1.-l)*2.6)*h.x; d=max(d,(l-.97)*h.x); d=max(d,(.22-l)*h.x); del=k((prm-l)*h.x); }
    else { d=length(q)-h.x; }
    float ic=k(d), dis=w>0.?k(d-w):ic; vec3 mu=tip>10.5&&tip<11.5?mix(MU,fD.rgb*.62,.55):tip>2.5&&tip<3.5?mix(MU,c*.42,.55):tip>23.5?mix(MU,c*.6,.5):MU;
    float A=dis*al*del; if(A<.004) discard; cikis=vec4(mix(mu,c,ic)*A,A);
  }`;
  function malzeme(o) {
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: TEPE, fragmentShader: BOYA, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, defines: o.yer ? { YER: 1 } : Object.assign({ YAKIN: (o.yakin || 0).toFixed(2) }, o.arka ? { ARKA: 1 } : {}) });
    if (o.yer) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; } if (o.ust) m.depthTest = false; if (o.arka) m.depthFunc = THREE.GreaterDepth; m.toneMapped = false; return m;
  }
  function agYap(n, ad, sira, o) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('kose', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const veri = new Float32Array(n * ALAN), t = new THREE.InstancedInterleavedBuffer(veri, ALAN, 1); t.setUsage(THREE.DynamicDrawUsage);
    ['iA', 'iB', 'iC', 'iD'].forEach((a, i) => g.setAttribute(a, new THREE.InterleavedBufferAttribute(t, 4, i * 4))); g.instanceCount = 0;
    const m = new THREE.Mesh(g, malzeme(o)); m.frustumCulled = false; m.renderOrder = sira; m.name = 'efekt_' + ad; m.visible = false; return { ag: m, veri, t, n, o: 0, aralik: { start: 0, count: 0 } };
  }
  function yaz(b, x, y, z, don, hx, hy, tip, p, c, a, d, kon) { let o = b.o; if (o >= b.n * ALAN) return; const v = b.veri; v[o] = x; v[o + 1] = y; v[o + 2] = z; v[o + 3] = don; v[o + 4] = hx; v[o + 5] = hy; v[o + 6] = tip; v[o + 7] = p; v[o + 8] = c[0]; v[o + 9] = c[1]; v[o + 10] = c[2]; v[o + 11] = a; v[o + 12] = d[0]; v[o + 13] = d[1]; v[o + 14] = d[2]; v[o + 15] = kon; b.o = o + ALAN; }
  function yolla(b) { const o = b.o; b.o = 0; b.ag.geometry.instanceCount = o / ALAN; b.ag.visible = o > 0; if (o) { b.aralik.count = o; b.t.updateRanges.length = 0; b.t.updateRanges.push(b.aralik); b.t.needsUpdate = true; } }

  /* ---------- top ---------- */
  const uTop = { uTur: { value: 0 }, uAltin: { value: 0 } }, TURLER = { yildiz: 0, bal: 1 /* çilek topu; adı eski kayıtlar bozulmasın diye değişmedi */, kartopu: 2, havuc: 3, gokkusagi: 4 };
  let topGeo = null, topMal = null, topCizgi = null;
  /* on iki beşgen: |n| bakışıklığıyla en yakın yirmiyüzlü köşesi bulunur; beşgen köşeleri komşuya bakar, dikişler oradan gider (gerçek futbol topu deseni) */
  const TOP_DESEN = `
    vec3 n0=normalize(p), q=abs(n0); float d1=dot(q,vec3(0.,.5257,.8507)), d2=dot(q,vec3(.8507,0.,.5257)), d3=dot(q,vec3(.5257,.8507,0.));
    if(d2>d1&&d2>d3) q=q.yzx; else if(d3>d1) q=q.zxy;
    vec2 a=vec2(q.x, dot(q,vec3(0.,-.8507,.5257))); float l=length(a), m=1.2566371, t=atan(a.x,a.y), f=(fract(t/m)-.5)*m, e=(fract(t/m+.5)-.5)*m;
    float bes=l*cos(f)-.268, dik=abs(l*sin(e)); vec3 krem=R(255.,250.,240.), lac=R(34.,52.,112.), sar=R(255.,212.,58.);
    float yd=dot(vec2(l*sin(abs(e)),l*cos(e)-.205),vec2(.9326,.3610));   // beş köşeli minik yıldız
    float dikis=(1.-ks(.0125,dik))*step(0.,bes), leke=gr(n0.xy*3.1+n0.z*2.3);
    vec3 alt=mix(krem,R(236.,226.,240.),smoothstep(.45,.8,leke)*.5), bg=lac, yl=sar, dk=R(150.,132.,176.);
    if(uTur>.5&&uTur<1.5){ alt=mix(R(255.,82.,104.),R(238.,48.,84.),smoothstep(.35,.75,leke)); bg=R(86.,178.,76.); yl=R(255.,244.,214.); dk=R(184.,26.,66.); isl=.95; vec2 b=vec2(abs(l*sin(f))-.075,bes-.055); float ce=length(b*vec2(1.5,1.)); b=vec2(l*sin(f),bes-.115); ce=min(ce,length(b*vec2(1.5,1.))); alt=mix(alt,R(255.,226.,150.),(1.-ks(.021,ce))*step(0.,bes)); }
    else if(uTur>1.5&&uTur<2.5){ alt=mix(R(250.,253.,255.),R(206.,226.,252.),smoothstep(.42,.72,gr(n0.xy*5.+n0.z*4.))); bg=R(116.,176.,240.); yl=vec3(1.); dk=R(166.,196.,238.); isl=.25; float s=min(abs(l*sin(e)),length(vec2(abs(l*sin(e))-.035,l*cos(e)-.13))+.004); yd=max(s-.014,l-.185); }
    else if(uTur>2.5&&uTur<3.5){ alt=mix(R(255.,146.,40.),R(255.,118.,24.),smoothstep(.4,.7,leke)); alt=mix(alt,R(214.,84.,16.),(1.-ks(.018,abs(fract(n0.y*3.5+gr(n0.xz*2.)*.35)-.5)*.29))*step(.55,gr(n0.xz*4.+floor(n0.y*3.5)*3.))); bg=R(74.,168.,62.); yl=R(190.,236.,110.); dk=R(206.,82.,18.); }
    else if(uTur>3.5){ float h=fract(atan(n0.x,n0.z)/6.2831853+.5)*6., i=floor(h); alt=i<1.?R(255.,98.,118.):i<2.?R(255.,160.,66.):i<3.?R(255.,218.,66.):i<4.?R(116.,218.,96.):i<5.?R(78.,188.,255.):R(178.,122.,255.); bg=vec3(1.); yl=R(255.,196.,40.); dk=R(255.,246.,230.); }
    if(uAltin>.5){ alt=mix(R(255.,214.,70.),R(255.,184.,36.),smoothstep(.4,.7,leke)); bg=R(214.,124.,14.); yl=R(255.,250.,214.); dk=R(196.,116.,20.); isl=1.; }
    c=mix(alt,dk,dikis); c=mix(bg,c,ks(0.,bes)); c=mix(c,yl,(1.-ks(0.,yd))*step(bes,0.)); c=mix(c,R(43.,21.,64.),(1.-ks(.010,abs(bes)))*.75);`;
  function topCap() { const o = window.SAHA && SAHA.olcu; return o && o.topR || .30; }
  E.topYap = function (tur) { // yeni top. tur verilmezse seçili topu izler; verilirse kendi türü olur (sonra grup.userData.tur('bal') ile değişir)
    if (!topGeo) { topGeo = new THREE.SphereGeometry(topCap(), 36, 26); topMal = MV.boya({ desen: TOP_DESEN, isl: .6, u: uTop }); MV.yumusakN(topGeo);
      topCizgi = MV.kontur(3); const eski = topCizgi.onBeforeCompile; topCizgi.onBeforeCompile = s => { eski(s); s.vertexShader = s.vertexShader.replace('-ge*boy', '+.42*boy'); }; topCizgi.customProgramCacheKey = () => 'kontur_top'; } // çizgi derinlikte öne: topun altı çimene gömülüp kopmasın
    const g = new THREE.Group(); let m = topMal; if (tur) { const u = { uTur: { value: TURLER[tur] || 0 }, uAltin: { value: 0 } }; m = MV.boya({ desen: TOP_DESEN, isl: .6, u }); g.userData.tur = t => { u.uTur.value = TURLER[t] || 0; }; }
    const a = new THREE.Mesh(topGeo, m); g.name = 'top_gorunus'; g.add(a, new THREE.Mesh(topGeo, topCizgi)); return g;
  };
  E.lekeYap = function (r) { // tek başına yumuşak mor yer lekesi (sahnesi ayrı ekranlar için); düz yere, y=.02'ye konur
    const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-PI / 2); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 vU; void main(){ float A=(1.-smoothstep(.52,1.,length(vU)))*.45; gl_FragColor=vec4(vec3(${C.golge.map(v => v.toFixed(3))})*A,A); }` }));
    m.scale.set((r || .45) * 1.4, 1, (r || .45) * .72); m.rotation.y = .3; m.position.y = .02; m.renderOrder = 1; m.name = 'leke'; return m;
  };
  E.topSec = function (ad) { if (ad && typeof ad === 'object') ad = ad.ad || ad.top; if (!(ad in TURLER)) return; E.topAdi = ad; uTop.uTur.value = TURLER[ad]; };

  /* ---------- altın kupa: kazananın iki elinin arasında ---------- */
  let kupaAg = null, kupaKim = null, kupaB = 0;
  function kupaYap() {
    const V2 = (x, y) => new THREE.Vector2(x, y), L = [new THREE.LatheGeometry([V2(.001, 0), V2(.15, 0), V2(.16, .03), V2(.15, .08), V2(.07, .10), V2(.04, .15), V2(.045, .20), V2(.12, .25), V2(.19, .34), V2(.215, .46), V2(.23, .56), V2(.20, .56), V2(.17, .44), V2(.001, .36)], 28)];
    for (const y of [-1, 1]) { const g = new THREE.TorusGeometry(.10, .024, 8, 20); g.scale(1, 1.15, 1); g.translate(y * .235, .43, 0); L.push(g); }
    const P = [], N = [], U = []; for (const g0 of L) { const g = g0.toNonIndexed(), a = g.attributes; P.push(...a.position.array); N.push(...a.normal.array); U.push(...a.uv.array); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    const o = new THREE.Mesh(g, MV.boya({ isl: 1, cift: true, desen: `c=mix(R(255,206,58),R(255,176,34),ks(.0,sin(p.y*40.))*.25); if(p.y<.085) c=R(120,70,190); vec2 q=vec2(p.x,p.y-.42); float t=atan(q.x,q.y), e=(fract(t/1.2566371+.5)-.5)*1.2566371, l=length(q); if(p.z>0.&&dot(vec2(l*sin(abs(e)),l*cos(e)-.105),vec2(.9326,.3610))<0.) c=R(255,250,220);` }));
    MV.konturEkle(o, 2.6); o.visible = false; o.name = 'efekt_kupa'; return o;
  }
  const eA = { v: null }, eB = { v: null };
  function kupaTut() {
    const p = kupaKim && durum === 'bitti' ? bul(kupaKim) : null, k = p && p.k; if (!k || !k.elKonum) { kupaAg.visible = false; return; }
    const a = eA.v || (eA.v = new THREE.Vector3()), b = eB.v || (eB.v = new THREE.Vector3()); k.elKonum('L', a); k.elKonum('R', b); if (!isFinite(a.x + b.x)) { kupaAg.visible = false; return; }
    const t = bas(p, kisA), y = (a.y + b.y) / 2, ust = t ? t[1] : y; if (y < ust - tepePay(k) - .19) { kupaAg.visible = false; kupaB = 0; return; } // eller yüzün üstüne çıkınca belirir: yüzü örtmez
    kupaB = Math.min(1, kupaB + sonDt * 4); kupaAg.visible = kupaB > 0; kupaAg.position.set((a.x + b.x) / 2, Math.max(y - .06, ust + .05), (a.z + b.z) / 2); kupaAg.rotation.y = k.grup.rotation.y; kupaAg.scale.setScalar(Math.max(.01, 1.15 * gerib(kupaB)));
  }

  /* ---------- kurdele (şut izi) ---------- */
  const IZN = 34; let iz = null; const uIz = { uGok: { value: 0 }, uC: { value: null }, uD: { value: null } }, izP = new Float32Array(IZN * 3); let izSay = 0, izT = 0, izGok = false, izEn = .2, izSon = 0;
  function izYap() {
    const g = new THREE.BufferGeometry(), p = new Float32Array(IZN * 6), u = new Float32Array(IZN * 6), I = [];
    for (let i = 0; i < IZN - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('ku', new THREE.BufferAttribute(u, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(I);
    uIz.uC.value = new THREE.Vector3(...C.turuncu); uIz.uD.value = new THREE.Vector3(...C.sari);
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: uIz, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'in vec3 ku; out vec3 vK; void main(){ vK=ku; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `precision highp float; in vec3 vK; out vec4 cikis; uniform float uGok; uniform vec3 uC,uD;   // vK: x yan -en..en (m), y 0 baş..1 kuyruk, z yarı en
      vec3 gok(float i){ return i<.5?vec3(1.,.33,.41):i<1.5?vec3(1.,.60,.24):i<2.5?vec3(1.,.85,.23):i<3.5?vec3(.44,.86,.35):i<4.5?vec3(.27,.77,1.):vec3(.75,.44,1.); }
      void main(){ float px=fwidth(vK.x)+1e-5, en=max(vK.z,1e-4), v=clamp(vK.x/en*.5+.5,0.,1.), ke=en-abs(vK.x), w=min(.032,en*.3); vec3 c;
        if(uGok>.5){ float s=v*6.; c=gok(min(floor(s),5.)); c=mix(c,vec3(1.),.10); } else { c=mix(uC,uD,smoothstep(.30,.36,v)); c=mix(c,vec3(1.),smoothstep(.70,.75,v)); }
        c=mix(vec3(.169,.082,.251),c,clamp((ke-w)/px+.5,0.,1.)); float a=clamp(ke/px+.5,0.,1.)*(1.-smoothstep(.72,1.,vK.y)); cikis=vec4(c*a,a); }` });
    m.toneMapped = false; iz = new THREE.Mesh(g, m); iz.frustumCulled = false; iz.renderOrder = 6; iz.visible = false; iz.name = 'efekt_iz';
  }
  function izGuncelle(dt, t) {
    const V = topV, hiz = Math.hypot(V.x, V.y, V.z); if (izT > 0) izT -= dt; const tekrar = durum === 'tekrar' && hiz > 9; if (tekrar && izT <= 0) { izGok = sonGolYildiz; }
    const acik = E.ayar.iz && t && ((izT > 0 && hiz > 5) || tekrar); if (hizSicrama) izSay = 0;
    if (acik) { if (izSay < IZN) izSay++; for (let i = izSay * 3 - 1; i > 2; i--) izP[i] = izP[i - 3]; izP[0] = t.x; izP[1] = t.y; izP[2] = t.z; } else if (izSay > 0) { izSon += dt * 90; while (izSon >= 1 && izSay > 0) { izSon--; izSay--; } }
    const n = Math.min(izSay, izGok ? IZN : 19); iz.visible = n > 3; if (!iz.visible) return; uIz.uGok.value = izGok ? 1 : 0;
    const p = iz.geometry.attributes.position.array, u = iz.geometry.attributes.ku.array, K = kam.position, en = izGok ? .30 : izEn;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, j = i * 3; let tx = izP[a] - izP[b], ty = izP[a + 1] - izP[b + 1], tz = izP[a + 2] - izP[b + 2]; const gx = K.x - izP[j], gy = K.y - izP[j + 1], gz = K.z - izP[j + 2];
      let nx = ty * gz - tz * gy, ny = tz * gx - tx * gz, nz = tx * gy - ty * gx; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; } const l = Math.hypot(nx, ny, nz) || 1, k = i / (n - 1), w = en * (i === 0 ? .8 : 1) * Math.pow(1 - k, .6) + .004; nx *= w / l; ny *= w / l; nz *= w / l;
      const o = i * 6; p[o] = izP[j] - nx; p[o + 1] = Math.max(.03, izP[j + 1] - ny); p[o + 2] = izP[j + 2] - nz; p[o + 3] = izP[j] + nx; p[o + 4] = izP[j + 1] + ny; p[o + 5] = izP[j + 2] + nz; u[o] = -w; u[o + 1] = k; u[o + 2] = w; u[o + 3] = w; u[o + 4] = k; u[o + 5] = w;
    }
    iz.geometry.setDrawRange(0, (n - 1) * 6); iz.geometry.attributes.position.needsUpdate = iz.geometry.attributes.ku.needsUpdate = true;
  }

  /* ---------- parçacık havuzu ---------- */
  function Zerre() { this.sifirla(); }
  Zerre.prototype.sifirla = function () { this.tip = this.kip = 0; this.t = this.gec = 0; this.omur = 1; this.x = this.y = this.z = this.vx = this.vy = this.vz = 0; this.g = this.surt = this.don = this.vdon = 0; this.boy = .2; this.oran = 1; this.yon = false; this.yer = false; this.kon = .03; this.p = 0; this.a = 1; this.faz = 0; this.r0 = 0; this.gir = .07; this.cik = .3; this.dal = 0; this.sinir = .74; this.kim = null; this.c = C.beyaz; this.d = C.krem; return this; };
  const bos = [], canli = [], yedek = new Zerre(); for (let i = 0; i < EN_COK; i++) bos.push(new Zerre());
  function zerre(tip, kip, x, y, z, omur) { const q = bos.length ? bos.pop().sifirla() : yedek.sifirla(); if (q !== yedek) canli.push(q); q.tip = tip; q.kip = kip; q.x = x; q.y = y; q.z = z; q.omur = omur; return q; }
  const rs = MV.rasgele(4242), ara = (a, b) => a + (b - a) * rs(), sec = L => L[Math.min(L.length - 1, rs() * L.length | 0)], adet = n => Math.max(1, Math.round(n * E.ayar.miktar * (MV.pc ? 1 : .7)));
  const gerib = u => { const k = u - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; }, cik3 = u => 1 - (1 - u) * (1 - u) * (1 - u), cik5 = u => 1 - Math.pow(1 - u, 5);
  const kisA = new Float32Array(3);
  let konD = 4; const vA = { v: null };
  function konfetiDerinligi() { // yakın planda en arkadaki oyuncunun da arkası; geniş görünüşte kameraya yakın
    const v = vA.v || (vA.v = new THREE.Vector3()), L = oyuncular(), ty = Math.tan(kam.fov * PI / 360), tx = ty * kam.aspect; let yak = 99, uz = 0;
    for (let t = 0; t < 2; t++) for (let i = 0; i < L.length; i++) { const p = L[i], g = p && p.k && p.k.grup; if (!p || !p.pos || (g && !g.visible)) continue; v.set(p.pos.x, (p.pos.y || 0) + .8, p.pos.z).applyMatrix4(kam.matrixWorldInverse); const d = -v.z; if (d < .5 || Math.abs(v.x) > d * tx + 1 || Math.abs(v.y) > d * ty + 1.2) continue; if (!t) yak = Math.min(yak, d); else if (d < yak + 6) uz = Math.max(uz, d); }
    konD = yak < 9 ? uz + 1.4 : 4;
  }
  function zerreler(dt) {
    konfetiDerinligi(); let j = 0; const e9 = kam.matrixWorld.elements, ty = Math.tan(kam.fov * PI / 360), tx = ty * kam.aspect;
    for (let i = 0; i < canli.length; i++) {
      const z = canli[i]; if (z.gec > 0) { z.gec -= dt; canli[j++] = z; continue; }
      z.t += dt; if (z.t >= z.omur) { bos.push(z); continue; } canli[j++] = z;
      const u = z.t / z.omur, uzun = z.tip === CIZGI || z.tip === KAGIT || z.tip === YAPRAK; let hx = z.boy, hy = uzun ? z.boy * z.oran : z.boy, p = z.p, a = z.a, kon = z.kon, s = z.t < z.gir ? Math.max(0, gerib(z.t / z.gir)) : 1, X = z.x, Y = z.y, Z = z.z, tip = z.tip, ters = false; const kal = (1 - u) / z.cik; if (kal < 1) s *= kal * (2 - kal);
      if (z.kip === SERBEST) { const e = Math.exp(-z.surt * dt); z.vx *= e; z.vz *= e; z.vy = z.vy * e - z.g * dt; X = z.x += z.vx * dt; Y = z.y += z.vy * dt; Z = z.z += z.vz * dt; if (Y < .05 && z.vy < 0) { Y = z.y = .05; z.vy *= -.3; z.vx *= .5; z.vz *= .5; z.vdon *= .4; if (z.vy < .6) z.vy = 0; }
        if (z.yon) z.don = Math.atan2(z.vx * e9[4] + z.vy * e9[5] + z.vz * e9[6], z.vx * e9[0] + z.vy * e9[1] + z.vz * e9[2]) - PI / 2; else z.don += z.vdon * dt; }
      else if (z.kip === KABAR) { const e = Math.exp(-z.surt * dt); z.vx *= e; z.vz *= e; z.vy = z.vy * e + z.g * dt; X = z.x += z.vx * dt; Y = z.y += z.vy * dt; Z = z.z += z.vz * dt; z.don += z.vdon * dt; hx = hy = z.boy * (.35 + .65 * cik5(Math.min(1, u * 2.2))); p = z.p + Math.min(.985, u); s = 1 - .6 * MV.yum(.38, 1, u); }
      else if (z.kip === BUYUR) { s = 1;
        if (tip === PATLAMA) { hx = hy = z.boy * (.45 + .55 * cik5(Math.min(1, u * 1.7))); p = u < .3 ? -.1 : MV.yum(.16, 1, u) * 1.02; kon *= Math.min(1, (1 - u) * 1.8); a *= Math.min(1, (1 - u) * 4); }
        else if (tip === SARMAL) { hx = hy = MV.kar(z.boy * .4, z.boy, cik3(u)); z.don += z.vdon * dt; p = 1.1; a *= Math.min(1, (1 - u) * 2.2); }
        else { hx = hy = MV.kar(z.r0, z.boy, cik3(u)); p = z.p * (1 - u * u * .75); a *= Math.min(1, (1 - u) * 5); kon *= Math.min(1, (1 - u) * 3); } }
      else if (z.kip === EKRAN) { // konfeti: kamera uzayında, ekranın yalnız dış %15 kenarlarında; yakın planda karakterlerin arkasında (konD). Derinlik değişince ekrandaki yer ve boy değişmez
        const e = Math.exp(-z.surt * dt); z.vx *= e; z.vy = -z.g + (z.vy + z.g) * e; z.x += (z.vx + Math.sin(z.t * 2.4 + z.faz) * .05) * dt; z.y += z.vy * dt; if (z.x * z.dal < z.sinir) { z.x = z.sinir * z.dal; z.vx = 0; } z.don += z.vdon * dt; if (z.y < -1.2) { z.t = z.omur; }
        const D = konD, ol = D / z.z; X = z.x * tx * D; Y = z.y * ty * D; Z = -D; const cv = Math.cos(z.t * z.r0 + z.faz * 3); hx = z.boy * ol * Math.max(.18, Math.abs(cv)); hy *= ol; kon *= ol;
        if (D > 4.01) { const yer0 = e9[13] + e9[1] * X + e9[5] * Y + e9[9] * Z; s *= MV.yum(.12, 1.0, yer0); } // arkada çimene değmeden küçülerek biter, çizgi gibi kesilmez
        ters = cv < 0; tip += 100; if (z.p > 2) p = 3 + (z.t * 3) % 3; }
      else if (z.kip === YORUNGE) { const k = z.kim ? bas(z.kim, kisA) : null; if (k) { z.x = k[0]; z.y = k[1]; z.z = k[2]; } const w = z.faz + z.t * z.vdon; X = z.x + Math.cos(w) * z.r0; Z = z.z + Math.sin(w) * z.r0; Y = z.y + .22 + Math.sin(w * 2) * .04; z.don = Math.sin(w) * .4; }
      hx *= s; hy *= s; if (z.kip !== BUYUR && z.kip !== KABAR) kon *= Math.min(1, s * 1.4);
      if (hx > .004 && z !== yedek) yaz(z.yer ? yer : ana, X, Y, Z, z.don, hx, hy, tip, p, ters ? z.d : z.c, a, z.d, tip === SARMAL ? kon : Math.min(kon, hx * .30));
    }
    canli.length = j;
  }

  /* ---------- oyun verisi ---------- */
  let yer, ana, ust, arka, kok = null, kam = null, durum = 'baslik', topSahibi = null, kendiTop = null, zaman = 0, birikim = 0, kilit = '', kilitT = 0, yildizT = 0, yildizB = 0, konT = 0, konB = 0, konRenk = BIZIM, sonGolYildiz = false, hizSicrama = false, adimVar = 0, pasKim = null, pasNabiz = 0, hazirNabiz = 0;
  const topO = { x: 0, y: 0, z: 0, var: false }, topV = { x: 0, y: 0, z: 0 }, yol = new Map();
  const kur3 = f => { try { return f(); } catch (e) { return null; } };
  function topYeri() { if (topSahibi) return topSahibi.position; const O = window.OYUN; return O && O.topKonum ? kur3(O.topKonum) : window.MAC && MAC.top ? MAC.top.pos : null; }
  const BOSL = []; function oyuncular() { const O = window.OYUN; return window.MAC && MAC.oy || O && O.oyuncular && kur3(O.oyuncular) || BOSL; }
  function bul(kim) { if (!kim) return null; if (typeof kim === 'object') return kim; const L = oyuncular(); for (let i = 0; i < L.length; i++) if (L[i] && L[i].kim === kim) return L[i]; return null; }
  const tepePay = k => { const b = k.boy || 1.6; return MV.kis(b - (k.kafaY || b * .8), b * .20, b * .42); }; // baş ortasından tepeye
  let v3a = null; function bas(kim, cik) { // baş tepesi (dünya)
    const p = bul(kim); if (!p || !p.pos) return null; const k = p.k; v3a = v3a || new THREE.Vector3(); let y = 0; if (k && k.kafaKonum) { try { k.kafaKonum(v3a); if (isFinite(v3a.y) && v3a.y > .1 && Math.abs(v3a.x - p.pos.x) < 2 && Math.abs(v3a.z - p.pos.z) < 2) { cik[0] = v3a.x; cik[1] = v3a.y + tepePay(k); cik[2] = v3a.z; return cik; } } catch (e) { } }
    y = (k && k.boy || p.boy || 1.6) + (p.pos.y || 0); cik[0] = p.pos.x; cik[1] = y; cik[2] = p.pos.z; return cik; }
  const karMi = () => window.SAHA && (SAHA.temaAdi === 'kar' || SAHA.temaAdi === 'penguen');
  const bizimMi = kim => { const p = bul(kim); return p ? p.takim === 0 : /^(feza|piril|bilbo|baba|hala)$/.test(kim); };

  /* büyük efekt kilidi */
  E.buyuk = function (ad, sn) { if (kilitT > 0 && kilit !== ad) { if (ad !== 'gol' && ad !== 'kupa') return false; yildizT = 0; konT = 0; } kilit = ad; kilitT = sn || 1; return true; };

  /* ---------- yapı taşları ---------- */
  E.toz = function (x, y, z, n, boy, hiz) { const kar = karMi(); n = adet(n); for (let i = 0; i < n; i++) { const a = i / n * IKI + ara(-.5, .5), h = (hiz || 1) * ara(.5, 1.2), q = zerre(PUF, KABAR, x + Math.cos(a) * .08, Math.max(.06, y) + ara(0, .08), z + Math.sin(a) * .08, ara(.38, .6)); q.vx = Math.cos(a) * h; q.vz = Math.sin(a) * h * .7; q.vy = ara(.1, .5); q.surt = 4; q.g = .5; q.boy = boy * ara(.75, 1.2); q.p = 1 + (rs() * 8 | 0); q.vdon = ara(-1, 1); q.c = kar ? C.kar : C.toprak; q.d = kar ? C.karKoyu : C.tozKoyu; q.kon = .02; } };
  E.ot = function (x, z, n, guc) { const kar = karMi(); n = adet(n); for (let i = 0; i < n; i++) { const a = ara(0, IKI), h = ara(.6, 1.7) * guc, q = zerre(kar ? KIRIK : YAPRAK, SERBEST, x, .08, z, ara(.4, .7)); q.vx = Math.cos(a) * h; q.vz = Math.sin(a) * h; q.vy = ara(1.8, 3.4) * guc; q.g = 10; q.boy = kar ? ara(.05, .09) : ara(.032, .048); q.oran = 3; q.don = ara(0, IKI); q.vdon = ara(-9, 9); q.p = ara(0, 9); q.c = kar ? C.kar : C.yesil; q.d = kar ? C.karKoyu : C.koyuYesil; q.kon = .016; } };
  E.yildizlar = function (x, y, z, n, guc, L) { n = adet(n); guc = guc || 1; for (let i = 0; i < n; i++) { const a = i / n * IKI + ara(-.3, .3), h = ara(1.6, 2.6) * guc, q = zerre(i % 3 === 2 ? PIRIL : YILDIZ, SERBEST, x, y, z, ara(.45, .7)); q.vx = Math.cos(a) * h; q.vy = Math.sin(a) * h * .8 + 1.2; q.vz = ara(-.5, .5); q.surt = 2.5; q.g = 3; q.boy = q.tip ? ara(.12, .18) : ara(.09, .15); q.vdon = ara(-5, 5); q.c = q.tip ? C.beyaz : L ? sec(L) : C.sari; q.d = koyu(q.c); q.kon = .024; q.cik = .5; } };
  E.halka = function (x, y, z, boy, c, o) { const q = zerre(HALKA, BUYUR, x, y, z, o && o.omur || .32); q.boy = boy; q.r0 = boy * .25; q.p = o && o.kalin || .05; q.c = c; q.d = koyu(c); q.kon = .024; q.gec = o && o.gec || 0; q.yer = !!(o && o.yer); return q; };
  E.temas = function (x, y, z, boy, c) { const q = zerre(PATLAMA, BUYUR, x, y, z, .24); q.boy = boy; q.c = c || C.turuncu; q.d = C.sari; q.kon = .034; q.don = ara(0, IKI); return q; };
  function cizgiler(x, y, z, n, r, boy, c, a0, a1) { for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (n > 1 ? i / (n - 1) : .5), q = zerre(CIZGI, SERBEST, 0, 0, 0, .3); const e = kam.matrixWorld.elements, cx = Math.cos(a), cy = Math.sin(a), dx = e[0] * cx + e[4] * cy, dy = e[1] * cx + e[5] * cy, dz = e[2] * cx + e[6] * cy; q.x = x + dx * r; q.y = Math.max(.1, y + dy * r); q.z = z + dz * r; q.vx = dx * 2.4; q.vy = dy * 2.4; q.vz = dz * 2.4; q.surt = 7; q.don = a - PI / 2; q.boy = boy * .22; q.oran = 4.5; q.c = c; q.d = c; q.kon = .022; q.cik = .6; } }
  function konfetiAt(n, patlat) { for (let i = 0; i < n; i++) { const dal = i % 2 ? 1 : -1, sr = rs(), q = zerre(sr < .14 ? YILDIZ : KAGIT, EKRAN, 0, 0, 0, patlat ? ara(1.9, 2.6) : ara(2.2, 3)); q.z = ara(3.4, 5); q.dal = dal; q.sinir = ara(.74, .95); // z: boy payı (küçük = iri)
      if (patlat) { q.x = dal * ara(.98, 1.1); q.y = ara(-1.05, -.75); q.vx = -dal * ara(.1, .8); q.vy = ara(2.2, 5.2); q.surt = 2.3; q.gec = ara(0, .25); } else { q.x = dal * ara(.76, 1.05); q.y = ara(1.05, 1.25); q.vy = -.4; q.surt = 1.5; }
      q.g = ara(.55, .85); q.faz = ara(0, IKI); q.r0 = ara(4, 9); q.vdon = ara(-3, 3); q.don = ara(0, IKI); q.c = sec(konRenk); q.d = koyu(q.c); q.kon = .012; q.cik = .12;
      if (q.tip === KAGIT) { q.p = sr < .34 ? 3 : sr < .52 ? 1.5 : 0; q.boy = q.p > 2 ? ara(.045, .06) : ara(.028, .045); q.oran = q.p > 2 ? 2.4 : q.p > 1 ? 1 : ara(1, 1.7); } else { q.boy = ara(.045, .065); q.r0 = 0; q.faz = 0; } } }
  E.konfeti = function (sn, L) { konRenk = L || BIZIM; konfetiAt(adet(64), true); konT = Math.max(0, (sn || 2.5) - 1.9); };
  E.temizle = function () { while (canli.length) bos.push(canli.pop()); izSay = 0; izT = yildizT = konT = kilitT = 0; kilit = ''; yol.clear(); };

  /* ---------- olaylar ---------- */
  function kick(d) {
    const t = topYeri(), x = d.x != null ? d.x : t ? t.x : 0, y = d.y != null ? d.y : t ? t.y : .3, z = d.z != null ? d.z : t ? t.z : 0, guc = MV.kis(d.guc || .7, .3, 1.4), biz = bizimMi(d.kim), tur = d.tur;
    if (tur === 'pas') { E.halka(x, y, z, .42, C.beyaz, { omur: .22, kalin: .035 }); E.toz(x, .05, z, 2, .12); izT = .35; izGok = false; izEn = .085; izRenk(C.mavi, C.acikMavi); if (biz && d.hedef) { pasKim = d.hedef.kim || d.hedef; pasNabiz = 1; } return; }
    if (tur === 'yildiz') { if (!E.buyuk('yildiz', 1.5)) return; yildizT = 1.4; izT = 1.6; izGok = true; E.temas(x, y, z, .95, C.pembe); E.halka(x, .05, z, 2.1, C.sari, { yer: true, omur: .5, kalin: .12 }); E.yildizlar(x, y, z, 9, 1.7, [C.sari, C.pembe, C.mavi]); E.ot(x, z, 6, 1.2); return; }
    const kafa = tur === 'kafa'; E.temas(x, y, z, (kafa ? .34 : .38) + .16 * guc, biz ? C.turuncu : C.mavi); if (biz) cizgiler(x, y, z, 5, .42 + .12 * guc, .32, C.beyaz, .3, PI - .3); if (!kafa) { E.ot(x, z, 5, .8 + .3 * guc); E.toz(x, .05, z, 3, .17); }
    izT = .9; izGok = false; izEn = .13 + .06 * guc; if (biz) izRenk(C.turuncu, C.sari); else izRenk(C.mor, C.acikMavi);
  }
  function izRenk(a, b) { uIz.uC.value.set(a[0], a[1], a[2]); uIz.uD.value.set(b[0], b[1], b[2]); }
  const DINLE = {
    durum: d => { durum = d && d.d || d; uTop.uAltin.value = durum === 'altin' ? 1 : uTop.uAltin.value && durum !== 'baslik' && durum !== 'tanitim' && durum !== 'oyun' && durum !== 'bitti' ? 1 : 0; if (durum === 'baslik' || durum === 'tanitim') E.temizle(); if (durum === 'tekrar') { konT = 0; for (const z of canli) if (z.kip === EKRAN) z.omur = Math.min(z.omur, z.t + .4); izSay = 0; } if (durum === 'altin') hazirNabiz = 1; },
    vurus: kick,
    kurulma: d => { const p = bul(d.kim); if (p) E.halka(p.pos.x, .04, p.pos.z, .75, C.sari, { yer: true, omur: .2, kalin: .05 }); },
    topAl: d => { if (pasKim && pasKim === d.kim) { const p = bul(d.kim); if (p) { E.halka(p.pos.x, .045, p.pos.z, 1.05, C.mavi, { yer: true, omur: .35, kalin: .07 }); E.yildizlar(p.pos.x, .5, p.pos.z, 4, .7); } } pasKim = null; pasNabiz = 0; if (!izGok) izT = 0; },
    topKap: d => { const t = topYeri(); if (t) { E.toz(t.x, .05, t.z, 5, .2, 1.4); E.temas(t.x, t.y + .1, t.z, .36, bizimMi(d.kim) ? C.turuncu : C.mor); } },
    calim: d => { const p = bul(d.kim); if (p) { const q = zerre(SARMAL, BUYUR, p.pos.x, .05, p.pos.z, .75); q.yer = true; q.boy = 1.25; q.vdon = 7; q.c = karMi() ? C.kar : C.krem; q.d = q.c; q.kon = .03; E.toz(p.pos.x, .05, p.pos.z, 6, .19, 2.2); E.yildizlar(p.pos.x, .7, p.pos.z, 5, 1); }
      if (d.rakip && bul(d.rakip)) for (let i = 0; i < 3; i++) { const q = zerre(YILDIZ, YORUNGE, 0, 0, 0, 1.25); q.kim = d.rakip.kim || d.rakip; q.faz = i * IKI / 3; q.r0 = .34; q.vdon = 6; q.boy = .11; q.c = i ? C.sari : C.beyaz; q.d = koyu(q.c); q.kon = .022; q.gec = .25; q.gir = .15; q.cik = .15; } },
    gol: d => { const biz = d.takim === 'biz' || d.takim === 0; sonGolYildiz = !!d.yildiz; yildizT = 0; izT = 0; const R = window.MAC && MAC.S && MAC.S.rakip || 'ayi'; if (E.buyuk('gol', 2.5)) { if (biz) E.konfeti(2.5, BIZIM); else { konRenk = ONLAR[R] || ONLAR.ayi; konfetiAt(adet(22), true); } } },
    ag: d => { if (d.x == null) return; E.yildizlar(d.x, d.y || 1, d.z, 6, 1.1); E.halka(d.x, d.y || 1, d.z, .95, C.sari, { omur: .36, kalin: .06 }); },
    sevincDokun: d => { const p = bul(d && d.kim || window.OYUN && OYUN.sonGolcu || 'feza'); if (!p) return; const L = [C.sari, C.pembe, C.mavi, C.yesil], c = L[(d && d.n || 0) % 4]; E.halka(p.pos.x, .05, p.pos.z, 1.5, c, { yer: true, omur: .45, kalin: .09 }); const e = kam.matrixWorld.elements;
      for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, q = zerre(i < 2 ? KALP : YILDIZ, SERBEST, p.pos.x + e[0] * s * .55, ara(.12, .3), p.pos.z + e[2] * s * .55, ara(.55, .75)); q.vx = e[0] * s * ara(1, 2); q.vz = e[2] * s * ara(1, 2); q.vy = ara(.9, 1.6); q.g = 3; q.surt = 1; q.boy = i < 2 ? .1 : .12; q.vdon = s * -2; q.c = i < 2 ? C.pembe : c; q.d = koyu(q.c); q.kon = .02; } }, // iki yana ve bel altında kalır: kimsenin yüzünün önünden geçmez
    kurtaris: d => { const t = topYeri(); if (!t) return; E.temas(t.x, t.y, t.z, .52, C.sari); cizgiler(t.x, t.y, t.z, 6, .5, .32, C.beyaz, 0, PI * 5 / 3); izT = 0; },
    direk: d => { for (let i = 0; i < 3; i++) E.halka(d.x, d.y, d.z, .55 + i * .38, i === 1 ? C.turuncu : C.sari, { omur: .42, kalin: .05, gec: i * .09 }); cizgiler(d.x, d.y, d.z, 7, .5, .5, C.beyaz, 0, IKI * 6 / 7); },
    sekme: d => { const g = d.guc == null ? .5 : Math.min(1.2, d.guc); if (d.y > .5) { E.halka(d.x, d.y, d.z, .5, C.beyaz, { omur: .22, kalin: .035 }); return; } if (g > .22) { E.toz(d.x, .05, d.z, 2 + g * 2, .10 + .08 * g, .8 + g); if (g > .6) E.ot(d.x, d.z, 3, .6); } },
    adim: d => { adimVar = zaman; ayak(d.kim, d.x, d.z); },
    orta: d => { const p = bul(d.kim); if (p) E.toz(p.pos.x, .05, p.pos.z, 4, .18, 1.2); },
    ucanKafa: d => { const p = bul(d.kim); if (p) { E.toz(p.pos.x, .05, p.pos.z, 5, .2, 1.4); E.ot(p.pos.x, p.pos.z, 5, 1); } },
    yildizDoldu: () => { if (durum !== 'oyun' && durum !== 'altin') return; const O = window.OYUN, p = bul(O && O.kontrolEdilen && kur3(O.kontrolEdilen)); if (p) { E.halka(p.pos.x, .05, p.pos.z, 1.5, C.sari, { yer: true, omur: .6, kalin: .1 }); for (let i = 0; i < 6; i++) { const a = i / 6 * IKI, q = zerre(YILDIZ, SERBEST, p.pos.x + Math.cos(a) * .7, .15, p.pos.z + Math.sin(a) * .7, .8); q.vy = 1.2; q.surt = 1.6; q.boy = .12; q.c = C.sari; q.d = koyu(C.sari); q.vdon = 3; q.gec = i * .05; } } },
    kupa: d => { kupaKim = d.kim; if (E.buyuk('kupa', 7)) { const biz = d.kazanan === 'biz' || d.kazanan === 0; if (biz) { E.konfeti(7, BIZIM); } else { konRenk = BIZIM; konfetiAt(adet(24), true); } } },
    topSec: d => { E.topSec(d); const t = topYeri(); if (t && durum !== 'oyun') E.yildizlar(t.x, t.y, t.z, 6, .9); }
  };
  let ayakN = 0; function ayak(kim, x, z) { const p = bul(kim); if (!p || durum === 'baslik') return; const v = p.vel, h = v ? Math.hypot(v.x, v.z) : 4; if (h < 3) return; const O = window.OYUN, ben = O && O.kontrolEdilen && kur3(O.kontrolEdilen) === p.kim; if (!ben && (ayakN++ & 1)) return;
    const kar = karMi(), q = zerre(PUF, KABAR, x, .07, z, ben ? .42 : .32); q.vx = v ? -v.x * .12 : 0; q.vz = v ? -v.z * .12 : 0; q.vy = .35; q.surt = 3; q.boy = ben ? .15 : .11; q.p = 1 + (rs() * 8 | 0); q.c = kar ? C.kar : C.toprak; q.d = kar ? C.karKoyu : C.tozKoyu; q.kon = .016; q.a = .92; if (ben) E.ot(x, z, 1, .55); }

  /* ---------- her kare ---------- */
  function golge(x, y, z, r, boy) { // y: yerden yükseklik; güneş sol önde → leke sağa ve arkaya hafif uzar
    if (y > 6 || !isFinite(x)) return; const k = 1 / (1 + Math.max(0, y) * .45), u = r * (1.15 + .35 * k), dx = .11 * boy + y * .30, dz = -(.07 * boy + y * .18); yaz(yer, x + dx, .022, z + dz, .52, u * (.7 + .3 * k), r * .72 * (.7 + .3 * k), GOLGE, .52, C.golge, .40 * k + .05, C.golge, 0);
  }
  function geliyorum(p) { // "topu almaya geliyorum": kapma anına dek (p.kapG biter) rakibin başında titreyen üç çizgi; sona doğru kısalıp kızarır, hep en önde çizilir (tavşanda kulakların üstünde)
    const b = bas(p, kisA); if (!b) return; const top = MV.kis(window.MAC && MAC.kural && MAC.kural.belirti || .55, .2, 2), u = MV.kis(1 - p.kapG / top, 0, 1), gir = gerib(Math.min(1, u * 6 + .35)), boy = gir * (1 - .2 * u) * (1 + .13 * Math.sin(zaman * 42)), e = kam.matrixWorld.elements, c = u > .55 ? C.kirmizi : C.sari, kul = p.tip === 'tavsan' || p.k && p.k.tip === 'tavsan' ? .40 : .05;
    for (let j = -1; j < 2; j++) { const a = PI / 2 - j * .62 + Math.sin(zaman * 34 + j) * .05, R = .20 + .20 * boy, cx = Math.cos(a) * R, cy = Math.sin(a) * R; yaz(ust, b[0] + e[0] * cx + e[4] * cy, b[1] + kul + e[1] * cx + e[5] * cy, b[2] + e[2] * cx + e[6] * cy, a - PI / 2, .078 * gir, .20 * boy, CIZGI, 0, c, 1, c, .026); }
  }
  function isaretler(dt) {
    const L = oyuncular(), oyunda = durum === 'oyun' || durum === 'altin', O = window.OYUN, t = topYeri(), gor = window.GIRIS && GIRIS.acik === true && L.length === 0;
    if (E.ayar.golge && !gor) for (let i = 0; i < L.length; i++) { const p = L[i], g = p && p.k && p.k.grup; if (!p || !p.pos || (g && !g.visible)) continue; const boy = p.k && p.k.boy || p.boy || 1.6; let x = p.pos.x, y = p.pos.y || 0, z = p.pos.z; if (g && g.parent) { x = g.position.x; z = g.position.z; y = Math.max(0, g.position.y); } if (p.k && p.k.yukseklik > 0) y += p.k.yukseklik; golge(x, y, z, boy * .27, boy); }
    for (let i = 0; i < E.golgeEk.length; i++) { const o = E.golgeEk[i], q = o.grup ? o.grup.position : o; if (o.grup && (!o.grup.visible || !o.grup.parent)) continue; golge(q.x, (q.y || 0) - (o.yer || 0), q.z, o.r || .42, (o.r || .42) * 3.7); }
    const topVar = t && isFinite(t.x) && (!topSahibi || (topSahibi.visible && topSahibi.parent)); if (topVar) golge(t.x, Math.max(0, t.y - topCap()), t.z, topCap() * 1.02, .5);
    // yürüme tozu olay gelmiyorsa yoldan hesapla
    if (oyunda && zaman - adimVar > 1.5) for (let i = 0; i < L.length; i++) { const p = L[i]; if (!p || !p.pos) continue; let y = yol.get(p); if (!y) yol.set(p, y = { x: p.pos.x, z: p.pos.z, d: 0 }); y.d += Math.min(.5, Math.hypot(p.pos.x - y.x, p.pos.z - y.z)); y.x = p.pos.x; y.z = p.pos.z; if (y.d > 1.15) { y.d = 0; const z0 = adimVar; ayak(p.kim, p.pos.x, p.pos.z); adimVar = z0; } }
    if (oyunda) for (let i = 0; i < L.length; i++) { const p = L[i]; if (p && (p.ozelAnim === 'kay' || p.ozelAnim === 'karsila') && p.vel && p.vel.x * p.vel.x + p.vel.z * p.vel.z > 4 && rs() < dt * 22) { E.toz(p.pos.x, .05, p.pos.z, 1, .17, .5); if (rs() < .5) E.ot(p.pos.x, p.pos.z, 1, .6); } }
    if (oyunda && E.ayar.kontrol && O) {
      const kim = O.kontrolEdilen && kur3(O.kontrolEdilen), p = bul(kim);
      if (p) { const nab = 1 + Math.sin(zaman * 4.5) * .035, b = bas(p, kisA); yaz(yer, p.pos.x, .034, p.pos.z, (p.yon || 0) + PI, .92 * nab, .92 * nab, BENIM, 0, C.turuncu, 1, C.sari, .03); if (b) yaz(ust, b[0], b[1] + .34 + Math.abs(Math.sin(zaman * 3.4)) * .09, b[2], 0, .24, .24, OK, 0, C.turuncu, 1, C.kiremit, .034); }
      let ad = null; if (pasNabiz > 0) { ad = pasKim; pasNabiz -= dt * .7; } else if (kim && O.pasSecenegi) ad = kur3(O.pasSecenegi); const h = ad && ad !== kim ? bul(ad) : null;
      if (h && h.takim !== 1) { const s = pasNabiz > 0 ? 1.12 + .10 * Math.sin(zaman * 16) : 1; yaz(yer, h.pos.x, .032, h.pos.z, zaman * .9, .80 * s, .80 * s, NOKTALI, 0, C.mavi, 1, C.beyaz, .026); }
    }
    if (oyunda) for (let i = 0; i < L.length; i++) if (L[i] && L[i].takim === 1 && L[i].kapG > 0) geliyorum(L[i]);
    if (topVar && oyunda) { const o = window.SAHA && SAHA.olcu, HL = window.MAC && MAC.olcu && MAC.olcu.HL || (o && o.boy ? o.boy / 2 : 13); if (Math.abs(t.x) < HL) { const r = topCap(); yaz(arka, t.x, Math.max(t.y, .44), t.z, 0, r + .06, r + .06, HALKA, .026, C.beyaz, .95, C.sari, .02); // içi boş ince halka; yere girip kesilmesin diye en az .44 yukarıda
      } }
    if (uTop.uAltin.value && topVar && oyunda && rs() < dt * 7) { const q = zerre(PIRIL, SERBEST, t.x + ara(-.35, .35), t.y + ara(-.1, .45), t.z, .5); q.boy = ara(.10, .16); q.c = C.beyaz; q.d = C.sari; q.kon = .02; q.vdon = 2; q.vy = .4; q.gir = .15; q.cik = .5; }
    return t;
  }
  function topBagla() { // TOP.mesh (oyun ajanı) boş gruptur: görünüşü içine konur; yoksa kendi topumuz konumu izler
    const M = window.TOP && TOP.mesh; if (M && M.isObject3D) { if (topSahibi !== M) { topSahibi = M; if (!M.getObjectByName('top_gorunus')) M.add(E.topYap()); if (kendiTop) kendiTop.visible = false; } return; }
    const t = topYeri(); if (!t) return; if (!kendiTop) { kendiTop = E.topYap(); kok.add(kendiTop); } kendiTop.visible = true; kendiTop.position.set(t.x, t.y, t.z); const d = Math.hypot(topV.x, topV.z); if (d > .05) { v3a = v3a || new THREE.Vector3(); kendiTop.rotateOnWorldAxis(v3a.set(topV.z / d, 0, -topV.x / d), d / topCap() * sonDt); }
  }
  let sonDt = 0;
  function kare(dtG) {
    if (!kok) return; let dt = birikim; birikim = 0; if (durum === 'mola') dt = 0; else dt = Math.min(.1, Math.max(dt, dtG * .35)); // vuruş donmasında bile temas yıldızı akar
    sonDt = dt; zaman += dt; kam = MV.ctx && MV.ctx.kamera || window.SAHNE.kamera; kok.visible = E.ayar.acik; if (!E.ayar.acik) return;
    topBagla(); const t = topYeri();
    if (t && dt > 0) { const dx = t.x - topO.x, dy = t.y - topO.y, dz = t.z - topO.z; hizSicrama = !topO.var || dx * dx + dy * dy + dz * dz > 6; if (hizSicrama) topV.x = topV.y = topV.z = 0; else { const k = 1 / dt; topV.x = dx * k; topV.y = dy * k; topV.z = dz * k; } topO.x = t.x; topO.y = t.y; topO.z = t.z; topO.var = true; }
    if (kilitT > 0) { kilitT -= dt; if (kilitT <= 0) kilit = ''; }
    if (yildizT > 0 && t) { yildizT -= dt; yildizB += dt * 34 * E.ayar.miktar; while (yildizB > 1) { yildizB--; const q = zerre(rs() < .65 ? YILDIZ : PIRIL, SERBEST, t.x - topV.x * .02 + ara(-.15, .15), t.y + ara(-.2, .2), t.z + ara(-.15, .15), ara(.4, .7)); q.vx = topV.x * .08 + ara(-.8, .8); q.vy = ara(-.2, 1.4); q.vz = ara(-.8, .8); q.g = 2; q.surt = 1; q.boy = ara(.10, .17); q.vdon = ara(-6, 6); q.c = q.tip ? C.beyaz : sec([C.sari, C.sari, C.pembe, C.mavi]); q.d = koyu(q.c); q.kon = .024; q.cik = .6; } }
    if (konT > 0) { konT -= dt; konB += dt * 20 * E.ayar.miktar; while (konB > 1) { konB--; konfetiAt(1 + (rs() * 2 | 0), false); if (canli.length) { const z = canli[canli.length - 1]; if (rs() < .5) { z.dal = -z.dal; z.x = -z.x; } } } }
    kupaTut(); isaretler(dt); zerreler(dt); if (dt > 0) izGuncelle(dt, t); yolla(yer); yolla(ana); yolla(ust); yolla(arka);
    E.olcum.canli = canli.length;
  }
  E.kur = function (sahne) {
    if (kok) return; kok = new THREE.Group(); kok.name = 'efekt'; yer = agYap(72, 'yer', 1, { yer: true }); ana = agYap(EN_COK, 'ana', 8, { yakin: .45 }); ust = agYap(16, 'ust', 12, { ust: true }); arka = agYap(4, 'arka', 10, { arka: true, yakin: .55 }); izYap();
    kupaAg = kupaYap(); kok.add(yer.ag, ana.ag, ust.ag, arka.ag, iz, kupaAg); sahne.add(kok); kam = MV.ctx && MV.ctx.kamera || window.SAHNE && SAHNE.kamera;
    const k = kur3(() => window.KAYIT && KAYIT.oku()); if (k && k.top) E.topSec(k.top); E.hazir = true;
  };
  E.kare = kare; E.ilerlet = dt => { birikim += dt; };
  const on = MV.on || window.OLAY && OLAY.on; for (const ad in DINLE) on(ad, v => { if (!kok) { if (ad === 'topSec') E.topSec(v); else if (ad === 'durum') durum = v && v.d || v; return; } DINLE[ad](v == null ? {} : v); });
  if (window.FUTBOL && FUTBOL.sistem) FUTBOL.sistem('efekt', { sira: 50, async kur() { await MV.nefes(); E.kur(window.SAHNE && SAHNE.sahne || MV.ctx.sahne); }, guncelle(dt) { birikim += dt; }, herKare(dtG) { kare(dtG); }, sifirla() { E.temizle(); } });
})();
