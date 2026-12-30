"""Les 40 badges des 5 régions (64×64) : emblème émaillé serti dans le métal de sa région, et leur version Hardcore (80×80) :
le même emblème noirci et fissuré, monté sur une médaille de fer forgé hérissée de pointes."""
from neo import *; from iles import braise; import sys, os
O = sys.argv[1]; os.makedirs(O, exist_ok=True)
METAL = dict(kanto=0xf2b830, johto=0xc2cede, hoenn=0xe6965a, sinnoh=0x9db0ea, unys=0x8a93ae)
HC = [False]; RIM = [0]
def T(c): return mixc(c, 0x1c0814, .2) if HC[0] else c
def large(a, m, w): return m | (nd.distance_transform_edt(~m) / a.u <= w)
def serti(a, m, w=3.2): b = large(a, m, w); a.add(b, 0x6a5862 if HC[0] else RIM[0], 2.8, amb=.3, dif=.66, spec=.4)
def email(a, m, c, bev=7, sep=True, **k): a.add(m, T(c), bev, amb=k.pop('amb', .36), dif=k.pop('dif', .56), sep=sep, **k)
def plat(a, m, c, v=.7, sep=False): a.add(m, T(c), v=v, sep=sep)
def feu(a, m, c, v=.8, sep=False): a.add(m, c, v=v, sep=sep)
def ec(a, x, y, s=1.): a.add(a.P((x, y - 5 * s), (x + 1.2 * s, y - 1.2 * s), (x + 5 * s, y), (x + 1.2 * s, y + 1.2 * s), (x, y + 5 * s), (x - 1.2 * s, y + 1.2 * s), (x - 5 * s, y), (x - 1.2 * s, y - 1.2 * s)), 0xffffff, v=.96, sep=False) if not HC[0] else None
def luit(a, m, x, y, rx, ry, rot=-30): a.add(a.E(x, y, rx, ry, rot) & m, 0xffffff, v=.95, sep=False) if not HC[0] else a.mod(a.E(x, y, rx, ry, rot) & m, .2)
def rot(p, c, t): t = math.radians(t); return [(c[0] + (x - c[0]) * math.cos(t) - (y - c[1]) * math.sin(t), c[1] + (x - c[0]) * math.sin(t) + (y - c[1]) * math.cos(t)) for x, y in p]
def poly(n, r, t0=0, cx=32, cy=32, sy=1): return [(cx + r * math.sin(2 * math.pi * i / n + math.radians(t0)), cy - r * sy * math.cos(2 * math.pi * i / n + math.radians(t0))) for i in range(n)]
def facettes(a, ext, inn, c, sep=True):
    """couronne taillée entre deux polygones : chaque facette prend la lumière selon son orientation"""
    n = len(ext)
    for i in range(n): j = (i + 1) % n; mx, my = (ext[i][0] + ext[j][0]) / 2 - 32, (ext[i][1] + ext[j][1]) / 2 - 32; q = (-mx * .64 - my * .76) / math.hypot(mx, my); a.add(a.P(ext[i], ext[j], inn[j], inn[i]), T(c), v=.6 + .3 * q, sep=sep and i == 0)
BOLT = [(37, 6), (17, 35), (29, 35), (24, 58), (47, 27), (34, 27), (43, 6)]
def bolt(cx, cy, k): return [(cx + (x - 32) * k, cy + (y - 32) * k) for x, y in BOLT]
# ---- Kanto
def prisme(a):
    p = [a.E(32 + 14.5 * math.cos(t), 32 + 14.5 * math.sin(t), 10.6, 7.4, math.degrees(t)) for t in np.linspace(0, 2 * math.pi, 9)[:-1] - math.pi / 2]; m = np.any(p, 0); serti(a, m)
    for q, c in zip(p, (0xff5a4a, 0xff9a34, 0xffd83c, 0x7ad84a, 0x3cc8a0, 0x4aa4f8, 0x7a78f4, 0xd86ae0)): email(a, q, c, 5)
    a.add(a.E(32, 32, 9.4), 0xffd24a if not HC[0] else 0x6a5862, 4, spec=.4); email(a, a.E(32, 32, 6), 0xfff4c8, 5, spec=.4)
