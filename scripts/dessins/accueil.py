"""Fond d'écran d'accueil, proposition : la baie au couchant, la Ligue au large, village et forêt, prairie fleurie.
3 plans séparés (ciel, lointain, prairie) + nuages, herbes du premier plan et socle du Pokémon. 1280×540, centré."""
import sys, os
from props import *
import props, fxs; fxs.NS[16] = fxs.noise(113, 16)
O = sys.argv[1]; os.makedirs(O, exist_ok=True)
W, H = 1280, 540; CX = W // 2; SX, SY = CX - 34, 292; LX = CX + 62; SEA = 322
R = np.random.default_rng(4); yy, xx = np.mgrid[0:H, 0:W].astype(float)
pal = lambda *c: np.array([rgb(v) for v in c], float)
_nz = nz
def nz(k, x, y): r = _nz(k, np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(y, float))); return float(r[0]) if np.ndim(x) == 0 and np.ndim(y) == 0 else r
def fbm(x, y, s=0):
    return .55 * nz(4, x + s * .37, y + s * .21) + .3 * nz(8, x + s * .11, y - s * .3) + .15 * nz(16, x, y + s * .5)
def save(rgbim, name, al=None):
    a = np.dstack([np.clip(rgbim, 0, 255).astype(np.uint8), (np.full(rgbim.shape[:2], 255) if al is None else al).astype(np.uint8)]); im = Image.fromarray(a); im.save(f'{O}/{name}.png'); return im
