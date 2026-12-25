/* PENGUENLER (beyaz forma, tek kırmızı göğüs şeridi, atkı kalır). Model: model/penguen.js. KAR.tanim('penguen', …): iskelet.js oynatır.
   Forma ve ortak işler: window.RAKIP (kar_ayi.js). Sahibi: rakipler ajanı. */
(function () {
  'use strict';
  const R = window.RAKIP, kis = R.kis, sin = Math.sin, max = Math.max, V2 = () => new THREE.Vector2(), sy = () => ({ x: 0, v: 0 });
  const GOZ = `
    vec2 q=vU; float ya=q.x>0.?1.:-1.; q.x-=2.*ya; vec2 q0=q; vec2 b=uBak; b.x-=ya*.16; float bl=length(b); b*=min(1.,.40/max(bl,1e-4));
    c=mix(R(255.,254.,250.),R(192.,206.,244.),smoothstep(.34,1.,q.y)*.75);
    vec2 d=(q-b)*vec2(1.,1.05); float r=length(d), ir=.735*uIri.x;
    vec3 iris=mix(R(58.,24.,58.),R(196.,96.,60.),smoothstep(.20,-.62,d.y)); iris=mix(iris,R(255.,170.,92.),smoothstep(.60,.05,length(d-vec2(0.,-.50)))*.80);
    c=mix(iris,c,ks(ir,r)); c=mix(c,R(43.,21.,64.),ks(ir-.06,r)*(1.-ks(ir+.025,r))); c=mix(R(32.,14.,46.),c,ks(.50*uIri.y,r));
    vec2 h=q-b*.75; c=mix(vec3(1.),c,ks(1.,length((h-vec2(-.225,.30))/vec2(.205,.225)))); c=mix(vec3(1.),c,ks(.105,length(h-vec2(.235,-.24)))); c=mix(vec3(1.),c,1.-(1.-ks(.05,length(h-vec2(.03,-.47))))*.8);
    duz=.88;
    /* kapaklar göz yüzeyine çizilir: uGz = (üstten kapanma, alttan gülen kapanma). Yarım hâl bıkkın değil, gülümser */
    { vec2 gz=uGz; float xx=q0.x*q0.x, ka=mix(-.38,.46,smoothstep(.45,1.,gz.x)), kb=mix(-.30,.66,gz.y), yu=mix(1.45,-.40,gz.x)+ka*xx, yl=mix(-1.45,.26,gz.y)-kb*xx, su=step(.5,gz.y);
      float ort=mix(yu,yl,su), tam=smoothstep(.62,.93,max(gz.x,gz.y)); yu=mix(yu,mix(1.45,ort,tam),su); yl=mix(mix(yl,ort,tam*step(.3,gz.x)),yl,su);
      float kp=max(max(ks(yu,q0.y),1.-ks(yl,q0.y)),step(.97,tam)), d=mix(mix(9.,abs(q0.y-yu)/sqrt(1.+4.*ka*ka*xx),step(.02,gz.x)),abs(q0.y-yl)/sqrt(1.+4.*kb*kb*xx),step(.02,gz.y)*step(gz.x,.3));
      float ku=mix(1.,smoothstep(1.0,.35,abs(q0.x)),tam)*.085*smoothstep(.14,.30,max(gz.x,gz.y))+.004, cz=1.-ks(ku,d); c=mix(c,R(252.,251.,253.),kp); duz=mix(duz,mix(.5,.92,tam),kp); c=mix(c,R(43.,21.,64.),cz); duz=max(duz,cz); }`;
  const DERI = `
    vec3 Q=vP-vec3(0.,.700,.020); Q.x=abs(Q.x); if(Q.z>.04&&vP.y>.54){
      vec3 e=Q-vec3(.110,.046,.160), gy=normalize(vec3(.36,.05,.93)), gx=normalize(cross(vec3(0.,1.,0.),gy)), gu=cross(gy,gx); vec3 G=vec3(dot(e,gx)/.070,dot(e,gu)/.090,dot(e,gy)/.060); float ge=length(G);
      float kal=1.055+.085*smoothstep(-.1,.95,G.y); if(ge<1.6) { float m=(1.-ks(kal,ge))*(1.-uAg.z); c=mix(c,R(43.,21.,64.),m); duz=max(duz,m); }
      float yd=Q.y+.093-4.6*Q.x*Q.x, sx=1.-.28*uAg.w; vec2 gu2=vec2(Q.x/(.0975*sx),(Q.y+.080)/.0575), ga2=vec2(Q.x/(.0885*sx),(Q.y+.090+.014*uAg.x)/(.0595+.010*uAg.x-.036*uKg));
      if(Q.z<.262){ float m=max((1.-ks(1.,length(gu2)))*step(-.006,yd),(1.-ks(1.,length(ga2)))*step(yd,0.)); if(vNo.z>.2||Q.z<.235) c=mix(c,R(43.,21.,64.),m*step(.25,c.b)); }
      if(Q.x<.074*(1.-.28*uAg.w)&&Q.z<.262&&yd<.012&&yd>-.008-.028*uAg.x) c=mix(c,R(96.,28.,72.),(1.-step(.22,c.r-c.b)));
      float x=Q.x-.083, L=.006+.014*uAg.y, t=clamp(x,0.,L), yy=-.0625+uAg.y*.008+t*t*uAg.y*26.; float s=length(vec2(x-t,Q.y-yy)); if(Q.z<.24&&x>-.02) c=mix(c,R(43.,21.,64.),(1.-ks(.0052,s))*smoothstep(.45,.70,uAg.y));
    }`;
  const FORMA = R.forma({ yaka: .50, yakaR: 0.2, yakasiz: 1, etek: .165, kol: .42, kolBoy: .24, paca: .085, eldiven: .66, no: .315, noEn: .23, bant: .868, rakam: 'R(226.,59.,78.)', forma: 'R(255.,253.,248.)', ikinci: 'R(226.,59.,78.)', sort: 'R(226.,59.,78.)',
    desen: 'float s1=abs(p.y-.285-.02*cos(p.x*6.)); ku=mix(ku,IK,smoothstep(-e1,e1,.034-s1)*gv*step(0.,p.z)); ku*=mix(vec3(.90,.92,1.),vec3(1.),smoothstep(.14,.36,p.y));' });
  const FARK = { 2: { ton: [1.25, 1.05, 1.0], boy: 1.07, kas: 0, bere: 1 }, 3: { ton: [.75, 1.10, 1.25], boy: .93 }, 4: { ton: [1.55, 1.0, 1.15], boy: 1.03, tepe: 1 }, 5: { ton: [.95, .95, .80], boy: .97, bant: [255, 210, 58] }, 1: { ton: [.8, .85, .9], boy: 1.04 } };
  const eA = [.50, .86].map(a => [new THREE.Vector3(Math.cos(a), 0, -sin(a)), new THREE.Vector3(sin(a), 0, Math.cos(a))]), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
  const atki = (b, e, dis, yan) => { q0.setFromAxisAngle(e[0], -dis); q1.setFromAxisAngle(e[1], yan); b.quaternion.copy(q1).multiply(q0); };
  let bereK = null;
  function bereYap() { // ponponlu yün bere: tek ağ, kontur
    if (bereK) return bereK; const P = [], n = 12; for (let i = 0; i <= n; i++) { const a = i / n * 1.42; P.push(new THREE.Vector2(.232 * Math.cos(a) + .004, .175 * sin(a) + .035)); } P.push(new THREE.Vector2(.001, .213)); P.unshift(new THREE.Vector2(.215, -.024), new THREE.Vector2(.246, -.028), new THREE.Vector2(.262, -.012), new THREE.Vector2(.262, .018), new THREE.Vector2(.249, .034));
    const g = new THREE.LatheGeometry(P, 28), s = new THREE.SphereGeometry(.062, 16, 12); s.translate(0, .245, 0);
    const mb = MV.boya({ isl: 0, yum: .12, desen: 'float a=atan(p.z,p.x); vec3 k1=R(226.,59.,78.), k2=R(255.,240.,205.); c=mix(k1,k2,smoothstep(-.004,.004,.020-abs(p.y-.115))); float ke=1.-smoothstep(.034,.038,p.y); c=mix(c,k2,ke); c*=1.-.16*smoothstep(.55,.95,abs(sin(a*17.)))*ke-.08*smoothstep(.5,1.,abs(sin(a*14.+p.y*40.)))*(1.-ke); c=mix(c,R(43.,21.,64.),(1.-smoothstep(.0022,.0045,abs(p.y-.036)))*step(.2,length(p.xz)));' }), mp = MV.boya({ isl: 0, yum: .16, desen: 'c=R(255.,240.,205.)*(.86+.18*gr(p.xy*60.+p.z*40.));' });
    bereK = { g, s, mb, mp }; return bereK;
  }
  KAR.tanim('penguen', {
    boy: 1.40, boyFark: k => R.farki(FARK, k).boy, model: 'penguen', huy: { adim: .6, sallan: .35, ziplama: 0, kol: .8 },
    kemik: { kok: 'kok', govde: 'govde', gogus: 'gogus', boyun: 'boyun', kafa: 'kafa', cene: 'cene', kolL: 'kol_L', kolAltL: 'kol_alt_L', elL: 'el_L', bacakL: 'bacak_L', bacakAltL: null, ayakL: 'ayak_L', kolR: 'kol_R', kolAltR: 'kol_alt_R', elR: 'el_R', bacakR: 'bacak_R', bacakAltR: null, ayakR: 'ayak_R' },
    async hazirla(gl) {
      const ag = {}, at = []; gl.scene.traverse(o => { if (o.isMesh) ag[o.name.replace(/_ag$/, '')] = o; }); ag.kapak.removeFromParent(); await MV.nefes(); // kapaklar göz boyasında
      const g = ag.deri.geometry; MV.yumusakN(g); const kd = g.attributes._kd, dn = g.attributes.dn, po = g.attributes.position, ck = new Float32Array(dn.count);
      for (let i = 0; i < dn.count; i++) { const k0 = kd ? kd.getX(i) : 1, k = k0 < .25 ? k0 * 2.8 : k0; dn.setXYZ(i, dn.getX(i) * k, dn.getY(i) * k, dn.getZ(i) * k); const x = po.getX(i), y = po.getY(i) - .7, z = po.getZ(i) - .02; if (k0 < .2 && (y > -.108 + 4.6 * x * x || (x / .066) ** 2 + ((y + .076) / .038) ** 2 + ((z - .232) / .058) ** 2 < 1.12)) dn.setXYZ(i, dn.getX(i) * .02, dn.getY(i) * .02, dn.getZ(i) * .02); ck[i] = k0 < .25 ? -.45 : k0 < .4 ? -.28 : 0; }
      g.setAttribute('ck', new THREE.BufferAttribute(ck, 1)); await MV.nefes(); // küçük parçada (gaga, atkı ucu, ayak) çizgi ince
      R.giydir(ag.deri, { ad: 'penguen', yaka: .50, yakaR: 0.2, kalin: .012, etek: .165, kol: .42, paca: .085, giyilmez: /^(kuyruk|atk|boyun)/, eldiven: .66, buyut: .40 }); await MV.nefes(); ag.deri.material.map.anisotropy = 8; return { kok: gl.scene, map: ag.deri.material.map };
    },
    kur(k) { const uG = { uBak: { value: V2() }, uIri: { value: new THREE.Vector2(1, 1) }, uGz: { value: V2() } }, r = R.kur(k, FARK, u => ({ map: k.kalip.map, isl: .03, yum: .11, desen: 'c*=mix(vec3(1.),uTon,smoothstep(.0,.05,c.b-c.r)*(1.-smoothstep(.25,.5,c.g)));' + DERI + FORMA, u }), { uKg: { value: 0 }, uAg: { value: new THREE.Vector4(0, 1, 0, 0) } }, 2.4, { geri: .05 });
      const goz = k.ag.goz_ag; goz.material = MV.boya({ isl: 0, yum: .3, desen: GOZ, u: uG }); goz.frustumCulled = false;
      Object.assign(r, { uG, a1: sy(), a2: sy(), a3: sy(), s1: sy(), s2: sy(), s3: sy(), b1: sy(), b2: sy(), t1: sy(), t2: sy(), ku: sy() });
      if (r.f.bere && !k.kaleci) { const b = bereYap(), o = new THREE.Group(), m1 = new THREE.Mesh(b.g, b.mb), m2 = new THREE.Mesh(b.s, b.mp); o.add(m1, m2); MV.konturEkle(m1, 1.9); MV.konturEkle(m2, 1.9); o.position.set(0, .272, -.022); o.rotation.set(-.16, 0, .06); r.B.kafa.add(o); r.B.tepe.scale.setScalar(.01); r.bere = o; } if (r.f.tepe) r.B.tepe.scale.set(1.25, 1.55, 1.25); },
    yuz(k, h, t) { const r = k.rk; if (!r) return; const a = R.yuzOku(k, h, t), u = r.u, g = r.uG, mi = r.deri.morphTargetInfluences, md = r.deri.morphTargetDictionary, kiz = max(0, -a.kas);
      g.uBak.value.set(a.bx * .32, a.by * .28); const al = kis(a.mutlu + .13 * max(0, a.gul) * (1 - a.kirp) * (1 - a.mutlu), 0, 1), kk = kis(max(a.kirp, kiz * .22), 0, 1) * (1 - a.mutlu); g.uGz.value.set(kk, al); g.uIri.value.set(1 - .10 * a.sas, 1 - .16 * a.sas + .06 * a.mutlu);
      mi[md.gulus] = max(0, a.gul); mi[md.saskin] = a.sas; mi[md.yanak] = a.yanak; u.uAg.value.set(a.cene, kis(a.gul, 0, 1), R.yum(.64, .78, max(kk, a.mutlu)), kis(a.sas, 0, 1)); r.B.cene.rotation.x = a.cene * .52; u.uKg.value = kis((h.pit || 0) - .3, 0, 1); },
    ek(k, h, dt, t) { const r = k.rk; if (!r) return; const B = r.B, m = R.ivme(k, dt), es = .05 * sin(t * 2.6 + r.faz), yt = kis((h.pit || 0) - .4, 0, 1), alt = f => { if (f.x < 0) { f.x = 0; f.v = Math.abs(f.v) * .2; } };
      const dis = max(0, .04 + Math.abs(es) + kis(-m.vy * .20, 0, 1.2) - kis(m.vz, -6, 0) * .10 + Math.abs(m.yan) * .05) * (1 - yt) + .12 * yt, yan = kis(-m.yan * .14 + es + kis(m.vz, 0, 6) * .10, -.75, .95) * (1 - yt) + 1.05 * yt;
      R.yay(r.a1, Math.min(dis, 1.6), 2.5, .30, dt); alt(r.a1); R.yay(r.a2, r.a1.x * .30 + m.y * .003, 2.3, .22, dt); R.yay(r.a3, r.a2.x * .9 - r.a1.v * .035, 2.1, .2, dt); r.a2.x = max(r.a2.x, -.06 - r.a1.x); r.a3.x = max(r.a3.x, -.10 - r.a1.x);
      R.yay(r.s1, yan, 2.4, .28, dt); R.yay(r.s2, r.s1.x * .30 - r.s1.v * .03, 2.2, .24, dt); R.yay(r.s3, r.s2.x - r.s1.v * .04, 2, .22, dt); R.yay(r.b1, Math.min(dis * .8, 1.3), 2.9, .3, dt); alt(r.b1); R.yay(r.b2, r.b1.x * .3, 2.6, .24, dt); r.b2.x = max(r.b2.x, -.05 - r.b1.x);
      atki(B.atki1, eA[0], r.a1.x, r.s1.x); atki(B.atki2, eA[0], r.a2.x, r.s2.x); atki(B.atki3, eA[0], r.a3.x, r.s3.x); atki(B.atkb1, eA[1], r.b1.x, r.s1.x * .55); atki(B.atkb2, eA[1], r.b2.x, r.s2.x * .8);
      R.yay(r.t1, kis(-m.y * .010 - m.vz * .03, -.38, .38), 4.2, .2, dt); R.yay(r.t2, kis(-m.yan * .04, -.4, .4), 3.8, .2, dt); B.tepe.rotation.set(-r.t1.x, 0, r.t2.x); if (r.bere) r.bere.rotation.z = .06 + r.t2.x * .25; R.yay(r.ku, sin(t * (8 + 6 * (h.kuyruk || 0)) + r.faz) * .3, 5, .5, dt); B.kuyruk1.rotation.set(0, r.ku.x, 0); }
  });
})();
