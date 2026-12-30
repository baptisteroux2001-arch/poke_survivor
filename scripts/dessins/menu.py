"""Petites icônes du menu : mêmes motifs qu'aujourd'hui, deux fois plus fins (28×28), aplats francs et contour épais."""
from items3 import *
import neo
O = sys.argv[1]; os.makedirs(O, exist_ok=True); M = {}
W_, RED, BLU, YEL, GRN, BRN, STE = 0xf6f8ff, 0xe8383a, 0x3f80ea, 0xffc81e, 0x4fbe52, 0x9a6232, 0xaeb9d6
def ic(f): M[f.__name__] = f; return f
def poke(a, x, y, r): a.add(a.E(x, y, r), W_, r, amb=.5, dif=.5); a.add(a.E(x, y, r) & (a.Y < y), RED, r, amb=.42, dif=.6, sep=False); a.mod(a.E(x, y, r) & ~a.E(x - r * .22, y - r * .24, r * .98), -.24)
@ic
def adventure(a):
    a.add(a.S((2, 26), (4, 21.5), (9, 19.6), (14, 21), (18, 16.4), (22, 16.6), (26, 22), (26, 26), (14, 27)), GRN, 5, amb=.5); a.mod(a.S((13, 26.4), (17, 20), (21, 19), (27, 24), (27, 28)), -.2)
    a.add(a.L([(16.6, 25), (14.6, 23), (17.4, 21), (19.6, 18.6)], 2.4, 1.2), 0xf0d090, v=.8, sep=False)
    a.add(a.R(6, 2, 2.6, 21, 1), 0xb87a40, 1.6, amb=.44); a.add(a.P(*spline([(8.6, 3), (14, 2.2), (18, 4.6), (22.4, 4), (20, 7.4), (22, 11.4), (17, 11.6), (13, 9.8), (8.6, 11.6)], False)), RED, 4, amb=.5); a.mod(a.P((8.6, 8.4), (13, 7), (18, 9.4), (22, 9), (22, 13), (8.6, 13)), -.24)
@ic
def survival(a):
    a.add(a.S((14, 1.6), (17.4, 6), (18.4, 9), (21, 7), (24, 13), (24, 19), (20, 25), (14, 26.4), (8, 25), (4, 19), (5, 12.4), (8, 8.6), (9.6, 11), (12, 7)), 0xf0502a, v=.7); a.mod(a.E(21, 18, 5, 9), -.16)
    a.add(a.S((14.6, 8.6), (18, 13), (21, 16), (20, 22), (14, 25), (8, 22), (7.6, 16), (11, 14)), 0xff9a28, v=.76, sep=False); a.add(a.S((14, 14.4), (17.6, 18), (17.4, 22.4), (14, 24.4), (10.6, 22.4), (10.6, 18)), 0xffe070, v=.8, sep=False); a.add(a.E(14, 21.6, 2, 2.4), 0xfffbe0, v=.9, sep=False)
@ic
def dex(a): poke(a, 14, 14, 11.6); a.add(a.R(2.4, 12.4, 23.2, 3.4), 0x20222e, v=.4, sep=False); a.add(a.E(14, 14, 4.6), 0x20222e, v=.4, sep=False); a.add(a.E(14, 14, 3), W_, v=.86, sep=False); a.add(a.E(9.6, 7.8, 2.2, 1.4, -35), 0xffffff, v=.95, sep=False)
@ic
def booster(a):
    # paquet : un seul corps bleu, bords soudés du même bleu (plus foncé, en dents), illustration dorée au centre
    a.add(a.R(5, 3, 18, 22, 1), BLU, v=.72); a.mod(a.R(19, 0, 5, 28), -.2)
    for y in (3, 22): a.px(0x2f66cc, *[(x, y + j) for x in range(5, 23) for j in range(3)]); a.px(0x1c44a0, *[(x, y + j) for x in range(6, 23, 3) for j in range(3)])
    for y in (6, 21): a.px(0x173a92, *[(x, y) for x in range(5, 23)])
    a.add(a.P((14, 7.6), (16, 12), (20.4, 14), (16, 16), (14, 20.4), (12, 16), (7.6, 14), (12, 12)), YEL, v=.76, sep=False)
    a.px(0xe09a10, (15, 15), (15, 16), (16, 15), (14, 17), (14, 18), (17, 14), (15, 14), (14, 16), (14, 15)); a.px(0xfff6c8, (13, 13), (13, 12), (12, 13), (13, 11), (11, 13)); a.px(0xbfe0ff, (7, 9), (7, 10), (7, 11))
