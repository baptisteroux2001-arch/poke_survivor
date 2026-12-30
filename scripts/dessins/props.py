"""Éléments de décor, tous dessinés avec la même lumière. Chaque fonction : prop(k=échelle) -> image, pied au centre bas."""
from neo import *
import functools
P = {}
def prop(w, h, ss=6):
    def d(f):
        @functools.lru_cache(None)
        def g(k=1., v=0, **kw): a = Art(w, h, ss, k); f(a, np.random.default_rng(v * 13 + 5), v, **kw); return a.render()
        P[f.__name__] = g; return g
    return d
def foliage(a, blobs, c, b=6, hl=True):
    m = np.zeros(a.part.shape, bool)
    for x, y, r in blobs: m |= a.E(x, y, r, r * .92)
    a.add(m, c, 9, amb=.3, dif=.6, v=None)
    for x, y, r in sorted(blobs, key=lambda q: q[1]): a.mod(a.E(x, y, r, r * .92) & ~a.E(x - r * .22, y - r * .3, r * .9), -.13); a.mod(a.E(x - r * .3, y - r * .36, r * .42, r * .32), .14)
GREENS = [0x3f9a3a, 0x4aa83e, 0x35893c]
@prop(30, 36)
def arbre(a, g, v, c=None):
    c = c or GREENS[v % 3]; a.add(a.L([(15, 35), (15, 22)], 5.4, 4, smooth=False), 0x7a5230, 2.4)
    foliage(a, [(8, 18, 7), (22, 18, 7), (15, 21, 7.4), (11, 11, 7.4), (19.5, 10.5, 7), (15, 7.6, 6.4)], c)
@prop(24, 38)
def sapin(a, g, v, c=0x2f7a4a, neige=False):
    a.add(a.L([(12, 37), (12, 28)], 4, smooth=False), 0x6a4a30, 2)
    for y, w, h in ((32, 11, 14), (24, 9, 13), (16, 6.8, 12)): 
        a.add(a.S((12, y - h), (12 + w * .6, y - 4), (12 + w, y), (12 + w * .4, y + 1.4), (12, y + .4), (12 - w * .4, y + 1.4), (12 - w, y), (12 - w * .6, y - 4)), c, 6, amb=.3)
        if neige: a.add(a.S((12, y - h), (12 + w * .4, y - 6), (12, y - 5), (12 - w * .6, y - 3.4)), 0xeaf4ff, 3, amb=.55, sep=False)
@prop(34, 40)
def palmier(a, g, v):
    a.add(a.L([(15, 39), (16.6, 28), (20, 15)], 4.6, 3), 0xa87a4a, 2)
    for t in (.2, .4, .6, .8): a.mod(a.L([(13 + 4 * t, 39 - 24 * t), (18.6 + 3 * t, 38.4 - 24 * t)], .8, smooth=False), -.2)
    for x, y, t in ((33, 20, 8), (30, 8, 12), (6, 22, 14), (8, 7, 13), (19, 3, 10)): a.add(a.S((20, 14), ((20 + x) / 2 + 1, (14 + y) / 2 - 5), (x, y), ((20 + x) / 2, (14 + y) / 2 + .6)), 0x3fa84a, 3, amb=.4)
    for x, y in ((18, 16.4), (22, 16.6)): a.add(a.E(x, y, 2), 0x8a5a30, 2)
@prop(24, 32)
def cactus(a, g, v):
    c = 0x3f9a5a; a.add(a.L([(6, 20), (6, 15)], 5) | a.L([(6, 20), (12, 21)], 4.6, smooth=False), c, 2.6); a.add(a.L([(18.5, 16), (18.5, 10)], 5) | a.L([(18.5, 16.6), (12, 18)], 4.6, smooth=False), c, 2.6); a.add(a.L([(12, 29), (12, 6)], 8.4, 8, smooth=False), c, 4.2)
    for x in (10, 13.6): a.mod(a.L([(x, 7), (x, 30)], .8, smooth=False), -.17)
    a.add(a.E(12, 3.2, 2.6, 2), 0xff7a9a, 2)
