"""Éléments de décor des terrains de Johto, Hoenn, Sinnoh, Unys et des arènes. Même lumière et même règle que props.py : pied au centre bas."""
from props import *
import os, sys
def fils(a, L, c, w0=2., w1=.8, amb=.5): [a.add(a.L(p, w0, w1), c, 1, amb=amb) for p in L]
def cyl(a, cx, r, lo=.4, hi=.5): return lo + hi * np.clip(1 - abs(a.X - cx + r * .4) / (r * 1.5), 0, 1)
# ---- forêts et prés
@prop(24, 20)
def champi(a, g, v, c=0xe0483c):
    for x, y, r in ((8, 18.6, 6.4), (17.4, 19, 4.4)): a.add(a.L([(x, y), (x, y - r)], r * .6, r * .5, smooth=False), 0xf4e8d0, 2, amb=.5); a.add(a.S((x - r, y - r * .9), (x - r * .7, y - r * 1.8), (x, y - r * 2.3), (x + r * .7, y - r * 1.8), (x + r, y - r * .9), (x, y - r * .65)), c, 4, amb=.4); [a.add(a.E(x + q * r, y - r * z, r * .17), 0xfff8f0, v=.9, sep=False) for q, z in ((-.45, 1.3), (.1, 1.8), (.45, 1.2))]
@prop(30, 22)
def souche(a, g, v, c=0x8a5c38): a.add(a.S((3, 20), (7, 15), (7, 8), (23, 8), (23, 15), (27, 20), (15, 21)), c, 5); a.add(a.E(15, 7.6, 8.4, 4.4), 0xd8a870, v=.72); a.add(a.E(15, 7.6, 5, 2.5), 0xb88450, v=.6, sep=False); a.add(a.E(15, 7.6, 2, 1), 0xd8a870, v=.7, sep=False)
@prop(46, 18)
def tronc(a, g, v, c=0x7e5636): a.add(a.L([(7, 11), (38, 11)], 11, smooth=False), c, 5.4, amb=.34); [a.mod(a.R(x, y, 7, .9), -.2) for x, y in ((14, 8), (24, 12), (17, 14), (28, 6))]; a.add(a.E(39, 11, 4, 5.4), 0xd8a870, v=.7); a.add(a.E(39, 11, 1.9, 2.8), 0xb07c4c, v=.6, sep=False); a.add(a.E(18, 6.4, 7, 2.2), 0x5aa048, 2, amb=.45)
@prop(38, 48)
def chene(a, g, v, c=0x3f8a3c): a.add(a.S((12, 47), (15, 36), (14, 26), (24, 26), (23, 36), (26, 47), (19, 45)), 0x6e4a30, 4); foliage(a, [(9, 22, 8.4), (29, 22, 8.4), (19, 25, 8.4), (13, 12, 8.6), (25.5, 11.5, 8.4), (19, 8.4, 7.6)], c)
@prop(16, 30)
def tournesol(a, g, v): a.add(a.L([(8, 29), (8, 12)], 1.8, smooth=False), 0x4a9a3a, 1); a.add(a.E(4.4, 21, 3, 1.6, 25) | a.E(11.6, 18, 3, 1.6, -25), 0x55aa42, 1.6); [a.add(a.E(8 + 4.6 * math.cos(t), 8 + 4.6 * math.sin(t), 2.4), 0xffcc2e, 2, amb=.5, sep=False) for t in np.linspace(0, 6.28, 9)[:-1]]; a.add(a.E(8, 8, 3.6), 0x7a4a22, 3)
@prop(18, 26)
def bidon(a, g, v): a.add(a.R(2.6, 9, 12.8, 16, 2.4), 0xb8c4d4, v=cyl(a, 9, 6.4)); a.add(a.R(5, 3.4, 8, 7, 1.4), 0xb8c4d4, v=cyl(a, 9, 4)); a.add(a.R(4, 1.4, 10, 3.2, 1.2), 0xd8e0ea, 1.4); a.add(a.R(2.6, 14, 12.8, 3.4), 0x4a88d0, v=cyl(a, 9, 6.4), sep=False)
@prop(36, 26)
def foin(a, g, v, c=0xe2b848): a.add(a.R(2, 5, 32, 20, 8), c, 8, amb=.34); [a.mod(a.L([(x, y), (x + 5, y + d)], .9, smooth=False), -.17) for x, y, d in ((8, 11, 1), (16, 9, -1), (24, 12, 1), (12, 17, 1), (21, 18, -1), (27, 19, 1))]; a.add(a.R(11, 5, 1.8, 20) | a.R(23.4, 5, 1.8, 20), 0xb04a38, v=.55, sep=False)
@prop(48, 24)
def barriere(a, g, v, c=0xb07c4c): [a.add(a.R(0, y, 48, 3.4, 1), c, 1.4) for y in (7, 14)]; [a.add(a.R(x, 2, 4.4, 21, 1.4), 0xc48e5a, 1.8) for x in (3, 15, 28.6, 40.4)]
@prop(24, 26)
def ruche(a, g, v): a.add(a.R(4, 19, 16, 6, 1), 0x8a5c38, 1.6); [a.add(a.E(12, y, r, 3.2), 0xf0b438, 3, amb=.42) for y, r in ((17, 8.6), (13, 8), (9, 6.6), (5.4, 4.6))]; a.add(a.E(12, 14.6, 2.2), 0x4a2c14, v=.25)
@prop(34, 78)
def eolienne(a, g, v):
    a.add(a.P((14.6, 77), (16, 24), (18.4, 24), (20, 77)), 0xf0f4fa, v=cyl(a, 17, 3)); q = 17 * v + 12
    for i in range(3): t = math.radians(q + 120 * i); d = (math.cos(t), math.sin(t)); n = (-d[1], d[0]); a.add(a.P((17.2 + n[0], 22 + n[1]), (17.2 + d[0] * 6 + n[0] * 2.4, 22 + d[1] * 6 + n[1] * 2.4), (17.2 + d[0] * 20, 22 + d[1] * 20), (17.2 - n[0], 22 - n[1])), 0xf8faff, v=.82 - .1 * i); a.add(a.P((17.2 + d[0] * 16 + n[0], 22 + d[1] * 16 + n[1]), (17.2 + d[0] * 20, 22 + d[1] * 20), (17.2 + d[0] * 16 - n[0], 22 + d[1] * 16 - n[1])), 0xe8504a, v=.66, sep=False)
    a.add(a.E(17.2, 22, 2.8), 0xc0c8d8, 2.6, amb=.5)
