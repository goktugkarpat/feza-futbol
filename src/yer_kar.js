/* Yer "kar" (penguenler): pembe-mor akşamüstü, buz kubbesi, kardan adamlar, donmuş gölcükte patenciler, yumuşak kuzey ışığı. Sürpriz: yuvarlanan dev kartopu. Sahibi: yer_kar ajanı.
   YER.tanim('kar', …). Metre; saha |x|≤13, |z|≤8. Oyun kamerası eğik olduğundan uzak kenarda ilk ~2,5 m görünür: dekor alçak ve sahaya yakın durur; dağ ve gök yalnız yakın planlarda çıkar. */
(function () {
  'use strict';
  const INCE = false;                                                 // süs parçalarının ayrıntısı: maç kadrajında fark görülmediği için iki ayarda da sade
  const PI = Math.PI, sin = Math.sin, cos = Math.cos, kis = MV.kis, yum = MV.yum, yak = MV.yak, C3 = h => new THREE.Color(h), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const MU = '#2b1540', ORTA = '#4a4c98', UZ = '#7a88cc', F = (a, n) => new THREE.Float32BufferAttribute(a, n);
  const gur = (() => { const h = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }; return (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; }; })();
  /* ---------- arazi: sahanın çevresi düz kar, uzaklaştıkça tepeler ---------- */
  const SX = 15.65, SZ = 9.05, GX = 20.2, GZ = -6.2, GA = 2.9, GB = 2.0, GOLY = .03;    // göl elipsi
  function yuk(x, z) {
    const dx = Math.max(Math.abs(x) - SX, 0), dz = Math.max(Math.abs(z) - SZ, 0), d = Math.hypot(dx, dz); if (d <= 0) return -.05;
    let y = -.05 + yum(0, .7, d) * (.23 + .10 * sin(x * .9 + z * .4) * sin(z * .7 - x * .3) + .05 * sin(x * 1.9));
    const a = Math.atan2(x, -z); y += yum(11, 42, d) * (3.4 + 1.8 * sin(a * 3 + 1) + 1.1 * sin(a * 7)) + .05 * Math.max(0, d - 14) * (z > 0 ? .5 : 1);
    const g = Math.hypot((x - GX) / GA, (z - GZ) / GB), ic = 1 - yum(.9, 1.18, g); return y * (1 - ic) - .10 * ic + .14 * yum(1.02, 1.2, g) * (1 - yum(1.2, 1.55, g));
  }

  /* ---------- parça birleştirici: uv.x = renk sırası, uv.y = koyuluk payı ---------- */
  const PAL = ['#ffffff', '#87584f', '#ffffff', '#d29a6a', '#b97a58', '#dd4a62', '#949abf', '#ffd873', '#f6e2c8', '#3f9f7c', '#f05c6c', '#ffc94d', '#46a798', '#8d6478', '#b4e4fa', '#5fabc0', '#df8f8c', '#2b1540', '#ff9640', '#7d5fd6', '#ffffff', '#e9b354', '#ffffff', '#ffffff'];
  class Yigin {
    constructor() { this.P = []; this.N = []; this.U = []; this.I = []; this.m = null; }
    yer(x, y, z, s, ry, rz) { this.m = D(x, y, z, s, ry, rz); return this; }
    ekle(g, r, m, ao) { if (m) g.applyMatrix4(m); if (this.m) g.applyMatrix4(this.m); if (!g.attributes.normal) g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, b = this.P.length / 3; for (let i = 0; i < p.count; i++) { this.P.push(p.getX(i), p.getY(i), p.getZ(i)); this.N.push(n.getX(i), n.getY(i), n.getZ(i)); this.U.push(r, ao === undefined ? 1 : ao < 0 ? g.attributes.uv.getY(i) : ao); } const x = g.index, c = x ? x.count : p.count; for (let i = 0; i < c; i++) this.I.push(b + (x ? x.getX(i) : i)); g.dispose(); return this; }
    ham(g, m, f) { const n = m.clone().multiply(new THREE.Matrix4()), o = g.clone().applyMatrix4(n), p = o.attributes.position, q = o.attributes.normal, u = o.attributes.uv, b = this.P.length / 3; for (let i = 0; i < p.count; i++) { const r = Math.round(u.getX(i)); this.P.push(p.getX(i), p.getY(i), p.getZ(i)); this.N.push(q.getX(i), q.getY(i), q.getZ(i)); this.U.push(f && f[r] !== undefined ? f[r] : r, u.getY(i)); } const x = o.index; for (let i = 0; i < x.count; i++) this.I.push(b + x.getX(i)); o.dispose(); return this; } // hazır parçayı renk sırasını koruyarak (f ile değiştirerek) katar
    geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', F(this.P, 3)); g.setAttribute('normal', F(this.N, 3)); g.setAttribute('uv', F(this.U, 2)); g.setIndex(this.I); g.computeBoundingSphere(); return g; }
  }
  function D(x, y, z, s, ry, rz, rx) { const v = Array.isArray(s) ? V3(s[0], s[1], s[2]) : V3(s || 1, s || 1, s || 1); return new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')), v); }
  function egri(P, k) { const L = [], n = P.length; for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n], t1 = b[2] ? [0, 0] : [(c[0] - a[0]) / 2, (c[1] - a[1]) / 2], t2 = c[2] ? [0, 0] : [(d[0] - b[0]) / 2, (d[1] - b[1]) / 2]; for (let j = 0; j < k; j++) { const t = j / k, u = t * t, v = u * t, h1 = 2 * v - 3 * u + 1, h2 = v - 2 * u + t, h3 = 3 * u - 2 * v, h4 = v - u; L.push([b[0] * h1 + t1[0] * h2 + c[0] * h3 + t2[0] * h4, b[1] * h1 + t1[1] * h2 + c[1] * h3 + t2[1] * h4]); } } return L; }
  const sekil = L => { const s = new THREE.Shape(); L.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); return s; };
  const kati = (L, z0, dr, pah, adim) => new THREE.ExtrudeGeometry(sekil(L), { depth: dr - 2 * pah, bevelEnabled: pah > 0, bevelThickness: pah, bevelSize: pah, bevelOffset: -pah, bevelSegments: INCE ? 3 : 1, steps: adim || 1 }).translate(0, 0, z0 + pah);
  const kutu = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  function kivir(g, f) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = f(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, q[0], q[1], q[2]); } g.computeVertexNormals(); return g; }
  function donel(H, n, yay) { // yay: yalnız önden ±yay (iPad'de arka yüz kurulmaz)
    if (yay) { const P = [], I = [], m = H.length; H.forEach(f => { for (let j = 0; j <= n; j++) { const a = -yay + 2 * yay * j / n, q = f(a); P.push(sin(a) * q[0], q[1], cos(a) * q[0]); } }); for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + 1, c = a + n + 1; I.push(a, c, b, b, c, c + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', F(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }
    // halkalar yukarıdan aşağı: [(açı) → [yarıçap, y]]
    const P = [], I = [], m = H.length; H.forEach(f => { for (let j = 0; j < n; j++) { const a = 2 * PI * j / n, q = f(a); P.push(sin(a) * q[0], q[1], cos(a) * q[0]); } });
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, e = b + n; I.push(a, c, b, b, c, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', F(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  const tumsek = (r, k, d) => new THREE.SphereGeometry(1, INCE ? 18 : 8, INCE ? 9 : 4, 0, 2 * PI, 0, PI * .56).scale(r, k, d || r * .8);

  /* ---------- boya: sis (uzaklık) desenin içinde ---------- */
  const uZ = { uT: { value: 0 } }, uPal = { value: PAL.map(C3) };
  const DESEN = `int i=int(vU.x+.5); if(i>0) c=uPal[i]; vec3 nn=normalize(vN); if(!gl_FrontFacing) nn=-nn; float br=gr(p.xy*2.3+p.z*1.7)*.6+gr(p.xy*7.1-p.z*3.)*.4-.5;
    float d1=dot(nn,vec3(-.50,.72,.48))+br*(i==2?.07:.16), a1=ks(-.18,d1), b1=ks(.30,d1), fr1=1.-max(dot(nn,normalize(-vG)),0.);
    if(i==2){ vec3 k=mix(R(150.,172.,232.),R(205.,220.,252.),a1); k=mix(k,R(255.,251.,248.),b1); c=mix(k,R(255.,226.,222.),ks(.62,d1)*(1.-ks(.92,d1))*.35); }
    else if(i==22){ float s=dot(nn,normalize(vec3(-.42,.88,.12)))+br*.10; c=mix(R(166.,186.,240.),R(203.,218.,252.),ks(.50,s)); c=mix(c,R(233.,240.,255.),ks(.72,s)); c=mix(c,R(253.,251.,255.),ks(.88,s)); }
    else if(i==23){ c=mix(R(70.,140.,170.),R(150.,208.,224.),clamp(vU.y+br*.3,0.,1.)); c=mix(c,R(240.,250.,255.),ks(.55,vU.y+br*.5)); }
    else if(i==7){ c=mix(R(255.,168.,84.),R(255.,232.,150.),smoothstep(-.5,.7,br+nn.y+.35)); }
    else if(i==14){ c=mix(R(108.,160.,226.),R(176.,222.,250.),a1); c=mix(c,R(232.,250.,255.),b1); c=mix(c,vec3(1.),ks(.62,gr(vec2(p.x*4.+p.y*2.,p.y*.7+p.z)))*.35); }
    else { if(i==4||i==15||i==16||i==3||i==1){ float s=(i==4||i==15||i==16)?p.y*2.6:(p.x+p.z*.7)*2.4, q=abs(fract(s)-.5); c*=.90+.16*hs(vec2(floor(s),3.))+.10*(gr(vec2(p.x*(i>3?.8:5.),p.y*(i>3?9.:1.2)))-.5); if(i!=3&&i!=1) c*=1.-.30*ks(.43,q); }
      if(i==6){ vec2 q=p.xy*vec2(1.6,2.6); q.x+=floor(q.y)*.5; vec2 e=abs(fract(q)-.5); c*=.88+.22*hs(floor(q)); c*=1.-.25*max(ks(.43,e.x),ks(.42,e.y)); }
      if(i==12){ c=mix(R(38.,122.,128.),R(98.,200.,168.),clamp(vU.y+br*.35,0.,1.)); c*=1.-.16*ks(.70,gr(vec2(atan(p.x,p.z)*9.,p.y*3.))); }
      vec3 g1=doy(c,1.15)*vec3(.50,.50,.80)+vec3(.0,.005,.04), o1=doy(c,1.08)*vec3(.82,.83,.96); c=mix(mix(g1,o1,a1),c,b1); c=mix(c,min(c*1.2+.05,1.),ks(.80,d1)*.7); if(i==10||i==5||i==18||i==0||i==19) c=mix(c,vec3(1.),ks(.955,dot(nn,normalize(vec3(-.4834,.6961,.5317)+normalize(-vG))))*.85); }
    if(i!=7) c*=mix(.72,1.,vU.y>1.?1.:(i==12||i==23?1.:vU.y)); c=mix(c,uSisR,uSis); duz=1.;`;
  const boya = (sis, ek) => MV.boya(Object.assign({ isl: 0, desen: DESEN, u: { uPal, uSis: { value: sis }, uSisR: { value: C3('#d2cbf2') } } }, ek));
  const cizgi = (ag, kalin, renk, geri) => { ag.geometry.computeBoundingBox(); const b = ag.geometry.boundingBox, q = b.max.clone().sub(b.min), boy = Math.max(q.x, q.y, q.z) / 2; const k = MV.konturEkle(ag, kalin, { renk: C3(renk), geri: (geri === undefined ? .05 : geri) / boy }); k.frustumCulled = false; return k; };

  const ORT = `float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float gr(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
  float ks(float e,float x){ float w=fwidth(x)*.8+1e-5; return smoothstep(e-w,e+w,x); }
  vec3 R(float r,float g,float b){ vec3 v=vec3(r,g,b)/255.; return mix(v/12.92,pow((v+.055)/1.055,vec3(2.4)),step(.04045,v)); }
  float dit(){ return (fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/200.; }
  vec3 kuzey(vec2 q,float t,float g){ // perde perde kuzey ışığı; q.x yatay, q.y 0 (ufuk) .. 1 (üst)
    vec3 r=vec3(0.); for(int i=0;i<2;i++){ float f=float(i), x=q.x*(1.+f*.35)+f*3.7, m=.47+f*.19+.15*sin(x*1.15+t*.05+f*2.)+.06*sin(x*2.9-t*.08+f), h=q.y-m, y=h+.05*(gr(vec2(x*5.+t*.05,f))-.5);
      float isin=.50+.50*gr(vec2(x*15.+t*.16+f*9.,t*.07))*gr(vec2(x*5.-t*.10,4.+f))*1.9, a=smoothstep(-.035,.03,y)*exp(-max(y,0.)*(4.2-f*.6))*isin*(.55+.45*sin(x*.9+t*.06+f*4.));
      vec3 k=mix(R(96.,248.,176.),R(206.,130.,250.),smoothstep(.03,.30,y)); r+=k*max(a,0.)*(.95-f*.3); } return r*g*1.25; }
  `;
  const gerec = (v, f, u, ek) => new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign({ uT: uZ.uT, uGuc: uGuc }, u), vertexShader: v, fragmentShader: 'precision highp float; uniform float uT,uGuc;\n' + ORT + f, toneMapped: false }, ek)), uGuc = { value: .85 };

  /* ---------- kuzey ışığı: sahanın gök kubbesinin üstüne saydam örtü (kubbe SAHA'nındır) ---------- */
  function gokKur(g) {
    const m = gerec(`varying vec3 vD; void main(){ vec4 q=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=(inverse(viewMatrix)*vec4(q.xyz/q.w,0.)).xyz; gl_Position=vec4(position.xy,.99999,1.); }`,
      `varying vec3 vD; void main(){ vec2 e=vec2(atan(vD.x,-vD.z),vD.y/length(vD.xz)); if(e.y<.02) discard; float y=e.y/.42;
        vec2 s=e*46.; vec2 i=floor(s); float h=hs(i); vec2 o=fract(s)-.5-(vec2(hs(i+3.),hs(i+7.))-.5)*.6; float yl=step(.90,h)*smoothstep(.62,.95,y)*(.6+.4*sin(uT*(1.+h*2.)+h*80.))*(1.-smoothstep(.03,.03+.05*fract(h*37.),length(o)));
        vec3 a=kuzey(vec2(e.x*3.,y*.95+.16),uT,uGuc); float ag=clamp(max(a.g,a.b)*.95,0.,.80)*.55; vec3 c=min(a/max(max(a.g,max(a.r,a.b)),.001)*1.02,1.); gl_FragColor=vec4(mix(c,vec3(1.),yl),max(ag,yl));
        #include <colorspace_fragment>
      }`, {}, { depthWrite: false, transparent: true });
    const q = new THREE.BufferGeometry(); q.setAttribute('position', F([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const o = new THREE.Mesh(q, m); o.frustumCulled = false; o.renderOrder = -95; o.name = 'kuzey'; g.add(o);
  }
  let bulut = null; const BL = [[-70, 40, 20, 5.2, 1], [-14, 47, 15, 3.6, 2], [26, 37, 18, 4.4, 3], [74, 45, 21, 5.4, 4]];
  function bulutKur(g) {
    const m = gerec(`varying vec2 vU; varying float vFh; void main(){ vU=uv; vFh=floor(instanceMatrix[2][2]+.5); mat4 k=instanceMatrix; k[2][2]=1.; gl_Position=projectionMatrix*modelViewMatrix*k*vec4(position,1.); }`,
      `varying vec2 vU; varying float vFh; void main(){ float vF=floor(vFh+.5); vec2 q=(vU-.5)*vec2(4.4,2.45); float d=9., ds=9., di=9.; for(int i=0;i<9;i++){ float f=float(i), u=(f-4.)/4., x=u*1.62+(hs(vec2(f,vF))-.5)*.20, r=.24+.40*(1.-u*u)*(.72+.5*hs(vec2(f+4.,vF))); vec2 o=q-vec2(x,-.62+r*.80); float l=length(o)-r; d=min(d,l); ds=min(ds,length(o-vec2(-.09,.13)*r*2.)-r*.86); di=min(di,length(o-vec2(-.16,.22)*r*1.6)-r*.52); }
        d=max(d,-.86-q.y+.03*sin(q.x*5.+vF)); float w=fwidth(d)*1.2; float fz=(gr(q*5.+vF)-.5)*.08; float a=1.-smoothstep(-w,w,d); if(a<.01) discard;
        vec3 c=mix(R(252.,246.,252.),R(208.,214.,248.),smoothstep(-.04,.05,ds+fz)); c=mix(c,vec3(1.),(1.-smoothstep(-.02,.03,di+fz))*.9); c=mix(c,R(186.,194.,240.),smoothstep(-.35,-.85,q.y)*.55); c=mix(c,R(128.,146.,216.),smoothstep(-.045,-.02,d)*.75); gl_FragColor=vec4(c,a*.92);
        #include <colorspace_fragment>
      }`, {}, { transparent: true, depthWrite: false });
    bulut = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, BL.length); bulut.frustumCulled = false; bulut.renderOrder = -90; bulut.name = 'bulut'; g.add(bulut);
  }
  function dagKur(g) {
    const P = [], K = [], I = [], rnd = MV.rasgele(5);
    const dag = (x, z, h, R, egim, tohum) => { const r0 = MV.rasgele(tohum), n = 16, m = 7, A = []; for (let j = 0; j < n; j++) A.push([2 * PI * (j + (r0() - .5) * .5) / n, j % 2 ? .70 + .12 * r0() : 1.02 + .24 * r0()]);
      const b = P.length / 3; P.push(x + egim, h, z); K.push(h); for (let i = 1; i <= m; i++) { const t = i / m, u = Math.pow(t, 1.22); for (let j = 0; j < n; j++) { const [a, k] = A[j], q = R * u * (1 + (k - 1) * yum(0, .35, t)) * (1 + (r0() - .5) * .16), y = h * (1 - t) + (r0() - .5) * h * .055 + (j % 2 ? -1 : 1) * h * .02 * sin(t * PI); P.push(x + egim * (1 - t) * (1 - t) + sin(a) * q, y, z + cos(a) * q * .75); K.push(h); } }
      for (let j = 0; j < n; j++) { const q = (j + 1) % n; I.push(b, b + 1 + j, b + 1 + q); for (let i = 0; i < m - 1; i++) { const u = b + 1 + i * n + j, v = b + 1 + i * n + q; I.push(u, u + n, v, v, u + n, v + n); } } };
    [[-15, -100, 33, 27, 3, 11], [-37, -108, 25, 24, -2, 12], [-62, -100, 29, 28, 3, 13], [-95, -106, 27, 30, -3, 14], [8, -112, 24, 22, 2, 15], [31, -108, 20, 24, -2, 16], [52, -112, 25, 23, 2, 17], [75, -101, 31, 27, -4, 18], [101, -108, 25, 26, 3, 19], [128, -101, 30, 30, -2, 20]].forEach(q => dag(...q));
    const o = new THREE.BufferGeometry(); o.setAttribute('position', F(P, 3)); o.setAttribute('boy', F(K, 1)); o.setIndex(I); o.computeVertexNormals(); void rnd;
    const m = gerec(`attribute float boy; varying vec3 vP,vG; varying float vB; void main(){ vP=position; vB=boy; vec4 q=modelViewMatrix*vec4(position,1.); vG=q.xyz; gl_Position=projectionMatrix*q; }`,
      `varying vec3 vP,vG; varying float vB; void main(){ vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); if(dot(n,vG)>0.&&n.z<0.) n=-n; if(n.z<0.) n=-n; float t=vP.y/vB;
        float f1=gr(vec2(vP.x*.55+vP.y*.32,vP.y*.20))-.5, f2=gr(vec2(vP.x*1.7-vP.y*.8,vP.y*.55))-.5, f3=gr(vP.xy*3.1)-.5;
        float d=dot(n,vec3(-.72,.46,.52))+f1*.26+f2*.14; float a=ks(.10,d), b=ks(.50,d);
        vec3 kar=mix(R(142.,160.,226.),R(190.,206.,248.),a); kar=mix(kar,R(255.,242.,238.),b); kar=mix(kar,R(255.,214.,210.),ks(.80,d+f3*.1)*.55);
        vec3 kaya=mix(R(108.,118.,192.),R(142.,146.,212.),a); kaya=mix(kaya,R(196.,180.,216.),b); kaya*=.95+.16*f3+.12*f2;
        float dam=gr(vec2(vP.x*.75+vP.y*.25*sign(n.x+.001),vP.y*.16+3.))-.5, tir=gr(vec2(vP.x*2.6+vP.y*.9*sign(n.x+.001),vP.y*.42))-.5;
        float k=dam*1.5+tir*.75+(1.-b)*.10-.95*smoothstep(.44,.62,t+dam*.22)+.10*smoothstep(.62,.35,t)-.30*smoothstep(.34,.10,t); float kk=ks(.17,k); vec3 c=mix(kar,kaya,kk*.72); c=mix(c,R(122.,132.,204.),(kk-ks(.215,k))*.6); c=mix(c,R(255.,250.,250.),(ks(.115,k)-kk)*b*.8);
        c=mix(c,R(216.,206.,244.),.16+.74*smoothstep(.55,.05,t)); gl_FragColor=vec4(c+dit(),1.);
        #include <colorspace_fragment>
      }`.replace('c1:; ', ''), {}, {});
    const a = new THREE.Mesh(o, m); a.frustumCulled = false; a.renderOrder = -80; a.name = 'dag'; g.add(a);
  }

  /* ---------- arazi ağı: sahanın dikdörtgeninden dışa halkalar ---------- */
  const LAMBA = { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, 0, 0)) };
  function araziKur(g) {
    const P = [], N = [], I = [], n = MV.pc ? 120 : 84, H = MV.pc ? [0, .35, .7, 1.1, 1.6, 2.2, 2.9, 3.7, 4.6, 5.6, 6.8, 8.2, 10, 12.5, 15.5, 19, 23, 28, 34, 41, 50, 62, 78, 100] : [0, .5, 1, 1.8, 2.8, 4, 5.5, 7.5, 10, 14, 19, 26, 35, 48, 68, 100];
    H.forEach(d => { for (let j = 0; j < n; j++) { const a = 2 * PI * j / n, c = cos(a), s = sin(a), k = 1 / Math.max(Math.abs(c) / SX, Math.abs(s) / SZ), x = c * k + c * d * 1.0, z = s * k + s * d, e = .1, y = yuk(x, z); P.push(x, y, z); const q = V3(yuk(x - e, z) - yuk(x + e, z), 2 * e, yuk(x, z - e) - yuk(x, z + e)).normalize(); N.push(q.x, q.y, q.z); } });
    for (let i = 0; i < H.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, e = b + n; I.push(a, b, c, b, e, c); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', F(P, 3)); o.setAttribute('normal', F(N, 3)); o.setIndex(I);
    const m = gerec(`varying vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      `uniform vec3 uL[8]; varying vec3 vP,vN; void main(){ vec3 n=normalize(vN); vec2 q=vP.xz; float uz=smoothstep(16.,95.,length(q));
        float f1=gr(q*vec2(.5,1.1))-.5, f2=gr(q*vec2(1.5,3.6)+7.)-.5, f3=gr(q*vec2(6.,14.))-.5;
        float d=dot(n,normalize(vec3(-.60,.62,.30)))-.67+f1*.24+f2*.09+f3*.03;
        vec3 k=R(247.,243.,255.); k=mix(k,R(224.,221.,252.),1.-ks(-.045,d)); k=mix(k,R(196.,196.,246.),1.-ks(-.155,d)); k=mix(k,R(164.,166.,232.),1.-ks(-.30,d)); k=mix(k,R(255.,232.,232.),ks(.085,d)*.6);
        k=mix(k,R(206.,204.,248.),smoothstep(9.6,14.,vP.z)*.55);
        float al=smoothstep(.35,.9,gr(vec2(q.x*.11+uT*.03,q.y*.16-uT*.02))); k=mix(k,k*R(214.,255.,238.),al*.55*uGuc);        // karda gezinen çok hafif kuzey ışığı
        float l=0.; for(int i=0;i<8;i++){ float r=length((q-uL[i].xy)*vec2(1.,1.25)); l=max(l,uL[i].z*(1.-smoothstep(.2,1.,r/2.6+f2*.18))); } k=mix(k,R(255.,216.,158.),l*.62);
        float p1=hs(floor(q*5.)); vec2 o=fract(q*5.)-.5; k=mix(k,vec3(1.),step(.965,p1)*(1.-smoothstep(.06,.18,abs(o.x)+abs(o.y)*.6))*pow(max(0.,sin(uT*1.3+p1*400.)),4.)*(1.-uz));
        k=mix(k,R(224.,206.,240.),uz*.72); gl_FragColor=vec4(k+dit(),1.);
        #include <colorspace_fragment>
      }`, { uL: LAMBA });
    const a = new THREE.Mesh(o, m); a.frustumCulled = false; a.renderOrder = -70; a.name = 'arazi'; g.add(a);
  }
  /* ---------- donmuş gölcük ---------- */
  function golKur(g) {
    const m = gerec(`varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      `varying vec3 vP; float yay(vec2 q,vec2 m,float r,float a0,float a1){ vec2 d=q-m; float a=atan(d.y,d.x); return (1.-smoothstep(.02,.045,abs(length(d)-r)))*step(a0,a)*step(a,a1); }
      void main(){ vec2 q=vP.xz; float f=gr(q*vec2(.8,2.4))-.5; vec3 c=mix(R(142.,196.,240.),R(186.,190.,246.),smoothstep(-8.6,-4.2,q.y+f*2.)); c=mix(c,R(255.,206.,220.),ks(.62,gr(vec2(q.x*1.3+q.y*.5,q.y*.7))+f*.2)*.5);
        float kr=abs(gr(q*vec2(.8,1.3)+2.)-.5); c=mix(c,R(238.,250.,255.),(1.-ks(.014,kr))*.6); float p=0.; for(int i=0;i<4;i++){ float j=float(i); p=max(p,yay(q,vec2(18.8+j*.9,-6.8+hs(vec2(j,2.))*1.6),.8+.6*hs(vec2(j,5.)),-1.6+j*.3,2.2)); } c=mix(c,vec3(1.),p*.6);
        gl_FragColor=vec4(c+dit(),1.);
        #include <colorspace_fragment>
      }`), o = new THREE.CircleGeometry(1.16, 40).rotateX(-PI / 2).scale(GA, 1, GB).translate(GX, GOLY, GZ), a = new THREE.Mesh(o, m); a.renderOrder = -65; a.name = 'gol'; g.add(a);
  }

  function camGeo(kat, ince, pc) {
    const h = new Yigin(), yy = 1.75, n = pc ? 10 : 7, m = 5; h.ekle(new THREE.CylinderGeometry(.035, .06, .22, 7, 1).translate(0, .06, 0), 13);
    for (let i = 0; i < kat; i++) { const t = i / kat, a = .12 + .80 * t, w = ince * (1 - .80 * t) + .035, y = (.80 / kat) * 1.75, f = i * 1.9 + .4, u = Math.min(a + y, 1.02), YH = u - a, dal = (q, f1) => 2 * Math.pow(.5 + .5 * cos(q * m + f1), .6) - 1, L = q => dal(q, f), K = q => dal(q, f + .35);
      h.ekle(donel([() => [.01, u - YH * .15], q => [w * .52, a + YH * .42], q => [w * (.93 + .10 * L(q)), a + .02 - .026 * L(q)], q => [w * (.86 + .09 * L(q)), a - .022 - .030 * L(q)], () => [w * .34, a + .012]], n, yy), 12, null, .30 + .55 * t);
      h.ekle(donel([() => [.002, u + .035], () => [w * .24, a + YH * .78], q => [w * (.50 + .04 * K(q)), a + YH * .52], q => [w * (.80 + .10 * K(q)), a + YH * .25 - .034 * K(q)], q => [w * (.74 + .09 * K(q)), a + YH * .15 - .040 * K(q)], () => [w * .40, a + YH * .34]], n, yy), 2); }
    return h.geo();
  }
  const LEKE = [];                                                   // yumuşak yer gölgeleri [x, z, en, der, koyuluk]
  function camlar(g, geo, L, sis, kalin, renk, ad) {
    const a = new THREE.InstancedMesh(geo, boya(sis, !kalin && { desen: DESEN.replace('c=mix(c,uSisR', 'c=mix(c,R(74.,86.,160.),smoothstep(.62,.86,fr1)); c=mix(c,uSisR') }), L.length), m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), rnd = MV.rasgele(77); a.name = ad;
    L.forEach(([x, z, b, w], i) => { q.setFromEuler(e.set(0, Math.atan2(-x, 6 - z) + (rnd() - .5) * .5, (rnd() - .5) * .05)); m.compose(V3(x, yuk(x, z) - .04 * b, z), q, V3(b * (w || 1), b, b * (w || 1))); a.setMatrixAt(i, m); LEKE.push([x + .12 * b, z + .02 * b, .36 * b, .20 * b, .5]); });
    a.frustumCulled = false; a.renderOrder = -60; if (kalin) cizgi(a, kalin, renk, .02); g.add(a); return a;
  }


  const N3 = () => INCE ? 4 : 2;
  function sacak(w, y0, tepe, dr) { // kalın, dalgalı kar çatı + saçak tahtası
    const eg = (tepe - .06 - y0 + .10) / (w * .98), vo = .21 * Math.hypot(1, eg), Y = u => y0 - .10 + eg * (w * .98 - u * w); // kar kalınlığı çatıya dik ölçülür
    const L = egri([[-w * 1.10, y0 - .02], [-w * .98, y0 - .10, 1], [-w * .70, Y(.70), 1], [0, tepe - .06, 1], [w * .70, Y(.70), 1], [w * .98, y0 - .10, 1], [w * 1.10, y0 - .02], [w * 1.0, Y(1) + vo * .9], [w * .52, Y(.52) + vo], [w * .13, Y(.13) + vo * .86], [-w * .13, Y(.13) + vo * .86], [-w * .52, Y(.52) + vo], [-w * 1.0, Y(1) + vo * .9]], N3());
    return kivir(kati(L, -dr, 2 * dr, .10, INCE ? 7 : 4), (x, y, z) => { const k = 1 - Math.abs(x) / (w * 1.15); return [x * (1 + .03 * cos(z * 6 + 1)), y - .055 * cos(z * 6 + x) * (1 - k) + .035 * cos(z * 3.3), z]; });
  }
  function pencere(h, m, w, b, renk) { h.ekle(new THREE.PlaneGeometry(w, b).translate(0, 0, .02), 7, m.clone()); const t = .055; [[w + .1, t, 0, b / 2], [w + .1, t, 0, -b / 2], [t, b, -w / 2, 0], [t, b, w / 2, 0], [t * .7, b, 0, 0], [w, t * .7, 0, 0]].forEach(q => h.ekle(kutu(q[0], q[1], .07, q[2], q[3], .035), renk || 8, m.clone())); h.ekle(tumsek(w * .62, .10, .13).translate(0, -b / 2 + .02, .06), 2, m.clone()); }
  function ev(h, o) { // o: {x, z, s, ry, w, kat, tepe, dr, duvar}
    const y = yuk(o.x, o.z) - .12; h.yer(o.x, y, o.z, o.s, o.ry); const w = o.w || 1, k = o.kat || 1.1, t = o.tepe || k + 1.05, dr = o.dr || .95, du = o.duvar || 4;
    h.ekle(kutu(2 * w + .12, .34, 2 * dr + .12, 0, .10, 0), 6); h.ekle(kati([[-w, .2], [w, .2], [w, k], [0, t - .08], [-w, k]], -dr, 2 * dr, .02), du);
    [-1, 1].forEach(q => h.ekle(kutu(.13, k - .15, .13, q * w * .97, .2 + (k - .15) / 2, dr), 1)); h.ekle(kutu(2 * w + .1, .11, .12, 0, k, dr + .02), 1);
    [-1, 1].forEach(q => { const dx = w * 1.02, dy = t - k + .06, l = Math.hypot(dx, dy); h.ekle(new THREE.BoxGeometry(l, .13, .10), 3, D(q * dx / 2, k + dy / 2 - .06, dr + .17, 1, 0, -q * Math.atan2(dy, dx))); });
    h.ekle(sacak(w * 1.12, k - .06, t, dr + .26), 2);
    if (o.balkon) { h.ekle(kutu(2 * w + .2, .09, .42, 0, k * .62, dr + .2), 1); h.ekle(kutu(2 * w + .2, .07, .06, 0, k * .62 + .34, dr + .39), 3); for (let i = -4; i <= 4; i++) h.ekle(kutu(.07, .30, .05, i * w * .25, k * .62 + .18, dr + .39), 3); h.ekle(tumsek(w * 1.05, .07, .10).translate(0, k * .62 + .38, dr + .39), 2); pencere(h, D(-w * .45, k * .62 + .42, dr), .34, .46, 8); pencere(h, D(w * .45, k * .62 + .42, dr), .34, .46, 8); }
    pencere(h, D(0, k + (t - k) * .30, dr), .36, .36); if (!o.balkon) pencere(h, D(w * .48, k * .60, dr), .44, .44);
    if (o.balkon) { h.ekle(kutu(.42, .52, .07, 0, .44, dr + .03), 5); pencere(h, D(-w * .6, .44, dr), .3, .3); pencere(h, D(w * .6, .44, dr), .3, .3); }
    else { h.ekle(kati(egri([[-.21, 0, 1], [-.21, .42], [0, .60], [.21, .42], [.21, 0, 1]], 3), 0, .08, .015), o.kapi || 5, D(-w * .42, .18, dr)); h.ekle(new THREE.TorusGeometry(.095, .038, INCE ? 6 : 4, 10), 9, D(-w * .42, .56, dr + .10)); h.ekle(new THREE.OctahedronGeometry(.045), 10, D(-w * .42, .465, dr + .14)); }
    for (let i = 1; i < 4; i++) pencere(h, D(o.ry > 0 ? -w : w, k * .62, -dr + i * dr * .5, 1, o.ry > 0 ? -PI / 2 : PI / 2), .26, .34);
    if (o.baca !== 0) { const bx = o.baca || w * .5; h.ekle(kutu(.30, .85, .30, bx, t - .10, -.2), 6); h.ekle(tumsek(.24, .16, .24).translate(bx, t + .30, -.2), 2); BACA.push([o.x + (bx * cos(o.ry || 0) - .2 * sin(o.ry || 0)) * o.s, y + (t + .5) * o.s, o.z - .2 * o.s, o.s]); }
    for (let i = 0; i < 7; i += INCE ? 1 : 2) { const x = -w * 1.12 + 2.24 * w * i / 6, u = 1 - Math.abs(x) / (w * 1.12); h.ekle(new THREE.ConeGeometry(.035, .16 + .10 * ((i * 7) % 3), 5).rotateX(PI), 14, D(x, k - .16 + u * (t - k) * .82, dr + .27)); }
    [[-w * 1.05, dr * .9, .5], [w * 1.0, dr, .55], [w * 1.1, -.2, .5], [w * .2, dr + .35, .38], [-w * 1.1, -.3, .45]].forEach(q => h.ekle(tumsek(q[2], q[2] * .42).translate(q[0], .06, q[1]), 2));
    LEKE.push([o.x + .3 * o.s, o.z + 1.1 * o.s, 1.9 * o.s, .8 * o.s, .5]); h.m = null;
  }
  function fener(h, x, z, s) { const y = yuk(x, z); h.yer(x, y, z, s); h.ekle(new THREE.CylinderGeometry(.05, .075, 1.7, 8).translate(0, .85, 0), 19); h.ekle(new THREE.CylinderGeometry(.17, .11, .32, 6).translate(0, 1.86, 0), 7); h.ekle(new THREE.CylinderGeometry(.06, .22, .13, 6).translate(0, 2.08, 0), 19); h.ekle(tumsek(.20, .13, .20).translate(0, 2.10, 0), 2); h.ekle(tumsek(.26, .13).translate(0, 0, 0), 2); h.m = null; ISIK.push([x, y + 1.86 * s, z, .9 * s]); }
  const BACA = [], ISIK = [];
  function iglo(h, x, z, s, ry) { // buz tuğlalı kubbe, kapısında sıcak ışık
    const R0 = 3.1; h.yer(x, yuk(x, z) - .06, z, s, ry);
    for (let k = 0; k < 6; k++) { const a0 = k / 6 * PI / 2, a1 = (k + 1) / 6 * PI / 2, n = Math.max(5, Math.round(15 * cos(a0))); for (let j = 0; j < n; j++) { const b0 = 2 * PI * (j + (k % 2) * .5) / n, b1 = 2 * PI * (j + 1 + (k % 2) * .5) / n, bm = (b0 + b1) / 2; if (k < 3 && Math.abs(Math.atan2(sin(bm), cos(bm))) < .42) continue; const s = INCE ? 3 : 2, P = [], I = []; for (let v = 0; v <= s; v++) for (let u = 0; u <= s; u++) { const kn = (u === 0 || u === s || v === 0 || v === s) ? .93 : 1.0, a = a0 + (a1 - a0) * (.03 + .94 * v / s), b = b0 + (b1 - b0) * (.02 + .96 * u / s); P.push(sin(b) * cos(a) * R0 * kn, sin(a) * R0 * .92 * kn, cos(b) * cos(a) * R0 * kn); } for (let v = 0; v < s; v++) for (let u = 0; u < s; u++) { const q = v * (s + 1) + u; I.push(q, q + 1, q + s + 1, q + s + 1, q + 1, q + s + 2); } const o = new THREE.BufferGeometry(); o.setAttribute('position', F(P, 3)); o.setIndex(I); o.computeVertexNormals(); h.ekle(o, (j * 7 + k * 3) % 5 === 0 ? 14 : 2, null, .90 + .10 * ((j * 5 + k) % 3) / 2); } }
    h.ekle(new THREE.SphereGeometry(R0 * .90, 20, 10, 0, 2 * PI, 0, PI / 2).scale(1, .92, 1), 6, null, 1);
    h.ekle(kati(egri([[-1.25, 0, 1], [-1.22, 1.0], [-.75, 1.75], [0, 2.0], [.75, 1.75], [1.22, 1.0], [1.25, 0, 1], [.82, 0, 1], [.80, .85], [.48, 1.36], [0, 1.52], [-.48, 1.36], [-.80, .85], [-.82, 0, 1]], INCE ? 5 : 3), 2.0, 2.0, .10), 2); h.ekle(new THREE.ShapeGeometry(sekil(egri([[-.84, 0, 1], [-.80, .85], [-.48, 1.36], [0, 1.52], [.48, 1.36], [.80, .85], [.84, 0, 1]], 5))).translate(0, 0, 2.55), 7);
    h.ekle(donel([() => [.004, 3.25], q => [.9, 3.12], q => [1.65 + .10 * cos(q * 6), 2.66 - .10 * cos(q * 6)], q => [1.55 + .1 * cos(q * 6), 2.44 - .12 * cos(q * 6)], q => [1.2, 2.5]], 30), 2); [[-2.9, 1.0, 1.2, .5], [2.9, 1.2, 1.3, .55], [1.7, 3.4, .9, .34], [-1.8, 3.3, .9, .3]].forEach(q => h.ekle(tumsek(q[2], q[3], q[2] * .7).translate(q[0], .05, q[1]), 2)); h.m = null;
  }
  function buz(h, x, z, w, b, d, ry) { // karlı buz bloğu
    h.yer(x, yuk(x, z) - .06, z, 1, ry); h.ekle(kati([[-w / 2, 0], [w / 2, 0], [w / 2, b], [-w / 2, b]], -d / 2, d, .07), 14); h.ekle(tumsek(w * .56, .16, d * .62).translate(0, b - .04, 0), 2); h.ekle(tumsek(w * .8, .16, d * .8).translate(0, 0, 0), 2); h.m = null;
  }

  const HC = 256;
  function atlas() {
    const t = document.createElement('canvas'); t.width = 1024; t.height = 512; const c = t.getContext('2d'); c.lineJoin = c.lineCap = 'round';
    const yol = L => { c.beginPath(); egri(L, 8).forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); }, elp = (x, y, a, b, r) => { c.beginPath(); c.ellipse(x, y, a, b, r || 0, 0, 7); };
    const dol = (ciz, renk, koyu, acik, e) => { // çizgi + gövde + sağ alt gölge + sol üst ışık
      ciz(); c.lineWidth = (e === undefined ? 6 : e) * 2; c.strokeStyle = '#3a2a66'; if (e !== 0) c.stroke(); c.save(); ciz(); c.clip(); c.fillStyle = renk; c.fillRect(-300, -300, 900, 900); c.translate(-9, -9); c.beginPath(); c.rect(-400, -400, 1200, 1200); c.fillStyle = koyu; c.save(); ciz.ters = 1; const p = new Path2D(); void p; c.restore(); c.restore();
      c.save(); ciz(); c.clip(); c.shadowColor = koyu; c.shadowBlur = 5; c.shadowOffsetX = -9; c.shadowOffsetY = -10; c.lineWidth = 9; c.strokeStyle = koyu; ciz(); c.stroke(); c.shadowColor = 'transparent'; c.globalAlpha = .8; c.translate(4, 5); c.lineWidth = 5; c.strokeStyle = acik; c.setLineDash([26, 400]); c.restore(); };
    function hayvan(kx, ky, o, poz) {
      c.save(); c.translate(kx * HC, ky * HC); c.beginPath(); c.rect(2, 2, HC - 4, HC - 4); c.clip(); c.translate(9, 20); c.scale(.915, .915); const A = poz ? 1 : 0, k = o.k, ko = o.ko;
      const bacak = (x, y, dx, dy, on) => { dol(() => yol([[x - 13, y], [x + 13, y], [x + dx + 12, y + dy], [x + dx - 12, y + dy]]), on ? o.pant : o.pantK, o.pantK, o.pant); dol(() => yol([[x + dx - 15, y + dy - 6], [x + dx + 10, y + dy - 8], [x + dx + 24, y + dy + 8], [x + dx - 15, y + dy + 10]]), '#f5f1ff', '#b8b5e6', '#fff', 5); c.beginPath(); c.moveTo(x + dx - 20, y + dy + 19); c.lineTo(x + dx + 24, y + dy + 19); c.quadraticCurveTo(x + dx + 34, y + dy + 18, x + dx + 33, y + dy + 10); c.lineWidth = 5; c.strokeStyle = '#3a2a66'; c.stroke(); };
      if (o.kuyruk === 'tilki') { dol(() => yol([[92, 176], [58, 184], [28, 162 - 8 * A], [14, 126 - 8 * A], [40, 132], [70, 150], [96, 158]]), k, ko, '#fff'); dol(() => yol([[14, 126 - 8 * A], [40, 132], [36, 146], [44, 152], [28, 162 - 8 * A]]), '#fff6ea', '#e3cfe0', '#fff', 0); }
      if (o.kuyruk === 'top') dol(() => elp(84, 180, 14, 13), '#ffffff', '#c9cff2', '#fff');
      A ? bacak(104, 190, -46, 14, 0) : bacak(112, 192, -20, 26, 0);                                                                    // arka bacak
      dol(() => yol([[140, 140], [150, 146], [A ? 186 : 178, A ? 128 : 160], [A ? 180 : 170, A ? 116 : 172], [134, 158]]), o.montK, o.montK, o.mont);
      dol(() => yol([[98, 132], [146, 130], [158, 168], [150, 200], [120, 208], [90, 200], [86, 166]]), o.mont, o.montK, '#fff'); c.fillStyle = '#fff7ec'; [[134, 162], [138, 180]].forEach(q => { elp(q[0], q[1], 4, 4); c.fill(); });
      A ? bacak(134, 196, 14, 24, 1) : bacak(130, 196, 22, 22, 1);
      dol(() => yol([[92, 128], [152, 126], [156, 142], [124, 150], [90, 144]]), o.atki, o.atkiK, '#fff', 5); dol(() => yol([[92, 134], [96, 146], [60, 152 + 6 * A], [40, 146], [44, 134 + 6 * A], [64, 138]]), o.atki, o.atkiK, '#fff', 5);
      /* kulaklar arkada */
      if (o.kulak === 'tavsan') { dol(() => yol([[92, 56], [70, 30], [44, 14], [40, 30], [58, 56], [82, 74]]), ko, ko, k); dol(() => yol([[112, 48], [98, 16], [78, 0], [70, 12], [80, 40], [94, 62]]), k, ko, '#fff'); dol(() => yol([[104, 46], [94, 22], [82, 12], [82, 24], [96, 54]]), '#ffb6c8', '#f29ab6', '#fff', 0); }
      if (o.kulak === 'tilki') { dol(() => yol([[78, 70], [76, 24, 1], [110, 50]]), ko, ko, k); dol(() => yol([[124, 52], [148, 14, 1], [160, 66]]), k, ko, '#fff'); dol(() => yol([[133, 50], [147, 28, 1], [152, 60]]), '#5b3b6e', '#5b3b6e', '#fff', 0); }
      if (o.kulak === 'ayi') { dol(() => elp(80, 48, 17, 17), ko, ko, k); dol(() => elp(144, 42, 17, 17), k, ko, '#fff'); dol(() => elp(145, 44, 9, 9), '#ffc7a8', '#e8a58e', '#fff', 0); }
      dol(() => yol([[66, 90], [78, 54], [116, 38], [152, 52], [168, 88], [156, 120], [118, 134], [80, 124]]), k, ko, '#fff');                // baş
      dol(() => yol([[112, 104], [128, 88], [156, 88], [174, 100], [160, 120], [130, 128]]), '#fff6ea', '#e6d3e6', '#fff', 0);             // ağız beyazı
      if (o.bere) { dol(() => yol([[70, 72], [80, 44], [112, 30], [146, 40], [160, 66], [116, 58]]), o.atki, o.atkiK, '#fff'); dol(() => yol([[66, 78], [72, 62], [116, 48], [160, 56], [164, 72], [116, 66]]), '#fff7ec', '#d9cdee', '#fff', 5); dol(() => elp(110, 24, 13, 13), '#fff7ec', '#d9cdee', '#fff', 5); }
      [[112, 86, 12, 15], [152, 84, 10, 14]].forEach(q => { c.fillStyle = '#fff'; elp(q[0], q[1], q[2], q[3]); c.fill(); c.lineWidth = 4; c.strokeStyle = '#3a2a66'; c.stroke(); c.fillStyle = '#2b1540'; elp(q[0] + 3, q[1] + 1, q[2] * .66, q[3] * .72); c.fill(); c.fillStyle = '#fff'; elp(q[0], q[1] - 4, 3.6, 4.2); c.fill(); });
      c.fillStyle = '#2b1540'; elp(168, 98, 8, 6); c.fill(); c.beginPath(); c.moveTo(164, 108); c.quadraticCurveTo(150, 124, 134, 112); c.lineWidth = 5; c.strokeStyle = '#3a2a66'; c.stroke(); c.fillStyle = '#ff9fb0aa'; elp(104, 108, 11, 7); c.fill();
      dol(() => yol([[104, 146], [118, 142], [A ? 98 : 92, A ? 184 : 174], [A ? 78 : 74, A ? 190 : 170], [A ? 74 : 72, A ? 178 : 158]]), o.mont, o.montK, '#fff'); dol(() => elp(A ? 76 : 72, A ? 184 : 166, 12, 11), o.atki, o.atkiK, '#fff', 5); dol(() => elp(A ? 186 : 180, A ? 122 : 166, 12, 11), o.atki, o.atkiK, '#fff', 5);
      c.restore();
    }
    const tilki = { k: '#ff9b52', ko: '#d96a4c', pant: '#5c78cf', pantK: '#4257a8', mont: '#58c5b6', montK: '#3a96a0', atki: '#ffd35e', atkiK: '#e6a13f', kulak: 'tilki', kuyruk: 'tilki' }, tavsan = { k: '#f4ecf7', ko: '#c3bce6', pant: '#8c6bd0', pantK: '#6749aa', mont: '#ff8a9e', montK: '#d95f86', atki: '#7fd3f2', atkiK: '#4ba3d8', kulak: 'tavsan', kuyruk: 'top' }, ayi = { k: '#c08a66', ko: '#93604f', pant: '#4aa08c', pantK: '#2f7a78', mont: '#ffc65c', montK: '#e0953f', atki: '#f0647a', atkiK: '#bd4468', kulak: 'ayi', bere: 1 };
    [tilki, tavsan, ayi].forEach((o, i) => { hayvan(i, 0, o, 0); hayvan(i, 1, o, 1); });
    /* kızakta tilki yavrusu değil, tavşanla ayı: iki başlı kızak */
    c.save(); c.translate(3 * HC, 0); c.beginPath(); c.rect(2, 2, 252, 252); c.clip(); c.save(); c.scale(.60, .60); c.translate(20, 122); hayvan(0, 0, tavsan, 0); c.translate(110, 10); hayvan(0, 0, ayi, 0); c.restore();
    dol(() => yol([[22, 186, 1], [196, 186, 1], [226, 176], [240, 150], [250, 158], [236, 194], [206, 206], [22, 206, 1]]), '#f0647a', '#bd4468', '#fff'); c.lineWidth = 9; c.strokeStyle = '#3a2a66'; [[50, 206, 44, 232], [170, 206, 176, 232]].forEach(q => { c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); c.stroke(); }); c.beginPath(); c.moveTo(18, 236); c.lineTo(214, 236); c.quadraticCurveTo(246, 234, 246, 208); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#ffd98a'; c.stroke(); c.restore();
    /* boş hücre: karda oturan kızılgerdan */
    const d = new THREE.CanvasTexture(t); d.colorSpace = THREE.SRGBColorSpace; d.anisotropy = 4; d.generateMipmaps = true; return d;
  }
  const KAY = [{ h: 0, r: 1.75, rz: .95, v: .62, b: 1.55, f: 0 }, { h: 1, r: 1.55, rz: .8, v: .62, b: 1.5, f: 3.1 }]; let kayan = null, kA = null;
  function kayanKur(g) {
    const q = new THREE.PlaneGeometry(1, 1).translate(0, .5 - .055, 0); kA = new THREE.InstancedBufferAttribute(new Float32Array(KAY.length * 2 * 4), 4); kA.setUsage(THREE.DynamicDrawUsage); q.setAttribute('aB', kA);
    const m = gerec(`attribute vec4 aB; varying vec2 vU; varying vec3 vA; void main(){ vU=(vec2(uv.x,uv.y)+vec2(aB.x,1.-aB.y))*vec2(.25,.5); vA=vec3(uv.y,aB.z,aB.w); gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`,
      `uniform sampler2D uD; varying vec2 vU; varying vec3 vA; void main(){ vec4 k=texture2D(uD,vU); if(k.a<.02) discard; vec3 c=k.rgb; float a=k.a; if(vA.y>.5){ c=mix(c,R(150.,190.,236.),.45); a*=.40*(1.-smoothstep(.05,.75,vA.x)); } else c=mix(c,R(198.,213.,246.),vA.z); gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`, { uD: { value: atlas() } }, { transparent: true, side: THREE.DoubleSide, depthWrite: false });
    kayan = new THREE.InstancedMesh(q, m, KAY.length * 2); kayan.instanceMatrix.setUsage(THREE.DynamicDrawUsage); kayan.frustumCulled = false; kayan.renderOrder = -50; kayan.name = 'kayan'; g.add(kayan); KAY.forEach((k, i) => { k.f = (k.f || 0) + i; k.hop = 0; k.t = 0; });
  }


  let leke = null;
  function lekeKur(g) {
    const n = LEKE.length + ISIK.length + 1, a = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), gerec('varying vec2 vU; varying float vK; void main(){ vU=position.xy; vK=instanceColor.x; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', `varying vec2 vU; varying float vK; void main(){ float l=length(vU); float a=vK>1.5?pow(max(0.,1.-l),2.)*.75:(1.-smoothstep(.45,1.,l+(gr(vU*5.)-.5)*.3))*vK; gl_FragColor=vec4(vK>1.5?R(255.,214.,140.):R(126.,150.,222.),a);
        #include <colorspace_fragment>
      }`, {}, { transparent: true, depthWrite: false }), n), m = new THREE.Matrix4(), c = new THREE.Color();
    LEKE.forEach(([x, z, w, d, k], i) => { const e = .4, y = yuk(x, z), ez = (yuk(x, z - e) - yuk(x, z + e)) / (2 * e), ex = (yuk(x + e, z) - yuk(x - e, z)) / (2 * e); m.set(w, 0, 0, x, w * ex, d * ez, 0, y + .035, 0, -d, 0, z, 0, 0, 0, 1); a.setMatrixAt(i, m); a.setColorAt(i, c.setRGB(k, 0, 0)); });
    ISIK.forEach(([x, y, z, r], i) => { m.compose(V3(x, y, z + .5), new THREE.Quaternion(), V3(r * 1.9, r * 1.9, 1)); a.setMatrixAt(LEKE.length + i, m); a.setColorAt(LEKE.length + i, c.setRGB(2, 0, 0)); });
    leke = a; a.setMatrixAt(n - 1, m.makeScale(0, 0, 0)); a.setColorAt(n - 1, c.setRGB(.7, 0, 0)); a.frustumCulled = false; a.renderOrder = -55; a.name = 'leke'; g.add(a);
  }
  const uRuz = { value: 0 }, uYer = { value: new THREE.Vector4() };
  function taneKur(g) {
    const N = MV.pc ? 60 : 44, q = new THREE.PlaneGeometry(2, 2), A = new Float32Array(N * 4), rnd = MV.rasgele(9); for (let i = 0; i < N; i++) { A[i * 4] = rnd(); A[i * 4 + 1] = rnd(); A[i * 4 + 2] = rnd(); A[i * 4 + 3] = i % 7 === 0 ? 1 : 0; } q.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4));
    const m = gerec(`attribute vec4 aA; uniform vec4 uYer; uniform float uT,uRuz; varying vec2 vU; varying vec2 vO; void main(){ float dz=mix(.40,1.55,aA.z), z=uYer.z*(1.-dz), H=uYer.w*dz*1.12, W=H*projectionMatrix[1][1]/projectionMatrix[0][0]*1.05, h=.9+.9*aA.z;
        float y=mod(aA.y*H*3.-uT*h*1.5-uYer.y*(1.-.0),H)-H*.5, x=mod(aA.x*W*3.+uRuz*h+sin(uT*.6+aA.x*40.)*.8-uYer.x,W)-W*.5; float r=(aA.w>.5?.15:.035+.055*fract(aA.x*17.))*mix(1.,1.15,dz), a=uT*(aA.y-.5)*1.4+aA.x*9., c=cos(a), s=sin(a); vec2 q=position.xy; vU=q; q=vec2(c*q.x-s*q.y,s*q.x+c*q.y)*r;
        vec4 v=vec4(x+q.x,y+q.y,-uYer.z*dz,1.); gl_Position=projectionMatrix*v; vec2 n=gl_Position.xy/gl_Position.w; vO=vec2(aA.w,(.30+.55*smoothstep(.35,1.1,length(n*vec2(.8,1.))))); }`,
      `varying vec2 vU,vO; void main(){ float l=length(vU), a; if(vO.x<.5) a=1.-smoothstep(.40,1.,l); else { float t=atan(vU.y,vU.x), k=1.0472; t=abs(mod(t+k*.5,k)-k*.5); vec2 p=l*vec2(cos(t),sin(t)); float w=fwidth(l)+.02, d=max(p.y-.075,p.x-.92); vec2 e=p-vec2(.52,0.); e=vec2(e.x*.5+e.y*.866,-e.x*.866+e.y*.5); d=min(d,max(abs(e.y)-.06,abs(e.x-.15)-.17)); a=max(1.-smoothstep(-w,w,d),(1.-smoothstep(.2,1.,l))*.25); } a*=vO.y; if(a<.01) discard; gl_FragColor=vec4(1.,1.,1.,a); }`, { uRuz, uYer }, { transparent: true, depthWrite: false });
    m.vertexShader = m.vertexShader.replace('uniform float uT,uRuz;', 'uniform float uT,uRuz;'); const a = new THREE.InstancedMesh(q, m, N), I = new THREE.Matrix4(); for (let i = 0; i < N; i++) a.setMatrixAt(i, I); a.frustumCulled = false; a.renderOrder = 40; a.name = 'tane'; g.add(a);
  }


  function susDoku() {
    const t = document.createElement('canvas'); t.width = 1024; t.height = 512; const c = t.getContext('2d'), r = MV.rasgele(8), MK = '#2b1540'; c.lineJoin = c.lineCap = 'round';
    const hucre = (i, f) => { c.save(); c.translate((i % 4) * 256, (i >> 2) * 256); c.beginPath(); c.rect(1, 1, 254, 254); c.clip(); f(); c.restore(); };
    const yol = (L, kapat) => { c.beginPath(); egri(L, 8).slice(0, kapat === 0 ? (L.length - 1) * 8 + 1 : undefined).forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (kapat !== 0) c.closePath(); };
    const kar = (L, y0, y1, tepe) => { // hacimli kar: mürekkep, mavi gölge, ılık ışık, parıltı; dibi yere erir
      yol(L); c.lineWidth = 7; c.strokeStyle = '#4b4691'; c.stroke(); c.save(); yol(L); c.clip(); const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#fffdfb'); g.addColorStop(.45, '#eef3ff'); g.addColorStop(1, '#c3d3f8'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
      c.filter = 'blur(5px)'; c.fillStyle = '#9fb6ee'; c.globalAlpha = .75; (tepe || []).forEach(q => { c.beginPath(); c.ellipse(q[0] + q[2] * .55, q[1] + q[2] * .55, q[2] * .75, q[2] * .55, .5, 0, 7); c.fill(); }); c.globalAlpha = 1; c.fillStyle = '#ffffff'; (tepe || []).forEach(q => { c.beginPath(); c.ellipse(q[0] - q[2] * .12, q[1] - q[2] * .02, q[2] * .62, q[2] * .40, -.25, 0, 7); c.fill(); }); c.filter = 'none';
      c.fillStyle = '#ffffff'; for (let i = 0; i < 9; i++) { c.globalAlpha = .9; c.beginPath(); c.arc(30 + 196 * r(), y0 + (y1 - y0) * (.25 + .6 * r()), 1.4 + 1.6 * r(), 0, 7); c.fill(); } c.globalAlpha = 1; c.restore(); };
    const erit = (y0, y1) => { c.globalCompositeOperation = 'destination-out'; const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); c.fillStyle = g; c.fillRect(0, y0, 256, 256 - y0); c.globalCompositeOperation = 'source-over'; };
    const dal = (x, y, a, l, e, renk) => { const x2 = x + Math.cos(a) * l * .55, y2 = y - Math.sin(a) * l * .55, x3 = x + Math.cos(a + e) * l, y3 = y - Math.sin(a + e) * l; [[MK, 11], [renk, 5.5]].forEach(q => { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x2, y2, x3, y3); c.strokeStyle = q[0]; c.lineWidth = q[1]; c.stroke(); }); return [x3, y3]; };
    const yemis = (x, y, q) => { c.beginPath(); c.arc(x, y, q, 0, 7); c.lineWidth = 7; c.strokeStyle = MK; c.stroke(); const g = c.createRadialGradient(x - q * .35, y - q * .4, 1, x, y, q * 1.15); g.addColorStop(0, '#ff9a8c'); g.addColorStop(.5, '#ee4860'); g.addColorStop(1, '#b32a5c'); c.fillStyle = g; c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - q * .35, y - q * .4, q * .22, 0, 7); c.fill(); };
    const yap = (x, y, l, a, u) => { c.save(); c.translate(x, y); c.rotate(-a); c.beginPath(); c.moveTo(0, 0); for (const s of [-1, 1]) { const P = [[.18, .20], [.30, .11], [.42, .26], [.56, .13], [.70, .22], [.80, .08], [1, 0]]; if (s < 0) P.forEach((p, i) => i % 2 ? c.quadraticCurveTo((p[0] - .05) * l, -(p[1] - .03) * l, p[0] * l, -p[1] * l) : c.lineTo(p[0] * l, -p[1] * l)); else P.slice(0, -1).reverse().forEach(p => c.lineTo(p[0] * l, p[1] * l)); } c.closePath(); c.lineWidth = 8; c.strokeStyle = MK; c.stroke(); const g = c.createLinearGradient(0, -l * .25, 0, l * .25); g.addColorStop(0, u ? '#8bdb9c' : '#5cc08c'); g.addColorStop(.5, '#3a9f80'); g.addColorStop(1, '#23707a'); c.fillStyle = g; c.fill(); c.beginPath(); c.moveTo(l * .06, 0); c.lineTo(l * .88, 0); c.strokeStyle = '#c6f0bc'; c.lineWidth = 2.6; c.stroke(); c.restore(); };
    hucre(0, () => { kar([[6, 250, 1], [22, 214], [62, 176], [112, 166], [150, 186], [184, 184], [222, 208], [250, 250, 1]], 164, 244, [[104, 194, 44], [192, 210, 30]]); erit(222, 250); });
    hucre(1, () => { [[74, 220, 1.95, 118, .10], [92, 220, 1.45, 150, -.12], [112, 222, 1.05, 104, -.2]].forEach(q => { const e = dal(q[0], q[1], q[2], q[3], q[4], '#a5714f'); yemis(e[0], e[1], 10); const m = dal(q[0] + Math.cos(q[2]) * q[3] * .5, q[1] - Math.sin(q[2]) * q[3] * .5, q[2] + (q[4] > 0 ? .9 : -.9), q[3] * .36, .1, '#a5714f'); yemis(m[0], m[1], 9); }); kar([[10, 250, 1], [34, 220], [88, 198], [142, 206], [196, 214], [246, 250, 1]], 196, 246, [[94, 216, 32], [180, 226, 24]]); erit(226, 250); });
    hucre(2, () => { // karlı ot: az sayıda dolgun, kıvrık yaprak; uçları karlı, çizgisi yumuşak mavi (diken gibi durmasın)
      const O = [[70, 2.62, 78], [186, .52, 78], [88, 2.25, 98], [168, .89, 98], [106, 1.92, 116], [150, 1.22, 114], [128, 1.60, 126]]; for (const [x, a, l] of O) { const e = (a - PI / 2) * .42, X = 128 + (x - 128) * .55, bx = X + cos(a) * l * .55, by = 232 - sin(a) * l * .62, ux = X + cos(a + e) * l, uy = 232 - sin(a + e) * l, nx = sin(a) * 10, ny = cos(a) * 10; c.beginPath(); c.moveTo(X - nx * .8, 234); c.quadraticCurveTo(bx - nx * 1.25, by - ny * 1.25, ux - nx * .35, uy - ny * .35); c.quadraticCurveTo(ux + cos(a + e) * 7, uy - sin(a + e) * 7, ux + nx * .35, uy + ny * .35); c.quadraticCurveTo(bx + nx * 1.25, by + ny * 1.25, X + nx * .8, 234); c.closePath(); c.lineWidth = 6; c.strokeStyle = '#4a5a9c'; c.stroke(); const g = c.createLinearGradient(X, 232, ux, uy); g.addColorStop(0, '#5fa3a4'); g.addColorStop(.52, '#93cfc0'); g.addColorStop(.66, '#eef6ff'); g.addColorStop(1, '#ffffff'); c.fillStyle = g; c.fill(); }
      kar([[34, 250, 1], [58, 222], [104, 206], [150, 208], [196, 224], [222, 250, 1]], 204, 246, [[110, 222, 28], [170, 230, 20]]); erit(228, 250); });
    hucre(3, () => { [[96, 216, 2.6, 78], [160, 216, .55, 78], [112, 210, 2.05, 88], [146, 210, 1.1, 88], [128, 208, 1.57, 84], [104, 224, 2.95, 66], [154, 224, .2, 66]].forEach((q, i) => yap(q[0], q[1], q[3], q[2], i % 2)); [[112, 168], [132, 160], [124, 182], [150, 178], [98, 190]].forEach(q => yemis(q[0], q[1], 13)); kar([[90, 134, 1], [100, 118], [126, 110], [152, 118], [164, 136, 1], [140, 142], [118, 138]], 110, 140, [[120, 124, 14]]); kar([[30, 250, 1], [62, 224], [118, 212], [178, 216], [226, 250, 1]], 210, 246, [[110, 226, 26]]); erit(230, 250); });
    hucre(4, () => { const top = (x, y, q) => { c.beginPath(); c.arc(x, y, q, 0, 7); c.lineWidth = 9; c.strokeStyle = MK; c.stroke(); const g = c.createRadialGradient(x - q * .4, y - q * .45, q * .1, x, y, q * 1.1); g.addColorStop(0, '#ffffff'); g.addColorStop(.55, '#e9f0ff'); g.addColorStop(1, '#a8bdf0'); c.fillStyle = g; c.fill(); c.strokeStyle = '#b6c8f4'; c.lineWidth = 3; c.beginPath(); c.arc(x + q * .1, y + q * .1, q * .55, .2, 1.3); c.stroke(); }; top(84, 204, 34); top(152, 206, 36); top(118, 154, 32); top(206, 220, 22); kar([[10, 250, 1], [46, 232], [120, 224], [200, 230], [246, 250, 1]], 224, 248); erit(236, 251); });
    hucre(5, () => { for (let i = 0; i < 4; i++) { const y = 226 - i * 42, w = 78 - i * 17, L = [[128, y - 66, 1], [128 + w * .5, y - 26], [128 + w, y, 1], [128 + w * .45, y - 4], [128, y + 6], [128 - w * .45, y - 4], [128 - w, y, 1], [128 - w * .5, y - 26]]; yol(L); c.lineWidth = 9; c.strokeStyle = MK; c.stroke(); const g = c.createLinearGradient(128 - w, y - 50, 128 + w, y); g.addColorStop(0, '#6fd0a4'); g.addColorStop(.5, '#3f9f86'); g.addColorStop(1, '#22687a'); c.fillStyle = g; c.fill(); const K = [[128, y - 66, 1], [128 + w * .42, y - 30], [128 + w * .62, y - 18], [128 + w * .3, y - 24], [128 + w * .1, y - 14], [128 - w * .2, y - 26], [128 - w * .55, y - 12], [128 - w * .42, y - 30]]; yol(K); const k = c.createLinearGradient(100, 0, 170, 0); k.addColorStop(0, '#ffffff'); k.addColorStop(1, '#c3d3f8'); c.fillStyle = k; c.fill(); } kar([[24, 250, 1], [62, 230], [126, 222], [196, 230], [232, 250, 1]], 220, 248); erit(234, 251); });
    hucre(6, () => { yap(92, 160, 62, 2.0, 1); yap(120, 156, 62, 1.45, 0); kar([[44, 226], [40, 186], [70, 154], [116, 146], [170, 164], [214, 176], [226, 206], [214, 232], [128, 240]], 146, 240, [[108, 182, 42], [196, 200, 18]]); [[84, 186], [122, 188]].forEach(q => { c.fillStyle = MK; c.beginPath(); c.ellipse(q[0], q[1], 7, 9, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(q[0] - 2, q[1] - 3, 2.6, 0, 7); c.fill(); }); c.fillStyle = '#ee4860'; c.beginPath(); c.arc(102, 198, 5, 0, 7); c.fill(); c.globalAlpha = .55; c.fillStyle = '#ff9fb0'; [[70, 202], [136, 204]].forEach(q => { c.beginPath(); c.ellipse(q[0], q[1], 9, 5, 0, 0, 7); c.fill(); }); c.globalAlpha = 1; kar([[22, 252, 1], [70, 236], [130, 230], [200, 236], [240, 252, 1]], 230, 250); erit(238, 252); });
    hucre(7, () => { kar([[4, 250, 1], [30, 226], [80, 200], [134, 208], [170, 220], [214, 222], [252, 250, 1]], 198, 246, [[88, 220, 32], [204, 234, 18]]); erit(226, 250); });
    const d = new THREE.CanvasTexture(t); d.colorSpace = THREE.SRGBColorSpace; d.anisotropy = 4; return d;
  }
  function susKur(g) { // [x, z, hücre, en]: resmin dolu kısmı ~%40-60 yükseklikte; ön sıra Feza'nın ve Bilbo'nun ayaklarına değmez
    const L = [[-13.2, -9.9, 3, 1.1], [12.9, -9.9, 3, 1.1], [.85, -9.9, 3, .95], [15.2, -9.8, 5, 1.5], [-15.2, -9.7, 1, 1.3], [-16.7, -6.3, 0, 1.6], [16.9, -8.2, 6, 1.0], [-16.8, 2.2, 6, 1.0], [16.8, .6, 2, 1.0], [16.8, 6.2, 5, 1.5], [-16.8, 6.4, 5, 1.6]], r = MV.rasgele(14), S = [0, 2, 6, 7, 1, 0, 4, 7, 2, 0, 1, 7, 3];
    for (let i = 0; i < 17; i++) { const x = -15 + i * 1.9 + .8 * r(), z = 9.75 + 1.5 * r(), k = S[i % 13], u = k === 0 || k === 7; L.push([x, z, k, (u ? 1.35 : .85) * (.9 + .25 * r())]); }
    L.sort((a, b) => a[1] - b[1]); const P = [], U = [], M = [], I = []; L.forEach(([x, z, k, w], i) => { const b = P.length / 3, y = yuk(x, z) - .035 * w, ay = k !== 6 && i % 2 ? 1 : 0; [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(q => { P.push(x + (q[0] - .5) * w, y + q[1] * w, z); U.push((k % 4 + .008 + .984 * (ay ? 1 - q[0] : q[0])) / 4, 1 - ((k >> 2) + .008 + .984 * (1 - q[1])) / 2); M.push(x); }); I.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); });
    const o = new THREE.BufferGeometry(); o.setAttribute('position', F(P, 3)); o.setAttribute('uv', F(U, 2)); o.setAttribute('aM', F(M, 1)); o.setIndex(I);
    const m = gerec('attribute float aM; varying vec2 vU; void main(){ vU=uv; vec3 p=position; p.xz+=(p.x-aM)*(normalize(vec2(viewMatrix[0][0],viewMatrix[2][0]))-vec2(1.,0.)); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', `uniform sampler2D uD; varying vec2 vU; void main(){ vec4 k=texture2D(uD,vU,-.6); if(k.a<.02) discard; gl_FragColor=k;
        #include <colorspace_fragment>
      }`, { uD: { value: susDoku() } }, { transparent: true, depthWrite: false }), a = new THREE.Mesh(o, m); a.frustumCulled = false; a.renderOrder = -36; a.name = 'susler'; g.add(a);
  }

  /* ---------- kardan adam (canlı olan) ve yerinde duran kardeşleri ---------- */
  const KX = 1.95, KZ = -10.5, PARCA = {}; let kar = null;
  function kardanKur(g) {
    const pc2 = MV.pc, K = new THREE.Group(), M = boya(0), x = KX, z = KZ, y = yuk(x, z), n = MV.pc ? 26 : 16, pr = (L, eg) => donel(new THREE.SplineCurve(L.map(q => new THREE.Vector2(q[0], q[1]))).getPoints(pc2 ? 20 : 13).map(q => [Math.max(q.x, .01), q.y]).map(q => a => [q[0] * (1 + (eg || .02) * sin(a * 3 + q[1] * 4)), q[1]]), n);
    const ag = (h, ad, M2) => { const m = new THREE.Mesh(h.geo(), M2 || M); PARCA[ad] = m.geometry; m.renderOrder = -37; cizgi(m, 3, MU, .02); m.name = 'kardan_' + ad; const k = new THREE.Group(); k.add(m); return k; };
    const g1 = new Yigin(); g1.ekle(pr([[.01, 2.28], [.42, 2.22], [.62, 2.02], [.80, 1.86], [.90, 1.62], [.88, 1.38], [.86, 1.24], [1.10, 1.04], [1.24, .72], [1.20, .36], [1.02, .08], [.7, -.06], [.01, -.08]]), 2);
    g1.ekle(new THREE.TorusGeometry(.60, .20, MV.pc ? 10 : 6, n).scale(1, 1, .8).rotateX(PI / 2 + .08).translate(0, 2.08, .03), 19); g1.ekle(kati(egri([[-.17, 0], [.17, .02], [.24, -.92], [-.12, -.96]], 4), -.09, .18, .05), 19, D(.34, 2.02, .72, 1, .25, .14, -.10)); for (let i = 0; i < 3; i++) g1.ekle(kutu(.085, .20, .10, -.10 + i * .11, 0, 0), 11, D(.50, 1.06, .93, 1, .25, .14));
    [[1.72, .86], [1.38, .87], [.92, 1.15]].forEach(q => g1.ekle(new THREE.SphereGeometry(.10, 12, 8).scale(1, 1, .5), 17, D(-.10, q[0], q[1]))); const govde = ag(g1, 'govde');
    const g2 = new Yigin(); g2.ekle(pr([[.01, 1.30], [.34, 1.24], [.62, 1.04], [.76, .74], [.76, .46], [.60, .18], [.36, .04], [.01, 0]], .012), 2);
    [[-.25, .02], [.27, .02]].forEach(q => { g2.ekle(new THREE.SphereGeometry(.135, 14, 10).scale(.82, 1.15, .45), 17, D(q[0], .80, .70, 1, q[0] * .9)); g2.ekle(new THREE.SphereGeometry(.048, 8, 6).scale(1, 1.2, .5), 20, D(q[0] - .035, .87, .765)); g2.ekle(new THREE.SphereGeometry(.024, 6, 5), 20, D(q[0] + .04, .74, .77)); g2.ekle(MV.supur(6, 6, t => V3((t - .5) * .17, .05 * sin(PI * t), 0), () => .010, () => .010, () => ({ x: V3(0, 1, 0), y: V3(0, 0, 1) })), 17, D(q[0], 1.08, .575, 1, q[0] * .9, q[0] * -.6)); });
    g2.ekle(MV.supur(10, MV.pc ? 12 : 8, t => V3(.10 * t, .02 + .05 * sin(t * 3), .70 * t), t => .135 * (1 - t * .86) * (1 + .06 * sin(t * 26)), t => .135 * (1 - t * .86) * (1 + .06 * sin(t * 26)), () => ({ x: V3(1, 0, 0), y: V3(0, 1, 0) })), 18, D(0, .60, .68)); g2.ekle(MV.supur(12, 6, t => { const a = (t - .5) * 1.25; const u = .40 - .13 * cos(a * 2.3); return V3(sin(a) * .735, u, cos(a) * (.725 - .10 * (.40 - u))); }, t => .012 * (.4 + .6 * sin(PI * t)), t => .012 * (.4 + .6 * sin(PI * t)), () => ({ x: V3(0, 1, 0), y: V3(0, 0, 1) })), 17); const kafa = ag(g2, 'kafa', boya(0, { desen: DESEN.replace('if(i==2){', 'if(i==2){ float yk=1.-smoothstep(.55,1.,length((vec2(abs(p.x),p.y)-vec2(.47,.55))/vec2(.17,.115))); yk*=step(0.,p.z);').replace('if(i!=7) c*=', 'if(i==2) c=mix(c,c*vec3(1.,.50,.56)+vec3(.05,0.,0.),(1.-smoothstep(.45,1.,length((vec2(abs(p.x),p.y)-vec2(.47,.55))/vec2(.17,.115))))*step(0.,p.z)*.8); if(i!=7) c*=').replace('float yk=1.-smoothstep(.55,1.,length((vec2(abs(p.x),p.y)-vec2(.47,.55))/vec2(.17,.115))); yk*=step(0.,p.z);', '') }));
    const g3 = new Yigin(); g3.ekle(donel([() => [.01, .78], () => [.40, .77], () => [.47, .72], () => [.44, .40], () => [.42, .14], () => [.70, .13], () => [.76, .08], () => [.72, .02], () => [.01, 0]], n), 19); g3.ekle(donel([() => [.40, .33], () => [.455, .33], () => [.45, .15], () => [.40, .15]], n), 10); g3.ekle(tumsek(.40, .13, .38).translate(-.05, .74, 0), 2); g3.ekle(new THREE.OctahedronGeometry(.13).scale(1, 1, .4).translate(.22, .25, .42), 11); const sapka = ag(g3, 'sapka');
    const kolG = q => { const h = new Yigin(), dal = (L, r) => h.ekle(MV.supur(8, 7, t => { const k = t * (L.length - 1), i = Math.min(L.length - 2, Math.floor(k)); return V3(...L[i]).lerp(V3(...L[i + 1]), k - i); }, t => r * (1 - .35 * t), t => r * (1 - .35 * t), () => ({ x: V3(0, 1, 0), y: V3(0, 0, 1) })), 1); dal([[0, 0, 0], [q * .34, .05, .03], [q * .66, .02, .05], [q * .98, .10, .06]], .068); dal([[q * .5, .03, .04], [q * .62, .20, .04], [q * .66, .30, .02]], .038); h.ekle(new THREE.SphereGeometry(.21, 14, 10).scale(1.12, .98, .72).translate(q * 1.10, .13, .06), 5); h.ekle(new THREE.SphereGeometry(.095, 10, 8).scale(.8, 1.3, .8).translate(q * 1.03, .32, .09), 5); h.ekle(new THREE.TorusGeometry(.125, .055, 7, 14).rotateY(PI / 2).translate(q * .93, .10, .06), 8); return ag(h, q < 0 ? 'sol' : 'sag'); };
    const sol = kolG(-1), sag = kolG(1); sol.position.set(-.72, 1.66, .12); sag.position.set(.72, 1.66, .12); kafa.position.y = 2.14; sapka.position.set(0, 1.12, 0); sapka.rotation.z = .10; kafa.add(sapka); govde.add(kafa, sol, sag); K.add(govde); K.position.set(x, y, z); K.scale.setScalar(.50); K.rotation.y = -.10; g.add(K); LEKE.push([x + .2, z + .15, .95, .5, .7]);
    kar = { K, govde, kafa, sapka, sol, sag, is: null, t: 0, bos: 2.5, ez: 0, ev: 0, bx: 0, by: 0 };
  }
  function kardanYap(is) { if (kar && (!kar.is || is === 'sevin')) { kar.is = is; kar.t = 0; } }
  function kardanYuru(dt, t) {
    const q = kar, p = (a, b, c, d) => yum(a, b, q.t) * (1 - yum(c, d, q.t)); q.t += dt; let sl = .30, sr = .30, eg = .035 * sin(t * .9), hy = 0, sk = 0, sh = 0, kz = .05 * sin(t * .9 - .7), ez = .012 * sin(t * 2.1);
    if (!q.is) { q.bos -= dt; if (q.bos < 0) { q.bos = 5 + 4 * MV.rnd(); kardanYap(['selam', 'gerin', 'salla'][Math.floor(MV.rnd() * 3)]); } }
    if (q.is === 'selam') { const k = p(.1, .55, 1.9, 2.4), u = p(.5, .85, 1.5, 1.9); sr = .3 + .95 * k; sk = u; kz += -.12 * u; eg -= .05 * k; if (q.t > 2.5) q.is = null; }
    else if (q.is === 'gerin') { const k = p(.1, .7, 1.5, 1.8); sl = sr = .3 + .75 * k + .08 * sin(q.t * 30) * k * p(1, 1.2, 1.4, 1.5); ez += .07 * k - .10 * p(1.7, 1.82, 1.9, 2.15); if (q.t > 2.3) q.is = null; }
    else if (q.is === 'salla') { const k = p(.1, .4, 1.7, 2.1); sl = .3 + k * (.62 + .30 * sin(q.t * 11)); kz += .12 * k; if (q.t > 2.2) q.is = null; }
    else if (q.is === 'sevin') { const f = q.t * 2.1 % 1, k = 1 - yum(2.4, 2.8, q.t); hy = k * 4 * f * (1 - f) * .55; ez += k * (f < .16 ? -.13 * (1 - f / .16) : .05); sl = .3 + .6 * k + .26 * k * sin(q.t * 13); sr = .3 + .6 * k - .26 * k * sin(q.t * 13); kz += .14 * k * sin(q.t * 6.6); sh = k * .45 * f * (1 - f) * 4; if (q.t > 2.8) q.is = null; }
    q.ev += ((ez - q.ez) * 210 - q.ev * 13) * dt; q.ez += q.ev * dt; const s = kis(1 + q.ez, .75, 1.25), c = MV.ctx && MV.ctx.kamera, w = 1 / Math.sqrt(s); q.bx = yak(q.bx, HEDEF.on ? kis((HEDEF.x - KX) * .09, -.7, .7) : .25 * sin(t * .37), 5, dt); q.by = yak(q.by, HEDEF.on ? -.12 : 0, 5, dt); void c;
    q.govde.scale.set(w, s, w); q.govde.rotation.z = eg; q.govde.position.y = hy; q.kafa.rotation.set(-q.by, q.bx, kz); q.sol.rotation.z = -sl; q.sag.rotation.z = sr; q.sag.scale.setScalar(1 + .18 * sk); q.sapka.position.set(.60 * sk, 1.12 + .16 * sk + .30 * sin(PI * sk) * .5 + sh + Math.max(0, q.ez) * .8, .10 * sk); q.sapka.rotation.z = .10 - .55 * sk;
  }

  function kardanDur(h, x, z, s, ry, f, eg) { // canlı kardan adamın parçalarından, renkleri farklı
    const T = D(x, yuk(x, z), z, s, ry), k = (ad, m) => h.ham(PARCA[ad], T.clone().multiply(m), f); k('govde', D(0, 0, 0)); const K = D(0, 2.14, 0, 1, .2, eg); k('kafa', K); k('sapka', K.clone().multiply(D(0, 1.12, 0, 1, 0, .16))); k('sol', D(-.72, 1.66, .12, 1, 0, -.5 - eg * 2)); k('sag', D(.72, 1.66, .12, 1, 0, .9)); LEKE.push([x + .4 * s, z + .3 * s, 1.9 * s, s, .6]);
  }

  /* ---------- sahaya yakın dekor (tek ağ + çizgi) ---------- */
  function onKur(g) {
    const h = new Yigin(), arka = new Yigin();
    iglo(h, -.75, -11.9, .56, .22); ISIK.push([-.35, .5, -10.0, .95]); LEKE.push([-.5, -10.7, 2.1, .8, .5]);
    [[-2.45, -10.1], [-11.6, -10.1], [11.6, -10.1], [-16.8, -7.6], [16.4, -9.0]].forEach(q => fener(h, q[0], q[1], .98)); [[-16.6, 7.8], [16.6, 7.8]].forEach(q => fener(h, q[0], q[1], .8));
    /* kale arkaları: buz blokları, kar yığını, kardan kardeşler; kartopunun yolu (z ≈ -4,6) boş */
    [[-17.6, -1.9, .9, 1.15, .8, .2], [-17.9, -.6, .8, .7, .8, -.1], [17.5, -2.2, .8, .7, .8, -.2], [17.7, 1.6, 1.0, 1.25, .8, -.25], [17.9, 2.9, .8, .7, .8, .1], [-17.7, 3.4, .9, .9, .8, .15]].forEach(q => buz(h, ...q));
    [[-17.3, 1.2, 1.5, .55], [17.4, -.3, 1.4, .5], [-17.4, 5.6, 1.5, .6], [17.6, 5.4, 1.6, .55], [-16.9, -9.6, 1.4, .5], [13.9, -10.9, 1.3, .5], [-13.7, -10.6, 1.4, .55], [4.3, -14.2, 1.5, .6], [-4.6, -14.4, 1.6, .6]].forEach(q => h.ekle(tumsek(q[2], q[3], q[2] * .7).translate(q[0], yuk(q[0], q[1]) - .06, q[1]), 2));
    /* kar topu kulesi (çocukların bıraktığı) */
    [[-16.9, 3.0, .26], [-16.45, 3.2, .24], [-16.7, 3.35, .24], [-16.68, 3.15, .23, .36]].forEach(q => h.ekle(new THREE.SphereGeometry(q[2], 8, 6).translate(q[0], yuk(q[0], q[1]) + q[2] * .8 + (q[3] || 0), q[1]), 2));
    kardanDur(h, -16.7, .1, .44, .85, { 19: 5, 10: 11, 5: 12 }, .08); kardanDur(h, 12.9, -11.0, .46, -.25, { 19: 12, 10: 18, 5: 19 }, -.10);
    ev(h, { x: -14.6, z: -13.6, s: 1.22, ry: .42, duvar: 16, w: 1.1 }); ev(h, { x: 15.6, z: -13.4, s: 1.2, ry: -.40, duvar: 15, w: 1.05, kapi: 21 }); ISIK.push([-13.6, .75, -12, 1.1], [14.8, .75, -11.8, 1.1]);
    ev(arka, { x: -21, z: -21, s: 1.7, ry: .4, duvar: 4, w: 1.2, kat: 1.7, tepe: 2.75, balkon: 1 }); ev(arka, { x: 7.5, z: -24, s: 1.6, ry: -.1, duvar: 21, w: 1 }); ev(arka, { x: -8, z: -25, s: 1.6, ry: .15, duvar: 15, w: 1.05 });
    const a = new THREE.Mesh(h.geo(), boya(.06)); a.frustumCulled = false; a.renderOrder = -40; a.name = 'on'; cizgi(a, 3, MU, .02); g.add(a);
    const b = new THREE.Mesh(arka.geo(), boya(.26)); b.renderOrder = -59; b.name = 'koy'; g.add(b);
  }

  /* ---------- sürpriz: kaçak dev kartopu (havuç burunlu, güler yüzlü). Sahayı uzunlamasına, kale ağzından uzak bir çizgide bir kez geçer ---------- */
  const NP = 14, SUR = { aktif: false, t: 0, x: 0, y: 0, z: 0, R: .8, yon: 1, don: 0, pat: -1, P: [] }, uIzB = { value: new THREE.Vector4(0, 0, 0, 0) }; let top = null, iz = null;
  const yolZ = x => -4.5 + .55 * sin(x * .42), HIZ = 3.3, BAS = -17.7, BIT = 17.5;
  function kartopuKur(g) {
    const h = new Yigin(), o = new THREE.SphereGeometry(1, MV.pc ? 30 : 20, MV.pc ? 20 : 14), p = o.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .035 * sin(x * 5 + y * 3) * sin(z * 4 - y * 2) + .02 * sin(x * 9 + z * 7); p.setXYZ(i, x * k, y * k, z * k); } o.computeVertexNormals(); h.ekle(o, 2);
    const yz = (a, b) => D(0, 0, 0, 1, a, 0, -b).multiply(D(0, 0, 1)); // yüzeyde bir nokta
    [-1, 1].forEach(q => { h.ekle(new THREE.SphereGeometry(.15, 14, 10).scale(.85, 1.25, .5), 17, yz(q * .36, .26)); h.ekle(new THREE.SphereGeometry(.055, 8, 6).scale(1, 1.2, .6).translate(-.04, .08, .075), 20, yz(q * .36, .26)); h.ekle(new THREE.SphereGeometry(.13, 10, 7).scale(1.2, .75, .25), 10, yz(q * .62, -.06)); });
    h.ekle(MV.supur(8, 8, t => V3(0, .03 * sin(t * 3), .62 * t), t => .13 * (1 - t * .85), t => .13 * (1 - t * .85), () => ({ x: V3(1, 0, 0), y: V3(0, 1, 0) })), 18, yz(0, .05).multiply(D(0, 0, -.06))); h.ekle(MV.supur(12, 6, t => { const a = (t - .5) * .95, b = -.36 + .55 * a * a; return V3(sin(a) * cos(b), sin(b), cos(a) * cos(b)).multiplyScalar(1.01); }, t => .032 * (.4 + .6 * sin(PI * t)), t => .032 * (.4 + .6 * sin(PI * t)), () => ({ x: V3(0, 1, 0), y: V3(0, 0, 1) })), 17);
    /* sırtına yapışmış dal ve çobanpüskülü */ h.ekle(new THREE.CylinderGeometry(.03, .045, .5, 6).translate(0, .2, 0), 1, D(-.75, .55, -.5, 1, 0, .9)); [[2.6, .5], [2.8, .42], [2.7, .3]].forEach(q => h.ekle(new THREE.SphereGeometry(.07, 8, 6), 10, yz(q[0], q[1])));
    top = new THREE.InstancedMesh(h.geo(), boya(0), 1); top.instanceMatrix.setUsage(THREE.DynamicDrawUsage); top.frustumCulled = false; top.name = 'kartopu'; cizgi(top, 3, MU, .02); top.visible = false; g.add(top);
    const y = new Yigin(); y.ekle(new THREE.IcosahedronGeometry(1, 1), 2); SUR.par = new THREE.InstancedMesh(y.geo(), boya(0), NP); SUR.par.instanceMatrix.setUsage(THREE.DynamicDrawUsage); SUR.par.frustumCulled = false; SUR.par.name = 'parca'; cizgi(SUR.par, 2.4, MU, .02); SUR.par.visible = false; g.add(SUR.par);
    for (let i = 0; i < NP; i++) SUR.P[i] = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0 };
    const m = gerec('varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }', `uniform vec4 uB; varying vec3 vP; void main(){ float zo=-4.5+.55*sin(vP.x*.42), g=(vP.x-uB.x)*uB.y, l=abs(vP.z-zo)+(gr(vP.xz*4.)-.5)*.14; float s=uB.z*.62, a=(1.-smoothstep(s*.8,s,l))*step(g,0.)*smoothstep(uB.w-2.5,uB.w,g+0.); a*=1.-smoothstep(12.6,13.,abs(vP.x)); float ken=smoothstep(s*.5,s*.8,l); gl_FragColor=vec4(mix(R(156.,196.,226.),R(246.,250.,255.),ken),a*mix(.38,.8,ken));
        #include <colorspace_fragment>
      }`, { uB: uIzB }, { transparent: true, depthWrite: false }); iz = new THREE.Mesh(new THREE.PlaneGeometry(26, 3.4).rotateX(-PI / 2).translate(0, .018, -4.5), m); iz.renderOrder = -30; iz.name = 'iz'; iz.visible = false; g.add(iz);
  }
  const ETKI = { it: [0, 0], guc: 0, hopla: false };
  const surpriz = {
    aktif: false, sure: 15,
    baslat() { if (!top) return false; const s = SUR; surpriz.aktif = s.aktif = true; s.t = 0; s.yon = MV.rnd() < .5 ? 1 : -1; s.x = BAS * s.yon; s.R = .72; s.don = 0; s.pat = -1; top.visible = true; iz.visible = true; SUR.par.visible = false; kardanYap('selam'); surpriz.guncelle(0); return true; },
    guncelle(dt) { // true dönerse bitti
      const s = SUR; if (!s.aktif) return true; s.t += dt;
      if (s.pat < 0) {
        const g = s.t, v = HIZ * yum(1.1, 2.2, g), sal = g < 1.3 ? .22 * sin(g * 11) * yum(0, .3, g) * (1 - yum(1, 1.3, g)) : 0; s.x += v * s.yon * dt; const u = s.x * s.yon; s.R = .72 + .40 * yum(-14, 9, u);
        s.don -= (v * s.yon * dt) / s.R; const z0 = yolZ(s.x), q = Math.abs(s.x), hop = (a, b, h) => { const k = (u - a) / (b - a); return k > 0 && k < 1 ? 4 * h * k * (1 - k) : 0; };
        s.y = s.R + (q > 16.4 ? .12 : 0) + hop(-17.2, -12.6, 1.25) + hop(-12.6, -11, .3) + hop(13, 17.2, 1.25) + .05 * Math.abs(sin(s.don * 1.5)); s.z = z0;
        const ez = 1 - .10 * (1 - yum(0, .18, s.y - s.R)) * (u > -13 && u < -10 ? 1 : 0); qu.setFromEuler(eu.set(0, 0, s.don * .999 + sal)); po.set(s.x, s.y * ez, s.z); ol.set(s.R, s.R * ez, s.R); m4.compose(po, qu, ol); top.setMatrixAt(0, m4); top.instanceMatrix.needsUpdate = true;
        uIzB.value.set(s.x, s.yon, s.R, -15); if (leke) { const w = s.R * (1.05 - .18 * Math.min(1, s.y - s.R)); m4.set(w, 0, 0, s.x + .25, 0, w * .62, 0, .03, 0, -w * .62, 0, s.z + .12, 0, 0, 0, 1); leke.setMatrixAt(leke.count - 1, m4); leke.instanceMatrix.needsUpdate = true; }
        if (u >= BIT) { s.pat = 0; top.visible = false; SUR.par.visible = true; lekeSil(); s.P.forEach((p, i) => { const a = i * 2.4, k = .5 + .5 * MV.rnd(); p.x = s.x + cos(a) * .4; p.y = s.y + .3 * sin(a * 3); p.z = s.z + sin(a) * .4; p.vx = cos(a) * 2.2 * k + .8 * s.yon; p.vz = sin(a) * 1.5 * k; p.vy = 2.6 + 2.4 * k; p.r = .16 + .20 * k; }); kardanYap('sevin'); }
      } else {
        s.pat += dt; const kc = 1 - yum(1.5, 2.6, s.pat); s.P.forEach((p, i) => { p.vy -= 11 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const y = yuk(p.x, p.z) + p.r * .6; if (p.y < y) { p.y = y; p.vy *= -.25; p.vx *= .6; p.vz *= .6; } const r = p.r * kc; m4.makeScale(r, r, r); m4.setPosition(p.x, p.y, p.z); SUR.par.setMatrixAt(i, m4); }); SUR.par.instanceMatrix.needsUpdate = true; uIzB.value.w = -15 + 32 * yum(0, 2.6, s.pat); uIzB.value.x = 14 * s.yon;
        if (s.pat > 2.7) surpriz.bitir();
      }
      return !s.aktif;
    },
    bitir() { surpriz.aktif = SUR.aktif = false; if (!top) return; top.visible = iz.visible = SUR.par.visible = false; lekeSil(); },
    /* o: oyuncu ya da top. null | {it:[nx,nz], guc, hopla, R}: topa it yönünde guc m/sn hız ver; oyuncu hopla=true iken kartopunun üstünden zıplasın. Nesne yeniden kullanılır, saklama. */
    etki(o) {
      const s = SUR; if (!s.aktif || s.pat >= 0 || !o || !o.pos) return null; const dx = o.pos.x - s.x, dz = o.pos.z - s.z, d = Math.hypot(dx, dz) || 1e-3, oy = !!(o.k || o.kim || o.tip), on = dx * s.yon > 0;
      if (o.pos.y > s.y + s.R + .3 || s.y - s.R > 1.4) return null; if (d > s.R + (oy ? (on ? 1.0 : .35) : .34)) return null;
      let nx = dx / d + s.yon * .7, nz = dz / d + (Math.abs(dz) < .15 ? .5 : 0); const l = Math.hypot(nx, nz) || 1; ETKI.it[0] = nx / l; ETKI.it[1] = nz / l; ETKI.guc = oy ? 1.2 : HIZ + 1.6; ETKI.hopla = oy; ETKI.R = s.R; return ETKI;
    }
  };
  function lekeSil() { if (leke) { m4.makeScale(0, 0, 0); leke.setMatrixAt(leke.count - 1, m4); leke.instanceMatrix.needsUpdate = true; } }

  const HEDEF = { x: 0, y: 0, on: false }; let grup = null, sen = 0, dinledi = false, T = 0; const m4 = new THREE.Matrix4(), qu = new THREE.Quaternion(), eu = new THREE.Euler(), po = V3(), ol = V3();
  function dinle() {
    if (dinledi) return; dinledi = true; const gor = () => grup && grup.parent && (!window.SAHA || !SAHA.temaAdi || SAHA.temaAdi === 'kar');
    MV.on('gol', () => { if (!gor()) return; sen = 1.6; kardanYap('sevin'); KAY.forEach((k, i) => { k.hop = 3; k.t = -.15 * i; }); });
    MV.on('kurtaris', () => { if (gor()) kardanYap('salla'); }); MV.on('durum', d => { if (gor() && (d === 'tanitim' || d === 'mola' || d === 'devre')) kardanYap('selam'); if (d !== 'oyun' && d !== 'mola' && SUR.aktif) surpriz.bitir(); });
  }
  async function kur(ust) {
    const g = new THREE.Group(); g.name = 'yer_kar'; LEKE.length = ISIK.length = BACA.length = 0; const pc = MV.pc, rnd = MV.rasgele(3), es = () => MV.nefes ? MV.nefes() : 0;
    gokKur(g); bulutKur(g); await es(); dagKur(g); await es(); golKur(g); await es();
    const uz = [], or = [[-19.6, -8.6, 3.4], [-21.4, -6, 4], [-20.6, -2.6, 3.2], [-22, .6, 3.9], [-20.4, 4.2, 3.1], [-18.4, -12.2, 3.8], [-11, -15.4, 3.4], [-7.6, -15.6, 2.9], [-5.6, -17.4, 3.9], [1.7, -15.4, 2.8], [3.5, -16.6, 3.8], [7.4, -15.8, 3.2], [13.3, -14.4, 3.3], [20.4, -10.6, 3.6], [22.6, -7.4, 4.1], [21.4, -1.4, 3.2], [20.2, 2, 3.4], [22.4, 4.6, 4], [19.6, 7.8, 2.9], [-19.4, 8, 3], [-12.7, -11.9, 1.5], [12.3, -12.4, 1.6], [-16.2, -10.8, 1.4], [-2.3, -13.7, 1.9], [2.3, -13.0, 2.2]];
    for (let i = 0; i < 50; i++) { const a = 2 * PI * ((i * .618034) % 1), r = 30 + 30 * rnd(), x = sin(a) * r * 1.15, z = -cos(a) * r; if (gur(x * .07 + 3, z * .1) < .36) continue; uz.push([x, z, 3.6 + 2.6 * rnd(), .95]); }
    camlar(g, camGeo(3, .27, false), uz, .46, 0, UZ, 'camUzak'); await es(); camlar(g, camGeo(4, .31, 2), or, .10, 2.6, MU, 'camOrta'); await es();
    kardanKur(g); await es(); onKur(g); await es(); kartopuKur(g); await es(); susKur(g); await es(); kayanKur(g); await es(); lekeKur(g); taneKur(g);
    ISIK.slice(0, 8).forEach((q, i) => LAMBA.value[i].set(q[0], q[2] + .5, 1)); araziKur(g);
    KAY.forEach(k => { k.hop = 0; k.t = 0; k.y = 0; }); grup = g; if (ust) ust.add(g); dinle(); guncelle(0); return g;
  }
  function birak() { if (!grup) return; surpriz.bitir(); const g = grup; grup = kar = kayan = bulut = leke = top = iz = null; if (g.parent) g.parent.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { const u = o.material.uniforms; if (u && u.uD) u.uD.value.dispose(); o.material.dispose(); } }); }
  function guncelle(dt) {
    if (!grup) return; dt = dt || 0; T += dt; const t = T, k = (window.SAHNE && SAHNE.kamera) || (MV.ctx && MV.ctx.kamera); uZ.uT.value = t; sen = Math.max(0, sen - dt * .35); uGuc.value = yak(uGuc.value, .8 + .12 * sin(t * .23) + Math.min(sen, 1) * .45, 2.5, dt); uRuz.value += dt * (.45 + .25 * sin(t * .21));
    if (k) { const h = 2 * Math.tan(k.fov * PI / 360), z = 17.5; uYer.value.set(k.position.x, k.position.y, z, h * z); }
    BL.forEach((b, i) => { m4.makeScale(b[2] * 1.45, b[3] * 3.1, 1); m4.elements[10] = b[4]; m4.setPosition((b[0] + t * .3 + 130) % 260 - 130, b[1], -125); bulut.setMatrixAt(i, m4); }); bulut.instanceMatrix.needsUpdate = true;
    KAY.forEach((q, i) => {
      const n = KAY.length; q.t += dt; let hp = 0; if (q.hop > 0 && q.t > 0) { const f = q.t / .55; if (f >= 1) { q.hop--; q.t = 0; } else hp = 4 * f * (1 - f) * .5; }
      const a = t * q.v + q.f, dx = -sin(a), x = GX + cos(a) * q.r, z = GZ + sin(a) * q.rz, ad = sin(t * 2.6 + q.f * 3); if (Math.abs(dx) > .06) q.ys = dx < 0 ? -1 : 1; q.y = yak(q.y || q.ys || 1, q.ys || 1, 11, dt); let yon = q.y; if (Math.abs(yon) < .22) yon = .22 * (yon < 0 ? -1 : 1);
      const hc = hp > .03 || ad > 0 ? 1 : 0, eg = -yon * .07 + .05 * ad, b = q.b, y = GOLY + .02 + .03 * Math.abs(ad);
      m4.compose(po.set(x, y + hp, z), qu.setFromEuler(eu.set(0, 0, eg)), ol.set(b * yon, b * (1 + .03 * sin(t * 5.2 + q.f)), 1)); kayan.setMatrixAt(n + i, m4); kA.setXYZW(n + i, q.h, hc, 0, .12);
      m4.makeRotationX(-PI / 2); m4.scale(ol.set(b * yon * .8, -b * .6, 1)); m4.setPosition(x, GOLY + .015, z); kayan.setMatrixAt(i, m4); kA.setXYZW(i, q.h, hc, 1, 0);
    }); kayan.instanceMatrix.needsUpdate = true; kA.needsUpdate = true;
    if (SUR.aktif && SUR.pat < 0) { HEDEF.on = true; HEDEF.x = SUR.x; } else { const p = window.OYUN && OYUN.topKonum && OYUN.topKonum(); HEDEF.on = !!p; if (p) HEDEF.x = p.x; }
    if (kar) kardanYuru(dt, t);
  }
  const tanim = { kur, guncelle, birak, surpriz, zemin: yuk, muzik: 'kar',
    renk: { disYok: true, cim1: '#a9dcc6', cim2: '#bfe8d6', cizgi: '#5a86d8', gok1: '#8f84d8', gok2: '#ffc6cc', direk: '#bfe6fb', direkSerit: '#7db4ee', pano1: '#e9f1ff', pano2: '#8d7ae0', pano: ['#8d7ae0', '#ff8fb0', '#6fc6ee', '#ffd06a'], tribun1: '#b9c8f4', tribun2: '#9a93dc', dis1: '#ece6fb', dis2: '#dcd8f8', dis: '#e9e4fb', gunes: [-.35, .10, -1] } };
  if (window.YER && YER.tanim) YER.tanim('kar', tanim); else { window.YER = window.YER || {}; YER.liste = YER.liste || {}; YER.liste.kar = tanim; }
})();