# ------------------------------------------------------------------ ciel : aplats en bandes douces autour du soleil
SKY = pal(0x141a4a, 0x1a2158, 0x222a68, 0x2e3278, 0x3e3a88, 0x524294, 0x6a4a9c, 0x8452a0, 0xa05aa0, 0xbc649c, 0xd67094, 0xec7e88, 0xf8907a, 0xffa672, 0xffbc70, 0xffd07a, 0xffe08e)
d = np.hypot((xx - SX) * .62, (yy - SY) * 1.02); t = 1 - np.clip(d / 335, 0, 1); t = t ** 1.12; t += (fbm(xx / 420, yy / 60) - .5) * .05
q = t * (len(SKY) - 1); i = np.floor(q).astype(int); f = q - i; bay = np.array([[0, 2], [3, 1]])[(yy.astype(int) // 2) % 2, (xx.astype(int) // 2) % 2]
i = np.clip(i + (f > .84 + .0 * bay) * (bay >= 2), 0, len(SKY) - 1)  # une fine trame seulement à la limite des bandes
sky = SKY[i]
for k in range(230):  # étoiles
    x, y = int(R.uniform(0, W)), int(R.uniform(0, 190) * R.uniform(.2, 1)); 
    if t[y, x] > .42: continue
    c = np.array(rgb((0xffffff, 0xcfd4ff, 0xffeec4, 0x8f97e0)[k % 4])); sky[y:y + 1 + (k % 5 == 0), x:x + 1 + (k % 5 == 0)] = c
for x, y in ((70, 60), (236, 26), (420, 96), (566, 20), (772, 34), (900, 88), (1060, 22), (1208, 70)):
    for j in range(-4, 5): c = np.array(rgb(0xffffff if abs(j) < 2 else 0xa9b0f4)); sky[y, x + j] = c; sky[y + j, x] = c
r = np.hypot(xx - SX, yy - SY)  # soleil : disque net, deux halos francs
for rad, c, a in ((104, 0xffd488, .32), (78, 0xffe29a, .45), (58, 0xffedb0, .6)): m = r < rad; sky[m] = sky[m] * (1 - a) + np.array(rgb(c)) * a
sky[r < 45] = rgb(0xffe9a0); sky[np.hypot(xx - SX, yy - SY + 2) < 41] = rgb(0xfff6cc); sky[np.hypot(xx - SX, yy - SY + 4) < 32] = rgb(0xfffdee)
save(sky, 'accueil_ciel')
# ------------------------------------------------------------------ nuages : cumulus éclairés par le soleil (dessous et côté)
CL = pal(0x5a4a96, 0x7a559e, 0xa264a2, 0xd07a9c, 0xf29a90, 0xffc094, 0xffe4b4)
def nuage(w, h, seed, side):
    r = np.random.default_rng(seed); y, x = np.mgrid[0:h, 0:w].astype(float); z = np.full((h, w), -1.); v = np.zeros((h, w)); base = h - 11
    n = int(w / 9); bl = []
    for k in range(n):
        u = (k + .5) / n; env = math.sin(math.pi * u) ** .7 * (.62 + .38 * math.sin(u * 9 + seed)); rad = max(6, h * .30 * (.55 + .6 * env) * r.uniform(.8, 1.15)); bl.append((8 + rad * .5 + u * (w - 16 - rad), base - rad * .35 - env * (h - rad * 1.7 - 8) * r.uniform(.45, 1), rad))
    for k in range(n): bl.append((12 + (k + .5) / n * (w - 24), base - 6 + r.uniform(-2, 2), 7 + r.uniform(0, 4)))
    for cx, cy, rad in bl:
        dx, dy = (x - cx) / rad, (y - cy) / rad; dd = dx * dx + dy * dy; nzv = np.sqrt(np.clip(1 - dd, 0, 1)); zz = nzv * rad + cy * .5; m = (dd < 1) & (zz > z); z[m] = zz[m]; v[m] = (.44 + .3 * dx * side + .34 * dy + .1 * nzv)[m]
    op_ = z > -1; bl_ = nd.gaussian_filter(np.where(op_, v, 0), 2.2) / np.maximum(nd.gaussian_filter(op_ * 1., 2.2), .01); v = .45 * v + .55 * bl_
    v += (y / h - .55) * .22; idx = np.digitize(v, [.14, .28, .42, .57, .72, .86]); op = z > -1; return save(CL[idx], f'accueil_nuage{seed}', op * 255)
nuage(190, 62, 1, 1); nuage(130, 44, 2, -1); nuage(240, 70, 3, -1); nuage(96, 32, 4, 1)
# ------------------------------------------------------------------ lointain : chaînes de montagnes, mer, Ligue, collines, forêt
far = Image.new('RGBA', (W, H))
def chaine(pk, base, cols, snow, seed, haze, hz, sharp=1.0):
    """sommets (x, hauteur, largeur) ; versant au soleil / versant à l'ombre séparés par une arête brisée"""
    x = np.arange(W); out = np.zeros((H, W, 4), np.uint8); c = pal(*cols); s = pal(*snow) if snow else None; n1 = lambda k, *q: nz(k, *q) - .5
    for i, (px, h, w) in sorted(enumerate(pk), key=lambda q: -q[1][1]):  # les plus hauts derrière, les petits devant
        dx = np.abs(x - px) / w; prof = h * np.clip(1 - dx, 0, 1) ** sharp + n1(8, x / 170 + seed + i * .3, i * .23 + .1) * 16 * np.clip(dx * 5, 0, 1) * np.clip((1 - dx) * 4, 0, 1) + n1(16, x / 120 + i * .7, seed * .3) * 9 * np.clip(dx * 8, 0, 1) * np.clip((1 - dx) * 4, 0, 1); top = np.round(base - prof * (dx < 1))
        s0 = 1 if px < SX else -1; dp = yy - (base - h); ridge = px + n1(8, dp / 130 + seed, px / 300) * 44 * np.minimum(1, dp / 24) + n1(16, dp / 90, px / 170 + .5) * 14 * np.minimum(1, dp / 12)
        lit = (xx - ridge) * s0 > 0; rib = nz(8, xx / 150 + dp * .0042 * np.where(xx > ridge, 1, -1) + seed, dp / 420)
        k = np.where(lit, np.where(rib > .66, 4, np.where(rib > .5, 3, 2)), np.where(rib > .44, 1, 0)); col = c[k]
        if s is not None and h > 70: line = h * .4 + n1(16, xx / 100, px / 90) * h * .34; m = dp < line * np.where(lit, 1.12, .8); col = np.where(m[..., None], s[k], col)
        z = np.clip((yy - (base - hz)) / hz, 0, 1); z = (np.round(z * 6) / 6 * haze[1])[..., None]; col = col * (1 - z) + np.array(rgb(haze[0])) * z; op = (yy >= top[None]) & (yy < base) & (dx < 1)[None]; out[op, :3] = col[op]; out[op, 3] = 255
    return Image.fromarray(out)
SN = (0x9a86cc, 0xb8a2dc, 0xf6c4c4, 0xffdcc8, 0xfff0dc)
far.alpha_composite(chaine([(40, 150, 210), (190, 116, 150), (330, 92, 150), (470, 50, 120), (836, 56, 120), (940, 118, 150), (1080, 160, 200), (1230, 126, 180)], SEA, (0x6a5aa8, 0x7a66b2, 0xa878b4, 0xc488b4, 0xdc9cb4), SN, .1, (0xf0a090, .72), 90, 1.05))
far.alpha_composite(chaine([(-20, 120, 200), (120, 74, 140), (262, 96, 150), (392, 44, 110), (900, 40, 110), (1010, 90, 150), (1160, 84, 150), (1300, 128, 180)], SEA + 6, (0x3e3a80, 0x4a4490, 0x70529a, 0x8c5e9e, 0xaa6ea0), None, .43, (0xb06a9a, .55), 60))
# mer : bandes et traînée de soleil
sea = np.zeros((H, W, 4), np.uint8); sc = pal(0x3a3f8e, 0x4a4a9c, 0x6456a6, 0x8a64a8, 0xbc7aa4, 0xec9c98, 0xffc494, 0xffe8b0)
for y in range(SEA, 392):
    dy = y - SEA; x = np.arange(W); near = np.abs(x - SX) / (46 + dy * 1.3); v = 5.2 - dy * .055 - np.clip(np.abs(x - SX) / 210, 0, 3.4)
    w1 = nz(16, x / (260 + dy * 3), y * .137) ; w2 = nz(8, x / 180., y * .291); v = v + (w1 - .5) * 3.2 + (w2 - .5) * 1.2; v = np.where((near < 1) & (w1 > .40 + near * .16), 7 - (near > .62), v)
    if dy == 0: v = np.maximum(v, 5)
    sea[y, :, :3] = sc[np.clip(np.round(v), 0, 7).astype(int)]; sea[y, :, 3] = 255
far.alpha_composite(Image.fromarray(sea))
def dusk(im, mul=(.80, .66, .92), hz=None, a=0, rim=None):
    b = np.array(im.convert('RGBA')).astype(float); c = b[..., :3] * np.array(mul)
    if hz is not None: c = c * (1 - a) + np.array(rgb(hz)) * a
    if rim is not None:  # liseré du couchant sur le bord tourné vers le soleil
        op = b[..., 3] > 0; e = op & ~np.roll(op, -rim[0], 1) if rim[0] else np.zeros_like(op); e2 = np.roll(e, -rim[0], 1) & op; up = op & ~np.roll(op, 1, 0); up2 = np.roll(up, 1, 0) & op; c[e2 | (up2 & np.roll(op, 2, 0))] = c[e2 | (up2 & np.roll(op, 2, 0))] * .4 + np.array(rgb(rim[1])) * .6
    b[..., :3] = np.clip(c, 0, 255); return Image.fromarray(b.astype(np.uint8))
def put(dst, im, x, y): dst.alpha_composite(im, (int(x - im.width / 2), int(y - im.height))) if 0 <= int(x - im.width / 2) and int(x - im.width / 2) < W and int(y - im.height) >= 0 else dst.paste(Image.alpha_composite(dst.crop((int(x - im.width / 2), int(y - im.height), int(x - im.width / 2) + im.width, int(y))), im), (int(x - im.width / 2), int(y - im.height)))
# la Ligue au large : rocher + palais, à contre-jour, fenêtres allumées
def ligue():
    a = Art(170, 116, ss=6); st, ro, go = 0xb49cc8, 0x8a4a8a, 0xffc860
    a.add(a.S((6, 112), (14, 92), (34, 80), (60, 74), (110, 74), (138, 82), (156, 94), (164, 112), (85, 118)), 0x6a5490, 12, amb=.34); a.mod((nz(8, a.X / 60, a.Y / 90) > .56), -.12)
    a.add(a.S((22, 86), (40, 74), (85, 68), (130, 74), (148, 87), (85, 92)), 0x5a7a78, 6, amb=.42)
    for x in (30, 134): a.add(a.R(x - 8, 48, 16, 34), st, 6, amb=.4); a.add(a.P((x - 11, 49), (x, 28), (x + 11, 49)), ro, 5, amb=.42)
    for x in (52, 112): a.add(a.R(x - 9, 38, 18, 44), st, 6, amb=.42); a.add(a.P((x - 12, 39), (x, 13), (x + 12, 39)), ro, 5, amb=.42)
    a.add(a.R(40, 56, 84, 28), st, 9, amb=.42); a.add(a.R(38, 53, 88, 5), 0xd8bcd8, 2, amb=.5)
    a.add(a.R(68, 30, 28, 54), st, 9, amb=.46); a.add(a.P((63, 32), (82, 2), (101, 32)), ro, 7, amb=.44); a.add(a.R(64, 30, 36, 4), go, 2, amb=.5)
    a.add(a.E(82, 45, 8), go, 3, amb=.5); a.add(a.E(82, 45, 5.6), 0xfff4d8, v=.86); a.add(a.E(82, 45, 5.6) & (a.Y < 44.4), 0xe8485a, v=.7, sep=False); a.add(a.R(76.4, 44, 11.2, 1.6), 0x3a2850, v=.4, sep=False); a.add(a.E(82, 45, 1.8), 0xfff4d8, v=.9)
    a.add(a.R(75, 64, 14, 22, 6), 0xffd878, v=.9); a.add(a.P((70, 84), (94, 84), (102, 96), (62, 96)), 0xe0c0d0, v=.74); [a.mod(a.R(60, y, 44, 1), -.22) for y in (87, 90, 93)]
    for x, y in ((49, 64), (57, 64), (107, 64), (115, 64), (30, 58), (134, 58), (52, 47), (112, 47), (49, 73), (115, 73)): a.add(a.R(x - 1.6, y, 3.4, 6, 1.4), 0xffe08a, v=.94)
    for x, y in ((30, 28), (134, 28), (52, 13), (112, 13), (82, 2)): a.add(a.P((x, y - 6 if y > 8 else 0), (x + 8, y - 3 if y > 8 else 2), (x, y if y > 8 else 5)), 0xff7a5a, v=.7)
    return a.render()
L0 = ligue(); L = dusk(L0, (.80, .66, .90), 0xc87a9a, .12, rim=(-1, 0xffc0a0)); q0 = np.array(L0).astype(int); q1 = np.array(L); fen = (q0[..., 0] > 240) & (q0[..., 1] > 200) & (q0[..., 2] < 225) & (q0[..., 2] > 110); q1[fen, :3] = np.where((np.arange(L.height)[:, None] % 6 < 4)[..., None], np.array(rgb(0xffe48c)), np.array(rgb(0xffc85a)))[np.arange(L.height)[:, None] * 1 + 0 * np.arange(L.width)[None], 0][fen]; L = Image.fromarray(q1); L.save(f'{O}/_ligue.png'); lx = LX
put(far, L, lx, 350)
b = np.array(far); b0 = b.copy()  # reflet de l'île, brisé par les vagues
for y in range(349, 384):
    s = 349 - int((y - 349) * 1.7); row = np.array(L)[s - 350 + L.height] if 0 <= s - 350 + L.height < L.height else None
    if row is None: continue
    x0 = int(lx - L.width / 2) + int(round(2.5 * math.sin(y * 1.9))); on = (row[:, 3] > 0) & (nz(16, np.arange(L.width) / 200, y * .173) > .42 + (y - 349) * .004); b[y, x0:x0 + L.width][on, :3] = b[y, x0:x0 + L.width][on, :3] * .5 + row[on, :3] * .5 * .8
far = Image.fromarray(b)
for x, y, s in ((468, 352, .6), (822, 346, .5)): put(far, dusk(props.voilier(s), (.9, .74, .9), 0xf0a0a0, .2), x, y)
# collines boisées de part et d'autre de la baie
def colline(fn, cols, seed, tex=True, rimc=0xffb878):
    out = np.zeros((H, W, 4), np.uint8); x = np.arange(W); top = np.round(fn(x)).astype(int); c = pal(*cols); y = yy; dp = y - top[None]; v = fbm(xx / 210, dp / 90 + .1, seed)
    k = np.clip(np.floor(dp / 26 + (v - .5) * 4.2 + .4), 0, len(cols) - 1).astype(int); out[..., :3] = c[k]; op = dp >= 0; out[..., 3] = op * 255; out[(dp >= 0) & (dp < 2), :3] = rgb(rimc); out[(dp == 2) & (((xx.astype(int) * 7) % 5) < 3), :3] = rgb(mixc(rimc, cols[0], .5)); return Image.fromarray(out), top
bay_l = lambda x: 402 - 74 * np.clip((420 - x) / 420, 0, 1) ** .8 - 5 * np.sin(x / 47) + np.where(x > 440, (x - 440) * .8, 0)
bay_r = lambda x: 402 - 72 * np.clip((x - 870) / 410, 0, 1) ** .8 - 5 * np.sin(x / 41 + 1) + np.where(x < 850, (850 - x) * .8, 0)
for fn, sd, lo, hi, dr in ((bay_l, 1, 0, 440, 1), (bay_r, 2, 850, W, -1)):
    im, top = colline(fn, (0x54608a, 0x48547e, 0x3e4874), sd, rimc=0xe8909a); far.alpha_composite(im)
    pts = sorted([(R.uniform(lo, hi), R.uniform(0, 34)) for _ in range(150)], key=lambda p: p[1] + 0 * p[0])
    for x, dy in pts:
        y = top[int(min(W - 1, max(0, x)))] + 4 + dy; f = dy / 34
        if (dr > 0 and x > 400 - 20 * f and dy < 12) : continue
        k = .5 + .28 * f; im = (props.sapin(round(k, 1), int(x) % 3, c=0x3a7a68) if (int(x) // 60) % 3 else props.arbre(round(k, 1), int(x) % 3, c=0x4a8a5a)); put(far, dusk(im, (.72, .62, .92), 0x8a5a94, .34 - .2 * f, rim=(dr, 0xffa890)), x, y)
# village au bord de la baie (à gauche), phare (à droite)
for x, y, tc, k in ((352, 398, 0xe0604a, .8), (386, 402, 0x4a88d0, .7), (318, 392, 0xe8a03c, .7)):
    im = props.maison(k, 0, toitc=tc); put(far, dusk(im, (.94, .76, .9), 0xc07a94, .1, rim=(1, 0xffc890)), x, y)
put(far, dusk(props.phare(1.), (.94, .78, .92), 0xc07a94, .1, rim=(-1, 0xffc890)), 884, 398)
far.save(f'{O}/accueil_loin.png')
# ------------------------------------------------------------------ prairie : trois vallons, chemin vers la baie, fleurs, buissons
pre = Image.new('RGBA', (W, H)); G1 = (0x7cb85a, 0x62a452, 0x50934c, 0x428448, 0x387644); G2 = (0x6cb452, 0x54a04a, 0x448e44, 0x387e40, 0x2e6e3c); G3 = (0x5cac4a, 0x469642, 0x38843c, 0x2e7438, 0x266434)
v1 = lambda x: 386 + 9 * np.sin(x / 118 + .6) + 4 * np.sin(x / 41); v2 = lambda x: 424 + 13 * np.sin(x / 150 + 2.4) + 4 * np.sin(x / 57 + 1); v3 = lambda x: 474 + 10 * np.sin(x / 190 + 4.2) + 4 * np.sin(x / 66)
def herbes(im, top, n, cols, y1, big=1):
    a = np.array(im)
    for _ in range(n):
        x = int(R.integers(6, W - 8)); y = int(top[x] + 6 + R.random() ** .8 * (y1 - top[x] - 8)); s = R.integers(0, 3); c = [rgb(v) for v in cols]
        for dx, hh in ((0, 4), (2, 6), (4, 5), (6, 3))[: 2 + s]:
            hh = int(hh * big); a[max(0, y - hh):y, x + dx, :3] = c[1]; a[max(0, y - hh), x + dx, :3] = c[0]
        a[y, x:x + 2 + 2 * s, :3] = c[2]
    return Image.fromarray(a)
def fleurs(im, spots):
    a = np.array(im)
    for cx, cy, n, c in spots:
        for _ in range(n):
            x, y = int(cx + R.normal(0, 20)), int(cy + R.normal(0, 5)); 
            if not (3 < x < W - 4 and 3 < y < H - 5) or a[y, x, 3] == 0: continue
            cc, ce = rgb(c), rgb(0xffe27a if c != 0xffe27a else 0xf09a3a); a[y + 1:y + 5, x, :3] = rgb(0x2e6e3c)
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1), (-2, 0), (2, 0), (0, -2)): a[y + dy, x + dx, :3] = cc if abs(dx) + abs(dy) < 2 else np.array(cc) * .8
            a[y, x, :3] = ce
    return Image.fromarray(a)
cen = lambda y: LX - 90 + 60 * np.sin((y - 380) / 34) + (y - 380) * .32; hw = lambda y: 6 + (y - 384) * .26
im, t1 = colline(v1, G1, 3, rimc=0xffd68a); pre.alpha_composite(im); im, t2 = colline(v2, G2, 5, rimc=0xd8d878); pre.alpha_composite(im)
a = np.array(pre); PC = pal(0xf0c88c, 0xdcae78, 0xc2946a); 
im, t3 = colline(v3, G3, 7, rimc=0xb8cc68); pre.alpha_composite(im); a = np.array(pre)
for y in range(384, 540):  # chemin
    x = np.arange(W); e = (nz(16, y * .031, x / 300.) - .5) * 5; dd = np.abs(x - cen(y)) - hw(y) + e; m = (dd < 0) & (y > t1 + 1); a[y, m, :3] = PC[np.clip(np.round(1 + (nz(8, x / 90., y * .021) - .5) * 4), 0, 2).astype(int)][m]; e2 = (dd >= 0) & (dd < 2) & (y > t1 + 1); a[y, e2, :3] = rgb(0x3a7440)
for y in range(384, 540):
    x = np.arange(W); 
    for tt in (t2, t3): m = (np.abs(x - cen(y)) < hw(y) + 1) & (y >= tt) & (y < tt + 2); a[y, m, :3] = rgb(0xffe4b0)
pre = Image.fromarray(a)
pre = herbes(pre, t1, 150, (0xa8d870, 0x72b456, 0x3e8246), 425, .8); pre = herbes(pre, t2, 170, (0x98d468, 0x5cac4e, 0x30743e), 474, 1.1); pre = herbes(pre, t3, 170, (0x84cc5c, 0x4a9c46, 0x246236), 536, 1.5)
pre = fleurs(pre, [(120, 420, 16, 0xffffff), (250, 408, 12, 0xff9ab8), (486, 470, 14, 0xffe27a), (560, 500, 16, 0xff8ab0), (700, 420, 14, 0xffffff), (780, 470, 16, 0xc4a0ff), (1010, 420, 18, 0xffe27a), (1130, 460, 18, 0xff9ab8), (70, 490, 20, 0xc4a0ff), (900, 510, 16, 0xffffff), (300, 510, 14, 0xffe27a), (660, 390, 8, 0xffe27a)])
for x, y, k, v in ((62, 420, 1.3, 0), (110, 432, 1.1, 1), (28, 446, 1.5, 2), (1220, 420, 1.3, 1), (1180, 436, 1.1, 0), (1256, 448, 1.5, 2), (770, 402, .9, 0), (446, 398, .8, 1)): put(pre, dusk(props.arbre(k, v) if k > 1 else props.buisson(1.2, v), (.86, .78, .86), rim=(1 if x < SX else -1, 0xffd890)), x, y)
for x, y, k in ((742, 440, 1.), (430, 452, .9), (964, 470, 1.2)): put(pre, dusk(props.rocher(k), (.92, .8, .9), rim=(1 if x < SX else -1, 0xffd0a0)), x, y)
for x, y in ((530, 412), (548, 409)): pass
b = np.array(pre).astype(float); f = np.clip((yy - 380) / 160, 0, 1)[..., None]; b[..., :3] *= np.array((1., .97, .98)) * (1 - f) + np.array((.74, .78, .90)) * f; pre = Image.fromarray(b.astype(np.uint8)); pre.save(f'{O}/accueil_pre.png')
# ------------------------------------------------------------------ premier plan : grandes herbes et feuilles, bande basse
g = np.zeros((92, W, 4), np.uint8); D = [rgb(v) for v in (0x2a6a42, 0x1c4e38, 0x133a30, 0x0d2a28)]
for lay, (n, h0, h1, c, tip) in enumerate(((300, 26, 56, 1, 0), (330, 16, 40, 2, 1), (360, 10, 26, 3, 2))):
    for _ in range(n):
        x = R.uniform(0, W); ed = abs(x - CX) / CX; h = R.uniform(h0, h1) * (.45 + .8 * ed ** 1.5); ln = R.uniform(-.5, .5) * h; wd = R.uniform(2, 4.4)
        for j in range(int(h)):
            f = j / h; X = x + ln * f * f; w = max(1, wd * (1 - f)); y = 91 - j - 6; 
            for q in range(int(X - w / 2), int(X - w / 2) + int(math.ceil(w))):
                if 0 <= q < W and 0 <= y < 92: g[y, q] = (*(D[tip] if f > .72 else D[c]), 255)
g[84:] = (*D[3], 255); Image.fromarray(g).save(f'{O}/accueil_herbe.png')
# ------------------------------------------------------------------ socle : disque d'herbe sur une dalle de pierre
a = Art(248, 78, ss=6); a.add(a.E(124, 48, 120, 27), 0x6a5a78, 9, amb=.3); a.add(a.E(124, 44, 120, 26), 0xb8a4b0, 6, amb=.42)
for x in range(8, 240, 21): a.mod(a.L([(x, 40), (x + (124 - x) * -.02, 76)], 1.4, smooth=False) & (a.Y > 46), -.22)
a.add(a.E(124, 39, 112, 22.5), 0x3a8246, v=.5); a.add(a.E(124, 37, 112, 22), 0x62b254, v=.62); a.add(a.E(124, 35.6, 96, 17), 0x62b254, v=.76, sep=False); a.add(a.E(124, 34.6, 70, 11), 0x62b254, v=.88, sep=False)
im = np.array(a.render())
for _ in range(90):
    th = R.uniform(0, 2 * math.pi); q = R.uniform(.5, 1) ** .5; x, y = int(124 + 110 * q * math.cos(th)), int(37 + 21 * q * math.sin(th)); hh = int(R.integers(3, 7)); im[max(0, y - hh):y, x] = (*rgb(0x4a9c46), 255); im[max(0, y - hh), x] = (*rgb(0xa8dc74), 255); im[max(0, y - hh + 1):y, x + 2] = (*rgb(0x3a8a42), 255)
for x, y, c in ((40, 40, 0xffffff), (66, 50, 0xff9ab8), (196, 48, 0xffe27a), (212, 36, 0xffffff), (150, 55, 0xc4a0ff), (98, 54, 0xffe27a)):
    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1), (-2, 0), (2, 0)): im[y + dy, x + dx] = (*rgb(c), 255)
    im[y, x] = (*rgb(0xffc040), 255)
Image.fromarray(im).save(f'{O}/accueil_socle.png')
if len(sys.argv) > 2:
    s = Image.open(f'{O}/accueil_ciel.png'); 
    for n, x, y in ((3, 180, 60), (1, 560, 130), (2, 960, 90), (4, 470, 190)): s.alpha_composite(Image.open(f'{O}/accueil_nuage{n}.png'), (x, y))
    s.alpha_composite(far); s.alpha_composite(pre); s.alpha_composite(Image.open(f'{O}/accueil_socle.png'), (160 + 126, 392)); s.alpha_composite(Image.open(f'{O}/accueil_herbe.png'), (0, 448)); s.save(sys.argv[2])
