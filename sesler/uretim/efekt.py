"""Feza Futbol – bütün efektler → sesler/efekt.js     python efekt.py [--tayf]
Vuruşlar, top, kale, düdük, tribün, rakipler, sürprizler, kutlama, arayüz. Hepsi hesapla üretilir (dış kayıt yok).
Ad sonundaki sayı: aynı sesin çeşitleri (ses.js sırayla değil rastgele, art arda aynısı gelmeden seçer)."""
from yapi import *
E = {}
def cubuk(r, f, oran, sn, q=1.0, sert=.5, ad=6):
    """vurulan cismin kendi tınıları: oran = titreşim oranları, sn = en pes tınının sönmesi"""
    t = T(sn * 2.2); y = np.zeros(len(t))
    for i, k in enumerate(oran[:ad]):
        g = f * k * r.uniform(.985, 1.015); s = sn / (1 + q * i)
        if g < 14000: y += np.sin(2 * np.pi * g * t + r.uniform(0, 1)) * np.exp(-6.9 * t / s) * (sert ** i) * r.uniform(.75, 1.1)
    return kenar(y, .0006, .02)
TAHTA = (1, 2.42, 3.9, 5.6, 7.9); TAS = (1, 1.63, 2.41, 3.2, 4.6); CAM = (1, 2.32, 4.25, 6.63, 9.4)
def tik(r, sn=.008, alt=1500): n = n_(sn); return tepe(hp(r.standard_normal(n), alt) * np.exp(-T(sn)[:n] * 5 / sn))
def toz(r, sn, alt, ust): t = T(sn); return tepe(bp(r.standard_normal(len(t)), alt, ust, 1) * np.clip(t / .004, 0, 1) * np.exp(-t * 5 / sn))
def govde(r, sn, F, Q=6, sert=.004):
    """gövdeli çarpma: kısa gürültü patlaması cismin içinde tınlar → 'tık' değil 'güm/tok'; küçük hoparlörde de duyulan orta sesler"""
    t = T(sn * 1.8); u = r.standard_normal(len(t)); e = np.clip(t / .0008, 0, 1) * (np.exp(-t / sert) + .32 * np.exp(-t * 6.9 / sn)); y = sum(a * rez(u * e, f * r.uniform(.97, 1.03), Q) for f, a in F); return kenar(tepe(np.tanh(tepe(y) * 2.2)), .0005, .03)
def boing(f0, f1, sn, tit=9, der=.10, us=.6):
    """yaylanan 'boinng': perde oynayarak yerine oturur"""
    t = T(sn); a = (t / sn) ** us; f = f0 * (f1 / f0) ** a * (1 + der * np.sin(2 * np.pi * tit * t) * np.exp(-t * 3.2 / sn)); p = 2 * np.pi * np.cumsum(f) / SR; return kenar((np.sin(p) + .32 * np.sin(2 * p) + .12 * np.sin(3 * p)) * np.exp(-t * 4.6 / sn) * np.clip(t / .003, 0, 1), .001, .04)
def yankili(y, sn=.12, s=.3, o=.12): return salon(gir(y, sn), s, o)
# ---- top: hepsinin içinde aynı 'şişme deri' tınısı var, güç arttıkça pesleşir ve parlar ----
def deri(r, f, sn, sert=.004):   # içi hava dolu topun gövdesi
    return karis([(govde(r, sn, ((f * 1.9, 1), (f * 3.4, .7), (f * 6.1, .4), (f * 11, .2)), 3.2, sert), .9, 0), (tok(f, sn * .9, 1.1), .85, 0)])
for v in (1, 2, 3):
    r = R('sut', v); f = (104, 114, 97)[v - 1]; E[f'sut{v}'] = bicim([(deri(r, f, .15, .006), 1, 0), (tik(r, .008, 1100), .55, 0), (toz(r, .10, 500, 3400), .35, .002), (ruzgar(r, .34, 700, 2600, 1.7), .15, .02)], -13.5, tiz=3)
for v in (1, 2):
    r = R('gsut', v); f = (84, 90)[v - 1]; E[f'gsut{v}'] = bicim([(deri(r, f, .21, .010), 1.1, 0), (tik(r, .011, 800), .6, 0), (toz(r, .18, 350, 3000), .45, .002), (ruzgar(r, .55, 500, 3200, 1.6), .26, .02), (tok(62, .22, 1.4), .5, 0)], -12.5, tiz=4)
