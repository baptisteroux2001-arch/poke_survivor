"""Les 25 coupes des 5 Ligues (64×80 ; celles des Maîtres 88×108), et leur version Hardcore : la même coupe reforgée
en fer noir et fissurée, prise dans des griffes, sur un socle d'obsidienne à trois braises."""
from neo import *; from iles import braise; import sys, os
O = sys.argv[1]; os.makedirs(O, exist_ok=True)
HC = [False]; EMB = [0xffffff]
OR, ARG, CUI, FER, BLA = 0xf4be34, 0xb8c6da, 0xe08a4e, 0x6a7088, 0xe6e6f0
def T(c): return mixc(c, 0x1c0814, .24) if HC[0] else c
def M(c): return mixc(c, 0x34141e, .5) if HC[0] else c
class C(Art):
    """toile décalée : la coupe garde ses coordonnées, la version Hardcore a de la marge autour"""
    def __init__(s, w, h, ox=0, oy=0): super().__init__(w + 2 * ox, h + oy, 6); s.ox, s.oy = ox, oy; s.X -= ox; s.Y -= oy; s.cx = w / 2; s.by = h
    def P(s, *p): return super().P(*[(x + s.ox, y + s.oy) for x, y in p])
    def R(s, x, y, w, h, r=0): return super().R(x + s.ox, y + s.oy, w, h, r)
    def L(s, p, *a, **k): return super().L([(x + s.ox, y + s.oy) for x, y in p], *a, **k)
def mir(a, p): return [(2 * a.cx - x, y) for x, y in p]
def deux(a, f, p): return f(*p), f(*mir(a, p))
def rot(p, c, t): t = math.radians(t); return [(c[0] + (x - c[0]) * math.cos(t) - (y - c[1]) * math.sin(t), c[1] + (x - c[0]) * math.sin(t) + (y - c[1]) * math.cos(t)) for x, y in p]
def forme(a, prof, lisse=True):
    q = spline(prof, False) if lisse else np.array(prof, float); g = [(a.cx - h, y) for h, y in q]; return a.P(*g, *mir(a, g)[::-1]), q
def poli(a, half, dv=0):
    """métal tourné : reflet à gauche, ombre à droite, liseré clair au bord"""
    t = np.clip((a.X - a.cx) / np.maximum(half, .5), -1, 1); G = lambda c, w: np.exp(-((t - c) / w) ** 2)
    return (.7 - .2 * t + .3 * G(-.46, .15) - .2 * G(-1, .13) - .2 * G(.6, .2) + .14 * G(.93, .07) + dv).astype(np.float32)
def tour(a, prof, c, lisse=True, dv=0, sep=True, em=False):
    m, q = forme(a, prof, lisse); a.add(m, (T if em else M)(c), v=poli(a, np.interp(a.Y, q[:, 1], q[:, 0]), dv), sep=sep); return m
def bande(a, m, y, h, c, dv=0): b = m & (a.Y > y) & (a.Y < y + h); xs = a.X[b]; a.add(b, M(c), v=poli(a, max(1, a.cx - xs.min()) if xs.size else 1, dv)); return b
def bord(a, y, w, r, c, dedans=None, ep=2.):
    a.add(a.E(a.cx, y, w, r), M(c), v=np.clip(.86 - (a.X - a.cx) / w * .2, 0, 1)); i = a.E(a.cx, y + .5, w - ep, r - ep * .55); a.add(i, T(dedans) if dedans else M(mixc(c, 0x181020, .62)), v=.62 if dedans else .44)
    if HC[0]: e = EMB[0]; a.add(i, mixc(e, 0x3a0c10, .3), v=.62); a.add(a.E(a.cx, y + .9, (w - ep) * .8, (r - ep * .55) * .62) & i, e, v=.88, sep=False); return  # Hardcore : métal en fusion dans la vasque
    if dedans: a.add(a.E(a.cx - w * .3, y + .2, w * .3, max(.8, r * .22)) & i, 0xffffff if not HC[0] else T(dedans), v=.95, sep=False)
def anse(a, p, w0, w1, c, **k): [a.add(m, M(c), 2, amb=.36, dif=.6, spec=.35) for m in (a.L(p, w0, w1, **k), a.L(mir(a, p), w0, w1, **k))]
def pied(a, c, y0, y1, f=10, n=4.6, t=2.4): m = (y0 + y1) / 2 - 1; tour(a, [(t + 2.4, y0), (t, y0 + 3), (t, m - 2.4)], c); tour(a, [(t, m + 1.6), (t + .4, y1 - 5), (f * .6, y1 - 2.6), (f, y1 - .2), (f, y1 + 1)], c); tour(a, [(t, m - 2.8), (n, m), (t, m + 2.8)], c)
def bille(a, x, y, r, c, metal=False): a.add(a.E(x, y, r), (M if metal else T)(c), r, amb=.34, dif=.58, spec=.45); not HC[0] and a.add(a.E(x - r * .34, y - r * .4, r * .24), 0xffffff, v=.96, sep=False)
def email(a, m, c, b=4, sep=True, v=None): a.add(m, T(c), b, amb=.4, dif=.55, sep=sep, v=v)
def gemme(a, x, y, w, h, c):
    q = [(x, y - h), (x + w, y - h * .2), (x, y + h), (x - w, y - h * .2)]; a.add(a.P(*q), T(c), v=.62); a.add(a.P(q[0], (x, y + h), q[3]), T(c), v=.8, sep=False); a.add(a.P(q[0], (x + w * .45, y - h * .2), (x - w * .45, y - h * .2)), T(c), v=.95, sep=False)
