"""Ortak ses araçları: süzgeç, zarf, yaylı/tahta çalgı sentezi, ölçüm, mp3 → base64 paket. Bütün sesler hesapla üretildi (dış kayıt yok)."""
import base64, json, os, subprocess, sys
sys.dont_write_bytecode = True
import numpy as np
from scipy import signal as sg
SR = 44100; BURA = os.path.dirname(os.path.abspath(__file__)); SESLER = os.path.dirname(BURA)
ATO = os.environ.get("FUTBOL_WAV") or os.path.join(os.path.expanduser("~"), "futbol-atolye", "gecici", "ses", "wav"); os.makedirs(ATO, exist_ok=True)
def ff():
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()
def n_(s): return int(round(s * SR))
def db(v): return 10 ** (v / 20)
def T(s): return np.arange(n_(s)) / SR
def suz(x, f, t="low", o=2): return sg.sosfilt(sg.butter(o, np.clip(np.asarray(f, float) / (SR / 2), 1e-4, .98), t, output="sos"), x)
def lp(x, f, o=2): return suz(x, f, "low", o)
def hp(x, f, o=2): return suz(x, f, "high", o)
def bp(x, a, b, o=2): return suz(x, [a, b], "band", o)
def rez(x, f, q):
    b, a = sg.iirpeak(min(f, SR * .45), q, SR); return sg.lfilter(b, a, x)
def koy(y, x, t, g=1.0):
    i = n_(t); m = min(x.shape[-1], y.shape[-1] - i)
    if m > 0: y[..., i:i + m] += g * x[..., :m]
    return y
def tepe(x, h=1.0): return x * (h / (np.abs(x).max() + 1e-12))
def kenar(x, a=.001, b=.02):
    x = np.array(x, float); i, j = max(1, n_(a)), max(1, n_(b)); x[..., :i] *= np.linspace(0, 1, i); x[..., -j:] *= np.cos(np.linspace(0, np.pi / 2, j)) ** 2; return x
def sweep(f, us=None):
    """anlık frekans dizisinden sinüs"""
    return np.sin(2 * np.pi * np.cumsum(f) / SR)
def lufs(x, kisa=False):
    import pyloudnorm as pl
    X = np.atleast_2d(x); X = np.pad(X, ((0, 0), (0, max(0, n_(.45) - X.shape[1])))); m = pl.Meter(SR, block_size=.4)
    if not kisa: return float(m.integrated_loudness(X.T))
    Y = X.copy()
    for f in m._filters.values(): Y = np.array([f.apply_filter(c) for c in Y])
    b, h = n_(.4), n_(.05); return -0.691 + 10 * np.log10(max((Y[:, i:i + b] ** 2).mean(1).sum() for i in range(0, Y.shape[1] - b + 1, h)) + 1e-12)
def sinirla(x, tavan=-1.5, on=.003, bir=.08):
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    L = db(tavan); v = np.abs(np.atleast_2d(x)).max(0); k = n_(on); g = np.minimum(1, L / np.maximum(maximum_filter1d(v, 2 * k + 1), 1e-9))
    if g.min() >= 1: return x
    kb = np.exp(-1 / (bir * SR)); y = np.empty_like(g); s = 1.0
    for i, q in enumerate(g): s = q if q < s else q + (s - q) * kb; y[i] = s
    return x * np.minimum(uniform_filter1d(y, k), g)
def salon(x, sure=.7, oran=.18, tiz=5000, tohum=3):
    """küçük, parlak oda yankısı; x (2,n) ya da (n)"""
    r = np.random.default_rng(tohum); t = T(sure); out = []; X = np.atleast_2d(x)
    for k in range(len(X)):
        ir = hp(lp(r.standard_normal(len(t)) * np.exp(-6.9 * t / sure) * np.clip(t / .008, 0, 1), tiz), 250); ir /= np.sqrt((ir ** 2).sum()); w = sg.fftconvolve(X[k], ir)[:X.shape[1]]; out.append(X[k] + w * oran)
    return np.array(out) if np.ndim(x) > 1 else out[0]
