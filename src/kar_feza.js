/* Feza (5 numara, oyunun yıldızı): tarif. Sahibi: feza ajanı. Model: model/feza.js (yüz ve saç Pırıl'ın Uçuş Okulu ile birebir aynı; forma, şort, çorap, krampon ve kolların dokusu ayrı).
   Göz, kaş, ağız dokuda değil: aşağıdaki YUZ boyasıyla çizilir. Hareketi iskelet.js oynatır; burada yalnız kalıp, yüz ve saç yayı var. */
(function () {
  'use strict';
  const kis = MV.kis, yum = MV.yum, max = Math.max, min = Math.min, abs = Math.abs, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const YUZ_BAS = `
  float kap(vec2 p, vec2 a, vec2 b, float r0, float r1){ vec2 d=b-a; float h=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*h)-mix(r0,r1,h); }
  float dol(float d){ float w=length(vec2(dFdx(d),dFdy(d)))*.75+1e-6; return 1.-smoothstep(-w,w,d); }
  float ustK(float x){ x=clamp(x-.10*(1.-x*x),-1.,1.); return .0350*pow(max(1.-x*x,0.),.60); }
  float altK(float x){ return -.0290*pow(max(1.-x*x,0.),.72); }`;
  const YUZ = `
  if(p.z>.05&&p.y>.585&&p.y<.83){
    vec3 ink=R(48.,22.,40.); float s=p.x<0.?-1.:1.;
    { // göz
      vec2 e=vec2(abs(p.x)-.0735,p.y-.7020); float ki=s>0.?uKirp.x:uKirp.y, mu=uKirp.z, W=.0350, x=e.x/W, xc=clamp(x,-1.,1.);
      float u0=ustK(xc), a0=altK(xc), al=mix(a0,u0*.80,mu)+uGoz.w*.010*(1.-xc*xc), us=mix(u0,mix(a0*.55,a0,.5),ki)-uGoz.z*.012*(1.-xc*xc); us=max(us,al);
      float ex=.06, xb=clamp(x+ex,-1.,1.), uf=ustK(xb), af=altK(xb), alb=mix(af,uf*.80,mu), usb=max(mix(uf,mix(af*.55,af,.5),ki),alb), eg=clamp((usb-us)/(ex*W),-2.2,2.2);
      float ic=max(max(e.y-us,al-e.y),abs(e.x)-W); float acik=clamp((us-al)/.012,0.,1.);
      vec3 ak=mix(R(255.,252.,246.),R(206.,190.,214.),smoothstep(.013,.004,us-e.y)); 
      vec2 g=e-vec2(s*uBak.x*.0095-.0020,uBak.y*.0075-.0015); g.y*=.92; float ir=.0236*uGoz.y, rr=length(g)/ir;
      vec3 iris=mix(R(46.,22.,20.),R(126.,66.,36.),smoothstep(.25,-.95,g.y/ir)*smoothstep(1.,.45,abs(rr-.62)+.2)); iris=mix(iris,R(24.,10.,18.),dol(length(g)-ir*.54)); iris=mix(iris,ink,1.-dol(length(g)-ir*.90));
      ak=mix(ak,iris,dol(length(g)-ir));
      vec2 gw=vec2(g.x*s,g.y); ak=mix(ak,vec3(1.),dol(length(gw-ir*vec2(-.34,.42))-ir*.27)); ak=mix(ak,vec3(1.),dol(length(gw-ir*vec2(.36,-.40))-ir*.13)*.9);
      float kap1=dol(ic); if(abs(e.x)<.05&&abs(e.y)<.05){ c=mix(c,ak,kap1); duz=max(duz,kap1*.92); isl=0.; }
      float du=abs(e.y-us)/sqrt(1.+eg*eg)-(.0030+.0016*smoothstep(-1.,.8,x)); du=max(du,abs(e.x)-W); float yk=ustK(.93), yy=mix(yk,altK(.93),ki); yy=mix(yy,yk*.9,mu);
      du=min(du,kap(e,vec2(W*.90,yy),vec2(W*1.13,yy+.0030*(1.-ki*1.5)),.0040,.0010)); c=mix(c,ink,dol(du)*step(abs(e.y),.05));
      float da=abs(e.y-al)-.0011; da=max(da,abs(e.x-.004)-W*.72); c=mix(c,mix(c,ink,.62),dol(da)*(1.-mu)*step(.2,acik));
      float yk2=u0+.0085; c=mix(c,R(206.,122.,98.),dol(max(abs(e.y-yk2*(1.-ki*.25))-.0008,abs(e.x+.002)-W*.70))*.6*(1.-mu));    // kapak kıvrımı
      // kaş
      vec2 k=vec2(abs(p.x)-.0740,p.y-.7600-(s>0.?uKas.x:uKas.y)*.016); k.y-=-k.x*uKas.z*.5+.0040*(1.-k.x*k.x/.0011); float kx=k.x/.0310; float kd=abs(k.y)-.0052*(1.-.62*smoothstep(-.2,1.,kx))*smoothstep(-1.02,-.80,kx); kd=max(kd,abs(k.x)-.0310); c=mix(c,R(78.,40.,34.),dol(kd));
    }
    { // ağız: uAgiz = yarı genişlik, gülüş, açıklık, yuvarlaklık
      vec2 m=vec2(p.x-uAgx.x,p.y-.6170); float w=uAgiz.x, x=m.x/w, xc=clamp(x,-1.,1.), q=1.-xc*xc, kok=sqrt(max(q,0.));
      float us=uAgiz.y*(1.-.40*smoothstep(0.,.018,uAgiz.z))*(.0110*xc*xc-.0045)+uAgx.y*xc*.004+uAgiz.w*.0100*kok, al=us-uAgiz.z*mix(pow(max(q,0.),.62),kok,uAgiz.w)-uAgiz.w*.0100*kok;
      float ic=max(max(m.y-us,al-m.y),abs(m.x)-w), k1=dol(ic)*step(.0015,uAgiz.z);
      vec3 a=mix(R(126.,30.,48.),R(84.,18.,42.),smoothstep(-.004,-.02,m.y-us)); float dl=length((m-vec2(0.,us-uAgiz.z*1.12))/vec2(w*.78,uAgiz.z*.62+.0001))-1.; a=mix(a,R(240.,112.,112.),1.-smoothstep(-.06,.06,dl));
      float dy=us-m.y; a=mix(a,R(255.,252.,244.),dol(max(dy-min(.0085,uAgiz.z*.30),abs(m.x)-w*.80))*step(.012,uAgiz.z)*(1.-uAgiz.w)); c=mix(c,a,k1); duz=max(duz,k1); isl*=1.-k1;
      float eg=uAgiz.y*(1.-.40*smoothstep(0.,.018,uAgiz.z))*.022*xc/w, d=min(abs(m.y-us),mix(1.,abs(m.y-al)*.8,step(.0015,uAgiz.z)))/sqrt(1.+eg*eg)-.0021*(.55+.45*kok); d=max(d,abs(m.x)-w);
      float ac=(.0110-.0045)*(1.-.40*smoothstep(0.,.018,uAgiz.z)); d=min(d,kap(vec2(abs(m.x),m.y),vec2(w*.97,uAgiz.y*ac),vec2(w*1.10,uAgiz.y*ac+.0032*uAgiz.y),.0016,.0006)); c=mix(c,ink,dol(d));
      if(uAgx.z>.01){ vec2 t=m-vec2(w*.55,us*0.-.0052*uAgx.z); float dt=length(t/vec2(.0100,.0104*uAgx.z+.0005)); float o=dol((dt-1.)*.008), o2=dol((dt-.76)*.008); o*=step(m.y,us+.001); c=mix(c,ink,o); c=mix(c,R(244.,120.,122.),o2*step(m.y,us-.0014)); duz=max(duz,o); } // dikkat kesilince dil ucu
      c=mix(c,R(222.,140.,112.),dol(max(abs(p.y-.5975+x*x*.002)-.0009,abs(p.x)-.010))*.7);    // alt dudak gölgesi
      vec2 n=vec2(abs(p.x),p.y-.6500); c=mix(c,R(206.,112.,92.),dol(max(abs(n.y+.0022*(1.-n.x*n.x/.00022))-.0010,n.x-.0125))*.75); // burun altı
    }
  }`;
  function yuzU() { return { uKirp: { value: V(0, 0, 0) }, uGoz: { value: new THREE.Vector4(0, 1, 0, 0) }, uBak: { value: new THREE.Vector2() }, uKas: { value: V(0, 0, 0) }, uAgiz: { value: new THREE.Vector4(.027, 1, 0, 0) }, uAgx: { value: V(0, 0, 0) } }; }
  const yuzBoya = doku => MV.boya({ map: doku, isl: 0, yum: .10, u: yuzU(), bas: YUZ_BAS, desen: YUZ });
  const bul = (kok, f) => { let r = null; kok.traverse(o => { if (!r && f(o)) r = o; }); return r; };
  const yay = (s, h, f, z, dt) => { const w = 6.2832 * f, n = max(1, Math.ceil(dt * 90)), a = dt / n; for (let i = 0; i < n; i++) { s.v += (w * w * (h - s.x) - 2 * z * w * s.v) * a; s.x += s.v * a; } return s.x; };

  async function hazirla(gltf) {
    const kok = gltf.scene, L = []; kok.traverse(o => { if (o.isMesh) L.push(o); });
    for (const o of L) {
      const yuz = /yuz/.test(o.name), sac = /sac/.test(o.name), eski = o.material, doku = eski.map; doku.anisotropy = 8;
      o.material = yuz ? yuzBoya(doku) : MV.boya({ map: doku, isl: 0, yum: sac ? .07 : .10 }); eski.dispose(); o.frustumCulled = false;
      if (sac && !o.geometry.attributes.ck) { const uv = o.geometry.attributes.uv, c = new Float32Array(uv.count); for (let i = 0; i < uv.count; i++) { const t = 1 - (uv.getY(i) - .807) / .188; c[i] = uv.getX(i) > 1.0015 ? -1 + .45 * yum(.60, .88, t) : -.55 * yum(.7, .95, t); } o.geometry.setAttribute('ck', new THREE.BufferAttribute(c, 1)); } // tutam ucunda ince çizgi
      if (!yuz && !sac && !o.geometry.attributes.ck) { const p = o.geometry.attributes.position, c = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const x = abs(p.getX(i)), y = p.getY(i); c[i] = -.70 * yum(.07, .095, x) * yum(.19, .15, x) * yum(.345, .375, y) * yum(.49, .46, y); } o.geometry.setAttribute('ck', new THREE.BufferAttribute(c, 1)); } // koltuk altında ince çizgi: kıvrımdan taşmasın
      const k = MV.konturEkle(o, sac ? 1.8 : 2.4, { geri: sac ? .085 : yuz ? .50 : .20 }); k.frustumCulled = false; o.renderOrder = 0; await MV.nefes();
    }
    return { kok };
  }

  /* kopya başına: kendi yüzü, saç kemiği */
  function veri(k) {
    let D = k._feza; if (D && D.yuz.parent) return D;
    const yuz = bul(k.grup, o => o.isMesh && /yuz/.test(o.name) && o.name !== 'kontur'), sac = bul(k.grup, o => o.isBone && o.name === 'sac1'); if (!yuz) return null;
    if (!yuz.userData.fezaYuz) { yuz.material = yuzBoya(yuz.material.map); yuz.userData.fezaYuz = true; }
    if (yuz.morphTargetInfluences) for (const c of yuz.children) if (c.name === 'kontur') { c.morphTargetInfluences = yuz.morphTargetInfluences; c.morphTargetDictionary = yuz.morphTargetDictionary; }
    return D = k._feza = { yuz, U: yuz.material.userData.u, sac, q0: sac && sac.quaternion.clone(), gx: 0, gy: 0, mut: 0, sev: 0, e: { kasE: 0, ust: 0, alt: 0, odak: 0, dil: 0 }, a: { x: 0, v: 0 }, b: { x: 0, v: 0 }, p: V(), hiz: V(), ilk: true, son: 0 };
  }

  /* gülüş, çene, kaş, kırpma ve bakış iskeletten gelir (h); burada yalnız Feza'nın ince ifadeleri: kapaklar, kaş eğimi, dikkat kesilince dil ucu */
  const DUY = { normal: {}, mutlu: {}, odak: { kasE: .24, ust: .20, alt: .34, odak: .8, dil: .9 }, saskin: {}, uzgun: { kasE: -.34 } }, D0 = {};
  function yuz(k, h, t) {
    const D = veri(k); if (!D) return; const U = D.U, dt = kis(t - D.son, 0, .05); D.son = t; const E = DUY[k.duyguAd] || D0, e5 = 1 - Math.exp(-8 * dt); for (const a in D.e) D.e[a] += ((E[a] || 0) - D.e[a]) * e5; const e = D.e, od = e.odak;
    const gul = kis(h.gul || 0, -1, 1), cene = kis(h.cene || 0, 0, 1), sas = kis(h.sas || 0, 0, 1), kas = kis(h.kas || 0, -1, 1), gk = 1 - Math.exp(-22 * dt);
    D.gx += (kis(h.gzx || 0, -1.1, 1.1) - D.gx) * gk; D.gy += (kis(h.gzy || 0, -1.1, 1.1) - D.gy) * gk;
    /* çok sevinince gözler ara ara mutluluktan yay gibi kapanır */
    D.sev = gul > .75 && cene > .3 ? D.sev + dt : 0; const m = D.sev > .6 && (t * .55) % 1 > .62 ? 1 : 0; D.mut += (m - D.mut) * (1 - Math.exp(-18 * dt));
    const kp = D.mut > .4 ? 0 : kis(h.kirp || 0, 0, 1), aa = cene * .030, ag = gul >= 0 ? 1.02 + .45 * gul : 1.02 + 1.75 * gul;
    U.uKirp.value.set(kp, kp, D.mut); U.uGoz.value.set(0, 1 + .10 * sas + .03 * max(0, gul), e.ust + .35 * max(0, -kas), e.alt); U.uBak.value.set(D.gx, D.gy);
    U.uKas.value.set(kas * .9 + .5 * sas + .1, kas * .9 + .5 * sas + .1, e.kasE + .24 * max(0, -kas));
    U.uAgiz.value.set(max(.008, .0265 + .0045 * gul + .20 * aa - .009 * sas), ag, aa < .0015 ? 0 : aa, sas * .75); U.uAgx.value.set(od * .005, 0, cene < .12 ? e.dil : 0);
    const d = D.yuz.morphTargetDictionary, i = D.yuz.morphTargetInfluences; if (i) { i[d.saskin] = kis(cene, 0, 1.1); i[d.gulus] = kis((ag - .9) * .9 + aa * 12, 0, 1); i[d.yanak] = kis((h.yanak || 0) + .25 * max(0, gul), 0, 1); i[d.odak] = od; i[d.kirp] = max(kp, D.mut * .6); }
  }

  /* saç: başın hızına gecikerek uyar */
  const v1 = V(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler();
  function ek(k, h, dt, t) {
    const D = veri(k); if (!D || !D.sac || !(dt > 0)) return; const b = D.sac; v1.setFromMatrixPosition(b.matrixWorld);
    if (D.ilk || v1.distanceToSquared(D.p) > 1) { D.p.copy(v1); D.ilk = false; } const x = v1.x - D.p.x, y = v1.y - D.p.y, z = v1.z - D.p.z; D.p.copy(v1); const o = min(1, dt * 18); D.hiz.x += (x / dt - D.hiz.x) * o; D.hiz.y += (y / dt - D.hiz.y) * o; D.hiz.z += (z / dt - D.hiz.z) * o;
    v1.copy(D.hiz); b.parent.getWorldQuaternion(q1); v1.applyQuaternion(q1.invert());                              // başın kendi yönünde
    const on = kis(-v1.y * .16 - v1.z * .045, -.42, .42), ya = kis(v1.x * .09, -.38, .38); yay(D.a, on, 3.4, .28, dt); yay(D.b, ya, 3.0, .30, dt);
    e1.set(kis(D.a.x, -.5, .5) * .8, 0, kis(D.b.x, -.45, .45)); b.quaternion.copy(D.q0).multiply(q1.setFromEuler(e1));
  }

  KAR.tanim('feza', {
    boy: 1.60, modelBoy: 1.0, model: 'feza', no: 5, hazirla,
    kemik: { kok: 'kok', govde: 'govde', gogus: 'gogus', boyun: 'boyun', kafa: 'kafa', kolL: 'kol_L', kolAltL: 'kol_alt_L', elL: 'el_L', bacakL: 'bacak_L', bacakAltL: 'bacak_alt_L', ayakL: 'ayak_L', kolR: 'kol_R', kolAltR: 'kol_alt_R', elR: 'el_R', bacakR: 'bacak_R', bacakAltR: 'bacak_alt_R', ayakR: 'ayak_R' },
    parmak: { L: ['isaret_L', 'isaret2_L', 'parmak_L', 'parmak2_L', 'bas_L'], R: ['isaret_R', 'isaret2_R', 'parmak_R', 'parmak2_R', 'bas_R'] },
    yuz, ek, huy: { adim: 1, ziplama: 0, sallan: 0, kol: 1 }
  });
})();
