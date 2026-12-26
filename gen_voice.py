#!/usr/bin/env python3
"""Feza Futbol – anlatıcı sözlerini kaydeder → sesler/anlatici.js (mp3, base64; file:// altında da çalışır).

YÖNTEM: bilgisayarda çalışan açık model; hiçbir metin internete gitmez. Ses, Dinozor Vadisi, Meyve Şöleni ve Pırıl'ın Uçuş Okulu'ndaki anlatıcının AYNISIDIR.
  Model : openbmb/VoxCPM2 (Apache-2.0)
  Ses   : sesler/.anlatici_ornek.flac — gerçek kimseye ait değil; modele yazılı tarifle ("sıcak, doğal, genç kadın sesi") ürettirildi.
  Seçim : her söz en çok DENEME kez üretilir; Whisper geri yazar, harfi harfine tutmayan elenir; kalanlardan doğallık puanı (DistillMOS),
          hızı ve perdesi en iyi olan alınır. Hiçbiri tutmazsa söz KAYDEDİLMEZ, uyarı çıkar.
  Son   : baş/son sessizliği kırpılır, -17 LUFS, tepe en çok -1,5 dB, 24 kHz mono 48k mp3.

Çalıştır:  python gen_voice.py                    yalnız yeni/değişen sözler
           python gen_voice.py --liste            listele (YENİ = henüz kaydedilmemiş)
           python gen_voice.py --yalniz=sut1,kupa2   bunları yeniden kaydet
           python gen_voice.py --denetle          paketteki SON kayıtları ölç ve Whisper ile yeniden yazdır
Modeller ve Python ortamı (yalnız okunur): DINO_SES ortam değişkeni, yoksa <kullanıcı>/dino-atolye/ses_tts (kurulumu Dinozor Vadisi/gen_voice.py başında).
Denemelerin yazıldığı yer: FUTBOL_SES, yoksa <kullanıcı>/futbol-atolye/gecici/ses/ham
Kural: "Aa", "Oo" gibi kısaltmaya benzeyen sözcük, İngilizce sözcük, üzen ya da azarlayan söz yok. Anahtarların sonundaki sayı: aynı anın çeşitleri."""
import base64, json, os, re, subprocess, sys
sys.dont_write_bytecode = True
try: sys.stdout.reconfigure(encoding="utf-8")
except Exception: pass

