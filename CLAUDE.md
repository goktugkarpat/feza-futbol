# Feza Futbol (`feza-futbol`) — ortak sözleşme

5 yaşındaki Feza için **özgün, üç boyutlu, çizgi film tarzında küçük saha futbol oyunu**. `../CLAUDE.md` (bütün Feza oyunlarının kuralları:
PWA + internetsiz, dokunmatik, Türkçe kadın anlatıcı `tr-TR-EmelNeural`, `file://` ile çalışır, `?sessiz`, GitHub'a yalnız ebeveyn "gönder" deyince)
BAĞLAYICIDIR. Feza OKUMA BİLMİYOR: ekranda okumayı gerektiren yazı yok (yalnız başlıkta oyunun adı; skor rakamla).

## Ebeveynin istekleri (kelimesi kelimesine özü)
- "Harika kaliteli bir oyun bekliyorum; oynanması 5 yaşına uygun ve SÜPER EĞLENCELİ olmalı."
- "Oynanış, görünüş, animasyon, grafik stili Gün Futbol'dan ÇOK DAHA İYİ olmalı. Gün Futbol'u direkt kopyalama; ÖZGÜN ve eğlenceli olmalı."
- Seçimleri: Feza'nın KENDİ takımı (gerçek kulüp yok); KÜÇÜK SAHA, AZ OYUNCU.
- Genel kural (hafıza): "sade ve okunur" — Feza, top, kale ve takım arkadaşları her an net; aynı anda en çok 1 büyük efekt; efekt kısa ve tek anlamlı;
  ne karmakarışık ne basit: güzel, net, keyifli. Övgü ("Aferin") ara sıra ve çeşitli.

## Oyunun özü (tasarım — bağlayıcı)
- **Takım "Feza'nın Yıldızları"** (turuncu-lacivert forma, göğüste yıldız): **Feza** (#5, kaptan, oyuncunun asıl karakteri), **Pırıl** (bebek ejderha;
  kısa süzülerek kafa vuruşu/havadan top alır), **Bilbo** (Labrador, **kaleci**: kuyruğunu sallar, topa atlar), **Baba** (defans, iri, güvenli pas), **Hala** (orta saha).
  Modeller `../feza-kayip-isiklar/src/04_feza.js`, `04_bilbo.js`, `04_piril.js`/`04_ejderha.js`, `04_baba.js`, `04_hala.js` içindeki ONAYLI 3B modellerden
  uyarlanır (Feza'nın görünüşü ebeveynce onaylı; elle yeni Feza çizme). Formalar bu modellerin üstüne giydirilir.
- **Rakipler (sevimli hayvan takımları, giriş ekranında resimle seçilir):** **Ayıcıklar** (pelüş ayılar, kahverengi-krem), **Penguenler** (siyah-beyaz,
  paytak koşu, karda kayar gibi), **Tavşanlar** (pembe-beyaz, zıplayarak koşar). 5'er oyuncu (biri kaleci). Hiçbiri korkutucu değil; gol yiyince
  komik üzülür, gol atınca sevimli sevinir.
- **Saha:** 5'e 5, ~32 × 20 m küçük saha; büyük, okunur kaleler (ağ sallanır). Her rakibin kendi sahası/teması (ayıcıklar: orman kenarı çimen;
  penguenler: karlı saha kenarı; tavşanlar: havuç tarlası kenarı) ama SAHA SADE: çizgiler net, çim soluk ve sakin, dekor kenarda/arkada.
  Kenarda sevimli seyirciler (ailemiz, hayvanlar) — kalabalık değil, birkaç sevimli figür + bayraklar.
- **Maç dengesi:** Ayıcıklar alıştırmadır. Rakip en fazla eşitler, altın golü Feza atar. Penguenler varsayılan normal rakip, Tavşanlar zor rakiptir. Bu iki maçta her iki takım da öne geçebilir ve kazanabilir. İki devrenin sonunda beraberlik varsa ilk golü atan kazanır. Her devre iki dakika sürer.
- **Kontrol (5 yaşına uygun, dokunmatik):** ekranın sol yarısında parmağı sürükle → Feza (ya da topa en yakın takım arkadaşı) o yöne koşar. Sağda iki büyük düğme:
  **PAS** (topa yakın arkadaşa otomatik, yumuşak ve hep doğru; top rakipteyse aynı düğme topu kapar — faul yok) ve **ŞUT** (basınca otomatik
  kaleye nişan; uzun basınca güçlenir). Top yakındaysa koşan oyuncu kendiliğinden topa sahip olur (yapışkan top; topu kaybetmek zor).
  **Yıldız Şutu:** oynadıkça (pas, top kapma, şut) dolan yıldız göstergesi dolunca ŞUT düğmesi parlar → sinematik, kısa, eğlenceli süper şut (Pırıl'ın
  ateş nefesiyle değil, yıldız izli). Alıştırmada çok etkilidir; diğer iki seviyede kaleci kurtarabilir. Klavye yedek: WASD/oklar, X/Z pas, Boşluk/C şut, P mola.
  Öğrenme desteği en güçlü Ayıcıklarda. Penguen ve Tavşan maçlarında açık pas yolu ve iyi şut açısı avantaj sağlar.
- **Eğlence anları (özgün, kısa, okunur):** gol → kamera kısa yakın plan, Feza'nın sevinç dansı + takımın koşup sarılması, konfeti tek patlama, anlatıcı;
  Bilbo kurtarışı → kuyruk sallama + havlama; Pırıl kafa vuruşu (süzülüş); top direkten dönünce komik "boing"; rakip kalecisi yanlış yöne atlar;
  maç sonu kupa töreni (Feza kupayı kaldırır, takım zıplar). Ara sıra (maç başına 1–2 kez) sahaya sürpriz: kelebek/ördek yürür gibi zararsız şirinlik.
- **Anlatıcı:** doğal kadın Türkçe ses (EmelNeural), kısa, sevecen cümleler; isimleri söyler ("Feza topu aldı!", "Bilbo kurtardı!", "Goool! Harika şut Feza!").
  "Aa", "Oo" gibi kısaltma sanılabilecek ünlemler YOK ("Vay", "Bak bak" kullan). İngilizce kelime yok.

## Teknik
- Three.js r170 klasik betik (`vendor/three.js`, global `THREE`); ES module YOK; `index.html`'e çift tıkla (`file://`) çalışır → resim/ses dosyaları
  `fetch` ile değil `<img>`/`<audio>`/kodla yüklenir; 3B modeller kodla kurulur (GLB yok).
- Mantıksal ekran: iPad yatay (1194×834 ve 1366×1024) ana hedef; bilgisayarda da çalışır. Hedef: M1 iPad'de 60 kare/sn. Gölge haritası en çok 1 (ana ışık,
  1024), ışık en çok 3; kare başına yeni nesne yok; çizim çağrısı ≤ ~150.