def pic(a, x, y, w, h, t, c): q = rot([(x - w, y), (x - w * .5, y - h * .7), (x, y - h), (x + w * .7, y - h * .6), (x + w, y)], (x, y), t); s = rot([(x + w * .1, y), (x, y - h), (x + w * .7, y - h * .6), (x + w, y)], (x, y), t); a.add(a.P(*q), T(c), v=.86); a.add(a.P(*s), T(c), v=.56, sep=False)
def aile(a, x, y, plumes, c, w=3.6, cote=(0, 1), c2=None):
    """aile en guise d'anse : plumes (longueur, angle) depuis l'épaule de la coupe"""
    for s in cote:
        for i, (l, t) in enumerate(plumes):
            q = [(x, y), (x + l * .4, y - w), (x + l * .85, y - w * .7), (x + l, y), (x + l * .7, y + w * .7), (x + l * .3, y + w * .5)]; q = rot(q, (x, y), t); q = mir(a, q) if s else q; k = c2 if s and c2 else c; a.add(a.S(*q), M(k) if HC[0] else k, 2.6, amb=.38, dif=.58)
BOLT = [(5, -26), (-15, 3), (-3, 3), (-8, 26), (15, -5), (2, -5), (11, -26)]
def eclair(a, x, y, k, c=0xffe03c, s=1): email(a, a.P(*[(x + px * k * s, y + py * k) for px, py in BOLT]), c, 2)
def etoile(a, x, y, R, r, c, n=5, b=4): m = a.P(*[(x + q * math.sin(math.pi * i / n), y - q * math.cos(math.pi * i / n)) for i in range(2 * n) for q in ((R, r)[i % 2],)]); a.add(m, M(c) if c == OR else T(c), b, amb=.36, dif=.6, spec=.3)
def flamme(a, x, y, k, c=0xf2602a, d=0xffd24a):
    f = lambda q, s: a.S(*[(x + u * k * s, y + 8 * k * (1 - s) + v * k * s) for u, v in q]); q = [(1, -15), (5, -7), (10, 0), (9, 9), (0, 14), (-9, 9), (-10, -1), (-5, -4), (-4, -10)]; email(a, f(q, 1), c, 3); email(a, f(q, .52), d, 2, v=.86)
def socle(a, c, w=20, plaque=OR):
    x, b = a.cx, a.by
    if HC[0]:
        for s in (1, -1):
            for px, h, t in ((w - 2, 13, 62), (w - 5, 15, 34)): q = rot([(x + px - 4, b - 6), (x + px - 1.6, b - 6 - h * .6), (x + px + 1, b - 6 - h), (x + px + 2.6, b - 6 - h * .5), (x + px + 4, b - 6)], (x + px, b - 6), t); a.add(a.P(*(q if s > 0 else mir(a, q))), 0x3c3044, 3, amb=.28, dif=.7, spec=.3)
        a.add(a.P((x - w + 4, b - 17), (x + w - 4, b - 17), (x + w - 1, b - 12), (x - w + 1, b - 12)), 0x5a4a60, v=.62); m = a.P((x - w, b - 13), (x + w, b - 13), (x + w + 3, b - 4), (x + w + 1, b), (x - w - 1, b), (x - w - 3, b - 4)); a.add(m, 0x3e3246, 3.4, amb=.3, dif=.62, spec=.2)
        for d, r in ((-w * .56, 2.4), (0, 3.4), (w * .56, 2.4)): a.add(a.E(x + d, b - 6.6, r + 1.3), 0x181018, v=.3); a.add(a.E(x + d, b - 6.6, r), EMB[0], r, amb=.5, spec=.5)
        return
    a.add(a.R(x - w + 3, b - 18, 2 * w - 6, 6, 1), c, v=poli(a, w - 3, .1)); a.add(a.R(x - w, b - 13, 2 * w, 13, 2), c, v=poli(a, w, -.06)); a.add(a.R(x - w, b - 13, 2 * w, 1.4), c, v=.9, sep=False)
    a.add(a.R(x - 8.6, b - 10.4, 17.2, 7.4, 1), plaque, 1.6, amb=.44, dif=.5, spec=.2); [a.add(a.R(x - u, b - v, 2 * u, 1), mixc(plaque, 0x402008, .55), v=.4, sep=False) for u, v in ((5.6, 8), (3.6, 5.6))]
MAR, EBE, NUI, NEI = 0x5a5478, 0x7a4e32, 0x3c3c66, 0x9aa8c4
# ---- Kanto
def kanto_1(a):  # Givre : calice taillé dans la glace, ailes d'Artikodin
    c = 0x86d2f4; aile(a, 45, 31, [(17, 24), (20, 2), (21, -20), (18, -42)], 0x6cb8ec); [pic(a, *q, 0xa6e6fc) for q in ((23, 20, 4, 11, -14), (41, 20, 4, 11, 14), (27.4, 20, 4, 15, -5), (36.6, 20, 4, 15, 5), (32, 20, 4.6, 19, 0))]
    q = [(-16, 18), (-10, 38), (-4, 46), (4, 46), (10, 38), (16, 18)]; P = [(32 + x, y) for x, y in q]; a.add(a.P(*P), T(c), v=.6); [a.add(a.P(*s), T(c), v=v, sep=False) for s, v in ((((16, 18), (25, 18), (22, 38)), .74), (((25, 18), (37, 18), (32, 44)), .9), (((25, 18), (22, 38), (28, 46), (32, 44)), .82), (((48, 18), (42, 38), (39, 28)), .42))]
    a.add(a.R(15, 16.4, 34, 3.6, 1.4), T(0xd8f6ff), 2, spec=.3); [a.add(a.L([(32 - 5 * math.cos(t), 29 - 5 * math.sin(t)), (32 + 5 * math.cos(t), 29 + 5 * math.sin(t))], 1.3, smooth=False), 0xffffff if not HC[0] else T(0xd8f6ff), v=.96, sep=False) for t in (0, 1.05, 2.1)]; pied(a, 0xa8dcf4, 46, 62); socle(a, MAR, plaque=ARG)