def goutte(a): m = a.S((32, 7), (40, 20), (49, 36), (45, 51), (32, 57), (19, 51), (15, 36), (24, 20)); serti(a, m); email(a, m, 0x3c9cf4, 14, spec=.2); plat(a, a.S((32, 15), (30, 28), (24, 40), (21, 36), (26, 24)), 0x9adcff, .8); a.mod(m & ~a.E(28, 34, 19, 22), -.14); luit(a, m, 23, 41, 2.6, 5, 10)
def ame(a): m = a.S((32, 20), (40, 9), (52, 11), (57, 23), (50, 38), (32, 56), (14, 38), (7, 23), (12, 11), (24, 9)); serti(a, m); email(a, m, 0xf060a0, 13, spec=.2); n = a.S((32, 26), (39, 17), (48, 20), (48, 29), (32, 46), (16, 29), (16, 20), (25, 17)); email(a, n, 0xff94c4, 8); a.mod(n & (a.X > 32), -.12); luit(a, m, 17, 18, 5, 3, -40)
def eclair(a): m = a.P(*BOLT); serti(a, m, 3.6); email(a, m, 0xffcf38, 5); a.mod(m & a.P((37, 6), (43, 6), (34, 27), (47, 27), (24, 58), (32, 33), (24, 33)), -.15); plat(a, a.P((36, 9), (20, 34), (24, 34), (39, 9)), 0xfff2a8, .9)
def roc(a): E_, I_ = poly(8, 25, 22.5), poly(8, 14.5, 22.5); serti(a, a.P(*E_)); facettes(a, E_, I_, 0xa89a94); email(a, a.P(*I_), 0xc4b6ae, 9); a.mod(a.P(*I_) & (a.X + a.Y > 68), -.12); luit(a, a.P(*I_), 26, 26, 4, 2.4)
def flamme(a): m = a.S((34, 5), (38, 16), (49, 28), (52, 42), (44, 54), (32, 58), (20, 54), (12, 42), (15, 28), (21, 30), (25, 17)); serti(a, m); email(a, m, 0xf04a34, 11); n = a.S((34, 22), (41, 34), (42, 46), (32, 54), (22, 46), (23, 37), (28, 38)); feu(a, n, 0xff9c30, .7, True); feu(a, a.S((33, 34), (37, 43), (32, 51), (27, 44)), 0xffe884, .84)
def marais(a): m = a.E(32, 32, 25); serti(a, m); email(a, m, 0xf0a83c, 6); a.add(a.E(32, 32, 18.6), 0x5a4218 if not HC[0] else 0x2a1a20, v=.4); email(a, a.E(32, 32, 16.4), 0xf090b0, 6); a.add(a.E(32, 32, 10.4), 0x5a4218 if not HC[0] else 0x2a1a20, v=.4); email(a, a.E(32, 32, 8.4), 0xffe690, 7, spec=.4); luit(a, m, 18, 18, 4.4, 2, -45)
def terre(a):
    m = a.S((32, 4), (41, 15), (53, 25), (50, 40), (36, 49), (32, 51), (28, 49), (14, 40), (11, 25), (23, 15)); t = a.R(29.8, 46, 4.4, 13, 2); serti(a, m | t); email(a, t, 0x3a8a3e, 2); email(a, m, 0x4cbc52, 12); a.mod(m & (a.X > 32), -.14)
    for p in ([(32, 10), (32, 50)], [(32, 46), (46, 32)], [(32, 46), (18, 32)], [(32, 33), (43, 21)], [(32, 33), (21, 21)]): plat(a, a.L(p, 2.2, 1.2, smooth=False), 0xa8f0a0, .86)
# ---- Johto
def essaim(a):
    m = a.E(32, 36, 21, 21); h = a.E(32, 14, 11, 8); serti(a, m | h); email(a, h, 0x2e2a40, 6); email(a, m, 0xb8d23c, 13); a.mod(m & (a.X > 32), -.1); a.add(a.R(30.8, 15, 2.4, 42) & m, 0x2c3018, v=.3)
    for x, y, r in ((21, 30, 4), (43, 30, 4), (18.6, 43, 3.6), (45.4, 43, 3.6), (26, 50, 3), (38, 50, 3)): a.add(a.E(x, y, r), 0x2e2a40, v=.36)
    [a.add(a.E(x, 12, 2), 0xfff0a0, v=.92, sep=False) for x in (27.4, 36.6)]; luit(a, m, 22, 21.6, 4.6, 2, -35)