for v in (1, 2, 3, 4):
    r = R('pas', v); f = (188, 208, 176, 198)[v - 1]; E[f'pas{v}'] = bicim([(deri(r, f, .07, .003), .9, 0), (tik(r, .005, 1800), .35, 0), (toz(r, .05, 600, 2600), .2, .002)], -18)
for v in (1, 2, 3):
    r = R('dok', v); f = (235, 260, 220)[v - 1]; E[f'dokun{v}'] = bicim([(tok(f, .045, .6), .8, 0), (tik(r, .004, 1500), .18, 0), (toz(r, .04, 500, 2200), .22, 0)], -23)
for v in (1, 2): r = R('tut', v); E[f'topal{v}'] = bicim([(deri(r, 220 + 24 * v, .05, .002), .7, 0), (marimba(74 + 5 * (v - 1), .5, .25), .25, .012)], -20)
for v in (1, 2, 3): r = R('sek', v); f = (150, 168, 140)[v - 1]; E[f'sekme{v}'] = bicim([(tok(f, .08, .9), .9, 0), (govde(r, .06, ((f * 2.2, 1), (f * 4, .5)), 3, .004), .5, 0), (toz(r, .06, 500, 2800), .25, 0)], -20)
for v in (1, 2): r = R('kafa', v); f = 250 + 34 * v; E[f'kafa{v}'] = bicim([(deri(r, f, .08, .003), .9, 0), (cubuk(r, f * 2.1, TAHTA, .05, .6, .5), .35, 0), (boing(f, f * 1.7, .22, 14, .12), .45, .01)], -15.5)
E['kurul'] = bicim([(ruzgar(R('krl'), .20, 500, 1700), .7, 0), (tepe(kayan(210, 340, .18, 1.3) * np.sin(np.pi * T(.18) / .18)), .22, 0)], -24)
# ---- kale: ağ hışırtısı, direk 'boinng' ----
for v in (1, 2):
    r = R('ag', v); y = [(yirt(r, .42, 900, 6800, 46), .8, 0), (ezik(r, .34, 900, 420, 1.8), .55, .01), (cit(r, 120, .34, 1100, 6200, .7), .55, .01), (tok(125, .12, .8), .5, 0)]; E[f'ag{v}'] = bicim(y + [(yirt(r, .24, 1200, 5200, 40), .3, .30)], -15.5)
for v in (1, 2):
    r = R('dir', v); f = (298, 332)[v - 1]; E[f'direk{v}'] = oda(karis([(tik(r, .006, 1500), .5, 0), (cubuk(r, f, (1, 2.0, 2.76, 4.1, 5.4), .75, .7, .52), .75, 0), (boing(f / 2, f * .62, .75, 11, .13), .75, .004), (tok(110, .13, 1.0), .5, 0)]), 0, -14.5)
