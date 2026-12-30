from neo import *; import sys, os
from items import crystal, leaf, claws, horseshoe
A = {}
T = dict(feu=0xb84416, eau=0x3b7be8, plante=0x4fa838, electrik=0xe0a810, psy=0xe0487c, spectre=0x6a4aa8, glace=0x4fb4d0, roche=0x9a7f3a, dragon=0x5a38d8, normal=0x8c8a72, poison=0x9a3aa6, insecte=0x8aa01c, combat=0xb83028, sol=0xb8904a, vol=0x7a7ee0, acier=0x7c86a4, tenebres=0x4a3c58)
def atk(t, evo=False):
    def d(f): A[f.__name__] = (f, t, evo); return f
    return d
W = 0xffffff
def rayon(a, cx, cy): return np.hypot(a.X - cx, a.Y - cy)
def back(a, t, evo):
    c = T[t]; m = a.R(0.6, 0.6, 46.8, 46.8, 8); r = rayon(a, 24, 23); v = .62 - r / 62
    if evo: th = np.arctan2(a.Y - 24, a.X - 24); v = v + .1 * (np.cos(th * 12) > .15)
    else: v = v + .05 * (((a.X + a.Y) % 12) < 5)
    a.add(m, c, v=np.clip(v, .05, .8), sep=False, sat=.95)
def frame(a, t, evo):
    out, inn = a.R(0.6, 0.6, 46.8, 46.8, 8), a.R(3.6, 3.6, 40.8, 40.8, 5.6); ring = out & ~inn
    a.part[~out] = 0
    g = .5 + (24 - a.Y) / 62 + (24 - a.X) / 120; edge = a.R(1.8, 1.8, 44.4, 44.4, 7)
    if evo: a.add(ring, 0xf0ac14, v=np.where(edge, g - .02, g + .3)); a.mod(ring & a.R(2.8, 2.8, 42.4, 42.4, 6), -.24)
    else: a.add(ring, mixc(T[t], 0x2a2c44, .5), v=np.where(edge, g - .1, g + .22)); a.mod(ring & a.R(2.8, 2.8, 42.4, 42.4, 6), -.2)
    if evo:
        for x, y in ((5, 5), (43, 5), (5, 43), (43, 43)): a.add(a.P((x, y - 4.4), (x + 4.4, y), (x, y + 4.4), (x - 4.4, y)), 0xffd84a, 2.4, amb=.5, spec=.4); a.add(a.E(x, y, 1.7), T[t], 1.6, amb=.5, spec=.3, sep=False)
FIRE = [(0xd8301a, .5), (0xf5741a, .55), (0xffc22e, .6), (0xfff6b8, .9)]; GHOST = [(0x3a2a90, .5), (0x5a5ae8, .55), (0x6fd0ff, .6), (0xeafcff, .9)]
def flame(a, x, y, s, lean=0, cols=FIRE, inner=3):
    """flamme debout : base en (x, y), hauteur s"""
    f = lambda px, py, k, dy: (x + px * s * k + lean * s * ((-py) ** 1.5) * k, y + (py * k + dy) * s)
    for i, (c, v) in enumerate(cols[:inner + 1]):
        k = (1, .74, .5, .28)[i]; a.add(a.S(f(0, 0, k, 0), f(-.3, -.06, k, 0), f(-.4, -.3, k, 0), f(-.27, -.55, k, 0), f(-.24, -.42, k, 0), f(-.08, -.72, k, 0), f(.03, -1, k, 0), f(.13, -.7, k, 0), f(.2, -.52, k, 0), f(.3, -.62, k, 0), f(.4, -.3, k, 0), f(.3, -.06, k, 0)), c, v=v + (a.Y - y + s * .5) / s * .25, sep=False, noline=i > 0)
def orb(a, x, y, r, c, core=None, spec=.35, **k):
    a.add(a.E(x, y, r), c, r, spec=spec, **k)
    if core: a.add(a.E(x - r * .1, y - r * .12, r * .5), core, r * .5, amb=.55, sep=False)
    a.add(a.E(x - r * .38, y - r * .42, r * .22, r * .14, -40), W, v=.99, sep=False)
