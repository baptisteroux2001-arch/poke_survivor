import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from neo import *
STEEL, GOLD, RED, BLUE, DARK, WHITE = 0x9aa6b8, 0xf2b41c, 0xe0343c, 0x3478e0, 0x4a4a5c, 0xdfe3ee
I = {}
def item(f): I[f.__name__] = f; return f
def stars(a, *p):
    for x, y, r in p: a.spark(x, y, r)
def horseshoe(a, c1, c2, tip):
    o = a.E(24, 21, 17) | a.P((7, 21), (41, 21), (41, 42), (7, 42)); i = a.E(24, 21, 7.4) | a.P((16.6, 21), (31.4, 21), (31.4, 50), (16.6, 50)); m = o & ~i
    a.add(m & (a.X < 24), c1, 5, spec=.4); a.add(m & (a.X >= 24), c2, 5, spec=.4, sep=c1 != c2); a.add(m & (a.Y > 33), tip, 5, spec=.5)
@item
def aimant(a): horseshoe(a, 0xdc3038, 0xdc3038, 0xc4ccda)
@item
def aimant_polaire(a):
    horseshoe(a, 0x2f7be8, 0xe5323c, 0xdfe6f2); a.add(a.P((25, 26), (20, 35), (23.6, 35), (21.5, 43), (28.5, 32), (24.8, 32), (27.5, 26)), 0xffd83a, 2, amb=.6); stars(a, (42, 6, 3), (6, 7, 2))
def berry(a, cx, cy, rx, ry, col, **k): a.add(a.E(cx, cy, rx, ry), col, min(rx, ry), spec=.35, **k)
def leaf(a, x, y, l, ang, col=0x3f9a3c, w=.36):
    t = math.radians(ang); ux, uy = math.cos(t), math.sin(t); f = lambda u, v: (x + ux * u * l - uy * v * l, y + uy * u * l + ux * v * l)
    a.add(a.S(f(0, 0), f(.3, -w), f(.7, -w * .8), f(1, 0), f(.7, w * .8), f(.3, w)), col, 3.5, amb=.42); a.mod(a.L([f(.08, 0), f(.92, 0)], .9, smooth=False), -.22)
@item
def baie_sitrus(a):
    a.add(a.S((24, 11), (36, 13), (42, 24), (39, 36), (27, 44), (15, 42), (7, 32), (8, 20), (15, 12)), 0xf6c21e, 14, spec=.3)
    for x, y in ((15, 22), (24, 19), (33, 23), (12, 31), (21, 29), (30, 32), (37, 30), (18, 38), (27, 40)): a.mod(a.E(x, y, 2), -.14); a.mod(a.E(x - 1, y - 1, 1.2), .3)
    leaf(a, 24, 12, 13, -28); leaf(a, 24, 12, 11, 205); a.add(a.L([(24, 13), (24.5, 8), (27, 5)], 3, 2), 0x7a5a2c, 1.5)
@item
def baie_enigma(a):
    a.add(a.S((24, 13), (36, 16), (41, 28), (36, 40), (24, 45), (12, 40), (7, 28), (12, 16)), 0x9a2f6e, 14, spec=.35)
    for x, y, r in ((15, 25, 2.6), (24, 22, 2.6), (33, 26, 2.6), (19, 34, 2.6), (29, 35, 2.6)): a.add(a.E(x, y, r), 0xe85aa6, 2, amb=.5)
    for an in (-155, -120, -90, -60, -25): leaf(a, 24, 17, 14, an, 0x3f8f4a, .22)
    stars(a, (42, 9, 3))
@item
def balle_rebond(a):
    b = a.E(24, 24, 18.5); a.add(b, 0xf47a2a, 18, spec=.35)
    for c, y0, y1 in ((0xf4e9d2, -4.6, -1.2), (0x35b8ea, -1.2, 5.4), (0xf4e9d2, 5.4, 8.6)):
        q = (a.Y - 24) + (a.X - 24) * .22 + ((a.X - 24) / 18) ** 2 * -4; a.add(b & (q > y0) & (q <= y1), c, 18, v=np.where(b, a_dome(a, 24, 24, 18.5), 0), sep=False)
    a.add(a.E(16, 14.5, 3.6, 2.4, -35), WHITE, v=.99, sep=False)