@prop(22, 32)
def roseau(a, g, v, c=0x6a9a4a): fils(a, [[(11 + q, 31), (11 + q * 1.3, 18), (11 + q * 2.1, 6 + abs(q))] for q in (-3.4, -1.4, 1, 3.4)], c, 2); [a.add(a.E(x, y, 1.7, 4), 0x7a4a2c, 1.7, amb=.45) for x, y in ((8, 7), (14.6, 5))]
@prop(56, 24)
def ponton(a, g, v, c=0xa87a4c): [a.add(a.R(x, 10, 4, 13, 1), 0x6e4a30, 1.8) for x in (6, 46)]; a.add(a.R(1, 4, 54, 12, 1), c, v=.62); [a.mod(a.R(x, 4, 1, 12), -.3) for x in range(8, 54, 7)]; a.mod(a.R(1, 13, 54, 3), -.2); a.mod(a.R(1, 4, 54, 1.4), .22)
# ---- eau et profondeurs
@prop(64, 36)
def tourbillon(a, g, v, c=0xbfe8ff, d=0x2a68a8):
    a.add(a.E(32, 18, 30, 15.6), d, v=.62, noline=True); a.add(a.E(32, 18, 9, 4.6), d, v=.36, sep=False, noline=True)
    for o in (0, 2.1, 4.2): a.add(a.L([(32 + (6 + 5.4 * t) * math.cos(o + t * .95), 18 + (3.1 + 2.8 * t) * math.sin(o + t * .95)) for t in np.linspace(0, 4, 11)], 1.4, 2.6), c, v=.74, sep=False, noline=True)
@prop(34, 40)
def recif(a, g, v, c=0x66788a): a.add(a.E(17, 34, 16, 5), 0xd8f2ff, v=.8, noline=True); a.add(a.P((4, 35), (7, 22), (12, 18), (15, 4), (20, 9), (23, 20), (28, 24), (30, 35), (17, 37)), c, 6); a.add(a.P((15, 4), (12, 18), (7, 22), (5, 32), (13, 28), (17, 14)), c, v=.86, sep=False); a.add(a.P((23, 20), (28, 24), (30, 35), (22, 36)), c, v=.36, sep=False)
@prop(30, 38)
def algues(a, g, v, c=0x3aa06a): fils(a, [[(15 + q, 37), (15 + q * 1.4 - 2.4, 27), (15 + q * 1.7 + 2.4, 17), (15 + q * 2.1 - 1, h)] for q, h in ((-4.6, 12), (-1.6, 4), (1.8, 8), (4.8, 15))], c, 4, 1.8)
@prop(34, 30)
def corail(a, g, v, c=None): c = c or (0xf0708c, 0xf0944a, 0xb478ec)[v % 3]; [a.add(a.L(p, w, w * .7), c, w * .5, amb=.42) for p, w in (([(17, 29), (17, 20), (16, 12), (17, 5)], 5), ([(17, 22), (10, 16), (8, 8)], 4), ([(17, 24), (24, 18), (27, 9)], 4), ([(9, 15), (4, 12)], 3), ([(25, 17), (30, 16)], 3), ([(17, 12), (21, 8)], 3))]; [a.add(a.E(x, y, 1), 0xfff0f4, v=.9, sep=False) for x, y in ((17, 5), (8, 8), (27, 9))]
@prop(28, 18)
def coquillage(a, g, v): a.add(a.S((2, 9), (6, 3), (12, 3), (16, 9), (11, 15), (7, 15)), 0xf6d8c8, 4, amb=.45); [a.mod(a.L([(9, 14), (x, 4.4)], .9, smooth=False), -.18) for x in (5, 9, 13)]; p = [(22 + r * math.sin(t), 11 - r * math.cos(t)) for i in range(10) for t, r in ((i * .6283, (5.6, 2.5)[i % 2]),)]; a.add(a.P(*p), 0xf0904a, 2.4, amb=.46)
@prop(58, 30)
def epave(a, g, v): a.add(a.S((3, 8), (20, 12), (42, 12), (55, 5), (48, 24), (32, 28), (12, 26)), 0x7a5638, 7, amb=.32); [a.mod(a.L([(6, y), (52, y - 1)], .9, smooth=False), -.22) for y in (15, 20)]; a.add(a.S((22, 16), (30, 15), (32, 22), (24, 23)), 0x1c2436, v=.2); a.add(a.L([(38, 13), (41, 1)], 3, 2, smooth=False), 0x6a4a30, 1.5)
@prop(22, 30)
def bouee(a, g, v): a.add(a.E(11, 26, 10, 3.4), 0xd8f2ff, v=.8, noline=True); a.add(a.P((4, 26), (8, 8), (14, 8), (18, 26)), 0xe8483c, v=cyl(a, 11, 6)); a.add(a.P((5.6, 19), (6.8, 14), (15.2, 14), (16.4, 19)), 0xf8f8fc, v=cyl(a, 11, 6), sep=False); a.add(a.E(11, 5.4, 3), 0xffe27a, 3, amb=.6)
@prop(60, 28)
def nenuphars(a, g, v): 
    for x, y, r in ((15, 14, 13), (42, 18, 10), (49, 7, 6.6)): a.add(a.E(x, y, r, r * .6), 0x6a9a58, 4, amb=.42); a.mod(a.P((x, y), (x + r, y - r * .34), (x + r, y + r * .2)), -.4)
    a.add(a.E(14, 11, 3.6, 3), 0xff9ac8, 2.6, amb=.55); a.add(a.E(14, 10.4, 1.4), 0xffe27a, v=.9, sep=False)