def bolt(a, pts, c=0xffe22e, core=0xfffbd0, w=1): a.add(a.P(*pts), c, 3, amb=.52, spec=.2)
def zig(x, y, s): return [(x + dx * s, y + dy * s) for dx, dy in ((4, -18), (-9, 3), (-1.5, 3), (-6, 18), (10, -4), (2, -4), (9, -18))]
def star5(a, x, y, r, c, rot=0, **k): a.add(a.P(*[(x + math.sin(rot + i * math.pi / 5) * (r if i % 2 == 0 else r * .45), y - math.cos(rot + i * math.pi / 5) * (r if i % 2 == 0 else r * .45)) for i in range(10)]), c, r * .5, amb=.5, spec=.3, **k)
def drop(a, x, y, r, c=0x58b0f4): a.add(a.S((x, y - r * 1.8), (x + r * .8, y - r * .3), (x + r * .8, y + r * .6), (x, y + r), (x - r * .8, y + r * .6), (x - r * .8, y - r * .3)), c, r, spec=.5)
def spiral(a, cx, cy, turns, r0, r1, w0, w1, c, rot=0, **k): a.add(a.L([(cx + math.cos(rot + t * turns * 2 * math.pi) * (r0 + (r1 - r0) * t), cy + math.sin(rot + t * turns * 2 * math.pi) * (r0 + (r1 - r0) * t)) for t in np.linspace(0, 1, int(turns * 12) + 2)], w0, w1), c, 2.6, amb=.5, **k)
def rock(a, x, y, r, c=0x8c7058, seed=0):
    rng = np.random.default_rng(seed); p = [(x + math.cos(t) * r * q, y + math.sin(t) * r * q) for t, q in zip(np.linspace(0, 2 * math.pi, 8, endpoint=False), rng.uniform(.82, 1.12, 8))]; a.add(a.P(*p), c, r * .7, spec=.2); a.mod(a.P(p[4], p[5], p[6], (x, y)), .16); a.mod(a.P(p[0], p[1], p[2], (x, y)), -.14)

@atk('feu')
def flammeche(a):
    t = [(8, 8)]; a.add(a.S((6, 5), (20, 12), (34, 16), (42, 30), (36, 41), (24, 40), (15, 30), (13, 20)), 0xd8301a, v=.5, sep=False); a.add(a.S((13, 11), (25, 17), (36, 23), (38, 34), (30, 39), (21, 33), (18, 22)), 0xf5741a, v=.62, sep=False); a.add(a.S((19, 17), (30, 21), (37, 31), (31, 38), (23, 32)), 0xffc22e, v=.62, sep=False); orb(a, 30, 31, 6.4, 0xfff0a0, W); a.add(a.E(12, 25, 1.7), 0xffa02a, v=.7, sep=False); a.add(a.E(25, 9, 1.5), 0xffa02a, v=.7, sep=False)
@atk('eau')
def bulles_d_o(a):
    for x, y, r in ((18, 27, 11), (33, 16, 7.4), (35, 33, 5.4), (15, 11, 4)):
        b = a.E(x, y, r); a.add(b, 0x5fbcf8, v=.36 + .5 * (rayon(a, x, y) / r) ** 2); a.add(a.E(x - r * .36, y - r * .4, r * .3, r * .18, -40), W, v=.99, sep=False); a.mod(b & a.E(x + r * .3, y + r * .4, r * .4, r * .22, -40), .25)
@atk('plante')
def tranch_herbe(a):
    leaf(a, 8, 36, 27, -52, 0x58b83a, .3); leaf(a, 20, 40, 25, -28, 0x7fd44c, .3); leaf(a, 12, 20, 15, -20, 0x3f9a3c, .3)
    for p in ([(30, 8), (37, 6)], [(37, 38), (43, 34)]): a.add(a.L(p, 1.8, .6, smooth=False), 0xeaffd0, v=.95, noline=True)
@atk('electrik')
def eclair(a): bolt(a, zig(24, 24, 1.06))
@atk('psy')
def choc_mental(a):
    for r, w in ((18, 2.6), (12, 2.8)): a.add((rayon(a, 24, 24) < r) & (rayon(a, 24, 24) > r - w), 0xff9ac4, v=.62 + .3 * (24 - a.Y) / 20)
    orb(a, 24, 24, 6.4, 0xff5a96, 0xffe0ee); 