def a_dome(a, cx, cy, r, amb=.36, dif=.62):
    dx, dy = (a.X - cx) / r, (a.Y - cy) / r; z = np.sqrt(np.clip(1 - dx * dx - dy * dy, 0, 1)); return amb + dif * np.clip(dx * LIGHT[0] + dy * LIGHT[1] + z * LIGHT[2], 0, 1)
@item
def super_balle(a):
    b = a.E(24, 24, 19); d = a_dome(a, 24, 24, 19); a.add(b, WHITE, v=d + .02); up = b & (a.Y < 24); a.add(up, 0x2c7de0, v=d + .05, sep=False)
    for s in (-1, 1): a.add(up & a.S((24 + s * 9, 3), (24 + s * 21, 10), (24 + s * 20, 20), (24 + s * 12, 17), (24 + s * 7, 9)), 0xe5343c, v=d + .05)
    a.add(b & (abs(a.Y - 24.5) < 2.3), 0x33343f, v=.42, sep=False); a.add(a.E(24, 24.5, 6.4), 0x33343f, v=.42, sep=False); a.add(a.E(24, 24.5, 4.4), WHITE, 4, amb=.45); a.add(a.E(15, 11.5, 3.6, 2.2, -38), WHITE, v=.99, sep=False); stars(a, (43, 6, 3))
@item
def bandeau_choix(a):
    a.add(a.S((33, 17), (42, 13), (46, 19), (40, 21), (45, 30), (38, 30), (34, 22)), 0xd6303a, 3)
    a.add(a.E(22, 25, 18, 11), 0xb02430, 4, amb=.18); a.add(a.E(22, 22, 14.5, 7), 0x5e1224, v=.2)
    band = a.E(22, 27, 18.5, 12) & ~a.E(22, 20.5, 16, 8.6) & (a.Y > 20); a.add(band, 0xec3c44, v=.42 + .5 * np.clip(1 - abs(a.X - 16) / 20, 0, 1)); a.mod(band & (abs(a.Y - 24.5 - ((a.X - 22) / 18) ** 2 * -5) < .8), .25)
    a.add(a.E(17, 31.5, 5.4, 5), WHITE, 4, amb=.5); a.add(a.E(17, 31.5, 3, 2.8), 0xe8343c, 3); a.add(a.E(34.5, 20.5, 4.4), 0xec3c44, 4)
@item
def orbe_vie(a):
    a.add(a.E(24, 24, 19), 0x8a1c58, 6); b = a.E(24, 24, 15.5); r = np.hypot(a.X - 20, a.Y - 19); a.add(b, 0xe03c96, v=1.02 - r / 24)
    for k in range(3):
        t = np.arctan2(a.Y - 24, a.X - 24) + np.hypot(a.X - 24, a.Y - 24) * .16 + k * 2.094; w = np.abs((t + math.pi) % (2 * math.pi) - math.pi); a.mod(b & (w < .22) & (np.hypot(a.X - 24, a.Y - 24) > 4), .22)
    a.add(a.E(24, 24, 4.2), 0xffb0de, 4, amb=.55); a.add(a.E(15.5, 14, 4, 2.4, -40), WHITE, v=.99, sep=False); stars(a, (43, 7, 3), (5, 40, 2))
@item
def ceinture_pro(a):
    for y, s in ((0, 0),): a.add(a.S((2, 20), (12, 17), (36, 17), (46, 20), (46, 30), (36, 33), (12, 33), (2, 30)), 0x4b4a5e, 6, amb=.3)
    a.mod(a.R(3, 20, 42, 1), .22); a.mod(a.R(3, 29.6, 42, 1), .16); a.add(a.R(13, 12, 22, 26, 4), GOLD, 3.5, spec=.5); a.add(a.R(18, 17, 12, 16, 2), 0x35344a, 2, amb=.25); a.add(a.R(22, 14, 4.4, 20, 2), 0xffd860, 2, spec=.4)
@item
def ceinture_force(a):
    a.add(a.S((2, 18), (12, 15), (36, 15), (46, 18), (46, 31), (36, 34), (12, 34), (2, 31)), 0xd8343a, 7, amb=.36)
    for y in (18.5, 29): a.add(a.R(3, y, 42, 2, 1), GOLD, 1.5, sep=False)
    a.add(a.E(24, 24.5, 13.5), GOLD, 4, spec=.5); a.add(a.E(24, 24.5, 9.6), 0xc22a34, 5, amb=.3)
    st = [(24 + math.sin(k * math.pi / 5) * (8 if k % 2 == 0 else 3.4), 24.6 - math.cos(k * math.pi / 5) * (8 if k % 2 == 0 else 3.4)) for k in range(10)]; a.add(a.P(*st), 0xffdc50, 3, amb=.5, spec=.3); stars(a, (42, 7, 3), (6, 8, 2))