SOZ = {
    # --- giriş ekranı
    "giris1": "Hoş geldin Feza! Hadi maç yapalım!",
    "giris2": "Feza Futbol'a hoş geldin! Bugün kiminle oynayalım?",
    "giris3": "Top ayağında, takımın yanında! Hazır mısın Feza?",
    "giris4": "Bak, takımın seni bekliyor!",
    "tekrar1": "Bir maç daha yapalım mı?",
    "tekrar2": "Hadi, yeni bir maç oynayalım!",
    # --- rakipler
    "rakip_ayi1": "Pelüş ayıcıklar!",
    "rakip_ayi2": "Ayıcıklarla oynayalım!",
    "rakip_penguen1": "Paytak penguenler!",
    "rakip_penguen2": "Penguenlerle oynayalım!",
    "rakip_tavsan1": "Zıp zıp tavşanlar!",
    "rakip_tavsan2": "Tavşanlarla oynayalım!",
    "tanitim_ayi1": "Ayıcıklar sahaya çıktı!",
    "tanitim_ayi2": "Ormandayız! Bugün ayıcıklarla oynuyoruz!",
    "tanitim_penguen1": "Penguenler sahaya çıktı!",
    "tanitim_penguen2": "Karlı sahadayız! Bugün penguenlerle oynuyoruz!",
    "tanitim_tavsan1": "Tavşanlar sahaya çıktı!",
    "tanitim_tavsan2": "Çiçekli bahçedeyiz! Bugün tavşanlarla oynuyoruz!",
    # --- nasıl oynanır
    "ogret_surukle1": "Parmağını sürükle, Feza koşsun!",
    "ogret_surukle2": "Parmağını ekranda kaydır, Feza oraya koşar!",
    "ogret_sut1": "Büyük düğmeye bas, şut çek!",
    "ogret_sut2": "Kaleye yaklaştın, büyük düğmeye bas!",
    "ogret_pas1": "Küçük düğmeye bas, arkadaşına pas ver!",
    "ogret_pas2": "Küçük düğme pas verir, hadi dene!",
    # --- maçın akışı
    "basla1": "Düdük çaldı, maç başladı!",
    "basla2": "Maç başladı! Hadi Feza!",
    "basla3": "Hadi bakalım, top oyunda!",
    "ikinci1": "İkinci yarı başladı!",
    "ikinci2": "Hadi, ikinci yarı!",
    "devre1": "Devre arası! Meyve suyu zamanı!",
    "devre2": "İlk yarı bitti, biraz dinlenelim!",
    "devre3": "Biraz meyve suyu iç, sonra yine oynayalım!",
    "altin1": "Altın gol! İlk golü atan kazanır!",
    "altin2": "Top altın gibi parlıyor! İlk gol kazanır!",
    # --- top bizde
    "top_feza1": "Feza topla koşuyor!",
    "top_feza2": "Hadi Feza, kaleye koş!",
    "top_piril1": "Top Pırıl'da!",
    "top_baba1": "Baba topla geliyor!",
    "top_hala1": "Hala topla koşuyor!",
    "pas1": "Güzel pas!",
    "pas2": "Tam ayağına!",
    "pas3": "Ne güzel paslaştınız!",
    "kapma1": "Topu kaptık!",
    "kapma2": "Top yine bizde!",
    "kapma3": "Hop, top bizim!",
    # --- çalım
    "calim1": "Çalım attın Feza!",
    "calim2": "Hop, yanından geçti!",
    "calim3": "Topla döndü, rakip şaşırdı!",
    "calim4": "Vay canına, ne güzel çalım!",
    "calim5": "Topu saklayıp kaçtı!",
    "calim6": "Yakalayamadı ki!",
    # --- şut, kafa, orta
    "sut1": "Ve şut!",
    "sut2": "Kaleye vurdu!",
    "kafa1": "Kafayla vurdu!",
    "ucankafa1": "Uçarak kafa vurdu!",
    "orta1": "Güzel orta!",
    "direk1": "Direkten döndü!",
    "direk2": "Top direğe çarptı, çok yaklaştın!",
    # --- goller
    "gol_feza1": "Goool! Feza attı!",
    "gol_feza2": "Goool! Harika bir şut Feza!",
    "gol_feza3": "Gol! Çok güzel vurdun Feza!",
    "gol_feza4": "Top ağlarda! Feza golünü attı!",
    "gol_feza5": "Gol oldu! Bütün takım sana koşuyor!",
    "gol_piril1": "Goool! Pırıl attı!",
    "gol_piril2": "Pırıl kanatlarını çırptı ve gol!",
    "gol_baba1": "Goool! Baba attı!",
    "gol_baba2": "Gol! Baba çok güzel vurdu!",
    "gol_hala1": "Goool! Hala attı!",
    "gol_hala2": "Gol! Hala çok güzel vurdu!",
    "gol_bilbo1": "Goool! Bilbo bile gol attı!",
    "gol_biz1": "Gol oldu! Çok güzel!",
    "gol_yildiz1": "Yıldız şutu ve gol!",
    "gol_yildiz2": "Vay canına! Yıldız gibi bir gol!",
    "gol_yildiz3": "Goool! Yıldızlar parladı!",
    "gol_kafa1": "Goool! Kafayla attı!",
    "gol_kafa2": "Kafa vurdu ve gol oldu!",
    "gol_gelisine1": "Top geldi, hemen vurdu ve gol!",
    "gol_gelisine2": "Tam zamanında vurdun ve gol!",
    "gol_gelisine3": "Beklemeden vurdu! Ne güzel gol!",
    "gol_ayi1": "Ayıcıklar da attı, hadi Feza!",
    "gol_ayi2": "Ayıcıklar gol attı. Şimdi sıra bizde!",
    "gol_penguen1": "Penguenler de attı, hadi Feza!",
    "gol_penguen2": "Penguenler gol attı. Şimdi sıra bizde!",
    "gol_tavsan1": "Tavşanlar da attı, hadi Feza!",
    "gol_tavsan2": "Tavşanlar gol attı. Şimdi sıra bizde!",
    "izle1": "Bu golü bir daha izleyelim!",
    "izle2": "Bakalım nasıl oldu?",
    # --- dokun, dans et
    "dans1": "Ekrana dokun, Feza dans etsin!",
    "dans2": "Bir daha dokun, bak ne yapacak!",
    "dans3": "Bütün takım dans ediyor!",
    # --- kurtarışlar
    "kurtaris1": "Bilbo kurtardı!",
    "kurtaris2": "Hav hav! Bilbo topu tuttu!",
    "kurtaris3": "Aferin Bilbo, kaleyi korudu!",
    "ucarak1": "Bilbo uçtu, topu yakaladı!",
    "kurtarisR1": "Kaleci tuttu, bir daha dene!",
    "kurtarisR2": "Çok az kaldı!",
    "kurtarisR3": "Kaleci uçtu! Bir daha vuralım!",
    # --- yıldız şutu
    "yildiz_hazir1": "Yıldız şutu hazır! Yıldızlı düğmeye bas!",
    "yildiz_hazir2": "Yıldızın doldu! Hadi şut çek!",
    "yildiz_sut1": "İşte yıldız şutu!",
    "yildiz_sut2": "Yıldız gibi uçuyor!",
    # --- sürprizler
    "surpriz_recel1": "Reçel küpü devrildi! Yerler yapış yapış!",
    "surpriz_recel2": "Bak, reçele basan yavaş yavaş yürüyor!",
    "surpriz_kartopu1": "Bak bak, kocaman bir kartopu geliyor!",
    "surpriz_kartopu2": "Kartopu yuvarlanıyor, hop, üstünden atla!",
    "surpriz_havuc1": "Yerden dev bir havuç çıktı!",
    "devtop1": "Top kocaman oldu!",
    "devtop2": "Bak bak, dev gibi bir top!",
    "surpriz_havuc2": "Top havuca çarpınca zıplıyor!",
    # --- rakiplerin gülünç hâlleri
    "gul_ayi1": "Ayıcık pat diye oturdu!",
    "gul_ayi2": "Tombul ayıcık yuvarlandı!",
    "gul_penguen1": "Penguen göbeğinin üstünde kaydı!",
    "gul_penguen2": "Penguen nereye kaydı öyle?",
    "gul_tavsan1": "Tavşan topun üstünden atladı!",
    "gul_tavsan2": "Tavşan zıplarken topu unuttu!",
    # --- kupa, yeni top
    "kupa1": "Kupayı kazandık!",
    "kupa2": "Maç bitti, kupa bizim!",
    "kupa3": "Şampiyon Feza'nın yıldızları!",
    "madalya1": "Ne güzel maçtı! Bak, yıldızlı bir madalya kazandın!",
    "madalya2": "Bu sefer onlar kazandı. Bir daha oynayalım mı?",
    "yenitop_bal": "Yeni bir top kazandın! Bu, çilek topu!",
    "yenitop_kartopu": "Yeni bir top kazandın! Bu, kartopu!",
    "yenitop_havuc": "Yeni bir top kazandın! Bu, havuç topu!",
    "yenitop_gokkusagi": "Bütün kupalar tamam! Gökkuşağı topu senin!",
    "altinkupa1": "Altın kupayı kazandın Feza!",
    "altinkupa2": "Üç yıldız tamam! Bu kupa altın oldu!",
    "yeniyildiz1": "Kupana yeni bir yıldız geldi!",
    "rafta1": "Kupan rafa kondu, bak nasıl parlıyor!",
    "son1": "Çok güzel oynadın Feza!",
    # --- övgü (seyrek)
    "ovgu1": "Aferin Feza!",
    "ovgu2": "Çok güzel oynuyorsun!",
    "ovgu3": "Bravo Feza!",
    "ovgu4": "Ne güzel koştun!",
}
OKUNUS = [(r"\bFeza\b", "Fezâ")]   # uzatma işareti olmazsa model "Feyza" okuyor
ROOT = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(ROOT, "sesler"); PAKET = os.environ.get("FUTBOL_PAKET") or os.path.join(OUT, "anlatici.js")
EV = os.path.expanduser("~"); ATOLYE = os.environ.get("DINO_SES") or os.path.join(EV, "dino-atolye", "ses_tts")
HAM = os.environ.get("FUTBOL_SES") or os.path.join(EV, "futbol-atolye", "gecici", "ses", "ham")
ORNEK = os.path.join(OUT, ".anlatici_ornek.flac")
ORNEK_METIN = "Merhaba! Bugün seninle birlikte kocaman bir ormana gidiyoruz. Bak bakalım, orada kimler varmış? Hadi, elimi tut, hiç korkma!"
DENEME, YETER, ESIK, COKIYI, LUFS = 3, 1, 3.4, 3.8, -17.0   # ESIK üstü YETER kayıt ya da COKIYI üstü tek kayıt çıkınca durur; puan hızlı okumayı ağır cezalandırır: 5 yaş için hece/sn 5,5 civarı