def maree(a): m = a.S((6, 54), (11, 34), (23, 15), (40, 8), (54, 15), (57, 26), (50, 23), (42, 23), (36, 31), (39, 41), (50, 47), (58, 54), (34, 57)); serti(a, m); email(a, m, 0x3a90ee, 9); plat(a, a.S((14, 50), (18, 34), (29, 20), (41, 14), (50, 17), (40, 19), (30, 28), (26, 40), (32, 50)), 0x86ccff, .78); [plat(a, a.E(x, y, r), 0xffffff, .94) for x, y, r in ((52, 18, 3.6), (46, 13.6, 3), (54, 24, 2.4), (39, 11.6, 2.2))]; plat(a, a.L([(14, 53), (30, 47), (42, 50), (52, 52)], 2, 1.2), 0xd0f0ff, .9)
def runes(a): E_ = [(32, 5), (57, 32), (32, 59), (7, 32)]; I_ = [(32, 17), (46, 32), (32, 47), (18, 32)]; serti(a, a.P(*E_), 2.8); facettes(a, E_, I_, 0xdca050); a.add(a.P(*I_), 0x5a3c1c if not HC[0] else 0x22141c, v=.36); email(a, a.S((21, 32), (32, 24), (43, 32), (32, 40)), 0xffe9b0, 5); a.add(a.E(32, 32, 5), 0x7a4a20, 4); a.add(a.E(32, 32, 2.2), 0x1c1018, v=.2, sep=False); [plat(a, a.P(*rot([(32, 9), (34.2, 13), (32, 15), (29.8, 13)], (32, 32), q)), 0xfff0c0, .86) for q in (0, 180)]
def plaine(a): m = (a.E(32, 28, 24, 23) | a.R(8, 28, 48, 29)) & ~(a.E(32, 28, 11, 11) | a.R(21, 28, 22, 31)); serti(a, m, 2.8); email(a, m, 0xf0c848, 6); [a.add(a.E(x, y, 2), 0x6a4a1c, v=.3) for x, y in ((14.6, 48), (14.6, 36), (17, 22), (26, 12.6), (38, 12.6), (47, 22), (49.4, 36), (49.4, 48))]; email(a, a.R(7, 51, 15, 7, 2) | a.R(42, 51, 15, 7, 2), 0xd8a030, 2.4); luit(a, m, 18, 14, 4, 1.6, -40)
def brasier(a): m = a.S((30, 4), (36, 14), (43, 15), (46, 9), (53, 25), (55, 41), (46, 55), (32, 59), (18, 55), (9, 41), (12, 27), (19, 27), (22, 14)); serti(a, m); email(a, m, 0xf2702a, 10); feu(a, a.S((31, 18), (38, 28), (45, 32), (45, 46), (32, 55), (19, 46), (20, 36), (25, 32)), 0xffa636, .72, True); feu(a, a.S((32, 32), (39, 42), (32, 52), (25, 42)), 0xfff09a, .86, True)
def mineral(a):
    P = [(18, 10), (46, 10), (58, 24), (32, 58), (6, 24)]; serti(a, a.P(*P)); c = 0xa8b6d8; G = [((18, 10), (46, 10), (40, 24), (24, 24), .95), ((18, 10), (24, 24), (6, 24), (6, 24), .82), ((46, 10), (58, 24), (40, 24), (40, 24), .6), ((6, 24), (24, 24), (32, 58), (32, 58), .74), ((24, 24), (40, 24), (32, 58), (32, 58), .86), ((40, 24), (58, 24), (32, 58), (32, 58), .46)]
    for i, q in enumerate(G): a.add(a.P(*q[:4]), T(c), v=q[4], sep=i == 0)
    for p in ([(24, 24), (32, 58)], [(40, 24), (32, 58)], [(6, 24), (58, 24)], [(18, 10), (24, 24)], [(46, 10), (40, 24)]): plat(a, a.L(p, 1, smooth=False), 0xf4f8ff, .94)
def brume(a): m = a.S((32, 6), (47, 12), (54, 28), (54, 46), (56, 57), (48, 52), (42, 58), (37, 51), (32, 58), (27, 51), (22, 58), (16, 52), (8, 57), (10, 46), (10, 28), (17, 12)); serti(a, m); email(a, m, 0xb48cf0, 12); a.mod(m & (a.X > 43), -.12); [a.add(a.S((x, 22), (x + 5, 26), (x + 4, 35), (x - 3, 35), (x - 4, 26)), 0x2c1c4a, v=.24) or a.add(a.E(x + .6, 29, 1.7), 0xff6a8a if HC[0] else 0xffffff, v=.9, sep=False) for x in (24, 40)]; a.add(a.E(32, 42, 4, 3), 0x2c1c4a, v=.24); luit(a, m, 19, 17, 4.6, 2.2, -45)
def glacier(a):
    m = np.zeros(a.part.shape, bool)
    for i in range(6): t = i * 60; m |= a.P(*rot([(28.8, 32), (28.8, 9), (32, 5), (35.2, 9), (35.2, 32)], (32, 32), t)); m |= a.P(*rot([(32, 21), (22, 13), (25, 10), (32, 15.6), (39, 10), (42, 13)], (32, 32), t))
    m |= a.P(*poly(6, 11, 30)); serti(a, m, 2.6); email(a, m, 0x8adcf8, 4); E_, I_ = poly(6, 12, 30), poly(6, 6, 30); facettes(a, E_, I_, 0x9ae4fc); plat(a, a.P(*I_), 0xf0fcff, .94)
