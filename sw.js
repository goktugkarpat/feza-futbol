/* Feza Futbol — internetsiz çalışma. index.html için önce ağ, diğerleri için önce önbellek. */
var CACHE = 'feza-futbol-v14';
var DOSYALAR = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'vendor/three.js',
  'src/cekirdek.js', 'src/saha.js', 'src/karakterler_onayli.js', 'src/karakterler.js', 'src/anim_ek.js', 'src/efekt.js', 'src/ses.js', 'src/oyun.js', 'src/arayuz.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  /*SESLER*/
  'sesler/gol_kafa_1.mp3', 'sesler/gol_kafa_2.mp3', 'sesler/gol_kafa_3.mp3', 'sesler/gol_ucankafa_1.mp3', 'sesler/gol_ucankafa_2.mp3', 'sesler/gol_ucankafa_3.mp3', 'sesler/kafa_4.mp3', 'sesler/orta_1.mp3', 'sesler/orta_2.mp3', 'sesler/orta_3.mp3', 'sesler/ucankafa_1.mp3', 'sesler/ucankafa_2.mp3', 'sesler/ucarakR_1.mp3', 'sesler/ucarakR_2.mp3', 'sesler/ucarak_1.mp3', 'sesler/ucarak_2.mp3', 'sesler/ucarak_bilbo_1.mp3', 'sesler/ucarak_bilbo_2.mp3',
  'sesler/altin_1.mp3', 'sesler/altin_2.mp3', 'sesler/basla_1.mp3', 'sesler/basla_2.mp3',
  'sesler/basla_3.mp3', 'sesler/devre_1.mp3', 'sesler/devre_2.mp3', 'sesler/devre_3.mp3',
  'sesler/direk_1.mp3', 'sesler/direk_2.mp3', 'sesler/direk_3.mp3', 'sesler/giris_1.mp3',
  'sesler/giris_2.mp3', 'sesler/giris_3.mp3', 'sesler/gol_ayi_1.mp3', 'sesler/gol_ayi_2.mp3',
  'sesler/gol_ayi_3.mp3', 'sesler/gol_baba_1.mp3', 'sesler/gol_baba_2.mp3', 'sesler/gol_bilbo_1.mp3',
  'sesler/gol_bilbo_2.mp3', 'sesler/gol_biz_1.mp3', 'sesler/gol_biz_2.mp3', 'sesler/gol_feza_1.mp3',
  'sesler/gol_feza_2.mp3', 'sesler/gol_feza_3.mp3', 'sesler/gol_feza_4.mp3', 'sesler/gol_hala_1.mp3',
  'sesler/gol_hala_2.mp3', 'sesler/gol_penguen_1.mp3', 'sesler/gol_penguen_2.mp3', 'sesler/gol_penguen_3.mp3',
  'sesler/gol_piril_1.mp3', 'sesler/gol_piril_2.mp3', 'sesler/gol_piril_3.mp3', 'sesler/gol_tavsan_1.mp3',
  'sesler/gol_tavsan_2.mp3', 'sesler/gol_tavsan_3.mp3', 'sesler/gol_yildiz_1.mp3', 'sesler/gol_yildiz_2.mp3',
  'sesler/gol_yildiz_3.mp3', 'sesler/ikinci_1.mp3', 'sesler/ikinci_2.mp3', 'sesler/ikinci_3.mp3',
  'sesler/kafa_1.mp3', 'sesler/kafa_2.mp3', 'sesler/kafa_3.mp3', 'sesler/kapma_1.mp3',
  'sesler/kapma_2.mp3', 'sesler/kapma_3.mp3', 'sesler/kapma_4.mp3', 'sesler/kupa_1.mp3',
  'sesler/kupa_2.mp3', 'sesler/kupa_3.mp3', 'sesler/kurtarisR_1.mp3', 'sesler/kurtarisR_2.mp3',
  'sesler/kurtarisR_3.mp3', 'sesler/kurtaris_1.mp3', 'sesler/kurtaris_2.mp3', 'sesler/kurtaris_3.mp3',
  'sesler/kurtaris_4.mp3', 'sesler/ovgu_1.mp3', 'sesler/ovgu_2.mp3', 'sesler/ovgu_3.mp3',
  'sesler/ovgu_4.mp3', 'sesler/ovgu_5.mp3', 'sesler/ovgu_6.mp3', 'sesler/pas_1.mp3',
  'sesler/pas_2.mp3', 'sesler/pas_3.mp3', 'sesler/pas_4.mp3', 'sesler/pas_5.mp3',
  'sesler/rakip_ayi_1.mp3', 'sesler/rakip_ayi_2.mp3', 'sesler/rakip_penguen_1.mp3', 'sesler/rakip_penguen_2.mp3',
  'sesler/rakip_tavsan_1.mp3', 'sesler/rakip_tavsan_2.mp3', 'sesler/surpriz_1.mp3', 'sesler/surpriz_kelebek_1.mp3',
  'sesler/surpriz_kelebek_2.mp3', 'sesler/surpriz_ordek_1.mp3', 'sesler/surpriz_ordek_2.mp3', 'sesler/sut_1.mp3',
  'sesler/sut_2.mp3', 'sesler/sut_3.mp3', 'sesler/sut_4.mp3', 'sesler/tanitim_ayi_1.mp3',
  'sesler/tanitim_ayi_2.mp3', 'sesler/tanitim_penguen_1.mp3', 'sesler/tanitim_penguen_2.mp3', 'sesler/tanitim_tavsan_1.mp3',
  'sesler/tanitim_tavsan_2.mp3', 'sesler/tekrar_1.mp3', 'sesler/tekrar_2.mp3', 'sesler/top_baba_1.mp3',
  'sesler/top_baba_2.mp3', 'sesler/top_baba_3.mp3', 'sesler/top_bilbo_1.mp3', 'sesler/top_bilbo_2.mp3',
  'sesler/top_bilbo_3.mp3', 'sesler/top_feza_1.mp3', 'sesler/top_feza_2.mp3', 'sesler/top_feza_3.mp3',
  'sesler/top_feza_4.mp3', 'sesler/top_hala_1.mp3', 'sesler/top_hala_2.mp3', 'sesler/top_hala_3.mp3',
  'sesler/top_piril_1.mp3', 'sesler/top_piril_2.mp3', 'sesler/top_piril_3.mp3', 'sesler/yildiz_hazir_1.mp3',
  'sesler/yildiz_hazir_2.mp3', 'sesler/yildiz_hazir_3.mp3', 'sesler/yildiz_sut_1.mp3', 'sesler/yildiz_sut_2.mp3',
  'sesler/yildiz_sut_3.mp3',
  'sesler/devre_4.mp3', 'sesler/devre_5.mp3', 'sesler/gol_yildiz_4.mp3', 'sesler/gol_yildiz_5.mp3',
  'sesler/gol_yildiz_6.mp3', 'sesler/izle_1.mp3', 'sesler/izle_2.mp3', 'sesler/izle_3.mp3',
  'sesler/kurtaris_5.mp3', 'sesler/kurtaris_6.mp3', 'sesler/ogret_kap_1.mp3', 'sesler/ogret_pas_1.mp3',
  'sesler/ogret_pas_2.mp3', 'sesler/ogret_surukle_1.mp3', 'sesler/ogret_surukle_2.mp3', 'sesler/ogret_sut_1.mp3',
  'sesler/ogret_sut_2.mp3', 'sesler/tanitim_ayi_3.mp3', 'sesler/tanitim_ayi_4.mp3', 'sesler/tanitim_penguen_3.mp3',
  'sesler/tanitim_penguen_4.mp3', 'sesler/tanitim_tavsan_3.mp3', 'sesler/tanitim_tavsan_4.mp3', 'sesler/tesekkur_1.mp3',
  'sesler/tesekkur_2.mp3', 'sesler/tesekkur_3.mp3'
  /*SESLER-SON*/
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    // bir dosya eksik olsa bile diğerleri önbelleğe girsin
    return Promise.all(DOSYALAR.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    // YALNIZ bu oyunun eski önbelleklerini sil (aynı sitedeki diğer oyunlara dokunma)
    return Promise.all(ks.filter(function (k) { return k.startsWith('feza-futbol-') && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var url = new URL(r.url);
  if (url.origin !== location.origin) return;
  var sayfa = r.mode === 'navigate' || /\/(index\.html)?$/.test(url.pathname);
  if (sayfa) {
    e.respondWith(fetch(r).then(function (y) {
      var k = y.clone(); caches.open(CACHE).then(function (c) { c.put(r, k); });
      return y;
    }).catch(function () {
      return caches.match(r, { ignoreSearch: true }).then(function (m) { return m || caches.match('index.html'); });
    }));
    return;
  }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(function (m) {
    return m || fetch(r).then(function (y) {
      if (y && y.ok) { var k = y.clone(); caches.open(CACHE).then(function (c) { c.put(r, k); }); }
      return y;
    });
  }));
});
