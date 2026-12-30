"""Logos de prestige retravaillés : écussons (niveau), médailles (améliorations), Poké Balls (Pokémon). Même progression qu'aujourd'hui."""
from items3 import *
O = sys.argv[1]; os.makedirs(O, exist_ok=True)
C = [0xe53935, 0xc87a3c, 0xb6c4d8, 0xf6bc22, 0x2cc074, 0x3a7cf0, 0xe62c4c, 0xa04cec, 0x8fe2f8, 0x4a3670, 0xffc81a]
L2 = [0xffffff, 0xf4c08a, 0xf2f7ff, 0xfff0a0, 0xa4f4c8, 0xb0d2ff, 0xffa8b4, 0xe0bcff, 0xffffff, 0xb48cf0, 0xfff4b0]
RB = [0xff4c4c, 0xff9a36, 0xffe044, 0x48d86c, 0x44a8ff, 0xb068ff]; WH, INK_, GO = 0xf6f8ff, 0x221c30, 0xffc422
def ballon(a, x, y, r, top, bas=WH, bouton=WH, prism=False, ink=INK_):
    b = a.E(x, y, r); a.add(b, bas, r * .8, amb=.5, dif=.5); up = b & (a.Y < y)
    if prism:
        for i, c in enumerate(RB): t = np.degrees(np.arctan2(y - a.Y, a.X - x)); a.add(up & (t <= 180 - i * 30) & (t > 150 - i * 30), c, v=.7, sep=False)
    else: a.add(up, top, r * .8, amb=.46, dif=.56, sep=False)
    a.mod(b & ~a.E(x - r * .2, y - r * .2, r), -.22); h = max(1, r * .1); a.add(b & (abs(a.Y - y) < h), ink, v=.3, sep=False); a.add(a.E(x, y, r * .4), ink, v=.3, sep=False); a.add(a.E(x, y, r * .25), bouton, v=.88, sep=False)
    a.add(a.E(x - r * .42, y - r * .55, r * .2, r * .13, -35), 0xffffff, v=.97, sep=False)
def etoile(a, x, y, r, c, k=.48):
    p = [(x + r * q * math.sin(math.radians(36 * i)), y - r * q * math.cos(math.radians(36 * i))) for i in range(10) for q in ((1, k)[i % 2],)]; a.add(a.P(*p), c, v=.74)
    for t in (0, 2, 4, 6, 8): a.mod(a.P((x, y), p[t], p[(t + 1) % 10]), -.18 if t in (0, 2, 4) else 0); a.mod(a.P((x, y), p[t], p[t - 1]), .14 if t in (0, 8) else -.1 if t == 4 else 0)
def couronne(a, x, y, w, c=GO, g=(0xe62c4c, 0x3a7cf0, 0xe62c4c)):
    h = w * .5; a.add(a.P((x - w / 2, y), (x - w * .56, y - h * .9), (x - w * .26, y - h * .5), (x, y - h * 1.15), (x + w * .26, y - h * .5), (x + w * .56, y - h * .9), (x + w / 2, y)), c, v=.76); a.mod(a.P((x + w * .1, y), (x + w * .26, y - h * .5), (x + w * .56, y - h * .9), (x + w / 2, y)), -.18)
    a.add(a.R(x - w / 2, y - 1.4, w, 3.4), c, v=.62)
    for i, q in enumerate(g): a.add(a.E(x + (i - 1) * w * .3, y + .3, 1.3), q, v=.74, sep=False)
def aile(a, x, y, s, k, c, n=3):
    """aile en plumes larges, attachée en (x, y), s = côté"""
    for i in range(n):
        u = i / max(1, n - 1); l = k * (1 - .3 * u); b = (x, y + i * k * .25); tip = (x + s * l * (1 - .12 * u), y - k * .52 + i * k * .36)
        a.add(a.S((b[0] - s * 2, b[1] - k * .02), (b[0] + s * l * .45, b[1] - k * .36), tip, (b[0] + s * l * .74, b[1] - k * .02), (b[0] + s * l * .3, b[1] + k * .2), (b[0] - s * 2, b[1] + k * .2)), c, 3, amb=.52); 
