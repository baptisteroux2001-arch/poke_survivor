"""
Petit moteur de dessin pixel art (24×24) partagé par les scripts d'icônes.

On dessine avec des formes simples (cercles, polygones, traits) ; `finish()` ajoute
le volume (bords clairs en haut à gauche, sombres en bas à droite) et un contour
coloré, comme dans les sprites Pokémon. Un « badge » (fond d'icône) peut être
placé derrière le dessin.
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
        self.bg = [[None] * N for _ in range(N)]  # badge de fond (derrière le dessin)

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

    def ring(self, cx, cy, r_out, r_in, c):
        for y in range(N):
            for x in range(N):
                d = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2
                if r_in * r_in < d <= r_out * r_out:
                    self.px(x, y, c)

    def badge(self, color, evolved=False):
        """Fond d'icône d'attaque : carré arrondi de la couleur du type (doré si évolution max)."""
        base = hexrgb(color)
        rim = hexrgb(0xffd54f) if evolved else scale(base, 0.85)
        edge = hexrgb(0x5c3d00) if evolved else scale(base, 0.25)
        for y in range(N):
            for x in range(N):
                # carré arrondi de 0 à 23, coins de rayon 4
                cx = min(max(x, 4), 19)
                cy = min(max(y, 4), 19)
                d = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
                if d > 4.2:
                    continue
                if d > 3.3 or x in (0, 23) or y in (0, 23):
                    self.bg[y][x] = edge
                elif d > 2.4 or x in (1, 22) or y in (1, 22) or (evolved and (d > 1.6 or x in (2, 21) or y in (2, 21))):
                    self.bg[y][x] = rim
                else:
                    f = 0.62 - 0.22 * (y / N)
                    self.bg[y][x] = scale(base, f * (1.25 if evolved else 1))
        if evolved:
            for x, y in ((2, 2), (21, 21)):
                self.bg[y][x] = hexrgb(0xfff6c2)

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
                c = final[y][x] if final[y][x] is not None else self.bg[y][x]
                if c is not None:
                    img.putpixel((x, y), c + (255,))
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