# ---- neige, glace, montagne
@prop(48, 22)
def congere(a, g, v, c=0xf0f6ff): a.add(a.S((2, 20), (8, 12), (18, 5), (30, 8), (38, 12), (46, 20), (24, 21)), c, 9, amb=.42)
@prop(28, 36)
def neigeux(a, g, v): a.add(a.E(14, 27, 9.4, 8.4), 0xf4f8ff, 8, amb=.42); a.add(a.E(14, 13.6, 7.2), 0xf4f8ff, 7, amb=.42); a.add(a.P((7, 19), (21, 19), (20, 22.4), (18, 22.4), (19, 28), (15.6, 28), (15, 22.4), (8, 22.4)), 0xe04048, v=.62); [a.add(a.E(x, 12, 1.1), 0x24283c, v=.2, sep=False) for x in (11, 16.4)]; a.add(a.P((13.4, 14), (20, 15.6), (13.4, 16.4)), 0xf08a2c, v=.7); a.add(a.R(7, 5.6, 14, 2.2, 1) | a.R(9.4, 0, 9.2, 6.4, 1), 0x3a4460, 2)
@prop(54, 24)
def trouglace(a, g, v, c=0x2f6ea8): a.add(a.S((2, 12), (14, 3), (36, 2), (52, 11), (42, 21), (18, 22)), 0xe4f4ff, 3, amb=.5); a.add(a.S((8, 12), (17, 6.6), (35, 6), (46, 12), (38, 18), (20, 18.6)), c, v=.6); a.add(a.E(24, 10.6, 9, 2), c, v=.86, sep=False)
@prop(46, 48)
def pics(a, g, v, c=0x9adcf8):
    for tx, ty, x0, x1, y in ((10, 20, 2, 17, 44), (36, 16, 29, 44, 45), (22, 2, 12, 33, 47)): m = (x0 + x1) / 2; a.add(a.P((tx, ty), (x1, y - 3), (m + 2, y), (x0, y - 3)), c, v=.44); a.add(a.P((tx, ty), (m + 1, y), (x0, y - 3)), c, v=.84, sep=False); a.add(a.P((tx, ty), (m - 2, y - 12), (x0, y - 3)), c, v=.97, sep=False)