# ---------------------------------------------------------------- çalgılar
def hz(m): return 440 * 2 ** ((m - 69) / 12)
NOTA = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def midi(s): return NOTA[s[0]] + {"#": 1, "b": -1}.get(s[1], 0) + 12 * (int(s[-1]) + 1)
def marimba(m, g=.8, sure=None, r=None):
    f = hz(m); d = np.clip(1.1 * (330 / f) ** .55, .22, 1.8); t = T(sure or d * 1.5); y = np.zeros(len(t))
    for k, a, dd in ((1, 1, 1), (3.93, .30 * g + .05, .22), (9.6, .12 * g * g, .07), (2.0, .03, .5)):
        if f * k < 15000: y += a * np.sin(2 * np.pi * f * k * t) * np.exp(-6.9 * t / (d * dd))
    rr = r or np.random.default_rng(int(m)); v = hp(lp(rr.standard_normal(n_(.012)), 2500 + 3500 * g), 300) * np.exp(-T(.012) * 500); koy(y, v, 0, .10 * g)
    return kenar(y * g, .0012, .05)
def kalimba(m, g=.7):
    f = hz(m); t = T(1.6); y = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * dd) for k, a, dd in ((1, 1, 4.2), (2, .10, 6), (5.4, .16 * g, 26), (8.2, .05, 40)) if f * k < 16000); return kenar(y * g, .0012, .1)
def can(m, g=.6, sure=1.5):
    """glockenspiel"""
    f = hz(m); t = T(sure); y = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * dd) for k, a, dd in ((1, 1, 4.5), (2.76, .28 * g, 9), (5.4, .13 * g, 17)) if f * k < 17000); return kenar(y * g, .001, .1)
def tel(m, g=.7, sure=1.0, parlak=.5, sonum=.996, tohum=0, vur=.18):
    """çekilen tel (Karplus–Strong): ukulele ve pizzicato bas"""
    f = hz(m); N = SR / f - .5; k = int(N); fr = N - k; n = n_(sure); r = np.random.default_rng(tohum + int(m) * 7); u = r.uniform(-1, 1, k + 1); b = .15 + .8 * parlak * (.5 + .5 * g); u = sg.lfilter([b], [1, b - 1], u); p = max(1, int(vur * k)); u = u - np.roll(u, p) * .9; u -= u.mean(); u /= np.abs(u).max() + 1e-9
    x = np.zeros(n); x[:min(n, k + 1)] = u[:n]
    a1 = sonum * .5 * (1 - fr); a2 = sonum * .5; a3 = sonum * .5 * fr; a = np.zeros(k + 3); a[0] = 1; a[k] -= a1; a[k + 1] -= a2; a[k + 2] -= a3; return kenar(sg.lfilter([1.0], a, x) * g, .0006, min(.08, sure / 3))
def ukulele(m, g=.7, sure=.8, tohum=0):
    x = tel(m, g, sure, .42, .985, tohum); return hp(x + 1.1 * rez(x, 280, 2.2) + .7 * rez(x, 560, 3) , 170) * .8
def bas(m, g=.8, sure=.7):
    x = tel(m, g, sure, .16, .992, 5, .3); t = T(sure); return (lp(x, 900) * .8 + .55 * np.sin(2 * np.pi * hz(m) * t) * np.exp(-t * 4.5) * np.clip(t / .004, 0, 1) + .22 * np.sin(4 * np.pi * hz(m) * t) * np.exp(-t * 7)) * g * kenar(np.ones(len(t)), .002, .08)
def pirinc(m, g=.7, sure=.4):
    """yumuşak oyuncak trompet"""
    f = hz(m); t = T(sure + .08); f1 = f * (1 - .02 * np.exp(-t * 40)) * (1 + .004 * np.sin(2 * np.pi * 5.2 * t) * np.clip(t / .25 - .6, 0, 1)); ph = 2 * np.pi * np.cumsum(f1) / SR; e = np.clip(t / .022, 0, 1) * np.where(t < sure, 1 - .25 * t / max(sure, .1), 0); e = lp(e, 40, 1); y = np.zeros(len(t))
    for k in range(1, 13):
        if f * k < 9000: y += np.sin(ph * k + k) / k ** 1.05 * np.clip(e * 1.5, 0, 1) ** (1 + k * .22)
    return kenar(lp(y * e, 4200) * g * .45, .002, .04)
