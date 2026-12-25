"""
Dessine les effets d'attaque en pixel art (planches d'animation) dans public/sprites/fx/.

Les effets sont dessinés en niveaux de clair (blanc → gris) : le jeu les teinte avec la
couleur du type de l'attaque (sauf quelques-uns, déjà en couleurs : jet de feu, vent mauvais). Chaque planche = images côte à côte, de même taille.

Lancer :  python3 scripts/dessiner-effets.py      (nécessite Pillow)
"""
import math
import os
import random
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'sprites', 'fx')
W = (255, 255, 255, 255)
L = (225, 225, 225, 255)
M = (180, 180, 180, 255)
D = (120, 120, 120, 255)
K = (70, 70, 70, 255)


def sheet(name, frames, fw, fh, draw):
    # une planche trop large pour la planche de la partie (voir gfx/atlas.ts) est coupée en plusieurs lignes
    cols = min(frames, max(1, 640 // fw))
    img = Image.new('RGBA', (fw * cols, fh * math.ceil(frames / cols)), (0, 0, 0, 0))
    for f in range(frames):
        fr = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))
        draw(fr, f, frames)
        img.paste(fr, (f % cols * fw, f // cols * fh))
    img.save(os.path.join(OUT, name + '.png'))
    return name, frames, fw, fh


def put(im, x, y, c):
    x, y = int(round(x)), int(round(y))
    if 0 <= x < im.width and 0 <= y < im.height:
        im.putpixel((x, y), c)


def disc(im, cx, cy, r, c):
    for y in range(im.height):
        for x in range(im.width):
            if (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r:
                im.putpixel((x, y), c)


def ring(im, cx, cy, r, w, c, dither=False):
    for y in range(im.height):
        for x in range(im.width):
            d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
            if r - w <= d <= r and (not dither or (x + y) % 2 == 0 or d > r - w * 0.5):
                im.putpixel((x, y), c)


# ---------------------------------------------------------------- explosion (frappes, mines, impacts)
def explosion(im, f, n):
    rnd = random.Random(7)
    t = (f + 1) / n
    c = im.width / 2
    if f < 2:
        disc(im, c, c, 4 + f * 4, W)
        disc(im, c, c, 2 + f * 3, L)
    ring(im, c, c, 5 + t * 10, 2 + (1 - t) * 3, L if f < 3 else M, dither=f >= 3)
    for k in range(10):
        a = k / 10 * math.tau + rnd.random() * 0.3
        d = 4 + t * 12 + rnd.random() * 2
        col = W if f < 2 else (M if f < 4 else D)
        put(im, c + math.cos(a) * d, c + math.sin(a) * d, col)
        if f < 3:
            put(im, c + math.cos(a) * (d - 1), c + math.sin(a) * (d - 1), L)


# ---------------------------------------------------------------- éclair vertical
def bolt(im, f, n):
    rnd = random.Random(3 + f)
    x = im.width / 2
    y = 0
    while y < im.height:
        ny = y + rnd.randint(4, 8)
        nx = min(im.width - 4, max(3, x + rnd.randint(-4, 4)))
        steps = max(1, int(ny - y))
        for s in range(steps + 1):
            px = x + (nx - x) * s / steps
            py = y + s
            put(im, px - 1, py, L)
            put(im, px, py, W)
            put(im, px + 1, py, L)
            put(im, px + 2, py, M)
        x, y = nx, ny


# ---------------------------------------------------------------- météore (avec traînée)
def meteor(im, f, n):
    c = 15
    for k in range(6):
        r = 4.5 - k * 0.7
        disc(im, c - 2 - k * 2.2 + (f % 2) * 0.5, c - 2 - k * 2.2, max(0.8, r), L if k < 2 else M if k < 4 else D)
    disc(im, c + 3, c + 3, 5.5, K)
    disc(im, c + 3, c + 3, 4.5, M)
    disc(im, c + 2, c + 2, 2.5, L)
    put(im, c + 1, c + 1, W)


# ---------------------------------------------------------------- anneau d'onde (auras pulsées)
def pulse_ring(im, f, n):
    c = im.width / 2
    ring(im, c, c, 31, 3, W)
    ring(im, c, c, 28, 2, L, dither=True)
    for k in range(16):
        a = k / 16 * math.tau + f * 0.2
        put(im, c + math.cos(a) * 30, c + math.sin(a) * 30, W if k % 2 else M)


# ---------------------------------------------------------------- zone permanente (motif tramé)
def aura(im, f, n):
    c = im.width / 2
    for y in range(im.height):
        for x in range(im.width):
            d = math.hypot(x + 0.5 - c, y + 0.5 - c)
            if d > 31:
                continue
            if d > 29:
                im.putpixel((x, y), L)
            elif d > 26 and (x + y + f) % 2 == 0:
                im.putpixel((x, y), M)
            elif (x * 3 + y * 5 + f * 7) % 23 == 0 and d < 25:
                im.putpixel((x, y), L)
            elif (x + y) % 4 == 0 and (x - y) % 4 == 0 and d < 26:
                im.putpixel((x, y), D)


# ---------------------------------------------------------------- flamme (traînées, lance-flammes, anneau)
def flame(im, f, n):
    """Flamme : pointue en haut, large et arrondie en bas, cœur blanc, petite langue qui ondule."""
    w, h = im.width, im.height
    sway = [0, 1, 0, -1][f % 4]
    for y in range(h):
        t = y / (h - 1)
        half = (w / 2 - 0.5) * math.sqrt(t) * (1 - max(0.0, (t - 0.8) / 0.2) ** 2 * 0.6)
        cx = w / 2 + sway * (1 - t) * 1.5
        for x in range(w):
            dx = abs(x + 0.5 - cx)
            if dx <= half:
                c = W if dx < half * 0.4 and t > 0.5 else L if dx < half * 0.75 else M
                im.putpixel((x, y), c)
    put(im, w / 2 + sway * 2, 0, L)


# ---------------------------------------------------------------- flaque (poison, eau…) avec bulles
def puddle(im, f, n):
    c = im.width / 2
    for y in range(im.height):
        for x in range(im.width):
            d = ((x + 0.5 - c) / 14) ** 2 + ((y + 0.5 - c - 3) / 9) ** 2
            if d <= 1:
                im.putpixel((x, y), M if d > 0.7 else L)
    for k, (bx, by) in enumerate(((10, 14), (20, 17), (15, 20))):
        if (f + k) % 3 != 2:
            disc(im, bx, by - (f + k) % 3, 1.6, W)


# ---------------------------------------------------------------- coup tranchant en arc (fouets, poings)
def slash(im, f, n):
    """Croissant épais et effilé aux pointes : tranchant blanc à l'extérieur, dégradé vers l'intérieur,
    traînée tramée derrière ; la dernière image se dissipe."""
    c = im.width / 2
    t = (f + 1) / n
    span = 0.35 + 0.85 * min(1, t * 1.25)
    for y in range(im.height):
        for x in range(im.width):
            dx, dy = x + 0.5 - c, y + 0.5 - c
            d = math.hypot(dx, dy)
            a = math.atan2(dy, dx)
            if abs(a) > span:
                continue
            taper = 1 - (abs(a) / span) ** 2
            outer = 22.5
            thick = 1.5 + 6.5 * taper
            if not (outer - thick <= d <= outer):
                # traînée tramée à l'intérieur du croissant
                if outer - thick - 4 <= d < outer - thick and (x + y) % 2 == 0 and taper > 0.3:
                    im.putpixel((x, y), M)
                continue
            k = (outer - d) / thick
            col = W if k < 0.3 else L if k < 0.65 else M
            if f == n - 1 and (x + y) % 2:
                continue
            im.putpixel((x, y), col)
    # étincelles au bout de l'arc
    if 0 < f < n - 1:
        for sgn in (-1, 1):
            a = sgn * span
            put(im, c + math.cos(a) * 21, c + math.sin(a) * 21, W)
            put(im, c + math.cos(a * 1.08) * 23, c + math.sin(a * 1.08) * 23, L)


# ---------------------------------------------------------------- tronçon de rayon (se répète)
def beam(im, f, n):
    h = im.height
    for x in range(im.width):
        wob = int(1.5 * math.sin((x + f * 4) / 16 * math.tau))
        for y in range(h):
            d = abs(y + 0.5 - h / 2 - wob * 0.3)
            if d < 2:
                im.putpixel((x, y), W)
            elif d < 4:
                im.putpixel((x, y), L)
            elif d < 6 and (x + y + f) % 2 == 0:
                im.putpixel((x, y), M)
        if (x * 7 + f * 3) % 11 == 0:
            put(im, x, h / 2 + 6 * (1 if x % 2 else -1), W)


# ---------------------------------------------------------------- vague (crête d'écume)
def wave(im, f, n):
    """Front de vague : crête d'écume blanche qui ondule, corps en bandes de clair, reflets,
    arrière tramé qui s'efface (la vague avance vers le haut de l'image)."""
    w, h = im.width, im.height
    for x in range(w):
        t = x / w
        crest = h * (0.28 + 0.18 * math.sin(t * math.pi * 2 + f * 0.8) + 0.05 * math.sin(t * math.pi * 6 - f * 1.3))
        for y in range(h):
            if y < crest:
                continue
            k = (y - crest) / max(1, h - crest)
            if k < 0.12:
                col = W
            elif k < 0.3:
                col = L
            elif k < 0.6:
                col = M
            else:
                # arrière de la vague : trame de plus en plus clairsemée
                if (x + y + f) % 2 or (k > 0.85 and (x + 2 * y) % 4):
                    continue
                col = D
            im.putpixel((x, y), col)
        # écume au-dessus de la crête et reflets dans le corps
        if (x + f * 3) % 6 == 0:
            put(im, x, crest - 1, W)
            put(im, x + 1, crest - 2, L)
        if (x * 5 + f * 7) % 13 == 0:
            put(im, x, crest + (h - crest) * 0.45, L)
            put(im, x + 1, crest + (h - crest) * 0.45, L)


# ---------------------------------------------------------------- cible d'avertissement
def target(im, f, n):
    c = im.width / 2
    for k in range(24):
        a = k / 24 * math.tau + f * 0.13
        if k % 3 == 2:
            continue
        put(im, c + math.cos(a) * 14.5, c + math.sin(a) * 14.5, W)
        put(im, c + math.cos(a) * 13.5, c + math.sin(a) * 13.5, L)
    for d in (-1, 1):
        for k in range(3, 7):
            put(im, c + d * k, c, M)
            put(im, c, c + d * k, M)


# ---------------------------------------------------------------- petit nuage (impacts au sol)
def puff(im, f, n):
    c = im.width / 2
    r = 3 + f * 1.6
    for (dx, dy) in ((-2, 0), (2, 0), (0, -2), (0, 1)):
        disc(im, c + dx * (1 + f * 0.4), c + dy * (1 + f * 0.4), r * 0.7, L if f < 2 else M)
    if f >= 2:
        for y in range(im.height):
            for x in range(im.width):
                if (x + y + f) % 2 == 0:
                    im.putpixel((x, y), (0, 0, 0, 0))


# ==================================================================== impacts des boss de la Ligue
# Dessinés dans les 5 tons W, L, M, D, K : le jeu les colorie avec une vraie palette (voir gfx/palette.ts).

def tri(im, a, b, c, col):
    xs = [p[0] for p in (a, b, c)]
    ys = [p[1] for p in (a, b, c)]
    for y in range(int(min(ys)), int(max(ys)) + 1):
        for x in range(int(min(xs)), int(max(xs)) + 1):
            px, py = x + 0.5, y + 0.5
            s1 = (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])
            s2 = (c[0] - b[0]) * (py - b[1]) - (c[1] - b[1]) * (px - b[0])
            s3 = (a[0] - c[0]) * (py - c[1]) - (a[1] - c[1]) * (px - c[0])
            if (s1 >= 0 and s2 >= 0 and s3 >= 0) or (s1 <= 0 and s2 <= 0 and s3 <= 0):
                put(im, x, y, col)


def outline(im, col=K):
    """Contour sombre d'un pixel autour du dessin."""
    src = im.copy()
    for y in range(im.height):
        for x in range(im.width):
            if src.getpixel((x, y))[3]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if 0 <= x + dx < im.width and 0 <= y + dy < im.height and src.getpixel((x + dx, y + dy))[3]:
                    im.putpixel((x, y), col)
                    break


def ripple(x, y, t, seed=0.0):
    """Bruit doux et périodique en t (0 à 1), entre -1 et 1."""
    w = t * math.tau
    return (math.sin(x * 0.42 + seed + w) + math.sin(y * 0.36 - w * 2 + seed * 1.7) + math.sin((x + y) * 0.25 + w + seed * 0.6) + math.sin((x - y) * 0.31 - w)) / 4


def blaze(im, f, n):
    """Gerbe de feu : boule qui éclate au sol puis langues de flammes qui montent et se détachent."""
    w, h = im.width, im.height
    t = f / (n - 1)
    cx, base = w / 2, h - 7
    top = [16, 30, 38, 40, 36, 28][f]
    lift = [0, 0, 0, 2, 9, 18][f]
    wide = [15, 18, 17, 14, 10, 6][f]
    for y in range(h):
        k = (base - lift - y) / max(1, top - lift * 0.6)
        if k < -0.25 or k > 1.15:
            continue
        for x in range(w):
            u = abs(x + 0.5 - cx + 2.2 * math.sin(y * 0.3 + f * 1.4) * max(0, k))
            tongues = 0.78 + 0.3 * math.sin((x + f * 2) * 0.75) * max(0, k)
            half = wide * (1 - max(0, k) ** 1.3) * tongues if k >= 0 else wide * (1 - (k / 0.25) ** 2) ** 0.5 if k > -0.25 else 0
            if u >= half or half <= 0.6:
                continue
            q = u / half + max(0, k) * 0.45 + t * 0.35
            col = W if q < 0.42 else L if q < 0.72 else M if q < 1.02 else D
            put(im, x, y, col)
    rnd = random.Random(11)
    for k in range(9):
        a = rnd.random() * math.pi
        d = 6 + (f + 1) * (2 + rnd.random() * 2.2)
        if f:
            put(im, cx + math.cos(a) * d, base - 4 - math.sin(a) * d * 1.2, L if k % 2 else M)


def geyser(im, f, n):
    """Gerbe d'eau (ou de lave) : jet qui jaillit et s'évase, panache d'écume en boules, gouttes en cloche, couronne au sol."""
    w, h = im.width, im.height
    cx, base = w / 2, h - 7
    top = [15, 33, 43, 40, 27, 10][f]
    half = [7.5, 6, 5, 4.5, 3.4, 2][f]
    # couronne au sol
    rx = 8 + f * 1.7
    for x in range(w):
        for y in range(h):
            d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - base) / (rx * 0.33)) ** 2
            if 0.5 < d <= 1:
                put(im, x, y, W if d > 0.8 and (x + f) % 4 else L)
    # jet : filets verticaux, évasé en bas et en haut
    for y in range(int(base - top), int(base) + 1):
        k = (base - y) / max(1, top)
        r = half * (0.8 + 0.7 * (1 - k) ** 4 + 0.75 * k ** 3)
        for x in range(w):
            u = (x + 0.5 - cx - 0.6 * math.sin(y * 0.35 + f * 1.7)) / max(0.5, r)
            if abs(u) > 1:
                continue
            thread = math.sin(u * 7 + math.sin(y * 0.18 - f) * 1.2)
            put(im, x, y, D if abs(u) > 0.8 else W if thread > 0.72 else L if thread > -0.1 else M)
    # panache d'écume : des boules, plus claires en haut à gauche
    if f < 5:
        rr = [3.2, 4.6, 5.4, 5, 3.4][f]
        blobs = ((-1.5, 0.1, 0.85), (1.5, 0.15, 0.8), (-0.75, 0.75, 0.9), (0.8, 0.7, 0.95), (0, 1.25, 1))
        for col, dx, dy, m in ((M, 0, 0, 1), (L, -0.6, -0.8, 0.82), (W, -1.0, -1.3, 0.52)):
            for bx, by, br in blobs:
                disc(im, cx + bx * rr + dx, base - top - (by - 0.6) * rr + dy, br * rr * m, col)
    # gouttes en cloche
    rnd = random.Random(5)
    for k in range(12):
        side = -1 if k % 2 else 1
        vx, vy = 1.3 + rnd.random() * 1.9, 0.7 + rnd.random() * 0.6
        t = f + 0.6
        x = cx + side * (2 + vx * t)
        y = base - 34 * vy * math.sin(min(1, t / 5.4) * math.pi)
        if f and y < base - 1:
            put(im, x, y, W); put(im, x + 1, y, L); put(im, x, y + 1, L); put(im, x + 1, y + 1, M)