@atk('spectre')
def ball_ombre(a):
    for k in range(7): t = k * .9 + .3; a.add(a.L([(24 + 12 * math.cos(t), 24 + 12 * math.sin(t)), (24 + 19 * math.cos(t + .35), 24 + 19 * math.sin(t + .35))], 7, 1.4), 0x36205e, v=.4)
    a.add(a.E(24, 24, 14.5), 0x5a2f9e, v=1.0 - rayon(a, 19, 18) / 24); spiral(a, 24, 24, 1.3, 2, 10.5, 3, 1.4, 0xb48af4, sep=False); a.add(a.E(18, 16, 3, 1.8, -40), W, v=.99, sep=False)
@atk('glace')
def laser_glace(a):
    a.add(a.L([(6, 42), (42, 6)], 11, smooth=False), 0x58c4ee, v=.5); a.add(a.L([(6, 42), (42, 6)], 6.6, smooth=False), 0xa8ecff, v=.75, sep=False); a.add(a.L([(6, 42), (42, 6)], 2.8, smooth=False), W, v=.99, sep=False)
    for x, y, r in ((13, 16, 5), (35, 32, 5)): a.add(a.P((x, y - r), (x + r * .6, y), (x, y + r), (x - r * .6, y)), 0xdff8ff, 2, amb=.55)
@atk('roche')
def piege_de_roc(a):
    crystal(a, (12, 17), (6, 39), (18, 40), 0xa8845c, lean=-1); crystal(a, (37, 14), (30, 40), (42, 39), 0xa8845c, lean=1); crystal(a, (24, 7), (15, 42), (32, 42), 0xc09a6a); rock(a, 13, 40, 4, seed=2); rock(a, 35, 41, 4, seed=5)
def comet(a, x, y, r, c, c2, dx=-1, dy=-1, l=26, core=W):
    n = math.hypot(dx, dy); dx, dy = dx / n, dy / n; a.add(a.L([(x + dx * l, y + dy * l), (x, y)], 1.4, r * 2.1, smooth=False), c2, v=.5, sep=False); a.add(a.L([(x + dx * l * .7, y + dy * l * .7), (x, y)], 1, r * 1.5, smooth=False), c, v=.62, sep=False); orb(a, x, y, r, c, core)
@atk('dragon')
def draco_meteore(a): comet(a, 29, 30, 9, 0xb07cff, 0x7a3cf0, l=34); comet(a, 36, 13, 3.6, 0xd8b4ff, 0x8a52f0, l=13); comet(a, 11, 33, 3.4, 0xd8b4ff, 0x8a52f0, l=12)
@atk('normal')
def meteores(a): star5(a, 27, 20, 14, 0xffd63c, .2); star5(a, 13, 34, 8, 0xffe88a, -.3); star5(a, 35, 37, 5.6, 0xffe88a, .4)
@atk('poison')
def detritus(a):
    a.add(a.S((6, 32), (12, 25), (20, 27), (26, 23), (35, 27), (43, 33), (38, 41), (24, 43), (10, 41)), 0xa83cc0, 7, spec=.4); a.add(a.E(22, 33, 8, 3), 0xd070e4, v=.75, sep=False)
    for x, y, r in ((17, 15, 4.6), (31, 12, 3.4), (29, 21, 2.4)): orb(a, x, y, r, 0xc05ad8)
def needle(a, x0, y0, x1, y1, w, c=0xeef2d8): a.add(a.L([(x0, y0), (x1, y1)], w, .6, smooth=False), c, w * .5, amb=.5, spec=.3); 
@atk('insecte')
def double_dard(a):
    for d in (0, 12): needle(a, 9 + d, 34 + d * .55, 30 + d, 7 + d * .55, 8); a.add(a.L([(7 + d, 37 + d * .55), (13 + d, 29 + d * .55)], 9, 8, smooth=False), 0x7d9414, 4, spec=.2)
def fist(a, x, y, s, c=0xf0b888):
    for k in range(4): a.add(a.R(x + (k * 5.4 - 11) * s, y - 11 * s, 6 * s, 12 * s, 2.6 * s), c, 2.8 * s, amb=.4)
    a.add(a.R(x - 11 * s, y - 3 * s, 21.6 * s, 13 * s, 4 * s), c, 5 * s, amb=.4); a.add(a.R(x - 13 * s, y - 3 * s, 15 * s, 7 * s, 3.4 * s), c, 3.2 * s, amb=.44)
@atk('combat')
def poing_karate(a):
    for k in range(8): t = k * math.pi / 4 + .2; a.add(a.L([(24 + 13 * math.cos(t), 24 + 13 * math.sin(t)), (24 + 21 * math.cos(t), 24 + 21 * math.sin(t))], 5, .8, smooth=False), 0xffd24a, v=.7, sep=False)
    fist(a, 25, 24, 1.15)