def salla(g=.5, r=None, sure=.07): r = r or np.random.default_rng(1); t = T(sure); return bp(r.standard_normal(len(t)), 5000, 12000) * np.clip(t / .012, 0, 1) * np.exp(-t * 55) * g
def alkis(g=.6, r=None):
    r = r or np.random.default_rng(2); t = T(.2); e = sum(np.where(t >= d, np.exp(-(t - d) * k), 0) * a for d, k, a in ((0, 300, .6), (.011, 300, .7), (.021, 26, 1))); return bp(r.standard_normal(len(t)), 850, 3200) * e * g
def tahta(f=1800, g=.6): t = T(.09); return kenar((np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 1.51 * t)) * np.exp(-t * 75) * g, .0005, .01)
def davul(f=95, g=.8, sure=.28): t = T(sure); return kenar(sweep(f * (1 + .9 * np.exp(-t * 45))) * np.exp(-t * 16) * g + lp(np.random.default_rng(4).standard_normal(len(t)), 1800) * np.exp(-t * 160) * .25 * g, .001, .03)
def tef(g=.4, r=None):
    r = r or np.random.default_rng(6); t = T(.22); y = sum(np.sin(2 * np.pi * f * t + i) for i, f in enumerate((5230, 6470, 7810, 9120, 10300))) * .16 + hp(r.standard_normal(len(t)), 7000) * .3; return kenar(y * np.exp(-t * 24) * g, .002, .03)
# ---------------------------------------------------------------- paket
def yazwav(ad, x):
    import soundfile as sf
    x = np.asarray(x); y = os.path.join(ATO, ad + ".wav"); sf.write(y, (x.T if x.ndim > 1 else x).astype(np.float32), SR, subtype="PCM_24"); return y
def mp3(ad, x, kbit, sr=44100):
    y = yazwav(ad, x); h = y[:-4] + ".mp3"; subprocess.run([ff(), "-y", "-loglevel", "error", "-i", y, "-ar", str(sr), "-b:a", f"{kbit}k", h], check=True); return base64.b64encode(open(h, "rb").read()).decode()
def paket(dosya, degisken, D, not_):
    y = os.path.join(SESLER, dosya)
    with open(y + ".yeni", "w", encoding="utf-8", newline="\n") as f:
        f.write(f"/* {not_} */\nwindow.{degisken} = {{\n" + ",\n".join(f'"{k}": ' + (json.dumps(v) if isinstance(v, dict) else f'"{v}"') for k, v in D.items()) + "\n};\n")
    os.replace(y + ".yeni", y); print(dosya, os.path.getsize(y) // 1024, "KB")
def tayf(cikti, L, fmax=14000, kol=6):
    import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
    s = (len(L) + kol - 1) // kol; fig, ax = plt.subplots(s * 2, kol, figsize=(3.1 * kol, 2.5 * s), gridspec_kw=dict(height_ratios=[1, 2.4] * s), squeeze=False)
    for i in range(s * kol):
        a, b = ax[i // kol * 2][i % kol], ax[i // kol * 2 + 1][i % kol]; a.axis("off"); b.tick_params(labelsize=5)
        if i >= len(L): b.axis("off"); continue
        ad, x = L[i]; x = np.atleast_2d(x).mean(0); a.plot(np.arange(len(x)) / SR, x, lw=.4); a.set_xlim(0, len(x) / SR); a.set_ylim(-1, 1); a.set_title(f"{ad} {len(x) / SR:.2f}s {lufs(x, True):.0f}L t{20 * np.log10(abs(x).max() + 1e-9):.0f}", fontsize=7, pad=1)
        nf = 512 if len(x) < SR * 3 else 2048; f, t, S = sg.spectrogram(np.pad(x, (0, nf)), SR, nperseg=nf, noverlap=nf - max(32, len(x) // 700), nfft=2048); d = 10 * np.log10(S + 1e-13); m = d.max(); b.pcolormesh(t, f, d, vmin=m - 65, vmax=m, cmap="magma", shading="auto"); b.set_yscale("symlog", linthresh=300); b.set_ylim(50, fmax); b.set_xlim(0, len(x) / SR)
    plt.tight_layout(pad=.4); plt.savefig(cikti, dpi=70); plt.close()
