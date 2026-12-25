#!/usr/bin/env python3
"""sw.js'yi yeniden yazar: oyunun bütün dosyalarının listesi + içerikten hesaplanan sürüm.
Çalıştır (oyun klasöründe ya da herhangi bir yerden):  python3 tools/sw_uret.py
Aynı sürüm damgası index.html'deki MV_SURUM'a da yazılır: sayfa dosyaları ?s=damga ile ister, sw.js başka sürümün dosyasını önbellekten vermez.
Bir dosya eklenince/değişince yeniden çalıştırın; sürüm değişince iPad'deki internetsiz kopya kendini yeniler."""
import hashlib
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PREFIX = "feza-futbol-"  # eski sürümle aynı önek: eski önbellek (…-v15) kendiliğinden silinir
KLASORLER = ["src", "lib", "model", "sesler", "icons", "resim"]
UZANTI = {".js", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".mp3", ".json", ".css", ".txt", ".m4a", ".ogg", ".wav", ".ktx2", ".bin", ".glb"}
KOK = ["index.html", "style.css", "giris.css", "manifest.webmanifest"]


def dosyalar():
    out = [f for f in KOK if os.path.exists(os.path.join(ROOT, f))]
    for k in KLASORLER:
        d = os.path.join(ROOT, k)
        if not os.path.isdir(d):
            continue
        for kok, alt, adlar in os.walk(d):
            alt[:] = [x for x in alt if x not in ("uretim", "__pycache__") and not x.startswith(".")]  # üretim malzemesi oyuna gerekmez
            for a in sorted(adlar):
                if a.startswith(".") or os.path.splitext(a)[1].lower() not in UZANTI:
                    continue
                out.append(os.path.relpath(os.path.join(kok, a), ROOT).replace(os.sep, "/"))
    return sorted(set(out), key=lambda x: (x not in KOK, x))


SABLON = r"""/* Feza Futbol — internetsiz çalışma (service worker). tools/sw_uret.py yazar; elle değiştirme.
   index.html önce ağdan (güncel kalsın), diğer dosyalar önce önbellekten.
   Eski önbellekleri silerken YALNIZ 'feza-futbol-' ile başlayanları siler (aynı sitedeki diğer oyunlara dokunmaz). */
'use strict';
const PREFIX = '__PREFIX__';
const SURUM = '__SURUM__';
const CACHE = PREFIX + 'v' + SURUM;
const DOSYALAR = [
__LISTE__
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    var eksik = 0;
    // altışar altışar indir (oyunun kendi dosyaları beklemesin), inmeyeni iki kez daha dene
    var sira = DOSYALAR.slice(), al = function (u, n) { return c.add(new Request(u, { cache: 'reload' })).catch(function () { if (n < 2) return new Promise(function (t) { setTimeout(t, 800 * (n + 1)); }).then(function () { return al(u, n + 1); }); eksik++; }); };
    var kol = function () { return sira.length ? al(sira.shift(), 0).then(kol) : null; };
    return Promise.all([kol(), kol(), kol(), kol(), kol(), kol()]).then(function () {
      if (!eksik) return;
      // Yarım inen güncelleme eskiyle karışmasın: çalışan eski sürüm varsa o kalsın, sonraki açılışta yeniden denensin. İlk kurulumda eksikler oynarken tamamlanır.
      if (self.registration.active) return caches.delete(CACHE).then(function () { throw new Error(eksik + ' dosya inmedi'); });
    });
  }));
});
// Yeni sürüm, sayfa bütün dosyalarını yükleyip haber verince etkinleşir (yükleme ortasında sürüm değişmesin).
self.addEventListener('message', function (e) { if (e.data === 'gec') self.skipWaiting(); });

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.startsWith(PREFIX) && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function sayfaMi(req) {
  if (req.mode === 'navigate') return true;
  var p = new URL(req.url).pathname;
  return /\/$/.test(p) || /\/index\.html$/.test(p);
}

/* Safari ses dosyalarını parça parça (Range) ister; önbellekteki tam dosyadan o parçayı ver */
function parca(req, r) {
  var a = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!a || r.status !== 200) return r;
  return r.arrayBuffer().then(function (b) {
    var n = b.byteLength, i = +a[1], j = a[2] ? Math.min(+a[2], n - 1) : n - 1;
    if (i >= n) return new Response('', { status: 416, headers: { 'Content-Range': 'bytes */' + n } });
    return new Response(b.slice(i, j + 1), { status: 206, headers: { 'Content-Type': r.headers.get('Content-Type') || '', 'Content-Range': 'bytes ' + i + '-' + j + '/' + n, 'Content-Length': String(j - i + 1), 'Accept-Ranges': 'bytes' } });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (sayfaMi(req)) {
    // index.html: önce ağ; ağ yoksa, hata verirse ya da 3 saniyede yanıt gelmezse (zayıf internet) önbellek
    var eldeki = function () { return caches.open(CACHE).then(function (c) { return c.match('index.html').then(function (r) { return r || c.match('./'); }); }); };
    var ag = fetch(req);
    e.respondWith(Promise.race([ag, new Promise(function (_, yok) { setTimeout(yok, 3000); })]).then(function (r) { return r.ok ? r : eldeki().then(function (k) { return k || r; }); })
      .catch(function () { return eldeki().then(function (k) { return k || ag; }); }));
    return;
  }
  // Sayfa bu sürümden yeni (ya da eski) ise dosyası buradan verilmez: önce ağ, internet yoksa eldeki. Eski ve yeni dosyalar böyle karışmaz.
  var s = new URL(req.url).searchParams.get('s');
  if (s && s !== SURUM) { e.respondWith(fetch(req).catch(function () { return caches.open(CACHE).then(function (c) { return c.match(req, { ignoreSearch: true }); }); }).then(function (r) { return r || Response.error(); })); return; }
  // diğerleri: önce önbellek, yoksa ağ (ve önbelleğe koy)
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return parca(req, hit);
      return fetch(req).then(function (r) {
        if (r && r.status === 200 && r.type === 'basic') c.put(req.url.split('?')[0], r.clone());
        return r;
      });
    });
  }));
});
"""