# ---- Hoenn
def feuillage(a):
    L_ = [a.S(*rot([(32, 7), (39.4, 19), (36.4, 34), (32, 42), (27.6, 34), (24.6, 19)], (32, 44), t if t else 0.)) for t in (-54, 54, 0)]; s = a.R(29.8, 40, 4.4, 18, 2); m = np.any(L_, 0) | s; serti(a, m); email(a, s, 0x2f8a44, 2)
    for q, t, c in zip(L_, (-54, 54, 0), (0x46b858, 0x3aa650, 0x5cd46c)): email(a, q, c, 7); plat(a, a.L(rot([(32, 12), (32, 42)], (32, 44), t), 1.6, 2.2, smooth=False), 0xc0f8b0, .86)
def pluie(a): m = a.E(20, 25, 13, 11) | a.E(34, 18, 15, 13) | a.E(46, 26, 12, 10) | a.R(16, 22, 34, 14, 6); d = [a.S((x, y), (x + 4.4, y + 9), (x, y + 14), (x - 4.4, y + 9)) for x, y in ((18, 40), (32, 44), (46, 40))]; serti(a, m | np.any(d, 0)); email(a, m, 0x5a94f8, 11); a.mod(m & (a.Y > 29), -.14); luit(a, m, 27, 12.6, 5, 2.4, -25); [email(a, q, 0x4ac0fa, 4, spec=.3) for q in d]
def dune(a): m = a.E(32, 32, 26) & ~a.E(43, 23, 20); serti(a, m, 2.8); email(a, m, 0xeca04e, 8); [plat(a, a.L([(12 + i, y), (22 + i, y + 5), (34 + i, y + 5), (46 + i * .4, y - 1)], 2) & m, 0xffdc94, .84) for i, y in enumerate((33, 41, 49))]; email(a, a.E(46, 20, 5.6), 0xffe690, 5, spec=.4) if not HC[0] else email(a, a.E(46, 20, 5.6), 0xff9a4a, 5)
def dynamo(a): m = a.E(32, 32, 20); [m.__ior__(a.P(*rot([(27, 13), (28.4, 5), (35.6, 5), (37, 13)], (32, 32), t))) for t in range(0, 360, 45)]; serti(a, m, 2.4); email(a, m, 0xf4c838, 5); a.add(a.E(32, 32, 15), 0x4a4a66 if not HC[0] else 0x241820, v=.42); feu(a, a.P(*bolt(32, 32, .46)), 0xffe650, .84, True)
def chaleur(a):
    s = a.E(32, 25, 17); r = np.any([a.P(*rot([(27.6, 9), (32, 1.6), (36.4, 9)], (32, 25), t)) for t in (-90, -60, -30, 0, 30, 60, 90)], 0); b = a.S((6, 46), (20, 41), (32, 44), (44, 41), (58, 46), (50, 58), (32, 61), (14, 58)); serti(a, s | r | b, 2.6); email(a, r, 0xf0a03c, 2.4); email(a, s, 0xf4683a, 11, spec=.2); feu(a, a.E(30, 23, 8.4), 0xffd87a, .82, True); email(a, b, 0x6a3a34, 5); [feu(a, a.L(p, 2.4, 1.2), 0xffa030, .76) for p in ([(13, 49), (22, 52), (30, 48)], [(34, 53), (43, 48), (51, 50)])]
def meteore(a):
    st = [(38 + r * math.sin(math.radians(36 * i + 12)), 25 - r * math.cos(math.radians(36 * i + 12))) for i in range(10) for r in ((20, 9)[i % 2],)]; t = a.S((30, 22), (40, 36), (24, 50), (7, 59), (17, 43)); m = a.P(*st); serti(a, m | t); email(a, t, 0x7a68d8, 5); plat(a, a.S((31, 30), (35, 36), (22, 47), (13, 53), (20, 42)), 0xc8b8ff, .82); email(a, m, 0xb4a4fc, 7)
    for i in range(0, 10, 2): a.mod(a.P((38, 25), st[i], st[(i + 1) % 10]), -.16)
    luit(a, m, 38, 25, 3, 3)
def esprit(a): m = a.S((30, 6), (47, 11), (54, 27), (49, 43), (36, 50), (23, 59), (12, 58), (17, 46), (11, 27), (16, 12)); serti(a, m); email(a, m, 0xc898ea, 13); a.mod(m & (a.X > 42), -.12); e = a.S((18, 29), (32, 19), (47, 29), (32, 38)); a.add(e, 0xfff4ff if not HC[0] else 0x2a1420, v=.92 if not HC[0] else .3); a.add(a.E(32, 28.6, 7), 0xf04a6a, 5); a.add(a.E(32, 28.6, 2.8), 0x2c1030, v=.2, sep=False); luit(a, m, 19, 16, 4, 2, -45)
def plume(a):
    m = a.S((8, 57), (12, 41), (25, 22), (46, 8), (57, 7), (55, 19), (42, 40), (25, 51)); serti(a, m); email(a, m, 0x8ad8fa, 10); a.mod(m & (a.X + a.Y > 64), -.15); [a.add(a.P(*q), 0x6a5862 if HC[0] else RIM[0], v=.5) for q in (((48, 32), (38, 31), (45, 35)), ((38, 44), (29, 40), (34, 47)))]
    plat(a, a.L([(8, 57), (24, 40), (52, 12)], 2.6, 1.2), 0xf4fdff, .94); [plat(a, a.L([(x, y), (x - 1, y - 10)], 1.2, .8, smooth=False), 0xd4f4ff, .86) for x, y in ((25, 39), (33, 31), (41, 23))]