def shell(a, col, col2, cx=24):
    a.add(a.S((cx, 5), (cx + 5, 14), (cx + 16, 24), (cx + 18, 34), (cx + 9, 37), (cx, 38), (cx - 9, 37), (cx - 18, 34), (cx - 16, 24), (cx - 5, 14)), col, 11, spec=.3)
    for k in (-2, -1, 0, 1, 2): a.mod(a.L([(cx, 7), (cx + k * 3.6, 20), (cx + k * 7, 37)], .8, 1.8), -.2); a.mod(a.L([(cx - 1.6, 9), (cx + k * 3.6 - 2, 21), (cx + k * 7 - 2.6, 35)], .6, 1), .14)
@item
def grelot_coque(a):
    shell(a, 0xf6a78e, 0); a.add(a.E(24, 6.5, 3.4), GOLD, 3, spec=.4); a.add(a.E(24, 40, 5), GOLD, 5, spec=.5); a.mod(a.R(20, 40, 8, 1.2), -.35)
@item
def coque_cristal(a):
    shell(a, 0x8fdcf4, 0); a.mod(a.P((24, 6), (14, 26), (18, 37), (24, 20)), .22); a.add(a.E(24, 6.5, 3.4), 0xeafaff, 3); a.add(a.P((24, 34), (29, 39), (24, 46), (19, 39)), 0x3fa8ea, 3, amb=.5); stars(a, (41, 9, 3), (7, 14, 2))
def fang(a, col, x=0):
    a.add(a.S((12, 13), (22, 9), (34, 11), (35, 20), (31, 32), (22, 44), (20, 44), (20, 32), (15, 23)), col, 8, spec=.3)
@item
def croc_rasoir(a):
    fang(a, 0xe6e8f0); a.add(a.S((10, 10), (22, 5), (36, 8), (37, 14), (24, 17), (12, 17)), 0xc8404c, 5); a.mod(a.L([(28, 18), (26, 30), (22, 41)], 1.4, .6), -.18); stars(a, (41, 24, 3))
def die(a, col, pip):
    T, Lf, Rt = [(24, 4), (42, 13), (24, 22), (6, 13)], [(6, 13), (24, 22), (24, 44), (6, 34)], [(24, 22), (42, 13), (42, 34), (24, 44)]
    a.add(a.P(*T), col, v=.88, sep=False); a.add(a.P(*Lf), col, v=.62, sep=False); a.add(a.P(*Rt), col, v=.38, sep=False)
    for e in ([(6, 13), (24, 22)], [(24, 22), (42, 13)], [(24, 22), (24, 43)]): a.mod(a.L(e, 1, smooth=False), .2)
    for x, y in ((24, 13), (15, 13), (33, 13), (24, 8.6), (24, 17.4)): a.add(a.E(x, y, 2.5, 1.4), pip, v=.35, sep=False)
    for u, v in ((.25, .25), (.75, .75), (.5, .5)): a.add(a.E(6 + 18 * u, 13 + 9 * u + 21 * v, 1.9, 2.6, 0), pip, v=.3, sep=False)
    for u, v in ((.28, .28), (.72, .72)): a.add(a.E(24 + 18 * u, 22 - 9 * u + 21 * v, 1.9, 2.6, 0), pip, v=.22, sep=False)
@item
def de_pipe(a): die(a, 0xc6cad8, 0x2c2c3c)
@item
def de_truque(a): die(a, 0xf4b41e, 0xc0252f); stars(a, (43, 6, 3), (6, 41, 2))
def crystal(a, tip, bl, br, col, m=.5, lean=0):
    tx, ty = tip; mx = bl[0] + (br[0] - bl[0]) * m; sh = ty + (bl[1] - ty) * .24; l, r = (bl[0] + lean, sh), (br[0] + lean, sh); mt = (mx + lean, sh + 2)
    a.add(a.P(tip, r, br, bl, l), col, v=.5); a.add(a.P(tip, l, bl, (mx, bl[1]), mt), col, v=.78, sep=False); a.add(a.P(tip, r, br, (mx, br[1]), mt), col, v=.36, sep=False); a.add(a.P(tip, l, mt), col, v=.95, sep=False)