def bone(a, x0, y0, x1, y1, w, c=0xf3ead2):
    n = math.hypot(x1 - x0, y1 - y0); ux, uy = (x1 - x0) / n, (y1 - y0) / n; m = a.L([(x0, y0), (x1, y1)], w, smooth=False)
    for x, y in ((x0, y0), (x1, y1)):
        for s in (-1, 1): m = m | a.E(x - uy * s * w * .68, y + ux * s * w * .68, w * .78)
    a.add(m, c, w * .7, amb=.42, spec=.15)
@atk('sol')
def os_merang(a): bone(a, 12, 36, 36, 12, 6.6); [a.add(a.L(p, 2, .6), 0xfff3cc, v=.95, noline=True) for p in ([(8, 24), (10, 15), (18, 9)], [(40, 24), (38, 33), (30, 39)])]
def tornado(a, x, y, h, w, c, n=6):
    for k in range(n): t = k / (n - 1); a.add(a.E(x + math.sin(k * 1.4) * 2 * (1 - t * .4), y - h * .5 + h * (1 - t) * .96, w * (.2 + .8 * t), 3.8, -4), c, v=.4 + .45 * np.clip(1 - abs(a.X - x + w * .35) / w, 0, 1)); a.mod(a.E(x + math.sin(k * 1.4) * 2 * (1 - t * .4), y - h * .5 + h * (1 - t) * .96 - 1.2, w * (.2 + .8 * t) * .7, 1.3, -4), -.24)
@atk('vol')
def tornade(a): tornado(a, 24, 25, 32, 17, 0xc6c8f4); [a.add(a.L(p, 1.8, .6), W, v=.95, noline=True) for p in ([(6, 30), (13, 33)], [(35, 34), (42, 31)])]
@atk('feu')
def danse_flamme(a):
    for k in range(5): t = k * 2 * math.pi / 5 - math.pi / 2; flame(a, 24 + 12.5 * math.cos(t), 27 + 11.5 * math.sin(t) + 6, 20, inner=2)
@atk('eau')
def aqua_lame(a):
    a.add(a.E(21, 26, 17) & ~a.E(28.5, 19.5, 15), 0x3f9cf4, 6, amb=.4, spec=.3); a.add((a.E(21, 26, 15) & ~a.E(24.5, 22.6, 15.4)), 0xc4f0ff, v=.85, sep=False); drop(a, 32, 17, 3); drop(a, 37, 29, 2.4)
def wavef(a, x, y, s, c=0x2f86ec, big=False):
    f = lambda u, v: (x + u * s, y + v * s); a.add(a.S(f(-18, 14), f(-15, 0), f(-6, -13), f(6, -16), f(16, -10), f(18, -1), f(12, -5), f(5, -5), f(2, 1), f(6, 9), f(18, 13), f(18, 18), f(-18, 18)), c, 8, amb=.36, spec=.2)
    a.add(a.L([f(-13, 1), f(-5, -11), f(6, -14.4), f(15, -9), f(17.4, -1)], 3.4 * s, 3.4 * s), 0xeaf8ff, 2, amb=.6); a.add(a.L([f(-12, 13), f(-8, 2), f(-1, -6)], 2, .8), 0x8fd4ff, v=.8, sep=False); a.add(a.L([f(-6, 15), f(-4, 5), f(1, -2)], 1.8, .7), 0x8fd4ff, v=.8, sep=False)
    for u, v in ((-15, 14), (-7, 16), (2, 14), (10, 15.5), (17, 14)): a.add(a.E(*f(u, v), 4 * s, 3 * s), 0xf0faff, 3 * s, amb=.55)