# ---- Sinnoh
def foret(a): t = a.P((27, 42), (37, 42), (41, 58), (23, 58)); F = [a.E(x, y, r) for x, y, r in ((18, 32, 12), (46, 32, 12), (32, 37, 12), (24, 18, 12.6), (41, 18, 12))]; m = np.any(F, 0); serti(a, m | t); email(a, t, 0x9a6a42, 4); [email(a, q, c, 9) for q, c in zip(F, (0x4cb254, 0x42a44c, 0x52bc5a, 0x74dc78, 0x5cca66))]; luit(a, m, 20, 14, 4, 2.2, -40)
def palustre(a): r = a.E(32, 46, 26, 12); d = a.S((32, 4), (40, 18), (44, 30), (32, 42), (20, 30), (24, 18)); serti(a, r | d); email(a, r, 0x3c84c8, 4); plat(a, a.E(32, 45, 20, 8), 0x8ad8f4, .72); plat(a, a.E(32, 45, 14, 5.2), 0x3c84c8, .56); email(a, d, 0x5cc4fa, 10, spec=.3); luit(a, d, 26.6, 27, 2, 4.4, 15)
def charbon(a):
    P = [(20, 9), (42, 7), (56, 22), (54, 44), (38, 57), (17, 54), (7, 36), (9, 20)]; m = a.P(*P); serti(a, m); email(a, m, 0x6a5a56, 8); K = [(20, 9), (42, 7), (34, 24), (18, 26)]; a.add(a.P(*K), T(0x8a7a74), v=.86); a.add(a.P((42, 7), (56, 22), (54, 44), (42, 38), (34, 24)), T(0x6a5a56), v=.5, sep=False); a.add(a.P((34, 24), (42, 38), (38, 57), (17, 54), (18, 26)), T(0x6a5a56), v=.66, sep=False); feu(a, a.L([(9, 35), (18, 38), (24, 33), (33, 41), (40, 38), (48, 46)], 3), 0xff8a2c, .7); feu(a, a.L([(12, 36), (18, 38), (24, 33.4), (33, 41), (40, 38)], 1.2), 0xffe27a, .84)
def phare(a):
    b = a.P((24, 24), (40, 24), (46, 54), (18, 54)); l = a.R(23, 12, 18, 13, 2); t = a.P((20, 13), (32, 3), (44, 13)); r = a.P((22, 15), (3, 9), (3, 24), (22, 21)) | a.P((42, 15), (61, 9), (61, 24), (42, 21)); g = a.R(13, 52, 38, 7, 2); serti(a, b | l | t | r | g, 2.6); feu(a, r, 0xffe67a, .8, True); email(a, b, 0xf8f4f0, 9)
    [email(a, b & a.R(10, y, 44, 6), 0xe85040, 8, sep=False) for y in (29, 42)]; a.mod(b & (a.X > 35), -.12); email(a, t, 0xe85040, 4); feu(a, l, 0xfff2a0, .88, True); a.add(a.R(31, 12, 2, 13), 0x4a4a66, v=.4, sep=False); email(a, g, 0x7a88b8, 3)