def kanto_2(a):  # Tonnerre : urne d'or, anses en éclair
    for s in (1, -1): q = [(46, 20), (60, 16), (54, 26), (61, 26), (46, 43), (50, 32), (44, 32)]; a.add(a.P(*(q if s > 0 else mir(a, q))), T(0xffe44a), 2.2, amb=.42, dif=.55)
    m = tour(a, [(15, 17), (16, 24), (14.6, 34), (9, 42), (4, 46)], OR); bande(a, m, 21, 3, 0x4a4a72); bord(a, 17, 16, 3.4, OR); email(a, a.E(32, 32, 8.4), 0x3c3c68, 4); eclair(a, 32, 32, .27); pied(a, OR, 46, 62); socle(a, NUI)
def kanto_3(a):  # Brasier : vasque de cuivre, ailes de Sulfura
    aile(a, 44, 30, [(15, 36), (20, 12), (22, -12), (19, -36)], 0xf0702a, 4); m = tour(a, [(17, 18), (17, 24), (13, 36), (7, 43), (4, 46)], CUI); bande(a, m, 21.4, 2.6, OR, .05); bord(a, 18, 17.6, 3.8, CUI, 0xff8a2a); flamme(a, 32, 34, .56); pied(a, CUI, 46, 62); bille(a, 32, 53, 2.6, 0xff5a34); socle(a, 0x7a3a34)
def kanto_4(a):  # Psychique : orbe en lévitation tenu par trois griffes, anneau
    c = 0xb8a4e4; anse(a, [(41, 41), (53, 36), (52, 20), (44, 12)], 3.6, 1.6, c); a.add(a.E(32, 23, 24, 6.4, -14) & ~a.E(32, 23, 21, 4.2, -14), T(0xf078c8), v=.8); bille(a, 32, 22, 12.4, 0xa45cf0); a.add(a.E(32, 22, 7, 4.4) & ~a.E(32, 22, 5.4, 2.8), T(0xf0c8ff), v=.94, sep=False); a.add(a.E(32, 22, 1.7), T(0xffffff), v=.95, sep=False); a.add(a.E(32, 23, 24, 6.4, -14) & ~a.E(32, 23, 21, 4.2, -14) & (a.Y > 23 - (a.X - 32) * .25), T(0xf078c8), v=.86)
    [a.add(a.L(p, 4, 1.6), M(c), 2, spec=.35) for p in ([(28, 44), (21, 40), (18, 33)], [(36, 44), (43, 40), (46, 33)])]; tour(a, [(9, 38.6), (8, 42), (4, 46)], c); pied(a, c, 46, 62); socle(a, 0x4e3a74, plaque=ARG)
def pokeball(a, x, y, r):
    m = a.E(x, y, r); a.add(m, T(0xf4f4f8), r, amb=.36, dif=.58, spec=.2); a.add(m & (a.Y < y), T(0xe8383c), r, amb=.36, dif=.58, spec=.4); a.add(m & (abs(a.Y - y) < r * .13), 0x2a2434, v=.3); a.add(a.E(x, y, r * .32), 0x2a2434, v=.3); a.add(a.E(x, y, r * .2), T(0xffffff), v=.95)
def grande(a, c, haut=24, large=21):
    """vasque des coupes de Maître (88×108)"""
    m = tour(a, [(large, haut), (large + .6, haut + 9), (large - 3, haut + 22), (large * .52, haut + 32), (5.4, haut + 37)], c); return m
def piedm(a, c): pied(a, c, 60, 90, 15, 6.6, 3.4)
def soclem(a, c, w=29): socle(a, c, w)
def kanto_5(a):  # Maître de Kanto : grande coupe d'or, Poké Ball et lauriers
    anse(a, [(62, 31), (77, 26), (80, 40), (70, 51), (58, 54)], 4.6, 2.6, OR); anse(a, [(66, 34), (72, 34), (71, 41), (65, 45)], 2, 1.4, OR); m = grande(a, OR); bande(a, m, 29, 3.4, 0xc83a40, .05); bord(a, 24, 22.4, 4.6, OR); etoile(a, 44, 13, 11, 4.8, OR)
    for s in (0, 1):
        for i in range(5): t = 118 - i * 26; x, y = 44 + 15.4 * math.sin(math.radians(t)), 44 - 13 * math.cos(math.radians(t)); q = rot([(x - 1, y), (x + 1.4, y - 3), (x + 6, y - 2.4), (x + 3, y + 1.6)], (x, y), t - 150); a.add(a.S(*(mir(a, q) if s else q)), T(0x4cb85a), 1.8, amb=.42)
    pokeball(a, 44, 44, 9.4); piedm(a, OR); soclem(a, 0x9a2c3c)
# ---- Johto
def johto_1(a):  # Orage : nuage d'orage posé sur la coupe, moustaches de Raikou
    anse(a, [(45, 38), (55, 34), (58, 24), (54, 17), (61, 10)], 4, 1.4, 0x9ac4f4); m = tour(a, [(14.6, 22), (15, 29), (12, 38), (4, 46)], OR); [email(a, a.P(*q), 0x3a3448, 1.6) for q in (((17, 26), (25, 29), (17.6, 31)), ((47, 26), (39, 29), (46.4, 31)), ((19, 35), (26, 36), (21.6, 39)), ((45, 35), (38, 36), (42.4, 39)))]
    n = np.any([a.E(*q) for q in ((20, 19, 9, 7), (31, 13, 10.6, 9), (43, 18, 10, 8), (32, 20, 17, 5.4))], 0); a.add(n, T(0x8a7cc4), 6, amb=.38, dif=.58); eclair(a, 32, 32, .4); pied(a, OR, 46, 62); socle(a, NUI)