# ---- kaleci, kapma, çalım, düşme ----
for v in (1, 2): r = R('eld', v); E[f'eldiven{v}'] = bicim([(tok(165, .09, .9), .9, 0), (toz(r, .09, 500, 3000), .7, 0), (govde(r, .07, ((420, 1), (900, .6)), 2, .006), .5, 0)], -15.5)
for v in (1, 2): r = R('uca', v); E[f'ucus{v}'] = bicim([(ruzgar(r, .52, 450, 2100, 1.6), .8, 0), (tepe(kayan(280, 560, .42, .8) * np.sin(np.pi * T(.42) / .42)), .14, 0)], -19)
for v in (1, 2): r = R('kay', v); t = T(.46); E[f'kay{v}'] = bicim([(tepe(bp(r.standard_normal(len(t)), 700, 4200, 1) * np.interp(t, (0, .05, .22, .46), (0, 1, .7, 0)) * (1 + .5 * lp(r.standard_normal(len(t)), 60) * 12)), .8, 0), (cit(r, 40, .3, 900, 3800, .8), .3, .02)], -19)
for v in (1, 2): r = R('kap', v); E[f'kap{v}'] = oda(karis([(deri(r, 200, .06, .003), .8, 0), (ruzgar(r, .16, 900, 2400), .25, 0)] + [(marimba(m, .8, .3), .5, .03 + .07 * j) for j, m in enumerate(((72, 79), (74, 81))[v - 1])]), 0, -17)
E['kaptirdi'] = oda(karis([(tok(180, .07, .6), .5, 0), (marimba(67, .6, .3), .5, .02), (marimba(64, .55, .35), .5, .13)]), 0, -22)
for v in (1, 2): r = R('hop', v); f = 250 + 40 * v; E[f'hop{v}'] = oda(karis([(tepe(kayan(f, f * 2.6, .22, .7) * np.sin(np.pi * T(.22) / .22) ** .7), .6, 0), (ruzgar(r, .34, 700, 3000), .4, 0)] + [(can(m, .5, .9), .16, .16 + .05 * j) for j, m in enumerate((83, 88, 91, 95))]), 0, -16)
E['geliyor'] = oda(karis([(marimba(m, .6, .22), .5, .11 * j) for j, m in enumerate((60, 63, 60))]), 0, -22)
for v in (1, 2): r = R('pop', v); f = 150 + 18 * v; E[f'popo{v}'] = bicim([(tok(120, .12, .9), .9, .02), (boing(f, f * 2.1, .5, 9.5, .20, .5), .85, .03), (toz(r, .16, 300, 1900), .4, .02), (tepe(kayan(720, 260, .16, .8) * np.sin(np.pi * T(.16) / .16)), .22, 0)], -16.5)
# ---- düdük: içinde bilye dönen, yumuşatılmış ----
def duduk(L):
    y = []; r = R('dud')
    for d, sn in L:
        t = T(sn); f = 2080 * (1 + .012 * np.sin(2 * np.pi * 31 * t)) * (1 - .05 * np.exp(-t * 60)); z = np.clip(t / .012, 0, 1) * np.clip((sn - t) / .035, 0, 1); b = 1 - .42 * (.5 + .5 * np.sin(2 * np.pi * 31 * t)); y.append(((sweep(f) + .5 * sweep(f * 1.19) + .10 * sweep(f * 2) + .12 * bp(r.standard_normal(len(t)), 1500, 4200)) * z * b, .6, d))
    return oda(karis(y), 0, -19)
E['duduk_bas'] = duduk(((0, .50),)); E['duduk_kisa'] = duduk(((0, .16), (.24, .30))); E['duduk_son'] = duduk(((0, .22), (.32, .22), (.64, .75)))
# ---- yıldız şutu ----
E['yildiz_dol'] = oda(karis([(can(m, .6, 1.3), .4, j * .07) for j, m in enumerate((79, 83, 86, 91, 95, 98))] + [(kalimba(m, .8), .5, j * .07) for j, m in enumerate((67, 71, 74, 79, 83, 86))]), 0, -16.5)
r = R('yst'); E['yildiz_sut'] = oda(karis([(deri(r, 80, .24, .012), .9, .42), (tepe(kayan(180, 1250, .42, 1.6, .02, 13) * np.linspace(0, 1, n_(.42)) ** 1.4), .4, 0), (ruzgar(r, .46, 400, 4200), .45, 0), (ruzgar(r, 1.0, 3200, 800, 1.8), .5, .42)] + [(can(m, .6, 1.4), .24, .44 + .045 * j) for j, m in enumerate((103, 100, 98, 95, 91, 95, 98, 103, 107))] + [(kalimba(m, .8), .4, .42) for m in (67, 74, 79, 83)]), 0, -13.5)
# ---- kutlama ----
def zafer(M, bas_n, b, vur, zil_, hedef, son=()):
    return oda(karis([(pirinc(midi(n), .7, d * b * .85), .48, t * b) for t, n, d in M] + [(pirinc(midi(n) - (3 if midi(n) % 12 in (0, 7, 2) else 4), .5, d * b * .85), .24, t * b) for t, n, d in M] + [(marimba(midi(n), .85, .6), .5, t * b) for t, n, d in M] + [(can(midi(n) + 12, .5), .15, t * b) for t, n, d in M] + [(bas(midi(n), .9, .5), .8, t * b) for t, n in bas_n] + [(davul(95, .9), .7, t * b) for t in vur] + [(alkis(.6, R('k', t)), .42, t * b) for t in vur[1::2]] + [(tef(.5), .32, t * b) for t in zil_] + [(can(m, .5, 1.4), .14, (vur[-1] + .2 + j * .2) * b) for j, m in enumerate(son)]), 0, hedef)
