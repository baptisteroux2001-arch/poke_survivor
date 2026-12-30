"""Sols de combat : calmes et peu contrastés (les Pokémon et les attaques doivent ressortir), sans couture. Sol 512×512, décor 1024×1024."""
from neo import *; from props import *; from fxs import nz; from iles import ENFER, braise, craquelures, assombrir, VEG_MORTE; import sys, os
O = sys.argv[1]; os.makedirs(O, exist_ok=True); N = 512; y, x = np.mgrid[0:N, 0:N].astype(float); f = lambda c, o=0., m=1: nz(c, x / N * m + o, y / N * m + o * 1.7)
_ramp = ramp
def ramp(c, sat=1, con=1):
    r_ = _ramp(c, sat, con); return rgb(c) + (r_ - rgb(c)) * (.6 if con < .5 else 1)
def tufts(col, g, r, n, lv, shape):
    for _ in range(n):
        a, b = int(r.integers(0, N)), int(r.integers(0, N)); t = lv[r.integers(len(lv))]
        for dx, dy in shape[r.integers(len(shape))]: col[(b + dy) % N, (a + dx) % N] = g[t]
GR = [[(0, 0), (2, 0), (1, 1)], [(0, -1), (0, 0), (2, -1), (2, 0), (4, 0), (1, 1), (3, 1)], [(0, 0), (1, 1), (3, 0), (2, 1)]]; GV = [[(0, 0), (1, 0)], [(0, 0), (1, 0), (2, 0), (1, 1)], [(0, 0)]]; VG = [[(q, 0) for q in range(6)] + [(-1, 1), (6, 1)], [(q, 0) for q in range(4)] + [(-1, 1), (4, 1)]]
def zones(g, a=.41, b=.61, o=0., c=6): n = f(c, o) * .7 + f(12, o + .3) * .3; return g[np.where(n < a, 2, np.where(n > b, 4, 3))].copy(), n
def dalles(g, t, r, jeu=.35):
    i, j = (x // t).astype(int), (y // t).astype(int); q = r.random((N // t, N // t))[j % (N // t), i % (N // t)]; col = g[np.where(q < jeu * .5, 2, np.where(q > 1 - jeu * .5, 4, 3))].copy(); u, v = x % t, y % t; col[(u == 0) | (v == 0)] = g[1]; m = (u == 1) | (v == 1); col[m & (u > 0) & (v > 0)] = g[4]; col[((u == t - 1) | (v == t - 1)) & (u > 0) & (v > 0)] = g[2]; return col
def disque(col, g, cx, cy, rr, w, t, op=1.):
    d = np.hypot((x - cx + N / 2) % N - N / 2, (y - cy + N / 2) % N - N / 2); m = abs(d - rr) < w; col[m] = col[m] * (1 - op) + g[t] * op
def ball(col, g, cx, cy, R, op=.5, t=4): disque(col, g, cx, cy, R, 2, t, op); disque(col, g, cx, cy, R * .3, 2, t, op); dx = (x - cx + N / 2) % N - N / 2; dy = (y - cy + N / 2) % N - N / 2; m = (abs(dy) < 2) & (abs(dx) < R - 2) & (abs(dx) > R * .3 + 2); col[m] = col[m] * (1 - op) + g[t] * op
def fissures(col, r, n, R_, L=(40, 110), w=1):
    for _ in range(n):
        a, b, t = r.uniform(0, N), r.uniform(0, N), r.uniform(0, 6.28); 
        for i in range(int(r.integers(*L))):
            t += r.uniform(-.45, .45); a += math.cos(t); b += math.sin(t)
            for dx, dy, c in R_: col[int(b + dy) % N, int(a + dx) % N] = c
def sol(n):
    r = np.random.default_rng(len(n) * 7 + ord(n[0]))
    if n == 'prairie': g = ramp(0x4c9a42, .82, .42); col, z = zones(g); tufts(col, g, r, 900, [2, 4, 4], GR)
    if n == 'desert': g = ramp(0xdcb068, .8, .36); col, z = zones(g, .36, .64, .2, 4); q = np.sin((y * 2 * np.pi * 26 / N) + np.sin(x * 2 * np.pi * 3 / N + f(4) * 5) * 1.9 + f(4, .5) * 9); col[q > .95] = g[5]; col[(q > .86) & (q <= .95)] = g[4]; col[q < -.96] = g[2]; tufts(col, g, r, 260, [2, 5], GV)
    if n == 'ocean': g = ramp_of([0x1c5a96, 0x2672b4, 0x2c7cc0, 0x3286ca, 0x3e94d4, 0x5cacde, 0xa0d8f0]); col, z = zones(g, .38, .64, .1, 4); e = abs(f(6, .4) - .5) < .012; col[e & (f(12, .2) > .5)] = g[4]; tufts(col, g, r, 230, [4, 5], VG)
    if n == 'centrale': g = ramp(0x66708a, .8, .4); col = dalles(g, 64, r); u, v = x % 64, y % 64; m = np.isin(u, (5, 58)) & np.isin(v, (5, 58)); col[m] = g[5]; q = ((x // 64 + 3 * (y // 64)) % 8 == 2) & (u > 14) & (u < 50) & (v > 20) & (v < 44); col[q] = g[2]; col[q & (v % 4 < 2)] = g[1]
    if n == 'roche': g = ramp(0x857f8e, .7, .4); col, z = zones(g, .42, .6, .3); tufts(col, g, r, 520, [2, 2, 4], GV); fissures(col, r, 13, [(0, 0, g[1]), (0, 1, g[4])], (18, 50))
    if n == 'volcan': g = ramp(0x54403f, .8, .46); col, z = zones(g, .42, .6, .6); tufts(col, g, r, 520, [2, 4], GV); c = craquelures(N, N, 118, 11, True); w = np.clip((f(6, .37) - .4) * 7, 0, 2.2); lv = ramp_of([0x3e2a2c, 0x7a2c1c, 0xb4481e, 0xd8702c]); m = (w > .3) & (c < w + 1.4); col[m] = lv[0]; m = (w > .5) & (c < w); col[m] = lv[1]; m = c < w - .9; col[m] = lv[2]
    if n == 'tour': g = ramp(0x665a86, .8, .42); col, z = zones(g, .42, .6, .8); tufts(col, g, r, 640, [2, 4], GR)
    if n == 'antre': g = ramp(0x94836a, .72, .4); col = dalles(g, 64, r, .6); z = f(6, .5) * .6 + f(12, .1) * .4; t = ramp(0x7c8a52, .8, .4); m = z > .64; col[m] = t[3]; col[m & (z < .655)] = t[2]; fissures(col, r, 9, [(0, 0, g[1])], (14, 40)); tufts(col, g, r, 240, [2, 4], GV)
    if n == 'arene_glace': g = ramp(0x86b8dc, .75, .36); col = dalles(g, 64, r, .3); ball(col, g, 256, 256, 104, .55, 5); q = ((x + y) % 128 < 7) & (f(6, .2) > .55); col[q] = col[q] * .55 + g[5] * .45; fissures(col, r, 6, [(0, 0, g[5]), (0, 1, g[2])], (20, 60))
    if n == 'arene_foudre': g = ramp(0x5c5f7c, .8, .4); j = ramp(0xd8b03c, .8, .5); col = dalles(g, 64, r, .3); ball(col, j, 256, 256, 104, .5, 3); [col.__setitem__((slice(k, k + 2), slice(None)), j[2] * .6 + g[3] * .4) for k in (31, 479)]
    if n == 'arene_feu': g = ramp(0x7c4438, .8, .42); j = ramp(0xe88430, .9, .5); col = dalles(g, 64, r, .4); ball(col, j, 256, 256, 104, .45, 3); fissures(col, r, 6, [(0, 1, j[1]), (0, 0, j[3])], (20, 50))
    if n == 'arene_psy': g = ramp(0x5c4490, .8, .42); j = ramp(0xc884f0, .8, .5); col = dalles(g, 64, r, .3); [disque(col, j, 256, 256, k, 1.5, 3, .45) for k in (60, 96, 132)]; [disque(col, j, 0, 0, k, 1.5, 3, .3) for k in (36, 64)]
    if n == 'arene_maitre': g = ramp(0xc8b894, .6, .36); j = ramp(0xd8a838, .9, .5); col = dalles(g, 64, r, .4); ball(col, j, 256, 256, 104, .6, 3); disque(col, j, 256, 256, 118, 1.2, 3, .5); [disque(col, j, a, b, 20, 1.5, 3, .4) for a, b in ((0, 0),)]
    Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(f'{O}/ground_{n}.png')
def adouci(im, sol, t=.3): a = np.array(im).astype(float); a[..., :3] = a[..., :3] * (1 - t) + np.array(sol) * t; return Image.fromarray(a.astype(np.uint8))
def touffe(k, v, c=0x4c9a42): a = Art(16, 12, 6, k); [a.add(a.L([(8 + q * .5, 11.4), (8 + q * 1.1, 6), (8 + q * 1.9, 2 + abs(q) * .8)], 2.2, .8), c, 1, amb=.5) for q in (-3, 3, -1.4, 1.4, 0)]; return a.render()
def nenuph(k, v): a = Art(26, 16, 6, k); a.add(a.E(9, 8, 8, 5.6), 0x4aa85a, 4); a.mod(a.P((9, 8), (17, 3), (17, 7)), -.4); a.add(a.E(20, 11, 5, 3.6), 0x4aa85a, 3); a.add(a.E(7, 6, 2.6, 2.2), 0xff9ac0, 2, amb=.55); return a.render()
def banc(k, v): a = Art(64, 34, 6, k); q = a.S((4, 18), (14, 7), (32, 4), (52, 8), (60, 18), (48, 28), (26, 30), (10, 26)); a.add(q, 0xf0dca0, v=.7, noline=True); a.add(a.E(32, 15, 17, 7), 0x7cc858, v=.66, sep=False, noline=True); return a.render(outline=False)
def mare(k, v, R_): a = Art(70, 40, 6, k); a.add(a.S((4, 20), (16, 8), (36, 4), (56, 9), (66, 20), (54, 32), (30, 36), (12, 31)), R_, v=.4); a.add(a.S((8, 20), (18, 11), (36, 8), (54, 12), (61, 20), (51, 29), (31, 32), (15, 28)), R_, v=.6, sep=False); a.add(a.E(30, 18, 14, 5), R_, v=.75, sep=False); return a.render()
LV = ramp_of([0x3a1c18, 0x8a2a18, 0xc24a1c, 0xd8662a, 0xe88a3c, 0xf0a850, 0xf8d080])
def grille(k, v): a = Art(46, 30, 6, k); a.add(a.R(1, 1, 44, 28, 3), 0x4c5570, 1.6); [a.mod(a.R(6 + 7 * i, 6, 3.4, 18, 1), -.4) for i in range(5)]; return a.render()
def sceau(k, v): a = Art(60, 40, 6, k); a.add(a.E(30, 20, 28, 18), 0xb0a080, 2); a.add(a.E(30, 20, 23, 14.4), 0x94836a, v=.6, sep=False); a.add(a.E(30, 20, 9, 5.6), 0xb0a080, v=.74); return a.render()
Q = {
 'prairie': (0x4c9a42, [(buisson, 1.15, {}), (buisson, .9, {}), (touffe, 1, {}), (touffe, 1, {}), (touffe, 1, {}), (fleur, 1, {}), (fleur, 1, {}), (fleur, 1, {}), (rocher, .7, {})]), 'desert': (0xdcb068, [(cactus, 1, {}), (rocher, 1, dict(c=0xb88a5c)), (rocher, .7, dict(c=0xc89a68)), (buisson, .8, dict(c=0xa8a24c)), (touffe, 1, dict(c=0xa8983c))]),
 'ocean': (0x3286ca, [(banc, 1, {}), (nenuph, 1, {}), (rocher, .8, dict(c=0x7c98a8)), (nenuph, .8, {}), (rocher, .55, dict(c=0x7c98a8))]), 'centrale': (0x66708a, [(bobine, 1, {}), (grille, 1, {}), (grille, 1, {}), (rocher, .5, dict(c=0x707a94))]),
 'roche': (0x857f8e, [(rocher, 1.1, {}), (rocher, .7, {}), (cristal, .7, dict(c=0xb490ea)), (cristal, .6, dict(c=0x8ab4f0)), (rocher, .5, {})]), 'volcan': (0x54403f, [(rocher, 1.1, dict(c=0x5a4048)), (rocher, .7, dict(c=0x6a4c50)), (cristal, .55, dict(c=0xe0702c)), (rocher, .5, dict(c=0x6a4c50))]),
 'tour': (0x665a86, [(tombe, 1.1, {}), (tombe, 1.1, {}), (touffe, 1, dict(c=0x7a68a8)), (buisson, .8, dict(c=0x6a58a0)), (lampadaire, .9, {}), (touffe, 1, dict(c=0x7a68a8))]), 'antre': (0x94836a, [(temple_col, .95, {}), (sceau, 1, {}), (rocher, .8, dict(c=0x8c7c64)), (buisson, .8, dict(c=0x8aa04c)), (touffe, 1, dict(c=0x7c8a52))]),
}
def decor(n, h=''):
    base, L = Q[n]; r = np.random.default_rng(ord(n[1]) * 3 + len(n)); D = 1024; o = Image.new('RGBA', (D, D)); a = np.zeros((D, D, 4), np.uint8); pts = []; nb = 34 if n in ('prairie', 'roche', 'desert') else 26
    for i in range(nb):
        f_, k, kw = L[i % len(L)]; im = f_(k, int(r.integers(4)), **kw)
        for _ in range(400):
            px, py = r.uniform(50, D - 50), r.uniform(60, D - 20)
            if all(math.hypot(px - q, (py - t)) > 118 for q, t in pts): break
        pts.append((px, py)); im = adouci(im, rgb(base), .2); w = im.width * .44; yy, xx = np.mgrid[0:D, 0:D]
        if f_ not in (banc, mare, grille, sceau, fleur, touffe, nenuph): e = Image.new('RGBA', (int(2 * w) + 2, int(w * .7) + 2)); ImageDraw.Draw(e).ellipse([0, 0, 2 * w, w * .7], fill=(20, 20, 40, 66)); o.alpha_composite(e, (int(px - w + 2), int(py - w * .38)))
        o.alpha_composite(im, (int(px - im.width / 2), int(py - im.height)))
    o.save(f'{O}/{h}decor_{n}.png')
def sol_h(n):
    e = ENFER[n]; r = np.random.default_rng(ord(n[0]) + 50); g = ramp(e['g'], .9, .42); lv = braise(e['c'])
    if n in ('centrale', 'antre'): col = dalles(g, 64, r, .5)
    else: col, z = zones(g, .42, .6, .2)
    tufts(col, g, r, 420, [2, 4], GV); c = craquelures(N, N, 102, ord(n[1]), True); w = np.clip((f(6, .37) - .56) * 8, 0, 1.7); m = (w > .35) & (c < w + 1.2); col[m] = g[1] * .7; m = (w > .5) & (c < w); col[m] = lv[1] * .5 + lv[2] * .5; m = c < w - .8; col[m] = lv[3]; Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(f'{O}/hground_{n}.png')
def decor_h(n):
    e = ENFER[n]; A = Q[n]; m = {'sol': A}; sv = Q[n]; L = []
    for f_, k, kw in A[1]:
        if f_ in VEG_MORTE and f_ is not fleur: L.append((lambda k_, v, f_=f_: VEG_MORTE[f_](k_, v), k * .8, {}))
        elif f_ is mare: L.append((mare, k, dict(R_=braise(e['c']))))
        elif f_ in (fleur, touffe, nenuph): L.append((lambda k_, v: cristal(.5 * k_, v, c=e['c']), 1, {}))
        elif f_ is banc: L.append((lambda k_, v: rocher(1.1 * k_, v, c=0x5a4448), 1, {}))
        else: L.append((lambda k_, v, f_=f_, kw=kw: assombrir(e['c'])(f_(k_, v, **kw)), k, {}))
    Q[n] = (e['g'], L); decor(n, 'h'); Q[n] = sv
AR = ['arene_glace', 'arene_foudre', 'arene_feu', 'arene_psy', 'arene_maitre']
if __name__ == '__main__':
    from multiprocessing import Pool
    with Pool(4) as p: V = sys.argv[2:] or list(Q); p.map(sol, V + ([] if sys.argv[2:] else AR)); p.map(decor, V); p.map(sol_h, V); p.map(decor_h, V)
    o = Image.new('RGB', (480 * 4, 270 * 2))
    for i, n in enumerate(Q):
        g = Image.open(f'{O}/hground_{n}.png'); t = Image.new('RGB', (480, 270)); [t.paste(g, (u, v)) for u in (0, 512) for v in (0, 512)]; d = Image.open(f'{O}/hdecor_{n}.png').crop((200, 200, 680, 470)); t.paste(d, (0, 0), d); o.paste(t, (480 * (i % 4), 270 * (i // 4)))
    o.save(f'{O}/_apercu.png')