@prop(48, 28)
def bloc(a, g, v, c=0xa8b0bc): a.add(a.S((3, 24), (6, 11), (18, 4), (34, 6), (45, 16), (45, 25), (24, 27)), c, 7); a.add(a.P((8, 11), (18, 5), (33, 7), (25, 14), (14, 15)), c, v=.92, sep=False); a.add(a.P((33, 7), (44, 16), (44, 25), (32, 26), (26, 14)), c, v=.4, sep=False)
@prop(24, 40)
def stalag(a, g, v, c=0x5a5470): a.add(a.P((2, 38), (6, 24), (8, 26), (12, 2), (17, 22), (19, 18), (22, 38), (12, 39.4)), c, 6); a.add(a.P((12, 2), (8, 26), (6, 24), (3, 37), (11, 37)), c, v=.8, sep=False)
@prop(44, 24)
def meteorite(a, g, v, c=0x4e4660, l=0xc07cff): a.add(a.E(22, 13, 20, 10), c, 8); [a.add(a.E(x, y, r, r * .6), c, v=.3, sep=False) for x, y, r in ((14, 10, 4), (28, 8, 3), (31, 16, 4))]; a.add(a.L([(5, 14), (13, 16), (20, 12), (28, 13), (38, 9)], 1.8), l, v=.8, sep=False)
@prop(52, 28)
def bassin(a, g, v, c=0x4aa8e0, b=0x6a7088): a.add(a.E(26, 14, 25, 13), b, 3); a.add(a.E(26, 14, 21.6, 10.4), c, v=.58, sep=False); a.add(a.E(23, 11.6, 14, 5), c, v=.76, sep=False); a.add(a.E(19, 9.6, 5, 1.6), c, v=.95, sep=False)
@prop(36, 26)
def soufre(a, g, v, c=0xe8c83c): [a.add(a.P((x, y), (x + w, y + 6), (x + w - 1, 24), (x - w + 1, 24), (x - w, y + 6)), c, v=.5).add(a.P((x, y), (x, 24), (x - w + 1, 24), (x - w, y + 6)), c, v=.88, sep=False) for x, y, w in ((8, 12, 4), (28, 10, 4.4), (14, 5, 4.6), (22, 2, 5))]
@prop(38, 46)
def fumerolle(a, g, v, c=0x6a6066): a.add(a.S((2, 44), (10, 34), (15, 29), (24, 29), (29, 34), (36, 44)), c, 5); a.add(a.E(19.4, 30, 5.4, 2.4), 0xe8a838, v=.7); [a.add(a.E(x, y, r), 0xeceef4, r * .8, amb=.45, sep=False, noline=True) for x, y, r in ((20, 23, 5), (15.6, 16, 5.6), (22, 9, 5), (18, 4.4, 3.4))]
# ---- déserts
@prop(26, 24)
def boule(a, g, v, c=0x4a9e52): a.add(a.E(13, 14, 10.4, 9.4), c, 9, amb=.32); [a.mod(a.L([(x, 6), (13 + (x - 13) * 1.7, 14), (x, 22.4)], 1), -.2) for x in (8.6, 13, 17.4)]; a.add(a.E(13, 4.6, 3, 2.2), 0xffb0c4, 2, amb=.5)
@prop(40, 26)
def oss(a, g, v): a.add(a.S((4, 12), (10, 5), (20, 5), (25, 12), (20, 19), (18, 23), (11, 23), (9, 18)), 0xf0e6d0, 6, amb=.45); [a.add(a.E(x, 13, 2.8, 3.2), 0x4a3828, v=.2, sep=False) for x in (10.4, 18.6)]; a.add(a.P((13, 18), (14.6, 15.4), (16.2, 18)), 0x4a3828, v=.2, sep=False); [a.add(a.L([(27 + i * 4, 23), (28 + i * 4, 15), (33 + i * 2.4, 11)], 1.8, 1), 0xf0e6d0, 1, amb=.5) for i in range(3)]
@prop(46, 30)
def dunette(a, g, v, c=0xe8bc74): a.add(a.S((1, 28), (12, 15), (26, 6), (34, 13), (45, 28)), c, v=.86, noline=True); a.add(a.S((26, 6), (34, 13), (45, 28), (24, 28), (30, 17)), c, v=.44, sep=False, noline=True)
@prop(34, 40)
def ruinemur(a, g, v, c=0xd0b080): 
    a.add(a.P((2, 38), (2, 10), (9, 6), (16, 13), (22, 10), (26, 20), (32, 22), (32, 38)), c, v=.7); M = a.on(-1); [a.mod(M & a.R(0, y, 34, 1), -.22) for y in (14, 21, 28, 34)]; [a.mod(M & a.R(x, y, 1, 7), -.2) for x, y in ((10, 14), (22, 14), (15, 21), (27, 21), (8, 28), (20, 28))]; a.mod(M & (a.X > 24), -.12)
@prop(26, 34)
def stele(a, g, v, c=0xc8b088, l=0x4a3828): 
    a.add(a.R(4, 3, 18, 28, 2), c, 3); a.add(a.R(2, 29, 22, 4.4, 1), c, 1.8); [a.add(m, l, v=.35, sep=False) for m in ((a.E(13, 11, 4.4) & ~a.E(13, 11, 2.8), a.E(13, 11, 1.4), a.R(8, 19, 10, 1.6), a.R(8, 23, 6, 1.6), a.R(16, 23, 2, 1.6)) if v % 2 else (a.P((13, 6), (18, 14), (8, 14)) & ~a.P((13, 9), (15.6, 12.8), (10.4, 12.8)), a.R(8, 18, 4, 4), a.R(14, 18, 4, 1.6), a.R(14, 21, 4, 1.6), a.R(8, 25, 10, 1.6)))]