@ic
def training(a):
    a.add(a.R(6, 12, 16, 4), 0xd08a48, 2, amb=.46)
    for x, w, h in ((6.4, 4.4, 17), (17.2, 4.4, 17), (2.4, 3.4, 11), (22.2, 3.4, 11)): a.add(a.R(x, 14 - h / 2, w, h, 1.4), 0x8694c0 if h > 12 else 0x6a78a6, 2.4, amb=.5); a.mod(a.R(x + w * .62, 0, 9, 28) & a.on(-1), -.2)
@ic
def achievements(a):
    for s in (-1, 1): a.add(a.L([(14 + s * 7, 6), (14 + s * 11, 6), (14 + s * 10.6, 11), (14 + s * 6, 14)], 2.4), 0xe8a010, v=.68)
    a.add(a.P(*spline([(6, 2.6), (6.4, 9), (9, 14), (12.4, 16.4), (12.4, 20), (15.6, 20), (15.6, 16.4), (19, 14), (21.6, 9), (22, 2.6)], False)), YEL, 5, amb=.52, spec=.2); a.mod(a.P((17, 2), (24, 2), (22, 12), (15.6, 18), (15, 14)), -.2); a.add(a.R(5.4, 2.4, 17.2, 2.4), 0xffe68a, v=.86)
    a.add(a.R(8, 20, 12, 5.6, 1), 0x9a5a2e, v=.62); a.add(a.R(10.6, 21.6, 6.8, 2), YEL, v=.8, sep=False); a.px(0xffffff, (9, 7), (9, 8), (9, 9), (10, 11))
@ic
def settings(a):
    m = a.E(14, 14, 8.6)
    for k in range(8): t = math.radians(k * 45); c, s = math.cos(t), math.sin(t); m |= a.P(*[(14 + c * r - s * w, 14 + s * r + c * w) for r, w in ((7, -3), (12.4, -2.2), (12.4, 2.2), (7, 3))])
    a.add(m & ~a.E(14, 14, 4.8), 0x9fb0dc, v=.74); a.mod(a.P((28, 0), (28, 28), (0, 28)), -.2); a.mod(a.E(14, 14, 7.6) & ~a.E(14, 14, 6.4), -.16); a.mod(a.E(10, 9.4, 2.6, 1.4, -40), .3)
@ic
def info(a): a.add(a.E(14, 14, 11.8), BLU, 5, amb=.5); a.mod(a.E(14, 14, 11.8) & ~a.E(12.6, 12.4, 11.2), -.2); a.add(a.E(14, 7.8, 2.2), 0xffffff, v=.95); a.add(a.R(10.6, 11.4, 5.4, 2.6) | a.R(12.4, 11.4, 3.6, 9.6) | a.R(10, 19, 8.4, 2.6), 0xffffff, v=.95)
def boite(a, big):
    a.add(a.R(5, 13, 18, 12.6, 1), RED, 5, amb=.5); a.mod(a.R(18, 13, 6, 13), -.2); a.add(a.R(3, 8.4, 22, 5.4, 1), 0xf04a48, 3, amb=.52); a.mod(a.R(19, 8, 7, 6), -.16)
    a.add(a.R(11.8, 8.4, 4.4, 17.2), YEL, v=.74, sep=False); a.mod(a.R(14.6, 8, 1.8, 18), -.16)
    for s in (-1, 1): a.add(a.S((14, 8), (14 + s * 3, 3), (14 + s * 8, 2.4), (14 + s * 8.4, 6), (14 + s * 4, 8.4)) & ~a.E(14 + s * 5.4, 5.4, 1.5, 1.1), YEL, v=.74)
    a.add(a.R(12, 5.4, 4, 3.6, 1), 0xffe07a, v=.84)
