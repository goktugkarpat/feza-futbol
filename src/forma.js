/* Forma yardımcıları: takım renkleri, sırt numarası dokusu, süs parçası ayıklama. Sahibi: iskelet ajanı.
   Formaların kendisi karakter dosyalarında: bizim takımın forması modelin dokusunda, rakiplerinki kar_ayi.js'teki ortak giydirme boyasında. */
(function () {
  'use strict';
  const FORMA = window.FORMA = {}, NO = {};
  FORMA.RENK = { biz: { forma: '#ff8a1e', ikinci: '#1d2f63', sus: '#ffd23a', rakam: '#ffffff' }, bilbo: { forma: '#1d2f63', ikinci: '#ffd23a', sus: '#ffd23a', rakam: '#ffffff' }, ayi: { forma: '#12b5b0', ikinci: '#fff0cd', sus: '#fff0cd', rakam: '#fff6dc' }, penguen: { forma: '#ffffff', ikinci: '#e23b4e', sus: '#e23b4e', rakam: '#e23b4e' }, tavsan: { forma: '#ff5fa8', ikinci: '#ffffff', sus: '#ffffff', rakam: '#ffffff' }, kaleci: { forma: '#9668e2', ikinci: '#fff6e2', sus: '#ff846e', rakam: '#ffffff' } };
  /* saydam zeminde mürekkep çizgili rakam (128×128, ortak) */
  FORMA.numara = (no, renk = '#ffffff') => { const a = no + renk; if (NO[a]) return NO[a]; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.font = '900 108px "Arial Rounded MT Bold","Baloo 2",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 18; g.strokeStyle = '#2b1540'; g.strokeText(no, 64, 70); g.fillStyle = renk; g.fillText(no, 64, 70); const t = NO[a] = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  /* verilen kemiklere bağlı üçgenleri (papyon, pelerin, künye…) dizinden çıkarır. ad: dizi ya da düzenli ifade */
  FORMA.ayikla = (ag, ad) => { const g = ag.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, uy = ag.skeleton.bones.map(b => ad.test ? ad.test(b.name) : ad.includes(b.name)), at = new Uint8Array(si.count); for (let i = 0; i < si.count; i++) { let t = 0; for (let j = 0; j < 4; j++) if (uy[si.getComponent(i, j)]) t += sw.getComponent(i, j); at[i] = t > .5 ? 1 : 0; } const I = g.index.array, Y = []; for (let i = 0; i < I.length; i += 3) if (!(at[I[i]] && at[I[i + 1]] && at[I[i + 2]])) Y.push(I[i], I[i + 1], I[i + 2]); g.setIndex(Y); return ag; };
})();