@prop(44, 18)
def colcouche(a, g, v, c=0xe0d2b0): a.add(a.L([(7, 10), (34, 10)], 11, smooth=False), c, 5, amb=.36); [a.mod(a.R(8, y, 26, .9), -.17) for y in (7, 10, 13)]; a.add(a.R(33, 2, 6, 16, 1.4), c, 2.4); a.add(a.R(38, 4, 4, 12, 1), c, 1.8)
# ---- villes et machines
@prop(36, 40)
def serveur(a, g, v, l=0x4ae8f0): 
    a.add(a.R(3, 4, 30, 34, 2), 0x46506c, 2.4); a.mod(a.R(26, 4, 7, 34), -.14)
    for i, y in enumerate((8, 15, 22, 29)): a.add(a.R(6, y, 20, 5, 1), 0x1c2438, v=.34, sep=False); a.add(a.R(8, y + 1.6, 3 + (i * 5 + v * 3) % 9, 1.8), l, v=.78, sep=False); a.add(a.E(23, y + 2.5, 1.2), (0xff5a6a, 0x6aff9a, 0xffd84a, 0xf070f0)[(i + v) % 4], v=.8, sep=False)
@prop(34, 26)
def cable(a, g, v): a.add(a.E(15, 14, 13, 9), 0x3c4256, 4); a.add(a.E(15, 13, 8, 5), 0xc89858, v=.6); a.add(a.E(15, 13, 3.4, 2), 0x2a2e40, v=.3, sep=False); a.add(a.L([(25, 19), (30, 21), (33, 19)], 2), 0x4ad8e8, v=.7)
@prop(20, 48)
def reverbere(a, g, v, c=0x4c566e, l=0xfff0a0): a.add(a.R(4, 8, 2.8, 38), c, 1.4); a.add(a.R(1, 43, 9, 4, 1), c, 1.6); a.add(a.L([(5.4, 9), (8, 4), (15, 4)], 2.4), c, 1.2); a.add(a.R(11, 4, 8, 3, 1), c, 1.4); a.add(a.R(12, 6.6, 6, 2.4, 1), l, v=.9)
@prop(46, 24)
def travaux(a, g, v): [a.add(a.R(x, 6, 3.4, 17, 1), 0x8a92a4, 1.4) for x in (5, 29)]; a.add(a.R(1, 5, 35, 8, 1), 0xf4f4f8, v=.72); [a.add(a.P((x, 13), (x + 4, 5), (x + 8, 5), (x + 4, 13)) & a.R(1, 5, 35, 8), 0xe8483c, v=.66, sep=False) for x in range(-3, 36, 9)]; a.add(a.P((38, 22), (40.6, 9), (42.4, 9), (45, 22)), 0xf08a2c, 3); a.add(a.P((39.2, 17), (40, 13), (43, 13), (43.8, 17)), 0xf8f8fc, v=.8, sep=False)
@prop(24, 28)
def poubelle(a, g, v): a.add(a.P((4, 9), (20, 9), (18, 27), (6, 27)), 0x4a8a5a, v=cyl(a, 12, 7)); [a.mod(a.R(x, 11, 1, 15), -.2) for x in (8.6, 12, 15.4)]; a.add(a.R(2.6, 5.4, 18.8, 4.4, 1.6), 0x5aa06c, 2); a.add(a.R(9, 2.6, 6, 3, 1), 0x5aa06c, 1.4)
@prop(46, 24)
def gardecorps(a, g, v): [a.add(a.R(x, 3, 3, 20, 1), 0xe8edf4, 1.4) for x in (1.6, 21.6, 41.4)]; [a.add(a.R(1, y, 44, 2.4, 1), 0xf4f7fc, 1.2) for y in (3.4, 12)]; a.add(a.E(12.6, 12, 6) & ~a.E(12.6, 12, 3), 0xf8f8fc, 2, amb=.5); a.add((a.E(12.6, 12, 6) & ~a.E(12.6, 12, 3)) & ((abs(a.X - 12.6) < 1.8) | (abs(a.Y - 12) < 1.8)), 0xe8483c, v=.62, sep=False)
@prop(40, 62)
def ballons(a, g, v):
    a.add(a.L([(20, 46), (10, 22)], .8, smooth=False) | a.L([(20, 46), (20, 14)], .8, smooth=False) | a.L([(20, 46), (30, 22)], .8, smooth=False), 0xe8e8f0, v=.7)
    for x, y, c in ((10, 14, 0xf0507a), (30, 15, 0x4aa0f0), (20, 8, 0xffd040), (15, 21, 0x5ad080), (26, 22, 0xb070f0)): a.add(a.E(x, y, 6, 7), c, 6, amb=.38, spec=.4)
    a.add(a.R(8, 46, 24, 11, 1.4), 0xf4f4f8, v=.72); a.add(a.R(8, 49, 24, 3.6), 0xe8483c, v=.62, sep=False); [a.add(a.E(x, 58, 3), 0x3a4258, 2.4) for x in (13, 27)]
