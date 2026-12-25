/* Baba (4 numara) ve AILE: Baba ile Hala'nın ortak yüz, gövde boyası ve saç yayı. Sahibi: aile ajanı. Modeller: model/baba.js, model/hala.js (üretimi gecici/aile/yap.py; Feza'nın yüz ağından türetildi).
   Dokusu yok denecek kadar az: forma, şort, çorap, ten, sakal gölgelendiricide çizilir (her yakınlıkta keskin). Gövde uv = (parça no, köşe gölgesi). Yüz uv = Feza yüz uzayındaki (x, y); yüz boyası bununla konumlanır. */
(function () {
  'use strict';
  const kis = MV.kis, yum = MV.yum, max = Math.max, min = Math.min, abs = Math.abs, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const YUZ_BAS = `
  float kap(vec2 p, vec2 a, vec2 b, float r0, float r1){ vec2 d=b-a; float h=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*h)-mix(r0,r1,h); }
  float dol(float d){ float w=length(vec2(dFdx(d),dFdy(d)))*.75+1e-6; return 1.-smoothstep(-w,w,d); }
  float ustK(float x){ x=clamp(x-.10*(1.-x*x),-1.,1.); return .0350*pow(max(1.-x*x,0.),.60); }
  float altK(float x){ return -.0290*pow(max(1.-x*x,0.),.72); }`;
  const YUZ = o => `
  if(vP.z>.045&&p.y>.572&&p.y<.83){
    vec3 ink=R(48.,22.,40.); float s=p.x<0.?-1.:1.;
    { // göz
      vec2 e=vec2(abs(p.x)-.0735,p.y-.7020)/${o.goz}; float ki=s>0.?uKirp.x:uKirp.y, mu=uKirp.z, W=.0350, x=e.x/W, xc=clamp(x,-1.,1.);
      float u0=ustK(xc), a0=altK(xc), al=mix(a0,u0*.80,mu)+uGoz.w*.010*(1.-xc*xc), us=mix(u0,mix(a0*.55,a0,.5),ki)-uGoz.z*.012*(1.-xc*xc); us=max(us,al);
      float ex=.06, xb=clamp(x+ex,-1.,1.), uf=ustK(xb), af=altK(xb), alb=mix(af,uf*.80,mu), usb=max(mix(uf,mix(af*.55,af,.5),ki),alb), eg=clamp((usb-us)/(ex*W),-2.2,2.2);
      float ic=max(max(e.y-us,al-e.y),abs(e.x)-W); float acik=clamp((us-al)/.012,0.,1.);
      vec3 ak=mix(R(255.,252.,246.),R(206.,190.,214.),smoothstep(.013,.004,us-e.y)); 
      vec2 g=e-vec2(s*uBak.x*.0095-.0020,uBak.y*.0075-.0015); g.y*=.92; float ir=.0236*uGoz.y, rr=length(g)/ir;
      vec3 iris=mix(R(46.,22.,20.),R(${o.iris}),smoothstep(.25,-.95,g.y/ir)*smoothstep(1.,.45,abs(rr-.62)+.2)); iris=mix(iris,R(24.,10.,18.),dol(length(g)-ir*.54)); iris=mix(iris,ink,1.-dol(length(g)-ir*.90));
      ak=mix(ak,iris,dol(length(g)-ir));
      vec2 gw=vec2(g.x*s,g.y); ak=mix(ak,vec3(1.),dol(length(gw-ir*vec2(-.34,.42))-ir*.27)); ak=mix(ak,vec3(1.),dol(length(gw-ir*vec2(.36,-.40))-ir*.13)*.9);
      float kap1=dol(ic); if(abs(e.x)<.05&&abs(e.y)<.05){ c=mix(c,ak,kap1); duz=max(duz,kap1*.92); isl=0.; }
      float du=abs(e.y-us)/sqrt(1.+eg*eg)-(.0030+.0016*smoothstep(-1.,.8,x)); du=max(du,abs(e.x)-W); float yk=ustK(.93), yy=mix(yk,altK(.93),ki); yy=mix(yy,yk*.9,mu);
      du=min(du,kap(e,vec2(W*.90,yy),vec2(W*1.13,yy+.0030*(1.-ki*1.5)),.0040,.0010)); c=mix(c,ink,dol(du)*step(abs(e.y),.05));
      float da=abs(e.y-al)-.0011; da=max(da,abs(e.x-.004)-W*.72); c=mix(c,mix(c,ink,.62),dol(da)*(1.-mu)*step(.2,acik));
      float yk2=u0+.0085; c=mix(c,R(206.,122.,98.),dol(max(abs(e.y-yk2*(1.-ki*.25))-.0008,abs(e.x+.002)-W*.70))*.6*(1.-mu));    // kapak kıvrımı
      ${o.kirpik||''}
      // kaş
      vec2 k=vec2(abs(p.x)-.0740,p.y-${o.kasY}-(s>0.?uKas.x:uKas.y)*.016); k.y-=-k.x*uKas.z*.5+.0040*(1.-k.x*k.x/.0011)*${o.kasE}; float kx=k.x/.0310; float kd=abs(k.y)-${o.kas}*(1.-.62*smoothstep(-.2,1.,kx))*smoothstep(-1.02,-.80,kx); kd=max(kd,abs(k.x)-.0310); c=mix(c,R(${o.kasR}),dol(kd));
    }
    ${o.once||''}
    { // ağız: uAgiz = yarı genişlik, gülüş, açıklık, yuvarlaklık
      vec2 m=vec2(p.x-uAgx.x,p.y-.6170); float w=uAgiz.x, x=m.x/w, xc=clamp(x,-1.,1.), q=1.-xc*xc, kok=sqrt(max(q,0.));
      float us=uAgiz.y*(1.-.40*smoothstep(0.,.018,uAgiz.z))*(.0110*xc*xc-.0045)+uAgx.y*xc*.004+uAgiz.w*.0100*kok, al=us-uAgiz.z*mix(pow(max(q,0.),.62),kok,uAgiz.w)-uAgiz.w*.0100*kok;
      float ic=max(max(m.y-us,al-m.y),abs(m.x)-w), k1=dol(ic)*step(.0015,uAgiz.z);
      vec3 a=mix(R(126.,30.,48.),R(84.,18.,42.),smoothstep(-.004,-.02,m.y-us)); float dl=length((m-vec2(0.,us-uAgiz.z*1.12))/vec2(w*.78,uAgiz.z*.62+.0001))-1.; a=mix(a,R(240.,112.,112.),1.-smoothstep(-.06,.06,dl));
      float dy=us-m.y; a=mix(a,R(255.,252.,244.),dol(max(dy-min(.0085,uAgiz.z*.30),abs(m.x)-w*.80))*step(.012,uAgiz.z)*(1.-uAgiz.w)); c=mix(c,a,k1); duz=max(duz,k1); isl*=1.-k1;
      float eg=uAgiz.y*(1.-.40*smoothstep(0.,.018,uAgiz.z))*.022*xc/w, d=min(abs(m.y-us),mix(1.,abs(m.y-al)*.8,step(.0015,uAgiz.z)))/sqrt(1.+eg*eg)-.0021*(.55+.45*kok); d=max(d,abs(m.x)-w);
      float ac=(.0110-.0045)*(1.-.40*smoothstep(0.,.018,uAgiz.z)); d=min(d,kap(vec2(abs(m.x),m.y),vec2(w*.97,uAgiz.y*ac),vec2(w*1.10,uAgiz.y*ac+.0032*uAgiz.y),.0016,.0006)); c=mix(c,ink,dol(d));
      if(uAgx.z>.01){ vec2 t=m-vec2(w*.55,us*0.-.0052*uAgx.z); float dt=length(t/vec2(.0100,.0104*uAgx.z+.0005)); float o=dol((dt-1.)*.008), o2=dol((dt-.76)*.008); o*=step(m.y,us+.001); c=mix(c,ink,o); c=mix(c,R(244.,120.,122.),o2*step(m.y,us-.0014)); duz=max(duz,o); } // dikkat kesilince dil ucu
      ${o.dudak||''}    // alt dudak gölgesi
      vec2 n=vec2(abs(p.x),p.y-.6500); c=mix(c,R(206.,112.,92.),dol(max(abs(n.y+.0022*(1.-n.x*n.x/.00022))-.0010,n.x-.0125))*.75); // burun altı
    }
  }`;
  function yuzU() { return { uKirp: { value: V(0, 0, 0) }, uGoz: { value: new THREE.Vector4(0, 1, 0, 0) }, uBak: { value: new THREE.Vector2() }, uKas: { value: V(0, 0, 0) }, uAgiz: { value: new THREE.Vector4(.027, 1, 0, 0) }, uAgx: { value: V(0, 0, 0) } }; }
  const bul = (kok, f) => { let r = null; kok.traverse(o => { if (!r && f(o)) r = o; }); return r; };
  const yay = (s, h, f, z, dt) => { const w = 6.2832 * f, n = max(1, Math.ceil(dt * 90)), a = dt / n; for (let i = 0; i < n; i++) { s.v += (w * w * (h - s.x) - 2 * z * w * s.v) * a; s.x += s.v * a; } return s.x; };

  /* ---------- ten ve sakal (yüzün altı) ---------- */
  const TEN = o => `
    p=vec3(vU,vP.z); c=R(${o.ten}); float yk=length(vec2(p.x,(vP.z)*1.5));
    c=mix(c,R(${o.tenK}),smoothstep(.62,.555,p.y)*.55+smoothstep(.45,.75,gr(vP.xy*70.+vP.z*40.))*.10);
    c=mix(c,R(${o.tenK}),smoothstep(.79,.86,p.y)*.35);
    { vec2 a=vec2(abs(p.x)-${o.yanakX},p.y-.6520); float yn=dot(a/vec2(.030,.019),a/vec2(.030,.019)); c=mix(c,R(${o.allik}),exp(-yn)*${o.allikG}*step(.03,vP.z)); }
    c=mix(c,R(${o.allik}),smoothstep(.022,.006,length(vec2(p.x,p.y-.668)))*.30*step(.08,vP.z));                                   // burun ucu
    { float ku=smoothstep(.166,.180,abs(p.x)); c=mix(c,R(${o.allik}),ku*.35); vec2 k=vec2(abs(p.x)-.186,p.y-.690); c=mix(c,R(170.,84.,70.),dol(abs(length(k*vec2(1.,.72))-.0125)-.0016)*step(0.,vP.z-.0)*.7*ku); }
    ${o.sakal || ''}`;
  const SAKAL = `{ float ar=smoothstep(.02,-.02,vP.z)*smoothstep(.700,.715,p.y)*step(abs(p.x),.162); c=mix(c,R(92.,57.,44.),ar); } { float a=atan(abs(p.x)*.92,max(vP.z*1.5+.03,-.2)); float ax=abs(p.x);
      float ust=.6080; ust=mix(ust,.6260,smoothstep(.036,.080,ax)); ust=mix(ust,.6560,smoothstep(.080,.126,ax)); ust=mix(ust,.7700,smoothstep(.132,.146,ax)); ust+=(gr(vec2(p.x*260.,2.))-.5)*.0045;
      float d=p.y-ust; d=max(d,-(length(vec2(p.x,(p.y-.6120))/vec2(.0370,.0120))-1.)*.014);                                      // ağız çevresi açık
      float by=.6365-.0060*smoothstep(.010,.052,ax)-ax*ax*2.4; float bi=abs(p.y-by)-.0088*smoothstep(.060,.030,ax)*(.55+.45*smoothstep(.0,.010,ax)); bi=max(bi,ax-.0560); bi=mix(-.004,bi,max(smoothstep(.002,.010,ax),max(step(.6440,p.y),step(p.y,.6290)))); d=min(d,bi);                 // bıyık
      float al=smoothstep(.545,.560,p.y); d=max(d,.548-p.y); d=max(d,-vP.z-.004); d=max(d,ax-.1600);
      float s=dol(d); vec2 yo=vec2(p.x*(1.+(.66-p.y)*2.),p.y); float tel=gr(vec2(yo.x*330.,yo.y*46.+gr(yo*60.)*2.)); vec3 sk=mix(R(66.,38.,32.),R(116.,72.,52.),smoothstep(.35,.85,tel)); sk=mix(sk,R(40.,20.,26.),smoothstep(.36,.18,tel)*.7);
      sk=mix(sk,R(160.,136.,122.),smoothstep(.030,.010,ax)*smoothstep(.600,.575,p.y)*smoothstep(.45,.7,tel)*.65);                       // çenede azıcık kır
      c=mix(c,R(150.,92.,74.),dol(d-.0050)*.40); c=mix(c,sk,s); c=mix(c,R(48.,22.,34.),dol(abs(d)-.0011)*.75*max(smoothstep(.006,.015,ax),step(p.y,.625))); }`;
  const YUZLER = {
    baba: { ten: '244.,190.,152.', tenK: '214.,144.,112.', allik: '236.,120.,96.', allikG: '.42', yanakX: '.0980', goz: '.90', iris: '112.,62.,34.', kas: '.0088', kasY: '.7555', kasE: '.6', kasR: '58.,32.,30.', sakal: SAKAL },
    hala: { ten: '252.,206.,174.', tenK: '232.,160.,130.', allik: '250.,112.,116.', allikG: '.62', yanakX: '.1020', goz: '1.04', iris: '150.,88.,36.', kas: '.0036', kasY: '.7640', kasE: '1.5', kasR: '92.,46.,34.',
      kirpik: `for(int i=0;i<3;i++){ float f=float(i), kx=W*(.62+.22*f), ky=mix(ustK(kx/W),altK(kx/W),ki); ky=mix(ky,ustK(min(kx/W,.98))*.9,mu); vec2 a0=vec2(kx,ky); c=mix(c,ink,dol(kap(e,a0,a0+vec2(.0050+.0032*f,(.0125-.0022*f)*(1.-1.5*ki*(1.-mu))),.0022,.0006))); }
      { float gk=max(e.y-us-.010,us-e.y); c=mix(c,R(206.,120.,150.),smoothstep(.004,-.004,gk)*smoothstep(W,W*.6,abs(e.x))*.32*(1.-mu)); }`,
      dudak: `{ float al2=min(us,al); float dd=max(abs(m.y-al2+.0045)-.0040*kok,abs(m.x)-w*.86); c=mix(c,R(226.,92.,104.),dol(dd)*.62); c=mix(c,R(255.,176.,176.),dol(max(abs(m.y-al2+.0040)-.0010,abs(m.x+.004)-w*.26))*.7); float du2=max(abs(m.y-us-.0030)-.0026*kok*(1.-.45*exp(-m.x*m.x/.00002)),abs(m.x)-w*.80); c=mix(c,R(210.,78.,94.),dol(du2)*.5); }`,
      once: `` }
  };
  const yuzBoya = tip => { const o = YUZLER[tip]; return MV.boya({ isl: 0, yum: .10, u: yuzU(), bas: YUZ_BAS, desen: TEN(o) + YUZ(o) }); };

  /* ---------- gövde: ten, forma, yaka, şort, çorap, krampon, saç, bant, küpe ---------- */
  const GOV_BAS = YUZ_BAS + `
  float yildiz(vec2 p,float r){ float a=atan(p.x,p.y), n=6.28318/5.; a=abs(mod(a+n*.5,n)-n*.5); vec2 q=length(p)*vec2(cos(a),sin(a)); vec2 A=vec2(r,0.), B=r*.50*vec2(cos(.628318),sin(.628318)); vec2 e=B-A, w=q-A; float h=clamp(dot(w,e)/dot(e,e),0.,1.); return length(w-e*h)*sign(e.x*w.y-e.y*w.x)*-1.; }
  float dikis(float d,float s){ return dol(abs(d)-.0011)*smoothstep(.35,.45,abs(fract(s)-.5)*1.6); }
  vec3 kumas(vec3 c,vec3 ko,vec3 p,float ao){ float a=atan(p.x,p.z), n=gr(vec2(a*2.2+p.y*13.,p.y*24.-a*3.)), m=gr(vec2(p.x*34.+p.z*20.,p.y*30.)); c=mix(c,ko,smoothstep(.62,.80,n)*.42); c=mix(c,ko,(1.-ks(.026,abs(n-.60)))*smoothstep(.3,.7,m)*.55); c=mix(c,min(c*1.16+.03,1.),smoothstep(.34,.16,n)*.45); return mix(c,ko,(1.-smoothstep(.12,.62,ao))*.70); }`;
  const GOVDE = (o, no) => `
  float pr=floor(vU.x+.5), ao=vU.y; vec3 LA=R(34.,54.,112.), LK=R(18.,24.,66.), TU=R(255.,138.,30.), TK=R(214.,82.,18.), KR=R(255.,246.,228.), SA=R(255.,210.,58.), ink=R(48.,22.,44.);
  float ax=abs(p.x); vec2 kd=vec2(${o.dir}); float ks0=dot(vec2(ax,p.y)-vec2(${o.om}),kd);
  if(vU.x>9.5){ c=texture2D(uSac,vec2(vU.x-10.,vU.y)).rgb; isl=0.; }
  else if(pr<.5){ c=R(${o.ten}); c=mix(c,R(${o.tenK}),(1.-smoothstep(.10,.60,ao))*.65+smoothstep(.5,.8,gr(p.xy*50.+p.z*30.))*.12);
    if(p.y<.30){ float d=length(vec2(ax-${o.diz},p.y-.243)/vec2(.026,.021)); c=mix(c,R(${o.allik}),smoothstep(1.2,.3,d)*.34*step(0.,p.z)); }
    else { c=mix(c,R(${o.allik}),smoothstep(.022,0.,abs(ks0-.138))*.25*step(p.z,0.)+smoothstep(.300,.335,ks0)*.30); float u=(ks0-${o.bilek})/${o.elb}, z=p.z/${o.elb}, ca=1e3; for(int i=0;i<3;i++){ float f=float(i)-1.; ca=min(ca,abs(z+f*.0157-(u-.045)*f*-.10)); } c=mix(c,R(138.,70.,62.),dol(max(ca-.0011,.050-u))*.8); } }
  else if(pr<1.5){ c=kumas(TU,TK,p,ao);
    float yl=(p.z-.0)*step(0.,p.z);
    { vec2 q=vec2(ax-.052,p.y-.470); }
    float yan=abs(atan(ax,p.z+.004)-1.62); float ys=yan-.17; ys=max(ys,p.y-.60); c=mix(c,mix(LA,LK,(1.-ao)*.6),dol(ys*.09)); c=mix(c,KR,dol(abs(ys*.09)-.0022)*step(p.y,.60));          // yanda lacivert şerit
    float omz=max(abs(p.z+.004)-.010-.02*smoothstep(.70,.64,p.y),.655-p.y); omz=max(omz,.045-ax); 
    if(ks0>.045&&ax>${o.kolX}){ c=mix(c,LA,ks(.074,ks0)); c=mix(c,KR,dol(abs(ks0-.0735)-.0024)); c=mix(c,LK,dikis(ks0-.0865,atan(p.z,dot(vec2(ax,p.y)-vec2(${o.om}),vec2(-kd.y,kd.x)))*7.)*.7); }
    float dk=abs(ks0-.018)-.0012; c=mix(c,TK,dol(max(dk,.075-ax))*.65*smoothstep(.56,.60,p.y));                                                                                      // kol dikişi
    c=mix(c,LA,ks(-${o.etek2},-p.y)); c=mix(c,KR,dol(abs(p.y-${o.etek2})-.0020));
    if(p.z>0.){ float y=yildiz(vec2(p.x,p.y-.598),.043); c=mix(c,LA,dol(y-.0085)); vec3 s1=mix(R(255.,180.,30.),SA,smoothstep(-.03,.02,p.x*-.6+p.y-.598)); c=mix(c,s1,dol(y-.0030)); c=mix(c,R(255.,246.,190.),dol(yildiz(vec2(p.x+.006,p.y-.606),.017))*.75); }
    else { vec2 q=vec2(-p.x,p.y-${o.noY})*${o.noB}; float n=${no}; c=mix(c,LA,dol(n-.0165)); c=mix(c,mix(KR,R(226.,214.,226.),smoothstep(.0,-.05,q.y)*.6),dol(n-.0105)); } }
  else if(pr<2.5){ c=mix(LA,LK,(1.-ao)*.5); c=mix(c,KR,dol(abs(p.y-${o.yakaY}+p.z*.18)-.0016)*.9); }
  else if(pr<3.5){ c=kumas(LA,LK,p,ao); float d=p.y-${o.sort}; c=mix(c,KR,1.-ks(.013,d)); c=mix(c,TU,dol(abs(d-.0165)-.0022)); float ys=abs(atan(ax-${o.diz},p.z)-1.57)*.05-.0085; c=mix(c,TU,dol(max(ys,.02-(ax-${o.diz})))*step(.0165,d)); c=mix(c,LK,dol(max(ax-.0012,-p.z))*.8); }
  else if(pr<4.5){ c=kumas(TU,TK,p*vec3(1.,1.3,1.),ao); float y=p.y; c=mix(c,KR,ks(.177,y)); float rb=abs(fract(atan(p.x-sign(p.x)*${o.diz},p.z)*4.5)-.5); c=mix(c,R(214.,196.,206.),(1.-ks(.10,rb))*ks(.180,y)*.7); c=mix(c,KR,dol(abs(y-.158)-.0062)); c=mix(c,KR,dol(abs(y-.137)-.0032)); }
  else if(pr<5.5){ float y=p.y/${o.ayk}; vec2 q=vec2(ax-${o.diz}-.004,p.z)/${o.ayk}; c=mix(R(46.,110.,224.),R(24.,54.,150.),(1.-smoothstep(.1,.6,ao))*.8); c=mix(c,R(120.,190.,255.),smoothstep(.6,.85,gr(vec2(q.y*30.,y*40.)))*.25);
    float bu=.062+.02*(y-.03); c=mix(c,KR,ks(bu,q.y)*step(y,.072)); c=mix(c,R(214.,190.,206.),(1.-ks(.0011,abs(q.y-bu)))*step(y,.072));                                                  // burun
    float se=abs(q.y-.018+(y-.045)*.9)-.0085; c=mix(c,SA,dol(max(se,abs(y-.045)-.021))*step(.014,abs(q.x)));                                                                             // yanda sarı şerit
    for(int i=0;i<3;i++){ float f=float(i); c=mix(c,KR,dol(kap(vec2(q.x,q.y),vec2(-.016,.030+f*.0125),vec2(.016,.030+f*.0125),.0030,.0030))*step(.058-f*.004,y)); }
    c=mix(c,KR,1.-ks(.0205,y)); c=mix(c,TU,dol(abs(y-.0125)-.0022)); c=mix(c,LK,ks(.0745,y)*.0+0.); c=mix(c,LA,dol(abs(y-.079)-.008)); isl=.35; }
  else if(pr<6.5){ float a=atan(p.x,p.z), yk=smoothstep(.925,.945,p.y); float ta=gr(vec2(a*26.+gr(p.xy*40.)*2.,p.y*22.)), tb=gr(vec2(p.x*150.+gr(p.xz*30.)*3.+p.z*30.,p.z*14.)), t=mix(ta,tb,yk), t2=mix(gr(vec2(a*52.,p.y*30.)),gr(vec2(p.x*330.+p.z*70.,p.z*20.)),yk);
    vec3 dr=mix(R(${o.tenK}),R(150.,96.,74.),.45); c=mix(R(70.,42.,36.),R(108.,68.,50.),smoothstep(.30,.75,t)); c=mix(c,R(142.,96.,68.),smoothstep(.70,.86,t2)*yk*.5);
    c=mix(c,R(126.,104.,98.),(1.-smoothstep(.895,.925,p.y))*smoothstep(.55,.8,t2)*.45); float ka=smoothstep(.62-ao*.85,.92-ao*.75,mix(t2,t,.5)+.12); c=mix(dr,c,clamp(ka*.80+ao*.22,0.,1.)); c=mix(R(${o.ten}),c,smoothstep(.0,.16,ao+(t2-.5)*.14)); isl=0.; }
  else if(pr<7.5){ float a=atan(p.x,p.z+.01)*3.3; float yy=(p.y-${o.bantY}-(p.z+.004-.0131)*.36)/.0125; vec2 q=vec2(fract(a)-.5,yy*.42); float r=length(q), ta=.17+.045*cos(atan(q.y,q.x)*5.); c=R(40.,28.,58.); c=mix(c,R(74.,56.,98.),smoothstep(.55,.8,gr(vec2(a*6.,yy*3.)))*.6); c=mix(c,KR,1.-ks(ta,r)); c=mix(c,SA,1.-ks(.065,r)); vec2 q2=vec2(fract(a+.5)-.5,yy*.42); c=mix(c,R(255.,150.,60.),1.-ks(.055,length(q2-vec2(0.,.12)))); c=mix(c,R(255.,130.,170.),1.-ks(.05,length(q2+vec2(.05,.13)))); }
  else { c=mix(R(255.,206.,70.),R(226.,140.,30.),smoothstep(.2,-.6,vNo.y)); isl=.8; }`;
  const GOVLER = {
    baba: { ten: '244.,190.,152.', tenK: '206.,132.,102.', allik: '236.,132.,104.', om: '.122,.672', dir: '.7001,-.7141', kolX: '.135', diz: '.059', etek2: '.4080', yakaY: '.712', sort: '.272', ayk: '1.', noY: '.585', bilek: '.268', elb: '1.', noB: '.92', bantY: '.9' },
    hala: { ten: '252.,206.,174.', tenK: '226.,150.,122.', allik: '248.,136.,124.', om: '.094,.668', dir: '.6601,-.7511', kolX: '.105', diz: '.053', etek2: '.4110', yakaY: '.703', sort: '.285', ayk: '.88', noY: '.528', bilek: '.262', elb: '.84', noB: '.98', bantY: '.8942' }
  };
  const RAKAM = { baba: 'min(min(kap(q,vec2(.013,.036),vec2(-.027,-.008),0.,0.),kap(q,vec2(-.027,-.008),vec2(.029,-.008),0.,0.)),kap(q,vec2(.013,.036),vec2(.013,-.036),0.,0.))', hala: 'min(abs(length(q-vec2(0.,.0185))-.0165),abs(length(q+vec2(0.,.0165))-.0195))' };
  let bos = null; const SACD = {};
  const sacDoku = async ad => { if (!window.MV_HALA_SAC) return null; const im = new Image(); im.src = window.MV_HALA_SAC; try { await im.decode(); } catch (e) { return null; } const t = new THREE.Texture(im); t.flipY = true; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; window.MV_HALA_SAC = null; return t; };

  async function hazirla(gltf, ad) {
    const kok = gltf.scene, L = []; kok.traverse(o => { if (o.isMesh) L.push(o); }); if (ad === 'hala' && !SACD.hala) SACD.hala = await sacDoku();
    for (const o of L) {
      const yuz = /yuz/.test(o.name), eski = o.material; o.material = yuz ? yuzBoya(ad) : MV.boya({ isl: 0, yum: .10, u: ad === 'hala' ? { uSac: { value: SACD.hala } } : {}, bas: GOV_BAS + (ad === 'hala' ? '' : 'const float uSac=0.;'), desen: ad === 'hala' ? GOVDE(GOVLER.hala, RAKAM.hala) : GOVDE(GOVLER.baba, RAKAM.baba).replace(/if\(vU\.x>9\.5\).*\n\s*else /, '') }); if (eski && eski.dispose) eski.dispose(); o.frustumCulled = false;
      if (!yuz) { const uv = o.geometry.attributes.uv, c = new Float32Array(uv.count); for (let i = 0; i < uv.count; i++) { const x = uv.getX(i); c[i] = x > 9.5 ? -.12 : x > 7.5 ? -.45 : x > 1.5 && x < 2.5 ? -.3 : 0; } o.geometry.setAttribute('ck', new THREE.BufferAttribute(c, 1)); }
      const k = MV.konturEkle(o, 2.7, { geri: yuz ? .50 : .10 }); k.frustumCulled = false; o.renderOrder = 0; await MV.nefes();
    }
    return { kok };
  }

  /* kopya başına: kendi yüzü, saç kemiği */
  function veri(k) {
    let D = k._aile; if (D && D.yuz.parent) return D;
    const yuz = bul(k.grup, o => o.isMesh && /yuz/.test(o.name) && o.name !== 'kontur'), sac = bul(k.grup, o => o.isBone && o.name === 'sac1'); if (!yuz) return null;
    if (!yuz.userData.aileYuz) { yuz.material = yuzBoya(k.tip); yuz.userData.aileYuz = true; }
    if (yuz.morphTargetInfluences) for (const c of yuz.children) if (c.name === 'kontur') { c.morphTargetInfluences = yuz.morphTargetInfluences; c.morphTargetDictionary = yuz.morphTargetDictionary; }
    return D = k._aile = { yuz, U: yuz.material.userData.u, sac, q0: sac && sac.quaternion.clone(), gx: 0, gy: 0, mut: 0, sev: 0, e: { kasE: 0, ust: 0, alt: 0, odak: 0, dil: 0 }, a: { x: 0, v: 0 }, b: { x: 0, v: 0 }, p: V(), hiz: V(), ilk: true, son: 0 };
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

  const KEMIK = { kok: 'kok', govde: 'govde', gogus: 'gogus', boyun: 'boyun', kafa: 'kafa', kolL: 'kol_L', kolAltL: 'kol_alt_L', elL: 'el_L', bacakL: 'bacak_L', bacakAltL: 'bacak_alt_L', ayakL: 'ayak_L', kolR: 'kol_R', kolAltR: 'kol_alt_R', elR: 'el_R', bacakR: 'bacak_R', bacakAltR: 'bacak_alt_R', ayakR: 'ayak_R' };
  window.AILE = { tanim: (ad, o) => KAR.tanim(ad, Object.assign({ modelBoy: 1.0, model: ad, hazirla: g => hazirla(g, ad), kemik: KEMIK, yuz, ek }, o)) };
  AILE.tanim('baba', { boy: 2.15, no: 4, huy: { adim: .96, ziplama: 0, sallan: .05, kol: .95 } });
})();
