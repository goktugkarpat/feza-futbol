# Feza Futbol ⚽⭐

5 yaşındaki Feza için yapılmış, boyalı çizgi film tarzında üç boyutlu küçük saha futbolu. Feza kendi takımı **Feza'nın Yıldızları** ile
(turuncu-lacivert forma, göğüste yıldız) sevimli hayvan takımlarına karşı oynar. Feza okuma bilmediği için her şey
resimlerle, simgelerle ve anlatıcının sesiyle anlatılır.

**Oyna:** https://goktugkarpat.github.io/feza-futbol/

![Giriş ekranı](ekran/giris.jpg)

## Takım

- **Feza** (5 numara, kaptan) — oyuncunun asıl karakteri.
- **Pırıl** — bebek ejderha; kısa süzülüp kafa vuruşu yapar.
- **Bilbo** — Labrador, kaleci; topa atlar, kurtarınca kuyruğunu sallayıp havlar.
- **Baba** — defans; iri ve güvenli pas verir.
- **Hala** — orta saha.

## Rakipler

Giriş ekranında üç yuvarlak resimden biri seçilir; arkadaki saha ve ısınan takım hemen değişir. Her takımın kendi sahası, huyu ve maçta bir sürprizi vardır:

1. **Ayıcıklar** — ormanda oynar; ağır ve yaylanarak koşar. Sürpriz: reçel küpü devrilir, reçelin üstünden geçen yavaşlar.
2. **Penguenler** — karda oynar; paytak koşar, topa göbek üstü kayar. Sürpriz: dev kartopu sahadan yuvarlanıp geçer.
3. **Tavşanlar** — çiçekli bahçede oynar; zıplaya zıplaya koşar. Sürpriz: yerden dev havuç çıkar, topu sektirir.

| | |
|---|---|
| ![Maç](ekran/mac.jpg) | ![Gol](ekran/gol.jpg) |

## Nasıl açılır

- **İnternette:** https://goktugkarpat.github.io/feza-futbol/
- **iPad'de uygulama gibi (önerilen):**
  1. iPad'de **Safari**'yi aç ve yukarıdaki adrese git.
  2. **Paylaş** düğmesine dokun (kutudan yukarı çıkan ok).
  3. Listeden **Ana Ekrana Ekle**'yi seç, sonra **Ekle**'ye dokun.
  4. Ana ekrandaki simgeye dokununca oyun tam ekran, uygulama gibi açılır.
  5. İlk açılışta internet gerekir; dosyalar indikten sonra **internetsiz de çalışır**.
- **Bilgisayarda:** klasördeki `index.html` dosyasına çift tıkla. Kurulum gerekmez.
- **Sessiz açma:** adresin sonuna `?sessiz` ekle.
- **Yeni sürüm gelince:** internet varken oyunu kapatıp yeniden aç; kendiliğinden güncellenir.
- **Android tablette:** adresi Chrome'da aç, sağ üstteki üç nokta › **Ana ekrana ekle**.
- Tableti **yatay** tut; ses için tabletin sessiz düğmesinin kapalı olduğundan emin ol.

## Nasıl oynanır

1. Rakibini seç, sonra ortadaki **top biçimli ▶** düğmesine bas. Feza'ya dokununca sevinç hareketi yapar.
2. Ekranın **sol yarısında** parmağını sürükle: Feza o yöne koşar. Top yakındaysa kendiliğinden alır.
3. Sağda iki büyük düğme vardır:
   - **Pas** — top en uygun arkadaşa gider. Top rakipteyken düğme mıknatısa döner ve topu kapar.
   - **Şut** — dokununca iyi, basılı tutup bırakınca güçlü şut çeker.
4. Düğme yerine **kaleye dokunmak şut, bir arkadaşa dokunmak pas** sayılır.
5. Rakip topa gelirken bunu belli eder. O sırada yön değiştiren ya da pas veren çocuk **çalım** atar, rakip komik biçimde oturur.
6. Oynadıkça şut düğmesinin çevresindeki halka dolar. Dolunca düğme altın yıldız olur: sıradaki şut **Yıldız Şutu**'dur.

Kanattan gelen ortalara kafa ve **uçan kafa** vurulur, kaleciler köşeye uçar. Gol olunca Feza yakından görünür:
**ekrana her dokunuşta başka bir dans yapar**, arkadaşları onu taklit eder. Bazı goller ağır çekimle bir kez daha gösterilir; dokununca geçilir.

| | |
|---|---|
| ![Uçan kafa](ekran/ucankafa.jpg) | ![Gol tekrarı](ekran/tekrar.jpg) |

Maç iki dakikalık iki devredir. Berabere biterse **Altın Gol** oynanır. Kazanılan kupa giriş ekranındaki rafa konur ve yeni bir top
(çilek, kartopu, havuç, gökkuşağı) açılır; kupalar yeniden kazandıkça yıldızlanır. Kaybedince de eli boş dönülmez.

![Kupa töreni](ekran/kupa.jpg)

Klavyede ok tuşları / WASD (koşu), X ya da Z (pas), Boşluk ya da C (şut), P (mola) de çalışır.

## Ebeveyn için notlar

- **Zorluk kendini ayarlar:** kolay kazanılan maçlar ve yıldızlanan kupalar rakibi güçlendirir, üst üste kayıplar yumuşatır. İlk maçın başında kısa bir alışma payı vardır.
- Ekranda okumayı gerektiren yazı yoktur (yalnız oyunun adı ve rakamlar). Doğal Türkçe kadın sesi kısa cümlelerle eşlik eder; bütün sesler `ses_dinle.html` sayfasından dinlenebilir.
- Oyunda arı, petek, böcek yok; kelebek olur (Feza sevmiyor).
- Oyun kişisel veri toplamaz. Kupalar yalnız oynanan cihazda saklanır.
- iPad zorlanırsa çizim çözünürlüğü kendiliğinden biraz düşer.
- **GitHub'a göndermek:** klasördeki `yayinla.command` dosyasına çift tıkla.

## Yapım

Bu oyun, Feza'nın babası **Göktuğ Karpat** (@goktugkarpat) ile yapay zekâ yardımcıları **Claude Code** (Anthropic) ve **Codex** (OpenAI) birlikte çalışarak yapılmıştır.
Fikirler ve kararlar ailenindir; kod, 3B modeller, saha ve seslendirme düzenlemeleri bu yardımcılarla birlikte yazılmıştır.
Feza, Pırıl, Bilbo ve hayvan karakterlerinin boyalı modelleri ailenin *Pırıl'ın Uçuş Okulu* oyunundan uyarlanmış, Baba ve Hala aynı dilde yeniden yapılmıştır.
GitHub'daki kayıtlarda bu yardımcılar ortak yazar olarak görünür: [Claude](https://github.com/claude) ve [Codex](https://github.com/codex).
Oyun yalnızca Feza için, kâr amacı olmadan yapılmış bir aile projesidir.