@atk('eau')
def surf(a): wavef(a, 24, 24, 1)
def vine(a, pts, w, c=0x3f9a34, th=0x9be05a): a.add(a.L(pts, w, w * .3), c, w * .5, amb=.42, spec=.2)
@atk('plante')
def fouet_lianes(a): vine(a, [(5, 41), (18, 36), (17, 22), (28, 13), (38, 18), (35, 28), (27, 27)], 6.6); leaf(a, 18, 32, 11, 10, 0x7fd44c); leaf(a, 20, 19, 10, 200, 0x7fd44c); leaf(a, 32, 13, 9, -60, 0x7fd44c)
def seed(a, x, y, r, c=0xa87848): a.add(a.S((x, y - r * 1.15), (x + r * .8, y - r * .2), (x + r * .55, y + r * .9), (x - r * .55, y + r * .9), (x - r * .8, y - r * .2)), c, r * .8, spec=.35); a.mod(a.L([(x + r * .1, y - r * .8), (x + r * .15, y + r * .7)], 1, smooth=False), -.2)
@atk('plante')
def vampigraine(a): seed(a, 24, 29, 12); leaf(a, 24, 17, 15, -28, 0x6cc83e); leaf(a, 24, 17, 14, 206, 0x6cc83e); vine(a, [(24, 18), (23, 11), (28, 7)], 2.8)
def sparks(a, x, y, r0, r1, n, c=0xfff07a, rot=0, w=1.8):
    for k in range(n): t = rot + k * 2 * math.pi / n; f = lambda q, o: (x + math.cos(t + o) * q, y + math.sin(t + o) * q); a.add(a.L([f(r0, 0), f(r0 * .6 + r1 * .4, .22), f(r0 * .4 + r1 * .6, -.18), f(r1, .05)], w * 1.4, w * .6, smooth=False), c, v=.8, sep=False)
@atk('electrik')
def boule_elek(a): sparks(a, 24, 24, 10, 20, 7); orb(a, 24, 24, 11.4, 0xffd21e, 0xfffbd8)
@atk('psy')
def rafale_psy(a):
    for x, y, r, t in ((31, 14, 6.4, 1), (15, 21, 6.4, 1), (30, 33, 6.4, 1)): a.add(a.L([(x - 11, y + 9), (x, y)], 1, r * 1.5, smooth=False), 0xff9cc6, v=.55, sep=False); orb(a, x, y, r, 0xf0508e, 0xffe4f0)
@atk('spectre')
def vent_mauvais(a):
    for p, w in (([(4, 34), (15, 37), (28, 34), (37, 26), (36, 13), (25, 9), (17, 15), (20, 23), (28, 22)], 5.6), ([(8, 42), (20, 43), (32, 39), (42, 31)], 3.6), ([(4, 25), (10, 27), (15, 26)], 3)): a.add(a.L(p, 1.4, 2, mid=w), 0xb49af0, w * .5, amb=.44)
    for x in (24.4, 30): a.add(a.E(x, 15.8, 1.7, 2.5), 0xff4a8e, v=.9, sep=False)
@atk('acier')
def griffe_acier(a):
    for d in (-11, 0, 11): a.add(a.S((30 + d, 4), (27 + d, 20), (18 + d, 34), (8 + d, 44), (12 + d, 28), (20 + d, 14)), 0xdfe6f4, 3.4, amb=.42, spec=.4)
@atk('tenebres')
def tranche_nuit(a):
    a.add(a.E(23, 24, 18) & ~a.E(30, 19, 15.6), 0x6a3fb8, 6, amb=.34, spec=.35); a.add(a.E(23, 24, 18) & ~a.E(23.8, 23, 17.2), 0xd8b8ff, v=.85, sep=False); star5(a, 33, 15, 4.6, 0xffe27a)
# ---- évolutions max
@atk('feu', 1)
def anneau_de_feu(a):
    for k in range(10): t = k * math.pi / 5; x, y = 24 + 13.5 * math.cos(t), 24 + 13.5 * math.sin(t); a.add(a.S((x + 4.2 * math.sin(t), y - 4.2 * math.cos(t)), (24 + 21.5 * math.cos(t + .28), 24 + 21.5 * math.sin(t + .28)), (x - 4.2 * math.sin(t), y + 4.2 * math.cos(t)), (24 + 9 * math.cos(t), 24 + 9 * math.sin(t))), 0xe03a18, v=.55, sep=False)
    r = rayon(a, 24, 24); a.add((r < 16) & (r > 8), 0xf98a1c, v=.55, sep=False); a.add((r < 14.4) & (r > 9.4), 0xffcf3a, v=.62, sep=False); a.add((r < 12.8) & (r > 11), 0xfff8cc, v=.95, sep=False)