def flammes(a, L):
    """langues de feu séparées : (x, y du pied, hauteur, penchant)"""
    for x, y, h, d in L:
        f = lambda k: a.P(*spline([(x, y), (x - h * .27 * k, y - h * .16 * k), (x - h * .24 * k, y - h * .42 * k), (x + d * .3 * k, y - h * .7 * k), (x + d * k, y - h * k), (x + d * .7 * k + h * .1 * k, y - h * .66 * k), (x + h * .28 * k, y - h * .36 * k), (x + h * .24 * k, y - h * .12 * k)]))
        a.add(f(1), 0xf0442a, v=.7); a.add(f(.7), 0xff9a28, v=.76, sep=False); a.add(f(.42), 0xffe070, v=.82, sep=False)
def ecu(a, x, y, w, h, c, l, pointe=False):
    f = lambda k: [(x - w * k / 2, y - h * .42 * k), (x - w * .2 * k, y - h * (.47 if not pointe else .42) * k), (x, y - h * (.42 if not pointe else .56) * k), (x + w * .2 * k, y - h * (.47 if not pointe else .42) * k), (x + w * k / 2, y - h * .42 * k), (x + w * .49 * k, y + h * .06 * k), (x + w * .3 * k, y + h * .32 * k), (x, y + h * .54 * k), (x - w * .3 * k, y + h * .32 * k), (x - w * .49 * k, y + h * .06 * k)]
    m = a.P(*f(1)); a.add(m, l, v=.8); a.mod(m & ((a.X > x + w * .3) | (a.Y > y + h * .26)), -.26)
    n = a.P(*f(.78)); a.add(n, c, v=.72); a.mod(n & (a.X > x), -.17); a.mod(n & (a.Y < y - h * .24) & (a.X < x), .13)
def laurier(a, x, y, r, c):
    for s in (-1, 1):
        q = lambda t, R=r: (x + s * R * math.sin(math.radians(t)), y - R * math.cos(math.radians(t)))
        a.add(a.L([q(t) for t in range(176, 40, -12)], 2.2), 0xb87812, v=.6)
        for t in (160, 134, 108, 82, 56):
            b, e, o, n = q(t + 6), q(t - 26, r + 4.6), q(t - 6, r + 6), q(t - 12, r - .6); a.add(a.S(b, o, e, n), c, v=.76 if s < 0 else .64)
