"""Ligue : 5 salles (429×198, Maître 429×240) au grain du jeu, murs de la tour, toit, entrée, ciel."""
from neo import *; from props import *; from fxs import nz; import sys, os
O = sys.argv[1]; os.makedirs(O, exist_ok=True); W, WALL = 429, 72; CX = W / 2
def base(h, mur, sol, tapis, liser, dais, motif, joint=.42, fw=None, ff=None):
    """fw(x, y) : mur peint (paysage) ; ff(x, y) : sol peint. Sans eux : panneaux et dalles."""
    y, x = np.mgrid[0:h, 0:W].astype(float); o = np.zeros((h, W, 3)); m = ramp(mur, 1, .75); s = ramp(sol, 1, .55); wall = y < WALL
    d = np.abs(x - CX) / CX; t = .72 - d * .4 - (y / WALL - .5) * .12 + motif(x, y); o[wall] = m[1 + np.digitize(t[wall], [.24, .38, .54, .7])]
    if fw: o[wall] = fw(x, y)[wall]
    for q in range(0 if fw else 8): X = 26 + q * 54; k = wall & (abs(x - X) < 1); o[k] = m[1]; k = wall & (abs(x - X - 1.5) < .6); o[k] = m[4]
    for yy, c in ((0, 0), (1, 5), (2, 4), (3, 4), (4, 2), (5, 1), (WALL - 9, 1), (WALL - 8, 5), (WALL - 7, 4), (WALL - 6, 3), (WALL - 5, 3), (WALL - 4, 2), (WALL - 3, 1), (WALL - 2, 0), (WALL - 1, 0)): o[yy] = (ramp(liser, 1, .8) if yy < 6 or 62 < yy < 67 else m)[c]
    f = ~wall; T = 26; i = np.floor((x - CX + T / 2) / T).astype(int); j = ((y - WALL) // T).astype(int); q = (i + j) % 2; l = np.clip(1.15 - np.hypot((x - CX) / 260, (y - 110) / 150), 0, 1); tn = np.where(l > .72, 4, np.where(l > .36, 3, 2)) - q * 0; o[f] = s[np.clip(tn, 1, 5)][f]; o[f & (q == 1)] = s[np.clip(tn - 1, 1, 5)][f & (q == 1)]; u, v = (x - CX + T / 2) % T, (y - WALL) % T; e = f & ((u < 1) | (v < 1)); o[e] = s[1] * .5 + o[e] * .5; e = f & ((u >= 1) & (u < 2) | (v >= 1) & (v < 2)); o[e] = o[e] * .6 + s[5] * .4
    if ff: o[f] = ff(x, y)[f]
    for k in range(9): o[WALL + k] *= .62 + .042 * k
    tp = ramp(tapis, 1, .8); g = ramp(liser, 1, .8); w = np.abs(x - CX); r = f & (y > 100) & (w < 21); o[r] = tp[3]; o[r & (w < 14)] = tp[4]; o[r & (w > 16) & (w < 19)] = g[4]; o[r & (w >= 20)] = tp[1]; o[r & (w < 2.5) & ((y % 16) < 5) & (abs(y % 16 - 2) + w < 3)] = g[5]
    im = Image.fromarray(np.clip(o, 0, 255).astype(np.uint8)).convert('RGBA'); a = Art(110, 44, 6)
    a.add(a.E(55, 27, 52, 15), dais, 3, amb=.34); a.add(a.E(55, 23, 52, 15), 0xf4bc34, v=.7); a.add(a.E(55, 22, 49, 13.6), dais, v=.7, sep=False); a.mod(a.E(55, 22, 49, 13.6) & ~a.E(52, 20, 46, 12), -.16); a.add(a.E(55, 18, 36, 10), 0xf4bc34, v=.7); a.add(a.E(55, 17, 34, 9), dais, v=.88); a.mod(a.E(55, 17, 34, 9) & ~a.E(53, 16, 31, 7.6), -.14); d = a.render(); im.alpha_composite(d, (int(CX - 55), 71)); return im
def ombre(im, x, y, w): e = Image.new('RGBA', (int(2 * w), int(w * .7))); ImageDraw.Draw(e).ellipse([0, 0, 2 * w - 1, w * .7 - 1], fill=(16, 12, 34, 90)); im.alpha_composite(e, (max(0, int(x - w + 3)), int(y - w * .36)))
def pose(im, p, x, y, sh=.42):
    if sh: ombre(im, x, y, p.width * sh)
    im.alpha_composite(p, (int(x - p.width / 2), int(y - p.height)))
@prop(30, 92)
def colonne(a, g, v, c=0xe8ecf4, d=0xf4bc34):
    cyl = .4 + .54 * np.clip(1 - abs(a.X - 12.4) / 11.5, 0, 1); a.add(a.R(7, 12, 16, 72), c, v=cyl); [a.mod(a.R(x, 14, 1.2, 68), -.15) for x in (11, 15, 19)]; a.add(a.R(4, 4, 22, 6, 1.6), d, 2.4); a.add(a.R(6, 9, 18, 4, 1), c, 1.6); a.add(a.R(5, 82, 20, 4, 1), d, 1.6); a.add(a.R(3, 85, 24, 6, 1.6), c, 2.4)
@prop(30, 46)
def banniere(a, g, v, c=0x4ab8e8, d=0xf4bc34, m='rond'):
    a.add(a.R(2, 2, 26, 3.4, 1.4), 0x9a6a3a, 1.6); a.add(a.P((5, 5), (25, 5), (25, 40), (15, 33), (5, 40)), c, v=.68 + .12 * np.sin(a.X * .7)); [a.add(a.R(x, 5, 1.8, 33), d, v=.75, sep=False) for x in (6, 22.2)]
    e = {'glace': a.P((15, 9), (19, 17), (15, 26), (11, 17)), 'foudre': a.P((17, 8), (10, 18), (14.4, 18), (12.6, 27), (20, 15.4), (15.6, 15.4), (18.6, 8)), 'feu': a.S((15, 8), (19.4, 16), (18, 24), (15, 26), (12, 24), (10.6, 17), (13.6, 15)), 'psy': a.E(15, 17, 6, 4) , 'rond': a.E(15, 17, 6)}[m]; a.add(e, 0xffffff, 3, amb=.55)
    if m == 'psy': a.add(a.E(15, 17, 2.4), c, v=.3)
    if m == 'rond': a.add(a.E(15, 17, 6) & (a.Y < 16.4), 0xe8343c, 3, sep=False); a.add(a.R(9, 16.2, 12, 1.4), 0x2a2438, v=.3)
@prop(30, 44)
def vasque(a, g, v, c=0x5a4048):
    a.add(a.R(11, 24, 8, 16), c, 4); a.add(a.R(6, 39, 18, 4, 1), c, 1.8); a.add(a.S((3, 20), (15, 19), (27, 20), (22, 28), (8, 28)), c, 4); a.add(a.R(2.4, 18, 25.2, 3, 1), 0xf4bc34, 1.4); a.add(a.S((15, 1), (21, 9), (24, 17), (15, 20), (6, 17), (8, 10), (12, 11)), 0xf0602a, v=.66, noline=True); a.add(a.S((15, 6), (19, 12), (19, 18), (11, 18), (11, 13)), 0xffb02a, v=.72, sep=False); a.add(a.E(15, 15.6, 2.8, 3.6), 0xfff0a0, v=.9, sep=False)
@prop(30, 40)
def orbe(a, g, v, c=0xb880ff): a.add(a.P((8, 38), (11, 26), (19, 26), (22, 38)), 0x4a3a78, 3); a.add(a.R(7, 24, 16, 3, 1), 0xf4bc34, 1.4); a.add(a.R(5, 37, 20, 3, 1), 0x4a3a78, 1.4); a.add(a.E(15, 14, 9), c, 9, amb=.36, spec=.5)
@prop(34, 40)
def glacon(a, g, v, c=0x8ad4f4):
    for (tx, ty), bl, br in (((7, 16), (3, 36), (12, 38)), ((27, 13), (20, 38), (31, 36)), ((16, 2), (10, 38), (23, 38))): mx = (bl[0] + br[0]) / 2; sh = ty + (bl[1] - ty) * .3; a.add(a.P((tx, ty), (br[0], sh), br, bl, (bl[0], sh)), c, v=.45); a.add(a.P((tx, ty), (bl[0], sh), bl, (mx, bl[1]), (mx, sh)), c, v=.8, sep=False)
def lumiere(im, x, y, r, c, a=.5):
    arr = np.array(im).astype(float); yy, xx = np.mgrid[0:im.height, 0:im.width]; d = np.hypot(xx - x, (yy - y) * 1.2) / r
    for t, k in ((1, .1), (.66, .12), (.36, .14)): m = d < t; arr[m, :3] = arr[m, :3] * (1 - k * a * 2) + np.array(rgb(c)) * k * a * 2
    return Image.fromarray(arr.astype(np.uint8))
def salle(n):
    if n == 1:
        im = base(198, 0x5a96c8, 0xa8d4ec, 0x3a78c8, 0xe8f4ff, 0xc8ecfc, lambda x, y: (nz(8, x / 500, y / 300) - .5) * .5)
        for x in (CX - 64, CX + 64): im.alpha_composite(banniere(1., c=0x3a8ad8, d=0xe8f4ff, m='glace'), (int(x - 15), 10))
        for i in range(12):
            x = 12 + i * 37; h = 12 + (i * 7) % 15
            if abs(x - CX) > 34 and abs(abs(x - CX) - 64) > 22: a = Art(16, 34, 6); a.add(a.P((2, 0), (14, 0), (8, h)), 0xc4eafc, v=.6 + .3 * (a.X < 8)); im.alpha_composite(a.render(), (x - 8, 6))
        for x, y in ((40, 100), (W - 40, 100), (30, 184), (W - 30, 184), (92, 90), (W - 92, 90)): pose(im, glacon(1. if y > 95 else .8), x, y)
        for x in (128, W - 128): pose(im, colonne(1., c=0xd8f0fc, d=0x8ac8f0), x, 182)
        im = lumiere(im, CX, 84, 110, 0xd8f4ff, .5)
    if n == 2:
        im = base(198, 0x4a5078, 0x6a708c, 0x3a3f5c, 0xf4c430, 0xe8d080, lambda x, y: np.where((y % 18 < 1), -.2, 0))
        for x in (CX - 64, CX + 64): im.alpha_composite(banniere(1., c=0xe8b020, d=0x3a3f5c, m='foudre'), (int(x - 15), 10))
        for x in (70, W - 70):
            a = Art(56, 40, 6); a.add(a.R(1, 1, 54, 37, 3), 0x6a7498, 2.4); a.add(a.R(5, 5, 28, 15, 1), 0x2a3450, v=.4); a.add(a.L([(7, 13), (13, 13), (16, 7), (20, 18), (23, 12), (31, 12)], 1.4, smooth=False), 0x6affc0, v=.8, sep=False); [a.add(a.E(40 + 7 * (i % 2), 8 + 8 * (i // 2), 2.4), (0xff5a5a, 0xffd84a, 0x6aff8a, 0x6ad0ff)[i], 2, amb=.5) for i in range(4)]; [a.add(a.R(6 + 9 * i, 25, 6, 8, 1), 0x3a4468, 1.4) for i in range(5)]; im.alpha_composite(a.render(), (int(x - 28), 18))
        for x, y in ((40, 112), (W - 40, 112), (74, 186), (W - 74, 186)): pose(im, bobine(1.5), x, y); im = lumiere(im, x, y - 30, 26, 0xc8f0ff, .7)
        for x in (128, W - 128): pose(im, colonne(1., c=0x8a92b4, d=0xf4c430), x, 182)
        im = lumiere(im, CX, 84, 110, 0xfff0a0, .4)
    if n == 3:
        im = base(198, 0x7c3a34, 0x8a5048, 0xc83a2a, 0xf4a430, 0xe89058, lambda x, y: (nz(8, x / 400, y / 240) - .5) * .6)
        for x in (CX - 64, CX + 64): im.alpha_composite(banniere(1., c=0xd8402a, d=0xf4bc34, m='feu'), (int(x - 15), 10))
        lv = ramp_of([0x7a1a10, 0xc8301a, 0xe8501a, 0xff7a1c, 0xffa62e, 0xffd24a, 0xfff0a0]); arr = np.array(im)
        for x0 in (52, W - 78):
            yy, xx = np.mgrid[0:198, 0:W]; e = nz(8, xx / 200, yy / 260); m = (abs(xx - x0 - 13) < 11 + (e - .5) * 4) & (yy > 6) & (yy < 63); arr[m, :3] = lv[np.clip(2 + (e * 4.6).astype(int), 2, 5)][m]; m2 = (abs(xx - x0 - 13) < 14) & (yy > 5) & (yy < 63) & ~m; arr[m2, :3] = (58, 26, 26)
            m = (np.hypot((xx - x0 - 13) / 34, (yy - 78) / 10) < 1) & (yy > 70); arr[m, :3] = lv[np.where(e > .5, 4, 3)][m]; m3 = (np.hypot((xx - x0 - 13) / 37, (yy - 78) / 12) < 1) & (yy > 70) & ~m; arr[m3, :3] = (74, 30, 28)
        im = Image.fromarray(arr)
        for x, y in ((38, 124), (W - 38, 124), (44, 190), (W - 44, 190)): pose(im, vasque(1.), x, y); im = lumiere(im, x, y - 30, 34, 0xffb050, .7)
        for x in (128, W - 128): pose(im, colonne(1., c=0xa86a58, d=0xf4a430), x, 182)
        im = lumiere(im, CX, 84, 110, 0xffc070, .45)
    if n == 4:
        im = base(198, 0x4a2e80, 0x62449c, 0x8a3ac0, 0xe0a0ff, 0xc8a8f4, lambda x, y: (nz(4, x / 700, y / 400) - .5) * .7)
        g = np.random.default_rng(3); d = ImageDraw.Draw(im)
        for _ in range(60): x, y = int(g.integers(4, W - 4)), int(g.integers(8, 60)); d.point((x, y), fill=(0xf0, 0xd8, 0xff))
        for x in (100, W - 100): a = Art(44, 44, 6); a.add(a.E(22, 22, 20), 0xf4bc34, 3); a.add(a.E(22, 22, 17), 0x2a1a58, v=.4); a.add(a.S((4, 22), (13, 13), (22, 10), (31, 13), (40, 22), (31, 31), (22, 34), (13, 31)) & a.E(22, 22, 17), 0xf0d8ff, 8, amb=.5); a.add(a.E(22, 22, 8), 0xb050e8, 6, spec=.3); a.add(a.E(22, 22, 3.4), 0x1a1038, v=.2); im.alpha_composite(a.render(), (int(x - 22), 13))
        for x in (CX - 64, CX + 64): im.alpha_composite(banniere(1., c=0xa040d0, d=0xf4d0ff, m='psy'), (int(x - 15), 10))
        yy, xx = np.mgrid[0:198, 0:W]; arr = np.array(im).astype(float)
        for r in (78, 92): e = abs(np.hypot(xx - CX, (yy - 95) * 2.6) - r) < 1.6; e &= (yy > WALL) & (abs(xx - CX) > 22) | (yy > WALL) & (yy < 100); arr[e, :3] = arr[e, :3] * .3 + np.array([232, 168, 255]) * .7
        im = Image.fromarray(arr.astype(np.uint8)); im.alpha_composite(base(198, 0x4a2e80, 0x62449c, 0x8a3ac0, 0xe0a0ff, 0xc8a8f4, lambda x, y: 0 * x).crop((int(CX - 55), 71, int(CX + 55), 113)), (int(CX - 55), 71)) if 0 else None
        for (x, y), c in zip(((36, 112), (W - 36, 118), (58, 186), (W - 58, 188)), (0xf080d0, 0x8ab0ff, 0xb080ff, 0xf080d0)): pose(im, orbe(1.1, c=c), x, y); im = lumiere(im, x, y - 28, 28, c, .6)
        for x in (128, W - 128): pose(im, colonne(1., c=0x9a80d0, d=0xe0a0ff), x, 182)
        im = lumiere(im, CX, 84, 110, 0xe8c0ff, .45)
    if n == 5:
        im = base(240, 0xd8c4a0, 0xf0e6cc, 0xc82a34, 0xf4bc34, 0xfff4d0, lambda x, y: (nz(6, x / 500, y / 300) - .5) * .3)
        a = Art(56, 56, 6); a.add(a.E(28, 28, 26), 0xf4bc34, 5); a.add(a.E(28, 28, 21), 0xffffff, 9, amb=.5); a.add(a.E(28, 28, 21) & (a.Y < 26), 0xe8343c, 9, sep=False); a.add(a.R(7, 25.6, 42, 5), 0x2a2438, v=.3); a.add(a.E(28, 28, 7), 0x2a2438, v=.3); a.add(a.E(28, 28, 4.6), 0xffffff, v=.96); im.alpha_composite(a.render(), (int(CX - 28), 6))
        for x in (CX - 62, CX + 62, CX - 158, CX + 158): im.alpha_composite(banniere(1., c=0xc82a34, m='rond'), (int(x - 15), 10))
        for x in (CX - 110, CX + 110):
            a = Art(34, 60, 6); a.add(a.S((3, 58), (3, 18), (17, 3), (31, 18), (31, 58)), 0xf4bc34, 2.4); a.add(a.S((6, 56), (6, 20), (17, 7), (28, 20), (28, 56)), 0x8ad0ff, v=.62 + .3 * ((a.X + a.Y) % 22 < 8)); a.add(a.R(16.2, 6, 1.8, 50), 0xf4bc34, v=.7); a.add(a.R(5, 30, 24, 1.8), 0xf4bc34, v=.7); im.alpha_composite(a.render(), (int(x - 17), 6))
        for x, y in ((40, 130), (W - 40, 130), (112, 130), (W - 112, 130), (76, 226), (W - 76, 226), (148, 226), (W - 148, 226)): pose(im, colonne(1., c=0xfaf4e4), x, y)
        im = lumiere(im, CX, 84, 130, 0xffffff, .6)
    im.convert('RGB').save(f'{O}/room_{n}.png')
def tour():
    wx = 521; T = 429 + 92; y, x = np.mgrid[0:96, 0:T].astype(float); r = ramp(0x5c5488, 1, .7); row = (y // 12).astype(int); off = (row % 2) * 12; q = np.random.default_rng(2).random((8, 40))[row, ((x + off) // 24).astype(int)]; o = r[np.where(q < .25, 2, np.where(q > .8, 4, 3))]; u, v = (x + off) % 24, y % 12; o[(u < 1) | (v < 1)] = r[1]; o[((u >= 1) & (u < 2) | (v >= 1) & (v < 2)) & (u >= 1) & (v >= 1)] = r[4]
    e = np.minimum(x, T - 1 - x); o[e < 9] = r[4]; o[(e < 9) & (y % 24 < 1)] = r[1]; o[e < 1] = r[0]; o[(e >= 8) & (e < 10)] = r[1]; o[(x > T - 9)] = o[(x > T - 9)] * .75; Image.fromarray(np.clip(o, 0, 255).astype(np.uint8)).save(f'{O}/tour_mur.png')
    a = Art(T + 12, 18, 4); a.add(a.R(1, 3, T + 10, 12, 2), 0x9a90c0, 3); a.add(a.R(1, 6.4, T + 10, 4), 0xf4bc34, 1.6); a.render().save(f'{O}/tour_dalle.png')
    w, h = T + 52, 168; a = Art(w, h, 3); c = w / 2; R_ = 0x7a52c8
    a.add(a.R(c - 1.5, 6, 3, 40), 0x9a6a3a, 1.6); a.add(a.S((c + 2, 6), (c + 16, 9), (c + 30, 7), (c + 28, 16), (c + 15, 19), (c + 2, 18)), 0xe8343c, 4, amb=.45)
    a.add(a.P((c, 34), (w - 2, 156), (2, 156)), R_, v=.72); M = a.on(-1); a.mod(M & (a.X > c), -.22)
    for i, y in enumerate(range(48, 156, 9)): a.mod(M & (a.Y > y) & (a.Y < y + 1.4), -.2)
    for y in range(39, 156, 9):
        for x in range(int((y // 9) % 2) * 8, w, 16): a.mod(M & (abs(a.X - x) < .7) & (a.Y > y) & (a.Y < y + 9), -.12)
    a.add(a.P((c, 30), (c + 9, 40), (c, 47), (c - 9, 40)), 0xf4bc34, 4, spec=.4); a.add(a.R(0, 153, w, 8, 2), 0xf4bc34, 3); a.add(a.R(24, 160, w - 48, 6), 0x9a90c0, 2)
    for x in (64, w - 64): a.add(a.P((x - 26, 156), (x - 26, 118), (x, 92), (x + 26, 118), (x + 26, 156)), 0xeae4f4, v=.74 if x < c else .6); a.add(a.P((x - 32, 122), (x, 88), (x + 32, 122), (x + 26, 124), (x, 97), (x - 26, 124)), R_, v=.8); a.add(a.R(x - 9, 118, 18, 32, 9), 0xf4bc34, 2); a.add(a.R(x - 6.6, 121, 13.2, 28, 6.6), 0xffe49a, v=.8); a.mod(a.R(x - .6, 121, 1.2, 28), -.4)
    a.add(a.E(c, 106, 30), 0xf4bc34, 4); a.add(a.E(c, 106, 25), 0xffffff, 12, amb=.48); a.add(a.E(c, 106, 25) & (a.Y < 103), 0xe8343c, 12, sep=False); a.add(a.R(c - 25, 103, 50, 6), 0x2a2438, v=.3); a.add(a.E(c, 106, 9), 0x2a2438, v=.3); a.add(a.E(c, 106, 6), 0xffffff, v=.96); a.render().save(f'{O}/tour_toit.png')
    y, x = np.mgrid[0:92, 0:604].astype(float); im = Image.new('RGBA', (604, 92)); g = ramp(0x4a9a44, 1, .7); o = np.zeros((92, 604, 4), np.uint8); t = y > 40 + (nz(8, x / 604, .3) - .5) * 10; o[t, :3] = g[np.where(nz(8, x / 400, y / 200) > .55, 4, 3)][t]; o[t, 3] = 255; e = t & ~np.roll(t, 1, 0); o[e, :3] = g[5]; im = Image.fromarray(o); p = ramp(0xe2d2b4); arr = np.array(im); m = (y > 44) & (abs(x - 302) < 22 + (y - 44) * .5); arr[m, :3] = p[np.where((x // 11 + y // 8) % 2, 3, 4).astype(int)][m]; im = Image.fromarray(arr)
    a = Art(T + 12, 50, 4); a.add(a.R(6, 0, T, 44), 0x5c5488, v=.55); a.add(a.R(0, 40, T + 12, 9, 2), 0x9a90c0, 3); c = (T + 12) / 2; a.add(a.R(c - 34, 4, 68, 60, 30), 0xf4bc34, 3); a.add(a.R(c - 28, 10, 56, 60, 26), 0x2a1c40, v=.3); a.add(a.R(c - 22, 17, 44, 60, 20), 0xffdc90, v=.74, sep=False)
    im.alpha_composite(a.render(), (int(302 - c), 0)); [pose(im, sapin(1.3, i), x, 74) for i, x in enumerate((20, 584))]; [pose(im, arbre(1.1, i), x, 84) for i, x in enumerate((52, 552, 92, 512))]; [pose(im, buisson(1.1, i), x, 80) for i, x in enumerate((226, 378, 140, 464))]; [pose(im, lampadaire(1.1), x, 78) for x in (252, 352)]; im.save(f'{O}/tour_pied.png')
    h, w = 454, 604; y, x = np.mgrid[0:h, 0:w].astype(float); S_ = ramp_of([0x0c0e2c, 0x12153c, 0x1a1c50, 0x262462, 0x352e76, 0x4a3c8a, 0x6a50a0]); t = y / h * 6.4 + (nz(4, x / 900, y / 500) - .5) * 1.1; o = S_[np.clip(t, 0, 6).astype(int)]; g = np.random.default_rng(8); im = Image.fromarray(o.astype(np.uint8)); d = ImageDraw.Draw(im)
    for i in range(130): X, Y = int(g.integers(2, w - 2)), int(g.integers(2, h - 120)); d.point((X, Y), fill=(0xe8, 0xe4, 0xff) if i % 4 else (0xff, 0xf0, 0xb0)); (d.point([(X - 1, Y), (X + 1, Y), (X, Y - 1), (X, Y + 1)], fill=(0x9a, 0x94, 0xd8)) if i % 9 == 0 else None)
    a = Art(46, 46, 6); a.add(a.E(23, 23, 20) & ~a.E(31, 18, 17), 0xfff0b8, 9, amb=.6, noline=True); im = im.convert('RGBA'); im.alpha_composite(a.render(outline=False), (30, 28)); arr = np.array(im)
    for b, am, c in ((350, 60, 0x2a2560), (392, 46, 0x1e1c4a)): yy = b + (nz(12, x / 1000 + b, .2) - .5) * am * 2; m = y > yy; arr[m, :3] = rgb(c); e = m & (y < yy + 1.5); arr[e, :3] = np.array(rgb(c)) + 26
    Image.fromarray(arr).convert('RGB').save(f'{O}/tour_ciel.png')
def go(n): salle(n) if n else tour()
if __name__ == '__main__':
    from multiprocessing import Pool
    with Pool(4) as p: p.map(go, [5, 0, 1, 2, 3, 4], 1)
    o = Image.new('RGB', (1300, 760), (40, 40, 60)); [o.paste(Image.open(f'{O}/room_{n}.png'), (((n - 1) % 3) * 433, ((n - 1) // 3) * 202)) for n in (1, 2, 3, 4, 5)]; o.paste(Image.open(f'{O}/tour_ciel.png').crop((0, 0, 430, 300)), (866, 202)); t = Image.open(f'{O}/tour_toit.png'); o.paste(t, (0, 460), t); t = Image.open(f'{O}/tour_pied.png'); o.paste(t, (0, 640), t); o.save(f'{O}/_apercu.png')