SPIKES = [(-13, 15, -5, 5), (12, 17, 5, 5), (-6, 26, -2, 6), (7, 24, 3, 5), (0, 34, 0, 7)]


def spike(im, f, n):
    """Pieux de roche qui percent le sol, deux faces (claire et sombre), puis s'effritent."""
    cx, base = im.width / 2, im.height - 6
    grow = [0.35, 0.85, 1.06, 1, 1, 0.8][f]
    for (dx, h, lean, half) in SPIKES:
        hh = h * grow
        tip = (cx + dx + lean, base - hh)
        a, b, m = (cx + dx - half, base), (cx + dx + half, base), (cx + dx + half * 0.15, base + 1)
        tri(im, tip, a, m, L)
        tri(im, tip, m, b, D)
        for k in range(int(hh * 0.8)):
            t = k / max(1, hh)
            put(im, tip[0] + (a[0] - tip[0]) * t * 0.8, tip[1] + (base - tip[1]) * t, W if k % 5 else L)
            if k % 4 == 1:
                put(im, tip[0] + (m[0] - tip[0]) * t + 1, tip[1] + (base - tip[1]) * t, M)
    outline(im)
    crumble(im, f, n, cx, base)


def crystal(im, f, n):
    """Cristaux de glace en éventail : prismes à facettes, arête blanche ; ils éclatent à la fin."""
    cx, base = im.width / 2, im.height - 6
    grow = [0.3, 0.8, 1.08, 1, 1, 0.9][f]
    for ang, h, half in ((-0.95, 20, 3), (0.95, 20, 3), (-0.48, 28, 3.6), (0.5, 27, 3.6), (0.02, 35, 4.4)):
        ux, uy = math.sin(ang), -math.cos(ang)
        nx, ny = -uy, ux
        hh = h * grow
        A = (cx + ux * 2 - nx * half * 0.7, base + uy * 2 - ny * half * 0.7)
        B = (cx + ux * 2 + nx * half * 0.7, base + uy * 2 + ny * half * 0.7)
        s = hh * 0.74
        C = (cx + ux * s - nx * half, base + uy * s - ny * half)
        Dd = (cx + ux * s + nx * half, base + uy * s + ny * half)
        T = (cx + ux * hh, base + uy * hh)
        mid0 = (cx + ux * 2, base + uy * 2)
        mid1 = (cx + ux * s, base + uy * s)
        tri(im, A, C, mid1, L); tri(im, A, mid1, mid0, L)
        tri(im, mid0, mid1, Dd, M); tri(im, mid0, Dd, B, M)
        tri(im, C, T, mid1, W); tri(im, mid1, T, Dd, D)
        for k in range(int(s)):
            put(im, cx + ux * k, base + uy * k, W)
    outline(im)
    crumble(im, f, n, cx, base)
    if f in (2, 3):
        for x, y in ((cx - 13, 8), (cx + 14, 11), (cx + 5, 3)):
            for d in range(-2, 3):
                put(im, x + d, y, W)
                put(im, x, y + d, W)