def ecusson(p):
    a = Cel(68); x, y = 34, 36; c, l = C[p], L2[p]
    if p == 0: ballon(a, 34, 34, 25, RED if False else 0xe8383a); return a
    if p >= 10:
        for i in range(16): t = math.radians(i * 22.5 + 11.25); l_ = 31 if i % 2 else 27; a.add(a.P((34 + 10 * math.cos(t - .34), 36 + 10 * math.sin(t - .34)), (34 + l_ * math.cos(t), 35 + l_ * math.sin(t)), (34 + 10 * math.cos(t + .34), 36 + 10 * math.sin(t + .34))), 0xffd84a if i % 2 else 0xffa62e, v=.78)
    if p >= 4:
        k = {4: 19, 5: 22, 6: 23, 7: 25, 8: 26, 9: 26, 10: 27}[p]; n = 3 if p < 7 else 4; wc = {8: 0xf4fbff, 9: 0x7a5cc0, 10: 0xfffaf0}.get(p, l)
        for s in (-1, 1): aile(a, 34 + s * 15, 31, s, k * .74 if n == 4 else k * .78, wc, n)
    if p == 3: laurier(a, 34, 35, 23.4, 0xf8c02c)
    if p == 7:
        for s in (-1, 1):
            for x0, y0, x1, y1, w in ((12, 56, 25, 49, 4), (8, 58, 19, 62, 3.6)):
                n_ = math.hypot(x1 - x0, y1 - y0); u, v_ = (x1 - x0) / n_, (y1 - y0) / n_; P_ = lambda t, o: (34 + s * (x0 + (x1 - x0) * t - v_ * o), y0 + (y1 - y0) * t + u * o); a.add(a.P(P_(0, -w), P_(.62, -w), P_(1.1, 0), P_(.62, w), P_(0, w)), 0xc68cff, v=.76); a.mod(a.P(P_(0, 0), P_(1.1, 0), P_(.62, w), P_(0, w)), -.22)
    ecu(a, x, y, 38 if p < 3 else 36, 46 if p != 1 else 44, c, l, pointe=p in (2, 5, 7, 9))
    if p == 2:
        for q in ((21, 24), (47, 24), (34, 53)): a.add(a.E(*q, 1.7), 0x6a7a98, v=.7, sep=False)
    if p <= 3: ballon(a, x, y - 1, 10, {1: 0xe08a48, 2: 0x8ca0c4, 3: 0xf07a28}[p])
    elif p <= 5:  # gemme taillée
        g = 0x5af0a4 if p == 4 else 0x6cb4ff; Y = y - 1; r = 9.6 if p == 4 else 11
        q = [(x + r * math.sin(math.radians(60 * i)), Y - r * math.cos(math.radians(60 * i))) for i in range(6)] if p == 4 else [(x, Y - r), (x + r * .86, Y), (x, Y + r), (x - r * .86, Y)]
        a.add(a.P(*q), g, v=.74); [a.mod(a.P((x, Y), q[i], q[(i + 1) % len(q)]), (-.05, -.2, -.28, -.16, .02, .2)[i] if p == 4 else (-.04, -.26, -.14, .2)[i]) for i in range(len(q))]; a.add(a.E(x - 3, Y - 4, 1.8, 1.2, -30), 0xffffff, v=.97, sep=False)
    elif p in (6, 7): etoile(a, x, y - 1, 12.4, 0xffffff if p == 6 else 0xffe46a)
    elif p == 8:
        Y = y - 2; q = [(x - 6, Y - 7), (x + 6, Y - 7), (x + 11, Y - 1), (x, Y + 12), (x - 11, Y - 1)]; a.add(a.P(*q), 0xe6fbff, v=.8); a.mod(a.P((x + 4, Y - 1), (x + 11, Y - 1), (x, Y + 12)), -.3); a.mod(a.P((x - 4, Y - 1), (x + 4, Y - 1), (x, Y + 12)), -.12); a.mod(a.P((x + 6, Y - 7), (x + 11, Y - 1), (x + 4, Y - 1)), -.18); a.mod(a.P((x - 6, Y - 7), (x + 6, Y - 7), (x + 4, Y - 1), (x - 4, Y - 1)), .15)
    elif p == 9: etoile(a, x, y - 1, 12.4, 0xff8a2a)
    else: ballon(a, x, y - 1, 12, 0, prism=True)
    if p >= 8: couronne(a, 34, 14.6, 21 if p < 10 else 24, GO, (0x5ad8ff,) * 3 if p == 8 else (0xff7a2a,) * 3 if p == 9 else (0xe62c4c, 0x3a7cf0, 0xe62c4c))
    if p >= 10: stars(a, (9, 52, 3), (57, 52, 3))
    elif p == 8: stars(a, (10, 50, 3), (56, 53, 2))
    return a