@prop(46, 44)
def stand(a, g, v): 
    a.add(a.R(6, 22, 34, 20), 0xd8a868, v=.6); a.add(a.R(9, 22, 28, 8), 0x3a2c40, v=.3); [a.add(a.E(x, 27, 2.6), c, 2.4, amb=.5) for x, c in ((14, 0xf0507a), (20, 0xffd040), (26, 0x5ad080), (32, 0x4aa0f0))]; a.add(a.R(4, 30, 38, 3.4, 1), 0xf0c888, 1.6); T = a.P((2, 22), (8, 5), (38, 5), (44, 22))
    for i in range(6): a.add(T & a.P((2 + i * 7, 22), (8 + i * 5, 5), (13 + i * 5, 5), (9 + i * 7, 22)), 0xf8f4f0 if i % 2 else (0xe8485c, 0x4a8ae8)[v % 2], v=.74)
    a.mod(a.R(2, 19, 42, 3) & T, -.2); a.add(a.P((23, 5), (23, 0), (30, 2.4)), 0xffd040, v=.8)
# ---- tours, temples, châteaux
@prop(26, 40)
def lanterne(a, g, v, c=0x9a92ac, l=0xffe08a): a.add(a.R(4, 34, 18, 5, 1), c, 2); a.add(a.R(9, 22, 8, 13), c, 3); a.add(a.R(5, 19, 16, 4, 1), c, 1.8); a.add(a.R(7, 11, 12, 9), l, v=.82); a.mod(a.R(12.4, 11, 1.2, 9), -.5); a.add(a.P((1, 12), (8, 5), (18, 5), (25, 12)), c, v=.66); a.mod(a.P((13, 5), (18, 5), (25, 12), (13, 12)), -.18); a.add(a.E(13, 3.6, 2.4), c, 2.2)
@prop(48, 52)
def cloche(a, g, v, c=0xf0b83a, b=0xc8403a): [a.add(a.R(x, 8, 4, 43, 1), b, 2) for x in (4, 40)]; a.add(a.R(0, 4, 48, 4.6, 1), 0x6a3a3a, 1.8); a.add(a.R(3, 11, 42, 3, 1), b, 1.4); a.add(a.R(22.6, 8, 2.8, 8), 0x6a3a3a, 1); a.add(a.S((24, 13), (30, 17), (32, 28), (36, 37), (24, 38.4), (12, 37), (16, 28), (18, 17)), c, 9, amb=.34, spec=.3); a.mod(a.R(12, 32, 24, 1.4) & a.on(-1), -.24); a.mod(a.R(12, 22, 24, 1.2) & a.on(-1), -.18); a.add(a.E(24, 40.4, 2.6), 0x8a5a24, 2.4)
@prop(42, 26)
def poutre(a, g, v): a.add(a.L([(5, 20), (36, 7)], 8, 7, smooth=False), 0x4a342c, 3.4, amb=.36); [a.mod(a.L([(x, 21 - (x - 5) * .42), (x + 6, 18.4 - (x - 5) * .42)], 1, smooth=False), -.2) for x in (9, 18, 27)]; [a.add(a.E(x, y, 1.6, 1.2), 0xff8a2c, v=.7, sep=False) for x, y in ((35, 7), (33, 9.4), (24, 13), (12, 18))]
@prop(34, 18)
def braisier(a, g, v, c=0xff7a24): a.add(a.E(17, 10, 16, 7), 0x54464a, 3); a.add(a.E(17, 9.4, 12, 4.6), 0x2c2024, v=.4, sep=False); [a.add(a.E(x, y, 2.4, 1.6), c, v=q, sep=False) for x, y, q in ((11, 9, .6), (17, 8, .84), (23, 10, .66), (15, 11.4, .74), (20, 11.4, .55))]
@prop(30, 40)
def torche(a, g, v, c=0x5c6a66, l=0xff8a24): a.add(a.R(11, 20, 8, 17), c, 3.4); a.add(a.R(6, 35, 18, 4.4, 1), c, 1.8); a.add(a.P((5, 16), (25, 16), (21, 22), (9, 22)), c, 2.4); a.add(a.S((15, 1), (20, 7), (22, 13), (15, 17), (8, 13), (10, 7)), l, v=.66, noline=True); a.add(a.S((15, 6), (18.4, 11), (15, 16), (11.6, 11)), mixc(l, 0xfff0a0, .6), v=.8, sep=False)
@prop(38, 32)
def tele(a, g, v): a.add(a.R(3, 8, 32, 21, 3), 0x9a6238, 4); a.add(a.R(6, 11, 20, 15, 3), 0x20283c, v=.3); a.add(a.R(7.4, 12.4, 17.2, 12.2, 2), 0x6ae0f4, v=.62 + .2 * ((a.Y % 4) < 2)); a.add(a.E(13, 17, 1.8) | a.E(19, 17, 1.8), 0xf08a2c, v=.7, sep=False); [a.add(a.E(30.4, y, 1.8), 0xf0c848, 1.6) for y in (14, 20)]; a.add(a.L([(19, 8), (12, 1)], 1.2, smooth=False) | a.L([(19, 8), (27, 1)], 1.2, smooth=False), 0x8a92a4, v=.6); a.add(a.R(8, 28, 4, 3) | a.R(26, 28, 4, 3), 0x6a4228, 1)
@prop(44, 34)
def toile(a, g, v, c=0xd8d4e8):
    m = np.zeros(a.part.shape, bool); P0 = [(22 + 20 * math.cos(t) * q, 17 + 15 * math.sin(t) * q) for t, q in zip(np.linspace(0, 6.28, 9)[:-1], (1, .9, 1, .85, 1, .92, 1, .88))]
    for p in P0: m |= a.L([(22, 17), p], .9, smooth=False)
    for k in (.3, .58, .86): q = [(22 + (x - 22) * k, 17 + (y - 17) * k) for x, y in P0]; m |= a.L(q + [q[0]], .8, smooth=False)
    a.add(m, c, v=.7, noline=True)