def okunus(t):
    for a, b in OKUNUS: t = re.sub(a, b, t)
    return t
def harfler(s):
    s = re.sub(r"\b[1-3]\b", lambda m: ("bir", "iki", "üç")[int(m[0]) - 1], s)   # Whisper sayıyı rakamla yazabilir
    s = s.replace("I", "ı").replace("İ", "i").lower().replace("â", "a").replace("î", "i").replace("haydi", "hadi"); s = re.sub(r"\bgo+a?l\b", "gol", s); s = re.sub(r"\b(shoot|shot|shut)( check| çek)\b", "şut çek", s)   # "Goool" uzatması yazımda serbest; "şut çek" İngilizce yazılabiliyor
   
    return re.sub(r"[^a-zçğıöşü]", "", s)
def tutar(t, k): return harfler(t) == harfler(SOZ[k])
def oku():
    try: s = open(PAKET, encoding="utf-8").read(); return json.loads(s[s.index("{"):s.rindex("}") + 1])
    except Exception: return {}
def yaz(P):
    with open(PAKET + ".yeni", "w", encoding="utf-8", newline="\n") as f:
        f.write("/* gen_voice.py yazar; elle değiştirme. Anlatıcı cümleleri: b mp3 (base64), s süre (sn), m metin. */\nwindow.SES_ANLATICI = {\n")
        f.write(",\n".join(f'"{k}": ' + json.dumps(P[k], ensure_ascii=False) for k in SOZ if k in P)); f.write("\n};\n")
    os.replace(PAKET + ".yeni", PAKET)