@atk('feu', 1)
def lance_flammes(a):
    a.add(a.S((3, 44), (12, 30), (22, 20), (28, 9), (31, 13), (38, 4), (38, 11), (46, 8), (40, 17), (45, 22), (36, 25), (28, 34), (16, 41)), 0xdc3418, v=.5, sep=False); a.add(a.S((5, 43), (15, 30), (26, 20), (32, 12), (33, 17), (41, 11), (37, 20), (39, 23), (30, 29), (17, 38)), 0xf7801c, v=.6, sep=False); a.add(a.S((7, 41), (18, 29), (29, 19), (36, 14), (33, 22), (20, 34)), 0xffcb34, v=.62, sep=False); a.add(a.S((8, 40), (19, 29), (29, 21), (23, 30)), 0xfffbe0, v=.95, sep=False)
    for x, y in ((14, 15), (20, 10), (36, 35), (29, 40)): a.add(a.E(x, y, 1.6), 0xffb02e, v=.7, sep=False)
@atk('eau', 1)
def hydrocanon(a):
    a.add(a.S((18, 44), (19, 26), (16, 14), (32, 14), (29, 26), (30, 44)), 0x2f8af0, 6, amb=.4); a.add(a.L([(22, 42), (22, 18)], 2.6, smooth=False), 0xaee4ff, v=.85, sep=False); a.add(a.L([(26.6, 42), (26.6, 20)], 1.4, smooth=False), 0xaee4ff, v=.7, sep=False)
    for x, y, r in ((13, 15, 5), (20, 11, 6), (29, 11, 6), (36, 15, 5), (24.5, 9, 5)): a.add(a.E(x, y, r), 0xeefaff, r, amb=.5)
    drop(a, 9, 28, 3); drop(a, 39, 28, 3); a.add(a.E(24, 43, 15, 4), 0x8fd4ff, 3, amb=.5)
@atk('eau', 1)
def siphon(a):
    a.add(a.E(24, 24, 18.6), 0x1f62d0, v=.62 - rayon(a, 24, 24) / 60); spiral(a, 24, 24, 1.7, 2, 17.4, 2, 5.6, 0x54b4fa, sep=False); spiral(a, 24, 24, 1.6, 3, 17.6, 1, 2.6, 0xeafaff, rot=2.7, sep=False)
@atk('eau', 1)
def raz_de_maree(a): wavef(a, 23, 23, 1.2); drop(a, 38, 31, 2.6); drop(a, 9, 9, 2.6)
def flower(a, x, y, r, c=0xff9ac8, n=5, rot=0):
    for k in range(n): t = rot + k * 2 * math.pi / n; a.add(a.E(x + math.cos(t) * r * .58, y + math.sin(t) * r * .58, r * .5, r * .4, math.degrees(t)), c, r * .4, amb=.46)
    a.add(a.E(x, y, r * .28), 0xffe04a, r * .28, amb=.5)
@atk('plante', 1)
def tempete_florale(a):
    spiral(a, 24, 24, 1.6, 3, 19, 1.6, 4.4, 0x4fae3a); [leaf(a, 24 + 14 * math.cos(t), 24 + 14 * math.sin(t), 9, math.degrees(t) + 70, 0x8fe05c) for t in (.3, 2.2, 4.4)]
    flower(a, 33, 14, 7); flower(a, 13, 17, 6, 0xffd0e6, rot=.5); flower(a, 27, 35, 7, 0xff7ab4, rot=.2)
@atk('plante', 1)
def megafouet(a): vine(a, [(4, 12), (16, 14), (24, 24), (32, 34), (44, 36)], 7.4, 0x2f8a34); vine(a, [(4, 37), (16, 34), (24, 24), (32, 14), (44, 11)], 7.4, 0x57b83a); [leaf(a, x, y, 9, an, 0x9be85c) for x, y, an in ((13, 13, -70), (34, 35, 80), (14, 35, 80), (34, 13, -100))]; star5(a, 24, 24, 6.4, 0xfff4b0)
@atk('plante', 1)
def mega_sangsue(a): seed(a, 24, 25, 12.6, 0x8a5c3a); leaf(a, 24, 13, 13, -26, 0x6cc83e); leaf(a, 24, 13, 13, 206, 0x6cc83e); [orb(a, x, y, r, 0xf0405a, 0xffc0c8) for x, y, r in ((9, 33, 4.4), (39, 33, 4.4), (24, 26, 5.6), (13, 41, 2.6), (35, 41, 2.6))]
def cloud(a, x, y, s, c=0x8a90a8): 
    m = a.E(x - 9 * s, y + 1 * s, 7 * s, 5 * s) | a.E(x, y - 2 * s, 9 * s, 7 * s) | a.E(x + 10 * s, y + 1 * s, 7.4 * s, 5.4 * s) | a.R(x - 14 * s, y, 29 * s, 6 * s, 3 * s); a.add(m, c, 7 * s, amb=.36)