@item
def evoluroc(a):
    crystal(a, (12, 17), (7, 40), (17, 41), 0x9a4fd6, lean=-1); crystal(a, (37, 14), (30, 41), (41, 40), 0x9a4fd6, lean=1); crystal(a, (24, 4), (16, 43), (32, 43), 0xb266e8)
    a.add(a.S((4, 40), (12, 37), (24, 40), (36, 37), (44, 40), (40, 45), (24, 46), (8, 45)), 0x6b5a7e, 4)
@item
def gilet_assaut(a):
    a.add(a.S((13, 6), (20, 9), (28, 9), (35, 6), (43, 14), (38, 21), (39, 42), (24, 44), (9, 42), (10, 21), (5, 14)), 0xb23238, 8, amb=.36)
    a.add(a.P((18, 5), (30, 5), (24, 17)), 0x3a2230, v=.2); a.add(a.L([(24, 15), (24, 44)], 1.6, smooth=False), 0x4a1822, v=.3)
    for y in (22, 30): a.add(a.R(12, y, 10, 6.4, 1.5), 0x8a5a34, 2.5); a.add(a.R(26, y, 10, 6.4, 1.5), 0x8a5a34, 2.5)
    a.add(a.R(9.6, 37, 28.8, 4, 1), 0x4a3a3a, 2); a.add(a.R(20.5, 35.8, 7, 6.4, 1.4), GOLD, 2, spec=.4); stars(a, (43, 5, 3))
def claws(a, col, base, tips, h=12):
    for (bx, by, tx, ty, w) in tips: a.add(a.S((bx - w, by), (bx - w * .7, (by * 1.2 + ty) / 2.2), (tx, ty), (bx + w * .9, (by + ty) / 2), (bx + w, by)), col, 3.4, amb=.42, spec=.35)
@item
def vive_griffe(a):
    claws(a, 0xe8e4d8, 0, [(12, 30, 5, 8, 3.8), (20, 29, 15, 3, 4), (29, 29, 28, 4, 4), (37, 31, 41, 10, 3.8)]); a.add(a.E(24, 34, 20, 8.6), GOLD, 5, spec=.4); a.add(a.E(24, 32, 14, 3.6), 0x8a5a12, v=.25); a.add(a.E(24, 38, 4.6, 3), 0x3fa9f0, 3, spec=.5)
@item
def griffe_eclair(a):
    claws(a, 0xffe45a, 0, [(12, 30, 5, 8, 3.8), (20, 29, 15, 3, 4), (29, 29, 28, 4, 4)]); a.add(a.P((36, 32), (34, 22), (39, 22), (36, 14), (46, 3), (42, 13), (46, 13), (40, 32)), 0x4cc3f7, 3, amb=.5); a.add(a.E(24, 34, 20, 8.6), 0xf09a1c, 5, spec=.4); a.add(a.E(24, 32, 14, 3.6), 0x7a3f10, v=.25); a.add(a.E(24, 38, 4.6, 3), 0xfff3a0, 3); stars(a, (5, 42, 2))
@item
def griffe_rasoir(a):
    claws(a, 0x7f5fd8, 0, [(10, 40, 5, 14, 4.4), (19, 39, 14, 5, 5), (29, 39, 28, 3, 5), (38, 40, 43, 12, 4.4)]); a.add(a.S((3, 38), (12, 35), (24, 37), (36, 35), (45, 38), (42, 45), (24, 46), (6, 45)), 0x3f3470, 4); stars(a, (44, 5, 2))
@item
def grosse_racine(a):
    c = 0x94673c
    for p, w in (([(24, 14), (20, 24), (10, 31), (5, 41)], 7), ([(26, 14), (30, 25), (39, 31), (43, 40)], 7), ([(24, 14), (23, 30), (17, 44)], 8), ([(26, 16), (28, 32), (33, 45)], 7)): a.add(a.L(p, w, 1.6), c, 3.4, amb=.38)
    a.add(a.S((16, 10), (24, 8), (33, 10), (32, 21), (25, 26), (18, 21)), c, 6); a.mod(a.L([(21, 13), (22, 22)], 1), -.2); a.mod(a.L([(28, 13), (27, 21)], 1), -.2)
    leaf(a, 24, 10, 15, -20); leaf(a, 24, 10, 15, 200); leaf(a, 24, 11, 9, -90, 0x57b548)