@ic
def login(a): boite(a, 0)
@ic
def gift(a): boite(a, 1)
@ic
def month(a):
    a.add(a.R(2.6, 5, 22.8, 20.6, 1.6), W_, v=.86); a.mod(a.R(2, 23, 24, 3), -.3); a.add(a.R(2.6, 5, 22.8, 6.4, 1.6), RED, v=.7); a.mod(a.R(2, 9.4, 24, 2), -.2)
    for x in (8, 18): a.add(a.R(x, 2.4, 2.6, 6, 1), 0x7886ae, v=.78)
    for j in range(2):
        for i in range(3): a.add(a.R(6 + i * 6, 13.4 + j * 5, 4, 3.4), YEL if i + j == 3 else 0x5a94f0, v=.72, sep=False)
@ic
def daily(a):
    a.add(a.R(4.4, 4, 19.2, 21.8, 1.6), 0xb07238, v=.66); a.mod(a.R(20.6, 4, 4, 22), -.2); a.add(a.R(7, 7, 14, 16.4), W_, v=.86, sep=False); a.add(a.R(9.6, 2.4, 8.8, 5, 1.6), 0x8c9ac4, v=.76)
    a.add(a.L([(9.6, 12.6), (12.4, 15.4), (18.4, 9.6)], 2.4, smooth=False), 0x3fb04a, v=.7, sep=False); [a.add(a.R(9, y, w, 1.6), 0x9aa8cc, v=.62, sep=False) for y, w in ((18, 10), (21, 6))]
@ic
def coins(a): a.add(a.E(14, 14, 11.6), 0xf8bc18, 4, amb=.46); a.add(a.E(14, 14, 8), 0xffe48a, v=.76, sep=False); a.add(a.E(14, 14, 8) & (a.Y < 13), 0xf8a818, v=.7, sep=False); a.add(a.R(6, 12.6, 16, 2.6), 0x8a5a08, v=.5, sep=False); a.add(a.E(14, 14, 3.4), 0x8a5a08, v=.5, sep=False); a.add(a.E(14, 14, 1.8), 0xfff4c0, v=.9, sep=False)
@ic
def candy(a):
    for s in (-1, 1): a.add(a.P((14 + s * 6, 14), (14 + s * 12, 7.6), (14 + s * 10.8, 14), (14 + s * 12, 20.4)), 0x5a9cf8, v=.7); a.mod(a.P((14 + s * 6, 14), (14 + s * 10.8, 14), (14 + s * 12, 20.4)), -.2)
    a.add(a.E(14, 14, 7.4), BLU, 5, amb=.5); a.add(a.L([(10, 19), (13, 14), (17, 8.4)], 2.6), 0xbcd8ff, v=.8, sep=False); a.mod(a.E(14, 14, 7.4) & ~a.E(12.8, 12.8, 7), -.2)
def etoile(a, c, r=12.4, y=14.6):
    p = [(14 + r * k * math.sin(math.radians(36 * i)), y - r * k * math.cos(math.radians(36 * i))) for i in range(10) for k in ((1, .5)[i % 2],)]; m = a.P(*p); a.add(m, c, v=.72)
    for i in range(5): t = i * 2; a.mod(a.P((14, y), p[t], p[(t + 1) % 10]), -.2 if i in (0, 1, 2) else 0); a.mod(a.P((14, y), p[t], p[t - 1]), .12 if i in (0, 4) else (-.12 if i == 2 else 0))