def johto_2(a):  # Volcan : montagne en éruption portée sur un plat d'or
    k = [a.E(*q) for q in ((29, 6, 5, 4), (36, 4, 5.4, 4), (33, 8, 6, 3.4))]; a.add(np.any(k, 0), T(0xb8aeb8), 4, amb=.4)
    m = a.P((24, 14), (40, 14), (42, 20), (45, 26), (46, 30), (52, 36), (57, 43), (7, 43), (12, 36), (18, 30), (19, 25), (22, 20)); a.add(m, T(0x8a5c50), 6, amb=.32, dif=.64); a.mod(m & (a.X - a.Y * .5 > 22), -.14); [a.mod(a.P(*q) & m, d) for q, d in ((((21, 24), (13, 39), (19, 40)), .1), (((20, 26), (20, 42), (24, 42)), -.16), (((43, 26), (44, 42), (49, 42)), -.12))]
    a.add(a.L([(30, 15), (28, 23), (31, 31), (25, 42)], 6.4, 4.4) & (m | (a.Y < 16)), T(0xff6a1e), 2, amb=.44); a.add(a.L([(30, 15), (28.4, 23), (31, 31), (26, 42)], 2.4, 1.6), T(0xffd84a), v=.88, sep=False); a.add(a.L([(37, 15), (39, 23), (37, 29), (42, 37)], 4.4, 2.6), T(0xff6a1e), 2, amb=.44); a.add(a.L([(37, 15), (39, 23), (37.4, 29)], 1.6, 1), T(0xffd84a), v=.88, sep=False)
    a.add(a.E(32, 14.4, 8.6, 2.8), T(0x6a4440), v=.6); a.add(a.E(32, 14.8, 6.6, 1.8), T(0xffd84a), v=.88); anse(a, [(50, 45), (60, 42), (60, 34), (55, 33)], 3.4, 1.6, OR); tour(a, [(24, 41), (22, 45), (12, 49), (4, 51)], OR); a.add(a.R(7, 40, 50, 3.4, 1.6), M(OR), v=poli(a, 25, .1)); pied(a, OR, 49, 62); socle(a, 0x7a3a34)
def johto_3(a):  # Aurore : cristal de Suicune, rubans blancs
    for s in (0, 1):
        for p in ([(44, 24), (55, 18), (60, 27), (53, 36), (61, 46)], [(44, 30), (51, 30), (52, 40), (47, 47)]): a.add(a.L(mir(a, p) if s else p, 4.2, 1.4), T(0xf0f4ff), 2, amb=.46, dif=.5)
    H = [(32, 2), (42, 9), (39, 19), (25, 19), (22, 9)]; a.add(a.P(*H), T(0x6ae0e8), v=.66); a.add(a.P((32, 2), (22, 9), (25, 19), (32, 13)), T(0x6ae0e8), v=.84, sep=False); a.add(a.P((32, 2), (37, 9), (32, 13), (27, 9)), T(0x6ae0e8), v=.96, sep=False)
    m = tour(a, [(13, 19), (15.6, 25), (13, 36), (4, 46)], 0x68b4ec, em=True); [a.add(a.L([(18, y), (26, y + 3), (36, y - 1.6), (46, y + 1)], 2.2) & m, T(c), v=.86, sep=False) for y, c in ((26, 0xa0f4d8), (31, 0xc8b0ff), (36, 0xffb4e0))]; bord(a, 19, 13.6, 2.8, ARG, 0x9af0f4); pied(a, ARG, 46, 62); socle(a, MAR, plaque=ARG)
def johto_4(a):  # Abysses : amphore de Lugia, ailes et perle
    aile(a, 42, 27, [(13, 58), (19, 32), (23, 6), (20, -18)], 0xdce4f4, 4.2); m = tour(a, [(8, 12), (6.4, 17), (12, 25), (14, 33), (9, 43), (4, 47)], 0xd4dcee); [email(a, a.P(*q), 0x4a68c0, 1.6) for q in (((20, 25), (28, 28), (19, 30)), ((44, 25), (36, 28), (45, 30)))]; bord(a, 11.6, 9.4, 2.6, ARG, 0x3a78d0); a.add(a.E(32, 35, 7.6), T(0x3a5cb8), 3); bille(a, 32, 35, 5.4, 0xf4e8f8)
    pied(a, 0xa8b8d8, 47, 62); socle(a, 0x34508c, plaque=ARG)
def johto_5(a):  # Maître de Johto : éventail de plumes d'Ho-Oh, sept couleurs
    for i, c in enumerate((0xf0504a, 0xff9a34, 0xffd84a, 0x6ad05a, 0x4ac0e8, 0x5a78f0, 0xc070e8)): t = (i - 3) * 21; q = rot([(44, 27), (40.4, 16), (40, 6), (44, 1), (48, 6), (47.6, 16)], (44, 32), t); a.add(a.S(*q), T(c), 3, amb=.42, dif=.54); q = rot([(44, 24), (44, 7)], (44, 32), t); a.add(a.L(q, 1.2, smooth=False), T(0xfff4d0), v=.92, sep=False)
    aile(a, 62, 42, [(16, 44), (20, 20), (22, -4)], 0xf0a030, 4.6); m = grande(a, OR, 26); [a.add(m & (abs(a.Y - y - .006 * (a.X - 44) ** 2 * -1) < 1.1), T(c), v=.8, sep=False) for y, c in ((36, 0xf0504a), (38.2, 0xffe04a), (40.4, 0x6ad05a), (42.6, 0x4aa8f0), (44.8, 0xb070e8))]; bord(a, 26, 22, 4.4, OR); bille(a, 44, 50, 4.6, 0xf0504a); piedm(a, OR); soclem(a, 0x9a2c3c)
