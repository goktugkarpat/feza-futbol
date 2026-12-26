/* ORMAN (ayılar): ikindi güneşi, kovuklu dev ağaç, kuş evleri, reçel küpleri, mantarlar. Sürpriz: çilek reçeli küpü devrilir, 8 sn yapışkan birikinti.
   Dosyanın başındaki YERCIZ, bahçenin de kullandığı boyalı süs çantasıdır (Pırıl oyununun çayırından uyarlandı): bütün duran süsler tek ağ + tek çizgi ağı olur.
   Oyun sırasında uzak kenarda yalnız ~2-3 m yükseklik göründüğü için kişilik parçaları alçaktır; ağaç tepeleri giriş ekranında görünür. Sahibi: yer_yesil. */
(function () {
  'use strict';
  const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), K = (a, b, t) => a + (b - a) * t, sik = (x, a, b) => x < a ? a : x > b ? b : x, yum = (a, b, x) => { x = sik((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const uT = { value: 0 }, uEs = { value: 1 }, uPus = { value: new THREE.Color('#dfeec8') }, COK = MV.pc ? 1 : 0; let BM, CM;
  /* ---------- parça birleştirici: her parça {konum, dikme, uv(desen no*100+u, v), renk, salınım, çizgi} ---------- */
  function Yigin(k0) {
    const P = [], N = [], U = [], C = [], S = [], Dn = [], Ck = [], I = [], CI = [], m3 = new THREE.Matrix3(), v = V(0, 0, 0), c = new THREE.Color(), c2 = new THREE.Color();
    return {
      /* o: {id, renk, renk2 (yukarı doğru), uv:(x,y,z,u,v)→[u,v], M: Matrix4, sal: sayı|(x,y,z)→sayı, kalin} */
      ekle(g, o) {
        if (o.kalin !== 0 && !g.attributes.dn) MV.yumusakN(g); const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, d = g.attributes.dn, b = P.length / 3, M = o.M || new THREE.Matrix4(); m3.getNormalMatrix(M); const ol = Math.cbrt(Math.abs(M.determinant()));
        g.computeBoundingBox(); const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y; c.set(o.renk); if (o.renk2) c2.set(o.renk2);
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = o.uv ? o.uv(x, y, z, u ? u.getX(i) : 0, u ? u.getY(i) : 0) : [u ? u.getX(i) : 0, u ? u.getY(i) : 0];
          U.push((o.id || 0) * 100 + 50 + q[0], q[1]); const s = o.sal ? (typeof o.sal === 'number' ? o.sal : o.sal(x, y, z)) : 0; S.push(s);
          if (o.renk2) { const t = (y - y0) / (y1 - y0 || 1); C.push(K(c.r, c2.r, t), K(c.g, c2.g, t), K(c.b, c2.b, t)); } else C.push(c.r, c.g, c.b);
          v.set(x, y, z).applyMatrix4(M); P.push(v.x, v.y, v.z); v.set(n.getX(i), n.getY(i), n.getZ(i)).applyMatrix3(m3).normalize(); N.push(v.x, v.y, v.z);
          if (d) { v.set(d.getX(i), d.getY(i), d.getZ(i)); const l = v.length() * ol; v.applyMatrix3(m3).normalize().multiplyScalar(l); Dn.push(v.x, v.y, v.z); } else Dn.push(0, 0, 0); Ck.push((o.kalin ?? k0) / k0 - 1);
        }
        const x = g.index, ters = M.determinant() < 0; const m = x ? x.count : p.count; for (let i = 0; i < m; i += 3) { const a = b + (x ? x.getX(i) : i), e = b + (x ? x.getX(i + 1) : i + 1), f = b + (x ? x.getX(i + 2) : i + 2); ters ? I.push(a, f, e) : I.push(a, e, f); if (o.kalin !== 0) ters ? CI.push(a, f, e) : CI.push(a, e, f); }
        return this;
      },
      bit() { const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', F(P, 3)); g.setAttribute('normal', F(N, 3)); g.setAttribute('uv', F(U, 2)); g.setAttribute('color', F(C, 3)); g.setAttribute('sal', F(S, 1)); g.setAttribute('dn', F(Dn, 3)); g.setAttribute('ck', F(Ck, 1)); g.setIndex(I); g.computeBoundingSphere(); g.userData.ci = CI; return g; } // ci: çizgisi olan yüzler
    };
  }
  const mat = (x, y, z, rx, ry, rz, s, sy, sz) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), V(s ?? 1, sy ?? s ?? 1, sz ?? s ?? 1));
  const carp = (...a) => a.reduce((p, q) => p.clone().multiply(q));

  /* ---------- boya: tek gölgelendirici, desen numarasıyla ---------- */
  const DESEN = `
    float id=floor(vU.x/100.); vec2 u=vec2(vU.x-id*100.-50.,vU.y); vec3 ko=c*vec3(.42,.34,.48); isl=.0;
    float lk=gr(p.xy*1.7+p.z*1.3)*.6+gr(p.xy*4.3-p.z*2.1)*.4;
    if(id<.5){ c*=.95+.10*ks(.5,lk); }
    else if(id<1.5){                                            // balık pulu kiremit
      vec2 q=u; float sr=floor(q.y); q.x+=.5*mod(sr,2.); vec2 h=vec2(floor(q.x),sr), f=vec2(fract(q.x)-.5,fract(q.y)); float e=f.y<.5?length(vec2(f.x,(.5-f.y)*.95)):abs(f.x);
      float ic=1.-ks(.5,e); if(f.y<.5&&e>.5) h=vec2(floor(q.x+(f.x>0.?.5:-.5)),sr-1.);
      c*=.86+.26*hs(h+3.); c=mix(c,c*1.18+.02,ic*ks(.30,f.y)*(1.-ks(.62,f.y))*.6); c=mix(c,ko*1.15,(1.-ks(.055,abs(e-.5)))*step(f.y,.98)*.85); c*=mix(1.,.80,(1.-ic)*.9); }
    else if(id<2.5){                                            // tahta
      float t=floor(u.x), f=fract(u.x); c*=.90+.18*hs(vec2(t,2.)); float da=gr(vec2(u.x*7.,u.y*.9+t*7.)); c=mix(c,c*.80,ks(.66,da)*.7); c=mix(c,c*1.12,ks(.70,1.-da)*.6); c=mix(c,ko,1.-ks(.05,min(f,1.-f))); }
    else if(id<3.5){                                            // sıva: el boyası lekeler, seyrek tuğla
      c=mix(c,c*vec3(.93,.90,.90),ks(.56,lk)); vec2 q=u*vec2(1.1,2.2); float sr=floor(q.y); q.x+=.5*mod(sr,2.); vec2 h=floor(q), f=abs(fract(q)-.5)-vec2(.36,.28); float e=length(max(f,0.))+min(max(f.x,f.y),0.)-.08;
      float var=step(.86,hs(h+9.)); c=mix(c,R(238.,178.,142.),var*(1.-ks(0.,e))); c=mix(c,ko*1.5,var*(1.-ks(.035,abs(e)))*.8); }
    else if(id<4.5){                                            // yuvarlak taş
      vec2 q=u*1.6; float sr=floor(q.y); q.x+=.37*sr+.3*hs(vec2(sr,1.)); vec2 h=floor(q), f=abs(fract(q)-.5)-vec2(.24,.22); float e=length(max(f,0.))-.20; c*=.86+.24*hs(h); c=mix(c,ko*1.2,ks(0.,e)); c=mix(c,c*1.16,(1.-ks(-.10,e))*ks(.1,fract(q.y)-.5)); }
    else if(id<5.5){                                            // cam
      c=mix(R(96.,176.,232.),R(196.,238.,252.),ks(.55,u.y+u.x*.18)); float s=u.x*.8+u.y; c=mix(c,vec3(1.),(ks(.30,fract(s))-ks(.46,fract(s))+ks(.54,fract(s))-ks(.60,fract(s)))*.75); duz=.7; }
    else if(id<6.5){                                            // çizgili kumaş
      float s=step(.5,fract(u.x*.5)); c=mix(c,R(255.,248.,236.),s); float k=abs(fract(u.x)-.5); c=mix(c,ko*1.6,ks(.465,k)*.55); }
    else if(id<7.5){                                            // yaprak: orta damar, ışıklı uç
      c=mix(c*.86,c*1.12+vec3(.02,.03,.0),ks(.46,u.y)); c=mix(c,c*.72,(1.-ks(.07,abs(u.x)))*step(u.y,.86)*.8); }
    else if(id<8.5){                                            // kabuk
      float da=gr(vec2(u.x*9.+gr(p.xy*2.)*1.2,u.y*2.2)); c=mix(c,c*.66,ks(.60,da)); c=mix(c,c*1.2,ks(.72,1.-da)); }
    else if(id<9.5){ c=mix(c*.88,min(c*1.1+.03,1.),ks(.45,u.y)); duz=.55; }   // çiçek yaprağı
    else if(id<10.5){ duz=1.; }                                   // düz mürekkep / göz
    else if(id<11.5){ isl=.75; c=mix(c,c*1.1,ks(.5,lk)*.5); }      // parlak (göz, cila)
    else if(id<12.5){ c=mix(c,c*.90,ks(.55,gr(u*5.))); vec2 q=u*vec2(9.,7.); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q)-.5; float e=abs(length(f-vec2(0.,.25))-.36); c=mix(c,c*.72,(1.-ks(.05,e))*step(f.y,.2)*step(.42,hs(floor(q)))*.8); } // tüy
    else if(id<13.5){ float t=(u.y); c=mix(c*.82,c*1.10+vec3(.03,.04,.0),smoothstep(.0,.9,t)); c=mix(c,c*.84,ks(.05,u.x)); duz=.8; } // ot
    else if(id<14.5){                                           // ağaç tacı: ışık alan üstte açık, altta koyu fırça yaprakları
      float ust=dot(normalize(vNo),vec3(-.42,.80,.30)); c=mix(c*vec3(.80,.86,.90),c,ks(-.10,ust+(gr(u*3.)-.5)*.55)); c=mix(c,min(c*1.20+vec3(.05,.05,.0),1.),ks(.52,ust+(gr(u*2.6+4.)-.5)*.6));
      for(int k=0;k<2;k++){ vec2 q=u*(k==0?vec2(1.7,2.1):vec2(2.3,2.7))+float(k)*7.3; q.x+=.5*mod(floor(q.y),2.); vec2 h=floor(q), f=fract(q)-.5-(vec2(hs(h),hs(h+3.))-.5)*.34; float an=(hs(h+6.)-.5)*1.5+.5, r=hs(h+1.); f=vec2(f.x*cos(an)-f.y*sin(an),f.x*sin(an)+f.y*cos(an));
        float w=.17*(1.-pow(abs(f.x)/.34,1.7)), e=abs(f.y)-w, v=step(k==0?.34:.50,r)*step(abs(f.x),.34); vec3 y=ust>.15?min(c*1.26+.035,1.):c*vec3(.70,.84,.80);
        c=mix(c,y,v*(1.-ks(0.,e))); c=mix(c,ko*1.25,v*step(f.y,.0)*(1.-ks(.030,abs(e)))*.62); c=mix(c,ko*1.6,v*(1.-ks(.016,abs(f.y)))*step(abs(f.x),.22)*.35); } }
    float pu=clamp((length(vG)-24.)/80.,0.,.50); c=mix(c,uPus,pu); duz=max(duz,pu*.9); if(id>9.5&&id<10.5&&pu<.01) c=c;`;
  const RUZ = `#include <begin_vertex>
    { vec3 k=transformed;
      #ifdef USE_INSTANCING
        k=(instanceMatrix*vec4(transformed,1.)).xyz;
      #endif
      transformed.x+=sal*(sin(uT*1.25-k.x*.38+k.z*.2)*.62+sin(uT*2.7-k.x*1.1+k.y*.7)*.26+.18)*uEs; transformed.y+=sal*sin(uT*2.1+k.x*.8)*.10*uEs; }`;
  /* oyunun boyasına dünya konumu, köşe rengi ve rüzgâr ekler */
  function boyaM(o = {}) {
    const m = MV.boya({ isl: 0, yum: o.yum || 0, cift: o.cift, ortam: true, u: Object.assign({ uPus }, o.u || {}), desen: (o.on || '') + (o.desen || DESEN), bas: 'varying vec3 vW;' + (o.bas || '') }); m.vertexColors = o.renkli !== false; const es = m.onBeforeCompile, ak = m.customProgramCacheKey();
    m.onBeforeCompile = s => { es(s); s.uniforms.uT = uT; s.uniforms.uEs = uEs; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uT,uEs; attribute float sal;' + (o.vbas || '')).replace('#include <begin_vertex>', o.hareket || RUZ).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 k=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        k=instanceMatrix*k;
      #endif
      vW=(modelMatrix*k).xyz; }`); };
    m.customProgramCacheKey = () => 'futYer' + ak + (o.hareket || ''); return m;
  }
  function cizgiM(kalin, o = {}) {
    const m = MV.kontur(kalin, { geri: o.geri }); const es = m.onBeforeCompile;
    m.onBeforeCompile = s => { es(s); s.uniforms.uT = uT; s.uniforms.uEs = uEs; s.uniforms.uPus = uPus;
      s.vertexShader = s.vertexShader.replace('attribute float ck;', 'uniform vec3 uPus; attribute float ck; attribute float sal; attribute vec3 color; varying vec4 vR; uniform float uT,uEs;' + (o.vbas || '')).replace('#include <begin_vertex>', (o.hareket || RUZ) + `
        { vec4 w=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          w=instanceMatrix*w;
        #endif
        w=modelMatrix*w; float pu=clamp((-(viewMatrix*w).z-24.)/80.,0.,.50); vR=vec4(mix(mix(diffuse0,color*vec3(.30,.24,.36),.45),uPus,pu*1.1),1.); }`).replace('uniform float uK', 'const vec3 diffuse0=vec3(.024,.0075,.051); uniform float uK');
      s.fragmentShader = 'varying vec4 vR;\n' + s.fragmentShader.replace('vec4(diffuse,opacity)', 'vec4(vR.rgb,opacity)'); };
    m.customProgramCacheKey = () => 'futYerK' + (o.hareket || ''); return m;
  }
  function araziGeo(f, x0, x1, nx, Z) {
    const P = [], N = [], I = [], S = [], C = [], nz = Z.length; for (let j = 0; j < nz; j++) for (let i = 0; i <= nx; i++) { const x = K(x0, x1, i / nx), z = Z[j], e = .15, a = f(x + e, z) - f(x - e, z), b = f(x, z + e) - f(x, z - e); P.push(x, f(x, z), z); const l = Math.hypot(a, 2 * e, b); N.push(-a / l, 2 * e / l, -b / l); S.push(0); C.push(.10, .28, .10); }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } // Z küçülür: yüz yukarı
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); g.setAttribute('sal', new THREE.Float32BufferAttribute(S, 1)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
  }
  const aralik = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => K(a, b, i / n));
  /* boyalı bulutlar: tek doku (4 biçim), tek ağ */
  const BL = [ // hücre [x, y, w, h]; toplar [x, y, r] hücreye göre 0..1 (r genişliğe göre)
    [[0, 0, 1024, 440], [[.10, .74, .070], [.19, .62, .092], [.31, .50, .112], [.45, .40, .135], [.59, .47, .118], [.71, .58, .100], [.82, .68, .078], [.90, .77, .058], [.26, .74, .09], [.42, .74, .10], [.58, .75, .10], [.72, .77, .08]]],
    [[0, 444, 560, 300], [[.12, .74, .085], [.26, .58, .125], [.46, .44, .150], [.66, .56, .125], [.82, .70, .095], [.35, .72, .11], [.58, .72, .11]]],
    [[564, 444, 460, 300], [[.14, .76, .090], [.30, .60, .125], [.52, .42, .165], [.72, .60, .130], [.86, .76, .085], [.42, .72, .12], [.62, .72, .12]]],
    [[0, 750, 512, 270], [[.14, .73, .100], [.29, .60, .135], [.49, .50, .165], [.70, .61, .140], [.86, .73, .098], [.38, .68, .13], [.60, .68, .13]]],
    [[512, 750, 512, 270], [[.14, .74, .098], [.31, .54, .155], [.50, .60, .140], [.67, .52, .150], [.85, .73, .100], [.32, .68, .12], [.50, .68, .13], [.68, .68, .12]]]];
  function bulutDoku() {
    const t = document.createElement('canvas'); t.width = t.height = 1024; const c = t.getContext('2d'), r = MV.rasgele(3); c.lineCap = 'round';
    for (const [[X, Y, W, H], L] of BL) {
      const q0 = W * .11, T = L.map(([x, y, q]) => [X + x * W, Y + y * H, q * W]), hep = (e, dx, dy) => { c.beginPath(); T.forEach(([x, y, q]) => { c.moveTo(x + dx + q + e, y + dy); c.arc(x + dx, y + dy, Math.max(1, q + e), 0, 7); }); };
      c.save(); c.beginPath(); c.rect(X + 2, Y + 2, W - 4, H - 4); c.clip(); hep(5, 0, 0); c.fillStyle = '#8fabdd'; c.fill(); hep(0, 0, 0); c.fillStyle = '#c0d0f5'; c.fill(); hep(0, 0, 0); c.clip();
      const g = c.createLinearGradient(0, Y + H * .3, 0, Y + H); g.addColorStop(0, '#eef4ff'); g.addColorStop(.55, '#dbe6fd'); g.addColorStop(1, '#b4c7f2'); c.fillStyle = g; c.fillRect(X, Y, W, H);
      /* her top kendi ışığını alır: arkadan öne, sol üstten aydınlık */
      hep(-q0 * .10, -q0 * .16, -q0 * .26); c.fillStyle = '#ffffff'; c.fill();
      T.forEach(([x, y, q]) => { if (y > Y + H * .70) return; const a = c.createRadialGradient(x - q * .28, y - q * .34, q * .2, x - q * .1, y - q * .1, q * .98); a.addColorStop(0, '#ffffff'); a.addColorStop(.70, '#ffffff'); a.addColorStop(.86, 'rgba(255,255,255,.75)'); a.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = a; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); });
      T.forEach(([x, y, q], i) => { if (q < W * .095) return; const b = -.25 + r() * .5; c.strokeStyle = 'rgba(150,176,230,.62)'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, q * .80, b, b + 1.0); c.stroke(); c.lineWidth = 3.5; c.strokeStyle = 'rgba(150,176,230,.38)'; c.beginPath(); c.arc(x, y, q * .60, b + .25, b + .9); c.stroke(); });
      if (0) T.forEach(([x, y, q], i) => { const a = c.createRadialGradient(x - q * .30, y - q * .42, q * .15, x, y, q); a.addColorStop(0, '#ffffff'); a.addColorStop(.62, '#fdfeff'); a.addColorStop(.80, 'rgba(236,243,255,.95)'); a.addColorStop(1, 'rgba(206,220,250,0)'); c.fillStyle = a; c.beginPath(); c.arc(x, y, q * 1.0, 0, 7); c.fill();
        c.strokeStyle = 'rgba(158,180,228,.75)'; c.lineWidth = 4.5; const b = .15 + r() * .5; c.beginPath(); c.arc(x, y, q * .84, b, b + .85); c.stroke(); c.lineWidth = 3; c.strokeStyle = 'rgba(158,180,228,.45)'; c.beginPath(); c.arc(x - q * .05, y, q * .62, b + .3, b + .85); c.stroke(); });
      c.restore();
    }
    const d = new THREE.CanvasTexture(t); d.colorSpace = THREE.SRGBColorSpace; d.anisotropy = 4; return d;
  }
  /* ---------- biçimler ---------- */
  const sekil = L => { const s = new THREE.Shape(); L.forEach((n, i) => n.length === 2 ? (i ? s.lineTo(...n) : s.moveTo(...n)) : n.length === 4 ? s.quadraticCurveTo(...n) : s.bezierCurveTo(...n)); return s; };
  const kalip = (s, d, pah = .08, seg = 8) => { const g = new THREE.ExtrudeGeometry(s, { depth: d - pah * 2, bevelEnabled: pah > 0, bevelThickness: pah, bevelSize: pah, bevelOffset: -pah, bevelSegments: 1 + COK, curveSegments: COK ? seg : Math.max(1, Math.floor(seg * .6)) }); g.translate(0, 0, -(d - pah * 2) / 2); return g; };
  const kutu = (w, h, d, pah = .08) => { const a = w / 2, b = h / 2, r = Math.min(pah * 1.6, a * .8, b * .8); return kalip(sekil([[-a + r, -b], [a - r, -b], [a, -b, a, -b + r], [a, b - r], [a, b, a - r, b], [-a + r, b], [-a, b, -a, b - r], [-a, -b + r], [-a, -b, -a + r, -b]]), d, Math.min(pah, d * .4), 3); };
  const torna = (L, n = 24) => new THREE.LatheGeometry(L.map(a => new THREE.Vector2(a[0], a[1])), COK || n < 10 ? n : Math.round(n * .72));
  const boru = (N, r, kes = 7, n = 12) => { const e = new THREE.CatmullRomCurve3(N.map(a => V(...a))), F = e.computeFrenetFrames(n), R = typeof r === 'function' ? r : () => r; return MV.supur(n, kes, t => e.getPoint(t), t => R(t), t => R(t), t => { const i = Math.round(t * n); return { x: F.normals[i], y: F.binormals[i] }; }); };
  const yuva = (r, rx, ry, rz, w = 14, h = 10) => { const g = COK || w < 10 ? new THREE.SphereGeometry(r, w, h) : new THREE.SphereGeometry(r, Math.round(w * .75), Math.round(h * .7)); g.scale(rx || 1, ry || 1, rz || 1); return g; };
  const yildizS = (R, r, n = 5) => { const s = new THREE.Shape(); for (let i = 0; i <= n * 2; i++) { const a = i * PI / n + PI / 2, k = i % 2 ? r : R; i ? s.lineTo(Math.cos(a) * k, Math.sin(a) * k) : s.moveTo(Math.cos(a) * k, Math.sin(a) * k); } return s; };
  const kemerS = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, PI, false); s.lineTo(-w / 2, 0); return s; };

  const YB = MV.yaprakBoya = {
    dilim(c, x, y, r, r2, faz) { const n = Math.max(7, Math.round(r / r2 * 2.5)); for (let i = 0; i <= n; i++) { const a = i / n * 2 * PI + faz, a0 = a - PI / n, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r, k = r * 1.17; i ? c.quadraticCurveTo(x + Math.cos(a0) * k * 1.10, y + Math.sin(a0) * k * 1.10, X, Y) : c.moveTo(X, Y); } c.closePath(); },
    yaprak(c, x, y, l, a, dolgu, murek, en) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * .2, -l * .42, l * .72, -l * .36, l, 0); c.bezierCurveTo(l * .72, l * .36, l * .2, l * .42, 0, 0); if (murek) { c.strokeStyle = murek; c.lineWidth = en * 2; c.stroke(); } c.fillStyle = dolgu; c.fill(); if (murek) { c.strokeStyle = murek; c.globalAlpha *= .4; c.lineWidth = en * .6; c.beginPath(); c.moveTo(l * .1, 0); c.lineTo(l * .75, 0); c.stroke(); } c.restore(); },
    TUR: { agac: [[.50, .30, .19], [.30, .38, .16], [.70, .38, .16], [.17, .56, .125], [.83, .56, .125], [.35, .60, .16], [.66, .60, .16], [.50, .48, .19], [.24, .70, .10], [.76, .70, .10], [.50, .70, .13]],
      genis: [[.34, .36, .16], [.62, .31, .18], [.17, .52, .13], [.82, .48, .14], [.48, .47, .18], [.30, .62, .14], [.70, .62, .15], [.50, .67, .13], [.14, .66, .08], [.87, .64, .08]],
      cali: [[.50, .50, .22], [.27, .62, .17], [.74, .61, .18], [.13, .76, .11], [.88, .76, .10], [.38, .76, .15], [.62, .76, .15]],
      top: [[.50, .27, .17], [.30, .38, .17], [.70, .38, .17], [.22, .57, .15], [.78, .57, .15], [.35, .72, .16], [.65, .72, .16], [.50, .53, .22], [.50, .78, .13]] },
    tac(c, W, r, k, tur) {
      const L = YB.TUR[tur || 'agac'].map(([x, y, q]) => [x * W, y * W, q * W, r() * 6]), R2 = W * .052, EN = W * .011; c.lineJoin = c.lineCap = 'round';
      for (const [x, y, q] of L) for (let i = 0; i < 2; i++) { const a = Math.atan2(y - W * .52, x - W * .5) + (r() - .5) * 1.6; YB.yaprak(c, x + Math.cos(a) * q * .96, y + Math.sin(a) * q * .96, W * (.046 + .024 * r()), a + (r() - .5) * 1.5 + (Math.cos(a) > 0 ? .5 : -.5), Math.sin(a) < 0 ? k.acik : k.orta, k.murekkep, EN * .8); } // kenardan taşan yapraklar
      c.beginPath(); for (const [x, y, q, f] of L) YB.dilim(c, x, y, q, R2, f); c.strokeStyle = k.murekkep; c.lineWidth = EN * 2; c.stroke();
      for (const [x, y, q, f] of L) {
        const ust = 1 - y / W; c.save(); c.beginPath(); YB.dilim(c, x, y, q, R2, f); c.strokeStyle = k.koyu; c.lineWidth = EN * 1.1; c.stroke(); c.clip(); const g = c.createLinearGradient(x - q * .5, y - q, x + q * .5, y + q); g.addColorStop(0, ust > .45 ? k.acik : k.orta); g.addColorStop(.45, k.orta); g.addColorStop(1, k.koyu); c.fillStyle = g; c.fillRect(x - q * 1.4, y - q * 1.4, q * 2.8, q * 2.8);
        c.beginPath(); YB.dilim(c, x - q * .20, y - q * .26, q * .74, R2, f + 1); c.fillStyle = k.acik; c.globalAlpha = .30 + .55 * ust; c.fill(); c.beginPath(); YB.dilim(c, x - q * .32, y - q * .42, q * .44, R2, f + 2); c.fillStyle = k.isik; c.globalAlpha = .18 + .72 * ust; c.fill(); c.globalAlpha = 1;
        const n = Math.round(q / W * 95); for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * q * .92, X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d, is = -(Math.cos(a) * .6 + Math.sin(a) * .8) * d / q; c.globalAlpha = .55 + .35 * r(); YB.yaprak(c, X, Y, W * (.026 + .016 * r()), 1.1 + (r() - .5) * 1.7 + (X < x ? 1.1 : 0), is > .15 ? k.isik : is > -.25 ? k.acik : k.murekkep2 || k.koyu); } c.globalAlpha = 1; c.restore();
      }
      if (k.cicek) for (let i = 0; i < 30; i++) { const [x, y, q] = L[i % L.length], a = r() * 6.28, d = Math.sqrt(r()) * q * .85, X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d, z = W * (.011 + .006 * r()); c.fillStyle = k.cicek; for (let j = 0; j < 5; j++) { c.beginPath(); c.arc(X + Math.cos(j * 1.257) * z, Y + Math.sin(j * 1.257) * z, z * .72, 0, 7); c.fill(); } c.fillStyle = '#ffd36a'; c.beginPath(); c.arc(X, Y, z * .55, 0, 7); c.fill(); }
    },
    /* taç levhası: L: [x, y, z, hücre, en, ayna, ton] → bitkiAg ile aynı biçim */
  };
  function tacAg(TL, doku) {
    TL.sort((a, b) => a[2] - b[2]); const OF = [], P = [], U = [], S = [], F = [], I = []; for (const [x, y, z, k, w, ay] of TL) { const n = 4, b = P.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = i / n, v = j / n; P.push(x + (u - .5) * w, y + (v - .5) * w, z + .035 * w * (1 - 4 * (u - .5) * (u - .5))); U.push(((k % 2) * 512 + 3 + (ay > 0 ? u : 1 - u) * 506) / 1024, 1 - ((k >> 1) * 512 + 3 + (1 - v) * 506) / 1024); OF.push((u - .5) * w, .035 * w * (1 - 4 * (u - .5) * (u - .5))); S.push(.018 * w * v, .010 * w * Math.abs(u - .5)); F.push(x); if (i && j) { const q = b + j * (n + 1) + i; I.push(q - n - 2, q - n - 1, q - 1, q - 1, q - n - 1, q); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('ofs', new THREE.Float32BufferAttribute(OF, 2)); g.setAttribute('sal', new THREE.Float32BufferAttribute(S, 2)); g.setAttribute('faz', new THREE.Float32BufferAttribute(F, 1)); g.setIndex(I);
    const m = new THREE.ShaderMaterial({ transparent: true, uniforms: { uT, uEs, uPus, uD: { value: doku }, uOrtam: MV.ortam }, vertexShader: 'attribute vec2 sal,ofs; attribute float faz; varying vec2 vU; varying float vS; uniform float uT,uEs; void main(){ vU=uv; vec3 sg=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])), on=normalize(vec3(viewMatrix[0][2],0.,viewMatrix[2][2])); vec3 p=position+(sg-vec3(1.,0.,0.))*ofs.x+(on-vec3(0.,0.,1.))*ofs.y+on*.9*(1.-on.z); p.x+=sal.x*(.5+sin(uT*1.2+faz))*uEs+sal.y*sin(uT*2.6+faz+position.y*1.7)*uEs; p.y+=sal.y*sin(uT*2.1+position.x*1.3)*uEs; vec4 mv=modelViewMatrix*vec4(p,1.); vS=clamp((length(mv.xyz)-24.)/80.,0.,.50); gl_Position=projectionMatrix*mv; }',
      fragmentShader: `varying vec2 vU; varying float vS; uniform sampler2D uD; uniform vec3 uOrtam,uPus; void main(){ vec4 c=texture2D(uD,vU,-.7); if(c.a<.35) discard; c.rgb=mix(c.rgb/max(c.a,.5)*mix(c.a,1.,.0)+0.,uPus,vS); gl_FragColor=vec4(c.rgb*uOrtam,smoothstep(.35,.75,c.a));
        #include <colorspace_fragment>
      }` }); const o = new THREE.Mesh(g, m); o.name = 'tac'; o.renderOrder = -11; o.frustumCulled = false; return o;
  }
  const HU = 1.6; // bir resmin dünyadaki eni
  function bitkiDoku() {
    const t = document.createElement('canvas'); t.width = t.height = 1024; const c = t.getContext('2d'), r = MV.rasgele(21); c.lineJoin = c.lineCap = 'round'; const MK = '#3a1c52', IN = 5.2;
    const gec = (y0, y1, a, b) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
    /* yol önce mürekkeple çizilir, sonra boyanır; `ic` boyanın içine kırpılıp çalışır */
    const sekil2 = (yol, dolgu, ic, en = IN, mu = MK) => { c.beginPath(); yol(); c.strokeStyle = mu; c.lineWidth = en * 2; c.stroke(); c.fillStyle = dolgu; c.fill(); if (ic) { c.save(); c.clip(); ic(); c.restore(); } };
    const yaprak = (x, y, L, w, a, k1, k2, kiv = .35) => { const X = q => x + Math.sin(a + kiv * a * q) * L * q, Y = q => y - Math.cos(a + kiv * a * q) * L * q, px = Math.cos(a), py = Math.sin(a), yol = () => { c.moveTo(x - w * .6, y); c.quadraticCurveTo(X(.45) - px * w * 1.25, Y(.45) - py * w * 1.25, X(1), Y(1)); c.quadraticCurveTo(X(.5) + px * w * 1.05, Y(.5) + py * w * 1.05, x + w * .6, y); c.closePath(); };
      c.save(); sekil2(yol, gec(y - L, y, k1, k2), () => { c.fillStyle = 'rgba(255,255,190,.34)'; c.beginPath(); c.moveTo(x - w * .6, y); c.quadraticCurveTo(X(.45) - px * w * 1.25, Y(.45) - py * w * 1.25, X(1), Y(1)); c.quadraticCurveTo(X(.5) - px * w * .1, Y(.5) - py * w * .1, x, y); c.fill(); }, 4.2, '#235440'); c.restore(); };
    const G = [['#a8e05c', '#3f9a48'], ['#c4ec6c', '#56ad4a'], ['#7fcf52', '#2f8748']];
    const sap = (x0, y0, x1, y1, k = 5) => { const yol = () => { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x0 + (x1 - x0) * .2, (y0 + y1) / 2, x1, y1); }; yol(); c.strokeStyle = '#235440'; c.lineWidth = k + 8; c.stroke(); yol(); c.strokeStyle = '#4fa848'; c.lineWidth = k; c.stroke(); c.save(); c.translate(-k * .22, 0); yol(); c.strokeStyle = '#9bdc62'; c.lineWidth = k * .4; c.stroke(); c.restore(); };
    const papatya = (x, y, R, a, b, n = 11, eg = .82) => { c.save(); c.translate(x, y); c.scale(1, eg); const ta = i => { const q = i / n * 2 * PI + .2, X = Math.cos(q), Y = Math.sin(q), l = R * (.94 + .12 * ((i * 7) % 3) / 2); return () => { c.moveTo(X * R * .2, Y * R * .2); c.bezierCurveTo((X * .7 - Y * .36) * l, (Y * .7 + X * .36) * l, (X * 1.05 - Y * .22) * l, (Y * 1.05 + X * .22) * l, X * l, Y * l); c.bezierCurveTo((X * 1.05 + Y * .22) * l, (Y * 1.05 - X * .22) * l, (X * .7 + Y * .36) * l, (Y * .7 - X * .36) * l, X * R * .2, Y * R * .2); }; };
      for (const m of [1, 0]) for (let i = 0; i < n; i++) if (i % 2 === m) sekil2(ta(i), (() => { const g = c.createRadialGradient(0, 0, R * .2, 0, 0, R); g.addColorStop(0, b); g.addColorStop(.55, a); g.addColorStop(1, a); return g; })(), () => { const q = i / n * 2 * PI + .2; c.strokeStyle = b; c.lineWidth = 2.6; c.beginPath(); c.moveTo(Math.cos(q) * R * .4, Math.sin(q) * R * .4); c.lineTo(Math.cos(q) * R * .76, Math.sin(q) * R * .76); c.stroke(); }, IN * .72);
      sekil2(() => c.arc(0, 0, R * .36, 0, 7), '#ffc437', () => { c.fillStyle = '#f0973a'; c.beginPath(); c.arc(R * .10, R * .14, R * .34, 0, 7); c.fill(); c.fillStyle = '#ffce46'; c.beginPath(); c.arc(-R * .04, -R * .05, R * .30, 0, 7); c.fill(); c.fillStyle = '#fff0a6'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(Math.cos(i * 2.4) * R * .055 * i * .8 - R * .06, Math.sin(i * 2.4) * R * .055 * i * .8 - R * .08, R * .035, 0, 7); c.fill(); } }, IN * .72); c.restore(); };
    const lale = (x, y, R, a, b, k, eg = 0) => { c.save(); c.translate(x, y); c.rotate(eg); const yan = s => () => { c.moveTo(0, R * .9); c.bezierCurveTo(s * R * 1.05, R * .85, s * R * .98, -R * .15, s * R * .74, -R * 1.02); c.bezierCurveTo(s * R * .3, -R * .7, 0, -R * .3, 0, R * .9); };
      sekil2(() => { c.moveTo(-R * .5, 0); c.quadraticCurveTo(-R * .45, -R * .8, -R * .22, -R * 1.08); c.quadraticCurveTo(0, -R * .8, R * .22, -R * 1.08); c.quadraticCurveTo(R * .45, -R * .8, R * .5, 0); c.closePath(); }, k); sekil2(yan(1), gec(-R, R, b, k)); sekil2(yan(-1), gec(-R, R, a, b), () => { c.fillStyle = 'rgba(255,255,255,.42)'; c.beginPath(); c.ellipse(-R * .56, -R * .1, R * .10, R * .42, .12, 0, 7); c.fill(); });
      sekil2(() => { c.moveTo(0, R * .95); c.bezierCurveTo(-R * .82, R * .5, -R * .5, -R * .4, 0, -R * .84); c.bezierCurveTo(R * .5, -R * .4, R * .82, R * .5, 0, R * .95); }, gec(-R * .8, R, a, b), () => { c.strokeStyle = k; c.lineWidth = 2.6; for (const s of [-.2, 0, .2]) { c.beginPath(); c.moveTo(s * R * .5, R * .7); c.quadraticCurveTo(s * R * 1.4, 0, s * R * .7, -R * .4); c.stroke(); } c.fillStyle = 'rgba(255,255,255,.40)'; c.beginPath(); c.ellipse(-R * .22, -R * .05, R * .07, R * .3, .15, 0, 7); c.fill(); }); c.restore(); };
    const cik = (x, y, R, a, b, q) => { c.save(); c.translate(x, y); c.rotate(q); const yol = () => { for (let i = 0; i < 5; i++) { const w = i / 5 * 2 * PI; c.moveTo(0, 0); c.ellipse(Math.cos(w) * R * .52, Math.sin(w) * R * .52, R * .52, R * .40, w, 0, 7); } }; c.beginPath(); yol(); c.strokeStyle = MK; c.lineWidth = IN * 1.5; c.stroke(); for (let i = 0; i < 5; i++) { const w = i / 5 * 2 * PI; c.beginPath(); c.ellipse(Math.cos(w) * R * .52, Math.sin(w) * R * .52, R * .52, R * .40, w, 0, 7); c.fillStyle = Math.sin(w + q) > .2 ? b : a; c.fill(); c.strokeStyle = 'rgba(43,21,64,.28)'; c.lineWidth = 2; c.stroke(); } c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(0, 0, R * .22, 0, 7); c.fill(); c.restore(); };
    /* basamak (acı bakla): sarmal dizilmiş minik çiçekler, üstte tomurcuk */
    const bakla = (x, y0, y1, a, b, k) => { for (let j = 9; j >= 0; j--) { const q = j / 9, y = y0 + (y1 - y0) * q, w = 25 * (1 - q * .80) + 3; if (q > .82) { sekil2(() => c.ellipse(x + (j % 2 ? 2 : -2), y, 6, 8, 0, 0, 7), k, null, 4); continue; } for (const s of (j % 2 ? [-1, 1, 0] : [-.62, .62])) cik(x + s * w, y + Math.abs(s) * 6, 13 * (1 - q * .38), a, b, s * .7 + j); } };
    const hucre = (i, f) => { c.save(); c.translate((i % 4) * 256, Math.floor(i / 4) * 256); c.beginPath(); c.rect(2, 2, 252, 252); c.clip(); const g = c.createRadialGradient(128, 0, 4, 128, 0, 74); g.addColorStop(0, 'rgba(34,96,62,.55)'); g.addColorStop(1, 'rgba(34,96,62,0)'); c.save(); c.translate(0, 238); c.scale(1, .17); c.fillStyle = g; c.fillRect(20, -90, 216, 180); c.restore(); f(); c.restore(); };
    const ot = (L, dx = 0) => L.forEach(([x, l, w, a, k]) => yaprak(128 + dx + x, 238, l, w, a, G[k][0], G[k][1]));
    hucre(0, () => ot([[-20, 96, 9, -.62, 2], [22, 104, 9, .60, 2], [-8, 142, 10, -.24, 0], [12, 132, 10, .30, 0], [2, 112, 10, .04, 1], [-26, 60, 8, -.9, 0], [28, 58, 8, .95, 1]]));
    hucre(1, () => ot([[-34, 74, 10, -.7, 0], [-14, 98, 11, -.3, 2], [30, 80, 10, .72, 0], [12, 92, 11, .26, 2], [-2, 74, 11, -.04, 1], [-22, 48, 9, -.75, 1], [20, 46, 9, .62, 1]]));
    hucre(2, () => { for (const [x, y, q] of [[104, 66, -.2], [150, 50, .15], [172, 92, .4]]) { sap(128, 236, x, y + 20, 3); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) sekil2(() => c.ellipse(x + s * 6 + q * i * -4, y + i * 9, 5, 8, s * -.5, 0, 7), i < 3 ? '#fff0ba' : '#eccb74', null, 3.6); } ot([[-20, 90, 9, -.6, 2], [20, 86, 9, .66, 0], [-6, 108, 9, -.2, 0], [8, 84, 9, .18, 1]]); });
    hucre(3, () => { for (const [x, y, R, k] of [[78, 206, 30, 0], [176, 208, 30, 0], [104, 176, 32, 1], [152, 178, 32, 1], [128, 206, 34, 2]]) for (let i = 0; i < 6; i++) { const q = i / 6 * 2 * PI + k; yaprak(x + Math.cos(q) * 5, y + Math.sin(q) * 5, R, 9, q, ['#7ecb52', '#93d858', '#b4e66a'][k], ['#2f8748', '#429a48', '#58ae4a'][k], 0); } cik(104, 160, 13, '#fff', '#ffe3ef', 0); cik(154, 168, 12, '#fff', '#ffe3ef', 1); cik(128, 196, 13, '#fff', '#ffe3ef', 2); });
    const alt = () => ot([[-16, 74, 9, -.72, 2], [16, 78, 9, .70, 0], [2, 56, 9, .1, 1]]);
    hucre(4, () => { sap(126, 236, 98, 78); sap(130, 236, 174, 120); alt(); papatya(174, 116, 35, '#ffffff', '#dfe2fa'); papatya(96, 72, 44, '#ffffff', '#dfe2fa', 12); });
    hucre(5, () => { sap(126, 236, 158, 74); sap(130, 236, 78, 128); alt(); papatya(78, 124, 33, '#ffd3e6', '#ff9cc6'); papatya(160, 68, 42, '#ffd9ea', '#ff9cc6', 12); });
    hucre(6, () => { sap(126, 236, 104, 104, 6); sap(130, 236, 178, 138, 5); ot([[-18, 118, 13, -.52, 2], [22, 112, 13, .56, 0]]); lale(182, 112, 29, '#ff9a8a', '#f2606c', '#c93c62', .16); lale(100, 72, 37, '#ff9f8c', '#f5626c', '#c93c62', -.10); });
    hucre(7, () => { sap(126, 236, 152, 92, 6); sap(130, 236, 80, 140, 5); ot([[-20, 104, 13, -.60, 0], [18, 120, 13, .50, 2]]); lale(76, 114, 28, '#ffe07a', '#ffb13e', '#e07a38', -.18); lale(155, 62, 37, '#ffe07a', '#ffb13e', '#e07a38', .10); });
    hucre(8, () => { sap(126, 236, 124, 96, 6); ot([[-18, 122, 14, -.44, 0], [20, 100, 13, .62, 2]]); lale(124, 64, 39, '#ffc6e2', '#ff86ba', '#d4558e', .04); });
    hucre(9, () => { sap(128, 236, 92, 120, 5); sap(130, 236, 162, 90, 5); alt(); bakla(90, 176, 84, '#c9b0ff', '#9470ec', '#7a55d2'); bakla(163, 168, 30, '#c9b0ff', '#9470ec', '#7a55d2'); });
    hucre(10, () => { sap(130, 236, 118, 90, 5); ot([[-18, 92, 10, -.66, 2], [18, 86, 10, .7, 0]]); bakla(120, 182, 30, '#a8d8ff', '#5f9ff0', '#4478d2'); });
    hucre(11, () => { for (const [x, y, R] of [[70, 118, 21], [186, 126, 20], [104, 72, 24], [156, 80, 23], [130, 130, 24]]) { sap(128, 236, x, y, 3.5); cik(x, y, R, '#ffe768', '#ffc53a', x); } alt(); });
    hucre(12, () => { const gel = (x, y, R, q) => { c.save(); c.translate(x, y); c.rotate(q); for (const [ax, ay, w, h, k1, k2] of [[0, -.30, 1, .72, '#ff8a6a', '#e4505a'], [-.42, .05, .72, .66, '#ff9474', '#ef5c5c'], [.42, .05, .72, .66, '#fb7862', '#dc4a58'], [0, .30, .92, .58, '#ffa684', '#f2645e']]) sekil2(() => c.ellipse(ax * R, ay * R, w * R, h * R, 0, 0, 7), gec((ay - h) * R, (ay + h) * R, k1, k2), null, 5); c.fillStyle = '#5a2a5e'; c.beginPath(); c.ellipse(0, -R * .02, R * .26, R * .2, 0, 0, 7); c.fill(); c.fillStyle = '#ffe08a'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(Math.cos(i * .7) * R * .36, Math.sin(i * .7) * R * .28, 2.6, 0, 7); c.fill(); } c.restore(); }; sap(126, 236, 96, 84, 4); sap(130, 236, 172, 118, 4); alt(); gel(174, 112, 30, .2); gel(94, 76, 38, -.12); });
    hucre(13, () => { for (const [x, y, R, a, b] of [[62, 206, 17, '#fff', '#dfe2fa'], [104, 192, 19, '#fff', '#dfe2fa'], [150, 206, 18, '#fff', '#dfe2fa'], [192, 194, 16, '#ffd9ea', '#ff9cc6'], [126, 222, 15, '#ffd9ea', '#ff9cc6']]) { yaprak(x - 6, y + 22, 26, 7, -.9, G[1][0], G[1][1]); yaprak(x + 6, y + 22, 26, 7, .9, G[0][0], G[0][1]); papatya(x, y, R, a, b, 8, .7); } });
    hucre(14, () => ot([[-40, 40, 8, -.6, 1], [-22, 54, 8, -.25, 0], [-4, 44, 8, .2, 1], [16, 56, 8, .2, 0], [34, 42, 8, .55, 1]]));
    hucre(15, () => { const puf = (x, y, R) => { const g = c.createRadialGradient(x - R * .3, y - R * .3, 2, x, y, R); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#dbe6fb'); c.beginPath(); for (let i = 0; i < 16; i++) { const q = i / 16 * 2 * PI; c.moveTo(x + Math.cos(q) * R * .88 + R * .17, y + Math.sin(q) * R * .88); c.arc(x + Math.cos(q) * R * .88, y + Math.sin(q) * R * .88, R * .17, 0, 7); } c.strokeStyle = MK; c.lineWidth = IN * 1.6; c.stroke(); c.fillStyle = '#f1f5ff'; c.fill(); c.beginPath(); c.arc(x, y, R * .95, 0, 7); c.fillStyle = g; c.fill(); c.strokeStyle = '#a9bde6'; c.lineWidth = 2; for (let i = 0; i < 18; i++) { const q = i / 18 * 2 * PI, l = R * (i % 2 ? .82 : .62); c.beginPath(); c.moveTo(x + Math.cos(q) * R * .2, y + Math.sin(q) * R * .2); c.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); c.stroke(); c.beginPath(); c.arc(x + Math.cos(q) * l, y + Math.sin(q) * l, 3, 0, 7); c.stroke(); } c.fillStyle = '#c79a5e'; c.beginPath(); c.arc(x, y, R * .18, 0, 7); c.fill(); }; sap(126, 236, 98, 82, 4); sap(130, 236, 172, 130, 4); alt(); puf(174, 118, 25); puf(96, 74, 33); });
    const d = new THREE.CanvasTexture(t); d.colorSpace = THREE.SRGBColorSpace; d.anisotropy = 4; return d;
  }
  /* L: [x, y, z, resim, boy, ayna(±1), ton] arkadan öne sıralanır */
  function bitkiAg(L, doku, sira) {
    L.sort((a, b) => a[2] - b[2]); const OF = [], P = [], U = [], S = [], T = [], I = [];
    for (const [x, y, z, k, s, ay, to] of L) { const w = HU * s, b = P.length / 3; for (let j = 0; j < 4; j++) { const q = j / 3; for (const i of [0, 1]) { P.push(x + (i - .5) * w, y + (q - .07) * w, z); OF.push((i - .5) * w); const u = ay > 0 ? i : 1 - i; U.push(((k % 4) * 256 + 3 + u * 250) / 1024, 1 - (Math.floor(k / 4) * 256 + 3 + (1 - q) * 250) / 1024); S.push(Math.max(0, q - .07) ** 1.6 * .30 * w); T.push(to); } if (j) { const a = b + j * 2 - 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('sal', new THREE.Float32BufferAttribute(S, 1)); g.setAttribute('ofs', new THREE.Float32BufferAttribute(OF, 1)); g.setAttribute('ton', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(I);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT, uEs, uPus, uD: { value: doku }, uOrtam: MV.ortam }, vertexShader: `attribute float sal,ton,ofs; varying vec2 vU; varying float vT,vS; uniform float uT,uEs; void main(){ vec3 sg=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])), on=normalize(vec3(viewMatrix[0][2],0.,viewMatrix[2][2])); vec3 transformed=position+(sg-vec3(1.,0.,0.))*ofs; ${RUZ.replace('#include <begin_vertex>', '')} vU=uv; vT=ton; vS=0.; gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.); }`,
      fragmentShader: `varying vec2 vU; varying float vT,vS; uniform sampler2D uD; uniform vec3 uOrtam; void main(){ vec4 c=texture2D(uD,vU,-.6); if(c.a<.02) discard; c.rgb*=vT; c.rgb=mix(c.rgb,vec3(.50,.78,.62),vS); gl_FragColor=vec4(c.rgb*uOrtam,c.a);
        #include <colorspace_fragment>
      }` }); const o = new THREE.Mesh(g, m); o.name = 'bitki'; o.renderOrder = sira; o.frustumCulled = false; return o;
  }


  const ORDEK = `#include <begin_vertex>
    { float f=instanceMatrix[3].x*3.2, a=abs(sal)>1.5?0.:1.; if(abs(sal)>.5&&abs(sal)<1.5){ float q=fract(f/6.2832+(sal>0.?0.:.5)); float yo=q<.5?1.-4.*q:-1.+4.*(q-.5); transformed.x+=yo*.245*a; transformed.y+=q<.5?0.:sin((q-.5)*6.2832)*.13; } }`; // ayak basarken yerde sabit kalır
  function ordekGeo() {
    const Y = Yigin(4.5), S = '#fff3cf', y = (g, o) => Y.ekle(g, o);
    y(MV.supur(COK ? 14 : 10, COK ? 12 : 9, t => V(K(-.72, .52, t), .52 + .20 * Math.pow(1 - t, 3) + .04 * t, 0), t => .03 + .37 * Math.pow(Math.sin(PI * Math.min(.94, .05 + t * .9)), .75), t => .03 + .34 * Math.pow(Math.sin(PI * Math.min(.94, .05 + t * .9)), .75), () => ({ x: V(0, 1, 0), y: V(0, 0, 1) })), { id: 12, renk: S });
    y(boru([[.30, .62, 0], [.46, .86, 0], [.44, 1.10, 0]], t => K(.22, .17, t), 10, 6), { id: 0, renk: S }); y(yuva(.29, 1.03, .95, .95, 16, 12), { id: 0, renk: S, M: mat(.48, 1.27, 0) });
    y(MV.supur(8, 10, t => V(.70 + t * .27, 1.21 - .02 * t, 0), t => K(.09, .045, t), t => .13 + .05 * Math.sin(t * PI) - .04 * t, () => ({ x: V(0, 1, 0), y: V(0, 0, 1) })), { id: 11, renk: '#ff9d3c' });
    for (const s of [-1, 1]) { y(MV.supur(9, 8, t => V(K(.26, -.52, t), .60 + .08 * t, s * (.33 - .05 * t)), t => .02 + .19 * Math.pow(Math.sin(PI * Math.min(.95, .1 + t * .86)), .7), t => .05, () => ({ x: V(0, 1, 0), y: V(0, 0, 1) })), { id: 12, renk: '#ffd88a' }); y(yuva(.085, .9, 1.2, .5, 12, 9), { id: 11, renk: '#33204d', M: mat(.60, 1.34, s * .235, 0, s * .5), kalin: 0 }); y(yuva(.032, 1, 1, .6, 7, 5), { id: 10, renk: '#ffffff', M: mat(.605, 1.385, s * .285), kalin: 0 });
      y(boru([[.02, .30, s * .15], [.03, .05, s * .16]], .035, 6, 3), { id: 0, renk: '#ff9d3c', sal: s }); y(kalip(sekil([[-.08, -.05], [.20, -.14], [.17, -.04], [.25, 0], [.17, .04], [.20, .14], [-.08, .05]]), .06, .015, 3), { id: 0, renk: '#ff9d3c', sal: s, M: mat(.03, .035, s * .16, -PI / 2) }); }
    y(boru([[.40, 1.50, 0], [.34, 1.62, 0], [.24, 1.66, 0]], t => K(.05, .02, t), 6, 5), { id: 0, renk: S }); return Y.bit();
  }
  function ucusan() {
    const n = 34, P = [], A = [], I = [], r = MV.rasgele(9); for (let i = 0; i < n; i++) { const a = [r(), r(), r(), i % 3 ? 1 : 0], b = P.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { P.push(x, y, 0); A.push(...a); } I.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT, uOrtam: MV.ortam }, vertexShader: `attribute vec4 a; varying vec2 vU; varying vec4 vA; uniform float uT; void main(){ vU=position.xy; vA=a; float h=.9+.7*a.x, x=mod(a.x*44.+uT*h*.8,44.)-22., y=.6+a.y*5.5+sin(uT*.7+a.z*20.)*.9, z=-13.5+a.z*6.; float q=uT*(.5+a.y)+a.z*9.; q=a.w>.5?q:.35*sin(q); vec2 k=position.xy*(a.w>.5?vec2(.08,.08*(.45+.55*abs(sin(q*1.3)))):vec2(.15)); k=mat2(cos(q),sin(q),-sin(q),cos(q))*k; gl_Position=projectionMatrix*modelViewMatrix*vec4(vec3(x,y,z)+vec3(k,0.),1.); }`,
      fragmentShader: `varying vec2 vU; varying vec4 vA; uniform vec3 uOrtam; ${MV.GLSL} void main(){ vec2 q=vU; vec3 c; float a; if(vA.w>.5){ float e=length(q*vec2(1.,1.+.35*q.x))-.72; vec3 t=vA.y<.5?R(255.,170.,204.):R(255.,240.,250.); c=mix(R(150.,84.,140.),mix(t*.86,t,ks(0.,q.y+q.x*.4)),1.-ks(-.20,e)); a=1.-ks(0.,e); }
        else { float an=atan(q.x,q.y-.05), r=length(q-vec2(0.,.05)); float s=1.-ks(.30,abs(fract(an*1.91+.5)-.5)*r*2.4+.10); a=step(-1.25,an)*step(an,1.25)*(1.-ks(.92,r))*max(s*.85,ks(.80,r)*.9)+(1.-ks(.05,abs(q.x)))*step(q.y,.05)*step(-.75,q.y); float to=1.-ks(.0,length((q+vec2(0.,.8))*vec2(1.5,1.))-.17); c=mix(vec3(1.),R(140.,96.,90.),to); a=clamp(max(a,to),0.,1.); }
        gl_FragColor=vec4(c*uOrtam,a*.95); if(a<.01) discard;
        #include <colorspace_fragment>
      }` }); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; return o;
  }

  const rv = s => { const c = new THREE.Color(s); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
  /* L: [biçim 0-4, x, y, z, en] */
  let _bd = null;
  function bulutlar(L, renk) {
    const P = [], U = [], F = [], I = [], r = MV.rasgele(4); _bd = _bd || bulutDoku();
    L.forEach(([k, x, y, z, w]) => { const [X, Y, W, H] = BL[k][0], h = w * H / W, n = P.length / 3, f = r() * 6.28; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { P.push(x + (i - .5) * w, y + (j - .5) * h, z); U.push((X + 3 + i * (W - 6)) / 1024, 1 - (Y + 3 + (1 - j) * (H - 6)) / 1024); F.push(f); } I.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('faz', new THREE.Float32BufferAttribute(F, 1)); g.setIndex(I);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT, uD: { value: _bd }, uOrtam: MV.ortam, uR: { value: new THREE.Color(renk || '#ffffff') } }, vertexShader: 'attribute float faz; varying vec2 vU; uniform float uT; void main(){ vU=uv; vec3 p=position; p.x+=sin(uT*.03+faz)*6.; p.y+=sin(uT*.3+faz)*.2; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: `varying vec2 vU; uniform sampler2D uD; uniform vec3 uOrtam,uR; void main(){ gl_FragColor=texture2D(uD,vU); if(gl_FragColor.a<.01) discard; gl_FragColor.rgb*=uOrtam*uR;
      #include <colorspace_fragment>
      }` }); const o = new THREE.Mesh(g, m); o.name = 'bulut'; o.frustumCulled = false; o.renderOrder = -30; return o;
  }
  /* ---------- saha dışı yer: |x|<19, z>-17 düz; sonra kabarır, uzakta iki tepe sırası ---------- */
  function zemin(x, z) {
    const d = Math.hypot(Math.max(0, Math.abs(x) - 19), Math.max(0, -z - 17)), r = Math.hypot(x * .8, Math.min(z, 0));
    let y = -.03 + yum(0, 12, d) * (1.0 + .45 * Math.sin(x * .21 + 1.2) + .3 * Math.sin(z * .27 + x * .1));
    y += Math.exp(-((r - 41 - 2 * Math.sin(x * .09)) ** 2) / 60) * (5.0 + 1.7 * Math.sin(x * .13 + 2.2) + .9 * Math.sin(x * .26 + z * .1)); y += Math.exp(-((r - 62) ** 2) / 110) * (10.5 + 2.6 * Math.sin(x * .08 + .4) + 1.4 * Math.sin(x * .17 + 2)); return y;
  }
  const HX = -32, HW = 64, HZ = -32, HD = 48;
  /* R gölge, G toprak yol. golge: [x, z, rx, rz]; yol: [en, [[x,z]...]] */
  function yerHaritasi(golge, yol) {
    const t = document.createElement('canvas'); t.width = 1024; t.height = 768; const c = t.getContext('2d'), k = 16, X = x => (x - HX) * k, Z = z => (z - HZ) * k; c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 768); c.globalCompositeOperation = 'lighter'; c.lineCap = c.lineJoin = 'round';
    c.filter = 'blur(5px)'; c.strokeStyle = '#0f0'; yol.forEach(([w, L]) => { c.lineWidth = w * k; c.beginPath(); L.forEach((n, i) => i ? c.lineTo(X(n[0]), Z(n[1])) : c.moveTo(X(n[0]), Z(n[1]))); c.stroke(); });
    c.filter = 'blur(4px)'; c.fillStyle = '#f00'; golge.forEach(([x, z, a, b]) => { c.beginPath(); c.ellipse(X(x), Z(z), a * k, b * k, 0, 0, 7); c.fill(); });
    const d = new THREE.CanvasTexture(t); d.colorSpace = THREE.NoColorSpace; d.flipY = false; d.anisotropy = 4; return d;
  }
  /* r: {a, b, koyu, acik, top1, top2} renkler; uzak: tepelerin GLSL deseni (c'yi yazar, q=dünya xz) */
  function zeminAg(harita, r, uzak) {
    const nx = 72 + 28 * COK, X = [], Z = []; for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1; X.push(Math.sign(u) * (Math.abs(u) * 34 + Math.pow(Math.abs(u), 4) * 62)); } const nz = 40 + 20 * COK; for (let j = 0; j <= nz; j++) { const t = j / nz; Z.push(26 - t * 58 - Math.pow(t, 3) * 44); }
    const P = [], N = [], I = [], C = [], c0 = new THREE.Color(r.koyu); for (const z of Z) for (const x of X) { const e = .2, y = zemin(x, z), a = zemin(x + e, z) - zemin(x - e, z), b = zemin(x, z + e) - zemin(x, z - e), l = Math.hypot(a, 2 * e, b); P.push(x, y, z); N.push(-a / l, 2 * e / l, -b / l); C.push(c0.r, c0.g, c0.b); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const n = P.length / 3, g = new THREE.BufferGeometry(), F = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', F(P, 3)); g.setAttribute('normal', F(N, 3)); g.setAttribute('uv', F(new Float32Array(n * 2), 2)); g.setAttribute('sal', F(new Float32Array(n), 1)); g.setAttribute('color', F(C, 3)); g.setIndex(I);
    const m = boyaM({ renkli: false, yum: .14, u: { uH: { value: harita } }, desen: `
      vec2 q=vW.xz; vec4 h=texture2D(uH,(q-vec2(${HX}.,${HZ}.))/vec2(${HW}.,${HD}.)); h*=step(abs(q.x),31.8)*step(abs(q.y+8.),23.8);
      float uz=length(vec2(q.x*.8,min(q.y,0.))), D=smoothstep(27.,32.,uz); vec2 k=q*vec2(.30,.62); float a=gr(k+gr(k*2.7)*.7), b=gr(k*2.3+7.);
      c=mix(${rv(r.a)},${rv(r.b)},ks(.52,a)); c=mix(c,${rv(r.acik)},ks(.64,1.-a)*.7); c=mix(c,${rv(r.koyu)},ks(.68,a*.55+b*.45)*.6);
      { vec2 t=q*vec2(2.1,3.2), i=floor(t), f=fract(t)-.5; float s=hs(i); f-=vec2(hs(i+3.)-.5,hs(i+5.)-.5)*.5; float w=.10*(1.-f.y*2.6), ot=step(.66,s)*(1.-ks(.028,abs(abs(f.x)-w*.9)))*step(abs(f.y),.16); c=mix(c,${rv(r.koyu)},ot*.8*(1.-h.g)*(1.-D)); }
      float y=h.g+(gr(q*vec2(1.3,2.6))-.5)*.30, yo=ks(.42,y); vec3 to=mix(${rv(r.top1)},${rv(r.top2)},ks(.55,gr(q*vec2(.8,2.2)+3.)));
      { vec2 t=q*vec2(1.5,2.6), i=floor(t), f=fract(t)-.5-vec2(hs(i)-.5,hs(i+2.)-.5)*.4; float s=.10+.12*hs(i+8.), e=length(f)-s, v=step(.70,hs(i+4.)); to=mix(to,to*1.25+.03,v*(1.-ks(0.,e))); to=mix(to,to*.6,v*(1.-ks(.030,abs(e)))*.8); }
      c=mix(c,${rv(r.koyu)},ks(.30,y)*(1.-yo)); c=mix(c,to,yo);
      vec3 yk=c; { ${uzak} } c=mix(yk,c,D);
      float s=ks(.40,h.r); c=mix(c,doy(c,1.15)*vec3(.60,.62,.80),s*.70); { float pu=clamp((length(vG)-24.)/80.,0.,.50); c=mix(c,uPus,pu); } duz=.35+.25*D;` });
    const o = new THREE.Mesh(g, m); o.name = 'zemin'; return o;
  }
  /* yuvarlak taş */
  function tas(Y, x, y, z, s, a, b) { const g = new THREE.SphereGeometry(1, 10 + COK * 5, 7 + COK * 3), p = g.attributes.position, N = g.attributes.normal; g.scale(1.25, .78, 1); for (let i = 0; i < p.count; i++) { const k = 1 + .10 * Math.sin(p.getX(i) * 4 + x) * Math.cos(p.getZ(i) * 3 + z); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); const l = Math.hypot(p.getX(i) / 1.56, p.getY(i) / .61, p.getZ(i)) || 1; N.setXYZ(i, p.getX(i) / 1.56 / l, p.getY(i) / .61 / l, p.getZ(i) / l); } Y.ekle(g, { id: 0, renk: a, renk2: b, M: mat(x, y + s * .28, z, 0, x, 0, s) }); }
  /* taç dokusu: 4 renk takımı. Taç: TL.push([x, y orta, z, hücre, en, ayna, ton]) */
  function tacDoku(T, tohum) { const t = document.createElement('canvas'); t.width = t.height = 1024; const c = t.getContext('2d'), r = MV.rasgele(tohum); T.forEach((k, i) => { c.save(); c.translate((i % 2) * 512 + 8, (i >> 1) * 512 + 8); YB.tac(c, 496, r, k, k.tur); c.restore(); }); const d = new THREE.CanvasTexture(t); d.colorSpace = THREE.SRGBColorSpace; d.anisotropy = 4; return d; }
  const AYRI = MV.pc ? 9 : 7;
  /* ağaç: kıvrık gövde + kökler + taç levhası. h: gövde boyu, k: kalınlık çarpanı */
  function agac(Y, TL, r, x, z, h, k, en, hucre, renk) {
    const y = zemin(x, z), eg = (r() - .5) * .9, M = mat(x, y, z, 0, r() * 6, 0), uv = (a, b, c, u) => [u, b * .7];
    Y.ekle(boru([[0, -.2, 0], [.05, h * .3, 0], [eg * .5, h * .65, 0], [eg, h, 0]], t => k * (K(.42, .22, t) + .34 * Math.pow(1 - t, 7)), AYRI, 7), { id: 8, renk, uv, M });
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + r(), c = Math.cos(a), s = Math.sin(a); Y.ekle(boru([[c * k * .25, .32 * k, s * k * .25], [c * k * .7, .06, s * k * .7], [c * k * 1.15, -.12, s * k * 1.15]], t => k * K(.20, .07, t), 6, 4), { id: 8, renk, uv, M }); }
    TL.push([x, y + h + en * .22, z + .5, hucre, en, r() < .5 ? -1 : 1, 1]);
  }
  const cali = (TL, x, z, en, hucre, r) => TL.push([x, zemin(x, z) + en * .345, z, hucre, en, r() < .5 ? -1 : 1, 1]);
  const cizgiEkle = (hedef, g, oran, C) => { hedef.add(new THREE.Mesh(g, BM)); let cg = g; if (g.userData.ci && g.userData.ci.length < g.index.count) { cg = new THREE.BufferGeometry(); for (const k in g.attributes) cg.setAttribute(k, g.attributes[k]); cg.setIndex(g.userData.ci); cg.boundingSphere = g.boundingSphere; } const k = new THREE.Mesh(oran ? MV.sadeGeo(cg, oran) : cg, C || CM); k.name = 'cizgi'; hedef.add(k); };
  /* çoğaltmalı uçucular (kelebek): sal = kanat yönü (±1), kanat x ekseni çevresinde çırpar */
  const KANAT = hiz => `#include <begin_vertex>
    { if(abs(sal)>.5){ float l=abs(transformed.z), y=sign(transformed.z), a=.35+sin(uT*${hiz}+instanceMatrix[3].x*3.)*.85; transformed.y+=sin(a)*l; transformed.z=y*cos(a)*l; } }`;
  function suru(g, n, kalin, hiz) { const h = { hareket: KANAT(hiz) }, a = new THREE.InstancedMesh(g, boyaM(h), n), k = new THREE.InstancedMesh(g, cizgiM(kalin, h), n); k.instanceMatrix = a.instanceMatrix; a.instanceMatrix.setUsage(THREE.DynamicDrawUsage); a.frustumCulled = k.frustumCulled = false; const o = new THREE.Group(); o.add(a, k); o.ag = a; return o; }
  /* gülen yüz: iri parlak göz, yanak, ağız. M: yüzün oturduğu yer (+z öne), s: ölçek; uz = gözün yüzeyden çıkması */
  function yuz(Y, M, s, ag) {
    for (const i of [-1, 1]) {
      Y.ekle(yuva(.13, .82, 1.2, .5, 12, 8), { id: 11, renk: '#3a2150', M: carp(M, mat(i * .23 * s, .06 * s, 0, 0, i * .22, 0, s)), kalin: 0 }); Y.ekle(yuva(.05, 1, 1.1, .5, 9, 7), { id: 10, renk: '#ffffff', M: carp(M, mat((i * .23 - .035) * s, .115 * s, .065 * s, 0, 0, 0, s)), kalin: 0 }); Y.ekle(yuva(.024, 1, 1, .5, 7, 5), { id: 10, renk: '#ffffff', M: carp(M, mat((i * .23 + .04) * s, .0, .065 * s, 0, 0, 0, s)), kalin: 0 });
      Y.ekle(yuva(.09, 1.15, .75, .22, 12, 8), { id: 10, renk: ag || '#ff8f7a', M: carp(M, mat(i * .43 * s, -.08 * s, -.03 * s, 0, i * .42, 0, s)), kalin: 0 });
    }
    Y.ekle(boru([[-.12, -.07, .03], [-.05, -.135, .05], [.05, -.135, .05], [.12, -.07, .03]], .021, 6, 8), { id: 10, renk: '#5a2440', M: carp(M, mat(0, 0, 0, 0, 0, 0, s)), kalin: 0 });
  }
  function hazirla() { if (!BM) { BM = boyaM(); CM = cizgiM(3); } return BM; }
  window.YERCIZ = { PI, V, K, sik, yum, uT, uEs, uPus, Yigin, mat, carp, boyaM, cizgiM, sekil, kalip, kutu, torna, boru, yuva, yildizS, kemerS, YB, bitkiDoku: () => _bt || (_bt = bitkiDoku()), bitkiAg, tacDoku, tacAg, ordekGeo, ORDEK, ucusan, bulutlar, zemin, yerHaritasi, zeminAg, tas, agac, cali, cizgiEkle, suru, yuz, hazirla, COK, rv, BM: () => BM, CM: () => CM };
  let _bt = null;
  /* ================= ORMAN ================= */
  const TAC_O = [{ tur: 'agac', murekkep: '#27443a', koyu: '#3d7a3c', orta: '#6aa643', acik: '#a3cc50', isik: '#e6ea7c' }, { tur: 'agac', murekkep: '#7a3a2c', koyu: '#cf6f2c', orta: '#f09a38', acik: '#ffc250', isik: '#ffe68c' }, { tur: 'genis', murekkep: '#2b4a34', koyu: '#4f8a3a', orta: '#83b445', acik: '#bfd858', isik: '#f2f090' }, { tur: 'cali', murekkep: '#234536', koyu: '#36753e', orta: '#5c9e45', acik: '#95c850', isik: '#dcea78' }];
  let D = null;
  const RECEL1 = '#e62e5c', RECEL2 = '#ff6d8e', KIL = '#e6c79c', KIL2 = '#fff1d6', AH = '#a8693e', AH2 = '#c98a55';
  /* reçel küpü: karnı geniş, ağzından çilek reçeli taşar, üstünde çilek; s: boy (1 = 1.05 m) */
  function kup(Y, x, y, z, s, r, yz) {
    const M = mat(x, y, z, 0, r || 0, 0, s), e = (g, o) => Y.ekle(g, Object.assign({}, o, { M: o.M ? carp(M, o.M) : M }));
    e(torna([[0, 0], [.30, 0], [.46, .16], [.52, .42], [.45, .68], [.34, .80], [.36, .86], [.43, .90], [.43, .99], [.36, 1.02], [.30, .96], [0, .94]], 20), { id: 0, renk: KIL, renk2: KIL2 });
    e(torna([[.522, .33], [.535, .37], [.53, .47], [.505, .51]], 20), { id: 0, renk: '#ff9db4', kalin: 0 });
    const n = 20, L = []; for (let i = 0; i <= n; i++) { const a = i / n * 2 * PI; L.push(a); } // ağızdan sarkan reçel: üst yastık + damlalar
    e(yuva(.40, 1, .32, 1, 18, 8), { id: 11, renk: RECEL1, renk2: RECEL2, M: mat(0, .98, 0), kalin: 2 });
    for (const [a, u] of [[.2, .42], [.9, .20], [1.5, .34], [2.4, .24], [3.4, .3], [4.5, .26], [5.5, .22]]) { const c = Math.sin(a), d = Math.cos(a), R = q => q < .2 ? .40 : q < .5 ? .455 : K(.42, .53, Math.min(1, (q - .4) * 1.6)); e(boru([[c * .36, 1.02, d * .36], [c * .45, .97, d * .45], [c * .455, .97 - u * .4, d * .455], [c * (R(.4 + u)), .97 - u, d * (R(.4 + u))]], t => K(.085, .070, t) + .035 * yum(.7, 1, t), 6, 5), { id: 11, renk: RECEL1, renk2: RECEL2, kalin: 2 }); }
    e(torna([[0, -.02], [.07, .02], [.17, .16], [.19, .26], [.13, .34], [0, .36]], 14), { id: 11, renk: '#ff3d55', renk2: '#ff6a6a', M: mat(0, 1.05, 0, .25, 0, -.18), kalin: 2 });
    for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI; e(yuva(.075, .55, .3, 1.35, 8, 5), { id: 0, renk: '#58b04a', M: carp(mat(0, 1.05, 0, .25, 0, -.18), mat(Math.sin(a) * .09, .355, Math.cos(a) * .09, .25, a)), kalin: 1 }); }
    if (yz) yuz(Y, mat(0, 0, 0).multiply(carp(M, mat(0, .42, .53))), .78);
  }
  /* kütük: yatay, iki ucunda halkalı kesit */
  function kutuk(Y, x, y, z, R, L, ry, renk) {
    const M = carp(mat(x, y, z, 0, ry, 0), mat(0, 0, 0, 0, 0, PI / 2)), n = COK ? 16 : 11;
    Y.ekle(torna([[R * .96, -L / 2], [R, -L / 2 + .06], [R * 1.02, 0], [R, L / 2 - .06], [R * .96, L / 2]], n), { id: 8, renk: renk || AH, uv: (a, b, c, u) => [u * 2, b * .8], M });
    for (const s of [-1, 1]) { Y.ekle(torna(s > 0 ? [[R * .97, 0], [R * .80, .03], [0, .03]] : [[0, -.03], [R * .80, -.03], [R * .97, 0]], n), { id: 0, renk: '#f2cf98', M: carp(M, mat(0, s * L / 2, 0)) }); for (const q of [.62, .34]) Y.ekle(new THREE.TorusGeometry(R * q, .016, 4, 18), { id: 10, renk: '#c08a55', M: carp(M, mat(0, s * (L / 2 + .032), 0, PI / 2)), kalin: 0 }); }
  }
  function mantar(Y, x, y, z, s, renk, eg) {
    const M = mat(x, y, z, 0, x * 3, eg || 0, s), e = (g, o) => Y.ekle(g, Object.assign({}, o, { M: o.M ? carp(M, o.M) : M }));
    e(torna([[0, 0], [.20, 0], [.17, .2], [.13, .45], [.15, .62], [0, .62]], 14), { id: 0, renk: '#e9cfae', renk2: '#fff4dc' });
    e(torna([[.10, .50], [.44, .52], [.50, .60], [.46, .76], [.30, .94], [.12, 1.02], [0, 1.03]], 16), { id: 11, renk, uv: () => [0, 0] });
    for (const [a, q, b] of [[.3, .55, .10], [1.6, .45, .085], [2.7, .6, .095], [4.0, .5, .09], [5.2, .55, .10], [0, 0, .11]]) { const R = .47 * Math.sin(q * 1.5), h = .60 + .42 * Math.cos(q * 1.45); e(yuva(b, 1, .35, 1, 9, 4), { id: 0, renk: '#fff8ea', M: carp(mat(Math.sin(a) * R, h, Math.cos(a) * R, 0, a), mat(0, 0, 0, q * 1.35)), kalin: 0 }); }
  }
  /* yavru kuş: tombul gövde, gaga, tepe tutamı; dal ve yuvadan bakar */
  function kus(Y, M, s, renk, karin) {
    const e = (g, o) => Y.ekle(g, Object.assign({}, o, { M: carp(M, o.M || mat(0, 0, 0), mat(0, 0, 0)) })); M = carp(M, mat(0, 0, 0, 0, 0, 0, s));
    e(yuva(.20, 1, 1.02, .92, 14, 10), { id: 0, renk, kalin: 2 }); e(yuva(.13, 1.05, .9, .5, 12, 8), { id: 0, renk: karin, M: mat(0, -.055, .115), kalin: 0 });
    for (const q of [-1, 1]) { e(yuva(.042, .85, 1.15, .5, 9, 7), { id: 11, renk: '#3a2150', M: mat(q * .078, .055, .172, 0, q * .4), kalin: 0 }); e(yuva(.015, 1, 1, .5, 6, 5), { id: 10, renk: '#ffffff', M: mat(q * .070, .072, .194), kalin: 0 }); e(boru([[0, .17, 0], [q * .03, .25, -.01], [q * .075, .27, -.02]], .018, 5, 3), { id: 0, renk, kalin: 1 }); }
    const g = new THREE.ConeGeometry(.045, .10, 8); g.rotateX(PI / 2); e(g, { id: 0, renk: '#ff9a3c', M: mat(0, .005, .215), kalin: 1 });
  }
  /* kuş evi: tahta gövde, kırmızı eğimli çatı, yuvarlak kapı, tünek; kapıdan minik kuş bakar */
  function kusevi(Y, x, y, z, s, ry, renk) {
    const M = mat(x, y, z, 0, ry || 0, 0, s), T = (a, b) => [a * 4, b * 2];
    Y.ekle(kalip(sekil([[-.36, 0], [.36, 0], [.40, .56], [0, .92], [-.40, .56]]), .62, .03, 3), { id: 2, renk: '#e8b478', uv: T, M });
    for (const q of [-1, 1]) Y.ekle(kutu(.70, .09, .86, .03), { id: 2, renk: '#e8505f', uv: (a, b, c) => [c * 5, a * 2], M: carp(M, mat(q * .25, .79, .02, 0, 0, -q * .733)), kalin: 2 });
    Y.ekle(yuva(.195, 1, 1, .22, 18, 8), { id: 0, renk: '#fff0cf', M: carp(M, mat(0, .47, .31)), kalin: 2 }); Y.ekle(yuva(.155, 1, 1, .22, 16, 8), { id: 10, renk: '#5b2a3a', M: carp(M, mat(0, .47, .332)), kalin: 0 });
    Y.ekle(boru([[0, .19, .28], [0, .19, .52]], .032, 6, 2), { id: 0, renk: '#a8693e', M, kalin: 2 }); kus(Y, carp(M, mat(0, .43, .33)), .62, renk || '#5fb8f0', '#fff3da');
  }
  /* çalı çırpı kuş yuvası, içinde iki yavru */
  function kusyuvasi(Y, M) {
    Y.ekle(torna([[0, -.02], [.26, 0], [.44, .12], [.50, .26], [.42, .30], [.34, .20], [0, .16]], 18), { id: 8, renk: '#b98350', uv: (a, b, c, u) => [b * 5, u * 3], M });
    for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI; Y.ekle(boru([[Math.cos(a) * .44, .10 + .1 * (i % 2), Math.sin(a) * .44], [Math.cos(a + .35) * .53, .20, Math.sin(a + .35) * .53], [Math.cos(a + .75) * .50, .27 + .05 * (i % 3), Math.sin(a + .75) * .50]], .024, 5, 3), { id: 0, renk: i % 2 ? '#dcae74' : '#8d5b38', M, kalin: 1 }); }
    kus(Y, carp(M, mat(-.18, .36, .06, 0, .18)), 1, '#5fb8f0', '#fff3da'); kus(Y, carp(M, mat(.19, .33, .09, 0, -.2)), .88, '#ff8fb4', '#fff3da');
  }
  /* ortadaki kovuklu dev ağaç */
  function dev(Y, TL) {
    const Z = -12.3, uv = (a, b, c, u) => [u * 2.2, b * .5], y = -.05;
    Y.ekle(boru([[0, y - .2, Z], [.05, 1.4, Z], [-.1, 3.4, Z - .2], [.25, 6.2, Z - .4]], t => K(1.45, .85, t) + .95 * Math.pow(1 - t, 9), 22 + COK * 8, 14), { id: 8, renk: '#9a5f3c', uv });
    for (const [a, l] of [[-.35, 2.9], [.35, 2.8], [1.15, 2.6], [-1.2, 2.7], [.02, 1.9], [2.4, 2.4], [-2.4, 2.4]]) { const s = Math.sin(a), c = Math.cos(a); Y.ekle(boru([[s * .9, 1.0, Z + c * .9], [s * 1.6, .42, Z + c * 1.6], [s * l, .05, Z + c * l], [s * (l + .7), -.18, Z + c * (l + .7)]], t => K(.46, .13, t), 9, 8), { id: 8, renk: '#9a5f3c', uv: (a, b, c, u, v) => [u, v * 3] }); }
    const K0 = mat(.0, .72, Z + 1.32, -.10); // kovuk: pervaz, sıcak iç, kuş yuvası
    Y.ekle(yuva(.78, 1, 1.16, .30, 22, 14), { id: 8, renk: '#c58450', uv: (a, b) => [a, b], M: carp(K0, mat(0, .62, .0)) });
    Y.ekle(yuva(.60, 1, 1.18, .28, 20, 14), { id: 10, renk: '#5e2c2e', renk2: '#a4522c', M: carp(K0, mat(0, .62, .10)), kalin: 2 });
    kusyuvasi(Y, carp(K0, mat(0, .16, .30, .10)));
    /* kuş evinin asıldığı dal */
    Y.ekle(boru([[.9, 2.35, Z + .2], [1.9, 2.75, Z + .7], [3.05, 2.62, Z + 1.0]], t => K(.34, .13, t), 9, 8), { id: 8, renk: '#9a5f3c', uv: (a, b, c, u, v) => [u, v * 3] }); Y.ekle(boru([[2.55, 2.72, Z + .9], [2.55, 2.32, Z + .95]], .045, 6, 2), { id: 6, renk: '#e8c98a', uv: () => [.7, 0], kalin: 2 });
    Y.ekle(boru([[-.8, 2.6, Z + .2], [-1.9, 3.2, Z + .5], [-3.0, 3.9, Z + .4]], t => K(.36, .12, t), 9, 8), { id: 8, renk: '#9a5f3c', uv: (a, b, c, u, v) => [u, v * 3] });
    kusevi(Y, 2.55, 1.36, Z + .95, 1.12, -.12);
    TL.push([.2, 8.0, Z + 1.5, 0, 9.5, 1, 1], [-3.6, 6.0, Z + .3, 2, 5.6, 1, 1], [4.0, 6.2, Z + .1, 0, 5.4, -1, 1]);
  }
  async function kur(G) {
    hazirla(); const nefes = MV.nefes || (async () => { }), Y = Yigin(3), TL = [], r = MV.rasgele(12), e = o => { G.add(o); return o; }; D = { G, zaman: 0 };
    e(bulutlar([[0, -40, 27, -84, 34], [2, 30, 30, -82, 22], [1, -2, 38, -84, 26], [3, 58, 24, -80, 20], [4, -70, 34, -84, 26], [0, 10, 58, -86, 40]], '#ffe9c8')); await nefes();
    dev(Y, TL); await nefes();
    kutuk(Y, -2.35, .30, -10.55, .34, 2.3, .06, '#b8764a'); kup(Y, -1.85, .60, -10.5, .80, .12, 1); kup(Y, -2.95, .60, -10.6, .62, .3); kutuk(Y, 2.3, .26, -10.4, .30, 1.7, -.08, '#b8764a'); kup(Y, 2.0, .52, -10.4, .62, -.1, 1); mantar(Y, 3.05, .45, -10.4, .55, '#ec4a3c', .08);
    /* köşeler: yatık kütük, mantarlar, küpler, kuş evli kütük */
    for (const s of [-1, 1]) {
      kutuk(Y, s * 13.9, .42, -11.6, .46, 3.3, s * .22); kutuk(Y, s * 13.7, 1.12, -11.95, .38, 2.4, s * .05, '#b8764a'); mantar(Y, s * 12.25, 0, -10.5, .95, '#ec4a3c', .08 * s); mantar(Y, s * 12.85, 0, -10.15, .55, '#ff8f3a', -.1 * s);
      kup(Y, s * 15.9, 0, -10.2, 1.05, -s * .35, 1); mantar(Y, s * 17.0, 0, -9.4, 1.25, '#ec4a3c', -.06 * s); await nefes();
      Y.ekle(torna([[.52, -.1], [.46, .1], [.42, .5], [.44, .62], [.36, .66], [0, .66]], 16), { id: 8, renk: AH, uv: (a, b, c, u) => [u * 2, b], M: mat(s * 17.2, 0, -5.4) }); kusevi(Y, s * 17.2, .64, -5.4, 1.05, -s * .5, s > 0 ? '#ff8fb4' : '#ffd15c');
      kutuk(Y, s * 17.6, .40, 4.9, .44, 2.6, PI / 2 + s * .2); mantar(Y, s * 16.7, 0, 6.3, .8, '#ff8f3a', .05); kup(Y, s * 17.3, 0, -2.6, .85, -s * .9, 1); mantar(Y, s * 16.9, 0, 2.7, .7, '#ec4a3c', .1);
    }
    await nefes();
    /* ağaçlar: tribün arkası, köşe, kale arkası */
    const AG = [[-5.6, -15.8, 5.2, 1.5, 6.6, 1], [-9.8, -15.2, 4.6, 1.35, 6.2, 2], [6.0, -15.6, 5.0, 1.45, 6.4, 2], [10.2, -15.3, 4.8, 1.4, 6.6, 1], [-14.6, -14.0, 4.6, 1.6, 6.4, 0], [14.9, -14.2, 4.4, 1.6, 6.6, 0], [-18.6, -11.6, 4.0, 1.5, 6.0, 1], [18.9, -11.4, 4.2, 1.5, 6.2, 2], [-20.4, -7.2, 4.4, 1.6, 6.4, 0], [20.4, -7.6, 4.2, 1.6, 6.4, 1], [-20.2, -1.6, 4.2, 1.5, 6.2, 2], [20.4, -2.2, 4.4, 1.5, 6.4, 0], [-20.8, 4.2, 4.2, 1.5, 6.0, 1], [20.8, 3.6, 4.0, 1.5, 6.0, 2]];
    for (const [x, z, h, k, en, hu] of AG) { agac(Y, TL, r, x, z, h, k, en, hu, hu === 1 ? '#a4643e' : '#8f5a3e'); await nefes(); }
    for (let i = 0; i < 46; i++) { const a = -.15 + (PI + .3) * (i + .5) / 46, R = 25 + 5 * r() + (i % 2) * 5, x = -Math.cos(a) * R * 1.15, z = -Math.sin(a) * R * .95 + 1; if (z > 3) continue; const en = 6.5 + 3 * r(); TL.push([x, zemin(x, z) + en * (.42 + .16 * (i % 2)), z, [0, 2, 0, 1, 2][i % 5], en, r() < .5 ? -1 : 1, 1]); } // koru
    for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const x = s * (24 + (i % 2) * 5 + 2 * r()), z = 2 + i * 1.5 + r(), en = 6 + 2.5 * r(); TL.push([x, zemin(x, z) + en * .42, z, [0, 2, 1, 0, 2][i % 5], en, r() < .5 ? -1 : 1, 1]); } // kale arkalarının yakın yanı (tekrar açısı)
    for (const [x, z, en] of [[-4.6, -14.3, 3.0], [-7.6, -14.4, 3.4], [-11.6, -13.9, 3.2], [4.7, -14.3, 3.0], [8.0, -14.5, 3.5], [11.9, -13.9, 3.2], [-16.6, -12.6, 3.2], [16.9, -12.8, 3.2], [-18.9, -9.0, 3.0], [18.9, -9.2, 3.0], [-19.0, -4.0, 2.6], [19.0, -4.2, 2.6], [-19.0, 1.4, 2.8], [19.0, 1.0, 2.8], [-19.2, 6.6, 3.0], [19.2, 6.4, 3.0]]) cali(TL, x, z, en, r() < .34 ? 1 : 3, r);
    for (const [x, z, s] of [[-3.9, -10.6, .30], [3.5, -10.9, .34], [-14.9, -9.8, .34], [14.9, -9.7, .36], [-16.2, 7.9, .4], [16.3, 8.2, .4], [18.0, .2, .35], [-18.0, -.2, .35]]) tas(Y, x, 0, z, s, '#a79a9c', '#ded2c4');
    cizgiEkle(e(new THREE.Group()), Y.bit(), .5); await nefes();
    const H = yerHaritasi(AG.map(([x, z, , k]) => [x + .5, z + .2, 1.5 * k, .7 * k]).concat([[.4, -11.6, 3.8, 1.7], [-13.8, -11.2, 2.3, .9], [14.2, -11.2, 2.3, .9], [16, -10, .8, .4], [-15.8, -10, .8, .4], [17.4, -5.2, .8, .4], [-17, -5.2, .8, .4], [17.7, 5, .8, 1.6], [-17.5, 5, .8, 1.6], [-2.2, -10.6, 1.2, .5], [1.9, -10.4, .6, .3]]), [[1.7, [[0, -10.4], [.4, -9.2]]], [1.5, [[-17, 9], [-16.6, 2], [-16.6, -6], [-13, -9.7]]], [1.5, [[17, 9], [16.6, 2], [16.6, -6], [13, -9.7]]]]);
    e(zeminAg(H, { a: '#7cc24e', b: '#8bcd5a', acik: '#b4dc66', koyu: '#5a9c46', top1: '#e2b276', top2: '#d09a62' }, `
      float s=gr(q*.10)*.6+gr(q*.31)*.4; c=mix(${rv('#7fae4c')},${rv('#a8c458')},ks(.5,s)); float s2=gr(q*vec2(.22,.5)+gr(q*.4)*1.5); c=mix(c,${rv('#c2cf66')},ks(.66,s2)*.55); c=mix(c,${rv('#6f9f48')},ks(.68,1.-s2)*.5);`)); await nefes();
    e(tacAg(TL, tacDoku(TAC_O, 31))); await nefes();
    /* otlar: 0-3 ot, 4 papatya, 7 sarı lale, 11 düğün çiçeği, 14 kısa ot */
    const BA = [], BO = [], ko = (x, z, k, s) => (z > 0 ? BO : BA).push([x, zemin(x, z), z, k, s, r() < .5 ? -1 : 1, .94 + .1 * r()]);
    for (let i = 0; i < 150; i++) { const yan = i % 3, s = r() < .5 ? -1 : 1, x = yan ? s * (15.6 + 4.2 * r()) : -14.5 + 29 * r(), z = yan ? -13 + 22 * r() : -9.7 - 1.1 * r(); if (!yan && Math.abs(x) > 3.3 && Math.abs(x) < 11.8) continue; ko(x, z, [0, 1, 11, 0, 7, 2, 3, 4][i % 8], .46 + .22 * r()); }
    for (let i = 0; i < 90; i++) ko(-20 + 40 * r(), 9.9 + 5 * r(), [14, 0, 13, 11, 1, 4][i % 6], .36 + .2 * r());
    const bd = YERCIZ.bitkiDoku(); e(bitkiAg(BA, bd, -10)); e(bitkiAg(BO, bd, 6)); const uc = ucusan(); uc.name = 'ucusan'; e(uc); await nefes();
    /* kelebekler */
    const A = Yigin(2); A.ekle(yuva(.05, 3.0, 1, 1, 10, 8), { id: 0, renk: '#6b4a80', kalin: 1.5 });
    for (const s of [-1, 1]) { const kn = (L, renk) => { const g = kalip(sekil(L), .025, .008, 5); g.rotateX(s > 0 ? PI / 2 : -PI / 2); A.ekle(g, { id: 9, renk, uv: (x, y, z) => [x, .3 + Math.abs(z) * 1.6], sal: s, kalin: 2 }); }; kn([[-.02, 0], [.04, .30, .26, .36], [.38, .30, .28, .14], [.18, .02, .08, 0]], '#ffffff'); kn([[-.10, 0], [-.30, .10, -.26, .24], [-.14, .32, -.02, .16], [.02, .06, .0, 0]], '#ffe3f0'); }
    D.kel = e(suru(A.bit(), 7, 2, '9.')); ['#ff9cc8', '#8fd0ff', '#c3a2ff', '#ff9a7a', '#8fe0c0', '#ffffff', '#ff9cc8'].forEach((c, i) => D.kel.ag.setColorAt(i, new THREE.Color(c)));
    D.KE = [[2.6, 1.9, -10.9, .9], [2.3, 1.5, -10.6, 1.3], [0, 1.6, -10.2, 2.2], [-2, 1.5, -10.3, 1.5], [15.9, 1.5, -9.8, 1.5], [-15.9, 1.5, -9.8, 1.5], [17, 1.9, -5, 1.2]];
    surprizKur(e); await nefes(); guncelle(0);
  }
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = V(0, 0, 0), _s = V(1, 1, 1);
  function guncelle(dt) {
    if (!D) return; uT.value += dt; const t = D.zaman += dt; uPus.value.set('#f6e3ae');
    for (let i = 0; i < 7; i++) { const [x, y, z, R] = D.KE[i], a = t * (.35 + .05 * i) * (i % 2 ? 1 : -1) + i * 1.7, dx = -Math.sin(a) * (i % 2 ? 1 : -1); _p.set(x + Math.cos(a) * R, y + .32 * Math.sin(t * 1.3 + i * 2) + .08 * Math.sin(t * 5 + i), z + Math.sin(a) * R * .35); _e.set(.55, (dx > 0 ? -.5 : PI + .5) + .3 * Math.sin(t + i), .25); _s.setScalar(1.05); _m.compose(_p, _q.setFromEuler(_e), _s); D.kel.ag.setMatrixAt(i, _m); } D.kel.ag.instanceMatrix.needsUpdate = true;
  }
  /* ---------- sürpriz: reçel küpü saha kenarında belirir, sallanır, devrilir; 2 m'lik birikinti 8 sn yavaşlatır ---------- */
  const S = { aktif: false, x: 0, z: -6.7, r: 0, t: 0, sure: 10.4 };
  function surprizKur(e) {
    const g = S.grup = e(new THREE.Group()); g.name = 'surpriz_recel'; g.visible = false; const Y = Yigin(3); kup(Y, 0, 0, 0, 1.25, 0, 1); S.kup = new THREE.Group(); cizgiEkle(S.kup, Y.bit(), 0); g.add(S.kup);
    const pg = new THREE.PlaneGeometry(3.4, 3.4, 1, 1); pg.rotateX(-PI / 2); S.uR = { value: 0 }; S.uB = { value: 0 };
    S.gol = new THREE.Mesh(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT, uR: S.uR, uB: S.uB, uOrtam: MV.ortam }, vertexShader: 'varying vec2 vQ; void main(){ vQ=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 vQ; uniform float uT,uR,uB; uniform vec3 uOrtam; ${MV.GLSL}
      float bic(vec2 q){ float a=atan(q.y,q.x), d=length(q); d-=(.09*sin(a*3.+1.)+.07*sin(a*5.+uT*.5)+.04*sin(a*8.-uT*.7)); vec2 u=q-vec2(-.95,-.72), v=vec2(.95,.72); float ak=length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.))-.24+.03*sin(q.x*9.); return min(d-uR,mix(9.,ak,step(.05,uB))); } // ak: küpten gelen akıntı
      void main(){ vec2 q=vQ; float e=bic(q); if(e>.05||uR<.02) discard; vec2 k=vec2(.05,0.); vec2 n=vec2(bic(q+k.xy)-e,bic(q+k.yx)-e)/.05; float ic=clamp(-e/.26,0.,1.); vec3 c=mix(R(222.,44.,92.),R(246.,82.,122.),ks(.30,ic)); c=mix(c,R(255.,128.,156.),ks(.75,ic+.25*gr(q*3.+uT*.15))*.8);
        float is=dot(n,vec2(-.6,-.8)); c=mix(c,R(255.,226.,234.),ks(.72,is)*ks(.16,ic)*(1.-ks(.55,ic))); for(int i=0;i<4;i++){ float f=float(i); vec2 m=vec2(sin(f*2.4),cos(f*3.1))*uR*.55; float b=fract(uT*.35+f*.27), h=length(q-m); c=mix(c,R(255.,200.,214.),(1.-ks(.022,abs(h-.10*b)))*(1.-b)); }
        c=mix(c,R(43.,21.,64.),ks(-.045,e)); gl_FragColor=vec4(c*uOrtam,1.-ks(.0,e));
        #include <colorspace_fragment>
      }` })); S.gol.renderOrder = -5; S.gol.position.y = .015; g.add(S.gol);
  }
  const geri = t => { t = sik(t, 0, 1) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };
  const surpriz = {
    tur: 'recel', get aktif() { return S.aktif; }, get x() { return S.x; }, get z() { return S.z; },
    baslat(o) { if (!S.grup) return; S.aktif = true; S.t = 0; S.r = 0; S.x = o && o.x != null ? o.x : (MV.rnd ? MV.rnd() : Math.random()) * 15 - 7.5; S.z = o && o.z != null ? o.z : -6.5; S.grup.position.set(S.x, 0, S.z); S.grup.visible = true; this.guncelle(0); },
    guncelle(dt) {
      if (!S.aktif) return; const t = S.t += dt, k = S.kup, gir = geri(t / .45), sal = t > .5 && t < 1.25 ? Math.sin((t - .5) * 16) * .16 * (t - .3) : 0, dev = t < 1.25 ? 0 : Math.min(1, (t - 1.25) / .42), d2 = dev * dev, yay = t > 1.67 ? Math.exp(-(t - 1.67) * 6) * Math.sin((t - 1.67) * 24) * .14 : 0, cik = 1 - yum(9.5, 10, t);
      k.position.set(-2.25 + .1 * d2, .60 * Math.sin(d2 * PI / 2), -.95); k.rotation.set(.10 * d2, -.35 * d2, sal - d2 * 1.60 - yay); k.scale.set(gir * cik * (1 + yay * .3), gir * cik * (1 - yay * .3), gir * cik);
      const r = yum(1.5, 2.5, t) * 1.12; S.r = r * (1 - yum(9.3, 10.2, t)); S.uR.value = S.r; S.uB.value = t > 1.55 && t < 9.6 ? 1 : 0; if (t > S.sure) this.bitir();
    },
    bitir() { S.aktif = false; S.r = 0; if (S.grup) S.grup.visible = false; },
    etki(o) { if (!S.aktif || S.r < .3) return null; const p = o.pos || o; if ((p.y || 0) > .5) return null; const dx = p.x - S.x, dz = p.z - S.z; return dx * dx + dz * dz < (S.r + .1) * (S.r + .1) ? YAVAS : null; }
  };
  const YAVAS = { yavas: .42 };
  YERCIZ.geri = geri;
  const YER = window.YER = window.YER || {}, tanim = { kur, guncelle, surpriz, muzik: 'orman', renk: { cim1: '#7cc24e', cim2: '#8bcd5a', cizgi: '#fffdf2', gok1: '#5fa6d8', gok2: '#ffdf9e', disYok: true, dis: '#7cc24e', direk: '#b8764a', direkSerit: '#f2cf98', pano1: '#a8693e', pano2: '#f2cf98', tribun1: '#a8693e', tribun2: '#c98a55', ortam: '#fff6e4' } };
  if (YER.tanim) YER.tanim('orman', tanim); else (YER.liste = YER.liste || {}).orman = tanim;
})();