DAMGA = re.compile(r"window\.MV_SURUM = '[^']*'")


def main():
    liste = dosyalar()
    yol = os.path.join(ROOT, "index.html")
    with open(yol, encoding="utf-8", newline="") as fp:
        sayfa = fp.read()
    if not DAMGA.search(sayfa):
        sys.exit("index.html içinde MV_SURUM satırı yok")
    bos = DAMGA.sub("window.MV_SURUM = ''", sayfa)  # damganın kendisi özete girmez: aynı içerik hep aynı sürüm
    h = hashlib.sha256()
    for f in liste:
        h.update(f.encode())
        if f == "index.html":
            h.update(bos.encode())
            continue
        with open(os.path.join(ROOT, f), "rb") as fp:
            h.update(hashlib.sha256(fp.read()).digest())
    surum = h.hexdigest()[:10]
    yeni = DAMGA.sub(f"window.MV_SURUM = '{surum}'", sayfa)
    if yeni != sayfa:
        with open(yol, "w", encoding="utf-8", newline="") as fp:
            fp.write(yeni)
    satirlar = ",\n".join(["  './'"] + [f"  '{f}'" for f in liste])
    metin = SABLON.replace("__PREFIX__", PREFIX).replace("__SURUM__", surum).replace("__LISTE__", satirlar)
    with open(os.path.join(ROOT, "sw.js"), "w", encoding="utf-8", newline="\n") as f:
        f.write(metin)
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    print(f"sw.js yazıldı: {len(liste)} dosya, önbellek {PREFIX}v{surum}")
    # sayfanın istediği her dosya gerçekten var mı ve listede mi?
    with open(os.path.join(ROOT, "src/yukle.js"), encoding="utf-8") as fp:
        adlar = " ".join(re.findall(r"'([a-z_ ]{12,})'", fp.read())).split()
    istenen = {f"src/{a}.js" for a in adlar} | set(re.findall(r"[\"']((?:src|lib|icons)/[\w./-]+\.\w+|[a-z]+\.css|manifest\.webmanifest)[\"']", sayfa))
    eksik = sorted(istenen - set(liste))
    if eksik:
        print("EKSİK DOSYA (oyun bunları istiyor ama klasörde yok): " + ", ".join(eksik))
        sys.exit(1)


if __name__ == "__main__":
    main()