def crumble(im, f, n, cx, base):
    """Poussière au sol, puis le dessin se défait (trame) sur les deux dernières images."""
    rnd = random.Random(3)
    for k in range(12):
        side = -1 if k % 2 else 1
        d = 8 + f * (1.4 + rnd.random() * 1.6)
        y = base + 2 - rnd.random() * 5 - (2 if f < 3 else 0)
        put(im, cx + side * d, y, L if k % 3 else M)
        if f < 3:
            put(im, cx + side * d, y - 1, W)
    if f >= n - 2:
        for y in range(im.height):
            for x in range(im.width):
                if (x + y) % 2 == 0 or (f == n - 1 and (x // 2 + y) % 3 == 0):
                    im.putpixel((x, y), (0, 0, 0, 0))


def shade(im, f, n):
    """Griffes d'ombre qui sortent d'un gouffre et se referment."""
    cx, base = im.width / 2, im.height - 10
    rx = [9, 15, 17, 17, 14, 8][f]
    for y in range(im.height):
        for x in range(im.width):
            d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - base) / (rx * 0.42)) ** 2
            if d <= 1:
                put(im, x, y, K if d < 0.62 else D if d < 0.84 else L)
    reach = [0.2, 0.75, 1, 1, 0.75, 0.3][f]
    close = [0, 0, 0.1, 0.6, 1, 1][f]
    for k in range(5):
        u = (k - 2) / 2
        for i in range(int(27 * reach)):
            t = i / 27
            x = cx + u * rx * 0.78 + u * 5 * math.sin(t * math.pi) * (1 - close) - u * rx * 0.75 * t * close
            y = base - i - (2 - abs(u) * 5) * t
            half = 2.7 * (1 - t) ** 0.7 + 0.3
            for dx in range(-3, 4):
                if abs(dx) <= half:
                    put(im, x + dx, y, W if dx == -int(half) and t > 0.25 else D if dx < half * 0.4 else K)
    outline(im, M)