def ff():
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()
def kes(x, sr, esik=-42, bas=0.04, son=0.12):
    import numpy as np
    n = int(sr * 0.01); e = np.array([np.sqrt(np.mean(x[i:i + n] ** 2) + 1e-12) for i in range(0, len(x) - n, n)])
    s = np.where(20 * np.log10(e / (e.max() + 1e-9) + 1e-9) > esik)[0]
    return x[max(0, int((s[0] * 0.01 - bas) * sr)):min(len(x), int(((s[-1] + 1) * 0.01 + son) * sr))].copy()
def olc_lufs(x, sr):
    import numpy as np, pyloudnorm as pyln
    return float(pyln.Meter(sr, block_size=0.4).integrated_loudness(np.pad(x, int(sr * 0.25))))
def duzey(x, sr):
    import numpy as np
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    x = x - x.mean(); lim, n = 10 ** (-1.5 / 20), int(sr * 0.005) | 1
    for _ in range(4):
        x = x * 10 ** ((LUFS - olc_lufs(x, sr)) / 20); x = x * uniform_filter1d(minimum_filter1d(np.minimum(1, lim / np.maximum(np.abs(x), 1e-9)), 2 * n + 1), n)
    a, b = int(sr * 0.008), int(sr * 0.05); x[:a] *= np.linspace(0, 1, a); x[-b:] *= np.linspace(1, 0, b); return x
