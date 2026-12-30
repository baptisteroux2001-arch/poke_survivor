from neo import *; from props import *; from fxs import nz; import sys, os
STAGES = [(140, 350), (234, 384), (330, 350), (306, 270), (190, 250), (150, 160), (262, 108), (372, 168), (470, 248), (500, 140)]
SEA = ramp_of([0x1c4a8c, 0x2f76c6, 0x347fd0, 0x3f92e0, 0x5cb0f0, 0x8fd4fa, 0xe8faff])
def curve(pts, n=26): return spline(pts, False, n)
def paste(o, im, x, y):
    im = im if isinstance(im, Image.Image) else Image.fromarray(im); o.alpha_composite(im, (0, 0)) if False else o.paste(im, (int(x), int(y)), im)
class World:
    """Une île : mer en paliers, plage ou falaise, sol en 5 tons, plateaux, chemin courbe, décors posés du fond vers l'avant."""
    def __init__(s, w, h, seed, mask, ground, **c):
        s.w, s.h, s.c = w, h, c; s.k = c.get('k', 1.); s.rng = np.random.default_rng(seed); s.seed = seed; s.y, s.x = np.mgrid[0:h, 0:w].astype(float); k = s.k
        s.d = mask(s.x, s.y); s.land = s.d > 0; s.inn = nd.distance_transform_edt(s.land); s.out = nd.distance_transform_edt(~s.land); s.path = np.full((h, w), 1e3); s.items = []; s.lvl = np.zeros((h, w), int); s.sea = c.get('sea', SEA); s.g = ramp(ground, *c.get('gs', (1, .8))) if isinstance(ground, int) else ground; s.n = lambda q, sc, o=0: nz(q, s.x / sc / k + seed * .37 + o, s.y / sc / k + seed * .71 + o); s.blocks = []
    def road(s, pts, r):
        q = curve(pts) if len(pts) > 2 else np.array([np.array(pts[0]) * (1 - t) + np.array(pts[1]) * t for t in np.linspace(0, 1, 40)]); im = Image.new('L', (s.w * 2, s.h * 2), 255); ImageDraw.Draw(im).line([tuple(p * 2) for p in q], fill=0, width=2); s.path = np.minimum(s.path, nd.distance_transform_edt(np.array(im) > 0)[::2, ::2] / 2); s.pr = r
    def plateau(s, th=.6, sc=230, o=.4, keep=26): n = s.n(4, sc, o); s.lvl = ((n > th) & (s.path > keep * s.k) & (s.inn > 30 * s.k)).astype(int); s.lvl = nd.binary_opening(s.lvl, iterations=max(1, int(6 * s.k))).astype(int); s.lvl = nd.binary_closing(s.lvl, iterations=max(1, int(4 * s.k))).astype(int); return s
    def free(s, x, y, r, hard=0):
        if not (0 <= x < s.w and 0 <= y < s.h): return False
        xi, yi = int(x), int(y); return s.inn[yi, xi] > r * .6 + hard and s.path[yi, xi] > r + (s.pr if hasattr(s, 'pr') else 0) and all((x - a) ** 2 / (b + r) ** 2 + (y - e) ** 2 / (f + r * .7) ** 2 > 1 for a, e, b, f in s.blocks)
    def put(s, im, x, y, sh=.42, block=True, r=None, front=0):
        xi, yi = min(max(int(x), 0), s.w - 1), min(max(int(y), 0), s.h - 1); s.items.append((y, x, im, sh, s.lvl[yi, xi]));
        if block: s.blocks.append((x, y - im.height * .16 + front / 2, r or im.width * .5, (r * .6 if r else im.height * .22 + 4 * s.k) + front / 2))
    def scatter(s, fns, n, gap, dens=None, tries=40, edge=0, lo=.5):
        got = 0; pts = []
        for _ in range(n * tries):
            if got >= n: break
            x, y = s.rng.uniform(4, s.w - 4), s.rng.uniform(6, s.h - 3)
            if dens is not None and dens[int(y), int(x)] < lo + s.rng.uniform(-.05, .05): continue
            if not s.free(x, y, gap * .5, edge) or any((x - a) ** 2 + ((y - b) * 1.5) ** 2 < gap * gap for a, b in pts): continue
            l = s.lvl[max(0, int(y) - 3):int(y) + 5, max(0, int(x) - 6):int(x) + 7]
            if l.size and l.min() != l.max(): continue
            im = fns[s.rng.integers(len(fns))](int(s.rng.integers(0, 4))); q = [int(min(max(y - im.height * t, 0), s.h - 1)) for t in (.35, .7, 1)]
            if hasattr(s, 'pr') and min(s.path[j, int(x)] for j in q) < s.pr + im.width * .3: continue
            s.put(im, x, y, block=False); pts.append((x, y)); got += 1
        return s
    def render(s, ch=15):
        k, x, y = s.k, s.x, s.y; H = max(3, round(ch * k)); out = np.zeros((s.h, s.w, 3)); bank = s.c.get('bank', 'sable'); S_ = s.sea
        # mer : paliers de profondeur, écume, vaguelettes
        wob = (s.n(6, 90) - .5) * 14 * k; dd = s.out + wob; idx = np.where(dd < 9 * k, 4, np.where(dd < 20 * k, 3, 2)); idx = np.where((dd >= 20 * k) & (s.n(4, 260, .2) < .34), 1, idx); out[:] = S_[idx]
        f2 = (abs(dd - 13 * k) < .8) & (s.n(8, 60, .3) > .42); out[f2] = S_[5]; out[(s.out > 0) & (s.out <= max(1.5, 2.6 * k))] = S_[6]
        for _ in range(int(s.w * s.h / 2600 / k ** .5)):
            a, b = int(s.rng.integers(6, s.w - 8)), int(s.rng.integers(4, s.h - 4))
            if s.out[b, a] > 24 * k: L = int(s.rng.integers(3, 6)); out[b, a:a + L] = S_[4]; out[b + 1, a - 2:a] = S_[4]; out[b + 1, a + L:a + L + 2] = S_[4]
        # sol
        g = s.g; big = s.n(4, 150, .1) * .62 + s.n(8, 110, .6) * .38; gi = np.where(big > .6, 4, np.where(big < .4, 2, 3)); col = g[gi].copy()
        if s.c.get('tex', 'herbe') == 'herbe':
            for _ in range(int(s.w * s.h / 120)):
                a, b = int(s.rng.integers(3, s.w - 4)), int(s.rng.integers(3, s.h - 3)); q = min(gi[b, a] + (1 if s.rng.random() < .55 else -1), 5); col[b, a] = g[q]; col[b, a + 2] = g[q]; col[b + 1, a + 1] = g[q]
        elif s.c['tex'] == 'dune':
            q = np.sin((y + 9 * k * np.sin(x / 34 / k + s.n(4, 200) * 7) + s.n(4, 160) * 50 * k) / (4.4 * k)); col[(q > .93)] = g[5]; col[(q < -.95)] = g[2]
        else:
            for _ in range(int(s.w * s.h / 210)): a, b = int(s.rng.integers(3, s.w - 5)), int(s.rng.integers(3, s.h - 3)); L = int(s.rng.integers(1, 4)); up = s.rng.random() < .5; col[b, a:a + L] = g[4 if up else 2]; col[b + 1, a:a + L] = g[2 if up else 1]
        if s.c.get('tiles'):
            t = s.c['tiles']; col[((x + (y // t % 2) * t / 2) % t < 1) | (y % t < 1)] = g[2]; col[(y % t >= 1) & (y % t < 2)] = g[4]
        if bank == 'sable':
            r = ramp(s.c.get('sand', 0xecd08a), 1, .7); bw = (9 + 9 * s.n(6, 100, .8)) * k; m = s.inn < bw; col[m] = r[4]; col[m & (s.inn < 3.4 * k)] = r[3]; col[m & (s.inn < 1.8 * k)] = r[2]; col[(s.inn >= bw) & (s.inn < bw + 1.4)] = g[1]
        else: col[s.inn < 2.2 * k + .8] = g[5]
        for fx, fy, rx, ry, kind in s.c.get('mares', []):
            r = np.sqrt(((x - fx) / rx) ** 2 + ((y - fy) / ry) ** 2) + (s.n(6, 70, .9) - .5) * .4; L = {'eau': SEA, 'lave': ramp_of([0x7a1a10, 0xb82a14, 0xe84a18, 0xff7a1c, 0xffa62e, 0xffd24a, 0xfff0a0]), 'glu': ramp(0x9a4ac0)}[kind]
            col[r < 1.12] = g[1] if kind != 'eau' else ramp(0xecd08a)[3]; m = r < 1; col[m] = L[3]; col[m & (r > .8)] = L[2 if kind == 'eau' else 5]; col[m & (r < .55) & (s.n(8, 60, .5) > .5)] = L[4]
        if hasattr(s, 'pr'):
            r = ramp(s.c.get('road', 0xe2bf82), 1, .75); p = s.path0 if hasattr(s, 'path0') else s.path; e = p + (s.n(8, 50, .15) - .5) * 2.6; m = (e < s.pr) & s.land; col[m] = r[3]; col[m & (e > s.pr - 2)] = r[2]; col[(e >= s.pr) & (e < s.pr + 1.1) & s.land] = g[1]; col[m & (e < s.pr - 3) & (s.n(12, 30, .4) > .63)] = r[4]
        # du fond vers l'avant : plateaux et falaises
        cr = ramp(s.c.get('cliff', 0x9a7450), 1, .9); xs = np.arange(s.w); strat = nz(12, xs / 60 / k + s.seed, .3)
        ext = s.lvl.copy(); base = H if bank != 'sable' else max(2, round(5 * k))
        for yy in range(s.h):
            on = s.land[yy]; L = s.lvl[yy]
            ty = yy - L * H; c = xs[on & (ty >= 0)]; out[ty[c], c] = col[yy, c]
            nx = yy + 1
            if nx >= s.h: continue
            l2 = s.lvl[nx]
            for c in xs[on & s.land[nx] & (l2 < L)]:
                for j in range(1, H * (L[c] - l2[c]) + 1):
                    t = j / H; q = 4 if j == 1 else 3 if t < .35 else 2 if t < .75 else 1; q = max(0, min(5, q + (1 if strat[c] > .62 else -1 if strat[c] < .36 else 0))); 
                    if 0 <= ty[c] + j < s.h: out[ty[c] + j, c] = cr[q]
            for c in xs[on & ~s.land[nx]]:
                for j in range(1, base + 1):
                    if yy + j < s.h and not s.land[yy + j, c]: t = j / base; q = 4 if j == 1 else 3 if t < .4 else 2 if t < .8 else 1; q = max(0, min(5, q + (1 if strat[c] > .62 else -1 if strat[c] < .36 else 0))); out[yy + j, c] = (cr if bank != 'sable' else ramp(s.c.get('sand', 0xecd08a)))[q if bank != 'sable' else max(1, q - 1)]
                for j in range(base + 1, base + 3):
                    if yy + j < s.h and not s.land[yy + j, c]: out[yy + j, c] = S_[6 if j == base + 1 else 5]
        # liseré clair en haut des plateaux, ombre au pied
        o = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).convert('RGBA'); arr = np.array(o).astype(float)
        for yb, xb, im, sh, L in s.items:
            if sh: rx, ry = im.width * sh, max(2, im.width * sh * .36); cy = yb - L * H - 1; m = (((x - xb - rx * .22) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1); arr[m, :3] = arr[m, :3] * np.array([.68, .7, .8])
        o = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
        for yb, xb, im, sh, L in sorted(s.items, key=lambda q: q[0]): o.paste(im, (int(xb - im.width / 2), int(yb - im.height - L * H + 1)), im)
        return o
def big(seed, rx=280, ry=196, cy=226, amp=.3):
    def f(x, y): t = np.arctan2((y - cy) / ry, (x - 302) / rx); r = np.sqrt(((x - 302) / rx) ** 2 + ((y - cy) / ry) ** 2); return 1 - r + (nz(6, np.cos(t) * .16 + seed * .3, np.sin(t) * .16 + seed * .7) - .5) * amp + (nz(8, x / 260 + seed, y / 260) - .5) * .09
    return f
def isles(list_, k=1):
    def f(x, y): return np.max([1 - np.sqrt(((x - a) / rx) ** 2 + ((y - b) / ry) ** 2) + (nz(8, x / 150 + a, y / 150) - .5) * .28 for a, b, rx, ry in list_], 0)
    return f
W = {}
def world(f): W[f.__name__] = f; return f
def setup(w, r=6.5):
    w.road(STAGES, r); w.path0 = w.path.copy()
    for a, b, rx, ry, _ in w.c.get('mares', []): w.path = np.minimum(w.path, np.maximum(0, (np.hypot((w.x - a) / rx, (w.y - b) / ry) - 1.25) * ry))
    X, Y = STAGES[9]; w.blocks.append((X, Y - 6, 46, 30)); return w
@world
def prairie():
    w = setup(World(604, 454, 3, big(3), 0x62b84a, tex='herbe', mares=[(424, 330, 40, 22, 'eau')])); w.plateau(.6, 260, .55)
    for i, (x, y) in enumerate(((92, 300), (238, 196), (208, 316))): w.put(maison(1., i), x, y, front=26)
    w.put(labo(1.), 396, 262, front=26); w.put(buisson(1.), 124, 306); w.put(buisson(1.), 432, 268)
    w.scatter([lambda v: arbre(1., v)], 95, 21, w.n(4, 170, .35), lo=.52); w.scatter([lambda v: arbre(1., v), lambda v: buisson(1., v)], 26, 30); w.scatter([lambda v: fleur(1., v)], 90, 8, w.n(6, 120, .7), lo=.5); return w
@world
def ocean():
    P_ = [(x, y + 4, 34, 22) for x, y in STAGES[:9]] + [(500, 166, 62, 34), (78, 392, 44, 27), (72, 100, 40, 24), (420, 60, 38, 22), (440, 380, 52, 30), (556, 320, 36, 24), (250, 200, 30, 18)]
    w = World(604, 454, 5, isles(P_), 0x7cc858, tex='herbe', sand=0xf4dc9a, sea=ramp_of([0x155a9a, 0x258ed2, 0x2b98dc, 0x3cb4ea, 0x5fd2f2, 0xa4eefa, 0xf2ffff])); w.path = np.full((454, 604), 1e3)
    for x, y in STAGES[:9]: w.blocks.append((x, y, 15, 10))
    w.blocks.append((500, 146, 48, 34)); w.put(phare(1.), 78, 398); w.put(maison(1., 1), 446, 384, front=26); [w.put(voilier(1., i), x, y, sh=0) for i, (x, y) in enumerate(((372, 310), (214, 60), (552, 226), (172, 434)))]
    w.scatter([lambda v: palmier(.86, v)], 44, 15, lo=0); w.scatter([lambda v: buisson(.7, v), lambda v: rocher(.6, v, c=0xb0a890)], 26, 12); w.bridge = True; return w
@world
def desert():
    w = setup(World(604, 454, 8, big(8), 0xe8bc68, tex='dune', sand=0xf6e0a4, cliff=0xc08a4c, road=0xb98a50, gs=(1, .55), mares=[(420, 330, 38, 19, 'eau')])); w.plateau(.6, 240, .15)
    w.put(cabane(1.1), 244, 210, front=26); w.put(tente(1.), 300, 206); w.put(tente(1., 1), 100, 300); [w.put(palmier(1., i), x, y) for i, (x, y) in enumerate(((380, 326), (398, 350), (452, 350), (462, 324), (426, 308)))]; [w.put(cloture(1.), x, 222, sh=0) for x in (206, 224)]
    w.scatter([lambda v: cactus(1., v)], 40, 34); w.scatter([lambda v: rocher(1., v, c=0xb88a5c), lambda v: rocher(.7, v, c=0xc89a68)], 34, 30); w.scatter([lambda v: buisson(.8, v, c=0xa8a24c)], 22, 26); return w
@world
def centrale():
    w = setup(World(604, 454, 11, big(11), 0x8a93a8, tex='roche', bank='falaise', cliff=0x5c647c, road=0xc8ccd8, gs=(1, .55), tiles=24)); w.plateau(.62, 250, .3)
    w.put(centrale_b(1.15), 236, 206, front=26); w.put(centrale_b(.85), 418, 306, front=26); w.put(centrale_b(.8), 92, 260, front=26)
    for x, y in ((72, 206), (112, 128), (196, 92), (330, 82), (424, 96), (540, 236), (520, 312), (452, 384), (366, 406), (78, 340)): w.put(pylone(1.05), x, y)
    w.scatter([lambda v: bobine(1., v)], 34, 34); w.scatter([lambda v: buisson(.8, v, c=0x6a9a5a), lambda v: rocher(.7, v, c=0x707a94)], 34, 26); return w
@world
def roche():
    w = setup(World(604, 454, 14, big(14), 0xa9a3a4, tex='roche', bank='falaise', cliff=0x6e6878, road=0xd8cdb8, gs=(1, .6))); w.plateau(.57, 210, .6)
    w.put(montagne(150, 88, seed=4), 236, 220, r=58); w.put(montagne(104, 54, seed=6), 88, 262, r=42); w.put(montagne(130, 72, seed=9), 436, 356, r=52); w.put(montagne(92, 48, seed=3), 412, 122, r=38)
    w.scatter([lambda v: cristal(.8, v, c=0xb490ea), lambda v: cristal(.6, v, c=0x8ab4f0)], 26, 30); w.scatter([lambda v: rocher(1.1, v), lambda v: rocher(.7, v)], 46, 26); w.scatter([lambda v: sapin(.9, v, c=0x4a7a68)], 40, 20, w.n(4, 150, .2), lo=.56); return w
@world
def volcan_():
    w = setup(World(604, 454, 17, big(17), 0x6e4c48, tex='roche', bank='falaise', cliff=0x4a2c30, road=0xb89484, gs=(1, .62), mares=[(92, 268, 34, 17, 'lave'), (428, 340, 48, 22, 'lave'), (214, 326, 26, 13, 'lave')])); w.plateau(.6, 230, .7)
    w.put(volcan(150, 84), 238, 222, r=60); w.put(volcan(92, 46, 3), 412, 124, r=38); w.put(maison(1., 0, toitc=0x8a4a3a), 116, 318, front=26); w.put(maison(1., 1, toitc=0x8a4a3a), 78, 328, front=26)
    w.scatter([lambda v: rocher(1.1, v, c=0x5a4048), lambda v: rocher(.7, v, c=0x6a4c50)], 60, 27); w.scatter([lambda v: arbre_mort(.8, v, c=0x4a3438)], 34, 28); w.scatter([lambda v: cristal(.6, v, c=0xf0702c)], 12, 50); return w
@world
def tour():
    w = setup(World(604, 454, 20, big(20), 0x7c6aa6, tex='herbe', bank='falaise', cliff=0x4a3a6c, road=0xb8aad0, gs=(1, .6))); w.plateau(.6, 240, .25)
    w.put(tour_l(1.12), 236, 214, r=40); w.put(maison(1., 0, toitc=0x5a4490, mur=0xd8d0e4), 392, 270, front=26); w.put(maison(1., 1, toitc=0x5a4490, mur=0xd8d0e4), 434, 282, front=26)
    for i in range(12): w.put(tombe(.95), 372 + (i % 4) * 25, 322 + (i // 4) * 27)
    for i in range(6): w.put(tombe(.95), 74 + (i % 3) * 25, 288 + (i // 3) * 27)
    [w.put(lampadaire(.9), x, y) for x, y in ((206, 236), (282, 226), (116, 372), (356, 384), (446, 214))]
    w.scatter([lambda v: sapin(1., v, c=0x4a3f7c)], 70, 21, w.n(4, 170, .8), lo=.5); w.scatter([lambda v: arbre_mort(.9, v)], 26, 34); w.scatter([lambda v: buisson(.8, v, c=0x6a58a0)], 26, 24); return w
@world
def antre():
    w = setup(World(604, 454, 23, big(23), 0xa8946c, tex='roche', bank='falaise', cliff=0x6c5a48, road=0xe0d0a4, gs=(1, .6))); w.plateau(.56, 210, .45)
    w.put(porte_v(1.2), 412, 132, r=48); w.put(montagne(130, 72, c=0x9a8a70, neige=False, seed=5), 240, 206, r=46); w.put(montagne(110, 60, c=0x9a8a70, neige=False, seed=8), 428, 348, r=42); w.put(montagne(96, 50, c=0x9a8a70, neige=False, seed=1), 82, 270, r=36)
    for q, (x, y) in enumerate(((118, 372), (170, 392), (282, 408), (350, 384), (350, 292), (250, 292), (112, 196), (204, 100), (318, 100), (428, 196))): w.put(temple_col(.9, q), x, y - 8)
    w.scatter([lambda v: rocher(1.1, v, c=0x8c7c64), lambda v: rocher(.7, v, c=0x9c8c70)], 50, 26); w.scatter([lambda v: arbre(.9, v, c=0x7a9a44)], 44, 21, w.n(4, 150, .2), lo=.55); w.scatter([lambda v: buisson(.8, v, c=0x8aa04c)], 26, 26); return w
def bridges(w, im):
    """archipel : pontons de bois entre les îlots"""
    a = np.array(im).astype(float); r = ramp(0xb8834c); q = curve(STAGES, 60)
    for i in range(len(q) - 1):
        (x, y), (x2, y2) = q[i], q[i + 1]; l = math.hypot(x2 - x, y2 - y) or 1; nx, ny = -(y2 - y) / l, (x2 - x) / l
        for t in np.linspace(-5, 5, 23):
            X, Y = int(x + nx * t), int(y + ny * t)
            if 0 <= X < w.w and 0 <= Y < w.h - 4 and w.out[Y, X] > 0:
                a[Y, X, :3] = r[1 if abs(t) > 4.2 else 4 if i % 5 else 2]
                if t > 4.6: a[Y + 1:Y + 3, X, :3] = r[1] * .8
    return Image.fromarray(a.astype(np.uint8))
def build(n):
    w = W[n](); im = w.render()
    if hasattr(w, 'bridge'):
        im = bridges(w, im)
    return im
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    from multiprocessing import Pool
    def go(n): build(n).save(f'{out}/monde_{n.strip("_")}.png')
    with Pool(4) as p: p.map(go, sys.argv[2:] or list(W))