@prop(26, 20)
def rocher(a, g, v, c=0x8a8496):
    p = [(13 + 11.4 * math.cos(t) * q, 11 + 8 * math.sin(t) * q) for t, q in zip(np.linspace(.2, 6.48, 9)[:-1], g.uniform(.84, 1.06, 8))]; a.add(a.P(*p), c, 6); a.add(a.P(p[4], p[5], p[6], (14, 9), (9, 11)), c, v=.86, sep=False); a.add(a.P(p[7], p[0], p[1], (15, 13), (14, 9)), c, v=.36, sep=False)
@prop(28, 34)
def cristal(a, g, v, c=0x8a5ad8):
    for (tx, ty), bl, br, l in (((7, 14), (4, 30), (12, 31), -1), ((22, 11), (16, 31), (25, 30), 1), ((14, 2), (8, 33), (20, 33), 0)):
        mx = (bl[0] + br[0]) / 2; sh = ty + (bl[1] - ty) * .26; L, R_ = (bl[0] + l, sh), (br[0] + l, sh); a.add(a.P((tx, ty), R_, br, bl, L), c, v=.4); a.add(a.P((tx, ty), L, bl, (mx, bl[1]), (mx + l, sh + 2)), c, v=.78, sep=False); a.add(a.P((tx, ty), L, (mx + l, sh + 2)), c, v=.97, sep=False)
def toit(a, x0, x1, y0, y1, c, o=3):
    a.add(a.P((x0 - o, y1), (x0 + 5, y0), (x1 - 5, y0), (x1 + o, y1)), c, v=.72); 
    for q in np.arange(y0 + 3.4, y1, 3.4): a.mod(a.R(x0 - o, q, x1 - x0 + 2 * o, .8), -.16)
    a.mod((a.X > (x0 + x1) / 2 + 3) & a.on(-1), -.14); a.mod(a.R(x0 - o, y0, x1 - x0 + 2 * o, 1.2) & a.on(-1), .24)
@prop(40, 38)
def maison(a, g, v, toitc=None, mur=0xf2e6cc):
    c = toitc or (0xd8453c, 0x3f7fd8, 0xe08a2c)[v % 3]; a.add(a.R(6, 18, 28, 18), mur, v=.74); a.mod((a.X > 24) & a.on(-1), -.14); a.mod(a.R(6, 18, 28, 3), -.26); a.add(a.R(27, 3, 5, 9), 0x9a6a5a, 2); toit(a, 6, 34, 5, 19, c)
    a.add(a.R(16.5, 25, 7.4, 11, 1), 0x7a4a2c, v=.5); a.add(a.E(22, 31, .8), 0xffd84a, v=.9, sep=False)
    for x in (8.6, 26.4): a.add(a.R(x, 24, 6, 5.4), 0x8fd8ff, v=.7); a.mod(a.R(x, 24, 6, 1.6), .25); a.mod(a.R(x + 2.6, 24, .8, 5.4), -.5)
    a.add(a.R(5, 35, 30, 2), 0x8c8478, v=.55)
@prop(60, 44)
def labo(a, g, v):
    a.add(a.R(5, 18, 50, 24), 0xe8ecf4, v=.78); a.mod((a.X > 40) & a.on(-1), -.14); a.mod(a.R(5, 18, 50, 3), -.24); toit(a, 5, 55, 5, 19, 0x6a88b8); a.add(a.R(25, 27, 11, 15, 1), 0x4a90d8, v=.6); a.mod(a.R(30, 27, 1, 15), -.4)
    for x in (9, 17, 40, 48): a.add(a.R(x, 25, 5, 6), 0x8fe0ff, v=.72); a.mod(a.R(x, 25, 5, 1.6), .22)
    a.add(a.E(30.5, 14, 5), 0xffffff, 3, amb=.5); a.add(a.E(30.5, 14, 5) & (a.Y < 14), 0xe8343c, 3, sep=False); a.add(a.E(30.5, 14, 1.6), 0xffffff, v=.95); a.add(a.R(4, 41, 52, 2), 0x8c8478, v=.55)
