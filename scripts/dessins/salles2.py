"""Ligues de Johto, Hoenn, Sinnoh, Unys : salles 6 à 25 (mêmes dimensions que salles.py) + version Hardcore des 25 salles (hroom_n)."""
from salles import *; from props2 import *; from iles import braise, craquelures; from fxs import NS
import salles
POSE = [None]  # masque des objets posés : les fissures du Hardcore passent dessous
def note(im, p, x, y):
    if POSE[0] is None or POSE[0].shape != (im.height, im.width): POSE[0] = np.zeros((im.height, im.width), bool)
    a = np.array(p)[..., 3] > 90; h_, w_ = POSE[0].shape; X0, Y0 = max(0, x), max(0, y); X1, Y1 = min(w_, x + p.width), min(h_, y + p.height)
    if X1 > X0 and Y1 > Y0: POSE[0][Y0:Y1, X0:X1] |= a[Y0 - y:Y1 - y, X0 - x:X1 - x]
_pose = salles.pose
def pose(im, p, x, y, sh=.42): _pose(im, p, x, y, sh); note(im, p, int(x - p.width / 2), int(y - p.height))
salles.pose = pose
def nn(k, x, y, a=500, b=300, s=0): return nz(min(NS, key=lambda q: abs(q - k)), x / a + s, y / b + s * .7)
def bandes(cs, x, y, bruit=.5, k=8, y0=0, y1=WALL, a=700, b=160):
    """ciel en bandes nettes, du haut vers le bas"""
    c = np.array([rgb(q) for q in cs], float); t = (y - y0) / (y1 - y0) * len(cs) + (nn(k, x, y, a, b) - .5) * bruit * 2; return c[np.clip(t, 0, len(cs) - 1).astype(int)]
def relief(o, x, y, b, am, c, k=6, s=0, a=600): yy = b + (nn(k, x, 0 * y + .3, a, 1, s) - .5) * am * 2; m = y > yy; r = ramp(c, 1, .7); o[m] = r[3]; o[m & (y < yy + 1.6)] = r[5]; o[m & (nn(12, x, y, 200, 90, s) > .56) & (y > yy + 4)] = r[2]; return o
def eclat(o, x, y, n, cs, seed=3, y1=60, y0=6):
    g = np.random.default_rng(seed)
    for i in range(n):
        X, Y, c = int(g.integers(4, W - 4)), int(g.integers(y0, y1)), rgb(cs[i % len(cs)]); o[Y, X] = c
        if i % 7 == 0: [o.__setitem__((Y + v, X + u), np.array(c) * .6 + o[Y + v, X + u] * .4) for u, v in ((1, 0), (-1, 0), (0, 1), (0, -1))]
    return o
def mer(o, x, y, y0, c, l): r = ramp(c, 1, .7); m = y > y0; o[m] = r[np.where(nn(6, x, y, 300, 60) > .5, 3, 2)][m]; w = m & (np.sin(y * 1.5 + nn(6, x, y, 160, 90) * 9) > .8) & (nn(12, x, y, 220, 120) > .5); o[w] = rgb(l); o[m & (y < y0 + 1.4)] = r[5]; return o
def herbe(c, k=8, cs=(), n=60, tuf=150):
    def f(x, y):
        r = ramp(c, 1, .6); t = nn(k, x, y, 420, 300); o = r[np.where(t > .6, 4, np.where(t > .4, 3, 2))]; g = np.random.default_rng(5)
        for i in range(tuf): X, Y = int(g.integers(3, W - 3)), int(g.integers(WALL + 8, x.shape[0] - 3)); q = r[(1, 5, 5)[i % 3]]; o[Y, X] = q; o[Y - 1, X + 1] = q; o[Y - 1, X - 1] = q
        for i in range(n if cs else 0): X, Y = int(g.integers(3, W - 3)), int(g.integers(WALL + 8, x.shape[0] - 3)); o[Y, X] = rgb(cs[i % len(cs)]); o[Y, X + 1] = rgb(cs[i % len(cs)])
        return o
    return f