h = .25   # 120 vuruş: gol müziği sevinç döngüsüne tam ölçüde bağlanır (2 sn)
E['golmuz'] = zafer([(0, 'G4', 1), (1, 'C5', 1), (2, 'E5', 1), (3, 'G5', 2), (5, 'E5', 1), (6, 'G5', 2)], [(0, 'C3'), (3, 'C3'), (5, 'G3'), (6, 'C3')], h, (0, 3, 5, 6), np.arange(0, 8), -14.5, (91, 96, 100, 103))
E['golonlar'] = oda(karis([(marimba(m, .7, .45), .6, .16 * j) for j, m in enumerate((67, 71, 69, 72))] + [(kalimba(m - 12, .6), .4, .16 * j) for j, m in enumerate((67, 71, 69, 72))] + [(tef(.4), .2, .48)]), 0, -19)
E['kupa'] = zafer([(0, 'G4', .5), (.5, 'G4', .5), (1, 'C5', 1.5), (2.5, 'E5', .5), (3, 'D5', .5), (3.5, 'C5', .5), (4, 'F5', 1.5), (5.5, 'A5', .5), (6, 'G5', 1), (7, 'E5', 1), (8, 'A5', .5), (8.5, 'G5', .5), (9, 'F5', .5), (9.5, 'D5', .5), (10, 'G5', 1), (11, 'B5', 1), (12, 'C6', 3)], [(0, 'G2'), (1, 'C3'), (3, 'G3'), (4, 'F3'), (6, 'C3'), (8, 'D3'), (10, 'G2'), (12, 'C3')], .5, (0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12), np.arange(0, 13, .5), -14.5, (91, 96, 100, 103, 108, 100, 103, 108))
E['kupa_onlar'] = oda(karis([(marimba(m, .75, .5), .55, d * .5) for d, m in ((0, 67), (.5, 71), (1, 74), (2, 72), (2.5, 69), (3, 67), (4, 71), (4.5, 74), (5, 79))] + [(ukulele(m, .6), .35, d) for d, a in ((0, (59, 62, 67)), (1, (60, 64, 69)), (2, (59, 62, 67))) for m in a] + [(can(m, .4), .12, 2.5 + .08 * j) for j, m in enumerate((86, 91, 95))]), 0, -17.5)
E['yenitop'] = oda(karis([(ruzgar(R('ytp'), .6, 500, 3400), .3, 0), (tik(R('yt'), .006, 2000), .4, .55), (boing(240, 520, .4, 10, .14), .5, .55)] + [(pirinc(m, .7, .5), .3, .58) for m in (60, 64, 67, 72)] + [(can(m, .6, 1.5), .3, .6 + .06 * j) for j, m in enumerate((84, 88, 91, 96, 100, 103))]), 0, -15.5)
for v in (1, 2): r = R('kon', v); E[f'konfeti{v}'] = bicim([(tok(190, .06, 2), .8, 0), (cit(r, 60, .4, 2500, 9000, 1.0), .5, .02), (sprey(r, .3, 3000), .25, 0)], -20)
for v in (1, 2, 3, 4): N = ((72, 76, 79), (76, 79, 84), (79, 76, 84), (74, 79, 83))[v - 1]; E[f'dans{v}'] = oda(karis([(boing(210 + 40 * v, 420 + 60 * v, .26, 12, .13), .55, 0)] + [(marimba(m, .85, .35), .55, .02 + .0625 * j) for j, m in enumerate(N)] + [(can(N[-1] + 12, .5, .8), .15, .15)]), 0, -17)
# ---- tribün: yüzlerce küçük sesin karışımı ----
def koro(r, adet, sn, f0, f1, unlu, giris, cikis, yay=.35, boy=1.0):
    y = np.zeros(n_(sn + .4)); B = []
    for i in range(14):
        f = r.uniform(f0, f1); L = r.uniform(.55, .95) * sn; g = r.uniform(.9, 1.15); u = unlu[i % len(unlu)]; B.append(yavru([(0, f * .9), (L * .25, f * g), (L * .7, f * r.uniform(.96, 1.08)), (L, f * .8)], [(0, u, 0), (.05, u, .9), (L * .75, u, .8), (L, u, 0)], boy * r.uniform(.9, 1.12), .12, r.uniform(4, 7), .22, 300 + i))
    for i in range(adet): x = B[int(r.integers(14))]; q = r.uniform(.93, 1.07); x = np.interp(np.arange(0, len(x) - 1, q), np.arange(len(x)), x); koy(y, x, r.random() * yay * sn * .6, r.uniform(.3, 1))
    t = np.arange(len(y)) / SR; n = tepe(bp(r.standard_normal(len(y)), 500, 3000, 1)); return salon(tepe(tepe(y) + .28 * n) * np.interp(t, (0, giris, cikis, sn, sn + .4), (0, 1, .85, .12, 0)), .9, .3, 4200)