@item
def racine_ancestrale(a):
    c = 0xd69a22
    for p, w in (([(24, 16), (16, 24), (12, 34), (5, 41)], 7), ([(26, 16), (33, 25), (37, 34), (44, 40)], 7), ([(24, 14), (23, 30), (20, 45)], 8), ([(26, 16), (28, 30), (31, 44)], 6)): a.add(a.L(p, w, 1.6), c, 3.4, amb=.42, spec=.3)
    a.add(a.S((17, 12), (24, 10), (32, 12), (31, 22), (25, 27), (19, 22)), c, 6, spec=.3); a.add(a.E(24.5, 19, 3.4), 0x4fe0a0, 3, amb=.55, spec=.3)
    leaf(a, 24, 12, 17, -24, 0x2fae5c); leaf(a, 24, 12, 17, 204, 0x2fae5c); leaf(a, 24, 12, 11, -90, 0x6be07c); stars(a, (43, 21, 2), (5, 23, 2), (42, 4, 2))
def flask(a, liq, cap):
    a.add(a.S((15, 17), (31, 17), (37, 26), (36, 40), (27, 45), (16, 44), (9, 37), (10, 25)), liq, 11, spec=.5, sat=1.1); a.mod(a.S((13, 26), (17, 20), (19, 22), (16, 33)), .3)
    a.add(a.S((11, 31), (22, 34), (36, 30), (36, 38), (27, 43), (16, 42), (11, 38)) & a.on(-1), WHITE, 9, amb=.42); a.add(a.R(20, 33.5, 3.4, 8, 1), liq, 2, sep=False); a.add(a.R(17.7, 35.8, 8, 3.4, 1), liq, 2, sep=False)
    a.add(a.R(15, 10, 16, 8, 2.5), 0xaeb8c8, 4, spec=.4); a.add(a.S((14, 3), (31, 3), (43, 6), (43, 11), (32, 11), (15, 11)), cap, 3.5, spec=.4); a.add(a.R(42, 5.5, 3, 4.6, 1), 0x4a4e60, 1.5)
@item
def potion(a): flask(a, 0x9a4fd0, 0xc9d2e2)
@item
def super_potion(a): flask(a, 0xf08a1e, 0xc9d2e2)
@item
def hyper_potion(a): flask(a, 0xe8307e, 0xffd24a); stars(a, (6, 10, 3))
@item
def lait_meumeu(a):
    a.add(a.S((16, 14), (32, 14), (36, 20), (36, 42), (31, 45), (17, 45), (12, 42), (12, 20)), 0xe9ecf6, 9, amb=.45, spec=.2); a.add(a.R(15, 4, 18, 9, 2.5), 0x3f83e4, 4, spec=.4)
    for x in (18, 22, 26, 30): a.mod(a.R(x, 5, .9, 7), -.2)
    a.add(a.R(12, 23, 24, 14, 0), 0x4f97ee, v=.42 + .5 * np.clip(1 - abs(a.X - 18) / 20, 0, 1)); a.add(a.E(24, 30, 6.4, 5.6), WHITE, 5, amb=.5); a.add(a.E(24, 32, 3.6, 2.4), 0xf59ab0, 2, sep=False); a.add(a.E(20.6, 27.6, 1.4), DARK, v=.3, sep=False); a.add(a.E(27.4, 27.6, 1.4), DARK, v=.3, sep=False); stars(a, (42, 8, 3))
@item
def lentilscope(a):
    a.add(a.L([(31, 31), (43, 43)], 6.5, 8, smooth=False), 0x7a4c30, 4, spec=.3); a.add(a.E(20, 20, 17), 0xd8383e, 4, spec=.4); g = a.E(20, 20, 12.4); a.add(g, 0x5ec4f2, v=.95 - np.hypot(a.X - 14, a.Y - 13) / 30)
    a.add(g & ((abs(a.X - 20) < .9) | (abs(a.Y - 20) < .9)) & (np.hypot(a.X - 20, a.Y - 20) > 3.4), 0x17456e, v=.3, sep=False); a.add(a.E(20, 20, 1.6), 0xe8343c, v=.7, sep=False); a.add(a.E(14.5, 13.5, 3.8, 2, -42), WHITE, v=.99, sep=False)