def dallage(c, mousse=None, T=26, fis=True, s=2, ta=.6):
    def f(x, y):
        r = ramp(c, 1, .55); i, j = np.floor((x - CX + T / 2) / T).astype(int), ((y - WALL) // T).astype(int); q = np.random.default_rng(s).random((40, 40))[j % 40, i % 40]; o = r[np.where(q < .25, 2, np.where(q > .75, 4, 3))]; u, v = (x - CX + T / 2) % T, (y - WALL) % T
        o[(u < 1) | (v < 1)] = r[1]; o[((u >= 1) & (u < 2) | (v >= 1) & (v < 2)) & (u >= 1) & (v >= 1)] = r[4]
        if mousse: m = nn(8, x, y, 400, 260) * .6 + nn(12, x, y, 300, 200) * .4 > ta; q = ramp(mousse, 1, .5); o[m] = q[3]; o[m & ~np.roll(m, 2, 0)] = q[4]; o[m & (nn(12, x, y, 90, 60) > .62)] = q[2]
        if fis: c_ = craquelures(W, x.shape[0], 70, 6, False)[:x.shape[0], :W]; o[(c_ < 1) & (nn(8, x, y, 300, 200, .3) > .6)] = r[1]
        return o
    return f
def damier2(a, b, T=26):
    def f(x, y): i, j = np.floor((x - CX + T / 2) / T).astype(int), ((y - WALL) // T).astype(int); A, B = ramp(a, 1, .5), ramp(b, 1, .5); q = ((i + j) % 2)[..., None]; o = np.where(q, A[3], B[3]); u, v = (x - CX + T / 2) % T, (y - WALL) % T; e = (((u < 1) | (v < 1)))[..., None]; o = np.where(e, np.where(q, A[4], B[4]), o); e = (((u >= T - 1) | (v >= T - 1)))[..., None]; return np.where(e, np.where(q, A[2], B[2]), o)
    return f
def planches2(c, H=13, L=78):
    def f(x, y): r = ramp(c, 1, .55); j = ((y - WALL) // H).astype(int); X = x + (j % 3) * 27; q = np.random.default_rng(4).random((40, 40))[j % 40, (X // L).astype(int)]; o = r[np.where(q < .3, 2, np.where(q > .75, 4, 3))]; o[(np.sin(y * 1.9 + nn(8, x, y, 160, 60) * 9) > .92)] = r[2]; o[((y - WALL) % H < 1) | (X % L < 1)] = r[1]; o[((y - WALL) % H >= 1) & ((y - WALL) % H < 2) & (X % L >= 1)] = r[4]; return o
    return f
def eau(c, l, k=60):
    def f(x, y): r = ramp(c, 1, .55); t = nn(6, x, y, 420, 300); o = r[np.where(t > .58, 4, np.where(t > .42, 3, 2))]; q = craquelures(W, x.shape[0], k, 9, False)[:x.shape[0], :W]; w = 1.7 * nn(8, x, y, 300, 200); o[q < w + .5] = o[q < w + .5] * .45 + np.array(rgb(l)) * .55; return o
    return f
def sable(c):
    def f(x, y): r = ramp(c, 1, .5); t = nn(6, x, y, 420, 300); o = r[np.where(t > .6, 4, np.where(t > .36, 3, 2))]; q = np.sin(y * .55 + nn(6, x, y, 260, 200) * 11); o[q > .94] = r[5]; return o
    return f
def paire(im, f_, x, y, sh=.42):
    for s in (-1, 1): p = f_(); pose(im, p if s < 0 else p.transpose(Image.FLIP_LEFT_RIGHT), CX + s * x, y, sh)
def colle(im, a, x, y): p = a.render() if hasattr(a, 'render') else a; im.alpha_composite(p, (int(x - p.width / 2), int(y))); note(im, p, int(x - p.width / 2), int(y)); return im
def bans(im, c, d, e, xs=(64,)):
    for X in xs:
        for s in (-1, 1): colle(im, etendard(1., c=c, d=d, e=e), CX + s * X, 10)
@prop(30, 46)
def etendard(a, g, v, c=0x4ab8e8, d=0xf4bc34, e='feuille'):
    a.add(a.R(2, 2, 26, 3.4, 1.4), 0x9a6a3a, 1.6); a.add(a.P((5, 5), (25, 5), (25, 40), (15, 33), (5, 40)), c, v=.68 + .12 * np.sin(a.X * .7)); [a.add(a.R(x, 5, 1.8, 33), d, v=.75, sep=False) for x in (6, 22.2)]; E, P_, S, R, L = a.E, a.P, a.S, a.R, a.L
    star = [(15 + r * math.sin(math.radians(36 * i)), 17 - r * math.cos(math.radians(36 * i))) for i in range(10) for r in ((7, 3)[i % 2],)]
    m = {'feuille': S((15, 8), (20, 15), (15, 26), (10, 15)), 'spirale': (E(15, 17, 7) & ~E(15, 17, 5)) | (E(16, 17, 3.6) & ~E(16.6, 17.4, 1.8)), 'etoile': P_(*star), 'goutte': S((15, 8), (20, 18), (15, 25), (10, 18)), 'points': E(15, 11, 1.9) | E(15, 17, 1.9) | E(15, 23, 1.9) | E(10.6, 17, 1.9) | E(19.4, 17, 1.9), 'coeur': S((15, 13), (18.4, 9.6), (21, 14), (15, 25), (9, 14), (11.6, 9.6)), 'gemme': P_((15, 8), (20, 16), (15, 26), (10, 16)), 'lune': E(15, 17, 7) & ~E(18.4, 15, 5.8), 'flamme': S((15, 8), (19.4, 16), (18, 24), (15, 26), (12, 24), (10.6, 17), (13.6, 15)), 'colonne': R(10, 9, 10, 2.6) | R(12, 11, 6, 12) | R(10, 22, 10, 2.6), 'roue': (E(15, 17, 7) & ~E(15, 17, 4.8)) | R(14, 9, 2, 16) | R(7, 16, 16, 2), 'epee': R(14, 8, 2.4, 13) | R(10.4, 19, 9.6, 2.2) | R(14, 21, 2.4, 5), 'eclair': P_((17, 8), (10, 18), (14.4, 18), (12.6, 27), (20, 15.4), (15.6, 15.4), (18.6, 8)), 'v': P_((9, 9), (12.6, 9), (15, 20), (17.4, 9), (21, 9), (16.6, 26), (13.4, 26)), 'pi': (E(15, 17, 7) & (a.X < 15)) | (E(15, 17, 7) & ~E(15, 17, 5.4)), 'flocon': R(14.2, 8.6, 1.8, 17) | L([(8, 13), (22, 21)], 1.8, smooth=False) | L([(8, 21), (22, 13)], 1.8, smooth=False), 'corne': P_((8, 9), (13, 15), (17, 15), (22, 9), (20, 21), (15, 26), (10, 21))}[e]; a.add(m, 0xffffff, 2.6, amb=.55)
def medaillon(r, c, d, f_): n = int(2 * r + 4); a = Art(n, n, 6); q = n / 2; a.add(a.E(q, q, r), d, 3); a.add(a.E(q, q, r - 3), c, r * .6, amb=.42); f_(a, q); return a
def anneaux(im, c, R_=(78, 92)):
    yy, xx = np.mgrid[0:im.height, 0:W]; arr = np.array(im).astype(float)
    for r in R_: e = abs(np.hypot(xx - CX, (yy - 95) * 2.6) - r) < 1.6; e &= (yy > WALL) & ((abs(xx - CX) > 22) | (yy < 100)); arr[e, :3] = arr[e, :3] * .3 + np.array(rgb(c)) * .7
    return Image.fromarray(arr.astype(np.uint8))
def chute(im, x0, lv, w=11, bassin_=True):
    """coulée (lave, eau) le long du mur, x0 = centre"""
    lv = ramp_of(lv); arr = np.array(im); yy, xx = np.mgrid[0:im.height, 0:W]; e = nz(8, xx / 200, yy / 260); m = (abs(xx - x0) < w + (e - .5) * 4) & (yy > 5) & (yy < 63); arr[m, :3] = lv[np.clip(2 + (e * 4.6).astype(int), 2, 5)][m]; m2 = (abs(xx - x0) < w + 3) & (yy > 5) & (yy < 63) & ~m; arr[m2, :3] = arr[m2, :3] * .5
    if bassin_: m = (np.hypot((xx - x0) / (w * 3), (yy - 79) / 10) < 1) & (yy > 70); arr[m, :3] = lv[np.where(e > .5, 4, 3)][m]; m3 = (np.hypot((xx - x0) / (w * 3 + 3), (yy - 79) / 12) < 1) & (yy > 70) & ~m; arr[m3, :3] = arr[m3, :3] * .55
    return Image.fromarray(arr)
LAVE = [0x7a1a10, 0xc8301a, 0xe8501a, 0xff7a1c, 0xffa62e, 0xffd24a, 0xfff0a0]; EAU_ = [0x1c4a80, 0x2f6cb0, 0x4a98d4, 0x74c4ee, 0xa8e2fa, 0xd4f4ff, 0xffffff]
def foudre_(im, x, y0, y1, c, s=1):
    p = [(x + s * q, y0 + (y1 - y0) * t) for q, t in ((0, 0), (-7, .28), (3, .34), (-6, .66), (4, .7), (-3, 1))]; d = ImageDraw.Draw(im); d.line(p, fill=rgb(c), width=3); d.line(p, fill=(255, 255, 255), width=1); return im
def stalac(im, c, n=12, vide=34):
    for i in range(n):
        x = 12 + i * (W - 24) / (n - 1); h = 12 + (i * 7) % 17
        if abs(x - CX) > vide and abs(abs(x - CX) - 64) > 20: a = Art(18, 36, 6); a.add(a.P((2, 0), (15, 0), (8.6, h + 3)), c, v=.6 + .26 * (a.X < 8)); im.alpha_composite(a.render(), (int(x - 9), 5))
def dessine(n):
    C, U = lambda *q, **k: (lambda: colonne(1., c=q[0], d=q[1])), lambda f_, k=1., v=0, **kw: (lambda: f_(k, v, **kw)); plat = lambda x, y: 0 * x; F = lambda cs, *a, **k: (lambda x, y: bandes(cs, x, y, *a, **k))
    if n == 6:
        def f(x, y): o = bandes([0xb8e890, 0x8ad074, 0x62b05c, 0x46944c, 0x357c44, 0x2a683c], x, y, .8); [relief(o, x, y, b, am, c, 12, s, 420) for b, am, c, s in ((34, 16, 0x3c8a48, .1), (46, 14, 0x2c6e3c, .4), (56, 8, 0x205430, .7))]; r = ((x - y * .8) % 86 < 16) & (y < 58); o[r] = o[r] * .8 + np.array([250, 255, 200]) * .2; return o
        im = base(240, 0x3c6a40, 0x8c9a7c, 0x3a8a48, 0xf0c850, 0xd4dcb4, plat, fw=f, ff=dallage(0x8f9b80, 0x5f9c50)); colle(im, sanctu(1.15), CX, 2); bans(im, 0x4aa050, 0xf4e08a, 'feuille'); paire(im, U(chene, 1.9), 176, 120); paire(im, U(lanterne, 1.2, c=0xa8b098), 116, 112); paire(im, U(lanterne, 1.2, c=0xa8b098), 116, 226); paire(im, U(champi, 1.1), 152, 160); paire(im, U(souche, 1.1), 186, 190); paire(im, U(fleur, 1.7), 84, 176); paire(im, U(champi, .9), 72, 214)
        for s in (-1, 1): im = lumiere(im, CX + s * 116, 84, 30, 0xffe890, .6); im = lumiere(im, CX + s * 116, 198, 30, 0xffe890, .6)
        return lumiere(im, CX, 84, 120, 0xc8ffb0, .5)
    if n == 7:
        im = base(198, 0x6aa0c8, 0x9ab4a4, 0x2c9a62, 0xf0d050, 0xd0e8d8, plat, fw=F([0x3f86d0, 0x5aa0e0, 0x7cbcee, 0xa4d6f6, 0xc8ecfc, 0xe4f8ff], .6), ff=dallage(0x9cb4a6, 0x74a46c, ta=.64))
        for x, y, k in ((60, 14, 1.2), (150, 30, .9), (290, 12, 1.), (372, 30, 1.2), (20, 34, .8)): colle(im, nuage(k), x, y)
        for x, v in ((34, 1), (96, 0), (W - 96, 0), (W - 34, 1)): colle(im, pilier(.95, v, c=0xc4d4c8), x, 5)
        bans(im, 0x2c9a62, 0xf4d85a, 'spirale'); im = anneaux(im, 0x6af0a8); paire(im, U(draco, 1.25, c=0x5cb084), 156, 126); paire(im, U(pilier, .9, 1, c=0xb8ccc0), 90, 186); paire(im, U(nuage, 1.), 190, 190, 0); paire(im, U(plume, .9), 128, 160); return lumiere(im, CX, 84, 110, 0xd0ffe0, .5)
    if n == 8:
        def f(x, y): o = bandes([0x140e34, 0x1c1446, 0x281a5c, 0x36206c, 0x44267a], x, y, .9, 6); q = nn(4, x, y, 520, 200); m = (q > .58) & (nn(8, x, y, 300, 130) > .44); o[m] = o[m] * .6 + np.array([190, 70, 190]) * .4; m = (q < .38) & (nn(8, x, y, 260, 130, .4) > .46); o[m] = o[m] * .6 + np.array([40, 150, 170]) * .4; return eclat(o, x, y, 110, [0xffffff, 0xffe0b0, 0xc8b8ff])
        im = base(240, 0x2a1c58, 0x544878, 0xe07038, 0x4ae0c8, 0xb8a0e8, plat, fw=f, ff=dallage(0x544a7a, None)); a = medaillon(28, 0xf08a3c, 0x4ae0c8, lambda a, q: (a.add(a.E(q, q, 14), 0x7a3ac8, 9), a.add(a.E(q, q, 5), 0xff5a6a, 4, spec=.5))); colle(im, a, CX, 5); bans(im, 0xd8602c, 0x4ae0c8, 'etoile'); im = anneaux(im, 0x5af0e0); paire(im, U(meteorite, 1.3, l=0xff9a4a), 166, 112); paire(im, U(cristal, 1., c=0x3ad8c8), 112, 116); paire(im, U(cristal, 1.1, c=0xf0813c), 176, 176); paire(im, U(meteorite, 1.2), 116, 216); paire(im, U(cristal, .8, c=0xa06af0), 186, 230); paire(im, C(0x7a68b8, 0x4ae0c8), 84, 200)
        return lumiere(im, CX, 84, 120, 0xd8b0ff, .5)
    if n == 9:
        im = base(198, 0x2a5a84, 0x4a7a9c, 0x2c54a0, 0xd8e8f8, 0xb8dcf0, lambda x, y: (nn(8, x, y) - .5) * .7, ff=eau(0x3a7098, 0x7ac8ec)); im = chute(im, CX, EAU_, 30, False); [colle(im, plume(1.), x, 24) for x in (CX - 150, CX + 150)]; stalac(im, 0x3a688c, 12, 60); bans(im, 0x3a6ac8, 0xf0f8ff, 'goutte', (98,)); im = anneaux(im, 0xd0f6ff); paire(im, U(corail, 1.2, 0), 178, 108); paire(im, U(coquillage, 1.2), 128, 136); paire(im, U(bassin, 1.1, c=0x4ab8e8, b=0x4a7090), 168, 172); paire(im, U(plume, .9), 92, 180, 0); paire(im, U(algues, 1.), 202, 142); return lumiere(im, CX, 84, 110, 0xc0f0ff, .5)
    if n == 10:
        im = base(198, 0xa8906c, 0xb4a282, 0x7a5a90, 0xe0c080, 0xe4d4b0, lambda x, y: np.where((y % 15 < 1), -.22, 0) + (nn(8, x, y) - .5) * .5, ff=dallage(0xb2a182))
        for x, c, L in ((CX - 112, 0xb0653a, [(0, 0), (-1, 0), (1, 0), (0, -1), (0, 1), (-2, 0), (2, 0)]), (CX, 0xa4b0c4, [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1), (0, -2), (0, 2)]), (CX + 112, 0x6ac0ec, [(-1, -1), (0, -1), (1, -1), (0, 0), (-1, 1), (0, 1), (1, 1)])): k = 27 if x == CX else 23; colle(im, medaillon(k, c, 0x6e5c48, lambda a, q: [a.add(a.E(q + X * 7, q + Y * 7, 2.5), 0x2c2430, v=.2, sep=False) for X, Y in L]), x, 34 - k)
        bans(im, 0x7a5a90, 0xe0c080, 'points'); paire(im, U(stele, 1.4, 0, c=0xc8b48e), 176, 116); paire(im, U(stele, 1.4, 1, c=0xc8b48e), 184, 188); paire(im, C(0xd4c4a0, 0xb08a58), 87, 182); paire(im, U(colcouche, 1.1, c=0xd0c09c), 134, 146); return lumiere(im, CX, 84, 110, 0xfff0c8, .5)
    if n == 11:
        def f(x, y): o = bandes([0x8a5ab8, 0xc068b8, 0xee7ea0, 0xff9c84, 0xffc07a, 0xffe09a], x, y, .5, y1=44); m = np.hypot(x - CX, (y - 42)) < 34; o[m] = np.array([255, 244, 190]); return mer(o, x, y, 42, 0x4a78c8, 0xffd8a8)
        im = base(198, 0xc88a70, 0xecd4a0, 0xe8507a, 0xf8dc80, 0xf8e8c8, plat, fw=f, ff=sable(0xe8cf98)); bans(im, 0xe8507a, 0xfff0c0, 'coeur'); paire(im, U(palmier, 1.6), 186, 122); paire(im, U(palmier, 1.25), 128, 104); paire(im, U(coquillage, 1.1), 154, 144); paire(im, U(fleur, 1.7), 106, 138); paire(im, U(buisson, 1.3), 188, 186); paire(im, U(fleur, 1.6), 150, 188); [pose(im, socle(1.05, c=0xd8b488, l=l), CX + s * 88, 180) for s, l in ((-1, 0xf06a90), (1, 0x6a9cf8))]; im = lumiere(im, CX - 88, 146, 28, 0xff8aa8, .6); im = lumiere(im, CX + 88, 146, 28, 0x8ab8ff, .6); return lumiere(im, CX, 84, 110, 0xffe8b0, .5)
    if n == 12:
        im = base(198, 0x4a5a80, 0x707c98, 0x3a6ac0, 0xd0dcf0, 0xccd8ec, lambda x, y: (nn(6, x, y, 300, 160) - .5) * .9, ff=dallage(0x6c7894, None, s=7)); stalac(im, 0x4c5a7e)
        for s, l in ((-112, 0xf8dc50), (0, 0xf480c8), (112, 0x58a8f8)): colle(im, socle(1.2, c=0x6a789c, l=l), CX + s, 7 if s else 3); im = lumiere(im, CX + s, 24, 30, l, .6)
        bans(im, 0x3a6ac0, 0xe8f0ff, 'gemme'); paire(im, U(bassin, 2.1, c=0x3fa4e0, b=0x56648a), 148, 158, 0); paire(im, U(roseau, 1.1), 200, 130); paire(im, U(cristal, .8, c=0x8ac8f8), 92, 112); paire(im, U(cristal, .8, c=0xc8a0f0), 92, 190); return lumiere(im, CX, 84, 110, 0xd8ecff, .5)
    if n == 13:
        def f(x, y): o = bandes([0x120c26, 0x1a1036, 0x261648, 0x341e5a, 0x44286c], x, y, .7, 6); o = eclat(o, x, y, 50, [0xe8d8ff, 0xffffff]); return relief(o, x, y, 52, 9, 0x1c1230, 8, .2)
        im = base(198, 0x2c1e48, 0x4a3e68, 0x5a3a90, 0xb89ae0, 0xa898d0, plat, fw=f, ff=dallage(0x453a62, 0x33284e, s=3)); a = Art(54, 54, 6); a.add(a.E(27, 27, 23) & ~a.E(38, 21, 19), 0xf6e6a8, 9, amb=.55, noline=True); colle(im, a.render(outline=False), CX + 122, 7); im = lumiere(im, CX + 116, 32, 44, 0xf0d8ff, .5)
        [colle(im, nuage(k, c=0x4a3870), x, y) for x, y, k in ((60, 16, 1.2), (130, 34, .9), (W - 40, 40, .9))]; bans(im, 0x5a3a90, 0xd8c0ff, 'lune'); paire(im, U(arbre_mort, 1.9, c=0x4a3a62), 180, 120); paire(im, U(arbre_mort, 1.3, c=0x4a3a62), 120, 104); paire(im, U(lune, 1.05), 150, 176); paire(im, U(tombe, 1.2), 200, 184); paire(im, C(0x6a588e, 0xb89ae0), 87, 182); return lumiere(im, CX, 84, 110, 0xc8a8ff, .4)
    if n == 14:
        im = base(198, 0x4c3f48, 0x64585e, 0x3c3640, 0xf08a34, 0xb8a8a0, lambda x, y: (nn(8, x, y, 300, 160) - .5) * .9, ff=dallage(0x60545a, s=9)); [colle(im, a, CX, 7) for a in (medaillon(27, 0x8a8890, 0xf08a34, lambda a, q: [a.add(a.E(q + X * 7, q + Y * 6.4, 2.3), 0xff7a1c, v=.7, sep=False) for X in (-1, 0, 1) for Y in (-1.6, -.5, .6, 1.7)]),)]; im = chute(im, CX - 126, LAVE, 12); im = chute(im, CX + 126, LAVE, 12); stalac(im, 0x5a4a50, 12, 40); bans(im, 0x8a3428, 0xf4a440, 'flamme'); paire(im, U(stalag, 1.5, c=0x6a5a62), 196, 118); paire(im, U(plaquelave, 1.3), 166, 162, 0); paire(im, U(torche, 1.2, c=0x6e6068), 100, 122); paire(im, U(stalag, 1.3, c=0x6a5a62), 196, 192); paire(im, U(torche, 1.2, c=0x6e6068), 94, 190)
        for s in (-1, 1): im = lumiere(im, CX + s * 100, 88, 30, 0xffb050, .6); im = lumiere(im, CX + s * 94, 156, 30, 0xffb050, .6)
        return lumiere(im, CX, 84, 110, 0xffb878, .45)
    if n == 15:
        def f(x, y): o = bandes([0x14143c, 0x1c1c54, 0x2a2470, 0x3e2e88, 0x5a3c9c], x, y, .8, 6); m = (nn(6, x, y, 260, 120) > .52); a = m & (x < CX); o[a] = o[a] * .65 + np.array([70, 130, 250]) * .35; a = m & (x > CX); o[a] = o[a] * .65 + np.array([240, 90, 190]) * .35; return eclat(o, x, y, 90, [0xffffff, 0xd0d8ff, 0xffd0f0])
        im = base(198, 0x34307c, 0xccc8e0, 0x5a6ae0, 0xf0a0e0, 0xffffff, plat, fw=f, ff=dallage(0xc4c0da, s=5)); foudre_(im, CX - 116, 6, 60, 0x6aa0ff); foudre_(im, CX + 116, 6, 60, 0xff7ad0, -1)
        for x, v, k in ((22, 1, .9), (62, 0, .95), (W - 62, 0, .95), (W - 22, 1, .9)): colle(im, pilier(k, v), x, 6)
        bans(im, 0x5a6ae0, 0xffffff, 'colonne'); paire(im, U(pilier, 1.35, 0), 176, 138); paire(im, C(0xf0eefa, 0xc8a8f0), 87, 182); paire(im, U(colcouche, 1.2, c=0xe4e2ee), 130, 134); [pose(im, cristal(1.1, 0, c=c), CX + s * 134, 188) for s, c in ((-1, 0x6a90ff), (1, 0xf080d0))]; paire(im, U(pilier, 1., 1), 192, 190); return lumiere(im, CX, 84, 110, 0xe8e0ff, .5)
    if n == 16:
        im = base(240, 0xe0cfa0, 0xf0e6cc, 0x2c9a62, 0xf4bc34, 0xfff4d0, lambda x, y: (nn(6, x, y) - .5) * .3); a = Art(64, 64, 6); a.add(a.E(32, 32, 30), 0xf4bc34, 4); a.add(a.E(32, 32, 24), 0xfff6dc, v=.86); [a.add(a.L([(32, 32), (32 + 26 * math.cos(t), 32 + 26 * math.sin(t))], 4, smooth=False), 0xf4bc34, 1.6) for t in np.linspace(0, 6.28, 9)[:-1] + .39]; [a.add(a.E(32 + 27 * math.cos(t), 32 + 27 * math.sin(t), 3.6), 0x3cc47c, 3, spec=.4) for t in (0, 1.571, 3.142, 4.712)]; a.add(a.E(32, 32, 9), 0xf4bc34, 4); a.add(a.E(32, 32, 5), 0x3cc47c, 4, spec=.4); colle(im, a, CX, 2)
        bans(im, 0x2c9a62, 0xf8e08a, 'roue', (62, 158))
        for x in (CX - 110, CX + 110):
            a = Art(34, 60, 6); a.add(a.S((3, 58), (3, 18), (17, 3), (31, 18), (31, 58)), 0xf4bc34, 2.4); a.add(a.S((6, 56), (6, 20), (17, 7), (28, 20), (28, 56)), 0xc8a0ff if x < CX else 0x9ad0ff, v=.62 + .3 * ((a.X + a.Y) % 22 < 8)); a.add(a.R(16.2, 6, 1.8, 50), 0xf4bc34, v=.7); a.add(a.R(5, 30, 24, 1.8), 0xf4bc34, v=.7); colle(im, a, x, 6)
        for x, y in ((40, 130), (112, 130), (76, 226), (148, 226)): paire(im, C(0xfffaec, 0xf4bc34), CX - x, y)
        paire(im, U(anneau, 1.1), 178, 186); return lumiere(im, CX, 84, 130, 0xffffff, .6)
    if n == 17:
        def f(x, y): o = bandes([0x58a4e4, 0x7cbcf0, 0xa4d4f8, 0xcce8fa, 0xffe8c0, 0xffd89a], x, y, .5, y1=52); m = np.hypot(x - CX - 104, y - 34) < 13; o[m] = np.array([255, 250, 214]); [relief(o, x, y, b, am, c, k, s) for b, am, c, k, s in ((40, 16, 0x7a94c0, 10, .1), (50, 9, 0x4f9a58, 7, .5), (57, 4, 0x3f8a48, 6, .8))]; return o
        im = base(198, 0x7a9a80, 0x6aa85c, 0x2c9084, 0xe8f0d8, 0xdce0d4, plat, fw=f, ff=herbe(0x62a856, 8, [0xffffff, 0xf8e880, 0xf8b0c8], 70)); bans(im, 0x2c9084, 0xe8fff4, 'epee'); paire(im, U(temple_col, 1.5), 192, 118); paire(im, U(epee, 1.35), 142, 126); paire(im, U(epee, 1.35), 178, 190); paire(im, U(epee, 1.1), 98, 178); paire(im, U(rocher, 1.), 120, 146); paire(im, U(fleur, 1.6), 136, 186); return lumiere(im, CX, 84, 110, 0xf0ffd0, .5)
    if n == 18:
        def f(x, y): o = bandes([0x2c2e54, 0x3a3e6a, 0x4c5280, 0x626a98, 0x7a84ae], x, y, 1.2, 6, a=420, b=110); return o
        im = base(198, 0x4a5078, 0x747c9e, 0x7a54c8, 0xf4d84a, 0xd0d4ec, plat, fw=f, ff=dallage(0x6e7698, s=8)); [foudre_(im, CX + s * 112, 5, 62, 0xffe04a, s) for s in (-1, 1)]; [colle(im, nuage(k, c=0x9aa2c8), x, y) for x, y, k in ((50, 10, 1.3), (140, 8, .9), (W - 50, 10, 1.3), (W - 140, 8, .9), (24, 40, .9), (W - 24, 40, .9))]; bans(im, 0x7a54c8, 0xf4e88a, 'eclair'); paire(im, U(bobine, 1.7), 172, 118); paire(im, U(nuage, 1.2, c=0xd8dcf0), 186, 158, 0); paire(im, U(bobine, 1.5), 130, 188); paire(im, U(nuage, 1., c=0xd8dcf0), 192, 194, 0); paire(im, C(0x9aa2c4, 0xf4d84a), 87, 182)
        for s in (-1, 1): im = lumiere(im, CX + s * 172, 86, 28, 0xfff0a0, .7); im = lumiere(im, CX + s * 130, 160, 26, 0xfff0a0, .7)
        return lumiere(im, CX, 84, 110, 0xe0d8ff, .5)
    if n == 19:
        def f(x, y): o = bandes([0xf0603c, 0xf88040, 0xffa04a, 0xffc060, 0xffdc8a], x, y, .5, y1=44); m = (y < 44) & (abs(np.sin(np.arctan2(y - 46, x - CX) * 11)) > .8); o[m] = o[m] * .75 + np.array([255, 240, 190]) * .25; return mer(o, x, y, 42, 0x3a6ac0, 0xffd090)
        im = base(198, 0xe09a58, 0xf0c890, 0xd83c34, 0xf8d050, 0xfff0d0, plat, fw=f, ff=damier2(0xecc48c, 0xd8965c)); colle(im, phare(1.3), CX + 134, 2); [colle(im, nuage(.9, c=0xffc8a0), x, y) for x, y in ((56, 14), (130, 24))]; bans(im, 0xd83c34, 0xfff0a0, 'v'); paire(im, U(palmier, 1.6), 188, 124); paire(im, U(fanion, 1.15), 126, 130); paire(im, U(vasque, 1.), 172, 188); paire(im, U(fleur, 1.6), 128, 172); paire(im, C(0xfff0d8, 0xe06a3c), 87, 182); [im := lumiere(im, CX + s * 172, 158, 34, 0xffc060, .7) for s in (-1, 1)]; return lumiere(im, CX, 84, 110, 0xfff0b0, .5)
    if n == 20:
        im = base(198, 0x3a3e54, 0x9aa2b8, 0x3a4ab8, 0x9ad8ff, 0xe8f0ff, lambda x, y: (nn(6, x, y) - .5) * .4, ff=damier2(0xb0b8cc, 0x4c5268)); arr = np.array(im); yy, xx = np.mgrid[0:198, 0:W]; m = (yy > 5) & (yy < 63) & (xx < CX); q = ramp(0xb4bccc, 1, .5); L_ = arr[..., :3].mean(-1); arr[m, :3] = q[np.clip((L_ / 24).astype(int) + 1, 1, 5)][m]; im = Image.fromarray(arr)
        for x, c, l in ((CX - 116, 0xf4f8ff, 0xf08a4a), (CX + 116, 0x23273a, 0x4ac0ff)): a = Art(46, 60, 6); a.add(a.S((3, 58), (3, 20), (23, 3), (43, 20), (43, 58)), 0x8a94ac, 3); a.add(a.S((7, 56), (7, 22), (23, 8), (39, 22), (39, 56)), c, v=.7); a.add(a.S((23, 14), (33, 30), (28, 50), (18, 50), (13, 30)), l, 7, amb=.45); a.add(a.E(23, 34, 4, 6), 0xffffff, v=.92, sep=False); colle(im, a, x, 5)
        bans(im, 0x3a4ab8, 0xd0ecff, 'pi'); [pose(im, colonne(1., c=c, d=0x9ad8ff), CX + s * 182, y) for s, c in ((-1, 0xf4f8ff), (1, 0x4a5068)) for y in (124, 190)]; [pose(im, colonne(1., c=c, d=0x9ad8ff), CX + s * 87, 182) for s, c in ((-1, 0xf4f8ff), (1, 0x4a5068))]; paire(im, U(torche, 1.35, c=0x5a6280, l=0x4ab8ff), 134, 126); paire(im, U(torche, 1.35, c=0x5a6280, l=0x4ab8ff), 134, 190)
        for s in (-1, 1): im = lumiere(im, CX + s * 134, 88, 32, 0x7ad0ff, .7); im = lumiere(im, CX + s * 134, 152, 32, 0x7ad0ff, .7)
        return lumiere(im, CX, 84, 110, 0xd8ecff, .5)
    if n == 21:
        im = base(240, 0x3a6a94, 0x6aa0c4, 0x3a62b0, 0xd8f4ff, 0xd8f2ff, lambda x, y: (nn(6, x, y, 280, 150) - .5) * .9, ff=eau(0x5a90b6, 0xc8f0ff, 84)); stalac(im, 0xb8e6fa, 15); a = Art(72, 60, 6); [a.add(a.P((36 + s * x, 58), (36 + s * (x + 11), y), (36 + s * (x + 15), 58)), 0x9adcf6, v=.8 if s < 0 else .56) for s in (-1, 1) for x, y in ((18, 20), (8, 8))]; a.add(a.P((28, 58), (36, 2), (44, 58)), 0xc0ecfc, v=.84); colle(im, a, CX, 4); bans(im, 0x3a62b0, 0xe8f8ff, 'flocon'); im = anneaux(im, 0xe0f8ff); paire(im, U(pics, 1.4), 180, 122); paire(im, U(glacon, 1.2), 122, 112); paire(im, U(trouglace, 1.2), 158, 162, 0); paire(im, U(pics, 1.2), 186, 226); paire(im, U(congere, 1.1), 118, 218, 0); paire(im, C(0xd0ecfa, 0x8ac8f0), 84, 204); return lumiere(im, CX, 84, 125, 0xe0f8ff, .5)
    if n == 22:
        im = base(198, 0x5a4a5c, 0x7c6a70, 0x584a90, 0xf4c838, 0xe8d490, lambda x, y: np.where((y % 14 < 1), -.22, 0) + (nn(8, x, y) - .5) * .4, ff=planches2(0x7a6670))
        for x in (CX - 118, CX + 118): a = Art(52, 56, 6); a.add(a.R(2, 2, 48, 50, 4), 0x6a4a34, 3); a.add(a.R(6, 6, 40, 42, 2), 0x3a3e74, v=.4 + .16 * np.sin(a.Y * .3 + np.sin(a.X * .2))); a.add(a.P((29, 7), (18, 27), (25, 27), (20, 46), (36, 22), (28, 22), (34, 7)), 0xffe04a, v=.84); a.add(a.R(2, 48, 48, 5, 1), 0x8a6040, 1.6); colle(im, a, x, 6)
        bans(im, 0xe8b020, 0x584a90, 'eclair'); paire(im, U(bobine, 1.7), 180, 120); paire(im, U(lanterne, 1.3, c=0x8a84a4, l=0xffe04a), 124, 124); paire(im, U(bobine, 1.5), 158, 188); paire(im, U(poutre, .9), 196, 160); paire(im, C(0xa08a94, 0xf4c838), 87, 182)
        for s in (-1, 1): im = lumiere(im, CX + s * 180, 90, 28, 0xfff090, .7); im = lumiere(im, CX + s * 158, 160, 26, 0xfff090, .7)
        return lumiere(im, CX, 84, 110, 0xfff0a0, .45)
    if n == 23:
        im = base(198, 0x8a4a34, 0x96644a, 0xb83828, 0xf4a430, 0xf0b078, lambda x, y: np.where(((x + (y // 11 % 2) * 11) % 22 < 1) | (y % 11 < 1), -.2, 0) + (nn(8, x, y) - .5) * .4, ff=dallage(0x906048, s=4))
        for x in (CX - 118, CX + 118): a = Art(50, 60, 6); a.add(a.S((25, 1), (38, 18), (45, 38), (36, 56), (14, 56), (5, 38), (13, 20), (19, 22)), 0xf4bc34, 3); a.add(a.S((25, 7), (35, 21), (40, 38), (33, 52), (17, 52), (10, 38), (16, 26), (20, 28)), 0xf0602a, v=.66); a.add(a.S((26, 20), (33, 36), (29, 50), (20, 50), (17, 38)), 0xffb02a, v=.76); a.add(a.E(25, 43, 4, 6), 0xfff0a0, v=.92, sep=False); colle(im, a, x, 4)
        bans(im, 0xd8402a, 0xf4c850, 'flamme'); paire(im, U(vasque, 1.2), 184, 124); paire(im, U(cloche, 1.05), 126, 134); paire(im, U(vasque, 1.2), 176, 192); paire(im, C(0xb87a5c, 0xf4a430), 87, 182)
        for s in (-1, 1): im = lumiere(im, CX + s * 184, 90, 36, 0xffb050, .7); im = lumiere(im, CX + s * 176, 158, 36, 0xffb050, .7)
        return lumiere(im, CX, 84, 110, 0xffd080, .45)
    if n == 24:
        def f(x, y): o = bandes([0x16305c, 0x1c4070, 0x265888, 0x3474a0, 0x4a94b4], x, y, .6, 6); [o.__setitem__(m, o[m] * .5 + np.array(rgb(c)) * .5) for c, b, s in ((0x5af0c0, 20, 0), (0xb08af8, 32, .3), (0x6ac8ff, 13, .6)) for m in ((abs(y - b - (nn(4, x, 0 * y + .2, 420, 1, s) - .5) * 34) < 5 + 4 * nn(8, x, 0 * y, 120, 1, s)),)]; o = eclat(o, x, y, 60, [0xffffff, 0xd0f8ff]); return relief(o, x, y, 53, 9, 0x3a6a94, 9, .3)
        im = base(198, 0x2c5a88, 0x74aac4, 0x4a7ad8, 0xe8fcff, 0xd4f4fc, plat, fw=f, ff=eau(0x62a4c4, 0xd8fbff, 66)); bans(im, 0x4a7ad8, 0xe8fcff, 'goutte'); im = anneaux(im, 0xe8fcff); paire(im, U(pics, 1.35, c=0x9ae8f4), 182, 120); paire(im, U(cristal, 1.05, c=0xa894f8), 126, 118); paire(im, U(bassin, 1.3, c=0x5ac8ec, b=0x7aa8c4), 164, 168, 0); paire(im, U(roseau, 1., c=0x5aa898), 202, 160); paire(im, U(cristal, .8, c=0x7ae0e8), 200, 194); paire(im, C(0xdcf4fc, 0x9a90f0), 87, 182); return lumiere(im, CX, 84, 110, 0xe0fbff, .5)
    if n == 25:
        im = base(198, 0x7a4634, 0xa06a48, 0xb0402c, 0xf09a3c, 0xe0b48c, lambda x, y: (nn(8, x, y, 260, 130) - .5) * 1.1 + np.where(np.sin(y * .5 + nn(6, x, y, 260, 120) * 6) > .9, -.14, 0), ff=eau(0x9a6444, 0x5a3024, 62)); im = chute(im, CX - 136, LAVE, 13); im = chute(im, CX + 136, LAVE, 13); stalac(im, 0x84503c, 12, 60); a = medaillon(28, 0xc8402c, 0x3a2a30, lambda a, q: [a.add(a.L([(q - 13, q + y), (q, q + y + 7), (q + 13, q + y)], 3, smooth=False), 0x2a1c24, v=.25, sep=False) for y in (-10, -2, 6)]); colle(im, a, CX, 5); bans(im, 0xb0402c, 0xf4b050, 'corne'); paire(im, U(stalag, 1.6, c=0x8a5444), 200, 122); paire(im, U(plaquelave, 1.3), 164, 164, 0); paire(im, U(oss, 1.05), 110, 130); paire(im, U(bloc, 1., c=0x9a6450), 190, 194); paire(im, C(0xb88064, 0xf09a3c), 87, 182); return lumiere(im, CX, 84, 110, 0xffc890, .45)
@prop(60, 62)
def sanctu(a, g, v): a.add(a.R(10, 24, 40, 34), 0x8a5c38, 3); a.add(a.R(17, 30, 26, 28), 0x5a3820, v=.4); a.add(a.R(21, 34, 18, 24, 3), 0x2a1a18, v=.24); a.add(a.E(30, 44, 5), 0x9aff9a, 4, amb=.6, spec=.3); [a.add(a.R(x, 24, 4, 34), 0xb07a48, 1.8) for x in (10, 46)]; a.add(a.S((1, 27), (14, 19), (30, 3), (46, 19), (59, 27), (30, 23)), 0x4a8a4a, 5, amb=.4); a.add(a.R(8, 56, 44, 5, 1), 0x9a9a84, 1.8); a.add(a.E(30, 13, 3.4), 0xf4d050, 3)
BRAISE = dict(enumerate((0x4cc8ff, 0xffc83c, 0xff6a1c, 0xd04cff, 0xffa42c, 0x9cf02c, 0x5cf0a0, 0xb84cff, 0x3ca0ff, 0xff8a3c, 0xff4c8c, 0x4cb8ff, 0xc03cff, 0xff5a14, 0xff4cb0, 0xffb02c, 0x4cf0c0, 0x8a6cff, 0xff8a1c, 0x4c9cff, 0x4ce0ff, 0xffc83c, 0xff6a1c, 0x4cd8ff, 0xff4c1c), 1))
def enfer(im, n):
    """la même salle, dévastée : pierre noircie, fissures incandescentes, chaînes, pics d'obsidienne, coulées dans les angles"""
    c = BRAISE[n]; lv = braise(c); h = im.height; a = np.array(im.convert('RGB')).astype(float); yy, xx = np.mgrid[0:h, 0:W].astype(float); L = a.mean(-1, keepdims=True); q = L / 255; T = np.array(rgb(mixc(c, 0x2a1622, .74)), float)
    a = (T * q * 1.35 * .62 + a * q * .42 + np.array([12, 7, 14])); wall = yy < WALL - 9
    k = craquelures(W, h, 58, 11 + n, False)[:h, :W]; z = nn(6, xx, yy, 330, 260, n * .13); w = np.clip((z - .43) * 9, 0, 2.1); libre = ~(POSE[0] if POSE[0] is not None else np.zeros((h, W), bool)) & (np.hypot((xx - CX) / 55, (yy - 95) / 20) > 1); f = ~wall & (yy > WALL + 3) & libre; m = f & (w > .3) & (k < w + 1.4); a[m] *= .4; m = f & (w > .45) & (k < w); a[m] = lv[2] * .8 + lv[1] * .2; m = f & (k < w - .9); a[m] = lv[4]
    wall &= libre; m = wall & (yy > 5) & (k < 1.3) & (z > .5); a[m] *= .35; m = wall & (yy > 5) & (k < .7) & (z > .54); a[m] = lv[1]
    if n in (3, 14, 20, 23, 25):
        R = np.array(im.convert('RGB')).astype(int); m = (R[..., 2] - R[..., 0] > 90) & (R[..., 2] > 225) & (yy > 80) & (abs(xx - CX) > 100) if n == 20 else (R[..., 0] > 205) & (R[..., 2] < 120) & (R[..., 0] - R[..., 2] > 130) & (abs(xx - CX) > 74); a[m] = lv[np.digitize(L[..., 0], [110, 140, 175, 205]) + 1][m]
    e = nz(8, xx / 160, yy / 220)
    for s in (0, 1):
        X = xx if s == 0 else W - 1 - xx; d = np.hypot(X / (64 + 14 * e), (h - yy) / (26 + 10 * e)); m = d < 1.12; a[m] = a[m] * .3; m = d < 1; a[m] = lv[np.where(e[m] > .56, 3, np.where(e[m] > .4, 2, 1))]
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert('RGBA'); d = ImageDraw.Draw(im)
    for i, (x, l) in enumerate(((30, 40), (84, 24), (CX - 38, 18), (CX + 38, 22), (W - 88, 30), (W - 34, 44))):
        for y in range(6, 6 + l, 5): d.rectangle([x - 1, y, x + 1, y + 3] if (y // 5) % 2 else [x, y, x, y + 3], outline=(14, 10, 18), fill=(74, 62, 74))
        d.line([(x - 3, 6 + l), (x - 3, 10 + l), (x, 12 + l), (x + 3, 9 + l)], fill=(104, 88, 98))
    @prop(30, 40)
    def pic(a, g, v): [a.add(a.P((t, y), (r, 38), (l, 38)), 0x3a2c3c, v=.36) or a.add(a.P((t, y), ((l + r) / 2, 38), (l, 38)), 0x54404e, v=.62, sep=False) for t, y, l, r in ((8, 16, 3, 13), (22, 13, 16, 28), (15, 3, 8, 22))]; a.add(a.L([(15, 12), (14, 22), (16, 34)], 1.6), c, v=.8, sep=False)
    for x, y, k_ in ((20, h - 34, 1.), (62, h - 6, .8), (108, h - 3, .6)): pose(im, pic(k_), x, y, .3); pose(im, pic(k_).transpose(Image.FLIP_LEFT_RIGHT), W - x, y, .3)
    for x in (0, W): im = lumiere(im, x, h - 6, 90, c, .5)
    im = lumiere(im, CX, 84, 96, c, .34); d = ImageDraw.Draw(im); g = np.random.default_rng(n)
    for i in range(34): x, y = int(g.integers(4, W - 4)), int(g.integers(WALL, h - 4)); d.rectangle([x, y, x + i % 2, y], fill=tuple(int(q) for q in lv[3 + i % 2]))
    return im
def go(n):
    POSE[0] = None
    if n < 6: salles.salle(n); im = Image.open(f'{O}/room_{n}.png').convert('RGBA')
    else: im = dessine(n); im.convert('RGB').save(f'{O}/room_{n}.png')
    enfer(im, n).convert('RGB').save(f'{O}/hroom_{n}.png')
if __name__ == '__main__':
    from multiprocessing import Pool
    with Pool(4) as p: p.map(go, [int(v) for v in sys.argv[2:]] or range(1, 26), 1)