# ---- Hoenn
def hoenn_1(a):  # Golems : bloc de pierre, points des trois Regi
    for s in (0, 1): q = [(46, 20), (59, 20), (59, 40), (46, 40)]; k = [(47, 25), (54, 25), (54, 35), (47, 35)]; a.add(a.P(*(mir(a, q) if s else q)) & ~a.P(*(mir(a, k) if s else k)), T(0x8a8478), 3)
    m = a.P((14, 14), (50, 14), (48, 38), (40, 46), (24, 46), (16, 38)); a.add(m, T(0xb0a690), 5, amb=.34, dif=.6); a.mod(m & (a.X > 42), -.12); a.add(a.R(12, 11, 40, 6, 1), T(0xc8bea8), 2.4); [a.add(a.L(p, 1, smooth=False), T(0x6a6050), v=.36, sep=False) for p in ([(18, 22), (22, 26), (21, 31)], [(45, 36), (41, 39)])]
    [bille(a, 32 + x, 28 + y, 2, c) for x, y, c in ((0, 0, 0xffd84a), (-7, 0, 0xf06a3c), (7, 0, 0x5ac0f0), (0, -6, 0xf06a3c), (0, 6, 0x5ac0f0), (-13 + .6, 0, 0xffd84a), (12.4, 0, 0xffd84a))]; a.add(a.R(25, 46, 14, 5, 1), T(0x9a907c), 2); a.add(a.R(28, 50, 8, 9, 1), T(0xb0a690), 2); a.add(a.R(22, 57, 20, 6, 1), T(0x9a907c), 2); socle(a, 0x6a6458, plaque=ARG)
def hoenn_2(a):  # Éon : une aile rouge, une aile bleue, Rosée Âme
    aile(a, 42, 30, [(15, 30), (21, 4), (22, -24)], 0xf05060, 4.6, c2=0x4a80f0); m = tour(a, [(13, 21), (14.4, 27), (11, 37), (4, 46)], BLA); a.add(m & (a.Y > 29) & (a.X < 32), T(0x4a80f0), v=poli(a, 14, .02), sep=False); a.add(m & (a.Y > 29) & (a.X >= 32), T(0xf05060), v=poli(a, 14, .1), sep=False); bande(a, m, 27, 2.6, OR, .05); bord(a, 21, 14.4, 3, OR); [a.add(a.L(p, 2.6, 1.4), M(OR), 1.6) for p in ([(27, 20), (24, 15), (26, 10)], [(37, 20), (40, 15), (38, 10)])]; bille(a, 32, 12, 7, 0x8ae0f8); a.add(a.S((32, 8), (34.6, 13), (32, 16), (29.4, 13)), T(0xf0b0f0), v=.9, sep=False); pied(a, OR, 46, 62); socle(a, MAR)
def hoenn_3(a):  # Magma de Groudon : roche rouge, griffes et lave
    for x, y, t in ((45, 38, 66), (47, 29, 62), (47, 20, 48)): q = rot([(x - 4, y), (x - 2, y - 9), (x + 1, y - 16), (x + 3, y - 8), (x + 4, y)], (x, y), t); [a.add(a.P(*z), T(0xe8dcc8), 2.4, amb=.4) for z in (q, mir(a, q))]
    m = tour(a, [(17, 17), (17.6, 24), (15, 36), (9, 43), (5, 46)], 0xc4403a, em=True); [a.add(a.L(p, 1.8, 1.2, smooth=False) & m, T(0xffa030), v=.88) for p in ([(15, 28), (22, 25), (28, 30), (36, 26), (43, 30), (50, 26)], [(28, 30), (26, 38), (30, 45)], [(36, 26), (40, 38)])]; bord(a, 17, 18, 4, 0x8a3a38, 0xffa030); pied(a, 0x8c5048, 46, 62); socle(a, 0x6a3c3c)
def hoenn_4(a):  # Céleste : coupe d'émeraude, Rayquaza enroulé
    v = 0x34a868; dos = [(20, 60), (40, 57), (45, 51), (30, 47)]; m = tour(a, [(14, 20), (14.6, 27), (11.6, 38), (4, 46)], OR); bord(a, 20, 14.8, 3.2, OR, 0x8af0c0); pied(a, OR, 46, 62)
    a.add(a.L([(44, 57), (28, 60), (20, 54), (30, 49), (44, 45), (52, 36), (38, 33), (20, 34), (11, 26), (15, 14)], 5, 7.4), T(v), 3, amb=.36, dif=.6); [a.add(a.E(x, y, 1.5), T(0xffe04a), v=.9) for x, y in ((25, 55), (35, 47.4), (48, 41), (40, 33.4), (27, 33.6), (14.6, 29), (12, 21))]
    h = a.S((10, 12), (15, 5), (25, 6), (30, 11), (24, 15), (15, 17)); [a.add(a.P(*q), T(v), 1.6) for q in (((14, 8), (4, 1), (9, 11)), ((19, 6), (17, 0), (24, 5)))]; a.add(h, T(v), 4, amb=.4); a.add(a.E(21, 9.6, 1.5), T(0xffe04a), v=.95); socle(a, 0x2e6454)
def hoenn_5(a):  # Maître de Hoenn : grande étoile de Jirachi, hélice de Deoxys
    for s in (0, 1): p = [(62, 34), (74, 30), (80, 40), (72, 48), (76, 58)]; a.add(a.L(mir(a, p) if s else p, 5.4, 1.6), T(0xf0703c if not s else 0x3ca8b8), 2.4, amb=.4)
    m = grande(a, OR, 30, 20); bande(a, m, 35, 3.4, 0x3a5cb0, .1); bord(a, 30, 21, 4.4, OR); etoile(a, 44, 16, 16, 7.4, OR, b=6); [email(a, a.P(*rot([(44, 1.6), (41.4, 8.4), (46.6, 8.4)], (44, 16), t)), 0x4ac8c0, 1.4) for t in (0, 72, -72)]; bille(a, 44, 17, 4, 0xa46af0)
    bille(a, 44, 48, 6, 0xb05cf0); piedm(a, OR); [a.add(a.L([(44 + s * 6 * math.sin(t), 69 + t * 2.2) for t in np.linspace(0, 6.3, 12)], 2.4), T(c), 1.4, amb=.44) for s, c in ((1, 0xf0703c), (-1, 0x3ca8b8))]; soclem(a, 0x2c6a5c)