@item
def oeil_percant(a):
    a.add(a.S((2, 25), (12, 13), (24, 9), (36, 13), (46, 25), (36, 36), (24, 40), (12, 36)), 0xeef0f6, 9, amb=.5); a.add(a.E(24, 24.5, 12.6), 0xf08a14, 6, spec=.2)
    for k in range(16): t = k * math.pi / 8; a.mod(a.L([(24 + 5 * math.cos(t), 24.5 + 5 * math.sin(t)), (24 + 11 * math.cos(t), 24.5 + 11 * math.sin(t))], .9, smooth=False), .16)
    a.add(a.S((24, 14), (27.6, 24), (24, 35), (20.4, 24)), 0x20182a, v=.15); a.add(a.E(19, 18.6, 2.6), WHITE, v=.99, sep=False); a.add(a.S((1, 23), (12, 9), (24, 4.6), (36, 9), (47, 23), (36, 14.4), (24, 11), (12, 14.4)), 0xc85a16, 3); stars(a, (43, 5, 3), (6, 41, 2))
def specs(a, lens, frame):
    for x in (13.5, 34.5): a.add(a.E(x, 27, 12), frame, 3, spec=.4); a.add(a.E(x, 27, 8.8), lens, v=1 - np.hypot(a.X - x + 4, a.Y - 22) / 19); a.add(a.P((x - 6, 31), (x + 2, 20), (x + 4.6, 20), (x - 3, 33)), WHITE, v=.95, sep=False, alpha=255)
    a.add(a.L([(21, 23), (24, 20), (27, 23)], 3.2), frame, 2); a.add(a.L([(3, 22), (4, 13), (10, 10)], 3, 2.4), frame, 2); a.add(a.L([(45, 22), (44, 13), (38, 10)], 3, 2.4), frame, 2)
@item
def lunettes_choix(a): specs(a, 0x54b6f0, 0x4a4c64)
@item
def lunettes_filtre(a):
    a.add(a.L([(3, 21), (5, 11), (13, 8)], 3.4, 2.4), 0x39324f, 2); a.add(a.L([(45, 21), (43, 11), (35, 8)], 3.4, 2.4), 0x39324f, 2)
    m = a.S((2, 18), (12, 15), (24, 16), (36, 15), (46, 18), (45, 31), (35, 36), (27, 31), (24, 28), (21, 31), (13, 36), (3, 31)); a.add(m, 0x39324f, 3); q = nd.binary_erosion(m, iterations=18); a.add(q, 0xe84ad6, v=.98 - (a.Y - 17) / 26 - abs(a.X - 14) / 90); a.add(q & (((a.X - a.Y * -.7) % 20) < 3.4), 0xffd0fa, v=.85, sep=False); stars(a, (42, 6, 3))
@item
def mouchoir_choix(a):
    a.add(a.S((13, 8), (6, 3), (10, 12)), 0x2f7ad8, 2); a.add(a.S((35, 8), (43, 3), (38, 12)), 0x2f7ad8, 2); m = a.S((5, 11), (15, 8), (24, 9), (33, 8), (43, 11), (36, 24), (25, 44), (23, 44), (12, 24)); a.add(m, 0x3a8cee, 7, amb=.4)
    for p in ([(9, 14), (18, 24), (24, 41)], [(39, 14), (31, 24), (24.6, 41)], [(20, 11), (23, 24), (24, 38)]): a.mod(a.L(p, 1.6, .8), -.18)
    a.mod(m & (abs(a.Y - 14 - ((a.X - 24) / 19) ** 2 * -2) < 1), .28); a.add(a.E(24, 21, 4.4), WHITE, 4, amb=.5); a.add(a.E(24, 21, 2.3), 0x2f7ad8, 2)
@item
def plume_vent(a):
    a.add(a.S((8, 42), (12, 28), (24, 13), (41, 4), (42, 14), (36, 27), (24, 36), (14, 39)), 0x46d6cc, 8, spec=.2)
    for t in (.2, .4, .6, .8): x, y = 12 + 26 * t, 38 - 30 * t; a.mod(a.L([(x, y), (x - 6, y - 5)], 1, .8, smooth=False), -.2); a.mod(a.L([(x + 1, y), (x + 5, y + 4)], 1, .8, smooth=False), -.2)
    a.add(a.L([(4, 46), (14, 36), (27, 20), (38, 8)], 2.6, 1), 0xf4fbff, 1.4, amb=.6); 
    for p in ([(3, 12), (13, 10)], [(2, 20), (9, 19)], [(33, 39), (44, 36)]): a.add(a.L(p, 1.6, .8, smooth=False), 0xcff8f4, v=.7, noline=True)
    stars(a, (41, 27, 2))
