"""Feza Futbol – özgün müzik → sesler/muzik_<ad>.js     python muzik.py [ad …] [--tayf]
Hepsi 120 vuruş (sevinç dansları da bu vuruşa oturur). Aynı anda dönen iki katman: a eşlik, b ezgi (oyunun gidişine göre açılıp kısılır).
 giris  do: ıslık gibi flüt + marimba, tribün alkışlı marş     orman fa: marimba, tumba, tahta blok (ayıcıklar)
 kar    re: müzik kutusu, pizzicato, çıngırak (penguenler)     bahce sol: ukulele, hoplayan flüt (tavşanlar)
 sevinc do: oyuncak trompet + tuba + alkış, 16 sn dans döngüsü"""
from yapi import *
PAY = .15   # dikişsiz döngü: dosyanın başına sondan, sonuna baştan bu kadar eklenir (ses.js PAY ile aynı)
class Parca:
    def __init__(s, bpm, vurus, salinim=.0, tohum=1): s.b = 60 / bpm; s.v = vurus; s.N = n_(vurus * s.b); s.sal = salinim; s.K = {}; s.r = np.random.default_rng(tohum); s.bel = {}
    def an(s, t): f = t % 1; k = .5 + s.sal; return (int(t) + (f / .5 * k if f <= .5 else k + (f - .5) / .5 * (1 - k))) * s.b
    def cal(s, kat, f, t, m, g=.7, kaz=1., pan=0., oda=.2, sn=None, oynak=.006):
        g = float(np.clip(g * (1 + .09 * s.r.standard_normal()), .08, 1)); q = round(g * 6) / 6 or .12; a = (f.__name__, m, q, None if sn is None else round(sn, 2))
        if a not in s.bel: s.bel[a] = f(m, q) if sn is None else f(m, q, sn)
        x = s.bel[a] * g / q * kaz; K = s.K.setdefault(kat, [np.zeros((2, s.N + n_(6))) for _ in (0, 1)]); z = max(0, s.an(t) + oynak * s.r.uniform(-1, 1)); p = (pan + 1) * np.pi / 4; X = np.array([x * np.cos(p), x * np.sin(p)]) * 1.41; koy(K[0], X, z); koy(K[1], X, z, oda)
    def bitir(s, hedef, fark=2):   # fark: ezgi eşlikten kaç dB önde
        Y = {}
        for k, (kuru, oda) in s.K.items():
            y = kuru + (salon(oda, 1.2, 1.0, 5500, 9) - oda); z = y[:, :s.N].copy(); q = y[:, s.N:]; z[:, :q.shape[1]] += q; z = hp(np.tile(z, 2), 45); Y[k] = z[:, s.N:2 * s.N]
        Y['b'] = Y['b'] * db(lufs(Y['a']) + fark - lufs(Y['b'])); g = db(hedef - lufs(sum(Y.values()))); return {k: v * g for k, v in Y.items()}
KOK = {'C': 0, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}
def akor(a):
    k = a[:2] if a[:2] in KOK else a[0]; e = a[len(k):]; r = KOK[k]; return r, [r % 12, (r + (3 if e.startswith('m') else 4)) % 12, (r + 7) % 12] + ([(r + 10) % 12] if e.endswith('7') else [])
def yakin(p, orta): return min((orta + d for d in range(-6, 7)), key=lambda n: ((n - p) % 12 != 0, abs(n - orta)))
def ses3(a, orta=62):   # akorun orta bölgede, birbirine yakın üç sesi
    p = akor(a)[1]; q = [p[0], p[1], p[3]] if len(p) > 3 else p; return sorted(yakin(x, orta) for x in q)
def kokb(a, alt=38): r = akor(a)[0]; return next(n for n in range(alt, alt + 12) if n % 12 == r)
def besb(a, alt=38): k = kokb(a, alt); return k + 7 if k + 7 < alt + 12 else k - 5
def uke(a):   # ukulele parmakları: g c e a tellerinde akorun en yakın sesleri
    p = akor(a)[1]; return [min((n for n in range(b, b + 6) if n % 12 in p), default=b) for b in (67, 60, 64, 69)]