# ---- Sinnoh
def sinnoh_1(a):  # Lacs : bassin d'argent, gemmes de Créhelf, Créfollet, Créfadet
    anse(a, [(49, 34), (60, 32), (60, 22), (52, 24)], 3.6, 2, ARG); m = tour(a, [(20, 25), (19, 31), (13, 40), (4, 46)], ARG); bord(a, 25, 21, 5, ARG, 0x4ab0f0); [a.add(a.L(p, 1.2) & a.E(32, 25.6, 18, 3.6), T(0xc8f0ff), v=.94, sep=False) for p in ([(18, 26), (24, 24.6), (30, 26.4)], [(35, 27), (41, 25.4), (46, 26)])]
    gemme(a, 19, 13, 5, 8, 0xffd84a); gemme(a, 45, 13, 5, 8, 0x4a90f4); gemme(a, 32, 10, 6, 9.6, 0xf478b0); [a.add(a.E(x, 35 + d, 1.8), T(c), 1.6, amb=.5) for x, d, c in ((22, -1, 0xffd84a), (32, 1.6, 0xf478b0), (42, -1, 0x4a90f4))]; pied(a, ARG, 46, 62); socle(a, NUI, plaque=ARG)
def sinnoh_2(a):  # Nouvelle Lune : coupe d'ombre, croissant de Cresselia
    c = 0x54487a; [a.add(a.S(*q), T(0x3a3050), 3, amb=.38) for q in deux(a, lambda *p: p, [(44, 24), (54, 22), (61, 13), (59, 26), (62, 34), (54, 35), (52, 43), (43, 37)])]; m = tour(a, [(13, 23), (15, 29), (11, 39), (4, 46)], c); bande(a, m, 27, 2.4, 0xd84a5c, .1); bord(a, 23, 13.8, 3, 0x7868a8)
    a.add(a.E(32, 12, 11) & ~a.E(37.4, 9.6, 9), T(0xffe690), 4, amb=.44, dif=.5, spec=.2); bille(a, 38.4, 11, 2.4, 0xf4a0e0); a.add(a.S((25, 34), (32, 31), (39, 34), (32, 38)), T(0x8af0f8), v=.86); a.add(a.E(32, 34.4, 1.6), 0x1c1830, v=.2); pied(a, c, 46, 62); socle(a, 0x342c54, plaque=ARG)
def sinnoh_3(a):  # Magma d'Heatran : creuset de fonte et croix d'acier
    c = 0x8a7068; anse(a, [(47, 25), (58, 25), (58, 37), (48, 38)], 4.4, 4.4, FER, smooth=False); m = tour(a, [(16, 19), (19, 27), (18, 37), (12, 44), (6, 47)], c); bande(a, m, 23, 4, FER, .1); [a.add(a.E(x, 25, 1.1), 0xd8dcec if not HC[0] else 0x9a8a98, v=.9) for x in (17, 24.6, 32, 39.4, 47)]; bord(a, 19, 17, 4, FER, 0xffa42e, 2.6)
    a.add(a.E(32, 35.6, 9.4), M(FER), 2, spec=.2); a.add(a.E(32, 35.6, 7.4), T(0x3a2a2c), v=.32); [a.add(a.L(p, 3.4, smooth=False) & a.E(32, 35.6, 7.4), T(0xff8a2a), v=.8, sep=False) for p in ([(26, 29.6), (38, 41.6)], [(38, 29.6), (26, 41.6)])]; a.add(a.E(32, 35.6, 2.6), T(0xffe07a), v=.92, sep=False); [a.add(a.P(*z), M(FER), 2.4) for z in deux(a, lambda *p: p, [(38, 44), (46, 46), (43, 62), (37, 62), (39, 52)])]; tour(a, [(5, 47), (4, 54), (6, 62)], c); socle(a, 0x5a4448)
def moitie(a, m, c1, c2, h, dv1=0, dv2=.1): a.add(m & (a.X < a.cx), M(c1), v=poli(a, h, dv1), sep=False); a.add(m & (a.X >= a.cx), M(c2), v=poli(a, h, dv2), sep=False)
def sinnoh_4(a):  # Diamant-Perle : Dialga d'un côté, Palkia de l'autre
    b, r = 0x4a78d0, 0xe0a0c8; p = [(20, 22), (6, 18), (9, 30), (4, 38), (20, 38), (12, 32)]; a.add(a.P(*p), M(b), 2.4, spec=.3); a.add(a.L([(45, 24), (57, 18), (61, 30), (54, 40), (45, 38)], 4.6, 2), M(r), 2, spec=.3); m, q = forme(a, [(15, 20), (15.6, 27), (12, 38), (4, 46)]); a.add(m, M(b), v=.6); moitie(a, m, b, r, np.interp(a.Y, q[:, 1], q[:, 0])); a.add(a.R(31.2, 20, 1.6, 26), M(ARG), v=.92); bord(a, 20, 16, 3.4, ARG)
    gemme(a, 23, 10, 6.6, 9, 0x7ad0ff); bille(a, 42, 11, 6.4, 0xf8dcec); gemme(a, 32, 33, 4.6, 6.4, 0xfff0a0); pied(a, ARG, 46, 62); socle(a, NUI, plaque=ARG)
def sinnoh_5(a):  # Maître de Sinnoh : la roue d'Arceus
    w = a.E(44, 22, 21) & ~a.E(44, 22, 15.6); [w.__ior__(a.P(*rot([(40, 6), (44, 0), (48, 6), (44, 12)], (44, 22), t))) for t in (0, 60, -60, 120, -120, 90, -90)[:5]]; a.add(w, M(OR), 2.6, amb=.38, dif=.6, spec=.35); [bille(a, *rot([(44, 3.6)], (44, 22), t)[0], 2, 0x5ae08a) for t in (0, 60, -60)]
    anse(a, [(62, 40), (76, 38), (77, 50), (66, 56), (58, 58)], 4.4, 2.4, OR); m = grande(a, 0xf0ecf4, 32, 20); bande(a, m, 37, 3.4, OR, .05); bord(a, 32, 21, 4.4, OR, 0xfff4c0); a.add(a.E(44, 50, 8.4), M(OR), 2.4); bille(a, 44, 50, 6, 0x4ac878); [a.add(a.P(*q), T(0xf0ecf4), 2) for q in deux(a, lambda *p: p, [(41, 32), (33, 25), (36, 14), (40, 24)])]; bille(a, 44, 22, 5, 0xf04a50); piedm(a, OR); soclem(a, 0x4a5090)
