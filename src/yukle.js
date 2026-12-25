/* Yüklenecek dosyalar, sırayla. Olmayan dosya oyunu durdurmaz (MV.eksik). Sahibi: motor. */
(function () {
  var L = ('goruntu hiz girdi kamera iskelet forma hareket_oyun hareket_hava hareket_sevinc kar_feza kar_baba kar_hala kar_piril kar_bilbo kar_ayi kar_penguen kar_tavsan ' +
    'karakterler saha seyirci yer_orman yer_kar yer_bahce efekt ses top kaleci zeka oyun tekrar ikon giris arayuz').split(' '), n = 0;
  MV.parcali = true;
  function bitti() { MV.yuk(.05 + .3 * ++n / L.length); if (n === L.length) MV.kurulumBitir().then(FUTBOL.basla); }
  L.forEach(function (u) { var s = document.createElement('script'); s.async = false; s.src = MV.yol('src/' + u + '.js'); s.onload = bitti; s.onerror = function () { MV.eksik.push(u); bitti(); }; document.body.appendChild(s); });
})();