@prop(30, 62)
def phare(a, g, v):
    a.add(a.P((8, 58), (10.6, 18), (19.4, 18), (22, 58)), 0xf4f4fa, v=.5 + .42 * np.clip(1 - abs(a.X - 12.4) / 9, 0, 1)); b = a.on(-1)
    for y in (22, 36, 50): a.add(b & (a.Y > y) & (a.Y < y + 7), 0xe03a40, v=.4 + .42 * np.clip(1 - abs(a.X - 12.4) / 9, 0, 1), sep=False)
    a.add(a.R(7.6, 15, 14.8, 3.6, 1), 0x4a5068, 1.6); a.add(a.R(10, 7, 10, 8.4), 0xffe87a, v=.86); a.mod(a.R(14.6, 7, .9, 8.4), -.5); a.add(a.S((8, 8), (15, .8), (22, 8)), 0xd8343c, 3); a.add(a.R(12.6, 50, 5, 8, 2), 0x5a4030, v=.4); a.add(a.R(5, 57, 20, 3.4, 1), 0x9a94a0, 1.6)
@prop(30, 32)
def voilier(a, g, v):
    a.add(a.L([(15, 25), (15, 3)], 1.6, smooth=False), 0x7a5230, 1); a.add(a.S((16.4, 4), (27, 21), (16.4, 22)), 0xf8f8ff, 6, amb=.5); a.add(a.S((13.4, 7), (4.4, 21), (13.4, 22)), 0xe8484a, 6, amb=.42); a.add(a.S((2, 24), (15, 25.4), (28, 24), (24, 30.4), (6, 30.4)), 0x9a6236, 3)
@prop(30, 46)
def pylone(a, g, v):
    c = 0x7c88a4
    for p in ([(6, 45), (13.6, 8)], [(24, 45), (16.4, 8)], [(7.4, 38), (21.4, 27)], [(22.6, 38), (8.6, 27)], [(9.6, 27), (19.6, 18)], [(20.4, 27), (10.4, 18)]): a.add(a.L(p, 2, smooth=False), c, 1, amb=.42)
    for y, w in ((9, 11), (17, 13)): a.add(a.R(15 - w, y, 2 * w, 2.4, 1), c, 1.2, amb=.5); [a.add(a.E(15 + q * (w - 1.4), y + 4, 1.8, 2.4), 0x6fd8ff, 1.6, spec=.3) for q in (-1, 1)]
    a.add(a.E(15, 5.4, 3), 0xffe04a, 3, amb=.5)
@prop(74, 58)
def centrale_b(a, g, v):
    for x in (12, 26): a.add(a.R(x - 4.4, 4, 9, 26, 1), 0xb8bcc8, 4.6, amb=.34); a.add(a.R(x - 4.4, 7, 9, 3.4), 0xe0484a, v=.55, sep=False); a.add(a.R(x - 5.4, 2.6, 11, 3, 1), 0x6a7084, 1.4)
    a.add(a.R(5, 26, 64, 30), 0xf0b83c, v=.72); a.mod((a.X > 50) & a.on(-1), -.14); a.add(a.R(3, 22, 68, 6, 1), 0x6a7084, 2.4); a.add(a.R(5, 48, 64, 8), 0x4a5068, v=.5, sep=False)
    for x in range(5, 69, 8): a.add(a.P((x, 56), (x + 4, 56), (x + 8, 48), (x + 4, 48)) & a.R(5, 48, 64, 8), 0xffd23c, v=.7, sep=False)
    for x in (10, 20, 52, 61): a.add(a.R(x, 32, 6, 9), 0x7fe8ff, v=.72); a.mod(a.R(x, 32, 6, 2), .24)
    a.add(a.R(31, 34, 15, 22, 1), 0x3a4058, v=.4); a.add(a.P((40, 8), (31, 22), (37, 22), (34, 33), (47, 17), (40, 17), (44, 8)), 0xffe83c, 3, amb=.55, spec=.3)
