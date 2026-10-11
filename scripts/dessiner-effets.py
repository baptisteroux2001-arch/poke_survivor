"""
Dessine les effets d'attaque en pixel art (planches d'animation) dans public/sprites/fx/.

Les effets sont dessinés en niveaux de clair (blanc → gris) : le jeu les teinte avec la
couleur du type de l'attaque. Chaque planche = images côte à côte, de même taille.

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
    img = Image.new('RGBA', (fw * frames, fh), (0, 0, 0, 0))
    for f in range(frames):
        fr = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))
        draw(fr, f, frames)
        img.paste(fr, (f * fw, 0))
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
]

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    meta = []
    for name, frames, fw, fh, fn in SHEETS:
        sheet(name, frames, fw, fh, fn)
        meta.append(f"  {name}: {{ frames: {frames}, w: {fw}, h: {fh} }},")
    print(len(SHEETS), 'planches écrites dans', os.path.normpath(OUT))
    print('\n'.join(meta))