@ic
def star(a): etoile(a, YEL)
@ic
def prestige(a): etoile(a, YEL); a.add(a.E(14, 15, 3), 0xe8383a, v=.74); a.px(0xffffff, (13, 14))
@ic
def shiny(a):
    for x, y, r in ((9, 15, 8), (20, 7.4, 5.6), (20.6, 21, 5)): k = r * .26; a.add(a.P((x, y - r), (x + k, y - k), (x + r, y), (x + k, y + k), (x, y + r), (x - k, y + k), (x - r, y), (x - k, y - k)), 0xffd84a, v=.76); a.add(a.E(x, y, r * .26), 0xfffbe0, v=.95, sep=False)
@ic
def attack(a):
    a.add(a.P((25, 3), (25, 7.6), (12.4, 19.4), (8.6, 15.6), (20.4, 3)), 0xc6d2ee, v=.76); a.mod(a.P((25, 3), (25, 7.6), (12.4, 19.4), (10.6, 17.4)), -.22); a.add(a.L([(5.4, 13.4), (14.6, 22.6)], 3.2, smooth=False), YEL, v=.72); a.add(a.L([(8.4, 19.6), (4.4, 23.6)], 3.4, smooth=False), BRN, v=.62); a.add(a.E(4, 24, 2), YEL, v=.74)
@ic
def xp(a): a.add(a.P((14, 2), (25, 14), (14, 26), (3, 14)), 0x4a90f4, v=.68); a.mod(a.P((14, 2), (3, 14), (14, 14)), .24); a.mod(a.P((14, 14), (25, 14), (14, 26)), -.22); a.add(a.P((14, 8), (19.6, 14), (14, 20), (8.4, 14)), 0x7ab4ff, v=.78, sep=False)
S = Image.new('RGB', (7 * 124, 3 * 124), (248, 245, 235))
for n, (k, f) in enumerate(M.items()): a = Cel(28, ss=8); f(a); im = a.render(); im.save(f'{O}/menu_{k}.png'); im = im.resize((112, 112), 0); S.paste(im, (n % 7 * 124 + 6, n // 7 * 124 + 6), im)
# relance : dé + flèche tournante, 48×48 comme les objets
a = Cel(48)
for t0 in (0, 180):
    p = [(24 + 18.6 * math.cos(math.radians(t0 + t)), 24 + 18.6 * math.sin(math.radians(t0 + t))) for t in range(18, 124, 6)]; a.add(a.L(p, 5.4), 0x38a8f0, v=.72)
    t = math.radians(t0 + 128); c, s = math.cos(t), math.sin(t); a.add(a.P((24 + 18.6 * c - s * 10, 24 + 18.6 * s + c * 10), (24 + 27 * c + s * 3, 24 + 27 * s - c * 3), (24 + 10 * c + s * 3, 24 + 10 * s - c * 3)), 0x38a8f0, v=.72)
a.add(a.P((24, 11.6), (35, 17.6), (24, 23.6), (13, 17.6)), W_, v=.92); a.add(a.P((13, 17.6), (24, 23.6), (24, 36), (13, 30)), W_, v=.7); a.add(a.P((35, 17.6), (24, 23.6), (24, 36), (35, 30)), W_, v=.48)
for x, y, rx, ry in ((24, 17.6, 2.6, 1.7), (16.2, 23, 1.5, 2.1), (20.8, 30.2, 1.5, 2.1), (29.6, 26.6, 1.7, 2.4)): a.add(a.E(x, y, rx, ry), RED, v=.66, sep=False)
im = a.render(); im.save(f'{O}/menu_relance.png'); S.paste(im.resize((144, 144), 0), (5 * 124 + 20, 2 * 124 - 10), im.resize((144, 144), 0)); S.save(sys.argv[2])