def star(im, f, n):
    """Éclat en étoile à huit branches, cœur blanc, anneau et poussières."""
    c = im.width / 2
    t = (f + 1) / n
    R = [9, 17, 21, 21, 19, 16][f]
    core = [6, 7, 5.5, 4, 2.5, 0][f]
    for y in range(im.height):
        for x in range(im.width):
            dx, dy = x + 0.5 - c, y + 0.5 - c
            d = math.hypot(dx, dy)
            a = math.atan2(dy, dx)
            k = abs(((a / (math.pi / 4)) + 0.5) % 1 - 0.5) * 2
            big = abs(((a / (math.pi / 2)) + 0.5) % 1 - 0.5) * 2 < 0.5
            ray = (R if big else R * 0.66) * (1 - k) ** 1.7
            if d < core:
                put(im, x, y, W)
            elif d < ray:
                q = d / max(1, ray) + t * 0.3
                put(im, x, y, W if q < 0.45 else L if q < 0.8 else M)
    ring(im, c, c, 6 + t * 15, 2.2 * (1 - t) + 0.8, L if f < 3 else M, dither=f >= 3)
    for k in range(8):
        a = (k + 0.5) / 8 * math.tau
        d = 5 + t * 17
        put(im, c + math.cos(a) * d, c + math.sin(a) * d, W)
        put(im, c + math.cos(a) * (d - 1.5), c + math.sin(a) * (d - 1.5), M)