@prop(24, 26)
def bobine(a, g, v):
    a.add(a.R(4, 19, 16, 6, 1.5), 0x565e78, 2.4); a.add(a.R(9, 8, 6, 12), 0x8a94b0, 3)
    for y in (9, 12.6, 16.2): a.add(a.R(6.4, y, 11.2, 2.2, 1), 0xe89a3c, 1.1, amb=.45)
    a.add(a.E(12, 5, 4.4), 0xbfe8ff, 4, amb=.45, spec=.3)
@prop(20, 24)
def tombe(a, g, v):
    a.add(a.S((4, 22), (4, 9), (7, 3.4), (13, 3.4), (16, 9), (16, 22)), 0x9a94b4, 4); a.mod(a.R(9.2, 7, 1.8, 9), -.24); a.mod(a.R(6.8, 9.4, 6.6, 1.8), -.24); a.add(a.R(2, 20.4, 16, 3.2, 1), 0x7a7494, 1.6)
@prop(32, 42)
def arbre_mort(a, g, v, c=0x5a4668):
    for p, w in (([(16, 41), (15, 28), (17, 16), (15, 5)], 5.4), ([(15.6, 26), (8, 19), (5, 10)], 3.6), ([(16.6, 22), (24, 15), (28, 6)], 3.6), ([(8.4, 19), (3, 18)], 2), ([(24, 15), (29, 15)], 2), ([(16, 14), (21, 8)], 2.2)): a.add(a.L(p, w, 1), c, w * .5, amb=.4)
@prop(64, 128)
def tour_l(a, g, v, c=0x8a6cc0, d=0x5a4490):
    y = 124
    for i, (w, h) in enumerate(((27, 24), (22, 22), (18, 20), (14, 18), (10, 15))):
        a.add(a.R(32 - w, y - h, 2 * w, h), c, v=.4 + .46 * np.clip(1 - abs(a.X - 32 + w * .5) / (w * 1.5), 0, 1)); a.mod(a.R(32 - w, y - h, 2 * w, 3.4), -.24)
        n = max(2, 5 - i)
        for q in range(n): x = 32 + (q - (n - 1) / 2) * (2 * w - 6) / n; 
        for q in range(n):
            x = 32 + (q - (n - 1) / 2) * (2 * w - 6) / n
            if i or abs(x - 32) > 6: a.add(a.R(x - 1.8, y - h * .62, 3.6, 6.4, 1.6), 0xffe07a, v=.75)
        y -= h; a.add(a.P((32 - w - 4, y + 2.4), (32 - w + 3, y - 4), (32 + w - 3, y - 4), (32 + w + 4, y + 2.4)), d, v=.62); a.mod(a.P((32, y + 2.4), (32, y - 4), (32 + w - 3, y - 4), (32 + w + 4, y + 2.4)), -.2); a.mod(a.R(32 - w - 4, y - 4, 2 * w + 8, 1.2) & a.on(-1), .24); y -= 2
    a.add(a.S((22, y + 1), (27, y - 6), (32, y - 17), (37, y - 6), (42, y + 1)), d, 6); a.add(a.E(32, y - 16, 2.2), 0xffd84a, 2, spec=.4); a.add(a.R(26.4, 107, 11.2, 17, 5), 0x2a1c40, v=.3); a.add(a.R(28.4, 110, 7.2, 14, 3.6), 0xffc85a, v=.5, sep=False)
@prop(72, 56)
def porte_v(a, g, v):
    a.add(a.S((4, 54), (6, 30), (16, 16), (28, 6), (42, 5), (56, 14), (66, 30), (68, 54)), 0x8f8270, 12, amb=.32); [a.mod(a.L(p, 1.4, .8), -.16) for p in ([(14, 24), (12, 40), (15, 52)], [(58, 22), (60, 38), (57, 52)], [(24, 12), (28, 16)])]
    a.add(a.R(18, 22, 36, 32), 0xd8cdb4, v=.62); a.add(a.R(26, 29, 20, 25, 3), 0x20182c, v=.2)
    for x in (18.6, 47): a.add(a.R(x, 24, 6.4, 30), 0xeee6d0, 3.2, amb=.36); a.add(a.R(x - 1.2, 51, 8.8, 3), 0xd8cdb4, 1.4)
    a.add(a.P((14, 24), (36, 9), (58, 24)), 0xe4d9c0, v=.78); a.add(a.P((21, 22), (36, 12.6), (51, 22)), 0xb8a888, v=.5); a.add(a.E(36, 18.4, 4), 0xffd24a, 3, spec=.4)