for v in (1, 2, 3): r = R('gols', v); E[f'golses{v}'] = kenar(bicim([(koro(r, 60, 2.6, 230, 470, 'eeaei', .16, 1.7), 1, 0)], -17), .004, .4)
E['golses_kucuk'] = kenar(bicim([(koro(R('gk'), 22, 1.5, 300, 520, 'eai', .12, .8), 1, 0)], -21), .004, .3)
for v in (1, 2): E[f'uuu{v}'] = kenar(bicim([(koro(R('uuu', v), 40, 1.5, 210, 400, 'uuou', .22, .8), 1, 0)], -20), .006, .3)
def elle(r, sn, an, saci=.02):   # an: alkışların zamanı; her birinde onlarca el
    y = np.zeros(n_(sn + .3)); B = [alkis(.7, np.random.default_rng(400 + j))[:n_(.09)] * np.exp(-T(.09)[:n_(.09)] * 28) for j in range(16)]
    for d, g, kac in an:
        for j in range(kac): koy(y, B[int(r.integers(16))], max(0, d + saci * r.standard_normal()), g * r.uniform(.3, 1))
    return yankili(y, .2, .6, .22)
r = R('alk'); E['alkis'] = kenar(bicim([(elle(r, 2.4, [(x, np.interp(x, (0, .3, 1.6, 2.4), (.4, 1, .8, .1)), 1) for x in np.sort(r.uniform(0, 2.4, 150))]), 1, 0)], -20), .004, .3)
E['ritim'] = kenar(bicim([(elle(R('rit'), 4.0, [(d * .5, 1, 14) for d in (0, 1, 2, 2.5, 3, 4, 5, 6, 6.5, 7)], .013), 1, 0)] + [(davul(95, .8), .28, d * .5) for d in (0, 1, 2, 2.5, 3, 4, 5, 6, 6.5, 7)], -21), .002, .1)   # 120 vuruş: tak tak tak-tak-tak
# ---- karakterler (sözsüz) ----
def ses(N, A, hedef=-18, boy=1.0, pz=0, hv=.05, th=1, tit=6): return bicim([(salon(gir(yavru(N, A, boy, pz, tit, hv, th)), .35, .14), 1, 0)], hedef)
def hece(L, sesli, ara=0.0):
    """[(süre, f0, f1, ünlü)] → art arda, dudakla ayrılmış heceler"""
    N, A, t = [], [], 0.0
    for sn, a, b, u in L: N += [(t, a), (t + sn * .9, b)]; A += [(t, u, 0), (t + min(.03, sn * .2), u, 1), (t + sn * .7, u, .8), (t + sn * .95, sesli, .04)]; t += sn + ara
    N.append((t + .01, L[-1][2])); A.append((t + .01, sesli, 0)); return N, A