def relique(a): h = a.E(32, 19, 15); s = a.R(28.6, 32, 6.8, 26, 2) | a.R(33, 43, 11, 5, 1) | a.R(33, 51, 8, 5, 1); serti(a, h | s, 3); email(a, s, 0xb490ea, 3); email(a, h, 0xb490ea, 5); a.add(a.E(32, 19, 9), 0x3a2460, v=.3); email(a, a.P(*poly(6, 7, 0, 32, 19)), 0xf060a8, 5, spec=.4); luit(a, h, 22, 11, 3, 1.6, -45)
def fange(a): m = a.E(32, 33, 26, 23) & ~a.P((32, 33), (62, 12), (62, 34)); serti(a, m); email(a, m, 0x86ac4a, 8); [plat(a, a.L([(32, 33), (32 + 21 * math.cos(t), 33 + 18 * math.sin(t))], 1.8, 1, smooth=False), 0xc0e07c, .84) for t in np.radians((40, 85, 130, 175, 220, 265))]; F = [a.E(40 + 5.4 * math.cos(t), 39 + 5 * math.sin(t), 4.6) for t in np.linspace(0, 6.28, 6)[:-1] - 1.57]; [email(a, q, 0xffa4cc, 4) for q in F]; feu(a, a.E(40, 39, 3.4), 0xffe27a, .86, True)
def glacon(a):
    serti(a, a.P((32, 5), (56, 17), (56, 46), (32, 59), (8, 46), (8, 17))); c = 0x9ae0fa; a.add(a.P((32, 5), (56, 17), (32, 30), (8, 17)), T(c), v=.94); a.add(a.P((8, 17), (32, 30), (32, 59), (8, 46)), T(c), v=.74, sep=False); a.add(a.P((56, 17), (32, 30), (32, 59), (56, 46)), T(c), v=.46, sep=False); [plat(a, a.L(p, 1.6, smooth=False), 0xffffff, .95) for p in ([(8, 17), (32, 30)], [(32, 30), (56, 17)], [(32, 30), (32, 59)])]; plat(a, a.P((13, 25), (18, 27.6), (18, 43), (13, 40)), 0xf0fcff, .92); plat(a, a.P((22, 14), (33, 9), (37, 11), (26, 16.6)), 0xffffff, .96)
def pave(a):
    m = a.R(8, 8, 48, 48, 9); serti(a, m); a.add(m, 0x5a4634 if not HC[0] else 0x22141c, v=.36)
    for x, y, w, h, c in ((10.4, 10.4, 19, 19, 0xdcae7c), (32, 10.4, 21.6, 13, 0xc8986a), (32, 26, 21.6, 27.6, 0xd8a876), (10.4, 32, 19, 21.6, 0xc09060)): email(a, a.R(x, y, w, h, 4), c, 4)
    luit(a, m, 17, 16, 3.4, 1.8); luit(a, m, 39, 32, 3.4, 1.8)
# ---- Unys
def trio(a):
    L_ = [(32, 19, 0xf0603c), (18.6, 42, 0x4a94f4), (45.4, 42, 0x5cc854)]; m = [a.E(x, y, 13.6) for x, y, c in L_]; serti(a, np.any(m, 0) | a.E(32, 35, 9)); [email(a, q, c, 9) for q, (x, y, c) in zip(m, L_)]; feu(a, a.S((32, 10), (37, 19), (32, 26), (27, 19)), 0xffd070, .84); plat(a, a.S((18.6, 33), (23, 42), (18.6, 48), (14, 42)), 0xc8ecff, .88); plat(a, a.S((51, 35), (50, 46), (41, 49), (42, 39)), 0xc8f8a8, .86); a.add(a.E(32, 35, 6), 0x6a5862 if HC[0] else RIM[0], 4, spec=.4)
def jet(a): m = a.P((32, 4), (39, 25), (58, 45), (58, 51), (39, 45), (37, 53), (42, 59), (22, 59), (27, 53), (25, 45), (6, 51), (6, 45), (25, 25)); serti(a, m, 2.8); email(a, m, 0x5cb8f8, 5); a.mod(m & (a.X > 32), -.17); plat(a, a.P((32, 8), (33.6, 40), (32, 56), (30.4, 40)), 0xf0faff, .93); email(a, a.S((32, 17), (35, 24), (32, 32), (29, 24)), 0x2f5aa8, 3)
def sismique(a):
    m = a.S((10, 14), (22, 7), (44, 7), (55, 15), (56, 40), (48, 55), (32, 59), (16, 55), (8, 40)); serti(a, m); email(a, m, 0xdca858, 6)
    for y, c, v in ((24, 0xc08040, .66), (34, 0xe0b468, .74), (44, 0xa06a3a, .64)): plat(a, m & (a.Y > y + 2.4 * np.sin(a.X * .28 + y)) & large(a, ~m, 0) == 0 if 0 else (m & ~large(a, ~m, 2.6) & (a.Y > y + 2.4 * np.sin(a.X * .28 + y))), c, v)
    a.add(a.P((36, 8), (28, 24), (35, 28), (26, 44), (33, 47), (30, 58), (38, 45), (31, 41), (41, 26), (34, 22), (41, 8)), 0x3a2418, v=.3); luit(a, m, 18, 15, 4.4, 2, -30)