def mp3(wav, k):
    import librosa, soundfile as sf
    x, sr = librosa.load(wav, sr=48000, mono=True); x = duzey(kes(x, sr), sr); ara, h = os.path.join(HAM, k + ".ara.wav"), os.path.join(HAM, k + ".mp3")
    sf.write(ara, x, sr); subprocess.run([ff(), "-y", "-loglevel", "error", "-i", ara, "-ar", "24000", "-ac", "1", "-b:a", "48k", h], check=True)
    return {"b": base64.b64encode(open(h, "rb").read()).decode(), "s": round(len(x) / sr, 2), "m": SOZ[k]}


class Kulak:
    """geri yazma + doğallık + perde"""
    def __init__(s):
        os.environ["TORCH_FORCE_WEIGHTS_ONLY_LOAD"] = "1"
        import torch, distillmos
        from transformers import WhisperForConditionalGeneration, WhisperProcessor
        y = os.path.join(ATOLYE, "m", "whisper")
        if not any(f.endswith(".safetensors") for f in os.listdir(y)): y += "_turbo"   # büyük modelin ağırlığı yoksa large-v3-turbo
        s.pr = WhisperProcessor.from_pretrained(y)
        s.wh = WhisperForConditionalGeneration.from_pretrained(y, dtype=torch.float16, use_safetensors=True).to("cuda").eval(); s.mos = distillmos.ConvTransformerSQAModel().eval().cuda(); s.torch = torch
    def dinle(s, x, metin):
        """x: 16 kHz; döner: (yazılan, mos, hız, perde, puan)"""
        import librosa, numpy as np
        T = s.torch
        with T.no_grad():
            f = s.pr(x, sampling_rate=16000, return_tensors="pt").input_features.to("cuda", T.float16)
            t = s.pr.batch_decode(s.wh.generate(f, language="tr", task="transcribe", max_new_tokens=100), skip_special_tokens=True)[0].strip(); d = float(s.mos(T.tensor(x, dtype=T.float32)[None].cuda())[0])
        hiz = len(re.findall("[aeıioöuü]", harfler(metin))) / max(0.2, len(x) / 16000 - 0.16)
        f0 = librosa.pyin(x.astype(np.float64), fmin=110, fmax=550, sr=16000)[0]; f0 = float(np.nanmedian(f0)) if np.isfinite(f0).any() else 110.0
        return t, d, hiz, f0, d - 0.9 * max(0, hiz - 5.4) - 0.15 * max(0, abs(12 * np.log2(f0 / 240)) - 2)