# ---- Unys
def epee(a, x, s, c):
    a.add(a.P((x - 2.6, 12), (x, 3), (x + 2.6, 12), (x + 2.6, 42), (x - 2.6, 42)), T(0xdce8f4), v=.8); a.add(a.P((x, 3), (x + 2.6, 12), (x + 2.6, 42), (x, 42)), T(0xdce8f4), v=.52, sep=False); a.add(a.R(x - 6, 41, 12, 3.6, 1.4), M(OR), 1.8, spec=.3); a.add(a.R(x - 1.6, 44, 3.2, 8), T(c), 1.4); bille(a, x, 53.4, 2.4, c)
def unys_1(a):  # Justiciers : écu entre deux lames
    epee(a, 9.4, 1, 0x4a80d8); epee(a, 54.6, 1, 0x4ab86a); anse(a, [(44, 30), (54, 30)], 3.4, 3.4, OR, smooth=False); m = tour(a, [(15, 17), (15.4, 26), (12, 37), (4, 46)], 0x6ac4a8); bande(a, m, 20.6, 2.6, OR, .05); bord(a, 17, 16, 3.4, OR); s = [(24, 25), (32, 23), (40, 25), (39, 35), (32, 42), (25, 35)]; a.add(a.P(*s), M(OR), 2, spec=.3); s = [(26.4, 27), (32, 25.6), (37.6, 27), (37, 34.4), (32, 39), (27, 34.4)]; a.add(a.P(*s), T(0xe85a4a), v=.66); a.add(a.P(s[0], s[1], (32, 39), s[5]), T(0xf4f4fc), v=.86, sep=False); pied(a, OR, 46, 62); socle(a, 0x3a6a54)
def unys_2(a):  # Nuées : tornade montée en coupe
    n = lambda P, c: a.add(np.any([a.E(*q) for q in P], 0), T(c), 5, amb=.44, dif=.52); n(((52, 28, 7, 5), (58, 24, 5, 4), (46, 26, 7, 6)), 0xdce4f8); n(((12, 32, 7, 5), (6, 28, 5, 4), (18, 30, 7, 6)), 0xdce4f8)
    for y, w, d, c in ((60, 7, 0, 0x7a94d8), (54, 6, 2, 0x92acec), (48, 7.4, -1, 0x7a94d8), (41.6, 10, 1.6, 0x92acec), (34.4, 13, -1.4, 0x7a94d8), (26.4, 16, 1, 0x92acec), (17.6, 19, 0, 0xa8c0f8)): a.add(a.E(32 + d, y, w, 4.6), T(c), 4, amb=.38, dif=.6); a.add(a.L([(32 + d - w * .7, y - .4), (32 + d - w * .1, y + 1.6), (32 + d + w * .5, y + .8)], 1.3), T(0xf0f6ff), v=.95, sep=False)
    a.add(a.E(32, 16, 15, 2.9), T(0x4a5ca8), v=.5); eclair(a, 32, 33, .42); n(((22, 62, 8, 5), (42, 62, 8, 5), (32, 60, 9, 5)), 0xdce4f8); socle(a, 0x4a5488, plaque=ARG)
def unys_3(a):  # Victoire : grand V de Victini
    [a.add(a.P(*q), T(0xf0683a), 3.4, amb=.4, dif=.56) for q in deux(a, lambda *p: p, [(36, 30), (47, 4), (61, 8), (50, 28), (41, 42)])]; [a.add(a.P(*q), T(0xffb45a), v=.84) for q in deux(a, lambda *p: p, [(44, 21), (50, 9), (56, 10.6), (48, 24)])]; m = tour(a, [(15, 24), (14, 31), (10, 39), (4, 46)], 0xf6dca8); bord(a, 24, 15.8, 3.2, OR); a.add(a.P((21, 27), (27, 27), (32, 37), (37, 27), (43, 27), (35, 43), (29, 43)), M(OR), 2, amb=.4, spec=.3); email(a, a.P((22.6, 28.4), (26, 28.4), (32, 40), (38, 28.4), (41.4, 28.4), (34, 41.6), (30, 41.6)), 0xf0483a, 1.4)
    [bille(a, x, 60.6 - 32, 2.4, 0x4aa4f8) for x in (20, 44)] if 0 else None; pied(a, OR, 46, 62); bille(a, 32, 53, 2.8, 0x4aa4f8); socle(a, 0x8a4a34)
def unys_4(a):  # Noir et Blanc : Reshiram et Zekrom
    n, b = 0x40404e, 0xf2f2f6; aile(a, 44, 30, [(14, 34), (19, 8), (20, -20)], b, 4.4, cote=(0,)); 
    for q in ([(20, 24), (4, 14), (8, 26), (2, 30), (9, 34), (6, 42), (20, 37)],): a.add(a.P(*q), M(n) if HC[0] else n, 2.6, amb=.42, dif=.6, spec=.3)
    m, q = forme(a, [(15, 21), (15.6, 28), (12, 38), (4, 46)]); a.add(m, M(n), v=.6); moitie(a, m, n, b, np.interp(a.Y, q[:, 1], q[:, 0]), .06, .12); bord(a, 21, 16, 3.4, ARG); o = a.E(32, 32, 8.4); a.add(o, M(ARG), 2); o = a.E(32, 32, 6.6); y = (o & (a.X < 32) & ~a.E(32, 28.7, 3.3)) | (a.E(32, 35.3, 3.3)); a.add(o, T(0x2c2c3a), v=.4); a.add(y, T(0xffffff), v=.94); a.add(a.E(32, 28.7, 1.2), T(0xffffff), v=.94, sep=False); a.add(a.E(32, 35.3, 1.2), T(0x2c2c3a), v=.3, sep=False)
    bille(a, 24, 12, 5.4, 0xf4f0f4); bille(a, 40, 12, 5.4, 0x3c3c50); a.add(a.E(24, 12, 1.6), T(0xf05a4a), v=.8, sep=False); a.add(a.E(40, 12, 1.6), T(0x5ac8ff), v=.9, sep=False); pied(a, ARG, 46, 62); socle(a, 0x3a3a4c, plaque=ARG)
