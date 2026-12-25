/* Saha: ölçüler, yer (tema) kaydı, boyalı çim, kaleler ve yaylı ağ, kenar panoları, tribün, bayraklar, gök. Sahibi: saha.
   kale: +1 = sağ (hücum ettiğimiz), -1 = sol (bizim). 'sag'/'sol' da olur; verilmezse noktanın x'inden bulunur.
   SAHA.tema(ad|rakip) sözü: yeri kurar ve gösterir · SAHA.agSalla(kale,{x,y,z},guc) · SAHA.kaleTitre(kale,guc) · SAHA.alkis(guc,sn) · SAHA.dalga()
   SAHA.surpriz(tur?) başlatır (olay: surpriz{tur,evre}) · SAHA.surprizEtki(p|top) → null | {yavas|sek|it} · SAHA.surprizBitir() */
(function () {
  'use strict';
  const PI = Math.PI, sin = Math.sin, cos = Math.cos, V = (x, y, z) => new THREE.Vector3(x, y, z), HL = 13, HW = 8, KG = 2.7, KY = 2.5, KD = 1.5, DR = .11;
  const SAHA = window.SAHA = window.SAHA || {}, YER = window.YER = window.YER || {};
  SAHA.olcu = { boy: 26, en: 16, HL, HW, kaleGen: 5.4, kaleYuk: KY, kaleDerin: KD, direkR: DR, topR: .30, ceza: 4, cezaEn: 10, orta: 2.4 };
  SAHA.yerlesim = { tribun: [[-11.35, -3.75, -12.6, -9.7], [3.75, 11.35, -12.6, -9.7]], pano: [15.5, 8.95] };
  SAHA.esle = { ayi: 'orman', penguen: 'kar', tavsan: 'bahce' }; SAHA.temaAdi = null; SAHA.grup = null;
  YER.liste = YER.liste || {}; YER.tanim = function (ad, t) { t.ad = ad; YER.liste[ad] = t; };
  const hata = (y, e) => window.FUTBOL && FUTBOL.hata ? FUTBOL.hata(y, e) : console.error(y, e);
  const VAR = {
    orman: { mod: 0, cim1: '#7cc24e', cim2: '#8bcd5a', cizgi: '#fffdf2', gok1: '#4fa3dc', gok2: '#ffe3a8', dis1: '#5fa548', dis2: '#74b551', toprak: '#c99a5a', direk: '#fff3dc', direkSerit: '#8a5a3a', pano1: '#c98a4e', pano2: '#a9693a', tribun1: '#b9793f', tribun2: '#d99a55', kumas: '#ff8a1e', gunes: [-.55, .30, -1] },
    kar: { mod: 1, cim1: '#a9dcc6', cim2: '#bfe8d6', cizgi: '#5a86d8', gok1: '#8f7be0', gok2: '#ffc4d6', dis1: '#e6efff', dis2: '#f7faff', toprak: '#dff3f4', direk: '#a9e4ff', direkSerit: '#ffffff', pano1: '#7fb6f0', pano2: '#a493ea', tribun1: '#9fd0f2', tribun2: '#bfe3fa', kumas: '#ff5f7a', gunes: [.5, .22, -1] },
    bahce: { mod: 2, cim1: '#9ad65a', cim2: '#aee06c', cizgi: '#fffdf2', gok1: '#58bdf0', gok2: '#fff0c4', dis1: '#7fc750', dis2: '#93d45c', toprak: '#d9ab6c', direk: '#fffaf0', direkSerit: '#ff8a2a', pano1: '#ff9ec4', pano2: '#ffd35c', tribun1: '#ffc2d8', tribun2: '#fff0c8', kumas: '#ff5fa8', gunes: [.6, .5, -1] }
  };
  const C = r => new THREE.Color(r), renkler = {}, uMod = { value: 0 }, uZ = { value: 0 };
  ['cim1', 'cim2', 'cizgi', 'dis1', 'dis2', 'toprak', 'gok1', 'gok2', 'direk', 'direkSerit', 'tribun1', 'tribun2', 'kumas'].forEach(k => { renkler[k] = { value: C(VAR.orman[k]) }; });
  const uDY = { value: 0 }, uGun = { value: V(0, .3, -1) };

  /* ---------- küçük biçimler ---------- */
  function birles(L) { // aynı öznitelikli dizinli biçimleri tek ağ yapar
    const P = [], N = [], U = [], I = []; for (const g of L) { const b = P.length / 3, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); U.push(u.getX(i), u.getY(i)); } for (let i = 0; i < g.index.count; i++) I.push(b + g.index.getX(i)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
  }
  function boru(a, b, r, kes, uc) { // uv: (çevre 0..1, uzunluk metre); uçları yuvarlak
    const y = b.clone().sub(a), L = y.length(); y.normalize(); const x = Math.abs(y.y) > .9 ? V(1, 0, 0) : V(0, 1, 0), z = V().crossVectors(x, y).normalize(); x.crossVectors(y, z); const H = uc === 0 ? [[0, .001], [0, 1], [L, 1], [L, .001]] : [[-r, .001], [-r * .7, .72], [0, 1], [L, 1], [L + r * .7, .72], [L + r, .001]], P = [], N = [], U = [], I = [];
    H.forEach(([h, k], j) => { for (let i = 0; i <= kes; i++) { const t = i / kes * 2 * PI, c = cos(t), s = sin(t), v = V().addScaledVector(x, c).addScaledVector(z, s), n = v.clone().multiplyScalar(uc === 0 ? (k < .5 ? 0 : 1) : Math.max(k, .05)).addScaledVector(y, uc === 0 ? (k < .5 ? (j ? 1 : -1) : 0) : j < 2 ? -(1 - k) : j > 3 ? 1 - k : 0).normalize(); P.push(a.x + y.x * h + v.x * r * k, a.y + y.y * h + v.y * r * k, a.z + y.z * h + v.z * r * k); N.push(n.x, n.y, n.z); U.push(i / kes, h); } });
    const m = kes + 1; for (let j = 0; j < H.length - 1; j++) for (let i = 0; i < kes; i++) { const q = j * m + i; I.push(q, q + 1, q + m, q + 1, q + m + 1, q + m); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    { const e = V(P[I[7 * 6] * 3] - 0, 0, 0); void e; const A = i => V(P[I[i] * 3], P[I[i] * 3 + 1], P[I[i] * 3 + 2]), o = (uc === 0 ? 1 : 2) * kes * 6, n = A(o + 1).sub(A(o)).cross(A(o + 2).sub(A(o))), m0 = A(o).sub(a); m0.addScaledVector(y, -m0.dot(y)); if (n.dot(m0) < 0) for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } g.setIndex(I); }
    return g;
  }
  function kutu(w, h, d, r, x, y, z, uv) { // köşeleri yumuşak kutu; uv(yüzün u,v 0..1) → kullanıcı
    const g = new THREE.BoxGeometry(2, 2, 2, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, Y = [w / 2, h / 2, d / 2], q = V();
    for (let i = 0; i < p.count; i++) { const a = [p.getX(i), p.getY(i), p.getZ(i)], o = a.map(k => Math.abs(k) > .9 ? Math.sign(k) : 0); q.set(o[0], o[1], o[2]).normalize(); const K = a.map((k, j) => Math.sign(k) * (Y[j] - r) + q.getComponent(j) * r), on = n.getZ(i) > .5; n.setXYZ(i, q.x, q.y, q.z); p.setXYZ(i, K[0] + x, K[1] + y, K[2] + z); const U = [K[0] / w + .5, K[1] / h + .5]; if (uv) uv(u, i, U, on, K); else u.setXY(i, U[0], U[1]); }
    return g;
  }
  const ag = (g, m, kontur, geri) => { const o = new THREE.Mesh(g, m); if (kontur) MV.konturEkle(o, kontur, geri === undefined ? undefined : { geri }); return o; };

  /* ---------- zemin ---------- */
  const CIM = `
  float bk(vec2 q,vec2 y){ vec2 d=abs(q)-y; return length(max(d,0.))+min(max(d.x,d.y),0.); }
  float cz(vec2 q){ vec2 a=abs(q); float d=abs(bk(q,vec2(13.,8.))); if(a.y<8.) d=min(d,a.x); d=min(d,abs(length(q)-2.4)); d=min(d,length(q)-.13);
    if(a.x<13.){ d=min(d,abs(bk(vec2(a.x-13.,q.y),vec2(4.,5.)))); d=min(d,abs(bk(vec2(a.x-13.,q.y),vec2(1.7,3.5)))); d=min(d,length(vec2(a.x-10.1,q.y))-.13); if(a.x<9.) d=min(d,abs(length(vec2(a.x-10.1,q.y))-1.9)); if(a.y<8.) d=min(d,abs(length(a-vec2(13.,8.))-.8)); }
    return d; }
  float ot(vec2 q,float hu,float pay){ vec2 i=floor(q/hu), d=q-(i+.5+(vec2(hs(i),hs(i+7.3))-.5)*.55)*hu; float v=step(hs(i+3.1),pay), m=0.; for(int k=0;k<3;k++){ float o=float(k)-1., h=-d.y/(.17-.035*abs(o)); float e=d.x-o*.035-o*.05*max(h,0.)*max(h,0.); m=max(m,ks(-.017*(1.-h),-abs(e))*step(0.,h)*step(h,1.)); } return m*v; }`;
  function zemin() {
    const g = new THREE.PlaneGeometry(130, 100); g.rotateX(-PI / 2); g.translate(0, 0, -14);
    const desen = `duz=1.; isl=0.; vec2 q=p.xz, a=abs(q); float uz=length(vG), ya=1.-smoothstep(24.,46.,uz); if(uDY>.5&&(a.x>16.||a.y>9.4)) discard;
      float n1=gr(q*.42+3.), n2=gr(q*1.35+17.), n3=gr(q*vec2(1.6,6.5)), n4=gr(q*vec2(3.4,15.)+5.);
      vec2 w=(vec2(n2,gr(q*1.35+41.))-.5);
      float kn=bk(q+w*.5,vec2(13.7,8.6)), ici=1.-ks(0.,kn);
      /* biçme şeritleri: elle boyanmış gibi hafif oynak kenar */
      float s=(q.x+13.)/2.6+w.x*.10+(n4-.5)*.05, se=abs(fract(s*.5)-.5)*2.-.5, b=smoothstep(-.035,.035,se);
      vec3 k=mix(uC1,uC2,b), d=mix(uD1,uD2,smoothstep(.40,.62,n1*.65+n3*.35));
      k*=.965+.07*smoothstep(.35,.65,n1); d*=.93+.10*smoothstep(.45,.6,n2);
      float fi=smoothstep(.56,.66,n3)*.6+smoothstep(.60,.70,n4)*.4*ya; k=mix(k,min(k*1.10+.015,1.),fi*.55); d=mix(d,min(d*1.12+.015,1.),fi*.6);
      float ko=smoothstep(.60,.72,gr(q*vec2(1.9,8.)+31.))*ya; k*=1.-.055*ko; d*=1.-.09*ko;
      vec3 r=mix(d,k,ici);
      if(uMod<.5){ // orman: yaprakların arasından düşen güneş lekeleri
        float g1=gr(q*.55+vec2(uZ*.05,0.))*.6+gr(q*1.5+vec2(9.,uZ*.09))*.4, gu=smoothstep(.50,.56,g1); r=mix(r*vec3(.90,.92,1.02),r*vec3(1.09,1.06,.92)+vec3(.02,.012,0.),mix(gu,1.,.35)); }
      else if(uMod<1.5){ // kar: buzda paten izleri, çevrede yumuşak kar
        vec2 i=floor(q/3.4), e=q-(i+.5)*3.4; float ra=.9+hs(i)*1.1, iz=abs(length(e-vec2(hs(i+1.)-.5,hs(i+2.)-.5)*1.4)-ra), an=atan(e.y,e.x+.01); r=mix(r,vec3(1.),(1.-ks(.016,iz))*step(.35,sin(an*1.3+hs(i+5.)*6.))*.42*ici*ya);
        float pa=smoothstep(.0,.05,sin(q.x*.55+q.y*.9+n2*1.2)-.86); r=mix(r,vec3(1.),pa*.16*ici); r=mix(r,r*vec3(.86,.89,1.03),(1.-ici)*smoothstep(.52,.60,n1)*.55);
        vec2 j=floor(q/.55); float pr=step(.965,hs(j)); r=mix(r,vec3(1.),pr*(1.-ks(.035,length(q-(j+.5)*.55)))*ya*(.55+.45*sin(uZ*2.+hs(j+4.)*40.))); }
      else { // bahçe: sabah ışığı, kenarda papatyalar
        r=r*(1.+.05*smoothstep(.48,.56,gr(q*.3+vec2(uZ*.03,2.)))); }
      /* aşınmış yerler */
      float as=max(1.-length((vec2(a.x-12.4,q.y))/vec2(1.5,2.9)),(1.-length(q/vec2(1.1,.8)))*.9)+(n2-.5)*.75+(n3-.5)*.35; r=mix(r,mix(uAs,r,.25)*(.96+.08*n4),(smoothstep(.10,.16,as)*.40+smoothstep(.34,.40,as)*.34)*ici);
      /* ot tutamları ve papatyalar */
      if(uMod<.5||uMod>1.5){ float o1=ot(q+w*.12,.92,mix(.55,.20,ici))*ya; r=mix(r,r*vec3(.66,.80,.72),o1*mix(.75,.42,ici)); float o2=ot(q+vec2(.46,.31),1.31,mix(.45,.12,ici))*ya; r=mix(r,min(r*1.22+.03,1.),o2*.6);
        vec2 i=floor(q/.8); if(ici<.5&&hs(i+11.)>mix(.90,.72,step(1.5,uMod))){ vec2 e=q-(i+.5+(vec2(hs(i),hs(i+2.))-.5)*.5)*.8; e.y*=1.25; float l=length(e), y=.075+.018*cos(atan(e.y,e.x)*5.); vec3 cr=hs(i+5.)>.5?vec3(1.,.97,.93):hs(i+6.)>.5?R(255.,190.,215.):R(255.,225.,120.); r=mix(r,r*vec3(.55,.62,.7),(1.-ks(y+.02,length(e-vec2(.0,.025))))*.5*ya); r=mix(r,cr,(1.-ks(y,l))*ya); r=mix(r,R(255.,185.,40.),(1.-ks(.028,l))*ya); } }
      /* tebeşir çizgiler: titrek kenar, içinde fırça dokusu */
      { vec2 e=q+w*.045; float l=cz(e), kal=.060+.022*(n2-.5)+.012*(gr(q*4.+8.)-.5); r=mix(r,r*vec3(.80,.82,.92),(1.-smoothstep(kal,kal+.10,l))*.45*ici); r=mix(r,uCz*(.95+.08*n4),(1.-ks(max(kal,px*.55),l))*(.90+.08*smoothstep(.3,.5,n4))); }
      /* tribün, pano ve kale gölgeleri: yumuşak mor */
      { float gz=smoothstep(-8.35,-9.0,q.y)*(1.-smoothstep(12.8,13.6,a.x)), kl=1.-smoothstep(-.1,.9,bk(vec2(a.x-13.75,q.y+.25),vec2(.55,2.6))); r*=mix(vec3(1.),vec3(.70,.66,.86),max(gz*.75,kl*.42*step(12.9,a.x))); }
      float gu=smoothstep(30.,62.,uz); c=mix(r,mix(r,uGk,.75),gu);`;
    const R0 = renkler, m = MV.boya({ isl: 0, bas: CIM, desen, u: { uC1: R0.cim1, uC2: R0.cim2, uD1: R0.dis1, uD2: R0.dis2, uCz: R0.cizgi, uAs: R0.toprak, uGk: R0.gok2, uMod, uZ, uDY } });
    const o = new THREE.Mesh(g, m); o.name = 'zemin'; o.renderOrder = -50; o.frustumCulled = false; return o;
  }

  /* ---------- gök: renk geçişi, fırça bulut izleri, güneş ---------- */
  function gok() {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { u1: renkler.gok1, u2: renkler.gok2, uG: uGun, uZ },
      vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.9999; }',
      fragmentShader: `varying vec3 vD; uniform vec3 u1,u2,uG; uniform float uZ; float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float gr(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 d=normalize(vD); float h=d.y, a=atan(d.x,-d.z); float n=gr(vec2(a*5.+uZ*.01,h*26.)), n2=gr(vec2(a*2.2-uZ*.006,h*11.+4.));
        float t=smoothstep(-.03,.50,h+(n2-.5)*.07+(n-.5)*.03); vec3 c=mix(u2,u1,t); c=mix(c,mix(c,vec3(1.,.985,.96),.55),smoothstep(.60,.70,n2*.65+n*.35)*.42*smoothstep(-.02,.08,h)*(1.-smoothstep(.4,.7,h)));
        vec3 g=normalize(uG); float r=acos(clamp(dot(d,g),-1.,1.)), v=step(.01,length(uG)); c=mix(c,vec3(1.,.95,.78),(1.-smoothstep(.05,.42,r))*.45*v); c=mix(c,vec3(1.,.97,.80),(1.-smoothstep(.148,.152,r))*.35*v); c=mix(c,vec3(1.,.93,.62),(1.-smoothstep(.092,.095,r))*v); c=mix(c,vec3(1.,.985,.88),(1.-smoothstep(.070,.074,r))*v);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` });
    const o = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 20), m); o.name = 'gok'; o.renderOrder = -100; o.frustumCulled = false; return o;
  }

  /* ---------- kale: direkler + yaylı ağ ---------- */
  const PROF = [[0, KY + DR * .6], [.34, KY + .06], [.70, KY - .04], [1.02, KY * .74], [1.26, KY * .48], [1.42, KY * .22], [KD, .02]], NU = 24, NV = 15, NY = 9; // ağın yandan görünüşü
  function prof(t) { const L = PROF.length - 1, k = Math.min(L - 1e-6, t * L), i = Math.floor(k), f = k - i; return [PROF[i][0] + (PROF[i + 1][0] - PROF[i][0]) * f, PROF[i][1] + (PROF[i + 1][1] - PROF[i][1]) * f]; }
  const KAL = {};
  function direkM() { return MV.boya({ isl: .35, yum: .10, u: { uA: renkler.direk, uB: renkler.direkSerit, uMod }, desen: `float h=vU.y, u=vU.x; c=uA; float n=gr(vec2(u*9.,h*2.2));
      if(uMod<.5){ vec2 i=vec2(floor(u*4.),floor(h*3.2+hs(vec2(floor(u*4.),2.))*2.)); vec2 f=vec2(fract(u*4.),fract(h*3.2+hs(vec2(i.x,2.))*2.)); float e=max(abs(f.x-.5)-.30*hs(i+3.)-.10,abs(f.y-.5)*1.-.055); c=mix(uB,c,ks(.0,e+step(hs(i),.35))); c=mix(c,c*vec3(.93,.87,.82),smoothstep(.5,.7,n)*.7); }
      else if(uMod<1.5){ c=mix(uA,uB,smoothstep(.50,.62,gr(vec2(u*5.+h*1.3,h*3.4)))*.85); c=mix(c,vec3(1.),(1.-ks(.03,abs(fract(h*1.1+u*.6)-.5)))*.8); c=mix(c,c*vec3(.72,.86,1.),smoothstep(.62,.72,n)*.5); isl=.8; }
      else { float s=abs(fract((h+u*.0)/.62)-.5)*.62; c=mix(uB,uA,ks(.155,s)); c=mix(c,c*vec3(.95,.88,.86),smoothstep(.55,.7,n)*.6); }` }); }
  function agM() { return MV.boya({ isl: 0, cift: true, saydam: true, u: { uMod }, desen: `duz=1.; float g=.235; vec2 q=vU/g+vec2(sin(vU.y*7.),sin(vU.x*6.))*.035; vec2 a=abs(fract(q)-.5), w=fwidth(q); vec2 e=.5-a; float ka=.074; vec2 y=max(vec2(ka),w*.62), m=1.-smoothstep(y-w*.6,y+w*.6,e); m*=min(vec2(1.),vec2(ka)/y*1.35);
      float t=max(m.x,m.y), dg=1.-ks(.15,length(e)); t=max(t,dg*step(w.x,.35)); vec2 y2=y+.045; vec2 g2=(1.-smoothstep(y2-w*.6,y2+w*.6,e))*.5; float go=max(g2.x,g2.y); c=mix(R(120.,96.,160.),vec3(1.,.995,.97),clamp(t*1.2,0.,1.)); diffuseColor.a=max(t*.96,go*.62*(1.-smoothstep(.12,.4,w.x))); if(diffuseColor.a<.02) discard;` }); }
  function kale(y, mD, mA) {
    const o = new THREE.Group(), z = KG + DR, r = .055; o.position.x = y * HL; o.name = 'kale' + y; o.scale.x = 1;
    const X = t => V(y * t[0], t[1], 0), L = [boru(V(0, 0, z), V(0, KY + DR, z), DR, 12), boru(V(0, 0, -z), V(0, KY + DR, -z), DR, 12), boru(V(0, KY + DR, -z), V(0, KY + DR, z), DR, 12)];
    for (const k of [-1, 1]) for (let i = 0; i < PROF.length - 1; i += 1) { const a = X(PROF[i]), b = X(PROF[i + 1]); a.z = b.z = k * z; a.y = Math.max(a.y, r); b.y = Math.max(b.y, r); L.push(boru(a, b, r, 7)); } L.push(boru(V(y * KD, r, -z), V(y * KD, r, z), r, 7));
    o.add(ag(birles(L), mD, 3));
    /* ağ yüzeyleri: arka (üstten yere) + iki yan. Her nokta: dinlenme yeri, itilme (3), hız (3), serbestlik */
    const P = [], U = [], I = [], S = [], kom = []; const nokta = (x, yy, zz, u, v, s) => { P.push(x, yy, zz); U.push(u, v); S.push(s); return S.length - 1; };
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const t = j / (NV - 1), a = prof(t), zz = -z + 2 * z * i / (NU - 1); nokta(y * a[0], a[1], zz, zz, t * 3.55, Math.pow(sin(PI * i / (NU - 1)), .55) * Math.pow(sin(PI * Math.min(1, t * .93 + .02)), .5)); }
    const izg = (b, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = b + j * w + i; kom.push([i ? k - 1 : -1, i < w - 1 ? k + 1 : -1, j ? k - w : -1, j < h - 1 ? k + w : -1]); if (i < w - 1 && j < h - 1) I.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); } };
    izg(0, NU, NV);
    for (const q of [-1, 1]) { const b = S.length; for (let j = 0; j < NV; j++) for (let i = 0; i < NY; i++) { const t = j / (NV - 1), a = prof(t), k = i / (NY - 1), yy = a[1]; const x = a[0] * k; nokta(y * x, yy, q * z, x, yy, sin(PI * k) * .75 * sin(PI * Math.min(1, t * .95 + .03))); } izg(b, NY, NV); }
    const g = new THREE.BufferGeometry(), pa = new THREE.Float32BufferAttribute(P, 3); pa.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pa); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I);
    const m = new THREE.Mesh(g, mA); m.renderOrder = 5; m.frustumCulled = false; m.name = 'ag'; o.add(m); const n = S.length;
    return KAL[y] = { yon: y, o, g, pa, P: Float32Array.from(P), D: new Float32Array(n * 3), H: new Float32Array(n * 3), F: new Float32Array(n * 3), S: Float32Array.from(S), kom: Int16Array.from(kom.flat()), n, uyku: true, it: 0, sonT: -9, tit: 0, titT: 0 };
  }
  const KT = (k, x) => k === 'sag' || k === 'onlar' || k > 0 ? 1 : k === 'sol' || k === 'biz' || k < 0 ? -1 : (x || 0) >= 0 ? 1 : -1;
  SAHA.agSalla = function (kale, p, guc) { // top ağa değdi: topun geldiği yönde şişer
    p = p || {}; const k = KAL[KT(kale, p.x)]; if (!k || saat - k.sonT < .12) return; k.sonT = saat; k.uyku = false; k.it = .13; guc = guc === undefined ? 1 : guc > 2 ? guc / 20 : guc;
    const A = .62 + .38 * Math.min(1.4, guc), py = Math.min(2.1, Math.max(.35, p.y || .8)), pz = Math.max(-2.3, Math.min(2.3, p.z || 0)), px = k.yon * 1.15, yan = p.yan ? Math.sign(p.yan) : 0;
    for (let i = 0; i < k.n; i++) { const a = i * 3, dx = (k.P[a] - px) * .55, dy = k.P[a + 1] - py, dz = k.P[a + 2] - pz, w = Math.exp(-(dx * dx + dy * dy + dz * dz) / 1.05) * k.S[i] * A * 1.35; k.F[a] = k.yon * w; k.F[a + 1] = w * .22; k.F[a + 2] = (dz * .10 + yan * .3) * w; }
  };
  SAHA.kaleTitre = function (kale, guc, x) { const k = KAL[KT(kale, x)]; if (k) { k.tit = guc === undefined ? 1 : guc > 2 ? 1 : guc; k.titT = 0; if (k.uyku) { k.uyku = false; for (let i = 0; i < k.n; i++) k.H[i * 3] += k.S[i] * .9 * sin(i * 1.7); } } };
  function agAdim(k, dt) {
    if (k.tit > 0) { k.titT += dt; const a = k.tit * Math.exp(-k.titT * 5), s = k.titT * 46; k.o.rotation.z = a * .035 * sin(s); k.o.position.z = a * .035 * sin(s * 1.3); k.o.rotation.x = a * .012 * cos(s * .9); if (k.titT > 1.2) { k.tit = 0; k.o.rotation.set(0, 0, 0); k.o.position.z = 0; } }
    if (k.uyku || !(dt > 0)) return; const D = k.D, H = k.H, F = k.F, K = k.kom, it = k.it > 0; if (it) k.it -= dt; let en = 0;
    for (let i = 0; i < k.n; i++) { const s = k.S[i]; if (s < .02) continue; const a = i * 3; for (let c = 0; c < 3; c++) { let t = 0, m = 0; for (let j = 0; j < 4; j++) { const q = K[i * 4 + j]; if (q >= 0) { t += D[q * 3 + c]; m++; } } const d = D[a + c]; let f = (t / m - d) * 330 - d * 62 - H[a + c] * 6.2; if (it) f += (F[a + c] - d) * 900 - H[a + c] * 34; H[a + c] += f * dt; } }
    const A = k.pa.array; for (let i = 0; i < k.n; i++) { const a = i * 3; for (let c = 0; c < 3; c++) { if (k.S[i] >= .02) D[a + c] += H[a + c] * dt; A[a + c] = k.P[a + c] + D[a + c]; en += H[a + c] * H[a + c] + D[a + c] * D[a + c] * 20; } if (A[a + 1] < .015) A[a + 1] = .015; }
    k.pa.needsUpdate = true; if (!it && en < .02) { k.uyku = true; D.fill(0); H.fill(0); k.pa.array.set(k.P); }
  }

  /* ---------- kenar panoları: resimler tuvalde boyanır ---------- */
  const PG = 512, PY = 128; let panoT = null, panoC = null;
  function yildiz(c, x, y, r, a) { c.beginPath(); for (let i = 0; i <= 10; i++) { const q = -PI / 2 + i * PI / 5 + (a || 0), k = i % 2 ? r * .52 : r; c.lineTo(x + cos(q) * k, y + sin(q) * k); } c.closePath(); }
  function kalp(c, x, y, r) { c.beginPath(); c.moveTo(x, y + r * .9); c.bezierCurveTo(x - r * 1.5, y - r * .1, x - r * .8, y - r * 1.15, x, y - r * .42); c.bezierCurveTo(x + r * .8, y - r * 1.15, x + r * 1.5, y - r * .1, x, y + r * .9); c.closePath(); }
  const MUR = '#3a2150';
  function dol(c, r, l) { c.fillStyle = r; c.fill(); c.lineWidth = l || 6; c.strokeStyle = MUR; c.lineJoin = 'round'; c.stroke(); }
  const yuv = (c, x, y, rx, ry) => { c.beginPath(); c.ellipse(x, y, rx, ry || rx, 0, 0, 2 * PI); };
  function hayvan(c, mod, x, y) {
    if (mod === 0) { for (const s of [-1, 1]) { yuv(c, x + s * 33, y - 28, 15); dol(c, '#d98d45'); yuv(c, x + s * 33, y - 28, 7); c.fillStyle = '#ffd9a4'; c.fill(); } yuv(c, x, y, 46, 42); dol(c, '#e8a358'); yuv(c, x, y + 15, 21, 16); c.fillStyle = '#ffe6bd'; c.fill(); }
    else if (mod === 1) { yuv(c, x, y, 45, 43); dol(c, '#3c4f8f'); for (const s of [-1, 1]) { yuv(c, x + s * 15, y + 4, 20, 27); c.fillStyle = '#fffaf2'; c.fill(); } }
    else { for (const s of [-1, 1]) { c.save(); c.translate(x + s * 19, y - 36); c.rotate(s * .22); yuv(c, 0, 0, 12, 29); dol(c, '#fff4ee'); yuv(c, 0, 2, 5, 19); c.fillStyle = '#ff9fc0'; c.fill(); c.restore(); } yuv(c, x, y + 8, 43, 37); dol(c, '#fff8f2'); }
    const g = mod === 2 ? 6 : 0; for (const s of [-1, 1]) { yuv(c, x + s * 16, y - 4 + g, 7.5, 9.5); c.fillStyle = MUR; c.fill(); yuv(c, x + s * 16 - 2.5, y - 8 + g, 3); c.fillStyle = '#fff'; c.fill(); yuv(c, x + s * 30, y + 11 + g, 7, 4.5); c.fillStyle = 'rgba(255,110,130,.6)'; c.fill(); }
    if (mod === 1) { c.beginPath(); c.moveTo(x - 11, y + 7); c.quadraticCurveTo(x, y + 1, x + 11, y + 7); c.quadraticCurveTo(x, y + 23, x - 11, y + 7); dol(c, '#ffb12e', 4); } else { yuv(c, x, y + 8 + g, 6, 4.5); c.fillStyle = mod ? '#ff7fa6' : MUR; c.fill(); c.beginPath(); c.arc(x - 6, y + 13 + g, 6, 0, PI); c.arc(x + 6, y + 13 + g, 6, 0, PI); c.strokeStyle = MUR; c.lineWidth = 3.5; c.stroke(); }
  }
  function topCiz(c, x, y, r) { yuv(c, x, y, r); dol(c, '#fffaf0'); c.save(); yuv(c, x, y, r - 3); c.clip(); const b = (px, py, s) => { c.beginPath(); for (let i = 0; i < 5; i++) c.lineTo(px + cos(-PI / 2 + i * 2 * PI / 5) * s, py + sin(-PI / 2 + i * 2 * PI / 5) * s); c.closePath(); c.fillStyle = '#2b3f7d'; c.fill(); }; b(x, y, r * .38); for (let i = 0; i < 5; i++) b(x + cos(-PI / 2 + i * 2 * PI / 5) * r, y + sin(-PI / 2 + i * 2 * PI / 5) * r, r * .33); c.restore(); }
  function panoCiz(t) {
    if (!panoC) { panoC = document.createElement('canvas'); panoC.width = PG * 2; panoC.height = PY * 3; panoT = new THREE.CanvasTexture(panoC); panoT.colorSpace = THREE.SRGBColorSpace; panoT.anisotropy = 4; }
    const c = panoC.getContext('2d'), r = MV.rasgele(5 + t.mod), P = [t.pano1, t.pano2];
    for (let i = 0; i < 6; i++) { const x = (i % 2) * PG, y = Math.floor(i / 2) * PY, mx = x + PG / 2, my = y + PY / 2; c.save(); c.beginPath(); c.rect(x, y, PG, PY); c.clip(); c.fillStyle = P[(i + Math.floor(i / 2)) % 2]; c.fillRect(x, y, PG, PY);
      for (let k = 0; k < 26; k++) { c.globalAlpha = .05 + r() * .07; c.fillStyle = r() > .5 ? '#fff' : '#5a2a78'; const w = 60 + r() * 170; c.beginPath(); c.ellipse(x + r() * PG, y + r() * PY, w, 3 + r() * 7, (r() - .5) * .08, 0, 2 * PI); c.fill(); } c.globalAlpha = 1;
      if (t.mod === 0) { c.strokeStyle = 'rgba(90,45,50,.42)'; c.lineWidth = 3.5; for (let k = 0; k < 6; k++) { const yy = y + 14 + k * 20; c.beginPath(); for (let j = 0; j <= 16; j++) c.lineTo(x + j * 32, yy + sin(j * .7 + k * 2 + i) * 4); c.stroke(); } }
      const g = c.createLinearGradient(0, y, 0, y + PY); g.addColorStop(0, 'rgba(255,255,255,.24)'); g.addColorStop(.25, 'rgba(255,255,255,0)'); g.addColorStop(.7, 'rgba(70,30,110,0)'); g.addColorStop(1, 'rgba(70,30,110,.30)'); c.fillStyle = g; c.fillRect(x, y, PG, PY);
      const kr = '#fff6e2', yn = s => { for (const q of [-1, 1]) s(mx + q * 150); };
      if (i === 0 || i === 3) { yildiz(c, mx, my + 3, 46); dol(c, '#ffd23a'); yn(X => { yildiz(c, X, my + 4, 22, .2); dol(c, kr, 5); }); }
      else if (i === 1 || i === 4) { hayvan(c, t.mod, mx, my + (t.mod === 2 ? 14 : 4)); yn(X => { if (t.mod === 1) { c.strokeStyle = '#fff'; c.lineWidth = 6; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(X + cos(k * PI / 3) * 24, my + sin(k * PI / 3) * 24); c.lineTo(X - cos(k * PI / 3) * 24, my - sin(k * PI / 3) * 24); c.stroke(); } } else { yuv(c, X, my + 10, 15, 13); c.fillStyle = kr; c.fill(); for (const [a, b] of [[-19, -4], [-7, -15], [7, -15], [19, -4]]) { yuv(c, X + a, my + b, 6.5, 8); c.fill(); } } }); }
      else if (i === 2) { kalp(c, mx, my, 42); dol(c, '#ff6b8f'); yn(X => { kalp(c, X, my + 2, 19); dol(c, kr, 5); }); }
      else { topCiz(c, mx, my, 44); yn(X => { yuv(c, X, my, 13); dol(c, kr, 5); }); } c.restore(); }
    panoT.needsUpdate = true;
  }
  function panolar() {
    const L = [], w = 2.18, uv = no => (u, i, U, on) => { const s = no % 2, r = Math.floor(no / 2); if (on) u.setXY(i, (s + .02 + .96 * U[0]) / 2, 1 - (r + 1 - (.04 + .92 * U[1])) / 3); else u.setXY(i, (s + .5 + (U[0] - .5) * .9) / 2, 1 - (r + (U[1] > .5 ? .10 : .93)) / 3); };
    for (let i = 0; i < 13; i++) L.push(kutu(w, .56, .18, .06, (i - 6) * 2.24, .31, -8.95, uv(i * 5 % 6)));
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const g = kutu(w, .56, .18, .06, 0, .31, 0, uv((i * 5 + 2) % 6)); g.rotateY(-s * PI / 2); g.translate(s * 15.5, 0, (i - 3) * 2.24 - .9); L.push(g); }
    const m = MV.boya({ isl: .1, yum: .12, map: null, u: { uPn: { value: panoT }, uMod }, desen: `c=texture2D(uPn,vU).rgb; if(uMod>.5&&uMod<1.5){ float k=.475+.035*sin(p.x*5.+p.z*5.)+.02*sin(p.x*11.+p.z*13.); c=mix(c,R(214.,226.,250.),ks(k-.022,p.y)); c=mix(c,vec3(1.),ks(k,p.y)); } duz=.35; c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.92);` });
    return ag(birles(L), m, 3);
  }

  /* ---------- tribün: ormanda kütük, karda buz blok, bahçede boyalı tahta ---------- */
  const TRB = {}, trM = {};
  function tribun(mod) {
    if (TRB[mod]) return TRB[mod]; const L = [], w = 7.6;
    for (const s of [-1, 1]) { const x = s * 7.55; for (let k = 0; k < 3; k++) { const y = .5 + k * .6, z = -10.12 - k * .9;
      if (mod === 0) { for (let j = 0; j <= k * 2; j++) L.push(boru(V(x - w / 2 - .12 * ((j + k) % 2), .22 + j * .3 + (k ? .02 : 0), z + .30), V(x + w / 2 + .10 * ((j + k + 1) % 2), .22 + j * .3 + (k ? .02 : 0), z + .30), .20, 10, 0)); L.push(kutu(w - .1, .14, .95, .05, x, y - .08, z)); }
      else if (mod === 1) { const n = 6, g = w / n; for (let i = 0; i < n; i++) L.push(kutu(g - .03, y, .93, .09, x - w / 2 + (i + .5) * g, y / 2, z)); }
      else { L.push(kutu(w, .13, .98, .05, x, y - .065, z)); const n = 15, g = w / n; for (let i = 0; i < n; i++) L.push(kutu(g - .02, .52, .10, .035, x - w / 2 + (i + .5) * g, y - .39, z + .40)); } } }
    const g = birles(L), u = { uA: renkler.tribun1, uB: renkler.tribun2 }, d = [
      `float b=step(.001,abs(vNo.x)-.7); float h=p.x, t=gr(vec2(h*.9,p.y*17.+p.z*9.)); c=mix(uA,uB,smoothstep(.38,.62,t)); c=mix(c,c*vec3(.62,.52,.62),(1.-ks(.05,abs(gr(vec2(h*.7+3.,p.y*11.+p.z*8.))-.5)))*.55); if(b>.5){ float r=length(vec2(fract((p.y-.07)/.3)-.5,(fract((p.z+10.27)/.9)-.5)*3.)); c=mix(R(255.,222.,160.),R(214.,150.,86.),step(.5,fract(r*4.))); } if(vNo.y>.8) c=mix(c,uB*1.08,.35);`,
      `float i=floor(p.x/1.2667+9.), t=gr(p.xy*vec2(1.6,2.6)+i*3.); c=mix(uA,uB,smoothstep(.40,.60,t)); c=mix(c,vec3(1.),smoothstep(.02,.0,abs(fract(p.x*.55+p.y*.8+hs(vec2(i,1.)))-.5)-.035)*.45); float us=p.y-floor((p.y-.5)/.6+.02)*.6-.5; float ka=max(ks(.5,vNo.y),0.); float y0=p.z>-10.54?.5:p.z>-11.44?1.1:1.7, k=y0-.10-.035*sin(p.x*7.)-.02*sin(p.x*17.); c=mix(c,R(206.,220.,250.),ks(k-.03,p.y)); c=mix(c,vec3(1.),ks(k,p.y)); isl=.3;`,
      `float i=floor((p.x+20.)/.50667+.002), t=gr(vec2(p.x*9.,p.y*2.)); c=vNo.y>.7||fract(p.y/.6-.5/.6)>.75?uB:mix(mod(i,2.)<.5?uA:vec3(1.,.985,.95),uB,.12); c*=.93+.09*smoothstep(.4,.6,t); if(vNo.y>.7){ float n=gr(vec2(p.x*1.1,p.z*14.)); c*=.93+.09*smoothstep(.4,.6,n);}`][mod];
    trM[mod] = MV.boya({ isl: .1, yum: .12, u, desen: d + ` float y1=p.z>-10.54?.5:p.z>-11.44?1.1:1.7; c*=mix(vec3(.62,.58,.78),vec3(1.),smoothstep(y1-1.1,y1-.10,p.y)); c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.86);` });
    return TRB[mod] = ag(g, trM[mod], 2.4);
  }
  /* ---------- köşe bayrakları (kendi ekseninde döner) + tribün üstünde küçük flamalar ---------- */
  let bay = null; const bM = new THREE.Matrix4(), bQ = new THREE.Quaternion(), YE = V(0, 1, 0), bP = V(), bO = V(1, 1, 1), KOS = [[-13, -8], [13, -8], [-13, 8], [13, 8]];
  function bayrak() {
    const f = new THREE.BufferGeometry(), P = [], N = [], U = [], I = [], n = 6; for (const y of [1, -1]) for (let i = 0; i <= n; i++) for (let j = 0; j < 2; j++) { const t = i / n; P.push(.03 + t * .46, .98 - (j ? .34 - t * .15 : t * .13), sin(t * 4.2) * .06 * t + y * .012); N.push(-cos(t * 4.2) * .4 * y, 0, y); U.push(5 + t, j); }
    for (let y = 0; y < 2; y++) for (let i = 0; i < n; i++) { const a = y * (n + 1) * 2 + i * 2; y ? I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    f.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); f.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); f.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); f.setIndex(I);
    const g = birles([boru(V(0, 0, 0), V(0, 1.02, 0), .032, 8), f]), m = MV.boya({ isl: .2, yum: .1, u: { uK: renkler.kumas }, desen: 'if(vU.x>4.){ c=uK; c=mix(c,vec3(1.,.97,.88),1.-ks(.085,length((vU-vec2(5.36,.5))*vec2(.46,.26)))); } else c=mix(vec3(1.,.97,.90),uK,step(.5,fract(p.y*3.2)));' });
    bay = new THREE.InstancedMesh(g, m, 4); bay.frustumCulled = false; MV.konturEkle(bay, 2.4); return bay;
  }
  function flama() { // tribünün arkasında ipte üçgen bayrakçıklar
    const P = [], N = [], U = [], I = [], pus = (a, u) => { P.push(...a); N.push(0, 0, 1); U.push(...u); return P.length / 3 - 1; };
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const x0 = s * 7.55 - 3.8 + k * 3.8, n = 9, y = t => 3.05 - .42 * sin(PI * t); for (let i = 0; i < n; i++) { const a = (i + .12) / n, b = (i + .88) / n, m = (a + b) / 2; I.push(pus([x0 + a * 3.8, y(a), -12.72], [i + k * 9, 0]), pus([x0 + m * 3.8, y(m) - .34, -12.70], [i + k * 9, 1]), pus([x0 + b * 3.8, y(b), -12.72], [i + k * 9, 0])); }
      for (let i = 0; i < 12; i++) { const a = i / 12, b = (i + 1) / 12, q = [pus([x0 + a * 3.8, y(a) + .02, -12.72], [-1, 0]), pus([x0 + a * 3.8, y(a) - .02, -12.72], [-1, 0]), pus([x0 + b * 3.8, y(b) + .02, -12.72], [-1, 0]), pus([x0 + b * 3.8, y(b) - .02, -12.72], [-1, 0])]; I.push(q[0], q[1], q[2], q[1], q[3], q[2]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const L = [ag(g, MV.boya({ isl: 0, cift: true, desen: 'duz=.8; float i=mod(floor(vU.x+.5),4.); c=vU.x<-.5?R(60.,34.,80.):i<.5?R(255.,150.,70.):i<1.5?R(255.,216.,96.):i<2.5?R(120.,200.,236.):R(255.,140.,180.); if(vU.x>-.5) c*=.90+.12*vU.y;' }))];
    const D = []; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) D.push(boru(V(s * 7.55 - 3.8 + k * 3.8, 0, -12.75), V(s * 7.55 - 3.8 + k * 3.8, 3.1, -12.75), .06, 8)); L.push(ag(birles(D), direkM(), 2)); const o = new THREE.Group(); L.forEach(k => o.add(k)); return o;
  }

  /* ---------- kurulum, tema ---------- */
  let saat = 0, kuruldu = null, yerG = {}, yerS = {}, tG = null, istek = 0;
  SAHA.kur = function () { return kuruldu || (kuruldu = (async function () {
    const G = SAHA.grup = new THREE.Group(); G.name = 'saha'; (window.SAHNE && SAHNE.sahne || MV.ctx.sahne).add(G); panoCiz(VAR.orman);
    G.add(gok()); G.add(zemin()); await MV.nefes(); const d = direkM(), a = agM(); G.add(kale(1, d, a).o, kale(-1, d, a).o); await MV.nefes(); G.add(panolar()); G.add(bayrak()); await MV.nefes(); G.add(flama()); tG = new THREE.Group(); G.add(tG); bayrakAdim();
    if (window.SEYIRCI) SEYIRCI.kur(G).catch(e => hata('seyirci', e));
  })()); };
  function boyaKoy(ad) {
    const t = Object.assign({}, VAR[ad] || VAR.orman), y = YER.liste[ad], r = y && y.renk || {}; if (r.dis && !r.dis1) { t.dis1 = r.dis; t.dis2 = C(r.dis).lerp(C('#ffffff'), .18); } for (const k in r) if (r[k] !== undefined) t[k] = r[k];
    for (const k in renkler) if (t[k]) renkler[k].value.set(t[k]); const h = k => '#' + C(k).getHexString(); t.pano1 = h(t.pano1); t.pano2 = h(t.pano2);
    uMod.value = t.mod; uDY.value = t.disYok ? 1 : 0; if (t.gunes) uGun.value.set(...t.gunes); else uGun.value.set(0, 0, 0); panoCiz(t); tG.clear(); tG.add(tribun(t.mod));
    if (window.SEYIRCI) { SEYIRCI.U.uSis.value.set(t.gok2); SEYIRCI.U.uRenk.value.set(t.mod === 1 ? '#f1f0ff' : t.mod === 0 ? '#fff4e6' : '#ffffff'); }
  }
  /* yeri göstermeden arka planda kurar */
  SAHA.hazirla = function (ad) {
    ad = SAHA.esle[ad] || ad; if (yerS[ad]) return yerS[ad]; const y = YER.liste[ad]; if (!y) return Promise.resolve();
    return yerS[ad] = (async function () { await SAHA.kur(); const g = yerG[ad] = new THREE.Group(); g.name = 'yer_' + ad; g.visible = false; SAHA.grup.add(g); try { await y.kur(g); y.hazir = true; if (MV.isitParca && window.SAHA.temaAdi) await MV.isitParca(g); } catch (e) { hata('yer ' + ad, e); } })();
  };
  SAHA.tema = async function (ad) {
    ad = SAHA.esle[ad] || ad; if (!VAR[ad] && !YER.liste[ad]) ad = 'orman'; const no = ++istek; await SAHA.kur(); await SAHA.hazirla(ad); if (no !== istek) return; if (SAHA.temaAdi === ad) return;
    SAHA.surprizBitir(); SAHA.temaAdi = ad; boyaKoy(ad); for (const k in yerG) yerG[k].visible = k === ad;
  };
  /* ---------- sürpriz ---------- */
  let sur = null;
  SAHA.surpriz = function (tur) { const y = YER.liste[SAHA.temaAdi]; if (sur || !y || !y.surpriz) return false; try { y.surpriz.baslat(tur); sur = { y, tur: tur || y.surpriz.tur || y.ad, t: 0 }; OLAY.emit('surpriz', { tur: sur.tur, evre: 'basla' }); return true; } catch (e) { hata('surpriz', e); sur = null; return false; } };
  SAHA.surprizBitir = function () { if (!sur) return; const s = sur; sur = null; try { if (s.y.surpriz.bitir) s.y.surpriz.bitir(); } catch (e) { hata('surpriz', e); } OLAY.emit('surpriz', { tur: s.tur, evre: 'bitti' }); };
  SAHA.surprizAcik = () => !!sur;
  SAHA.surprizEtki = function (o) { return sur && sur.y.surpriz.etki ? sur.y.surpriz.etki(o) || null : null; };
  SAHA.alkis = function (g, sn) { if (window.SEYIRCI) SEYIRCI.alkis(g, sn); }; SAHA.dalga = function () { if (window.SEYIRCI) SEYIRCI.dalga(); };
  function bayrakAdim() { for (let i = 0; i < 4; i++) { bQ.setFromAxisAngle(YE, .15 + .32 * sin(saat * 1.6 + i * 1.7) + .10 * sin(saat * 4.3 + i)); bM.compose(bP.set(KOS[i][0], 0, KOS[i][1]), bQ, bO); bay.setMatrixAt(i, bM); } bay.instanceMatrix.needsUpdate = true; }
  SAHA.guncelle = function (dt) {
    if (!bay) return; saat += dt; uZ.value = saat; bayrakAdim(); agAdim(KAL[1], dt); agAdim(KAL[-1], dt); if (window.SEYIRCI) SEYIRCI.guncelle(dt); dalgaSay -= dt; if (dalgaSay < 0) { dalgaSay = 26 + MV.rnd() * 16; SAHA.dalga(); }
    const y = YER.liste[SAHA.temaAdi]; if (y && y.hazir && y.guncelle) try { y.guncelle(dt); } catch (e) { hata('yer ' + y.ad, e); y.guncelle = null; }
    if (sur) { sur.t += dt; let b = false; try { const s = sur.y.surpriz; b = s.guncelle ? s.guncelle(dt) === true : false; if (s.aktif === false && sur.t > .1) b = true; } catch (e) { hata('surpriz', e); b = true; } if (b || sur && sur.t > 30) SAHA.surprizBitir(); }
  };
  let dalgaSay = 14;
  SAHA.sifirla = function () { SAHA.surprizBitir(); for (const y of [1, -1]) { const k = KAL[y]; if (k) { k.D.fill(0); k.H.fill(0); k.pa.array.set(k.P); k.pa.needsUpdate = true; k.uyku = true; } } };
  SAHA._kale = KAL;

  function bagla() {
    const on = window.OLAY && OLAY.on ? OLAY.on.bind(OLAY) : MV.on, A = SAHA.alkis;
    on('ag', v => SAHA.agSalla(v && v.kale, v, v && v.guc)); on('direk', v => { SAHA.kaleTitre(undefined, 1, v && v.x); A(.5, 1.2); });
    on('gol', v => { A(v && v.takim === 'onlar' ? .5 : 1, v && v.takim === 'onlar' ? 2 : 5.5); }); on('kurtaris', () => A(.6, 1.4)); on('calim', () => A(.7, 1.3)); on('yildizSutu', () => A(1, 2.2)); on('kupa', () => A(1, 14)); on('sevincDokun', () => A(1, 1.4));
    on('vurus', v => { if (v && (v.tur === 'sut' || v.tur === 'yildiz')) A(.45, 1.1); }); on('duduk', () => A(.7, 1.6)); on('surpriz', v => { if (v && v.evre === 'basla') { A(.8, 2); SAHA.dalga(); } });
    /* giriş ekranı açılınca öteki yerler arka planda, nefes nefes hazırlanır: rakip değişince beklenmez */
    on('acildi', () => { (async () => { for (const ad of ['orman', 'kar', 'bahce']) { await MV.nefes(0); await SAHA.hazirla(ad); await MV.nefes(0); tribun(VAR[ad].mod); } })().catch(e => hata('saha hazırlık', e)); });
    on('durum', d => { d = d && d.durum || d; if (d === 'tanitim' || d === 'devre') SAHA.dalga(); }); on('rakip', ad => { SAHA.tema(ad && ad.ad || ad).catch(e => hata('tema', e)); });
  }
  if (window.FUTBOL && FUTBOL.sistem) { bagla(); FUTBOL.sistem('saha', { sira: 40, async kur() { await SAHA.kur(); const q = MV.q && MV.q.get('rakip'); if (!SAHA.temaAdi) await SAHA.tema(q || 'ayi'); }, guncelle(dt) { SAHA.guncelle(dt); }, sifirla() { SAHA.sifirla(); } }); }
  else SAHA._bagla = bagla;
})();