@atk('electrik', 1)
def fatal_foudre(a): bolt(a, [(27, 14), (14, 31), (21.6, 31), (16, 46), (35, 26), (26.6, 26), (34, 14)]); bolt(a, [(14, 16), (8, 25), (11.6, 25), (8, 34), (17, 22), (13.6, 22), (18, 16)]); bolt(a, [(38, 16), (34, 24), (37.4, 24), (35, 33), (43, 21), (39.6, 21), (42, 16)]); cloud(a, 24, 13, 1.26, 0x6a7090)
@atk('electrik', 1)
def tonnerre(a):
    a.add(a.E(24, 40, 17, 4.6), 0xfff0a0, v=.75, sep=False); bolt(a, [(28, 2), (12, 24), (21, 24), (15, 42), (37, 17), (26.6, 17), (38, 2)]); sparks(a, 24, 39, 8, 20, 6, 0xffffff, .3)
@atk('psy', 1)
def psyko(a):
    a.add(a.E(24, 24, 18), 0x8a1e5c, v=.6 - rayon(a, 24, 24) / 50); spiral(a, 24, 24, 1.8, 2, 17, 3, 4.4, 0xff86ba, sep=False); orb(a, 24, 24, 4.6, 0xffe0f0, W)
@atk('psy', 1)
def frappe_psy(a): sparks(a, 27, 21, 11, 19, 8, 0xffd0e6, .2, 2.4); a.add(a.L([(6, 42), (26, 22)], 2, 14, smooth=False), 0xff9cc6, v=.55, sep=False); orb(a, 28, 20, 10.4, 0xec3c82, 0xffeaf4)
@atk('spectre', 1)
def ombre_portee(a):
    for k in range(8): t = k * math.pi / 4; orb(a, 24 + 16 * math.cos(t), 24 + 16 * math.sin(t), 3.6, 0x7a4ad0)
    a.add(a.E(24, 24, 12), 0x3a1c70, v=.95 - rayon(a, 19, 18) / 22); spiral(a, 24, 24, 1.2, 1.6, 9, 2.6, 1.2, 0xc49cff, sep=False); a.add(a.E(19, 17.6, 2.8, 1.6, -40), W, v=.99, sep=False)
@atk('spectre', 1)
def feu_follet(a): flame(a, 24, 27, 23, cols=GHOST); flame(a, 14, 43, 23, .05, cols=GHOST); flame(a, 34, 43, 23, -.05, cols=GHOST)
@atk('glace', 1)
def blizzard(a):
    m = np.zeros_like(a.part, bool)
    for k in range(6):
        t = k * math.pi / 3 + math.pi / 6; f = lambda u, v: (24 + math.cos(t) * u - math.sin(t) * v, 24 + math.sin(t) * u + math.cos(t) * v); m |= a.L([f(0, 0), f(18, 0)], 3.4, smooth=False)
        for u, l in ((8, 4), (13, 5)): m |= a.L([f(u, 0), f(u + l * .7, l)], 2.6, smooth=False) | a.L([f(u, 0), f(u + l * .7, -l)], 2.6, smooth=False)
    a.add(m, 0xdaf6ff, 1.6, amb=.5, spec=.2); a.add(a.P(*[(24 + 6 * math.cos(k * math.pi / 3), 24 + 6 * math.sin(k * math.pi / 3)) for k in range(6)]), 0x7cd4f4, 3, amb=.5, spec=.4)
@atk('roche', 1)
def seisme(a):
    a.add(a.S((4, 32), (13, 27), (24, 29), (35, 26), (44, 32), (42, 45), (6, 45)), 0x8a6a48, 4); a.add(a.P((23, 28), (27, 34), (23, 38), (28, 46), (20, 46), (18, 39), (21, 35)), 0x2a1810, v=.15)
    a.mod(a.L([(10, 33), (15, 37), (13, 43)], 1.6, smooth=False), -.25); a.mod(a.L([(37, 32), (33, 37), (36, 43)], 1.6, smooth=False), -.25); rock(a, 14, 17, 6, seed=1); rock(a, 30, 13, 7.6, seed=4); rock(a, 38, 23, 3.8, seed=6); rock(a, 23, 24, 3, seed=9)