def foliage(im, f, n):
    """Tourbillon de feuilles qui s'ouvre."""
    c = im.width / 2
    t = (f + 1) / n
    if f < 2:
        disc(im, c, c, 7 - f * 2, L)
        disc(im, c, c, 4 - f, W)
    for k in range(9):
        a = k / 9 * math.tau + t * 2.4
        d = 3 + t * (16 if k % 2 else 12)
        x, y = c + math.cos(a) * d, c + math.sin(a) * d
        ta = a + math.pi / 2 + 0.5
        size = 4.6 if f < 4 else 3.2
        for i in range(-10, 11):
            u = i / 10
            half = 2.2 * (1 - u * u)
            for j in range(-3, 4):
                if abs(j) <= half:
                    put(im, x + math.cos(ta) * u * size - math.sin(ta) * j * 0.8, y + math.sin(ta) * u * size + math.cos(ta) * j * 0.8, D if j == 0 else L if j < 0 else M)
    outline(im)
    if f == n - 1:
        for y in range(im.height):
            for x in range(im.width):
                if (x + y) % 2:
                    im.putpixel((x, y), (0, 0, 0, 0))


def gale(im, f, n):
    """Trombe : arcs de vent superposés, qui s'élargissent vers le haut."""
    cx = im.width / 2
    base = im.height - 5
    grow = [0.45, 0.8, 1, 1, 0.9, 0.7][f]
    for k in range(7):
        t = k / 6
        if t > grow:
            break
        y0 = base - t * 32
        rx = (4 + t * 13) * (0.8 + 0.2 * grow)
        ry = rx * 0.32
        off = 2.5 * math.sin(k * 1.1 + f * 1.3)
        start = k * 1.3 + f * 1.25
        for i in range(70):
            a = start + i / 70 * math.pi * 1.55
            for w2 in (0, 1):
                fade = i / 70
                put(im, cx + off + math.cos(a) * rx, y0 + math.sin(a) * ry + w2, W if fade > 0.65 and w2 == 0 else L if fade > 0.3 else M)
    if f == n - 1:
        for y in range(im.height):
            for x in range(im.width):
                if (x + y) % 2:
                    im.putpixel((x, y), (0, 0, 0, 0))