def egg(a, col, k=0): a.add(a.S((24, 4), (33, 11), (39, 25), (37, 37), (24, 45), (11, 37), (9, 25), (15, 11)), col, 15, spec=.25, amb=.4)
@item
def oeuf_chance(a):
    egg(a, 0xf4ecdc); b = a.on()
    for x, y, r in ((17, 20, 3.6), (31, 17, 3), (26, 29, 4.2), (14, 33, 3), (34, 32, 3.2), (22, 39.5, 2.6)): a.add(a.E(x, y, r, r * .85) & b, 0xf07a86, 3, amb=.45, sep=False)
@item
def oeuf_royal(a):
    egg(a, 0xffc93a); b = a.on(); a.add(b & (abs(a.Y - 29 + ((a.X - 24) / 15) ** 2 * 3) < 3.2), 0xd8343e, v=a_dome(a, 24, 26, 18)); a.add(a.E(24, 29, 3.6), 0x54c8f8, 3, spec=.5)
    a.add(a.P((13, 14), (11, 2), (18, 7), (24, 0.5), (30, 7), (37, 2), (35, 14)), 0xffe05a, 3, amb=.5, spec=.4); a.add(a.R(13, 12, 22, 3.6, 1.5), 0xf0a81c, 2); a.add(a.E(24, 7, 1.8), 0xe8343c, 2); stars(a, (43, 18, 3), (4, 34, 2))
@item
def pepite(a):
    a.add(a.S((10, 14), (22, 7), (36, 10), (44, 22), (41, 35), (28, 42), (12, 39), (4, 27)), 0xf6b71a, 10, spec=.6)
    a.mod(a.P((14, 15), (24, 10), (33, 14), (24, 20)), .22); a.mod(a.P((24, 20), (33, 14), (39, 25), (30, 31)), -.06); a.mod(a.P((14, 15), (24, 20), (20, 32), (9, 26)), .1); a.mod(a.P((24, 20), (30, 31), (20, 32)), .16); a.mod(a.P((20, 32), (30, 31), (27, 40), (14, 37)), -.14); stars(a, (42, 6, 4), (5, 7, 2))
@item
def piece_rune(a):
    a.add(a.S((13, 2), (18, 2), (27, 15), (22, 17)), 0xd8343e, 2.5); a.add(a.S((35, 2), (30, 2), (21, 15), (26, 17)), 0xb8242e, 2.5); a.add(a.E(24, 29, 16), GOLD, 4, spec=.5); a.add(a.E(24, 29, 11.6), 0xe39a12, 5, amb=.3)
    a.add(a.P((24, 19.5), (26.4, 26.4), (33.4, 29), (26.4, 31.6), (24, 38.5), (21.6, 31.6), (14.6, 29), (21.6, 26.4)), 0xffe070, 3, amb=.5, spec=.3)
@item
def poudre_claire(a):
    a.add(a.S((18, 17), (30, 17), (40, 29), (38, 41), (28, 45), (20, 45), (10, 41), (8, 29)), 0xbfb1c8, 12, spec=.2); a.mod(a.L([(20, 19), (15, 28), (15, 38)], 1.2), -.14); a.mod(a.L([(29, 19), (32, 29), (31, 40)], 1.2), -.14)
    a.add(a.R(16, 13.6, 16, 4.4, 2), 0xd8a040, 2, spec=.4); a.add(a.S((15, 6), (20, 9), (24, 5), (28, 9), (33, 6), (31, 14), (17, 14)), 0xcfc2d8, 4); a.spark(39, 12, 2); a.spark(9, 11, 2); a.spark(24, 30, 3, 0xffffff, 0xfdf0b0)
@item
def brume_mystique(a):
    a.add(a.E(24, 22, 17.5), 0x7f56d6, v=1 - np.hypot(a.X - 17, a.Y - 14) / 32); b = a.on()
    for p, w in (([(8, 26), (17, 20), (26, 25), (38, 17)], 5), ([(11, 33), (20, 28), (30, 32), (38, 26)], 4)): a.add(a.L(p, w, 1.6) & b, 0xd9c6ff, 3, amb=.5, sep=False)
    a.add(a.E(16, 12.5, 4, 2.4, -38), WHITE, v=.99, sep=False); a.add(a.S((13, 38), (24, 40), (35, 38), (39, 45), (9, 45)), GOLD, 3, spec=.4); stars(a, (43, 7, 3), (5, 8, 2))
