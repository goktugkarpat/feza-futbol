# Feza Futbol (`feza-futbol`)

5 yaşındaki Feza için boyalı çizgi film tarzında 5'e 5 küçük saha futbolu. Bütün Feza oyunlarının ortak kuralları (üst klasör) BAĞLAYICIDIR.
Feza OKUMA BİLMİYOR: ekranda yazı yok (yalnız oyunun adı ve rakamlar).

## Ebeveynin istekleri (kelimesi kelimesine özü)
- "Harika kaliteli bir oyun bekliyorum; oynanması 5 yaşına uygun ve SÜPER EĞLENCELİ olmalı."
- "Oynanış, görünüş, animasyon, grafik stili Gün Futbol'dan ÇOK DAHA İYİ olmalı. Gün Futbol'u direkt kopyalama; ÖZGÜN ve eğlenceli olmalı."
- Seçimleri: Feza'nın KENDİ takımı (gerçek kulüp yok); KÜÇÜK SAHA, AZ OYUNCU.
- Genel kural (hafıza): "sade ve okunur" — Feza, top, kale ve takım arkadaşları her an net; aynı anda en çok 1 büyük efekt; efekt kısa ve tek anlamlı;
  ne karmakarışık ne basit: güzel, net, keyifli. Övgü ("Aferin") ara sıra ve çeşitli.
- Baba'nın saçı seyrek ve kısa, sakalı gürdür (25 Aralık 2026).
- "İlk maçların zorluğunu bile birazcık artır; o kadar kolay olmasın. Hızlı sıkılıyor, bırakıyor, bir daha girmiyor." (25 Aralık 2026)
- Feza arı, petek, kovan, bal ve böcek sevmiyor: oyunda arı, petek, böcek yok; kelebek olur (26 Aralık 2026). Kayıttaki `bal` top adı çilek topudur, eski kayıtlar için değişmedi.
- Futbol; Piyano, Dinozor ve Meyve oyunlarının kalitesinde olmalı: grafik, karakter, animasyon, giriş ekranı ve en çok eğlence (25 Aralık 2026).

## Değişmeyenler
- Feza'nın Yıldızları (turuncu-lacivert): Feza 5, Pırıl 7, Hala 8, Baba 4, Bilbo 1 (kaleci). Rakipler: ayı→orman, penguen→kar, tavşan→bahçe. 2×120 sn, beraberlikte altın gol.
- Feza'nın yüzü ve saçı ebeveynce onaylıdır; değiştirme. Rakipler sevimli; ağlama ve korkutma yok.
- Aynı anda tek büyük efekt; gol yakın planında Feza'nın yüzü örtülmez. Zemin en sakin, karakter en doygun.
- Topa aynı anda 1 rakip ve 1 bizden oyuncu gider. Rakip kapmadan önce belli eder.
- Üst 36 px ve alt 64 px'te dokunulacak şey olmaz (`MV.guvenli`, `&serit` gösterir).

## Dosyalar (`src/`, klasik betik; sıra `yukle.js`'te)
- **Motor:** `cekirdek.js` (MV araçları, `FUTBOL.sistem`, döngü, açılış, yenileme), `goruntu.js` (`MV.boya` + `MV.kontur`; tek malzeme dili, ışık/gölge haritası yok), `hiz.js` (iPad sadeleştirme araçları), `girdi.js`.
- **Karakter:** `iskelet.js` (`KARAKTER.olustur`, kanal ve iki kemikli çözüm), `forma.js`, `kar_*.js` (tarifler; modeller `model/*.js`), `hareket_*.js` (`HAREKET.ekle`).
- **Maç:** `oyun.js` (`MAC`, akış), `top.js`, `zeka.js` (denge `ZEKA.KURAL`, zorluk), `kaleci.js`. Ölçüler `SAHA.olcu`.
- **Görünüş:** `saha.js`, `seyirci.js`, `yer_*.js` (`YER.tanim`), `efekt.js`, `kamera.js`, `tekrar.js`. **Arayüz:** `giris.js`+`giris.css` (`KAYIT`), `arayuz.js`+`style.css`, `ikon.js`. **Ses:** `ses.js`, `sesler/*.js`, `gen_voice.py`, `sesler/uretim/`.
- **Kamera sakin (ebeveyn, 25 Aralık 2026: "kamera çok dönüyor, daha statik olsun"):** maçta açı hiç dönmez, yandan bakar; yalnız yavaşça kayar, küçük hareketlerde kıpırdamaz. Kaleyi göstermek için bile döndürme. Gol tekrarı tek açıdan, kesmesiz.
- Sistemler birbirini çağırmaz, olay dinler (`OLAY.on/emit`; efekt ve ses yalnız olaydan çalışır).
- `guncelle(dt)`: dt ≤ 1/60, ağır çekimde küçülür; hep verilen dt'yi kullan. Molada ve vuruş donmasında çağrılmaz; `herKare(dt)` hep çalışır.
- Eksen: metre, +x hücum yönümüz, +z ekrana doğru. Modelde +z ileri, +x karakterin solu.
- Eksik/bozuk dosya oyunu durdurmaz: `FUTBOL.bilgi().hatalar` ve `.eksik`.

## Yayın ve internetsiz çalışma
- Dosya değişince `python tools/sw_uret.py` (`yayinla.command` kendisi çalıştırır): `sw.js` listesini ve `index.html`'deki `MV_SURUM` damgasını yazar. `sw.js` elle değiştirilmez.
- Sayfa dosyaları `?s=damga` ile ister; sonradan betik yükleyen kod `MV.betik` / `MV.yol` kullanır. Böylece eski ve yeni dosyalar karışmaz. `index.html` ayrıca v15 ve öncesinin aynı adlı eski dosyalarını önbellekten siler.
- Yeni sürüm sorusu oyun döngüsünden ÖNCE sorulur: ekran kartı sınırsız çizerken tarayıcı bunu ~60 sn erteliyor. Görünmez tarayıcıda denerken kareyi 60 ile sınırla, yoksa yanlış "inmedi" sonucu çıkar.
- Yeni içerik sahneye **görünmez** eklenir, `MV.isitParca` ile ısıtılır, sonra gösterilir (yoksa ~300 ms donma).

## Deneme
- Her zaman `?sessiz` (kayıt da yazılmaz). Bayraklar: `atla oto oto=cocuk hiz=N rakip=ayi|penguen|tavsan sure=N tohum=N ustalik=-1..1 pc ipad serit acilis denetle sw0`.
- Elle sürme: `FUTBOL.adim(sn)`, `FUTBOL.ciz()`, `FUTBOL.bilgi()`. Ekran kartıyla, görünmez, tek tarayıcı.
- Bütçe (maç kadrajı): `&ipad` ≤330 bin üçgen / 110 çizim, `&pc` ≤650 bin / 170; doku ≤90 MB. Kısıntı yalnız iPad ayarında. Ölçülen en çok (25 Aralık 2026): iPad ayarı 284 bin, maçta 93, devre arasında 115 çizim; bilgisayar 467 bin / 128; doku 72 MB. Gerçek iPad'de ölçülmedi.