P = 1.12
def kik(n, f, th, boy=P): N, A = hece([(.105, f * 1.12 * (1 - .03 * j + .08 * (j % 2)), f * .92, 'i' if j % 2 else 'e') for j in range(n)], 'e', .012); return ses(N, A, -19, boy, 0, .16, th)
E['feza_kikir1'] = kik(4, 430, 17, 1.04); E['feza_kikir2'] = kik(5, 400, 18, 1.04)
for v, N in enumerate(([(.42, 380, 520, 'e')], [(.14, 370, 460, 'o'), (.34, 430, 540, 'e')], [(.12, 400, 470, 'a'), (.12, 400, 480, 'a'), (.3, 440, 500, 'a')]), 1): E[f'feza_sevin{v}'] = ses(*hece(N, 'i' if v < 3 else 'm', .02), -18.5, 1.04, 0, .08, 30 + v, 5)
E['feza_guc1'] = ses([(0, 330), (.06, 440), (.2, 340)], [(0, 'a', 0), (.015, 'a', .9), (.12, 'a', .6), (.2, 'm', 0)], -21, 1.04, .05, .14, 34, 8); E['feza_guc2'] = ses([(0, 350), (.05, 470), (.17, 380)], [(0, 'e', 0), (.015, 'e', .9), (.1, 'e', .6), (.17, 'm', 0)], -21, 1.04, .05, .14, 35, 8)
for v, N in enumerate(([(.13, 480, 620, 'i'), (.13, 520, 700, 'i'), (.34, 560, 860, 'a')], [(.16, 520, 760, 'a'), (.30, 700, 880, 'i')]), 1): E[f'piril_sevin{v}'] = ses(*hece(N, 'e', .02), -18, P, 0, .05, 20 + v, 7)
def hav(f, th, sn=.17): return bicim([(salon(gir(yavru([(0, f * .8), (.03, f * 1.5), (.09, f * 1.2), (sn, f * .62)], [(0, 'u', 0), (.012, 'o', .9), (.05, 'a', 1), (sn * .7, 'o', .7), (sn, 'u', 0)], .82, .35, 4, .22, th)), .35, .14), 1, 0), (tok(f * .6, .05, .8), .25, 0)], -17.5)
E['bilbo_hav1'] = hav(290, 40); E['bilbo_hav2'] = hav(320, 41, .15); a, b = hav(300, 42, .14), hav(335, 43, .16); E['bilbo_hav3'] = bicim([(a, .9, 0), (b, 1, .21)], -17.5)
E['bilbo_sevin1'] = bicim([(hav(330, 44, .13), .8, 0), (hav(360, 45, .13), .9, .17), (yavru([(0, 420), (.2, 620), (.45, 480)], [(0, 'm', 0), (.04, 'm', .8), (.2, 'i', .6), (.45, 'm', 0)], .9, .05, 7, .1, 46), .5, .38)], -18); E['bilbo_sevin2'] = bicim([(yavru([(0, 400), (.15, 560), (.3, 430), (.5, 600)], [(0, 'm', 0), (.04, 'u', .7), (.2, 'u', .5), (.35, 'u', .8), (.5, 'm', 0)], .88, .08, 7, .1, 47), .7, 0), (hav(340, 48, .14), .9, .55)], -18)
RAK = {
 'penguen': (lambda v: yavru(*hece([(.10, 440, 500, 'a'), (.10, 470, 540, 'a'), (.26, 500, (640, 600)[v], 'e')], 'm', .03), .95, .42, 5, .1, 62 + v), lambda v: yavru(*hece([(.13, 520, 430, 'a'), (.24, 440, 300, 'a')], 'm', .03), .92, .5, 5, .1, 60 + v)),
 'ayi': (lambda v: yavru(*hece([(.2, 250, 320, 'o'), (.4, 300, (400, 370)[v], 'a')], 'm', .03), .90, .08, 5, .08, 67 + v), lambda v: yavru([(0, 300), (.12, 380), (.5, 210)], [(0, 'o', 0), (.03, 'o', .9), (.3, 'u', .7), (.5, 'm', 0)], .88, .10, 5, .10, 65 + v)),
 'tavsan': (lambda v: yavru(*hece([(.08, 740, 860, 'i'), (.08, 800, 920, 'i'), (.08, 860, 980, 'i'), (.2, 900, (1100, 1020)[v], 'i')], 'e', .03), 1.25, 0, 7, .12, 74 + v), lambda v: yavru(*hece([(.10, 900, 980, 'i'), (.24, 860, 560, 'u')], 'e', .03), 1.25, 0, 6, .14, 72 + v))}
for ad, (sev, sas) in RAK.items():
    for v in (0, 1): E[f'sev_{ad}{v + 1}'] = bicim([(yankili(tepe(sev(v))), 1, 0)], -18); E[f'sas_{ad}{v + 1}'] = bicim([(yankili(tepe(sas(v))), 1, 0)], -19)