@atk('dragon', 1)
def colere(a): comet(a, 31, 31, 8, 0xff8a5a, 0xd8344a, l=34, core=0xffe8a0); comet(a, 15, 27, 5.6, 0x9c7cff, 0x5a34e0, l=20); comet(a, 33, 12, 5.6, 0x9c7cff, 0x5a34e0, l=20)
def beam(a, c, c2, w=17):
    a.add(a.R(-4, 24 - w / 2, 56, w), c, v=.5); a.add(a.R(-4, 24 - w * .32, 56, w * .64), c2, v=.62, sep=False); a.add(a.R(-4, 24 - w * .15, 56, w * .3), W, v=.99, sep=False)
@atk('normal', 1)
def ultralaser(a): beam(a, 0xf07818, 0xffd040, 19); orb(a, 12, 24, 11.4, 0xffb020, 0xfffbe0); sparks(a, 12, 24, 12, 18, 7, 0xfff0a0, .4)
@atk('acier', 1)
def luminocanon(a):
    a.add(a.L([(4, 44), (46, 2)], 15, smooth=False), 0x8ea4cc, v=.5); a.add(a.L([(4, 44), (46, 2)], 9, smooth=False), 0xd4e2f8, v=.72, sep=False); a.add(a.L([(4, 44), (46, 2)], 4, smooth=False), W, v=.99, sep=False); orb(a, 15, 33, 9, 0xb8c6e0, W); a.spark(36, 32, 3, W, 0xdfe8ff); a.spark(24, 10, 3, W, 0xdfe8ff)
@atk('tenebres', 1)
def vibrobscur(a):
    r = rayon(a, 24, 24); th = np.arctan2(a.Y - 24, a.X - 24)
    for q, c in ((18.6, 0x5a3aa0), (13, 0x7c54cc)): rr = r + 1 * np.sin(th * 9 + q); a.add((rr < q) & (rr > q - 3.4), c, v=.5 + .3 * (24 - a.Y) / 20)
    orb(a, 24, 24, 7, 0x2c1850, 0xb48cff)
@atk('poison', 1)
def bombe_beurk(a):
    for k in range(9): t = k * 2 * math.pi / 9; a.add(a.L([(24 + 9 * math.cos(t), 24 + 9 * math.sin(t)), (24 + 18 * math.cos(t), 24 + 18 * math.sin(t))], 7, 3, smooth=False), 0xb84cd0, 2.4, amb=.42); a.add(a.E(24 + 18.6 * math.cos(t), 24 + 18.6 * math.sin(t), 2.6), 0xb84cd0, 2.4, amb=.5)
    orb(a, 24, 24, 12.6, 0x8f2cb0); a.add(a.E(27.6, 28, 4, 3), 0xd478ec, v=.7, sep=False)
@atk('insecte', 1)
def dard_nuee(a):
    for t in (-32, -16, 0, 16, 32): t = math.radians(t); needle(a, 7 + 3 * math.cos(t), 24 + 5 * math.sin(t), 43 * math.cos(t * .72), 24 + 34 * math.sin(t * .9), 6)
    orb(a, 8, 24, 5.6, 0x8aa61a)
@atk('combat', 1)
def mach_punch(a):
    for y, l in ((13, 13), (20, 17), (28, 17), (35, 13)): a.add(a.L([(21 - l, y), (24, y)], .8, 3.4, smooth=False), 0xffd860, v=.75, sep=False)
    for k in (-60, -25, 25, 60): t = math.radians(k); a.add(a.L([(30 + 11 * math.cos(t), 24 + 13 * math.sin(t)), (30 + 17 * math.cos(t), 24 + 20 * math.sin(t))], 4, .8, smooth=False), W, v=.9, sep=False)
    fist(a, 29, 24, 1.16)
@atk('sol', 1)
def seisme_d_os(a): bone(a, 11, 11, 37, 37, 6.6); bone(a, 37, 11, 11, 37, 6.6); star5(a, 24, 24, 6, 0xffe27a)
@atk('vol', 1)
def ouragan(a): tornado(a, 32, 18, 24, 11, 0x8f96d8, 5); tornado(a, 19, 26, 34, 16, 0xdfe2ff, 6)
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    from multiprocessing import Pool
    def go(n): f, t, e = A[n]; a = Art(48); back(a, t, e); f(a); frame(a, t, e); a.render(outline=False, bg=1).save(f'{out}/{n}.png')
    with Pool(4) as p: p.map(go, sys.argv[2:] or list(A))
    print(len(A))