def yari(a): return a if isinstance(a, tuple) else (a, a)
def dizi(L, t0=0):
    o = []; t = t0
    for q in L.split():
        n, d = q.split(':'); d = float(d)
        if n != '-': o.append((t, midi(n), d))
        t += d
    return o, t
def ezgi(L, AKOR, V, ad):
    o, t = dizi(L); assert abs(t - V * len(AKOR)) < 1e-6, (ad, t, V * len(AKOR)); u = top = 0
    for x, m, d in o:
        if x % (V / 2 if V != 3 else 3) == 0 or d >= 1.5: a = yari(AKOR[int(x // V)])[int(x % V >= V / 2)]; top += 1; u += m % 12 in akor(a)[1]
    print(ad, 'ezginin güçlü vuruşlarında akora oturan nota: %d/%d' % (u, top)); return o
def ikinci(m, a, enaz=3): p = akor(a)[1]; return next(m - x for x in range(enaz, 13) if (m - x) % 12 in p)
# ---- parçaya giren çalgılar
def vuru(m, g):
    a, y = m; T4 = uke(a); o = np.zeros(n_(.62)); L = T4 if y > 0 else T4[::-1][:3]; [koy(o, ukulele(n, g * (1 - .08 * i), .6, i), i * (.011 if y > 0 else .008)) for i, n in enumerate(L)]; return kenar(hp(o, 220) if y < 0 else o, .0005, .06)
def davulf(m, g): return davul(m, g)
def bas_(m, g, sn): return bas(m, g, sn)
def sal_(m, g): return salla(g, np.random.default_rng(m))
def tef_(m, g): return tef(g, np.random.default_rng(m))
def alk_(m, g): return alkis(g, np.random.default_rng(m))
def tah_(m, g): return tahta(m, g)
def zil_(m, g): return zil(g, np.random.default_rng(m))
def tum_(m, g): x = tumba(); h = 2 ** (m / 12); return np.interp(np.arange(0, len(x) - 1, h), np.arange(len(x)), x) * g
def flu_(m, g, sn): return flut(m, g, sn)
def yay_(m, g, sn): return yayli(m, sn) * g
def pir_(m, g, sn): return pirinc(m, g, sn)
def pizz(m, g): return lp(tel(m, g, .5, .30, .985, 9, .25), 3200) * .9
def oyp(m, g):   # oyuncak piyano
    f = hz(m); t = T(.7); y = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * d) for k, a, d in ((1, 1, 7), (2.01, .35, 9), (3.03, .16 * g + .05, 13), (5.9, .14 * g, 30)) if f * k < 15000); return kenar(y * g, .001, .06)
def tuba(m, g, sn): x = pirinc(m, g, sn); return lp(x, 700) * 1.7
def fir_(m, g): t = T(.16); return hp(np.random.default_rng(m).standard_normal(len(t)), 3200) * np.exp(-t * 26) * np.clip(t / .01, 0, 1) * g * .5
def davulseti(p, t, i, g=.55):   # yumuşak yürüyüş: güm tak güm-güm tak
    for d, q in ((0, 1), (2, .8), (2.5, .5)): p.cal('a', davulf, t + d, 92, g * q + .1, .6, 0, .08)
    for d in (1, 3): p.cal('a', alk_, t + d, 5 + i % 4, .5, .22, -.2, .25)
def giris():
    A = ['C', 'G', 'Am', 'F', 'C', 'G', ('F', 'G'), 'C', 'F', 'C', 'G', 'Am', 'F', 'C', ('Dm', 'G'), 'C']; p = Parca(120, 64, .03, 21)
    M = ezgi("G5:.5 G5:.5 E5:.5 G5:.5 C6:1 G5:1 B5:.5 A5:.5 G5:.5 D5:.5 G5:2 C6:.5 C6:.5 B5:.5 A5:.5 E5:1 A5:1 A5:.5 C6:.5 A5:.5 G5:.5 F5:2 G5:.5 G5:.5 E5:.5 G5:.5 C6:1 G5:1 B5:.5 C6:.5 D6:.5 B5:.5 G5:1 D5:1 F5:.5 A5:.5 C6:1 B5:.5 A5:.5 G5:1 C6:1 E6:.5 C6:1.5 -:1 "
             "A5:1.5 C6:.5 F6:1 C6:1 E6:.5 D6:.5 C6:.5 G5:.5 E5:2 D5:.5 G5:.5 B5:.5 D6:.5 B5:1 G5:1 C6:1 A5:.5 E5:.5 A5:2 F5:.5 A5:.5 C6:.5 F6:.5 E6:1 C6:1 G5:.5 C6:.5 E6:1 D6:.5 C6:.5 G5:1 A5:.5 F5:.5 D5:1 G5:.5 B5:.5 D6:1 C6:1 G5:.5 C6:1.5 -:1", A, 4, 'giris')
    for i, a in enumerate(A):
        t = i * 4; davulseti(p, t, i, .5)
        for y, k in enumerate(yari(a)):
            u = t + y * 2; p.cal('a', bas_, u, kokb(k), .75, .8, 0, .08, .42); p.cal('a', bas_, u + 1, besb(k), .55, .65, 0, .08, .36)
            for d, yn, g in ((.5, 1, .5), (1, -1, .35), (1.5, 1, .55)): p.cal('a', vuru, u + d, (k, yn), g, .42, .28, .16)
        for j in range(8): p.cal('a', sal_, t + j * .5, 1 + (i + j) % 5, .5 if j % 2 else .28, .32, -.42, .1)
        if i % 4 == 3: [p.cal('a', alk_, t + d, 9, .7, .36, .15, .35) for d in (2, 2.5, 3, 3.5)]; [p.cal('a', can, t + 2 + j * .5, n + 24, .35, .07, .4, .6) for j, n in enumerate(ses3(yari(a)[1]))]
    for t, m, d in M:
        p.cal('b', marimba, t, m, .8 if t % 1 == 0 else .66, .46, -.12, .22); p.cal('b', flu_, t, m, .6, .28, .15, .34, d * .5 * .95)
        if t >= 32 and d >= 1: p.cal('b', pir_, t, ikinci(m, yari(A[int(t // 4)])[int(t % 4 >= 2)]), .5, .2, .3, .3, d * .5 * .9)
    return p, -19.5
def orman():
    AA = ['F', 'Bb', 'F', 'C', 'Dm', 'Bb', 'C', 'F']; A = AA + ['Bb', 'F', 'C', 'Dm', 'Bb', 'F', ('Gm', 'C'), 'F'] + AA; p = Parca(120, 96, .05, 22)
    MA = "F5:.5 A5:.5 C6:.5 A5:.5 F5:1 C5:1 D5:.5 F5:.5 Bb5:1 A5:.5 F5:.5 D5:1 C5:.5 F5:.5 A5:.5 F5:.5 C6:1.5 -:.5 G5:.5 Bb5:.5 G5:.5 E5:.5 C5:2 D5:.5 F5:.5 A5:.5 D6:.5 C6:.5 A5:.5 F5:1 Bb5:.5 D6:.5 Bb5:.5 F5:.5 G5:1 F5:1 E5:.5 G5:.5 C6:.5 E5:.5 G5:1 E5:1 F5:1 A5:.5 F5:1.5 -:1 "
    M = ezgi(MA + "D6:1 Bb5:.5 D6:.5 F6:1 D6:1 C6:.5 A5:.5 F5:.5 A5:.5 C6:2 E6:1 C6:.5 G5:.5 E5:1 G5:1 F5:.5 A5:.5 D6:1 A5:2 Bb5:.5 C6:.5 D6:.5 Bb5:.5 F5:1 D6:1 C6:1 A5:.5 F5:.5 A5:1 C6:1 Bb5:.5 G5:.5 D5:1 E5:.5 G5:.5 C6:1 A5:1 F5:2 -:1 " + MA, A, 4, 'orman')
    for i, a in enumerate(A):
        t = i * 4
        for y, k in enumerate(yari(a)): u = t + y * 2; p.cal('a', tuba, u, kokb(k, 34) if y == 0 or isinstance(a, tuple) else besb(k, 34), .7, .55, 0, .1, .24); [p.cal('a', pizz, u + 1, n, .55, .40, x, .22) for n, x in zip(ses3(k, 60), (-.3, 0, .3))]; p.cal('a', pizz, u + 1.5, ses3(k, 60)[1], .38, .32, .2, .22)
        for d, k, g in ((0, -4, .6), (1, 3, .42), (1.5, 5, .45), (2.5, -4, .5), (3, 3, .45), (3.5, 5, .48)): p.cal('a', tum_, t + d, k, g, .48, -.35, .18)
        for j in range(8): p.cal('a', sal_, t + j * .5, 1 + (i + j) % 5, .5 if j % 2 else .28, .32, .45, .1)
        for d in (1, 2.5, 3): p.cal('a', tah_, t + d, 1350 if d == 2.5 else 1100, .5, .22, .45, .35)
        p.cal('a', davulf, t, 88, .6, .5, 0, .08); p.cal('a', davulf, t + 2, 88, .5, .45, 0, .08)
    for t, m, d in M:
        b = int(t // 32); p.cal('b', marimba, t, m, .82 if t % 1 == 0 else .68, .58, -.1, .22); p.cal('b', marimba, t, m - 12, .5, .22, .15, .2)
        if b == 1: p.cal('b', flu_, t, m, .55, .24, .3, .36, d * .5 * .95)
        if b == 2: p.cal('b', kalimba, t, m, .5, .24, .3, .34)
    return p, -19
def kar():
    AA = ['D', 'G', 'A', 'D', 'Bm', 'G', 'A', 'D']; A = AA + ['G', 'D', 'Em', 'A', 'G', 'D', ('Em', 'A'), 'D'] + AA; p = Parca(120, 96, .03, 23)
    MA = "A5:1 F#5:.5 A5:.5 D6:1 A5:1 B5:.5 A5:.5 G5:1 D5:1 G5:1 A5:.5 C#6:.5 E6:1 C#6:.5 A5:.5 E5:1 F#5:1 A5:1 D5:2 D6:1 B5:.5 D6:.5 F#6:1 D6:1 B5:1 D6:.5 B5:.5 G5:2 A5:.5 B5:.5 C#6:.5 A5:.5 E5:1 C#6:1 D6:1.5 A5:.5 D6:1 -:1 "
    M = ezgi(MA + "G5:1 B5:1 D6:1.5 B5:.5 A5:.5 F#5:.5 D5:1 F#5:1 A5:1 G5:.5 B5:.5 E6:1 D6:.5 B5:.5 G5:1 E5:.5 A5:.5 C#6:1 A5:2 D6:1 B5:.5 G5:.5 B5:1 D6:1 F#6:1 D6:.5 A5:.5 F#5:1 A5:1 B5:.5 G5:.5 E5:1 A5:.5 C#6:.5 E6:1 D6:1 F#5:.5 D5:1.5 -:1 " + MA, A, 4, 'kar')
    for i, a in enumerate(A):
        t = i * 4
        for y, k in enumerate(yari(a)): u = t + y * 2; p.cal('a', bas_, u, kokb(k, 38) if y == 0 or isinstance(a, tuple) else besb(k, 38), .72, .78, 0, .1, .5); [p.cal('a', pizz, u + 1, n, .5, .40, x, .28) for n, x in zip(ses3(k, 62), (-.3, 0, .3))]; p.cal('a', pizz, u + .5, ses3(k, 62)[0], .34, .30, -.2, .28)
        for j in range(8): p.cal('a', zil_, t + j * .5, 1 + j, .55 if j % 2 == 0 else .28, .34, .45, .2)
        p.cal('a', davulf, t, 88, .55, .5, 0, .1); p.cal('a', davulf, t + 2, 88, .5, .42, 0, .1); [p.cal('a', tah_, t + d, 1750, .4, .15, -.45, .4) for d in (1, 3)]
        if 8 <= i < 16: [p.cal('a', yay_, t + 2 * y, n, .5, .10, x, .3, 1.3) for y, k in enumerate(yari(a)) for n, x in zip(ses3(k, 62), (-.4, .1, .4))]
    for t, m, d in M:
        b = int(t // 32); p.cal('b', kutu, t, m, .75 if t % 1 == 0 else .6, .5, -.1, .3)
        if b == 1: p.cal('b', flu_, t, m - 12, .55, .26, .25, .36, d * .5 * .95)
        else: p.cal('b', oyp, t, m - 12, .5, .22, .2, .25)
        if b == 2: p.cal('b', can, t, m + 12, .4, .06, .3, .5)
    return p, -19
def bahce():
    AA = ['G', 'Em', 'C', 'D', 'G', 'Em', ('C', 'D'), 'G']; A = AA + ['C', 'G', 'D', 'Em', 'C', 'G', ('Am', 'D'), 'G'] + AA; p = Parca(120, 96, .08, 24)
    MA = "D5:.5 -:.5 G5:.5 -:.5 B5:.5 A5:.5 G5:1 E5:.5 -:.5 G5:.5 -:.5 B5:1 G5:1 C6:.5 B5:.5 C6:.5 G5:.5 E5:1 G5:1 A5:.5 F#5:.5 D5:.5 F#5:.5 A5:2 B5:.5 -:.5 D6:.5 -:.5 B5:.5 A5:.5 G5:1 G5:.5 B5:.5 E6:1 B5:1 G5:1 C6:.5 B5:.5 A5:.5 C6:.5 A5:.5 F#5:.5 D5:1 G5:1 D6:.5 G5:1.5 -:1 "
    M = ezgi(MA + "E6:1 C6:.5 G5:.5 C6:1 E6:1 D6:.5 B5:.5 G5:.5 B5:.5 D6:2 A5:.5 D6:.5 F#6:1 D6:.5 A5:.5 F#5:1 G5:.5 E5:.5 B5:1 G5:2 C6:.5 D6:.5 E6:.5 C6:.5 G5:1 E5:1 B5:1 G5:.5 B5:.5 D6:1 B5:1 C6:.5 A5:.5 E5:1 F#5:.5 A5:.5 D6:1 B5:1 G5:2 -:1 " + MA, A, 4, 'bahce')
    for i, a in enumerate(A):
        t = i * 4
        for y, k in enumerate(yari(a)):
            u = t + y * 2; p.cal('a', bas_, u, kokb(k), .78, .8, 0, .06, .36); p.cal('a', bas_, u + 1.5, besb(k), .5, .6, 0, .06, .2)
            for d, yn, g in ((.5, 1, .42), (1, 1, .66), (1.5, -1, .4)): p.cal('a', vuru, u + d, (k, yn), g, .48, .28, .16)
        for j in range(8): p.cal('a', sal_, t + j * .5, 1 + (i * 8 + j) % 5, .55 if j % 2 else .3, .34, -.45, .1)
        p.cal('a', davulf, t, 94, .62, .52, 0, .08); p.cal('a', davulf, t + 2, 94, .52, .46, 0, .08); [p.cal('a', tah_, t + d, 1650, .5, .2, .5, .4) for d in (1, 3)]
        if i % 4 == 3: [p.cal('a', tah_, t + 2.5 + j * .25, (1250, 1450, 1650, 1950, 2250)[j], .4 + .05 * j, .15, .5, .4) for j in range(5)]
    for t, m, d in M:
        b = int(t // 32); p.cal('b', flu_, t, m, .68, .40, -.12, .32, max(.2, d * .5 * .85)); p.cal('b', pizz if b != 1 else marimba, t, m, .6, .42 if b != 1 else .34, .2, .24)
        if b == 2: p.cal('b', can, t, m + 12, .4, .07, .35, .5)
    return p, -19
def sevinc():
    A = ['C', 'F', 'G', 'C', 'Am', 'F', 'G', 'C']; p = Parca(120, 32, .04, 25)
    M = ezgi("C6:.5 C6:.5 G5:.5 E5:.5 G5:1 C6:1 A5:.5 A5:.5 C6:.5 A5:.5 F6:1 C6:1 B5:.5 D6:.5 B5:.5 G5:.5 D6:1 G5:1 E6:.5 D6:.5 C6:.5 G5:.5 C6:1 -:1 C6:.5 C6:.5 A5:.5 E5:.5 A5:1 C6:1 A5:.5 C6:.5 F6:.5 C6:.5 A5:1 F5:1 G5:.5 B5:.5 D6:.5 B5:.5 G6:1 D6:1 E6:.5 C6:.5 E6:.5 G6:.5 C6:1 -:1", A, 4, 'sevinc')
    for i, a in enumerate(A):
        t = i * 4
        for j in range(4): p.cal('a', davulf, t + j, 98, .85, .7, 0, .08); p.cal('a', fir_, t + j + .5, 1 + j, .6, .34, .4, .12); p.cal('a', tuba, t + j, kokb(a, 34) if j % 2 == 0 else besb(a, 34), .8, .62, 0, .1, .2); [p.cal('a', oyp, t + j + .5, n, .6, .26, x, .2) for n, x in zip(ses3(a, 63), (-.35, 0, .35))]
        for d in (1, 3): p.cal('a', alk_, t + d, 5 + i % 4, .75, .4, -.1, .28)
        p.cal('a', tef_, t + 2, 4, .5, .3, .45, .2)
        if i % 4 == 3: [p.cal('a', alk_, t + d, 8, .75, .36, .15, .3) for d in (3, 3.25, 3.5)]; [p.cal('a', pir_, t + 3, n, .7, .22, x, .3, .22) for n, x in zip(ses3(a, 67), (-.3, 0, .3))]
    for t, m, d in M:
        p.cal('b', pir_, t, m, .78, .42, -.05, .28, d * .5 * .85); p.cal('b', marimba, t, m, .85, .42, .15, .22); p.cal('b', can, t, m + 12, .45, .09, .3, .4)
        if d >= 1: p.cal('b', pir_, t, ikinci(m, A[int(t // 4)]), .6, .24, .3, .28, d * .5 * .85)
    return p, -17.5
if __name__ == '__main__':
    H = dict(giris=giris, orman=orman, kar=kar, bahce=bahce, sevinc=sevinc); sec = [a for a in sys.argv[1:] if a in H] or list(H); L = []
    for ad in sec:
        p, hedef = H[ad](); Y = p.bitir(hedef, dict(kar=2.5, sevinc=1).get(ad, 2)); k = n_(PAY); D = dict(ad=ad, s=p.N / SR, v=p.b)
        for q in 'ab':
            x = sinirla(Y[q], -2); D[q] = mp3(f'm_{ad}_{q}', np.concatenate([x[:, -k:], x, x[:, :k]], 1), 64, 32000); Y[q] = x
        z = Y['a'] + Y['b']; L.append((ad, z)); yol = os.path.join(SESLER, f'muzik_{ad}.js')
        with open(yol, 'w', encoding='utf-8', newline='\n') as f: f.write('/* uretim/muzik.py yazar; elle değiştirme. s döngü süresi, v vuruş süresi, a eşlik, b ezgi (mp3, base64). */\n(window.SES_MUZIK = window.SES_MUZIK || {})["' + ad + '"] = ' + json.dumps(D) + ';\n')
        print(f"{ad}: {D['s']:.1f} sn, {lufs(z):.1f} LUFS (eşlik {lufs(Y['a']):.1f}, ezgi {lufs(Y['b']):.1f}; küçük hoparlörde {lufs(hp(z, 300, 4)):.1f}), tepe {20 * np.log10(np.abs(z).max()):.1f} dB, dikiş {np.abs(z[:, 0] - z[:, -1]).max():.4f}, {os.path.getsize(yol) // 1024} KB", flush=True)
    if '--tayf' in sys.argv: tayf(os.path.join(ATO, '..', 'tayf_muzik.png'), L, kol=2)
