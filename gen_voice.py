"""Feza Futbol seslendirme: src/ses.js içindeki /*SESLER*/ bloğundaki cümleleri tr-TR-EmelNeural ile sesler/<anahtar>.mp3 olarak kaydeder,
baştaki ve sondaki sessizliği ffmpeg ile kırpar, sonra her kaydın süresini ve baş/son sessizliğini ölçüp listeler.
Kullanım: python3 gen_voice.py            (eksik olanları kaydeder)
          python3 gen_voice.py gol_feza_1   (verilen anahtarları yeniden kaydeder)
          python3 gen_voice.py --olc        (yalnız ölçer)
          python3 gen_voice.py --esitle     (bütün kayıtları aynı ses yüksekliğine getirir, sonra ölçer)"""
import asyncio
import os
import re
import subprocess
import sys
import tempfile

KOK = os.path.dirname(os.path.abspath(__file__))
SES = "tr-TR-EmelNeural"
blok = re.search(r"/\*SESLER\*/(.*?)/\*SESLER-SON\*/", open(os.path.join(KOK, "src", "ses.js"), encoding="utf-8").read(), re.S).group(1)
cumleler = {k: (a if a is not None else b) for k, a, b in
            [(m[0], m[1] or None, m[2]) for m in re.findall(r"(\w+):\s*(?:'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\")", blok)]}
cumleler = {k: v.replace("\\'", "'") for k, v in cumleler.items()}
os.makedirs(os.path.join(KOK, "sesler"), exist_ok=True)
KIRP = ("silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,"
        "silenceremove=stop_periods=-1:stop_duration=0.25:stop_threshold=-45dB:stop_silence=0.12,"
        "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06,areverse")


def sure(yol):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", yol],
                                capture_output=True, text=True).stdout.strip() or 0)


def sessizlik(yol):
    """baştaki ve sondaki sessizlik (sn) — -45 dB altı"""
    cik = subprocess.run(["ffmpeg", "-hide_banner", "-i", yol, "-af", "silencedetect=n=-45dB:d=0.02", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    s = sure(yol)
    bas = son = 0.0
    basla = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", cik)]
    bitis = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", cik)]
    if basla and basla[0] < 0.01 and bitis:
        bas = bitis[0]
    if len(basla) > len(bitis):              # dosya sessizlikle bitiyor (kapanmamış son sessizlik)
        son = s - basla[-1]
    elif bitis and bitis[-1] > s - 0.02 and basla[-1] > 0.01:
        son = s - basla[-1]
    return bas, son


HEDEF = -18.5   # anlatıcı ses düzeyi (LUFS): bütün cümleler aynı yükseklikte duyulsun


def duzey(yol):
    """(ortalama ses düzeyi LUFS, tepe dBTP); 0,4 sn'den kısa kayıtta ortalama ölçülemez → None"""
    cik = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", yol, "-af", "ebur128=peak=true", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    i = re.findall(r"^\s+I:\s+(-?[\d.]+) LUFS", cik, re.M)
    p = re.findall(r"^\s+Peak:\s+(-?[\d.]+) dBFS", cik, re.M)
    i = float(i[-1]) if i else None
    return (i if i is not None and i > -60 else None), (float(p[-1]) if p else -6.0)


def esitle(yol):
    """düzeyi HEDEF'e getirir (tepe -1 dB'yi aşmadan)"""
    i, p = duzey(yol)
    if i is None:
        i = -21.0
    g = min(HEDEF - i, -1.0 - p)
    if abs(g) < 0.3:
        return
    gecici = os.path.join(tempfile.gettempdir(), "feza_futbol_esitle.mp3")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", yol, "-af", "volume=%.2fdB" % g,
                    "-ar", "24000", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "64k", gecici], check=True)
    os.replace(gecici, yol)


async def kaydet(anahtar, metin):
    import edge_tts
    ham = os.path.join(tempfile.gettempdir(), "feza_futbol_" + anahtar + ".mp3")   # Dropbox dışı (kilitlenmesin)
    son = os.path.join(KOK, "sesler", anahtar + ".mp3")
    await edge_tts.Communicate(metin, SES, rate="+6%", pitch="+4Hz").save(ham)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", ham, "-af", KIRP, "-ac", "1", "-b:a", "64k", son], check=True)
    os.remove(ham)
    esitle(son)
    print(anahtar, "%.2f sn" % sure(son), flush=True)


async def main(secim, zorla):
    for a in secim:
        if not zorla and os.path.exists(os.path.join(KOK, "sesler", a + ".mp3")):
            continue
        for deneme in range(6):
            try:
                await kaydet(a, cumleler[a])
                break
            except Exception as hata:
                print(a, "bekleniyor:", str(hata)[:80], flush=True)
                await asyncio.sleep(6 + deneme * 6)
        await asyncio.sleep(0.8)


def olc():
    print("%-20s %6s %6s %6s %6s  %s" % ("anahtar", "süre", "baş", "son", "hece/sn", "metin"))
    sorun = 0
    for k, m in cumleler.items():
        yol = os.path.join(KOK, "sesler", k + ".mp3")
        if not os.path.exists(yol):
            print(k, "YOK"); sorun += 1; continue
        s = sure(yol); b, e = sessizlik(yol)
        hece = len(re.findall(r"[aeıioöuüAEIİOÖUÜ]", m))
        hiz = hece / s if s else 0
        uyari = []
        if b > 0.08: uyari.append("baş sessiz")
        if e > 0.2: uyari.append("son sessiz")
        if hiz < 3.2 or hiz > 8.5: uyari.append("hız tuhaf (yanlış okuma?)")
        if s > 3.2: uyari.append("uzun")
        sorun += bool(uyari)
        print("%-20s %6.2f %6.2f %6.2f %6.1f  %s %s" % (k, s, b, e, hiz, m, ("<-- " + ", ".join(uyari)) if uyari else ""))
    print("kayıt:", len(cumleler), "sorunlu:", sorun)


if __name__ == "__main__":
    arg = [a for a in sys.argv[1:] if not a.startswith("--")]
    if "--esitle" in sys.argv:              # var olan bütün kayıtların düzeyini eşitle
        for k in cumleler:
            esitle(os.path.join(KOK, "sesler", k + ".mp3"))
    elif "--olc" not in sys.argv:
        asyncio.run(main(arg or list(cumleler), bool(arg)))
    olc()