def kaydet(L):
    import librosa, soundfile as sf, torch
    from voxcpm import VoxCPM
    os.makedirs(HAM, exist_ok=True); ornek = os.path.join(HAM, "ornek.wav"); x, sr = sf.read(ORNEK); sf.write(ornek, x, sr)
    o = Kulak(); m = VoxCPM.from_pretrained(os.path.join(ATOLYE, "m", "voxcpm2"), load_denoiser=False, optimize=False); kotu = []
    for k in L:
        R = []
        for i in range(DENEME):
            wav = os.path.join(HAM, f"{k}-{i:02d}.wav"); torch.manual_seed(2000 + 37 * i + len(k))
            w = m.generate(text=okunus(SOZ[k]), cfg_value=(2.0, 1.7, 2.3)[i % 3], inference_timesteps=(10, 14)[i % 2], reference_wav_path=ornek, prompt_wav_path=ornek, prompt_text=ORNEK_METIN)
            sf.write(wav, w, m.tts_model.sample_rate); x, sr = librosa.load(wav, sr=16000); t, d, hiz, f0, p = o.dinle(kes(x, sr), SOZ[k]); R.append((tutar(t, k), p, wav, t))
            print(f"   {k}-{i:02d} {'+' if R[-1][0] else '-'} puan {p:.2f} mos {d:.2f} hız {hiz:.1f} perde {f0:.0f}  {t}", flush=True)
            iyi = [r[1] for r in R if r[0]]
            if iyi and (max(iyi) > COKIYI or sum(p > ESIK for p in iyi) >= YETER or len(iyi) >= 5 and max(iyi) > 2.8): break
        R.sort(key=lambda r: (r[0], r[1]), reverse=True)
        if R[0][0]: P = oku(); P[k] = mp3(R[0][2], k); yaz(P); print("TAMAM", k, os.path.basename(R[0][2]), P[k]["s"], flush=True)
        else: kotu.append(k); print("TUTMADI", k, flush=True)
    return kotu
def denetle():
    import librosa, numpy as np
    P = oku(); o = Kulak(); tam = 0
    for k, q in P.items():
        h = os.path.join(HAM, "_d.mp3"); open(h, "wb").write(base64.b64decode(q["b"])); x, sr = librosa.load(h, sr=None); t, d, hiz, f0, p = o.dinle(librosa.resample(x, orig_sr=sr, target_sr=16000), SOZ[k]); ok = tutar(t, k); tam += ok
        a = np.abs(x); s = np.where(a > 0.01)[0]
        print(f"{'OK  ' if ok else 'FARK'} {k:14} {len(x) / sr:.2f} sn  {olc_lufs(x, sr):6.1f} LUFS  tepe {20 * np.log10(a.max()):5.1f} dB  baş {s[0] / sr * 1000:3.0f} ms son {(len(x) - s[-1]) / sr * 1000:3.0f} ms  mos {d:.2f} hız {hiz:.1f} perde {f0:.0f}  {t}", flush=True)
    print(f"{tam}/{len(P)} harfi harfine; eksik: {[k for k in SOZ if k not in P]}")


if __name__ == "__main__":
    A = sys.argv[1:]; P = oku(); L = [k for k in SOZ if P.get(k, {}).get("m") != SOZ[k]]
    if "--liste" in A:
        for k, v in SOZ.items(): print("YENİ" if k in L else "    ", f"{k:14} {v}")
        sys.exit()
    if not os.environ.get("PIRIL_ORTAM"):   # kendi ortamı varsa onu, yoksa hazır ComfyUI Python'u + ek/ klasörünü kullanır
        aday = [os.path.join(ATOLYE, "ortam", "Scripts", "python.exe"), os.path.join(ATOLYE, "ortam", "bin", "python"),
                os.path.join(os.path.dirname(ATOLYE), "araclar", "comfy", "ComfyUI_windows_portable", "python_embeded", "python.exe")]
        py = next((p for p in aday if os.path.exists(p)), sys.executable)
        sys.exit(subprocess.run([py, "-B", os.path.abspath(__file__), *A], env={**os.environ, "PIRIL_ORTAM": "1", "PYTHONUTF8": "1", "HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1",
                                "HF_HUB_DISABLE_TELEMETRY": "1", "NUMBA_CACHE_DIR": os.path.join(HAM, "nb")}).returncode)
    ek = os.path.join(ATOLYE, "ek")
    if "python_embeded" in sys.executable and os.path.isdir(ek): sys.path.insert(0, ek)
    if "--denetle" in A: denetle(); sys.exit()
    for a in A:
        if a.startswith("--yalniz="): L = [k for k in a[9:].split(",") if k in SOZ]
    if "--paketle" in A: L = []
    k = kaydet(L) if L else []; yaz(oku())
    print("DİKKAT, doğru okunmadı, kaydedilmedi:" if k else "tamam", *k)