@prop(26, 24)
def tente(a, g, v): a.add(a.P((2, 22), (13, 3), (24, 22)), 0xe8a03c, v=.72); a.add(a.P((13, 3), (24, 22), (16, 22)), 0xb8702c, v=.55, sep=False); a.add(a.P((13, 7), (16, 22), (9, 22)), 0x4a2c1c, v=.25)
@prop(50, 44)
def cabane(a, g, v):
    a.add(a.R(8, 20, 34, 22), 0xb8834c, v=.66); [a.mod(a.R(8, y, 34, .9), -.2) for y in (25, 30, 35, 40)]; a.mod((a.X > 30) & a.on(-1), -.14); a.add(a.R(20, 27, 10, 15, 1), 0x4a2c1c, v=.35)
    for x0 in range(4, 46, 6): a.add(a.P((x0 + 2 if x0 > 4 else 4, 5 if x0 > 4 else 5), (x0 + 8 if x0 < 40 else 46, 5), (x0 + 7, 21), (x0, 21)) & a.P((1, 22), (9, 5), (41, 5), (49, 22)), 0x4fae4a if (x0 // 6) % 2 else 0xf6ecc4, v=.72)
    a.add(a.R(15, 1, 20, 7, 1.6), 0xf0b83c, 2); [a.add(a.R(x, 29, 5, 6), 0x7fd8f0, v=.7) for x in (11.4, 34)]
@prop(18, 14)
def cloture(a, g, v): [a.add(a.R(x, 3, 3, 10, 1), 0xb88a54, 1.4) for x in (1.4, 7.6, 13.6)]; [a.add(a.R(0, y, 18, 2), 0xc89a60, 1) for y in (5, 9)]
@prop(20, 14)
def buisson(a, g, v, c=0x4aa83e): foliage(a, [(5, 9, 4.4), (15, 9, 4.4), (10, 7, 5.6)], c)
@prop(8, 9)
def fleur(a, g, v): a.add(a.L([(4, 8.6), (4, 5)], 1, smooth=False), 0x3a8a3a, v=.6); c = (0xffe04a, 0xff7a9a, 0xffffff, 0xb08aff)[v % 4]; a.add(a.E(2.4, 3, 1.3) | a.E(5.6, 3, 1.3) | a.E(4, 1.5, 1.3) | a.E(4, 4.6, 1.3), c, 2, amb=.55); a.add(a.E(4, 3, .9), 0xffb02a, v=.8, sep=False)
@prop(26, 40)
def lampadaire(a, g, v): a.add(a.R(11.6, 12, 2.8, 27), 0x4a5068, 1.4); a.add(a.R(8, 37, 10, 3, 1), 0x4a5068, 1.4); a.add(a.E(13, 8, 5.4), 0xffe88a, 5, amb=.6)
@prop(30, 30)
def temple_col(a, g, v): a.add(a.R(9, 5, 12, 22), 0xd8cfb8, 6, amb=.34); [a.mod(a.R(x, 7, 1, 19), -.18) for x in (12, 15, 18)]; a.add(a.R(6.4, 25, 17, 4, 1), 0xc8bda2, 2); a.add(a.P((8, 6), (7, 2), (13, 4), (17, 1.4), (22, 4), (22, 7)), 0xe4dcc6, v=.8)
def relief(w, h, fn, col, z=1., base=0, sm=1.2, dark=.3, extra=None):
    """montagne vue de dessus-devant : fn(x, y) -> hauteur en px ; col(x, y, z, ton) -> rampe ; rendu en pixels nets"""
    y, x = np.mgrid[0:h + 140, 0:w].astype(float); y -= 140; Z = nd.gaussian_filter(np.maximum(fn(x, y), 0), sm); gy, gx = np.gradient(Z)
    n = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1); t = .5 + (gx * .7 + gy * -.2) * n * .6 + (n - .5) * .16
    out = np.zeros((h + 140, w, 4), np.uint8); zb = np.zeros((h + 140, w))
    for i in range(h + 140):
        on = Z[i] > .5
        for c in np.nonzero(on)[0]:
            top = int(round(i - Z[i, c])); prev = Z[i + 1, c] if i + 1 < h + 140 else 0; low = min(h + 139, int(round(i + 1 - prev)) if prev > .5 else i)
            if top <= low: R_ = col(c, y[i, c], Z[i, c]); k = 1 + int(np.digitize(t[i, c], [.2, .36, .56, .74, .9])); out[max(top, 0):low + 1, c, :3] = R_[k]; out[max(top, 0):low + 1, c, 3] = 255
    op = out[..., 3] > 0; e = nd.binary_dilation(op) & ~op; out[e] = (28, 20, 34, 255); ys, xs = np.nonzero(out[..., 3]); return Image.fromarray(out[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
from fxs import nz
@functools.lru_cache(None)
def montagne(w=150, H=96, c=0x8c86a0, neige=True, seed=0, pics=((.5, 1), (.27, .62), (.75, .55))):
    h = int(w * .5); r = ramp(c); s = ramp(0xe6eefc)
    def f(x, y):
        z = 0 * x
        for px, q in pics: dx, dy = (x - w * px) / (w * .5 * (.34 + .52 * q)), (y - h * .5) / (h * .46 * (.6 + .4 * q)); d = np.sqrt(dx ** 2 + dy ** 2) * (1 + .34 * (nz(6, np.arctan2(dy, dx) / 6.283 + seed * .13 + px, .3) - .5)); z = np.maximum(z, H * q * np.clip(1 - d, 0, 1) ** 1.12)
        return z + (nz(8, x / 90 + seed, y / 60) - .5) * np.minimum(z, 16) * .9
    return relief(w, h, f, lambda x, y, z: s if neige and z > H * (.6 + .1 * math.sin(x * .7)) else r)
@functools.lru_cache(None)
def volcan(w=170, H=92, seed=0):
    h = int(w * .5); r, l = ramp(0x6a4238), ramp_of([0x7a1a10, 0xc8301a, 0xe8501a, 0xff7a1c, 0xffa62e, 0xffd24a, 0xfff0a0])
    cx, cy = w / 2, h * .5
    def f(x, y): dx, dy = (x - cx) / (w * .46), (y - cy) / (h * .46); t = np.arctan2(dy, dx); d = np.sqrt(dx ** 2 + dy ** 2) * (1 + .16 * (nz(6, t / 6.283, .6 + seed) - .5)); z = H * np.clip(1 - d, 0, 1) ** 1.35 * 1.35; rim = H * .92; z = np.where(z > rim, rim - (z - rim) * .9, z); return z + (nz(8, t / 6.283 * 2, d * .4) - .5) * np.minimum(z, 12) * .8
    def col(x, y, z):
        d = math.hypot((x - cx) / (w * .5), (y - cy) / (h * .48)); 
        if d < .15: return l
        for a0, wd, ln in ((1.5, .09, .92), (2.35, .07, .6), (.75, .07, .74)):
            t = math.atan2((y - cy) / (h * .48), (x - cx) / (w * .5)); t -= a0 + .16 * math.sin(d * 11 + a0 * 3)
            if abs(t) < wd * (1.6 - d) and d < ln: return l
        return r
    return relief(w, h, f, col)
if __name__ == '__main__':
    ims = [(n, g(1.)) for n, g in P.items()] + [('montagne', montagne()), ('volcan', volcan())]
    o = Image.new('RGB', (760, 480), (92, 160, 84)); x = y = h = 0
    for n, i in ims:
        if x + i.width > 760: x = 0; y += h + 4; h = 0
        o.paste(i, (x, y), i); x += i.width + 5; h = max(h, i.height)
    o.crop((0, 0, 760, y + h)).resize((1520, 2 * (y + h)), 0).save('_apercu.png')