@item
def roche_lumiere(a):
    crystal(a, (17, 12), (12, 36), (21, 37), 0xffe04c, lean=-1); crystal(a, (34, 17), (29, 37), (38, 36), 0xffe04c, lean=1); crystal(a, (26, 4), (20, 38), (31, 38), 0xfff07a)
    a.add(a.S((3, 38), (10, 31), (18, 35), (26, 33), (36, 32), (45, 38), (42, 45), (24, 46), (6, 45)), 0x80808e, 5); a.mod(a.L([(14, 38), (18, 42)], 1, smooth=False), -.2); a.mod(a.L([(33, 36), (30, 42)], 1, smooth=False), -.2)
@item
def prisme_lumiere(a):
    for k, c in enumerate((0xf0444c, 0xf9a02a, 0xf7e04a, 0x4cc85a, 0x42a5f0, 0x9a5ae6)): a.add(a.P((27, 24 + k * 1.2), (27, 25.4 + k * 1.2), (47, 31.6 + k * 2.6), (47, 29 + k * 2.6)), c, v=.65, sep=False)
    a.add(a.L([(1, 21), (15, 25)], 2, smooth=False), 0xffffff, v=.99, noline=True); a.add(a.P((21, 4), (37, 40), (5, 40)), 0xb4e4f2, v=.62); a.add(a.P((21, 4), (25, 28), (5, 40)), 0xd8f6ff, v=.86, sep=False); a.add(a.P((5, 40), (25, 28), (37, 40)), 0x8cc8e0, v=.42, sep=False); a.mod(a.L([(20, 9), (9, 36)], 1.4, smooth=False), .2); stars(a, (8, 9, 3))
@item
def restes(a):
    a.add(a.L([(24, 10), (25, 5), (29, 2)], 2.8, 2), 0x6e4a26, 1.4); leaf(a, 25, 6, 11, 12)
    a.add(a.S((24, 11), (34, 7), (42, 14), (38, 20), (31, 21), (30, 28), (32, 34), (39, 36), (36, 43), (24, 45), (12, 43), (9, 36), (16, 34), (18, 28), (17, 21), (10, 20), (6, 14), (14, 7)), 0xfbf0c0, 7, amb=.45)
    top = a.S((24, 11), (34, 7), (42, 14), (39, 20), (31, 18.6), (24, 20), (17, 18.6), (9, 20), (6, 14), (14, 7)); a.add(top, 0xe2333c, 6, spec=.4); a.add(a.S((9, 36), (17, 37.5), (24, 36.5), (31, 37.5), (39, 36), (36, 43), (24, 45), (12, 43)), 0xe2333c, 5, spec=.3)
    a.add(a.S((22.4, 24), (24, 26), (22.4, 29.6), (20.6, 27)), 0x5a3418, 2); a.add(a.S((26, 28), (27.8, 30), (26.4, 33.4), (24.6, 31)), 0x5a3418, 2)
def clover(a, n, col):
    a.add(a.L([(24, 24), (25, 35), (30, 45)], 3.4, 2.6), 0x2f7a34, 2)
    for k in range(n):
        an = -90 + k * 360 / n + (45 if n == 4 else 0); t = math.radians(an); f = lambda u, v: (24 + math.cos(t) * u - math.sin(t) * v, (21 if n == 4 else 22) + math.sin(t) * u + math.cos(t) * v)
        a.add(a.S(f(1, 0), f(7, -7.4), f(14, -8), f(17.5, -3.6), f(15.4, 0), f(17.5, 3.6), f(14, 8), f(7, 7.4)), col, 5, spec=.2); a.mod(a.L([f(2, 0), f(13.6, 0)], 1.4, .8, smooth=False), .2)
@item
def trefle(a): clover(a, 3, 0x43a83f)
@item
def trefle_quatre(a): clover(a, 4, 0x2fae4e); a.add(a.E(24, 21, 3), GOLD, 3, spec=.5); stars(a, (43, 5, 3), (5, 42, 2))
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); only = sys.argv[2:]
    from multiprocessing import Pool
    def go(n): a = Art(48); I[n](a); a.render().save(f'{out}/{n}.png')
    with Pool(4) as p: p.map(go, only or list(I))
    print(len(I))