RUB = [(0x6a7690, 0x8a96b0), (0x9a4a2a, 0xf0b070), (0x4a6aa8, 0xe8eef8), (0xd03a34, 0xfff0a0), (0x168a52, 0xa4f4c8), (0x2450c0, 0xb0d2ff), (0xb0182e, 0xffd0d4), (0x6a24b8, 0xe0bcff), (0x2a9ac4, 0xffffff), (0x2e2248, 0xff8a2a), (0xe53935, 0xffffff)]
def medaille(p):
    a = Cel(52, 64); x, y, r = 26, 42, 16.4; c, l = (0x6e7a94, 0xa4b0c8) if p == 0 else (C[p], L2[p]); rc, rl = RUB[p]
    for s in (-1, 1):  # ruban large, deux pans
        P4 = [(x + s * 19, 2), (x + s * 7, 2), (x - s * 2.4, 26), (x + s * 5.4, 28)]; a.add(a.P(*P4), rc, v=.72 if s < 0 else .6)
        if p == 10:
            for i, q in enumerate(RB): u0, u1 = i / 6, (i + 1) / 6; e = lambda u: ((P4[1][0] + (P4[0][0] - P4[1][0]) * u, 2), (P4[2][0] + (P4[3][0] - P4[2][0]) * u, 26 + 2 * u)); a.add(a.P(e(u0)[0], e(u1)[0], e(u1)[1], e(u0)[1]), q, v=.72 if s < 0 else .58, sep=False)
        else: e = lambda u: ((P4[1][0] + (P4[0][0] - P4[1][0]) * u, 2), (P4[2][0] + (P4[3][0] - P4[2][0]) * u, 26 + 2 * u)); a.add(a.P(e(.36)[0], e(.64)[0], e(.64)[1], e(.36)[1]), rl, v=.78 if s < 0 else .66, sep=False)
    if p >= 6:  # pourtour en éclats
        n = 12 if p < 10 else 16; q = [(x + (r + (4.6 if i % 2 == 0 else -1)) * math.sin(math.pi * i / n), y - (r + (4.6 if i % 2 == 0 else -1)) * math.cos(math.pi * i / n)) for i in range(2 * n)]; a.add(a.P(*q), l if p != 10 else 0xffe27a, v=.78); a.mod(a.P(*q) & (a.X + a.Y > x + y + 8), -.22)
    elif p >= 4:  # pourtour festonné
        m = a.E(x, y, r)
        for i in range(12): m |= a.E(x + r * math.sin(math.radians(30 * i)), y - r * math.cos(math.radians(30 * i)), 3.6)
        a.add(m, l, v=.78); a.mod(m & (a.X + a.Y > x + y + 8), -.22)
    a.add(a.E(x, y, r), l, v=.82); a.mod(a.E(x, y, r) & (a.X + a.Y > x + y + 6), -.26); a.add(a.E(x, y, r - 3), c, v=.7); a.mod(a.E(x, y, r - 3) & ~a.E(x + 1.6, y + 1.8, r - 3), -.2); a.mod(a.E(x, y, r - 3) & (a.X + a.Y > x + y + 9), .12)
    d = 0xffffff if p not in (2, 8) else 0x3c4c74; d = 0xc4cee0 if p == 0 else 0xff9a3a if p == 9 else 0xffffff if p != 10 else 0xffffff  # haltère
    if p in (2, 8): d = 0x4a5e90 if p == 2 else 0x2a7ca8
    m = a.R(x - 7, y - 1.4, 14, 2.8) | a.R(x - 7.4, y - 5.6, 3.4, 11.2, 1) | a.R(x + 4, y - 5.6, 3.4, 11.2, 1) | a.R(x - 10.4, y - 3.4, 2.6, 6.8, .8) | a.R(x + 7.8, y - 3.4, 2.6, 6.8, .8); a.add(m, d, v=.86 if p not in (2, 8) else .66); a.mod(m & (a.Y > y + 1.6), -.2)
    if p >= 8 : couronne(a, 26, 23.4, 15, GO, ()) if p != 9 else couronne(a, 26, 23.4, 15, GO, ())
    if p == 8: stars(a, (5, 34, 2), (43, 54, 2))
    if p == 10: stars(a, (4, 32, 3), (44, 54, 3))
    return a
def ball(p):
    a = Cel(52, 48); x, y, r = 26, 28 if p < 4 else 30, {1: 15.6, 2: 14.4, 3: 14.4, 4: 13.8, 5: 13.8}[p]; c = [0, C[1], C[2], 0x4a3670, C[3], 0xff6ad0][p]
    if p >= 2:
        w = [0, 0, 0xeaf1fc, 0x9a74e8, 0xffe27a, 0xffffff][p]
        for s in (-1, 1):
            if p == 5: [a.add(a.S((x + s * 11, y - 1 + i * 4), (x + s * 17, y - 9 + i * 5), (x + s * (23.6 - i * 2), y - 13 + i * 6.4), (x + s * 19, y - 2 + i * 4), (x + s * 11, y + 3 + i * 4)), q, v=.74) for i, q in enumerate((0xff6a8a, 0xffd84a, 0x5ab8ff))]
            else: aile(a, x + s * 11, y - 3, s, 13, w, 3)
    ballon(a, x, y, r, c, bas=[0, 0xfff2e2, WH, 0xb4a4d8, 0xfffbe8, 0xffffff][p], bouton=[0, 0xffd8a8, WH, 0xc890ff, 0xfff0a0, 0xff9ae0][p], prism=p == 5)
    if p == 3: a.add(a.P((x + 5, y - 11), (x + 9.4, y - 7), (x + 6, y - 4), (x + 3, y - 7)), 0xc890ff, v=.8, sep=False)
    if p >= 4: couronne(a, 26, 14.4, 19, GO, (0xe62c4c, 0x3a7cf0, 0xe62c4c) if p == 4 else (0x5ad8ff, 0xff6ad0, 0x5ad8ff))
    if p == 5: stars(a, (5, 40, 2), (43, 40, 2))
    return a
for p in range(11): ecusson(p).render().save(f'{O}/emblem_{p}.png'); medaille(p).render().save(f'{O}/medal_{p}.png')
for p in range(1, 6): ball(p).render().save(f'{O}/pokeprestige_{p}.png')
