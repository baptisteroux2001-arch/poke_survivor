"""
Dessine les icônes pixel art des objets (24×24) dans public/sprites/items/.

Chaque objet est construit à partir de formes simples (cercles, polygones, traits),
puis le script ajoute automatiquement le volume (bords clairs en haut à gauche,
sombres en bas à droite) et un contour coloré, comme dans les sprites Pokémon.

Lancer :  python3 scripts/dessiner-objets.py      (nécessite Pillow)
"""
import os
from PIL import Image

N = 24
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'sprites', 'items')


def hexrgb(c):
    return ((c >> 16) & 255, (c >> 8) & 255, c & 255)


def scale(rgb, f):
    if f >= 1:
        return tuple(min(255, int(v + (255 - v) * (f - 1))) for v in rgb)
    return tuple(int(v * f) for v in rgb)


class Icon:
    def __init__(self):
        self.p = [[None] * N for _ in range(N)]   # couleurs du dessin
        self.fx = [[None] * N for _ in range(N)]  # éclats ajoutés après le contour

    # ---------------------------------------------------------------- formes
    def px(self, x, y, c, fx=False):
        if 0 <= x < N and 0 <= y < N:
            (self.fx if fx else self.p)[y][x] = hexrgb(c) if isinstance(c, int) else c

    def circle(self, cx, cy, r, c):
        for y in range(N):
            for x in range(N):
                if (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r:
                    self.px(x, y, c)

    def ellipse(self, cx, cy, rx, ry, c):
        for y in range(N):
            for x in range(N):
                if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1:
                    self.px(x, y, c)

    def cut_ellipse(self, cx, cy, rx, ry):
        for y in range(N):
            for x in range(N):
                if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1:
                    self.p[y][x] = None

    def rect(self, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.px(x, y, c)

    def poly(self, pts, c):
        for y in range(N):
            for x in range(N):
                if inside(pts, x + 0.5, y + 0.5):
                    self.px(x, y, c)

    def line(self, x0, y0, x1, y1, c, w=1):
        steps = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
        for i in range(steps + 1):
            t = i / steps
            x = x0 + (x1 - x0) * t
            y = y0 + (y1 - y0) * t
            for dx in range(w):
                for dy in range(w):
                    self.px(int(round(x - (w - 1) / 2 + dx)), int(round(y - (w - 1) / 2 + dy)), c)

    def sparkle(self, x, y, big=False, c=0xffffff):
        self.px(x, y, c, True)
        for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            self.px(x + d[0], y + d[1], 0xfff6c2, True)
        if big:
            for d in ((2, 0), (-2, 0), (0, 2), (0, -2)):
                self.px(x + d[0], y + d[1], 0xffe36b, True)

    # ---------------------------------------------------------------- finitions
    def finish(self, shade=True):
        src = [row[:] for row in self.p]
        out = [row[:] for row in src]
        if shade:
            for y in range(N):
                for x in range(N):
                    c = src[y][x]
                    if c is None:
                        continue
                    up = y == 0 or src[y - 1][x] is None
                    left = x == 0 or src[y][x - 1] is None
                    down = y == N - 1 or src[y + 1][x] is None
                    right = x == N - 1 or src[y][x + 1] is None
                    if up or left:
                        out[y][x] = scale(c, 1.3)
                    elif down or right:
                        out[y][x] = scale(c, 0.75)
        # contour coloré (teinte sombre du pixel voisin)
        final = [row[:] for row in out]
        for y in range(N):
            for x in range(N):
                if src[y][x] is not None:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < N and 0 <= ny < N and src[ny][nx] is not None:
                        final[y][x] = scale(src[ny][nx], 0.3)
                        break
        for y in range(N):
            for x in range(N):
                if self.fx[y][x] is not None:
                    final[y][x] = self.fx[y][x]
        img = Image.new('RGBA', (N, N), (0, 0, 0, 0))
        for y in range(N):
            for x in range(N):
                if final[y][x] is not None:
                    img.putpixel((x, y), final[y][x] + (255,))
        return img


def inside(pts, x, y):
    n = len(pts)
    ok = False
    j = n - 1
    for i in range(n):
        xi, yi = pts[i]
        xj, yj = pts[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            ok = not ok
        j = i
    return ok


ICONS = {}


def icon(name):
    def deco(fn):
        ICONS[name] = fn
        return fn
    return deco


# ==================================================================== objets de base

@icon('bandeau_choix')
def _(i):
    # bandeau rouge en anneau, noué sur le côté, deux pans qui pendent
    i.ellipse(11, 9, 10, 5.5, 0xe0383a)
    i.cut_ellipse(11, 8.5, 7, 3)
    i.line(4, 11, 18, 11, 0xff8a6a)
    i.poly([(17, 11), (20, 11), (22, 21), (19, 20)], 0xc62828)
    i.poly([(17, 11), (15, 12), (13, 21), (16, 21)], 0xd33533)
    i.circle(18, 11, 2.3, 0xb71c1c)
    i.px(17, 10, 0xff8a6a, True)


@icon('vive_griffe')
def _(i):
    # trois griffes claires sur un socle doré
    for k, x in enumerate((6, 11, 16)):
        i.poly([(x, 16), (x + 3, 16), (x + 4, 7 - k % 2), (x + 6, 3 + k % 2), (x + 3, 6), (x + 1, 10)], 0xdff3ff)
    i.ellipse(12, 18.5, 9, 3.5, 0xf2b233)
    i.rect(6, 18, 18, 18, 0xffe08a)
    i.circle(12, 18.5, 1.6, 0x4fc3f7)


@icon('lentilscope')
def _(i):
    # lentille de visée : verre bleu, monture rouge, poignée
    i.line(15, 15, 21, 21, 0x6d4c41, 3)
    i.circle(10, 10, 8, 0xd32f2f)
    i.circle(10, 10, 6, 0x81d4fa)
    i.circle(10, 10, 3.5, 0x4fc3f7)
    i.line(10, 3, 10, 17, 0x1e88e5)
    i.line(3, 10, 17, 10, 0x1e88e5)
    i.px(7, 6, 0xffffff, True)
    i.px(6, 7, 0xffffff, True)


@icon('ceinture_pro')
def _(i):
    # ceinture noire roulée, boucle dorée
    i.ellipse(12, 12, 10, 7, 0x37373f)
    i.ellipse(12, 12, 7, 4, 0x22222a)
    i.ellipse(12, 12, 5.5, 2.5, None or 0x37373f)
    i.rect(10, 8, 16, 16, 0xf6c33b)
    i.rect(12, 10, 14, 14, 0x37373f)
    i.rect(13, 11, 13, 13, 0xf6c33b)
    i.poly([(16, 15), (22, 18), (21, 20), (15, 17)], 0x4a4a55)


@icon('grosse_racine')
def _(i):
    # racine noueuse et petite pousse
    i.poly([(9, 4), (14, 4), (15, 10), (13, 16), (16, 21), (12, 21), (10, 16), (9, 10)], 0x8d6e63)
    i.line(10, 14, 4, 19, 0x7b5e57, 2)
    i.line(13, 13, 20, 17, 0x7b5e57, 2)
    i.line(9, 9, 5, 11, 0x7b5e57, 1)
    i.line(14, 9, 19, 8, 0x7b5e57, 1)
    i.ellipse(8.5, 3.5, 3.5, 2, 0x66bb6a)
    i.ellipse(15, 2.8, 3, 1.8, 0x81c784)
    i.rect(11, 3, 12, 5, 0x558b2f)


@icon('lunettes_choix')
def _(i):
    # lunettes rondes, monture noire
    i.circle(7, 12, 5.5, 0x263238)
    i.circle(17, 12, 5.5, 0x263238)
    i.circle(7, 12, 4, 0x90caf9)
    i.circle(17, 12, 4, 0x90caf9)
    i.rect(11, 10, 13, 11, 0x263238)
    i.line(1, 10, 2, 8, 0x263238)
    i.line(22, 10, 21, 8, 0x263238)
    for x, y in ((5, 10), (6, 9), (15, 10), (16, 9)):
        i.px(x, y, 0xffffff, True)


@icon('roche_lumiere')
def _(i):
    # pierre grise d'où sort un cristal lumineux
    i.poly([(3, 20), (5, 13), (10, 10), (17, 11), (21, 15), (21, 20)], 0x8d8d99)
    i.poly([(9, 13), (11, 3), (14, 2), (15, 12)], 0xffe066)
    i.poly([(14, 14), (17, 6), (19, 7), (18, 14)], 0xfff3a6)
    i.line(12, 4, 12, 11, 0xfffbe0)
    i.sparkle(6, 5)


@icon('de_pipe')
def _(i):
    # dé en perspective
    i.poly([(4, 8), (12, 4), (20, 8), (12, 12)], 0xffffff)
    i.poly([(4, 8), (12, 12), (12, 21), (4, 17)], 0xdedede)
    i.poly([(12, 12), (20, 8), (20, 17), (12, 21)], 0xc4c4cc)
    for x, y in ((12, 8),):
        i.px(x, y, 0xd32f2f, True)
    for x, y in ((6, 12), (8, 14), (10, 16)):
        i.px(x, y, 0x263238, True)
    for x, y in ((14, 13), (18, 11), (14, 17), (18, 15)):
        i.px(x, y, 0x263238, True)


@icon('balle_rebond')
def _(i):
    # balle en caoutchouc à rayures
    i.circle(12, 12, 9, 0xff7043)
    i.poly([(3, 11), (21, 7), (21, 11), (3, 15)], 0xffd54f)
    i.poly([(4, 17), (20, 13), (19, 16), (6, 19)], 0x29b6f6)
    i.circle(8, 8, 1.6, 0xffffff)


@icon('griffe_rasoir')
def _(i):
    # griffe sombre aux crochets acérés
    i.poly([(4, 20), (8, 12), (6, 3), (11, 9), (12, 14), (9, 20)], 0x5e35b1)
    i.poly([(10, 20), (13, 11), (13, 2), (17, 9), (16, 15), (14, 20)], 0x4527a0)
    i.poly([(15, 20), (18, 13), (21, 6), (21, 13), (19, 20)], 0x5e35b1)
    i.rect(4, 19, 19, 21, 0x311b92)
    i.line(7, 5, 9, 10, 0xd1c4e9)
    i.line(14, 4, 15, 9, 0xd1c4e9)


@icon('mouchoir_choix')
def _(i):
    # écharpe bleue enroulée, rayures claires, deux pans à franges
    i.ellipse(12, 8, 9.5, 5, 0x1e88e5)
    i.cut_ellipse(12, 7, 6, 2.5)
    for x in (6, 10, 14, 18):
        i.line(x, 10, x + 1, 12, 0x90caf9)
    i.poly([(13, 11), (17, 11), (18, 20), (14, 20)], 0x1976d2)
    i.poly([(10, 11), (13, 11), (12, 19), (8, 18)], 0x1565c0)
    i.line(14, 15, 17, 15, 0x90caf9)
    i.line(9, 14, 12, 14, 0x90caf9)
    for x in (8, 10, 14, 16, 18):
        i.px(x, 21 if x < 13 else 22, 0x0d47a1)


@icon('baie_sitrus')
def _(i):
    # baie jaune ronde, motif et feuilles
    i.circle(12, 14, 8, 0xfdd835)
    i.line(12, 7, 12, 21, 0xf9a825)
    i.line(6, 11, 18, 17, 0xf9a825)
    i.line(6, 17, 18, 11, 0xf9a825)
    i.ellipse(8, 5, 4, 2, 0x43a047)
    i.ellipse(16, 5, 4, 2, 0x66bb6a)
    i.rect(11, 4, 12, 7, 0x2e7d32)


@icon('restes')
def _(i):
    # trognon de pomme
    i.ellipse(12, 6, 6.5, 4, 0xe53935)
    i.ellipse(12, 18, 6.5, 4, 0xe53935)
    i.ellipse(12, 12, 3.2, 5, 0xfff3c4)
    i.px(11, 10, 0x5d4037)
    i.px(13, 13, 0x5d4037)
    i.line(12, 1, 13, 3, 0x6d4c41)
    i.ellipse(16, 1.8, 2.5, 1.2, 0x66bb6a)


@icon('evoluroc')
def _(i):
    # grappe de cristaux violets
    i.poly([(5, 21), (4, 12), (7, 7), (10, 12), (10, 21)], 0x8e24aa)
    i.poly([(9, 21), (9, 9), (12, 2), (15, 9), (15, 21)], 0xab47bc)
    i.poly([(14, 21), (15, 12), (18, 8), (20, 13), (19, 21)], 0x7b1fa2)
    i.line(12, 4, 12, 18, 0xe1bee7)
    i.line(6, 10, 6, 18, 0xce93d8)
    i.rect(3, 20, 21, 21, 0x6a1b9a)


@icon('grelot_coque')
def _(i):
    # coquillage nacré et petit grelot
    i.poly([(3, 15), (12, 3), (21, 15), (12, 19)], 0xffccbc)
    for x in (7, 12, 17):
        i.line(12, 4, x, 17, 0xff8a65)
    i.circle(12, 19.5, 3, 0xffd54f)
    i.px(12, 20, 0x5d4037, True)
    i.px(11, 18, 0xffffff, True)


@icon('aimant')
def _(i):
    # aimant en U rouge, pointes grises
    i.circle(12, 10, 9, 0xe53935)
    i.circle(12, 10, 4.5, None) if False else None
    for y in range(N):
        for x in range(N):
            if (x + 0.5 - 12) ** 2 + (y + 0.5 - 10) ** 2 <= 4.5 ** 2 or (y >= 10 and 8 <= x <= 15):
                i.p[y][x] = None
    i.rect(3, 10, 7, 16, 0xe53935)
    i.rect(16, 10, 20, 16, 0xe53935)
    for y in range(N):
        for x in range(N):
            if y > 16:
                i.p[y][x] = None
    i.rect(3, 16, 7, 20, 0xcfd8dc)
    i.rect(16, 16, 20, 20, 0xcfd8dc)


@icon('oeuf_chance')
def _(i):
    # œuf blanc tacheté de rouge
    i.ellipse(12, 13, 7.5, 9.5, 0xfffdf5)
    i.ellipse(9, 11, 2, 1.5, 0xef5350)
    i.ellipse(15, 15, 2.2, 1.6, 0xef5350)
    i.ellipse(11, 18, 1.5, 1, 0xef9a9a)
    i.ellipse(15, 8, 1.4, 1, 0xef9a9a)


@icon('piece_rune')
def _(i):
    # pièce dorée gravée, cordon rouge
    i.line(4, 2, 12, 6, 0xc62828)
    i.line(20, 2, 12, 6, 0xc62828)
    i.circle(12, 14, 8, 0xf6c33b)
    i.circle(12, 14, 6, 0xffd54f)
    i.line(12, 10, 12, 18, 0xb8860b)
    i.line(9, 12, 15, 16, 0xb8860b)
    i.line(9, 16, 12, 13, 0xb8860b)


@icon('trefle')
def _(i):
    # trèfle à trois feuilles
    for cx, cy in ((12, 6), (7, 12), (17, 12)):
        i.circle(cx - 1.5, cy, 3, 0x43a047)
        i.circle(cx + 1.5, cy, 3, 0x43a047)
    i.circle(12, 10, 2, 0x66bb6a)
    i.line(12, 12, 15, 22, 0x2e7d32, 2)
    i.line(12, 6, 12, 9, 0xa5d6a7)


@icon('poudre_claire')
def _(i):
    # petite bourse de poudre scintillante
    i.ellipse(12, 15, 7, 6, 0xd7ccc8)
    i.poly([(9, 9), (15, 9), (14, 6), (10, 6)], 0xbcaaa4)
    i.rect(9, 8, 15, 9, 0x8d6e63)
    i.ellipse(12, 5, 4, 1.5, 0xffffff)
    i.sparkle(6, 3)
    i.sparkle(18, 4)
    i.px(14, 1, 0xffffff, True)


# ==================================================================== évolutions max

@icon('orbe_vie')
def _(i):
    i.circle(12, 12, 9.5, 0x6a1b4d)
    i.circle(12, 12, 7.5, 0xad1457)
    i.ellipse(10, 11, 4, 2.5, 0xec407a)
    i.line(7, 15, 12, 12, 0xf8bbd0)
    i.line(12, 12, 17, 9, 0xf48fb1)
    i.circle(8.5, 8, 1.5, 0xffffff)
    i.sparkle(20, 3, True)


@icon('griffe_eclair')
def _(i):
    for k, x in enumerate((5, 10, 15)):
        i.poly([(x, 16), (x + 3, 16), (x + 4, 7 - k % 2), (x + 6, 3 + k % 2), (x + 3, 6), (x + 1, 10)], 0xfff176)
    i.ellipse(11, 18.5, 9, 3.5, 0xffb300)
    i.poly([(19, 7), (23, 7), (20, 12), (23, 12), (17, 21), (19, 14), (16, 14)], 0x4fc3f7)
    i.sparkle(3, 4, True)


@icon('oeil_percant')
def _(i):
    i.poly([(1, 12), (6, 6), (12, 4), (18, 6), (23, 12), (18, 18), (12, 20), (6, 18)], 0xfafafa)
    i.circle(12, 12, 6, 0xff8f00)
    i.circle(12, 12, 4, 0xffca28)
    i.ellipse(12, 12, 1.2, 3.5, 0x1a1a1a)
    i.px(10, 9, 0xffffff, True)
    i.sparkle(21, 3, True)


@icon('ceinture_force')
def _(i):
    i.ellipse(12, 12, 10.5, 7.5, 0xc62828)
    i.ellipse(12, 12, 7, 4, 0x8e0000)
    i.ellipse(12, 12, 5.5, 2.5, 0xc62828)
    i.poly([(12, 5), (14, 10), (19, 10), (15, 13), (17, 18), (12, 15), (7, 18), (9, 13), (5, 10), (10, 10)], 0xffd54f)
    i.sparkle(20, 3, True)


@icon('racine_ancestrale')
def _(i):
    i.poly([(9, 6), (14, 6), (15, 11), (13, 16), (16, 22), (12, 22), (10, 16), (9, 11)], 0xd4a017)
    i.line(10, 15, 3, 20, 0xc79100, 2)
    i.line(13, 14, 21, 19, 0xc79100, 2)
    i.line(12, 8, 12, 19, 0xfff3a6)
    for cx, cy, c in ((6, 4, 0x43a047), (12, 2.5, 0x66bb6a), (18, 4, 0x43a047)):
        i.ellipse(cx, cy, 3.5, 2, c)
    i.sparkle(3, 11, True)
    i.sparkle(21, 10)


@icon('lunettes_filtre')
def _(i):
    i.poly([(1, 9), (23, 9), (22, 15), (14, 16), (12, 14), (10, 16), (2, 15)], 0x37474f)
    i.poly([(3, 10), (21, 10), (20, 14), (14, 14), (12, 12), (10, 14), (4, 14)], 0xe040fb)
    i.line(4, 11, 9, 11, 0xf8bbd0)
    i.line(14, 11, 19, 11, 0xf8bbd0)
    i.sparkle(20, 4, True)


@icon('prisme_lumiere')
def _(i):
    i.poly([(12, 2), (21, 19), (3, 19)], 0xe0f7fa)
    i.poly([(12, 5), (17, 16), (12, 16)], 0xb2ebf2)
    for k, c in enumerate((0xef5350, 0xffb74d, 0xfff176, 0x81c784, 0x64b5f6, 0xba68c8)):
        i.line(14 + k * 0.6, 13 + k, 23, 15 + k * 1.3, c)
    i.sparkle(5, 4, True)


@icon('de_truque')
def _(i):
    i.poly([(4, 8), (12, 4), (20, 8), (12, 12)], 0xffe082)
    i.poly([(4, 8), (12, 12), (12, 21), (4, 17)], 0xffca28)
    i.poly([(12, 12), (20, 8), (20, 17), (12, 21)], 0xf9a825)
    i.px(12, 8, 0xd32f2f, True)
    i.px(10, 7, 0xd32f2f, True)
    i.px(14, 9, 0xd32f2f, True)
    for x, y in ((6, 11), (10, 13), (6, 15), (10, 17), (8, 14)):
        i.px(x, y, 0xb71c1c, True)
    for x, y in ((14, 13), (18, 11), (14, 17), (18, 15), (16, 14), (16, 12)):
        i.px(x, y, 0xb71c1c, True)
    i.sparkle(21, 3, True)


@icon('super_balle')
def _(i):
    i.circle(12, 12, 9.5, 0xfafafa)
    for y in range(N):
        for x in range(N):
            if i.p[y][x] is not None and y < 12:
                i.p[y][x] = hexrgb(0x1e88e5)
    i.poly([(5, 6), (8, 4), (9, 10), (6, 10)], 0xe53935)
    i.poly([(19, 6), (16, 4), (15, 10), (18, 10)], 0xe53935)
    i.rect(3, 11, 21, 12, 0x263238)
    i.circle(12, 12, 3, 0x263238)
    i.circle(12, 12, 1.8, 0xffffff)
    i.sparkle(21, 2, True)


@icon('croc_rasoir')
def _(i):
    # grand croc recourbé planté dans une gencive rouge
    i.poly([(6, 3), (17, 3), (16, 7), (7, 7)], 0xc62828)
    i.poly([(8, 6), (16, 6), (16, 11), (14, 17), (10, 22), (11, 15), (9, 10)], 0xfafafa)
    i.line(11, 8, 11, 15, 0xffffff)
    i.line(14, 8, 13, 14, 0xcfd8dc)
    i.px(10, 21, 0xb0bec5)
    i.sparkle(20, 14, True)


@icon('plume_vent')
def _(i):
    i.poly([(4, 21), (9, 13), (14, 6), (20, 2), (18, 9), (13, 15), (7, 19)], 0x80deea)
    i.poly([(9, 15), (15, 8), (19, 4), (14, 12)], 0xe0f7fa)
    i.line(4, 21, 17, 5, 0x00838f)
    i.line(2, 8, 6, 8, 0xb2ebf2)
    i.line(1, 12, 4, 12, 0xb2ebf2)
    i.sparkle(20, 15, True)


@icon('baie_enigma')
def _(i):
    i.circle(12, 14, 8, 0x8e1b3a)
    i.ellipse(9, 12, 3, 2, 0xc2185b)
    i.px(14, 17, 0xff80ab)
    i.px(10, 18, 0xff80ab)
    i.poly([(6, 8), (9, 1), (12, 7)], 0x2e7d32)
    i.poly([(12, 7), (15, 0), (18, 8)], 0x388e3c)
    i.sparkle(20, 4, True)


@icon('lait_meumeu')
def _(i):
    i.rect(9, 2, 15, 4, 0x1565c0)
    i.poly([(9, 5), (15, 5), (17, 9), (17, 21), (7, 21), (7, 9)], 0xfafafa)
    i.rect(7, 12, 17, 17, 0x42a5f5)
    i.circle(12, 14.5, 2, 0xfafafa)
    i.px(12, 14, 0x263238, True)
    i.sparkle(20, 4, True)


@icon('gilet_assaut')
def _(i):
    i.poly([(5, 4), (9, 3), (12, 7), (15, 3), (19, 4), (21, 9), (19, 21), (5, 21), (3, 9)], 0x8d2b2b)
    i.poly([(9, 3), (12, 7), (15, 3), (13, 21), (11, 21)], 0x4e342e)
    i.rect(5, 12, 19, 13, 0x212121)
    i.rect(10, 11, 14, 14, 0xffca28)
    i.sparkle(21, 2, True)


@icon('coque_cristal')
def _(i):
    i.poly([(2, 16), (12, 2), (22, 16), (12, 20)], 0xb3e5fc)
    for x in (6, 12, 18):
        i.line(12, 3, x, 18, 0x4fc3f7)
    i.circle(12, 20, 3, 0xe1f5fe)
    i.sparkle(5, 5, True)
    i.sparkle(19, 6)


@icon('aimant_polaire')
def _(i):
    i.circle(12, 10, 9, 0x1e88e5)
    for y in range(N):
        for x in range(N):
            if (x + 0.5 - 12) ** 2 + (y + 0.5 - 10) ** 2 <= 4.5 ** 2 or (y >= 10 and 8 <= x <= 15) or y > 16:
                i.p[y][x] = None
    for y in range(0, 10):
        for x in range(12, N):
            if i.p[y][x] is not None:
                i.p[y][x] = hexrgb(0xe53935)
    i.rect(3, 10, 7, 16, 0x1e88e5)
    i.rect(16, 10, 20, 16, 0xe53935)
    i.rect(3, 17, 7, 20, 0xe3f2fd)
    i.rect(16, 17, 20, 20, 0xe3f2fd)
    i.line(9, 15, 11, 18, 0xfff176)
    i.line(11, 18, 13, 15, 0xfff176)
    i.line(13, 15, 15, 18, 0xfff176)
    i.sparkle(21, 2, True)


@icon('oeuf_royal')
def _(i):
    i.ellipse(12, 15, 7, 8.5, 0xffd54f)
    i.ellipse(9.5, 13, 2, 3, 0xfff59d)
    i.poly([(6, 7), (8, 2), (10, 5), (12, 1), (14, 5), (16, 2), (18, 7)], 0xffb300)
    i.px(12, 4, 0xe53935, True)
    i.px(8, 5, 0x42a5f5, True)
    i.px(16, 5, 0x42a5f5, True)
    i.sparkle(21, 12, True)


@icon('pepite')
def _(i):
    i.poly([(3, 15), (6, 8), (11, 5), (17, 6), (21, 11), (20, 18), (12, 21), (6, 19)], 0xffc107)
    i.ellipse(10, 10, 3.5, 2, 0xfff59d)
    i.px(16, 15, 0xc79100)
    i.px(8, 16, 0xc79100)
    i.sparkle(19, 4, True)
    i.sparkle(4, 4)


@icon('trefle_quatre')
def _(i):
    for cx, cy in ((7, 7), (17, 7), (7, 15), (17, 15)):
        i.circle(cx, cy, 4.2, 0x2e9e44)
    i.circle(12, 11, 3, 0x66bb6a)
    for x0, y0, x1, y1 in ((12, 11, 6, 5), (12, 11, 18, 5), (12, 11, 6, 17), (12, 11, 18, 17)):
        i.line(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2, 0xa5d6a7)
    i.line(13, 14, 17, 23, 0x1b5e20, 2)
    i.sparkle(21, 2, True)


@icon('brume_mystique')
def _(i):
    i.circle(12, 12, 9, 0x7e57c2)
    i.ellipse(12, 9, 7, 3, 0xb39ddb)
    i.ellipse(11, 14, 6, 2.5, 0x9575cd)
    i.ellipse(13, 17, 4, 1.5, 0xd1c4e9)
    i.circle(8, 8, 1.4, 0xffffff)
    i.sparkle(20, 3, True)
    i.sparkle(3, 19)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, fn in ICONS.items():
        ic = Icon()
        fn(ic)
        ic.finish().save(os.path.join(OUT, name + '.png'))
    print(len(ICONS), 'icônes écrites dans', os.path.normpath(OUT))
