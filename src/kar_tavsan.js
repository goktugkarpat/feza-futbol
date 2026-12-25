/* TAVŞANLAR (pembe forma, beyaz puan). Model: model/tavsan.js (pelerin ayıklanır). KAR.tanim('tavsan', …): iskelet.js oynatır.
   Forma ve ortak işler: window.RAKIP (kar_ayi.js). Sahibi: rakipler ajanı. */
(function () {
  'use strict';
  const R = window.RAKIP, kis = R.kis, sin = Math.sin, max = Math.max, V2 = () => new THREE.Vector2(), sy = () => ({ x: 0, v: 0 });
  const BAS = `float yayU(vec2 q,float k){ float b=max(abs(k),.03); vec2 p=vec2(abs(q.x),k<0.?-q.y:q.y); if(p.y<0.) return length(p-vec2(1.,0.)); vec2 t=vec2(.7071);
    for(int i=0;i<4;i++){ vec2 w=vec2(1.,b)*t, c=vec2(1.-b*b,b*b-1.)*t*t*t/vec2(1.,b), r=w-c, g=p-c; t=clamp((g*length(r)/max(length(g),1e-5)+c)/vec2(1.,b),0.,1.); t/=max(length(t),1e-5); } return length(p-vec2(1.,b)*t); }`;
  const DERI = `
    float pxm=max(length(dFdx(vP)),length(dFdy(vP)))*.62+1e-6; vec3 MU=R(43.,21.,64.);
    vec3 vK=vP+vec3(0.,.070,0.);                                          // yüz ölçüleri eğilmemiş modele göre
    if(vK.y>.47&&vK.y<.80&&vK.z>.02){
      float ya=vP.x>0.?1.:-1.; vec3 G=normalize(vec3(ya*.36,.10,.93)), E=normalize(vec3(G.z,0.,-G.x)), Y=cross(G,E), D=vK-vec3(ya*.0865,.637,.150);
      vec2 q=vec2(dot(D,E)/.0590,dot(D,Y)/.0770); float e=pxm/.066, x=clamp(q.x,-1.,1.), s=sqrt(max(1.-x*x,0.));
      float us=mix(1.+.07*uIri.z,-.42,uGoz.x), al=mix(-1.,.52,uGoz.y), u=s*max(us,al), a=s*al;
      float dU=yayU(q,max(us,al)), dA=yayU(q,al), d=min(dU,dA); bool ici=abs(q.x)<1.&&q.y<u&&q.y>a; if(ici) d=-d; dU=ici?-dU:dU;
      float acik=smoothstep(.04,.22,max(us,al)-al), kal=mix(.075,mix(.050,.105,smoothstep(-.25,.35,q.y-.5*(u+a)*(1.-acik))),acik);
      float mz=dot(D,G); float yer=step(-.09,mz)*step(length(q),2.1);
      if(yer>.5){
        vec3 g=mix(R(255.,253.,250.),R(203.,203.,240.),smoothstep(.10,.95,q.y)*.75);
        vec2 b=uBak; float bl=length(b); b*=min(1.,.36/max(bl,1e-4)); vec2 p2=(q-b)*vec2(1.,1.12); p2.x-=-ya*.07; float r=length(p2), ir=.70*uIri.x;
        vec3 iris=mix(R(28.,62.,168.),R(70.,190.,255.),smoothstep(.30,-.62,p2.y)); iris=mix(iris,R(168.,240.,255.),smoothstep(.55,.05,length(p2-vec2(0.,-.46)))*.85);
        g=mix(g,iris,1.-smoothstep(ir-e,ir+e,r)); g=mix(g,MU,(1.-smoothstep(ir+.01-e,ir+.01+e,r))*smoothstep(ir-.065-e,ir-.065+e,r)); g=mix(MU,g,smoothstep(.41*uIri.y-e,.41*uIri.y+e,r));
        vec2 h=q-b*.72; h.x+=ya*.06; g=mix(vec3(1.),g,smoothstep(1.-e*4.,1.+e*4.,length((h-vec2(-.23,.30))/vec2(.205,.225)))); g=mix(vec3(1.),g,smoothstep(.10-e,.10+e,length(h-vec2(.24,-.22)))); g=mix(vec3(1.),g,smoothstep(.055-e,.055+e,length(h-vec2(.06,-.44))));
        g*=mix(vec3(1.),vec3(.78,.74,.92),smoothstep(-.26,-.02,dU)*.75);
        float ic=1.-smoothstep(-e,e,d), dis=1.-smoothstep(kal-e,kal+e,d); c=mix(c,MU,dis); c=mix(c,g,ic*acik); duz=max(duz,max(dis,ic*acik*.92));
        vec2 k=q-vec2(ya*.06,1.36+uKas.x); k.x*=ya; k.y-=uKas.y*k.x-.22*k.x*k.x; float kd=length(vec2(max(abs(k.x)-.36,0.),k.y)); float kk=.066*(1.-.35*smoothstep(-.1,.45,k.x)); c=mix(c,R(150.,74.,122.),(1.-smoothstep(kk-e,kk+e,kd))*.95);
      }
      /* burun */
      if(vP.z>.12&&abs(vP.x)<.12){
        vec2 n=(vK.xy-vec2(0.,.5945)); vec2 nn=n; nn.x*=1.+smoothstep(.012,-.018,n.y)*.9; float nd=(length(nn/vec2(.0265,.0168))-1.)*.0168;
        /* ağız: uAg = açıklık, gülüş, 'o' */
        vec2 Q=vK.xy-vec2(0.,.5370); float o=uAg.z, gen=mix(.050+.012*uAg.y,.028,o), t=clamp(abs(Q.x)/gen,0.,1.), ka2=sqrt(max(0.,1.-t*t));
        float ust=mix(-.0105*sin(3.14159*min(t*1.12,1.))*(1.-.4*uAg.x)+(.006+.013*uAg.y)*t*t*t, .016*ka2*uAg.x,o), alt=ust-uAg.x*mix(.056,.040,o)*pow(ka2,mix(.80,1.,o))*(1.-.0*t);
        float ds=max(Q.y-ust,alt-Q.y); float eg=(-.0105*3.5*cos(3.14159*min(t*1.12,1.))+3.*(.006+.013*uAg.y)*t*t)/gen*(1.-o); ds/=sqrt(1.+min(eg*eg,4.)+uAg.x*2.2*t*t*step(ds,alt-Q.y+1e-6)); float yk=mix(.006+.013*uAg.y,0.,o); if(abs(Q.x)>gen) ds=length(vec2(abs(Q.x)-gen,Q.y-yk));
        float w=.0036; float f=max(abs(Q.x),max(Q.y-.045,-Q.y-.001+ust)); if(o<.6) ds=ds; float dis=1.-smoothstep(w-pxm,w+pxm,ds), ic=(1.-smoothstep(-pxm,pxm,ds))*smoothstep(.03,.10,uAg.x);
        float fl=(1.-smoothstep(.0026-pxm,.0026+pxm,abs(vP.x)))*step(Q.y,.045)*step(ust,Q.y)*(1.-smoothstep(.25,.6,o)); 
        vec3 ag=mix(R(168.,44.,92.),R(112.,24.,74.),smoothstep(-.028,-.004,Q.y-ust)); float dl=length(vec2(Q.x/(gen*.62),(Q.y-(alt+.004))/max(.030*uAg.x,.004))); ag=mix(R(255.,130.,156.),ag,smoothstep(1.-pxm*30.,1.+pxm*30.,dl));
        float db=.0165+.004*uAg.y, dy=-.021*smoothstep(.10,.45,uAg.x)*(1.-smoothstep(.35,.7,o)); float di=max(abs(vP.x)-db,(ust+dy)-Q.y)+.0; float dii=(1.-smoothstep(-pxm,pxm,di))*step(dy,-.002); vec3 dc=mix(R(255.,252.,246.),R(150.,62.,108.),max(1.-smoothstep(.0011-pxm,.0011+pxm,abs(vP.x)),smoothstep(-.0024-pxm,-.0024+pxm,di))*.75); ag=mix(ag,dc,dii);
        c=mix(c,MU,max(dis,fl)); c=mix(c,ag,ic); duz=max(duz,max(max(dis,fl),ic));
        float ni=1.-smoothstep(-pxm,pxm,nd), nk=1.-smoothstep(.0034-pxm,.0034+pxm,nd); vec3 nc=mix(R(236.,82.,134.),R(255.,138.,176.),smoothstep(-.008,.010,n.y)); nc=mix(nc,vec3(1.),1.-smoothstep(.7,1.,length((n-vec2(-.007,.0075))/vec2(.0085,.0038)))); c=mix(c,MU,nk); c=mix(c,nc,ni); duz=max(duz,nk*.9);
      }
    }`;
  const FORMA = R.forma({ yaka: .40, yakaR: 0.2, etek: .188, kol: .46, kolBoy: .195, paca: .078, eldiven: .78, no: .262, noEn: .135, bant: .655, rakam: 'R(255.,255.,255.)', forma: 'R(255.,95.,168.)', ikinci: 'R(255.,252.,246.)', sort: 'R(122.,52.,150.)',
    desen: `ku*=1.+.10*smoothstep(.13,.32,p.y)-.05;
      /* puanlar: gövde ve kol ayrı ızgara; kol kökündeki geçişte puan yok (merkezi oraya düşen puan hiç çizilmez) */
      { vec2 a=vec2(atan(p.x,p.z)*4.2,p.y*25.); a.x+=.5*mod(floor(a.y),2.); float te=(floor(a.x)+.5-.5*mod(floor(a.y),2.))/4.2, ye=(floor(a.y)+.5)/25.; float pn=length((fract(a)-.5)*vec2(.95,1.));
        if(abs(te)<(ye>.215?.80:1.9)) ku=mix(ku,IK,(1.-smoothstep(.19,.29,pn))*gv); }
      if(ft>.12){ vec2 a=vec2(ft*7.+.5,p.z*24.); a.x+=.5*mod(floor(a.y),2.); float fe=(floor(a.x)-.5*mod(floor(a.y),2.))/7.; float pn=length((fract(a)-.5)*vec2(.95,1.)); if(fe>.20&&fe<.42) ku=mix(ku,IK,(1.-smoothstep(.19,.29,pn))*(1.-ag)*smoothstep(.05,.30,vNo.y)); }
      if(vFo.z>.5) ku=mix(IK,R(255.,224.,238.),.35);` });
  /* tüy: sıcak krem-beyaz; leylak gölgeler şeftaliye döner, pembeler canlanır */
  const TUY = 'float lv=smoothstep(-.10,.05,c.b-c.r), lu=dot(c,vec3(.33,.5,.17)); vec3 kr=mix(R(196.,112.,112.),R(255.,241.,222.),smoothstep(.06,.30,lu))*min(1.04,.30+.86*sqrt(lu)); float pe=smoothstep(.10,.32,c.r-c.g)*(1.-lv); pe*=1.-.85*smoothstep(.03,-.03,vP.z)*step(vP.y,.70)*step(.12,vP.y); c=mix(mix(c*vec3(1.05,1.0,.93),kr,max(lv,.65*(1.-pe))),R(255.,122.,160.)*(.35+.95*lu),pe*.55); c*=uTon;';
  const FARK = { 2: { ton: [.90, .78, .66], boy: 1.06, kas: -.3 }, 3: { ton: [1.0, .93, .82], boy: .93, dik: 1 }, 4: { ton: [.80, .64, .50], boy: 1.0, bant: [255, 210, 58] }, 5: { ton: [1.0, 1.0, 1.0], boy: .98, iki: 1, kas: .2 }, 1: { ton: [.96, .86, .73], boy: 1.05, dik: 1 } };
  KAR.tanim('tavsan', {
    boy: 1.45, boyFark: k => R.farki(FARK, k).boy, model: 'tavsan', huy: { adim: 1.0, ziplama: .22, sallan: 0, kol: 1 },
    kemik: { kok: 'kok', govde: 'govde', gogus: 'gogus', boyun: 'boyun', kafa: 'kafa', cene: 'cene', kolL: 'kol_L', kolAltL: 'kol_alt_L', elL: 'el_L', bacakL: 'bacak_L', bacakAltL: 'bacak_alt_L', ayakL: 'ayak_L', kolR: 'kol_R', kolAltR: 'kol_alt_R', elR: 'el_R', bacakR: 'bacak_R', bacakAltR: 'bacak_alt_R', ayakR: 'ayak_R' },
    async hazirla(gl) { let deri; gl.scene.traverse(o => { if (o.isMesh) deri = o; }); await MV.nefes(); R.giydir(deri, { ad: 'tavsan', yakaParca: 1, tutam: { y: .700, k: .30 }, yaka: .40, yakaR: 0.2, ayikla: /^pel/, kalin: .011, etek: .188, kol: .46, paca: .078, giyilmez: /^(kuyruk|pel)/, eldiven: .78, buyut: .50 }); await MV.nefes(); deri.material.map.anisotropy = 8; return { kok: gl.scene, map: deri.material.map }; },
    kur(k) { const r = R.kur(k, FARK, u => ({ map: k.kalip.map, isl: .06, yum: .11, bas: BAS, desen: TUY + DERI + FORMA, u }), { uBak: { value: V2() }, uGoz: { value: V2() }, uIri: { value: new THREE.Vector3(1, 1, 0) }, uKas: { value: V2() }, uAg: { value: new THREE.Vector3(0, 1, 0) } }, 2.6, { geri: .24 });
      Object.assign(r, { Lx: sy(), Rx: sy(), Lz: sy(), Rz: sy(), L2: sy(), R2: sy(), L3: sy(), R3: sy(), ku: sy(), seT: 1, seY: 'L' }); },
    yuz(k, h, t) { const r = k.rk; if (!r) return; const a = R.yuzOku(k, h, t), u = r.u, mi = r.deri.morphTargetInfluences, md = r.deri.morphTargetDictionary, kk = a.kirp;
      u.uBak.value.set(a.bx * .32, a.by * .26); u.uGoz.value.set(kis(max(kk, a.mutlu * .36), 0, 1), kis(a.mutlu + .10 * max(0, a.gul) * (1 - a.mutlu) * (1 - kk), 0, 1)); u.uIri.value.set(1 - .13 * a.sas, 1 - .22 * a.sas, a.sas); u.uKas.value.set(kis(a.kas * .16, -.10, .2) + .10 * a.sas + .06 * a.mutlu - .04 * kk, kis((a.kas < 0 ? -a.kas * .6 : 0) - r.f.kas * .7, -.6, .7));
      u.uAg.value.set(a.cene < .03 ? 0 : a.cene, kis(a.gul, 0, 1.1), kis(a.sas * 1.2 - .3, 0, 1)); mi[md.kirp] = kis(kk + a.mutlu * .6, 0, 1); mi[md.gulus] = kis(a.gul * .8 + a.mutlu * .3, 0, 1.15); mi[md.saskin] = a.sas; mi[md.yanak] = a.yanak; const c = r.B.cene, b = r.B.burun; c.rotation.x = a.cene * .10; c.position.y = r.P0.cene.y - a.cene * .010; const bu = (t + r.faz) % 1.9 < .42 ? sin(t * 46) * .7 : 0; b.position.y = r.P0.burun.y + bu * .0045; b.rotation.z = bu * .05; },
    ek(k, h, dt, t) { const r = k.rk; if (!r) return; const B = r.B, m = R.ivme(k, dt), dy = kis(m.vy * .16, -.7, .7), e = h.kulak || 0; if ((r.seT -= dt) < 0) { r.seT = 1.2 + MV.rnd() * 2.6; r.seY = MV.rnd() < .5 ? 'L' : 'R'; r[r.seY + 'z'].v -= 3.2; r[r.seY + '2'].v += 3; }
      for (const y of ['L', 'R']) { const a = y === 'L' ? 1 : -1, qx = R.yay(r[y + 'x'], -.05 - kis(m.vz, -3, 7) * .075 - .10 * dy + .10 * e * sin(t * 12 + a), 3.3, .3, dt), qz = R.yay(r[y + 'z'], -kis(m.yan * .04, -.3, .3) * a - .12 * e, 3.2, .32, dt), q2 = R.yay(r[y + '2'], -.55 * dy, 2.8, .26, dt), q3 = R.yay(r[y + '3'], -.75 * dy, 2.5, .24, dt), du = r.f.dik ? 0 : y === 'L' || r.f.iki ? 1 : 0;
        B['kulak_' + y].rotation.set(kis(qx * .6, -.7, 1.3), 0, a * (qz * .7 - .02)); B['kulak2_' + y].rotation.set(kis(qx * .45 + q2 - r[y + 'x'].v * .018 + .22 * du, -1, 1.2), 0, a * (qz * .4 - r[y + 'z'].v * .02 - .10 * du)); B['kulak3_' + y].rotation.set(kis(qx * .3 + q3 + q2 * .5 - r[y + 'x'].v * .026 + .95 * du, -1.1, 1.35), 0, a * (qz * .3 - r[y + 'z'].v * .03 - .22 * du)); }
      R.yay(r.ku, sin(t * (9 + 7 * (h.kuyruk || 0)) + r.faz) * .3, 6, .5, dt); B.kuyruk1.rotation.set(kis(-dy * .5, -.3, .3), r.ku.x, r.ku.x * .4); }
  });
})();
