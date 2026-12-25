"""
Dessine les icônes pixel art des attaques (24×24) dans public/sprites/attacks/.

Chaque icône = un badge de la couleur du type (doré pour une évolution max)
et un symbole dessiné par-dessus.

Lancer :  python3 scripts/dessiner-attaques.py      (nécessite Pillow)
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from pixelart import Icon  # noqa: E402

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'sprites', 'attacks')

# Couleurs des types (identiques à src/config/types.config.ts)
TYPE = dict(normal=0xa8a878, feu=0xf08030, eau=0x6890f0, plante=0x78c850, electrik=0xf8d030, glace=0x98d8d8,
            combat=0xc03028, poison=0xa040a0, sol=0xe0c068, vol=0xa890f0, psy=0xf85888, insecte=0xa8b820,
            roche=0xb8a038, spectre=0x705898, dragon=0x7038f8, acier=0xb8b8d0, tenebres=0x7a5c4a)

ICONS = {}


def icon(name, type_, evolved=False):
    def deco(fn):
        ICONS[name] = (fn, type_, evolved)
        return fn
    return deco


# ---------------------------------------------------------------- motifs réutilisables

def flame(i, cx, base, h, w, outer=0xff6f00, mid=0xffb300, core=0xfff59d):
    """Flamme verticale posée sur `base`, hauteur h, largeur w."""
    top = base - h
    i.poly([(cx - w, base), (cx - w * 0.9, base - h * 0.45), (cx - w * 0.3, base - h * 0.7), (cx, top), (cx + w * 0.4, base - h * 0.6), (cx + w, base - h * 0.35), (cx + w, base)], outer)
    i.poly([(cx - w * 0.6, base), (cx - w * 0.4, base - h * 0.45), (cx, base - h * 0.75), (cx + w * 0.5, base - h * 0.35), (cx + w * 0.6, base)], mid)
    i.ellipse(cx, base - h * 0.2, w * 0.35, h * 0.22, core)


def bolt(i, pts, c=0xfff176, edge=0xffb300):
    i.poly(pts, c)
    for k in range(len(pts) - 1):
        if k % 3 == 0:
            i.line(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], edge)


def bubble(i, cx, cy, r, c=0x81d4fa):
    i.circle(cx, cy, r, c)
    i.circle(cx, cy, max(0.5, r - 1.3), 0xb3e5fc)
    i.px(int(cx - r * 0.4), int(cy - r * 0.45), 0xffffff, True)


def leaf(i, cx, cy, ang, length, c=0x66bb6a):
    dx, dy = math.cos(ang), math.sin(ang)
    px_, py_ = -dy, dx
    w = length * 0.32
    pts = [(cx - dx * length / 2, cy - dy * length / 2), (cx + px_ * w, cy + py_ * w), (cx + dx * length / 2, cy + dy * length / 2), (cx - px_ * w, cy - py_ * w)]
    i.poly(pts, c)
    i.line(pts[0][0], pts[0][1], pts[2][0], pts[2][1], 0xc5e1a5)


def star(i, cx, cy, r, c=0xfff176, inner=0.45):
    pts = []
    for k in range(10):
        a = -math.pi / 2 + k * math.pi / 5
        rr = r if k % 2 == 0 else r * inner
        pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr))
    i.poly(pts, c)


def spiral(i, cx, cy, r, turns, c, w=1):
    prev = None
    steps = 80
    for k in range(steps + 1):
        t = k / steps
        a = t * turns * 2 * math.pi
        rr = r * t
        p = (cx + math.cos(a) * rr, cy + math.sin(a) * rr)
        if prev:
            i.line(prev[0], prev[1], p[0], p[1], c, w)
        prev = p


def wave(i, x0, y0, w, h, c=0x42a5f5, foam=0xe3f2fd):
    i.poly([(x0, y0 + h), (x0 + w * 0.15, y0 + h * 0.45), (x0 + w * 0.45, y0), (x0 + w * 0.8, y0 + h * 0.1), (x0 + w * 0.9, y0 + h * 0.35), (x0 + w * 0.65, y0 + h * 0.3), (x0 + w * 0.6, y0 + h * 0.55), (x0 + w, y0 + h)], c)
    i.line(x0 + w * 0.45, y0 + 1, x0 + w * 0.85, y0 + h * 0.15, foam)


def fist(i, cx, cy, s=1.0, c=0xffcc80):
    i.ellipse(cx, cy, 6 * s, 5 * s, c)
    for k in range(4):
        i.circle(cx - 4.5 * s + k * 3 * s, cy - 4 * s, 1.8 * s, c)
    i.ellipse(cx - 6 * s, cy + 0.5 * s, 2 * s, 3 * s, 0xffb74d)
    for k in range(3):
        i.line(cx - 3 * s + k * 3 * s, cy - 4 * s, cx - 3 * s + k * 3 * s, cy - 2 * s, 0xe69a52)


def bone(i, x0, y0, x1, y1, c=0xfff8e1):
    i.line(x0, y0, x1, y1, c, 3)
    for x, y in ((x0, y0), (x1, y1)):
        dx, dy = (x1 - x0), (y1 - y0)
        n = math.hypot(dx, dy)
        px_, py_ = -dy / n * 2, dx / n * 2
        i.circle(x + px_, y + py_, 2, c)
        i.circle(x - px_, y - py_, 2, c)


def tornado(i, cx, top, bottom, wtop, c=0xe0e0ff, c2=0xb39ddb):
    rows = bottom - top
    for k in range(rows):
        t = k / rows
        w = wtop * (1 - t) + 1
        off = math.sin(t * 6) * 1.5
        i.line(cx - w + off, top + k, cx + w + off, top + k, c if k % 3 else c2)


def meteor(i, cx, cy, r, ang, c=0xff7043, trail=0xffab40):
    dx, dy = math.cos(ang), math.sin(ang)
    for k in range(1, 4):
        i.circle(cx - dx * r * k * 1.1, cy - dy * r * k * 1.1, r * (1 - k * 0.22), trail if k < 3 else 0xffe082)
    i.circle(cx, cy, r, c)
    i.circle(cx + r * 0.25, cy - r * 0.25, r * 0.4, 0xffccbc)


def orb(i, cx, cy, r, c, light, dark=None):
    i.circle(cx, cy, r, dark or c)
    i.circle(cx - r * 0.15, cy - r * 0.15, r * 0.8, c)
    i.circle(cx - r * 0.35, cy - r * 0.35, r * 0.3, light)


def evo_marks(i):
    i.sparkle(20, 3, True)


# ==================================================================== FEU

@icon('flammeche', 'feu')
def _(i):
    # boule de feu qui file vers le bas à gauche, traînée de flammes derrière
    i.poly([(9, 13), (21, 2), (16, 11), (22, 9), (13, 18)], 0xff6f00)
    i.poly([(10, 13), (18, 5), (15, 11), (19, 10), (13, 16)], 0xffb300)
    orb(i, 9, 15, 5, 0xff7043, 0xfff59d, 0xe64a19)


@icon('lance_flammes', 'feu', True)
def _(i):
    # faisceau de feu : dard blanc serré, flammes de plus en plus larges
    i.poly([(2, 20), (8, 12), (12, 11), (14, 6), (17, 7), (21, 3), (21, 8), (18, 11), (18, 14), (12, 15), (10, 18)], 0xe8421a)
    i.poly([(2, 20), (9, 12), (13, 10), (15, 7), (18, 8), (17, 12), (12, 14), (9, 17)], 0xff8a1c)
    i.poly([(3, 19), (10, 12), (15, 9), (15, 12), (9, 16)], 0xffd54a)
    i.line(4, 18, 12, 11, 0xffffff, 1)
    evo_marks(i)


@icon('danse_flamme', 'feu')
def _(i):
    i.ring(12, 12, 8.5, 6, 0xffb300)
    for a in (0, 2.1, 4.2):
        cx, cy = 12 + math.cos(a) * 7, 12 + math.sin(a) * 7
        flame(i, cx, cy + 3, 6, 2.5)


@icon('anneau_de_feu', 'feu', True)
def _(i):
    i.ring(12, 13, 9, 5.5, 0xff6f00)
    i.ring(12, 13, 8, 6.5, 0xffd54f)
    for k in range(8):
        a = k * math.pi / 4
        flame(i, 12 + math.cos(a) * 8, 13 + math.sin(a) * 8 + 2, 5, 1.8)
    evo_marks(i)


# ==================================================================== EAU

@icon('bulles_d_o', 'eau')
def _(i):
    bubble(i, 9, 14, 5)
    bubble(i, 16, 8, 3.5)
    bubble(i, 17, 17, 2.5)


@icon('siphon', 'eau', True)
def _(i):
    i.circle(12, 12, 9, 0x1976d2)
    spiral(i, 12, 12, 9, 2.3, 0x90caf9, 2)
    i.circle(12, 12, 1.5, 0x0d47a1)
    evo_marks(i)


@icon('aqua_lame', 'eau')
def _(i):
    i.circle(12, 12, 9, 0x42a5f5)
    i.circle(15, 9, 8, None) if False else None
    for y in range(24):
        for x in range(24):
            if (x + 0.5 - 15.5) ** 2 + (y + 0.5 - 9) ** 2 <= 7.5 ** 2:
                i.p[y][x] = None
    i.line(5, 16, 8, 19, 0xe3f2fd)


@icon('hydrocanon', 'eau', True)
def _(i):
    i.poly([(4, 21), (9, 9), (15, 9), (20, 21)], 0x1e88e5)
    i.poly([(8, 9), (12, 2), (16, 9)], 0x64b5f6)
    i.ellipse(12, 9, 6, 2.5, 0xbbdefb)
    for x, y in ((6, 4), (18, 5), (4, 9), (20, 10)):
        bubble(i, x, y, 1.5)
    i.line(11, 12, 11, 19, 0xbbdefb)
    evo_marks(i)


@icon('surf', 'eau')
def _(i):
    wave(i, 3, 6, 18, 13)
    i.rect(3, 19, 20, 20, 0x1565c0)


@icon('raz_de_maree', 'eau', True)
def _(i):
    wave(i, 1, 2, 21, 18, 0x1e88e5, 0xffffff)
    wave(i, 10, 11, 12, 9, 0x64b5f6)
    i.rect(1, 20, 22, 21, 0x0d47a1)
    evo_marks(i)


# ==================================================================== PLANTE

@icon('tranch_herbe', 'plante')
def _(i):
    leaf(i, 10, 10, math.radians(-35), 13)
    leaf(i, 14, 14, math.radians(35), 12, 0x43a047)


@icon('tempete_florale', 'plante', True)
def _(i):
    spiral(i, 12, 12, 9, 1.6, 0x81c784, 2)
    for k in range(5):
        a = k * 1.3
        leaf(i, 12 + math.cos(a) * 6, 12 + math.sin(a) * 6, a + 1.2, 7, 0x66bb6a)
    for x, y in ((6, 6), (18, 17), (17, 5)):
        i.circle(x, y, 1.4, 0xf48fb1)
    evo_marks(i)


@icon('fouet_lianes', 'plante')
def _(i):
    prev = None
    for k in range(40):
        t = k / 39
        x = 4 + t * 16
        y = 18 - t * 12 + math.sin(t * 7) * 3
        if prev:
            i.line(prev[0], prev[1], x, y, 0x558b2f, 2)
        prev = (x, y)
    leaf(i, 7, 11, math.radians(-60), 6)
    leaf(i, 15, 15, math.radians(20), 6)


@icon('megafouet', 'plante', True)
def _(i):
    for sgn in (1, -1):
        prev = None
        for k in range(40):
            t = k / 39
            x = 3 + t * 18
            y = 12 + sgn * (8 - t * 16) * 0.6 + math.sin(t * 8) * 2
            if prev:
                i.line(prev[0], prev[1], x, y, 0x33691e, 3)
            prev = (x, y)
    leaf(i, 12, 12, 0.6, 7, 0x8bc34a)
    evo_marks(i)


@icon('vampigraine', 'plante')
def _(i):
    i.ellipse(12, 15, 5, 6, 0xa1887f)
    i.line(12, 11, 12, 18, 0x795548)
    leaf(i, 9, 7, math.radians(-30), 7)
    leaf(i, 15, 7, math.radians(30), 7, 0x43a047)


@icon('mega_sangsue', 'plante', True)
def _(i):
    i.ellipse(12, 14, 6, 7, 0x8d6e63)
    leaf(i, 8, 6, math.radians(-30), 8)
    leaf(i, 16, 6, math.radians(30), 8, 0x43a047)
    for x, y in ((4, 15), (20, 13), (7, 21)):
        i.ellipse(x, y, 1.6, 2.2, 0xe53935)
    i.circle(12, 15, 2.2, 0xef5350)
    evo_marks(i)


# ==================================================================== ÉLECTRIK

@icon('eclair', 'electrik')
def _(i):
    bolt(i, [(14, 2), (6, 13), (11, 13), (8, 22), (18, 9), (13, 9), (17, 2)])


@icon('fatal_foudre', 'electrik', True)
def _(i):
    i.ellipse(12, 5, 9, 3.5, 0x90a4ae)
    i.ellipse(8, 4, 4, 2.5, 0xb0bec5)
    bolt(i, [(13, 6), (5, 15), (10, 15), (7, 23), (19, 11), (13, 11), (17, 6)])
    evo_marks(i)


@icon('boule_elek', 'electrik')
def _(i):
    orb(i, 12, 13, 6, 0xfff176, 0xffffff, 0xf9a825)
    for a in (0.3, 1.9, 3.5, 5.0):
        x0, y0 = 12 + math.cos(a) * 7, 13 + math.sin(a) * 7
        i.line(x0, y0, x0 + math.cos(a + 0.6) * 3, y0 + math.sin(a + 0.6) * 3, 0xffee58)


@icon('tonnerre', 'electrik', True)
def _(i):
    for x in (6, 12, 18):
        bolt(i, [(x + 1, 2), (x - 3, 11), (x, 11), (x - 2, 20), (x + 3, 9), (x, 9), (x + 3, 2)])
    evo_marks(i)


# ==================================================================== PSY

@icon('choc_mental', 'psy')
def _(i):
    for r, c in ((9, 0xf06292), (6.5, 0xf8bbd0), (4, 0xec407a)):
        i.ring(12, 12, r, r - 1.4, c)
    orb(i, 12, 12, 2.4, 0xff80ab, 0xffffff)


@icon('psyko', 'psy', True)
def _(i):
    spiral(i, 12, 12, 10, 2.5, 0xff80ab, 2)
    spiral(i, 12, 12, 7, 2.5, 0xf8bbd0, 1)
    orb(i, 12, 12, 3, 0xec407a, 0xffffff)
    evo_marks(i)


@icon('rafale_psy', 'psy')
def _(i):
    for (x, y, r) in ((7, 15, 3.5), (13, 9, 3), (17, 16, 2.5)):
        orb(i, x, y, r, 0xf48fb1, 0xffffff, 0xad1457)
    i.line(4, 19, 6, 17, 0xf8bbd0)


@icon('frappe_psy', 'psy', True)
def _(i):
    for k in range(3):
        i.line(2 + k * 2, 19 - k, 10, 13, 0xf8bbd0)
    orb(i, 14, 10, 7, 0xec407a, 0xffffff, 0x880e4f)
    i.ring(14, 10, 8.5, 7.5, 0xff80ab)
    evo_marks(i)


# ==================================================================== SPECTRE

@icon('ball_ombre', 'spectre')
def _(i):
    i.circle(12, 12, 9, 0x4a148c)
    orb(i, 12, 12, 6.5, 0x7b1fa2, 0xce93d8, 0x311b92)
    for x, y in ((4, 6), (20, 17), (19, 5)):
        i.circle(x, y, 1.2, 0x9575cd)


@icon('ombre_portee', 'spectre', True)
def _(i):
    orb(i, 12, 11, 6, 0x6a1b9a, 0xe1bee7, 0x311b92)
    for a in range(6):
        ang = a * math.pi / 3
        orb(i, 12 + math.cos(ang) * 9, 11 + math.sin(ang) * 9, 2, 0x8e24aa, 0xe1bee7, 0x4a148c)
    evo_marks(i)


@icon('vent_mauvais', 'spectre')
def _(i):
    # bourrasque spectrale : filets de vent enroulés, deux yeux dans la boucle
    for c, w in ((0x1e1038, 4), (0x7a5cc0, 2)):
        i.line(3, 17, 14, 17, c, w)
        i.line(6, 21, 12, 21, c, w - 1)
        prev = None
        for k in range(41):
            a = math.pi / 2 - k / 40 * math.pi * 1.55
            q = (14 + math.cos(a) * 6, 11 + math.sin(a) * 6)
            if prev:
                i.line(prev[0], prev[1], q[0], q[1], c, w)
            prev = q
    i.line(4, 16, 13, 16, 0xb9a2ee)
    i.circle(13.5, 11, 3.4, 0x1e1038)
    for x, y in ((12, 10), (15, 10), (11, 9), (16, 9)):
        i.px(x, y, 0xff5a9c, True)


@icon('feu_follet', 'spectre', True)
def _(i):
    for x, y, h in ((7, 13, 9), (16, 11, 10), (12, 21, 8)):
        flame(i, x, y + 2, h, 3, 0x3949ab, 0x5c6bc0, 0xb3e5fc)
    evo_marks(i)


# ==================================================================== GLACE

@icon('laser_glace', 'glace')
def _(i):
    i.line(3, 20, 19, 4, 0xb3e5fc, 3)
    i.line(4, 19, 18, 5, 0xffffff)
    for x, y in ((19, 4), (8, 15)):
        star(i, x, y, 3.5, 0xe1f5fe, 0.4)


@icon('blizzard', 'glace', True)
def _(i):
    for k in range(3):
        a = k * math.pi / 3
        dx, dy = math.cos(a) * 9, math.sin(a) * 9
        i.line(12 - dx, 12 - dy, 12 + dx, 12 + dy, 0xe1f5fe, 2)
        for sgn in (1, -1):
            ex, ey = 12 + sgn * dx * 0.6, 12 + sgn * dy * 0.6
            i.line(ex, ey, ex + math.cos(a + 0.8) * 3 * sgn, ey + math.sin(a + 0.8) * 3 * sgn, 0xb3e5fc)
            i.line(ex, ey, ex + math.cos(a - 0.8) * 3 * sgn, ey + math.sin(a - 0.8) * 3 * sgn, 0xb3e5fc)
    i.circle(12, 12, 2, 0xffffff)
    evo_marks(i)


# ==================================================================== ROCHE

@icon('piege_de_roc', 'roche')
def _(i):
    i.poly([(3, 20), (7, 8), (11, 20)], 0xa1887f)
    i.poly([(9, 20), (14, 4), (19, 20)], 0x8d6e63)
    i.poly([(15, 20), (18, 12), (21, 20)], 0xbcaaa4)
    i.line(14, 6, 13, 16, 0xd7ccc8)


@icon('seisme', 'roche', True)
def _(i):
    i.rect(1, 13, 22, 21, 0x8d6e63)
    i.line(4, 13, 8, 17, 0x3e2723)
    i.line(8, 17, 12, 14, 0x3e2723)
    i.line(12, 14, 15, 19, 0x3e2723)
    i.line(15, 19, 20, 13, 0x3e2723)
    for r in (5, 8):
        i.ring(12, 12, r + 0.9, r, 0xffe082)
    for y in range(24):
        for x in range(24):
            if y >= 13 and i.p[y][x] == (255, 224, 130):
                i.p[y][x] = None
    evo_marks(i)


# ==================================================================== DRAGON

@icon('draco_meteore', 'dragon')
def _(i):
    meteor(i, 14, 10, 5, math.radians(-145), 0xb388ff, 0xe1bee7)
    i.circle(14, 10, 2.2, 0xffffff)


@icon('colere', 'dragon', True)
def _(i):
    meteor(i, 16, 8, 4, math.radians(-145), 0xff5252, 0xff8a80)
    meteor(i, 9, 15, 3.2, math.radians(-145), 0x7c4dff, 0xb388ff)
    meteor(i, 19, 18, 2.5, math.radians(-145), 0xff5252, 0xff8a80)
    evo_marks(i)


# ==================================================================== NORMAL

@icon('meteores', 'normal')
def _(i):
    star(i, 14, 9, 6)
    star(i, 6, 16, 3.5, 0xfff9c4)
    star(i, 17, 18, 2.5, 0xffffff)


@icon('ultralaser', 'normal', True)
def _(i):
    i.circle(5, 12, 4.5, 0xffb300)
    i.rect(5, 8, 22, 16, 0xff8f00)
    i.rect(5, 10, 22, 14, 0xffe082)
    i.rect(5, 11, 22, 13, 0xffffff)
    evo_marks(i)


# ==================================================================== POISON

@icon('detritus', 'poison')
def _(i):
    i.ellipse(12, 17, 9, 4, 0x8e24aa)
    i.ellipse(10, 16, 4, 1.5, 0xce93d8)
    for x, y, r in ((8, 10, 2.2), (15, 7, 1.6), (17, 12, 1.3)):
        bubble(i, x, y, r, 0xba68c8)


@icon('bombe_beurk', 'poison', True)
def _(i):
    orb(i, 12, 13, 7, 0x7b1fa2, 0xe1bee7, 0x4a148c)
    for a in range(8):
        ang = a * math.pi / 4
        i.circle(12 + math.cos(ang) * 9, 13 + math.sin(ang) * 9, 1.6, 0xab47bc)
    i.line(12, 6, 14, 2, 0x795548)
    evo_marks(i)


# ==================================================================== INSECTE

@icon('double_dard', 'insecte')
def _(i):
    # deux gros dards en diagonale : base verte, pointe blanche acérée
    for ox, oy in ((-3, 2), (4, -1)):
        i.poly([(4 + ox, 18 + oy), (8 + ox, 20 + oy), (19 + ox, 6 + oy), (21 + ox, 2 + oy), (17 + ox, 4 + oy)], 0xf5f5f5)
        i.poly([(4 + ox, 18 + oy), (8 + ox, 20 + oy), (11 + ox, 16 + oy), (7 + ox, 14 + oy)], 0x9e9d24)
        i.line(9 + ox, 15 + oy, 19 + ox, 4 + oy, 0xffffff)


@icon('dard_nuee', 'insecte', True)
def _(i):
    for k in range(5):
        a = math.radians(-40 + k * 20)
        x1, y1 = 4 + math.cos(a) * 17, 12 + math.sin(a) * 17
        i.line(4, 12, x1, y1, 0xeceff1, 1)
        i.px(int(x1), int(y1), 0xffffff, True)
    i.circle(4, 12, 2.5, 0xc0ca33)
    evo_marks(i)


# ==================================================================== COMBAT

@icon('poing_karate', 'combat')
def _(i):
    fist(i, 13, 13)


@icon('mach_punch', 'combat', True)
def _(i):
    for y in (8, 12, 16):
        i.line(1, y, 7, y, 0xffe0b2)
    fist(i, 15, 13, 1.1)
    evo_marks(i)


# ==================================================================== SOL

@icon('os_merang', 'sol')
def _(i):
    bone(i, 5, 18, 18, 6)
    i.line(19, 17, 21, 14, 0xfff8e1)
    i.line(16, 20, 19, 19, 0xfff8e1)


@icon('seisme_d_os', 'sol', True)
def _(i):
    bone(i, 4, 18, 19, 5)
    bone(i, 4, 5, 19, 18)
    i.line(2, 22, 10, 20, 0x5d4037)
    i.line(10, 20, 14, 22, 0x5d4037)
    evo_marks(i)


# ==================================================================== VOL

@icon('tornade', 'vol')
def _(i):
    tornado(i, 12, 3, 21, 8)


@icon('ouragan', 'vol', True)
def _(i):
    tornado(i, 9, 3, 22, 7, 0xffffff, 0x9fa8da)
    tornado(i, 17, 8, 22, 4, 0xe8eaf6, 0x7986cb)
    for x, y in ((3, 8), (21, 6)):
        i.line(x, y, x + 2, y - 1, 0xffffff)
    evo_marks(i)


# ==================================================================== ACIER

def claw_mark(i, x0, y0, x1, y1, c=0xeceff1, edge=0x78909c):
    """Griffure : trait épais au milieu, effilé aux deux bouts."""
    n = 10
    for k in range(n + 1):
        t = k / n
        x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
        w = 1.4 * math.sin(math.pi * t) + 0.3
        i.circle(x + 0.6, y + 0.6, w + 0.5, edge)
    for k in range(n + 1):
        t = k / n
        x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
        i.circle(x, y, 1.2 * math.sin(math.pi * t) + 0.2, c)


@icon('griffe_acier', 'acier')
def _(i):
    # trois griffures d'acier en biais, avec étincelles
    for dx in (-5, 0, 5):
        claw_mark(i, 6 + dx, 4, 15 + dx, 20)
    i.sparkle(19, 6)
    i.sparkle(4, 19)


@icon('luminocanon', 'acier', True)
def _(i):
    # canon de lumière : rayon blanc-bleu qui part d'un éclat
    i.poly([(4, 19), (20, 5), (22, 8), (7, 21)], 0x90a4ae)
    i.poly([(5, 19), (20, 6), (21, 8), (7, 20)], 0xe3f2fd)
    i.line(6, 19, 20, 7, 0xffffff)
    star(i, 6, 18, 4.5, 0xffffff, 0.4)
    i.circle(6, 18, 1.5, 0xb3e5fc)
    i.sparkle(15, 15)
    evo_marks(i)


# ==================================================================== TÉNÈBRES

def crescent(i, cx, cy, r, ang, c=0x9575cd, light=0xd1c4e9):
    """Croissant de lune tranchant, ouvert vers `ang` + pi."""
    ox, oy = math.cos(ang + math.pi) * r * 0.5, math.sin(ang + math.pi) * r * 0.5
    for y in range(24):
        for x in range(24):
            px, py = x + 0.5, y + 0.5
            if (px - cx) ** 2 + (py - cy) ** 2 <= r * r and (px - cx - ox) ** 2 + (py - cy - oy) ** 2 > (r * 0.9) ** 2:
                edge = (px - cx) ** 2 + (py - cy) ** 2 > (r - 1.2) ** 2
                i.px(x, y, light if edge else c)


@icon('tranche_nuit', 'tenebres')
def _(i):
    # grande lame d'ombre en croissant de lune, traînée violette derrière
    crescent(i, 12, 12, 8.5, -0.75, 0x7e57c2, 0xd1c4e9)
    for x, y in ((5, 15), (7, 18), (4, 11)):
        i.px(x, y, 0x5e35b1)
    i.sparkle(20, 4)
    i.px(5, 6, 0xd1c4e9, True)


@icon('vibrobscur', 'tenebres', True)
def _(i):
    # ondes de ténèbres concentriques autour d'un cœur sombre
    i.ring(12, 13, 10, 8.5, 0x7e57c2)
    i.ring(12, 13, 7, 5.5, 0xb39ddb)
    i.circle(12, 13, 3.5, 0x311b92)
    i.circle(11, 12, 1.4, 0xd1c4e9)
    evo_marks(i)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, (fn, type_, evolved) in ICONS.items():
        ic = Icon()
        ic.badge(TYPE[type_], evolved)
        fn(ic)
        ic.finish().save(os.path.join(OUT, name + '.png'))
    print(len(ICONS), 'icônes écrites dans', os.path.normpath(OUT))