def unys_5(a):  # Maître d'Unys : le Gouffre de Kyurem, or pris par la glace
    [pic(a, *q, 0x9ae0f4) for q in ((60, 38, 5, 26, 52), (28, 38, 5, 20, -58), (62, 46, 4.4, 20, 82), (26, 46, 4.4, 24, -84), (30, 26, 5, 18, -24), (58, 26, 5, 22, 24), (37, 26, 5.4, 22, -10), (51, 26, 5.4, 18, 10), (44, 26, 6, 25, 0))]; m = grande(a, OR, 27); bande(a, m, 32, 3.4, FER, .1); bord(a, 27, 22, 4.4, OR, 0xc8f4ff)
    [a.add(a.P(*q) & m, T(0xb8ecfa), v=v) for q, v in (([(20, 34), (34, 34), (31, 41), (27, 38), (24, 48)], .84), ([(70, 34), (55, 34), (58, 44), (62, 40), (64, 50)], .7))]; gemme(a, 44, 47, 6.6, 9.4, 0xffe04a); piedm(a, OR); [pic(a, *q, 0xb8ecfa) for q in ((36, 91, 4, 11, -14), (53, 91, 4, 13, 12), (59, 91, 3.4, 8, 24))]; soclem(a, 0x3a5476)
N = {'kanto': (0x7ae0ff, 0xffe03c, 0xff7a24, 0xd07aff, 0xff8a2c), 'johto': (0xffdc3c, 0xff6a20, 0x6ae8e8, 0x6aa0ff, 0xffb43c), 'hoenn': (0xffa85a, 0xff6aa0, 0xff7a20, 0x5af08a, 0xb08aff), 'sinnoh': (0x7ac8ff, 0xb46aff, 0xff8a24, 0x9aa8ff, 0xffd04a), 'unys': (0x5af0b0, 0x8ab0ff, 0xff8a3c, 0xc8d0ff, 0x5ae4ff)}
def griffes(a, big):
    """deux griffes de fer qui se referment sous la vasque (jamais de flammes derrière)"""
    x, b, k = a.cx, a.by, 1.3 if big else 1
    p = [(x + 15 * k, b - 14), (x + 23 * k, b - 25 * k), (x + 21 * k, b - 36 * k), (x + 12 * k, b - 43 * k)]
    for q in (p, mir(a, p)): a.add(a.L(q, 6 * k, 1), 0x4c404e, 2.6, amb=.3, dif=.66, spec=.35)
    for d, y in ((22.5, 24), (21.5, 34)): z = [(x + (d - 1.5) * k, b - (y - 3) * k), (x + (d + 6) * k, b - (y + 3) * k), (x + (d - .5) * k, b - (y + 3) * k)]; [a.add(a.P(*q), 0x4c404e, 2, amb=.3, dif=.66) for q in (z, mir(a, z))]
def fissures(im, c, seed, cy, k):
    """fissures en fusion, sur la vasque"""
    a = np.array(im).astype(float); op = a[..., 3] > 0; inn = nd.binary_erosion(op, iterations=2); h, w = op.shape; r = np.random.default_rng(seed); q = Image.new('L', (w, h)); d = ImageDraw.Draw(q); lv = braise(c); t = r.uniform(.4, 1.4)
    for i in range(3):
        t += 2.1 + r.uniform(-.3, .3); x, y = w * .5 + 7 * k * math.cos(t), cy + 5 * k * math.sin(t); p = [(x, y)]
        for j in range(5): u = t + r.uniform(-1, 1); x += 3.6 * k * math.cos(u); y += 3.4 * k * math.sin(u); p.append((x, y))
        d.line(p, fill=255, width=1); j = p[2]; u = t + (.9 if i % 2 else -.9); d.line([j, (j[0] + 6 * k * math.cos(u), j[1] + 6 * k * math.sin(u))], fill=255, width=1)
    m = (np.array(q) > 0) & inn; e = nd.binary_dilation(m, np.ones((2, 2))) & inn & ~m; a[e, :3] *= .3; a[m, :3] = lv[4]; g = nd.binary_dilation(m) & inn & ~m & ~e; a[g, :3] = a[g, :3] * .62 + np.array(rgb(c)) * .38; return Image.fromarray(a.astype(np.uint8))
def go(q):
    n, c = q; big = n.endswith('_5'); w, h = (88, 108) if big else (64, 80); HC[0] = False; a = C(w, h); globals()[n](a); a.render().save(f'{O}/trophy_{n}.png')
    HC[0] = True; EMB[0] = c; a = C(w, h, 8, 4); griffes(a, big); globals()[n](a); fissures(a.render(), c, sum(map(ord, n)), (42 if big else 32) + 4, 1.35 if big else 1).save(f'{O}/hc_trophy_{n}.png')
if __name__ == '__main__':
    from multiprocessing import Pool
    L = [(f'{r}_{i + 1}', c) for r, d in N.items() for i, c in enumerate(d)]
    with Pool(4) as p: p.map(go, L, 1)
    if len(sys.argv) > 2:
        o = Image.new('RGB', (10 * 108, 5 * 118), (42, 32, 66)); o.paste((58, 12, 24), (540, 0, 1080, 590))
        for i, (n, c) in enumerate(L):
            for k, h in enumerate(('', 'hc_')): im = Image.open(f'{O}/{h}trophy_{n}.png'); o.paste(im, ((i % 5) * 108 + 540 * k + (108 - im.width) // 2, (i // 5) * 118 + 116 - im.height), im)
        o.resize((o.width * 2, o.height * 2), 0).save(sys.argv[2])