def volt(a): E_ = [(32, 4), (60, 32), (32, 60), (4, 32)]; I_ = [(32, 13), (51, 32), (32, 51), (13, 32)]; serti(a, a.P(*E_), 2.4); facettes(a, E_, I_, 0xf4cc3c); a.add(a.P(*I_), 0x3a3c5c if not HC[0] else 0x22141c, v=.42); feu(a, a.P(*bolt(32, 32, .6)), 0xffe650, .84, True)
def cloche(a): h = a.E(32, 8, 5) & ~a.E(32, 8, 2.2); m = a.S((32, 9), (42, 14), (46, 30), (54, 44), (50, 49), (32, 51), (14, 49), (10, 44), (18, 30), (22, 14)); b = a.E(32, 53, 6); serti(a, m | b | h, 2.8); email(a, b, 0xf4c85a, 4, spec=.3); email(a, m, 0xb088ec, 12, spec=.2); a.mod(m & (a.X > 41), -.12); plat(a, m & (abs(a.Y - 42 - (a.X - 32) ** 2 * -.004) < 1.6), 0xf0d8ff, .88); plat(a, m & (abs(a.Y - 24) < 1.2), 0xf0d8ff, .84); luit(a, m, 25, 19, 2.2, 5, 14)
def basique(a):
    m = a.R(8, 8, 48, 48, 8); serti(a, m); a.add(m, 0x3a4056 if not HC[0] else 0x22141c, v=.36)
    for x in (10.4, 33.4):
        for y in (10.4, 33.4): email(a, a.R(x, y, 20.2, 20.2, 4), 0xa4b0cc, 4); s, t = (x + 5.2 if x < 30 else x + 15), (y + 5.2 if y < 30 else y + 15); a.add(a.E(s, t, 2.6), 0x6a7694, 2.4); a.add(a.R(s - 1.8, t - .5, 3.6, 1), 0x2a3044, v=.2, sep=False)
    a.add(a.E(32, 32, 9), 0x3a4056 if not HC[0] else 0x22141c, v=.36); email(a, a.E(32, 32, 7), 0x5cc4f0, 6, spec=.4)
def stalactite(a):
    t = a.R(6, 6, 52, 11, 3); P = [((9, 15), (23, 15), (15, 40)), ((20, 15), (44, 15), (32, 60)), ((41, 15), (55, 15), (49, 36))]; serti(a, t | np.any([a.P(*p) for p in P], 0), 2.8); c = 0x8ad8fa
    for p in P: a.add(a.P(*p), T(c), v=.5); a.add(a.P(p[0], ((p[0][0] + p[1][0]) / 2, 15), p[2]), T(c), v=.84, sep=False); plat(a, a.P((p[0][0] + 2.4, 17), (p[0][0] + 4.6, 17), (p[2][0] - .6, p[2][1] - 9)), 0xffffff, .96)
    email(a, t, 0xc8f0fc, 4); luit(a, t, 16, 10, 5, 1.3, 0)
def legende(a):
    w = a.P((26, 26), (14, 11), (4, 16), (3, 40), (9, 34), (13, 43), (19, 36), (25, 44)); w2 = a.P((38, 26), (50, 11), (60, 16), (61, 40), (55, 34), (51, 43), (45, 36), (39, 44)); h = a.S((32, 12), (41, 20), (41, 32), (36, 46), (32, 59), (28, 46), (23, 32), (23, 20)); c = a.P((24, 21), (17, 3), (31, 14)) | a.P((40, 21), (47, 3), (33, 14)); serti(a, w | w2 | h | c, 2.6); email(a, w, 0x3cae9c, 5); email(a, w2, 0x2f9484, 5); [plat(a, a.L(p, 1.6, 1, smooth=False), 0x9af0dc, .82) for p in ([(24, 28), (6, 18)], [(24, 31), (9, 33)], [(40, 28), (58, 18)], [(40, 31), (55, 33)])]; email(a, c, 0xf0e2b0, 3); email(a, h, 0x54ccb4, 8); [a.add(a.P((32 + s * 3, 29), (32 + s * 9, 25), (32 + s * 7, 31)), 0xffd83c if not HC[0] else 0xff5a3c, v=.88) for s in (-1, 1)]; [a.add(a.E(32 + s * 2.6, 47, 1.1), 0x123a3a, v=.2, sep=False) for s in (-1, 1)]; plat(a, a.P((32, 14), (34, 26), (32, 38), (30, 26)), 0xb8fff0, .88)
B = dict(kanto=dict(prisme=0xffc84a, goutte=0x4ab0ff, ame=0xff5aa8, eclair=0xffd23c, roc=0xffa06a, flamme=0xff5a2a, marais=0xffb04a, terre=0x6af05a), johto=dict(essaim=0xc8f03c, maree=0x4aa4ff, runes=0xffb44a, plaine=0xffd44a, brasier=0xff7a24, mineral=0xa8c4ff, brume=0xc88aff, glacier=0x6ae4ff),
 hoenn=dict(feuillage=0x5af078, pluie=0x5aa4ff, dune=0xffa040, dynamo=0xffdc3c, chaleur=0xff6a2c, meteore=0xb09aff, esprit=0xe07aff, plume=0x7ae0ff), sinnoh=dict(foret=0x6af06a, palustre=0x5ad0ff, charbon=0xff8a2c, phare=0xffd84a, relique=0xd07aff, fange=0xb4f04a, glacon=0x7ae6ff, pave=0xffa85a),
 unys=dict(trio=0x8af05a, jet=0x5ac0ff, sismique=0xffa83c, volt=0xffe03c, cloche=0xc48aff, basique=0x9ab4ff, stalactite=0x7ae4ff, legende=0x4af0c8))
