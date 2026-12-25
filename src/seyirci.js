/* Seyirci: tribündeki hayvanlar. Boyalı karakterlerin önceden çizilmiş kareleri (model/seyirci.js), tek çizim çağrısı. Sahibi: saha.
   SEYIRCI.kur(sahne) · alkis(guc 0..1, sn) · dalga() · guncelle(dt) · yok(oran) */
(function () {
  'use strict';
  const SUT = 13, SAT = 6, U = { uD: { value: null }, uT: { value: 0 }, uC: { value: 0 }, uW: { value: -99 }, uRenk: { value: new THREE.Color(1, 1, 1) }, uSis: { value: new THREE.Color(.8, .8, 1) } };
  const S = window.SEYIRCI = { ag: null, cosku: 0, hedef: 0, sure: 0, dalgaT: -1, U: U };
  let sahne0 = null, basla = null;
  function yerler() { // arka sıradan öne: saydam kenarlar doğru üst üste binsin
    const r = MV.rasgele(41), L = []; let once = -1, on2 = -1;
    for (let s = 2; s >= 0; s--) for (const y of [-1, 1]) for (let i = 0; i < 6; i++) {
      let t; do t = Math.floor(r() * SAT); while (t === once || t === on2); on2 = once; once = t;
      L.push([y * (4.42 + i * 1.18 + (s % 2) * .34) + (r() - .5) * .16, .5 + s * .6, -10.12 - s * .9 + (r() - .5) * .08, t, r(), (1.12 + r() * .16) * [.98, .95, .98, .94, 1.12, .92][t], r()]);
    }
    return L;
  }
  S.kur = function (kap) { return basla || (basla = (async function () {
    await MV.modelGetir('seyirci'); const b = MV.model.seyirci; if (!b) throw new Error('seyirci resmi yok'); MV.model.seyirci = null; await MV.nefes();
    const im = new Image(); im.src = 'data:image/webp;base64,' + b; await im.decode(); await MV.nefes();
    const d = new THREE.Texture(im); d.colorSpace = THREE.SRGBColorSpace; d.premultiplyAlpha = true; d.anisotropy = 4; d.generateMipmaps = true; d.minFilter = THREE.LinearMipmapLinearFilter; d.needsUpdate = true; U.uD.value = d;
    const L = yerler(), n = L.length, g = new THREE.InstancedBufferGeometry(), A = new Float32Array(n * 3), B = new Float32Array(n * 4);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    L.forEach(function (k, i) { A.set(k.slice(0, 3), i * 3); B.set(k.slice(3), i * 4); });
    g.setAttribute('yer', new THREE.InstancedBufferAttribute(A, 3)); g.setAttribute('bil', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec3 yer; attribute vec4 bil; uniform float uT,uC,uW; varying vec2 vU,vK; varying float vY;
      void main(){
        float f=bil.y, e=uC*(.72+.5*bil.w), w=1.-smoothstep(0.,1.9,abs(yer.x-uW)); e=max(e,w*1.1);
        float t=uT*(.92+.16*f)+f*7., k;
        if(e<.28){ float q=mod(t*2.2,6.); k=q<4.?floor(q):6.-floor(q); k=min(k,3.); }          // bekler, sağa sola bakar
        else if(e<.62) k=4.+floor(mod(t*4.,4.));                                               // dans eder
        else k=8.+floor(mod(t*6.,5.));                                                        // hoplar
        float hop=smoothstep(.55,1.,e)*abs(sin(t*6.6))*.24+w*.22, sal=sin(t*1.7)*.02*(1.-smoothstep(.3,.6,e));
        vec3 sag=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); sag=normalize(vec3(sag.x,0.,sag.z)); vec3 geri=vec3(sag.z,0.,-sag.x);
        float b=bil.z, h=position.y*1.52-.17; vec3 q=yer+sag*(position.x*1.52*b*157./170.+sal*h)+vec3(0.,h*b+hop,0.)-vec3(0.,0.,.10)*h;
        vU=vec2((k+position.x+.5)/${SUT}.,1.-(bil.x+1.-position.y)/${SAT}.); vY=position.y; vK=vec2(position.x*1.40*b,(h*b+hop)); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
      fragmentShader: `uniform sampler2D uD; uniform vec3 uRenk,uSis; varying vec2 vU,vK; varying float vY;
      void main(){ vec4 c=texture2D(uD,vU,-.4); float go=(1.-smoothstep(.55,1.,length((vK-vec2(.03,.03))/vec2(.40,.10))))*.42*(1.-c.a); if(c.a+go<.02) discard; if(c.a<.02){ gl_FragColor=vec4(vec3(.17,.09,.30)*go,go); return; } vec3 r=c.rgb/c.a; r=mix(r,vec3(dot(r,vec3(.3,.6,.1))),.10)*uRenk; r=mix(r,uSis*(.35+.65*dot(r,vec3(.33))),.20)*(.78+.20*smoothstep(.05,.5,vY)); // oyunculardan bir tık sönük, ayakları gölgede
        gl_FragColor=vec4(r,1.);
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*c.a+vec3(.17,.09,.30)*go,c.a+go); }` });
    const o = S.ag = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -10; o.name = 'seyirci'; kap.add(o);
  })()); };
  S.alkis = function (guc, sn) { S.hedef = Math.max(S.sure > 0 ? S.hedef : 0, guc === undefined ? 1 : guc); S.sure = Math.max(S.sure, sn || 1 + 2.4 * S.hedef); };
  S.dalga = function () { if (S.dalgaT < 0) S.dalgaT = 0; };
  S.guncelle = function (dt) {
    U.uT.value += dt; if (S.sure > 0) S.sure -= dt; const h = S.sure > 0 ? S.hedef : 0; S.cosku += (h - S.cosku) * (1 - Math.exp(-dt * (h > S.cosku ? 9 : 2.2))); U.uC.value = S.cosku;
    if (S.dalgaT >= 0) { S.dalgaT += dt; U.uW.value = -12.5 + S.dalgaT * 9; if (S.dalgaT > 3) { S.dalgaT = -1; U.uW.value = -99; } }
  };
})();