@prop(28, 28)
def bougies(a, g, v): a.add(a.E(14, 25, 12.4, 3), 0xc8a048, 2); [a.add(a.R(x - 1.8, y, 3.6, 24 - y, 1), 0xf6eedc, 1.7, amb=.5).add(a.S((x, y - 6.4), (x + 1.9, y - 2.4), (x, y - .4), (x - 1.9, y - 2.4)), 0xffb038, v=.8, noline=True) for x, y in ((6, 14), (11.4, 9), (17, 11), (22.4, 16))]
@prop(34, 62)
def pilier(a, g, v, c=0xe4e2ee, casse=True):
    a.add(a.R(7, 8, 20, 46), c, v=cyl(a, 17, 10)); [a.mod(a.R(x, 10, 1.2, 43), -.15) for x in (12, 17, 22)]
    if casse and v % 2: a.part[(a.Y < 24 + 3 * np.sin(a.X * .8)) & (a.Y < 40)] = 0
    else: a.add(a.R(3, 3, 28, 6.4, 1.6), c, 2.4); a.add(a.R(5.4, 8.4, 23, 3.4, 1), c, 1.4)
    a.add(a.R(4, 52, 26, 4, 1), c, 1.6); a.add(a.R(1.6, 55, 31, 6, 1.6), c, 2.4)
@prop(40, 46)
def draco(a, g, v, c=0x6a8c82): a.add(a.R(5, 37, 30, 8, 1.4), c, 2.4); a.add(a.S((10, 38), (12, 24), (10, 14), (16, 7), (26, 7), (31, 13), (35, 16), (30, 20), (24, 20), (26, 28), (30, 38)), c, 6); a.add(a.P((15, 9), (9, 1), (20, 6)) | a.P((23, 7), (24, 0), (28, 8)), c, 2); a.add(a.E(26.4, 12.4, 1.9), 0xffc83c, v=.86); a.add(a.P((10, 30), (2, 14), (12, 20)), c, 3); [a.mod(a.L([(14, y), (24, y + 1)], 1, smooth=False), -.18) for y in (24, 28, 32)]
@prop(58, 30)
def nuage(a, g, v, c=0xf6fbff):
    m = a.E(16, 19, 13, 9) | a.E(30, 14, 14, 11) | a.E(43, 20, 12, 8); a.add(m, c, 9, amb=.46, dif=.5, noline=True)