def medaille(c):
    """fer forgé : disque sombre, huit pointes (les diagonales en griffes), quatre braises serties"""
    a = Art(80, 80, 6); s = np.zeros(a.part.shape, bool)
    for t in range(0, 360, 90): s |= a.P(*rot([(31, 13), (40, .6), (49, 13)], (40, 40), t))
    g = [a.S(*rot([(31, 14), (34, 4), (43, -5), (42, 4), (48, 14)], (40, 40), t)) for t in (45, 135, 225, 315)]; s |= np.any(g, 0); a.add(s, 0x4c404e, 3, amb=.3, dif=.62); d = a.E(40, 40, 33); a.add(d, 0x5c4e5c, 3.4, amb=.28, dif=.66, spec=.2); k = lambda t: mixc(c, 0x180c18, t); a.add(a.E(40, 40, 28.4), k(.9), v=.5); [a.add(a.E(40, 40, r), k(t), v=.5, sep=False) for r, t in ((25.6, .82), (21, .7), (15, .56))]; a.add(a.E(40, 40, 28.4) & ~a.E(40, 40, 26.6), c, v=.72, sep=False)
    for t in range(0, 360, 90): x, y = rot([(40, 9.4)], (40, 40), t)[0]; a.add(a.E(x, y, 3.8), 0x2c2230, v=.3); a.add(a.E(x, y, 2.6), c, 2.4, amb=.5, spec=.5)
    return a.render()
def fissures_(im, c, seed):
    """fissures en fusion sur l'emblème seulement"""
    a = np.array(im).astype(float); op = a[..., 3] > 0; inn = nd.binary_erosion(op, iterations=3); h, w = op.shape; r = np.random.default_rng(seed); q = Image.new('L', (w, h)); d = ImageDraw.Draw(q); lv = braise(c)
    for k in range(3):
        t = r.uniform(0, 6.28) if k == 0 else t + 2.1 + r.uniform(-.4, .4); x, y = w * .5 + 4 * math.cos(t), h * .52 + 4 * math.sin(t); p = [(x, y)]
        for i in range(6): t2 = t + r.uniform(-.95, .95); x += 4.6 * math.cos(t2); y += 4.6 * math.sin(t2); p.append((x, y))
        d.line(p, fill=255, width=1); j = p[3]; t3 = t + (.9 if k % 2 else -.9); d.line([j, (j[0] + 6 * math.cos(t3), j[1] + 6 * math.sin(t3))], fill=255, width=1)
    m = (np.array(q) > 0) & inn; e = nd.binary_dilation(m, np.ones((2, 2))) & inn & ~m; a[e, :3] = a[e, :3] * .3; a[m, :3] = lv[4]; g = nd.binary_dilation(m, iterations=1) & inn & ~m & ~e; a[g, :3] = a[g, :3] * .62 + np.array(rgb(c)) * .38; return Image.fromarray(a.astype(np.uint8))
def go(q):
    reg, n, c = q; RIM[0] = METAL[reg]; f = globals()[n]; HC[0] = False; a = Art(64, 64, 6); f(a); a.render().save(f'{O}/badge_{n}.png')
    HC[0] = True; a = Art(64, 64, 6, k=.8); f(a); e = fissures_(a.render(), c, sum(map(ord, n)) + 5); m = medaille(c); s = Image.new('RGBA', e.size); al = np.array(e)[..., 3]; z = np.zeros(al.shape + (4,), np.uint8); z[al > 0] = (10, 4, 12, 150); s = Image.fromarray(z); m.alpha_composite(s, (15, 16)); m.alpha_composite(e, ((80 - e.width) // 2, (80 - e.height) // 2)); m.save(f'{O}/hc_badge_{n}.png')
if __name__ == '__main__':
    from multiprocessing import Pool
    L = [(r, n, c) for r, d in B.items() for n, c in d.items()]
    with Pool(4) as p: p.map(go, L, 2)
    if len(sys.argv) > 2:
        for h, w, nom in (('', 64, 'a'), ('hc_', 80, 'b')):
            o = Image.new('RGB', (8 * (w + 8), 5 * (w + 8)), (70, 52, 44) if not h else (52, 30, 38))
            for i, (r, n, c) in enumerate(L): im = Image.open(f'{O}/{h}badge_{n}.png'); o.paste(im, ((i % 8) * (w + 8) + 4, (i // 8) * (w + 8) + 4), im)
            o.resize((o.width * 2, o.height * 2), 0).save(f'{sys.argv[2]}_{nom}.png')