E['kopek_op'] = bicim([(ezik(R('op'), .09, 900, 2200, 2), .7, 0), (tik(R('op2'), .006, 1200), .5, .085), (hav(330, 44, .13), .6, .28)], -20)
# ---- ayak sesi: yere göre ----
for v in (1, 2, 3): r = R('ay', v); E[f'adim_cim{v}'] = bicim([(tok(118 + 12 * v, .04, .6), .5, 0), (toz(r, .06, 700, 3600), .5, 0)], -27); E[f'adim_kar{v}'] = bicim([(cit(r, 34, .07, 900, 3800, .8), .8, 0), (tok(130 + 10 * v, .04, .4), .3, 0)], -27)
# ---- sürprizler ----
r = R('bal'); E['recel'] = oda(karis([(tok(150, .12, .9), .8, 0), (cubuk(r, 340, TAS, .10, .6, .6), .4, 0), (kabar(r, 9, .9, 170, 420, .06), .8, .15), (ezik(r, .8, 300, 900, 1.6), .45, .12), (boing(130, 90, .5, 5, .18), .35, .5)]), 0, -17)
for v in (1, 2): r = R('yap', v); E[f'yapis{v}'] = bicim([(ezik(r, .15, 380, 1500, 2), .7, 0), (kabar(r, 3, .10, 260, 600, .03), .5, .04)], -23)
r = R('krt'); sn = 2.6; t = T(sn); z = np.sin(np.pi * t / sn) ** .8; E['kartopu'] = kenar(bicim([(tepe(lp(r.standard_normal(len(t)), 240) * z * (1 + .5 * np.sin(2 * np.pi * 3.1 * t))), .9, 0), (tepe(bp(r.standard_normal(len(t)), 260, 1500, 1) * z * (1 + .6 * np.sin(2 * np.pi * 3.1 * t + 1))), .5, 0), (cit(r, 160, 2.2, 900, 4200, 1.6), .4, .1)], -18), .05, .4)
r = R('hvc'); E['havuc'] = oda(karis([(cit(r, 70, .4, 300, 2200, .8), .7, 0), (tok(95, .18, 1.2), .7, 0), (tepe(kayan(140, 620, .5, .8, .03, 9) * np.sin(np.pi * T(.5) / .5) ** .6), .4, .1), (boing(260, 380, .6, 9, .20), .8, .5)]), 0, -16.5)
for v in (1, 2): f = 190 + 26 * v; E[f'boing{v}'] = oda(karis([(tok(150, .07, .8), .5, 0), (boing(f, f * 2.2, .5, 9, .2, .5), .9, 0)]), 0, -16)
E['altin'] = oda(karis([(can(m, .6, 1.8), .32, .10 * j) for j, m in enumerate((84, 88, 91, 95, 96))] + [(pirinc(m, .6, .9), .26, .5) for m in (60, 64, 67)] + [(ruzgar(R('alt'), .8, 600, 3000), .15, 0)]), 0, -17)
E['hazirol'] = oda(karis([(davul(82, .95, .4), .9, d) for d in (0, .25, .5, 1.0)] + [(pirinc(m, .6, .2), .28, d) for d in (0, .25, .5) for m in (55, 62)] + [(pirinc(m, .75, .8), .32, 1.0) for m in (55, 62, 67, 71)] + [(can(m, .5), .14, 1.05 + .06 * j) for j, m in enumerate((86, 91, 95))]), 0, -16)
# ---- arayüz ----
E['saniye'] = bicim([(tahta(1250, .6), .7, 0), (marimba(72, .5, .15), .3, 0)], -22)
E['dugme1'] = bicim([(marimba(79, .7, .3), .8, 0), (tahta(1500, .5), .35, 0)], -19); E['dugme2'] = bicim([(marimba(74, .7, .3), .8, 0), (tahta(1250, .5), .35, 0)], -19.5)
E['ac'] = bicim([(ruzgar(R('ac'), .22, 700, 2400), .30, 0), (marimba(74, .6, .3), .5, .03), (marimba(79, .65, .35), .55, .11)], -20); E['kapat'] = bicim([(ruzgar(R('kp'), .2, 2200, 700), .28, 0), (marimba(79, .6, .3), .5, .02), (marimba(74, .55, .3), .5, .10)], -21)
E['baslat'] = oda(karis([(marimba(m, .85, .6), .8, j * .07) for j, m in enumerate((67, 72, 76, 79, 84))] + [(ukulele(m, .7), .4, .35) for m in (67, 72, 76, 79)] + [(can(96, .5), .2, .35), (ruzgar(R('bas'), .5, 500, 2600), .2, 0)]), 0, -16)
E['silme'] = bicim([(ruzgar(R('sil'), .42, 500, 2800, 1.7), .7, 0), (deri(R('sil2'), 190, .06, .003), .5, .30)], -19)
E['film'] = bicim([(cit(R('flm'), 22, .3, 1800, 5200, 2.0), .4, 0), (tepe(kayan(700, 340, .3, .8) * np.sin(np.pi * T(.3) / .3)), .3, 0)], -22)
E['topsec'] = oda(karis([(boing(230, 460, .28, 12, .12), .5, 0), (marimba(76, .8, .3), .5, .05), (marimba(83, .8, .35), .5, .12)]), 0, -18)
# ---- tribün uğultusu: çok hafif döngü ----
def dongu(y, g=1.0):   # sonu başına yumuşakça karışır
    k = n_(1.0); a = np.linspace(0, np.pi / 2, k); y = y.copy(); y[:k] = y[:k] * np.sin(a) + y[-k:] * np.cos(a); return y[:-k]