# ---- mines et cavernes
@prop(48, 56)
def etai(a, g, v): [a.add(a.R(x, 8, 6, 47, 1), 0x8c6240, 2.4) for x in (4, 38)]; a.add(a.R(0, 4, 48, 7, 1), 0xa0724a, 2.4); a.add(a.L([(8, 22), (18, 11)], 3.4, smooth=False) | a.L([(40, 22), (30, 11)], 3.4, smooth=False), 0x8c6240, 1.6); a.add(a.R(23.4, 11, 1.2, 5), 0x3a4052, v=.4); a.add(a.R(20.4, 15, 7.2, 8, 2), 0xffd868, v=.84)
@prop(48, 36)
def wagon(a, g, v): a.add(a.R(0, 30.6, 48, 2.4), 0x9aa4b4, 1.2); [a.add(a.R(x, 32, 4, 3), 0x7a5638, 1.2) for x in (3, 14, 25, 36)]; [a.add(a.P(*[(x + r * math.cos(t), y + r * .8 * math.sin(t)) for t in np.linspace(.3, 6.58, 7)[:-1]]), 0x3a3844, 3) for x, y, r in ((14, 9, 6), (24, 7, 7), (34, 9, 6))]; a.add(a.P((5, 11), (43, 11), (38, 27), (10, 27)), 0x5c6880, 4); a.add(a.R(3.6, 9.4, 41, 4, 1), 0x7c8aa4, 1.8); [a.add(a.E(x, 28, 4), 0x3c4458, 3) for x in (15, 33)]
@prop(34, 24)
def charbon(a, g, v, c=0x3c3a48): [a.add(a.P(*[(x + r * math.cos(t + x), y + r * .8 * math.sin(t + x)) for t in np.linspace(0, 6.28, 7)[:-1]]), c, r * .7, amb=.4, dif=.7) for x, y, r in ((9, 16, 6.4), (24, 16, 7), (16, 9, 7), (17, 18, 5))]
# ---- arènes
@prop(24, 22)
def cube(a, g, v, c=0x9ae0fa): a.add(a.P((12, 1), (22, 6), (12, 11), (2, 6)), c, v=.96); a.add(a.P((2, 6), (12, 11), (12, 21), (2, 16)), c, v=.74); a.add(a.P((22, 6), (12, 11), (12, 21), (22, 16)), c, v=.46)
@prop(26, 44)
def coupe(a, g, v, c=0xf8c02c): a.add(a.R(4, 36, 18, 7, 1), 0x9a2834, 2); a.add(a.R(9, 31, 8, 6), c, 3); a.add(a.R(11.4, 22, 3.2, 10), c, 1.5); a.add((a.E(13, 12, 12, 7) & ~a.E(13, 12, 9, 4.6)), c, 1.6); a.add(a.S((4, 4), (22, 4), (20, 17), (13, 24), (6, 17)), c, 8, amb=.36, spec=.4); a.add(a.E(13, 4.4, 9, 2.6), c, v=.5)
@prop(34, 50)
def epee(a, g, v): a.add(a.S((3, 48), (6, 39), (17, 36), (28, 39), (31, 48)), 0x7c8490, 6); a.add(a.P((14.4, 15), (19.6, 15), (18.6, 40), (15.4, 40)), 0xdce8f4, v=.62 + .3 * (a.X < 17)); a.add(a.R(8, 11.4, 18, 4, 1.4), 0xf0b838, 1.8); a.add(a.R(15, 3, 4, 9, 1), 0x8a4a34, 1.6); a.add(a.E(17, 3, 2.6), 0x4ad0a0, 2.4, spec=.4)
@prop(40, 56)
def fanion(a, g, v, c=0xf0903a): a.add(a.R(6, 2, 3, 53, 1), 0x8a6a4a, 1.4); a.add(a.S((9, 5), (22, 7), (37, 4), (31, 13), (36, 22), (22, 24), (9, 22)), c, 5, amb=.42); a.add(a.P((15, 9), (20, 16), (25, 9), (23, 19), (17, 19)), 0xfff0b0, v=.86, sep=False)
@prop(36, 50)
def lune(a, g, v): a.add(a.R(8, 42, 20, 7, 1.4), 0x4a4068, 2.4); a.add(a.R(15, 34, 6, 9), 0x4a4068, 2.4); a.add(a.E(18, 18, 15) & ~a.E(25, 14, 12.4), 0xf4e29a, 6, amb=.44)
@prop(34, 44)
def anneau(a, g, v, c=0xf4c23c): a.add(a.R(7, 38, 20, 5.4, 1), c, 2); a.add(a.E(17, 20, 15.6, 17) & ~a.E(17, 20, 11, 12.4), c, 2.6, amb=.42, spec=.2); [a.add(a.E(17 + 13.3 * math.cos(t), 20 + 14.7 * math.sin(t), 2), q, 1.8, amb=.5) for t, q in ((-1.57, 0x4ad080), (0, 0x4ad080), (3.14, 0x4ad080))]
@prop(34, 46)
def socle(a, g, v, c=0x4a5070, l=0x7ad0ff): a.add(a.R(6, 38, 22, 7, 1), c, 2.2); a.add(a.R(10, 25, 14, 14), c, 4); a.add(a.R(6.6, 21.4, 20.8, 4.6, 1), c, 2); a.add(a.E(17, 12.4, 9), l, 8, amb=.4, spec=.5)
@prop(56, 30)
def plaquelave(a, g, v, c=0xff7a1c): R_ = ramp_of([mixc(c, 0x200408, .7), mixc(c, 0x200408, .4), mixc(c, 0, .12), c, mixc(c, 0xfff0a0, .4), mixc(c, 0xfff0a0, .7), 0xfff4d0]); a.add(a.E(28, 15, 27, 14), 0x40363e, 3); a.add(a.E(28, 15, 22, 10.4), R_, v=.6, sep=False); a.add(a.E(24, 12, 11, 4), R_, v=.78, sep=False); a.add(a.E(35, 18, 5, 2), R_, v=.84, sep=False)
@prop(40, 30)
def plume(a, g, v, c=0xe8f0ff, d=0xa8b8d8): a.add(a.S((3, 27), (9, 17), (20, 8), (36, 3), (31, 14), (20, 23), (9, 27)), c, 5, amb=.46); a.add(a.L([(1, 29), (12, 20), (33, 5)], 1.4, .8), d, v=.6, sep=False); a.mod(a.L([(22, 22), (19, 15)], 1, smooth=False), -.3)
if __name__ == '__main__':
    import props; base = set(open(os.path.dirname(os.path.abspath(__file__)) + '/props.py').read().split()) if 0 else None
    o = Image.new('RGB', (900, 640), (92, 130, 110)); x = y = h = 0
    for n, g in P.items():
        i = g(1., 1)
        if x + i.width > 900: x = 0; y += h + 4; h = 0
        o.paste(i, (x, y), i); x += i.width + 6; h = max(h, i.height)
    o.crop((0, 0, 900, y + h)).resize((1800, 2 * (y + h)), 0).save(sys.argv[1])