- Birimler: metre; dünya: x = saha boyu (Feza'nın takımı -x'ten +x'e hücum eder, rakip kale +x ucunda), z = en, y = yukarı. Top yarıçapı 0,22 m (çizgi
  film için biraz iri). Feza boyu ~1,15 m.
- Dosyalar ve SAHİPLERİ (bir dosyanın TEK sahibi var; başkasınınkine DOKUNMA; ortak alan ihtiyacı → `istek/<SEN>_<SAHİP>.md`):

| Dosya | İçerik | Global | Sahip |
|---|---|---|---|
| `index.html`, `src/cekirdek.js` | renderer, sahne, kamera (yayın kamerası: hafif yüksek, topu yumuşak izler; gol/kupa yakın planları için `KAMERA.odak(...)`), ana döngü (sabit adım 1/60 + çizim), zaman (`ZAMAN.dt`, ağır çekim `ZAMAN.yavas(k,sn)`), girdi (dokunmatik joystick + düğmeler + klavye → `GIRDI`), olay yolu `OLAY.on/emit`, test kancaları `FUTBOL.bilgi()`, `FUTBOL.adim(sn)`, URL bayrakları `?sessiz ?atla ?oto ?hiz=N ?rakip=ayi|penguen|tavsan ?sure=N` | `FUTBOL`, `OLAY`, `GIRDI`, `KAMERA`, `ZAMAN`, `SAHNE` | CEKIRDEK |
| `src/saha.js` | stadyum, çim, çizgiler, kaleler + AĞ (topa göre sallanır: `SAHA.agSalla(kale, nokta, guc)`), kenar dekoru, seyirciler, gökyüzü, ışık, 3 rakip teması | `SAHA` | SAHA |
| `src/karakterler.js` | Feza, Pırıl, Bilbo, Baba, Hala + 3 hayvan takımı modelleri ve PROSEDÜREL animasyonlar: `dur, kos, dripling, pas, sut, kafa, kaleci_bekle, kaleci_atla(yon), sevin, uzul, dans, kupa, zipla`; `KARAKTER.olustur(tip, takim) → k` (`k.grup` THREE.Group, `k.anim(ad, {hiz, yon})`, `k.guncelle(dt, hizVektor)`, `k.bakis(aci)`) | `KARAKTER` | KARAKTER |
| `src/oyun.js` | maç: top fiziği (yuvarlanma, sekme, falso, direk), oyuncu ve takım yapay zekâsı (5'e 5, mevki tutma, pas açıları, kaleci), kontrol geçişi, PAS/ŞUT/top kapma, Yıldız Şutu, rakibe göre maç dengesi, akış (başlama vuruşu, gol, devre, Altın Gol, maç sonu), olaylar | `OYUN` | OYUN |
| `src/arayuz.js`, `style.css` | giriş ekranı (oyunun adı + rakip seçimi büyük resimli kartlarla + BAŞLA ▶), HUD (skor: takım armaları + rakam, süre: dolan/azalan daire, yıldız göstergesi), PAS/ŞUT düğmeleri (görsel; dokunma `GIRDI`'ye bağlı), mola, devre arası, maç sonu/kupa ekranı, ses düğmesi | `ARAYUZ` | ARAYUZ |
| `src/efekt.js` | gol konfetisi, Yıldız Şutu izi, şut darbe halkası, çim tozu/ot parçaları, top gölgesi ve hız izi, kutlama ışıltısı (az, kısa), kar/havuç/yaprak gibi tema parçacıkları (çok az) | `EFEKT` | EFEKT |
| `src/ses.js`, `gen_voice.py`, `sesler/*.mp3` | anlatıcı (EmelNeural, sessizlik kırpılı mp3), düdük, top vuruşu, ağ sesi, direk "boing", tezahürat (sevimli, çocuk ve hayvan sesleri), müzik (neşeli, kodla), Bilbo havlaması, Pırıl sesi; `?sessiz` iken hiç ses yok | `SES` | SES |
| `manifest.webmanifest`, `sw.js` (önek `feza-futbol-`; eski önbellekleri yalnız kendi önekiyle sil), `icons/icon-{180,192,512}.png`, `yayinla.command`, `README.md`, `ekran/*.jpg` | PWA, simgeler, yayın, tanıtım | CEKIRDEK (README sonda) |

- `index.html` yükleme sırası: `vendor/three.js` → `src/cekirdek.js` → `src/saha.js` → `src/karakterler.js` → `src/efekt.js` → `src/ses.js` → `src/oyun.js` → `src/arayuz.js` → (son satır) `FUTBOL.basla()`.
  Her modül `FUTBOL.sistem(ad, {baslat(), guncelle(dt), sifirla()})` ile kaydolur. Bir dosya eksik/bozuksa diğerleri çalışmaya devam etsin (try/catch, `FUTBOL.bilgi().hatalar`).
- **Olaylar** (`OLAY.emit(ad, veri)`; ses/efekt/arayüz YALNIZ bunları dinler, oyun.js efekt/ses çağırmaz):
  `durum(d)` d ∈ baslik|tanitim|oyun|gol|devre|mola|altin|bitti · `vurus({kim, tur:'pas'|'sut'|'yildiz'|'kafa'|'degaj', guc, x,y,z})` · `topAl({kim})` · `topKap({kim, kimden})` ·
  `gol({takim:'biz'|'onlar', kim, skor:[a,b], yildiz})` · `kurtaris({kaleci, takim})` · `direk({x,y,z})` · `ag({kale, x,y,z, guc})` · `sekme({x,y,z,guc})` · `duduk({tur:'basla'|'devre'|'bitis'})` ·
  `yildizDoldu()` · `yildizSutu({kim})` · `sure({kalan, devre})` (saniyede 1) · `surpriz({tur})` · `kupa({kazanan, kim, skor, rakip})`.
- Karakter kimlikleri (`kim`): `feza, piril, bilbo, baba, hala`; rakipler `r1..r5` (`r5` kaleci).

## Çalışma kuralları
- Dosyalarını yalnız Edit ile küçük hedefli değiştir (ilk yazım hariç); başkasının dosyasını baştan yazma; Python/sed ile toplu değiştirme yok.
- Test: `araclar/srv.py` (`python3 araclar/srv.py <port> "<oyun klasörü>" &`) + `araclar/br.py` (`from br import Br; b=Br(port,1194,834)`; EKRAN KARTIYLA çizer,
  gerçek kare hızı ölçülebilir). URL'de HER ZAMAN `?sessiz`. Aynı sunucuya aynı anda tek tarayıcı. `node` yok → sözdizimi tarayıcıda `new Function(kaynak)`.
  Chrome'u kısa aç, hemen kapat. Görüntülere KENDİN bak.
- Çalışma klasörü: `<FF>` = /private/tmp/claude-501/-Users-goktugkarpat-Library-CloudStorage-Dropbox-Game-Development/6a76d4aa-ea53-43f5-b361-140c6c3f5633/scratchpad/ff
  (`ilerleme/`, `ss/`, `rapor/`, `istek/`). Geçici dosyaları oyun klasörüne koyma.
- İlerleme: 3 dk'da bir `<FF>/ilerleme/<AJAN>.txt` dosyasına TEK satır EKLE: `yüzde | kalan dk | sade Türkçe, teknik terimsiz not` (saat için `date`).
  İlk ekran görüntüsü 15 dk içinde `<FF>/ss/<AJAN>_<ad>.png`.
- Takvim: başlangıç 21:15 · ilk sürüm 22:05 (tamam) · **2. tur (ebeveyn: "23:30'a kadar her şeyi iyileştirmek için durmadan çalış"): bitiş 23:25 KESİN** (23:15'ten sonra riskli işe başlama; son 10 dk yalnız doğrulama).
- Bitiş: sözdizimi temiz; `index.html?sessiz&atla&oto&hiz=4` üç rakiple de baştan maç sonuna, `FUTBOL.bilgi().hatalar` boş; 60 kare/sn; kısa Türkçe rapor
  (`<FF>/rapor/<AJAN>.md`: yapılan, ölçüm, görüntüler, GÖRÜLMEYENLER dürüstçe). Commit/push YOK (koordinatör yapar, ebeveyn "gönder" deyince).