def esinti(r, sn, a, b, ders=.6): t = T(sn); m = 1 + ders * lp(np.pad(r.standard_normal(len(t)), 0), .35, 1) * 90; return tepe(bp(r.standard_normal(len(t)), a, b, 1) * np.clip(m, .15, 2.2))
def ortam(ad, sn, kat, hedef=-26):
    y = dongu(karis(kat)[:n_(sn + 1)]); y = np.tanh(y * 1.1); y = y * db(hedef - lufs(y)); E['ortam_' + ad] = sinirla(y, -6)
def cik(f, r): n = int(r.integers(2, 5)); return karis([(tepe(kayan(f * r.uniform(.95, 1.1), f * r.uniform(1.1, 1.35), .07, 1) * np.sin(np.pi * T(.07) / .07) ** 1.3), r.uniform(.6, 1), .11 * j) for j in range(n)])
r = R('trb'); ortam('tribun', 14, [(esinti(r, 15, 260, 1300, .5), .55, 0)] + [(tepe(lp(yavru([(0, f), (.2, f * 1.1), (.5, f * .9)], [(0, u, 0), (.06, u, .8), (.4, u, .6), (.5, u, 0)], r.uniform(.9, 1.15), .1, 5, .2, 500 + j), 1800)), r.uniform(.03, .10), d) for j, (d, f, u) in enumerate(zip(np.sort(r.uniform(.2, 14, 46)), r.uniform(210, 460, 46), r.choice(list('aeiou'), 46)))], -30)
E = {k: v if k.startswith('ortam_') else kirp(v) for k, v in E.items()}
if __name__ == '__main__':
    if '--tayf' in sys.argv:
        L = [(a, x) for a, x in E.items() if not a.startswith('ortam')]
        for i in range(0, len(L), 42): tayf(os.path.join(ATO, '..', f'tayf{i // 42 + 1}.png'), L[i:i + 42], kol=7)
    D = {}
    for a, x in E.items():
        assert np.isfinite(x).all() and np.abs(x).max() < .99, a
        D[a] = mp3('e_' + a, x, 40 if a.startswith('ortam_') else 64 if len(x) < SR * .9 else 80, 32000 if a.startswith('ortam_') else 44100)
    paket('efekt.js', 'SES_EFEKT', D, 'uretim/efekt.py yazar; elle değiştirme. Bütün efektler hesapla üretildi (mp3, base64).'); print(len(D), 'ses, toplam', round(sum(len(x) for x in E.values()) / SR, 1), 'sn')
    for a, x in E.items(): print(f"{a:16} {len(x) / SR:5.2f} sn {lufs(x, True):6.1f} L küçük hoparlörde {lufs(hp(x, 300, 4), True):6.1f} tepe {20 * np.log10(np.abs(x).max() + 1e-9):5.1f}")