def thunder(im, f, n):
    """Foudre : éclair épais à branches qui tombe du ciel, étoile d'impact au sol."""
    rnd = random.Random(20 + f // 2)
    cx, base = im.width / 2, im.height - 7
    if f < n - 1:
        pts = [(cx + rnd.uniform(-4, 4), 0)]
        y = 0
        while y < base:
            y = min(base, y + rnd.uniform(8, 13))
            pts.append((cx + (0 if y >= base else rnd.uniform(-6, 6)), y))
        thick = [2.6, 3.2, 2.2, 1.2][min(f, 3)]
        def seg(a, b, th, core=True):
            steps = int(max(abs(b[0] - a[0]), abs(b[1] - a[1])) * 2) + 1
            for col, r in ((M, th + 1), (L, th), (W, th * 0.55)):
                for s in range(steps + 1):
                    x = a[0] + (b[0] - a[0]) * s / steps
                    yy = a[1] + (b[1] - a[1]) * s / steps
                    for dx in range(-4, 5):
                        if abs(dx) <= r:
                            put(im, x + dx, yy, col) if col != M or im.getpixel((min(im.width - 1, max(0, int(round(x + dx)))), min(im.height - 1, int(round(yy)))))[3] == 0 else None
        for a, b in zip(pts, pts[1:]):
            seg(a, b, thick)
        for a in pts[2:-1:2]:
            side = rnd.choice((-1, 1))
            seg(a, (a[0] + side * 8, a[1] + 9), 0.6)
    R = [5, 11, 13, 10, 7][f]
    for k in range(10):
        a = k / 10 * math.tau + f
        for d in range(int(R * (1 if k % 2 else 0.65))):
            put(im, cx + math.cos(a) * d, base + math.sin(a) * d * 0.45, W if d < R * 0.5 else L)


def ray(im, f, n):
    """Tronçon de rayon de boss (se répète) : cœur blanc, filaments qui ondulent, bord tramé."""
    w, h = im.width, im.height
    c = h / 2
    ph = f / n * math.tau
    for x in range(w):
        u = x / w * math.tau
        edge = 12.5 + 1.4 * math.sin(u * 2 - ph) + 0.8 * math.sin(u * 5 + ph)
        for y in range(h):
            d = abs(y + 0.5 - c)
            if d < 4.6 + 0.8 * math.sin(u * 3 - ph):
                col = W
            elif d < 7.6 + 1.1 * math.sin(u * 2 + ph + (0 if y < c else 2)):
                col = L
            elif d < edge - 1.6:
                col = M
            elif d < edge:
                col = D
            elif d < edge + 1.8 and (x + y + f) % 2 == 0:
                col = D
            else:
                continue
            im.putpixel((x, y), col)
        for s, off in ((1, 0), (-1, math.pi)):
            put(im, x, c + s * (7.5 + 2.4 * math.sin(u * 2 - ph + off)), W)


# ==================================================================== effets en couleurs (pas de teinte)

def rgb(c, a=255):
    return ((c >> 16) & 255, (c >> 8) & 255, c & 255, a)


FIRE = [rgb(0xffffff), rgb(0xfff6b8), rgb(0xffe066), rgb(0xffb52e), rgb(0xff7a1c), rgb(0xe8421a), rgb(0xa81e18)]


def firejet(im, f, n):
    """
    Jet de Lance-Flammes (Pokémon à gauche, flammes vers la droite) : dard blanc serré à la sortie, faisceau qui
    s'élargit, volutes qui roulent vers l'avant et langues qui se détachent au bout. Boucle parfaite.
    """
    w, h = im.width, im.height
    c = h / 2
    ph = f / n
    P = 40.0  # longueur d'une volute : elle avance d'exactement une volute par boucle
    for x in range(w):
        t = (x + 0.5) / w
        u = x / P - ph
        axis = c + (1.6 * math.sin((x / 80 - ph) * math.tau)) * t
        spread = 2.6 + 16.5 * min(1, t / 0.8) ** 0.8
        end = 1 if t < 0.72 else max(0.02, 1 - ((t - 0.72) / 0.28) ** 1.8)
        for y in range(h):
            v = y + 0.5 - axis
            side = 0.0 if v < 0 else 0.5
            # bord en volutes arrondies, décalées en haut et en bas
            puff_ = abs(math.sin((u + side) * math.pi))
            lick = 0.13 * math.sin((x / 16.0 - ph * 2 + side) * math.tau)
            half = spread * (0.74 + 0.26 * puff_ + lick * t) * end
            if end < 1:
                # langues : le bout se découpe peu à peu
                half *= 1 + 0.5 * math.sin((y / 8.0 + ph) * math.tau) * (1 - end)
            q = abs(v) / max(0.6, half)
            if q > 1:
                continue
            # chaleur : blanc au départ et au centre, rouge aux bords et au bout
            swirl = 0.12 * math.sin((x / 20.0 - ph * 2) * math.tau + v * 0.45) * min(1, t * 3)
            heat = q * 0.78 + t * 0.52 + swirl - 0.1
            k = 0 if heat < 0.2 else 1 if heat < 0.36 else 2 if heat < 0.56 else 3 if heat < 0.78 else 4 if heat < 1.0 else 5
            if q > 0.9 and t > 0.06:
                k = max(k, 5 if t < 0.55 else 6)
            im.putpixel((x, y), FIRE[k])
    # flammèches qui se détachent vers le bout
    rnd = random.Random(9)
    for k in range(12):
        y0 = c + rnd.uniform(-17, 17)
        x0 = rnd.uniform(0.45, 0.8) * w
        t = (ph + rnd.random()) % 1
        x, y = x0 + t * 44, y0 + (y0 - c) * t * 0.35
        r = 1.9 * (1 - t) + 0.5
        for dy in range(-2, 3):
            for dx in range(-3, 3):
                if (dx * 0.7) ** 2 + dy * dy <= r * r and 0 <= int(x + dx) < w and 0 <= int(y + dy) < h:
                    if im.getpixel((int(x + dx), int(y + dy)))[3] == 0:
                        put(im, int(x + dx), int(y + dy), FIRE[3 if t < 0.35 else 4 if t < 0.7 else 5])


WIND = {'o': rgb(0x1e1038), 'd': rgb(0x46307c), 'm': rgb(0x7a5cc0), 'l': rgb(0xb9a2ee), 'w': rgb(0xf1eaff), 'e': rgb(0xff5a9c)}


def wind(im, f, n):
    """
    Vent Mauvais : petite volute de vent spectral (elle avance vers la droite), discrète. Un filet de vent effilé qui
    ondule et s'enroule en boucle autour de deux yeux, et un court filet au-dessous.
    """
    ph = f / n * math.tau
    cx, cy, r = 15.5, 6.5, 4.6
    disc(im, cx, cy, 4.2, WIND['o'])
    stream = []
    for i in range(29):
        t = i / 28
        stream.append((1 + t * (cx - 1), cy + r + 1.2 * math.sin(t * 5.5 - ph) * (1 - t) ** 0.7, 0.35 + 0.65 * t))
    for i in range(1, 61):
        t = i / 60
        a = math.pi / 2 - t * math.pi * 1.62
        stream.append((cx + math.cos(a) * r, cy + math.sin(a) * r, 1 - 0.6 * max(0, t - 0.6) / 0.4))
    low = [(7 + i * 0.5, 15 + 0.7 * math.sin(i * 0.45 - ph + 2), math.sin(math.pi * (i + 1) / 16)) for i in range(15)]
    for line, shift in ((stream, 0.0), (low, 0.4)):
        for x, y, w in line:
            put(im, x, y + (1 if w > 0.55 else 0), WIND['d'])
        for k, (x, y, w) in enumerate(line):
            # un reflet clair file le long du vent
            glint = (k / len(line) * 1.5 - f / n + shift) % 1
            put(im, x, y, WIND['w' if glint < 0.12 else 'l' if glint < 0.4 else 'm'])
    for x, y in ((14, 6), (17, 6), (14, 7), (17, 7)):
        put(im, x, y, WIND['e'])


SHEETS = [
    ('fx_explosion', 6, 32, 32, explosion),
    ('fx_bolt', 3, 16, 64, bolt),
    ('fx_meteor', 2, 32, 32, meteor),
    ('fx_ring', 2, 64, 64, pulse_ring),
    ('fx_aura', 2, 64, 64, aura),
    ('fx_flame', 4, 12, 18, flame),
    ('fx_puddle', 3, 32, 32, puddle),
    ('fx_slash', 4, 48, 48, slash),
    ('fx_beam', 4, 32, 16, beam),
    ('fx_wave', 4, 64, 24, wave),
    ('fx_target', 4, 32, 32, target),
    ('fx_puff', 4, 16, 16, puff),
    # impacts et rayons des boss de la Ligue
    ('fx_blaze', 6, 40, 48, blaze),
    ('fx_geyser', 6, 36, 56, geyser),
    ('fx_spike', 6, 44, 44, spike),
    ('fx_crystal', 6, 48, 44, crystal),
    ('fx_shade', 6, 44, 44, shade),
    ('fx_star', 6, 44, 44, star),
    ('fx_foliage', 6, 44, 44, foliage),
    ('fx_gale', 6, 44, 44, gale),
    ('fx_thunder', 5, 36, 84, thunder),
    ('fx_ray', 4, 64, 32, ray),
    # en couleurs
    ('fx_firejet', 8, 160, 48, firejet),
    ('fx_wind', 6, 22, 18, wind),
]

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    meta = []
    for name, frames, fw, fh, fn in SHEETS:
        sheet(name, frames, fw, fh, fn)
        meta.append(f"  {name}: {{ frames: {frames}, w: {fw}, h: {fh} }},")
    print(len(SHEETS), 'planches écrites dans', os.path.normpath(OUT))
    print('\n'.join(meta))
