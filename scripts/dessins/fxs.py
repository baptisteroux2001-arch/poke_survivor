from neo import *; import sys, os
G7 = [40, 84, 122, 160, 196, 228, 255]; GR = ramp_of([g * 0x10101 for g in G7]); Q = 3
def noise(seed, cells, size=256, octv=2):
    out = np.zeros((size, size))
    for o in range(octv):
        c = cells * 2 ** o; g = np.random.default_rng(seed + o).random((c, c)); y, x = np.mgrid[0:size, 0:size] * c / size
        out += nd.map_coordinates(g, [y, x], order=3, mode='grid-wrap') * .55 ** o
    out -= out.min(); return out / out.max()
NS = {k: noise(k * 7 + 1, k) for k in (4, 6, 8, 12)}
def nz(k, x, y):
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); return nd.map_coordinates(NS[k], [(y * 256) % 256, (x * 256) % 256], order=1, mode='grid-wrap')
def grid(w, h): y, x = np.mgrid[0:h * Q, 0:w * Q]; return (x + .5) / Q, (y + .5) / Q
def shrink(I, w, h): return I.reshape(h, Q, w, Q).mean((1, 3))
def img(I, w, h, th=(.0, .14, .3, .46, .62, .78), pal=GR, line=True):
    """intensité → tons nets ; I<=0 : transparent"""
    I = shrink(I, w, h); op = I > 0; idx = np.digitize(I, th[1:]) + 1; e = op & ~nd.binary_erosion(op, border_value=1)
    if line: idx[e] = np.minimum(idx[e], 1)
    o = np.zeros((h, w, 4), np.uint8); o[..., :3] = pal[np.clip(idx, 0, 6)]; o[op, 3] = 255; return Image.fromarray(o)
def join(fr, cols=None):
    cols = cols or len(fr); w, h = fr[0].size; o = Image.new('RGBA', (w * cols, h * -(-len(fr) // cols)))
    for i, f in enumerate(fr): o.paste(f, (i % cols * w, i // cols * h))
    return o
F = {}
def fx(f): F[f.__name__] = f; return f
def art(w, h=None): return Art(w, h, 4)
def dots(a, ps, c=GR):
    for x, y, r in ps:
        if r > .3: a.add(a.E(x, y, r), c, r, amb=.5)
    return a
@fx
def fx_explosion():
    o = []; X, Y = grid(64, 64); r = np.hypot(X - 32, Y - 32); th = np.arctan2(Y - 32, X - 32)
    for f, (R, hole, heat) in enumerate(((14, 0, 1.3), (25, 0, 1.2), (31, 6, 1), (32, 16, .8), (33, 23, .6), (33.5, 28, .42))):
        n = .6 * nz(6, X / 64 + f * .07, Y / 64 + .3) + .4 * nz(12, X / 64, Y / 64 + f * .1); edge = R * (.78 + .22 * n + .06 * np.cos(th * 7 + f)); I = heat * (1 - (r / edge) ** 2) + .35 * n - .1
        I = np.where((r < edge) & (r > hole * (.7 + .6 * n)), np.maximum(I, .02), -1); I = np.where((r < edge) & (r > hole * (.7 + .6 * n)) & (hole > 0), np.maximum(I, .9 * heat * (1 - abs(r - (edge + hole) / 2) / ((edge - hole) / 2 + .1)) * (.5 + n * .8)), I); o.append(img(I, 64, 64))
    return join(o)
def zigzag(rng, x, y0, y1, amp, step):
    p = [(x, y0)]; y = y0
    while y < y1: y = min(y1, y + step * rng.uniform(.6, 1.3)); p.append((x + rng.uniform(-amp, amp) * (1 if y < y1 else .1), y))
    return p
def boltart(w, h, seed, wd, amp, step, branch=3, k=1.):
    a = art(w, h); rng = np.random.default_rng(seed); p = zigzag(rng, w / 2, 0, h, amp, step); br = []
    for _ in range(branch): i = rng.integers(1, len(p) - 1); s = rng.choice([-1, 1]); x, y = p[i]; br.append([(x, y), (x + s * w * .16, y + step * .5), (x + s * w * .13, y + step * .8), (x + s * w * .32, y + step * 1.5)])
    for q in br: a.add(a.L(q, wd * .8 * k, .8, smooth=False), GR, v=.6)
    a.add(a.L(p, wd * k, wd * k, smooth=False), GR, v=.42, sep=False)
    for q in br: a.add(a.L(q[:-1], wd * .4 * k, .6, smooth=False), GR, v=.99, sep=False)
    a.add(a.L(p, wd * .62 * k, wd * .62 * k, smooth=False), GR, v=.75, sep=False); a.add(a.L(p, wd * .34 * k, wd * .34 * k, smooth=False), GR, v=.99, sep=False); return a, p
@fx
def fx_bolt(): return join([boltart(32, 128, s, 7, 7, 17, 2)[0].render() for s in (3, 8, 15)])
@fx
def fx_meteor():
    o = []; X, Y = grid(64, 64)
    for f in range(2):
        u = ((X - 45) + (Y - 45)) / math.sqrt(2); v = ((X - 45) - (Y - 45)) / math.sqrt(2); t = -u / 58; w = 13 * (1 - np.clip(t, 0, 1)) ** .8
        n = nz(8, v / 40, u / 70 + f * .5); I = np.where((t > -.05) & (abs(v) < w * (.72 + .5 * n)), 1.05 - abs(v) / np.maximum(w, .1) * .7 - t * .75 + (n - .5) * .5, -1); r = np.hypot(X - 45, Y - 45); I = np.where(r < 14.4, np.maximum(I, 1.1 - r / 17), I); im = img(I, 64, 64)
        a = art(64); a.add(a.P(*[(45 + 10 * q * math.cos(b), 45 + 10 * q * math.sin(b)) for b, q in zip(np.linspace(0, 6.28, 9)[:-1], (1, .9, 1.05, .92, 1, .88, 1.04, .95))]), GR, 6, amb=.12, dif=.5); a.mod(a.E(42, 42, 2.6), -.2); a.mod(a.E(48, 47, 2), -.2); k = a.render(); im.paste(k, (0, 0), k); o.append(im)
    return join(o)
@fx
def fx_ring():
    o = []; X, Y = grid(128, 128); r = np.hypot(X - 64, Y - 64); th = np.arctan2(Y - 64, X - 64)
    for f in range(2):
        n = nz(8, th / 6.283 * 2, r / 200 + f * .5); w = 4.4 + 3.4 * n; I = np.where(abs(r - 57) < w, 1.02 - abs(r - 57) / w, -1); I = np.where((abs(r - 45) < 1.2) & (np.cos(th * 16 + f * 3.14) > .2), .35, I); o.append(img(I, 128, 128))
    return join(o)
@fx
def fx_aura():
    o = []; X, Y = grid(128, 128); r = np.hypot(X - 64, Y - 64); th = np.arctan2(Y - 64, X - 64)
    for f in range(2):
        I = np.where(abs(r - 60) < 2.2, .8, -1); I = np.where(abs(r - 52.5) < .8, .5, I); I = np.where((abs(r - 56.3) < 1.6) & (np.cos(th * 24 + f * math.pi) > .55), .95, I)
        for k in range(2):
            t2 = th + k * math.pi / 3 + f * .13; d = r * np.cos((t2 + math.pi) % (2 * math.pi / 3) - math.pi / 3); I = np.where((abs(d - 26) < .8) & (r < 52), .4, I)
        I = np.where(abs(r - 22) < .9, .55, I); im = np.array(img(I, 128, 128, line=False)); rr = shrink(r, 128, 128); z = (rr < 59) & (im[..., 3] == 0); im[z] = [150, 150, 150, 62]; z2 = z & (rr > 44); im[z2] = [175, 175, 175, 96]; o.append(Image.fromarray(im))
    return join(o)
def fireI(X, Y, w, h, t, size=1., seed=0, per=1.):
    v = 1 - Y / h; v = v / max(size, .01); u = (X - w / 2) / (w / 2); wid = (.72 * np.sqrt(np.clip(v / .16, 0, 1)) * np.clip(1 - v, 0, 1) ** .72 + .02) * min(1, .55 + size * .5)
    n = nz(4, u * .24 + seed * .31, -Y / h * .55 * 1 + 0 + (Y * 0 + 1) * 0 + v * 0 - 0 + (v * .0) + 0 + (Y / h) * 1.1 + t * per); n2 = nz(8, u * .3 + seed * .17, Y / h * .8 + t * per)
    e = 1 - abs(u + (n2 - .5) * .5 * v) / np.maximum(wid, .01); I = e * 1.15 - v * .42 + (n - .5) * 1.25 * np.clip(v * 1.6, .15, 1); return np.where((v > 0) & (v < 1.06), I, -1)
@fx
def fx_flame(): X, Y = grid(24, 36); return join([img(fireI(X, Y, 24, 36, f / 4, .96), 24, 36) for f in range(4)])
@fx
def fx_blaze():
    X, Y = grid(80, 96)
    def many(f, s): return np.max([fireI(X - dx, Y, w, 96, f / 6 + q * .3, s * k, 2 + q) if False else fireI(X - dx + w / 2 - 40 + 40 - w / 2 + 0, Y, 80, 96, f / 6 + q * .3, s * k, 2 + q) - (abs(X - 40 - dx) > w / 2) * 9 for q, (dx, w, k) in enumerate(((0, 64, 1), (-19, 44, .62), (20, 44, .7), (-30, 26, .36), (31, 26, .4)))], 0)
    return join([img(many(f, s) - c, 80, 96) for f, (s, c) in enumerate(((.42, 0), (.8, 0), (1, 0), (.97, .04), (.8, .22), (.62, .42)))])
@fx
def fx_puddle():
    o = []; X, Y = grid(64, 64)
    for f in range(3):
        th = np.arctan2((Y - 34) * 1.7, X - 32); r = np.hypot(X - 32, (Y - 34) * 1.7); R = 27 + 2.6 * np.sin(th * 3 + f) + 1.8 * np.sin(th * 5 - f * 1.4); I = np.where(r < R, .3 + .22 * (r / R) ** 3 - .1 * (Y - 34) / 16, -1); I = np.where((r < R) & (r > R - 3.4) & (Y < 34), .72, I)
        a = [(20 + f * 2, 30, 4.4), (40 - f * 3, 38, 3.4), (33, 28 + f * 2, 2.6)]
        for x, y, q in a: d = np.hypot(X - x, (Y - y) * 1.3); I = np.where(d < q, .12, I); I = np.where((d < q) & (d > q - 1.3), .62, I); I = np.where(np.hypot(X - x + q * .3, Y - y + q * .3) < 1, .95, I)
        I = np.where((np.hypot((X - 24) / 9, (Y - 27) / 1.6) < 1), .92, I); o.append(img(I, 64, 64))
    return join(o)
@fx
def fx_slash():  # très grande planche (×6) : les grands fouets restent nets
    o = []; N = 288; X, Y = grid(N, N); K = N / 96
    for f, (sw, w, c) in enumerate(((.5, 7, 1.15), (.86, 11, 1.1), (.92, 9, .85), (.95, 5, .55))):
        r = np.hypot(X - 26 * K, Y - 48 * K) / K; th = np.arctan2(Y - 48 * K, X - 26 * K); q = np.clip(1 - (th / sw) ** 2, 0, 1) ** .7; R = 57 + f * 2; d = (R - r) / np.maximum(w * q, .01)
        I = np.where((abs(th) < sw) & (d > 0) & (d < 1.5), c * (1.02 - d * .5) + .16 * np.sin(th * 26 + d * 5) * (d > .35), -1); I = np.where((d > 1.8) & (d < 2.1) & (abs(th) < sw * .75), c * .55, I); I = np.where((d > 2.5) & (d < 2.66) & (abs(th) < sw * .5), c * .5, I); o.append(img(I, N, N))
    return join(o)
def beamI(X, Y, w, h, f, n):  # bords nets, ondulation longue et régulière
    u = X / w; y = abs(Y - h / 2) / (h / 2); sg = np.where(Y > h / 2, 1, -1); e = .82 + .05 * np.sin((u + f / n) * 2 * math.pi + sg * .9) ; b = nz(4, u + f / n, Y / h * .5)
    I = np.where(y < e, 1.12 - (y / e) ** 1.7 * .98, -1); I = np.where((y < e * .8) & (y > e * .3) & (abs(y - e * (.5 + .16 * np.sin((u - f / n) * 2 * math.pi * 1 + sg))) < .05), 1, I); return I
@fx
def fx_beam(): X, Y = grid(64, 32); return join([img(beamI(X, Y, 64, 32, f, 4), 64, 32) for f in range(4)])
@fx
def fx_ray():
    X, Y = grid(128, 64); o = []
    for f in range(4):
        I = beamI(X, Y, 128, 64, f, 4)
        for s in (0, .5): yy = 32 + 17 * np.sin((X / 128 * 2 + f / 4 + s) * 2 * math.pi); I = np.where(abs(Y - yy) < 1.6, .98, I)
        o.append(img(I, 128, 64))
    return join(o)
@fx
def fx_wave():
    o = []; X, Y = grid(128, 48)
    for f in range(4):
        p = 2 * math.pi * (X / 64 + f / 4); top = 13 + 5 * np.sin(p) + 2 * np.sin(p * 2 + 1); d = Y - top; I = np.where((d > 0) & (Y < 46 - 3 * np.sin(p + 2)), .66 - d / 44, -1); I = np.where((d > 0) & (d < 4.6 + 2 * np.sin(p * 2)), 1, I); I = np.where((d > 9) & (d < 11 + np.sin(p)), .75, I); I = np.where((d > 18) & (d < 19.4) & (np.sin(p + 1) > -.3), .6, I); I = np.where((abs(d + 5) < 1.4) & (np.sin(p * 4) > .75), .9, I); o.append(img(I, 128, 48))
    return join(o)
@fx
def fx_target():
    o = []; X, Y = grid(64, 64); r = np.hypot(X - 32, Y - 32); th = np.arctan2(Y - 32, X - 32)
    for f in range(4):
        R = 29 - f * .8; I = np.where((abs(r - R) < 1.7) & (np.cos((th + f * .2) * 4) > -.62), .85, -1); I = np.where((abs(r - 20) < .9), .5, I)
        for k in range(4): q = th - k * math.pi / 2 - math.pi / 4; u, v = r * np.cos(q), r * np.sin(q); I = np.where((u > 12 - f) & (u < 24 - f) & (abs(v) < (u - 11 + f) * .36), .95, I)
        I = np.where(r < 2.2, 1, I); o.append(img(I, 64, 64, line=False))
    return join(o)
@fx
def fx_puff():
    o = []
    for f, (d, r) in enumerate(((2, 5), (5, 5.4), (8, 4), (11, 2))): a = art(32); [a.add(a.E(16 + d * math.cos(k * 2.09 + .5), 16 - f * 1.4 + d * math.sin(k * 2.09 + .5), r), GR, r, amb=.45) for k in range(3)]; o.append(a.render())
    return join(o)
def debris(a, cx, cy, n, d, up, r, seed): rng = np.random.default_rng(seed); return dots(a, [(cx + (rng.random() - .5) * 2 * d, cy - rng.random() * up, r * rng.uniform(.6, 1.2)) for _ in range(n)])
@fx
def fx_geyser():
    o = []
    for f, (H, w, head) in enumerate(((.24, 12, 8), (.66, 12, 13), (.86, 12.5, 16), (.8, 11.5, 15), (.46, 9, 10), (.08, 0, 0))):
        a = art(72, 112); by = 104; ty = by - H * 92; 
        a.add(a.E(36, by - 2, 24 + f * 2, 6), GR, v=.4); a.add(a.E(36, by - 2.4, 19 + f * 2.4, 4), GR, v=.85, sep=False); a.add(a.E(36, by - 2.4, 15 + f * 2.4, 2.8), GR, v=.45, sep=False)
        if w:
            a.add(a.S((36 - w * 1.2, by), (36 - w * .72, (by + ty) / 2), (36 - w, ty), (36 + w, ty), (36 + w * .72, (by + ty) / 2), (36 + w * 1.2, by)), GR, w * .8, amb=.34)
            for k, x in enumerate((-.45, .1, .5)): a.add(a.L([(36 + x * w, by - 3), (36 + x * w * .8, (by + ty) / 2 + (f * 9 + k * 7) % 14), (36 + x * w, ty + 4)], 2, 1), GR, v=.92, sep=False)
            for k in range(6): t = math.pi * (1 + k / 5); a.add(a.E(36 + head * 1.25 * math.cos(t), ty + 2 + head * .7 * math.sin(t), head * .56), GR, head * .5, amb=.5)
            a.add(a.E(36, ty, head * .7), GR, head * .6, amb=.55)
        if f: debris(a, 36, by - H * 60, 9 if f < 5 else 5, 31, 34 if f < 5 else 14, 2.1 if f < 5 else 1.5, f)
        o.append(a.render())
    return join(o)
def shard(a, bx, by, tx, ty, w, dark=0):
    nx, ny = by - ty, tx - bx; n = math.hypot(nx, ny) or 1; nx, ny = nx / n * w, ny / n * w; mx, my = bx + (tx - bx) * .66, by + (ty - by) * .66
    a.add(a.P((bx - nx * .7, by - ny * .7), (mx - nx, my - ny), (tx, ty), (mx + nx, my + ny), (bx + nx * .7, by + ny * .7)), GR, v=.4 - dark); a.add(a.P((bx - nx * .7, by - ny * .7), (mx - nx, my - ny), (tx, ty), (mx - nx * .1, my), (bx, by)), GR, v=.78 - dark, sep=False); a.add(a.P((mx - nx, my - ny), (tx, ty), (mx - nx * .1, my)), GR, v=.99 - dark, sep=False)
@fx
def fx_crystal():
    o = []
    for f, s in enumerate((.3, .8, 1.04, 1, 1, 1)):
        a = art(96, 88); by = 82
        if f < 4:
            for bx, tx, ty, w in ((34, 10, 40, 6), (62, 87, 38, 6), (40, 24, 20, 7), (57, 73, 18, 7.4), (48, 48, 4, 9.5), (38, 33, 48, 5.4), (59, 65, 50, 5.4)): shard(a, bx, by, bx + (tx - bx) * s, by + (ty - by) * s, w * min(1, s + .15))
            a.add(a.S((18, by + 1), (34, by - 6), (62, by - 6), (79, by + 1), (62, by + 5), (34, by + 5)), GR, v=.9)
            if f in (2, 3):
                for x, y, r in ((16, 20, 4), (80, 10, 3), (86, 56, 3)): x += f; a.add(a.P((x, y - r), (x + r * .4, y - r * .4), (x + r, y), (x + r * .4, y + r * .4), (x, y + r), (x - r * .4, y + r * .4), (x - r, y), (x - r * .4, y - r * .4)), GR, v=.99, noline=True)
        else:
            rng = np.random.default_rng(5); q = f - 3
            for k in range(13 if f == 4 else 8): t = rng.uniform(math.pi, 2 * math.pi); d = rng.uniform(12, 30) * (q * .75 + .25); x, y = 48 + math.cos(t) * d * 1.3, 58 + math.sin(t) * d + q * 5; l = rng.uniform(5, 10) / q; b = rng.uniform(0, 6.28); shard(a, x, y, x + math.cos(b) * l * 1.6, y + math.sin(b) * l * 1.6, l * .42)
        o.append(a.render())
    return join(o)
@fx
def fx_spike():
    o = []
    for f, s in enumerate((.28, .85, 1.05, 1, 1, 1)):
        a = art(88); by = 82
        if f < 4:
            for bx, tx, ty, w in ((30, 13, 40, 9), (60, 76, 34, 9), (37, 30, 18, 11), (54, 60, 22, 10), (46, 45, 5, 12), (25, 18, 58, 7), (66, 72, 60, 7)):
                X, Y = bx + (tx - bx) * s, by + (ty - by) * s; a.add(a.P((bx - w, by), (bx - w * .5 + (X - bx) * .45, by + (Y - by) * .55), (X, Y), (bx + w * .7 + (X - bx) * .4, by + (Y - by) * .5), (bx + w, by)), GR, v=.3); a.add(a.P((bx - w, by), (bx - w * .5 + (X - bx) * .45, by + (Y - by) * .55), (X, Y), (bx + (X - bx) * .45, by + (Y - by) * .4), (bx - 1, by)), GR, v=.7, sep=False); a.mod(a.L([(bx - w * .4, by - 5), (bx + w * .1, by - 11 * s)], 1.2, smooth=False), -.22)
            for x, r in ((12, 5), (24, 6), (44, 7), (62, 6), (76, 5)): a.add(a.E(x, by, r, r * .7), GR, r * .7, amb=.3)
            debris(a, 44, by - 8, 7, 38, 30 * s, 2.4, f)
        else: debris(a, 44, by + 2, 15 if f == 4 else 9, 34, 40 if f == 4 else 16, 4 if f == 4 else 2.4, 3); [a.add(a.E(x, by - 4, r * (1.4 - (f - 4) * .4), r * (1 - (f - 4) * .4)), GR, r, amb=.42) for x, r in ((20, 9), (44, 12), (68, 9))]
        o.append(a.render())
    return join(o)
@fx
def fx_shade():
    o = []
    for f, s in enumerate((.12, .6, 1, 1.02, .7, .25)):
        a = art(88); by = 76; a.add(a.E(44, by, 34 * min(1, s + .3), 9 * min(1, s + .3)), GR, v=.12); a.add(a.E(44, by, 27 * min(1, s + .3), 6 * min(1, s + .3)), GR, v=.42, sep=False)
        for k, (x, h, c) in enumerate(((-27, 44, -8), (-14, 60, -5), (0, 68, 0), (14, 60, 5), (27, 44, 8))):
            h *= s; bx = 44 + x; tx = 44 + x * (1.12 if f < 3 else .5) ; a.add(a.S((bx - 5.4, by), (bx - 6 + x * .22, by - h * .5), (tx, by - h), (bx + 5 + x * .18, by - h * .5), (bx + 5.4, by)), GR, 5, amb=.2, dif=.55)
            if s > .5: a.add(a.L([(bx - 1.6 + x * .1, by - h * .4), (tx - .4, by - h * .92)], 2.4, .8), GR, v=.95, sep=False)
        a.add(a.S((44 - 32 * s - 4, by + 1), (44, by + 3), (44 + 32 * s + 4, by + 1), (44, by + 11)), GR, v=.3)
        if f in (1, 2, 3): [a.add(a.E(44 + q * 7, by - 1, 3, 1.8, q * 20), GR, v=.99, sep=False) for q in (-1, 1)]
        o.append(a.render())
    return join(o)
@fx
def fx_star():
    o = []; X, Y = grid(88, 88); r = np.hypot(X - 44, Y - 44); th = np.arctan2(Y - 44, X - 44)
    for f, (c, l, R, k) in enumerate(((14, 17, 0, 1.2), (18, 40, 18, 1.2), (15, 43, 28, 1.1), (10, 38, 35, .9), (5, 28, 39, .7), (0, 14, 42, .5))):
        I = np.full(X.shape, -1.); 
        if R: I = np.where(abs(r - R) < 3.4 - f * .4, k * (1 - abs(r - R) / 4.2) * .85, I)
        for n, ln in ((0, 1), (math.pi / 4, .62)):
            for q in range(4): t = th - n - q * math.pi / 2; u, v = r * np.cos(t), r * np.sin(t); w = 5 * k * ln * np.clip(1 - u / (l * ln), 0, 1); I = np.where((u > 0) & (abs(v) < w), np.maximum(I, 1.1 - abs(v) / np.maximum(w, .01) * .7), I)
        if c: I = np.where(r < c, np.maximum(I, 1.25 - r / c * .75), I)
        o.append(img(I, 88, 88))
    return join(o)
def lf(a, x, y, l, t, v=0):
    f = lambda u, w: (x + (math.cos(t) * u - math.sin(t) * w) * l, y + (math.sin(t) * u + math.cos(t) * w) * l); a.add(a.S(f(-.5, 0), f(-.1, -.3), f(.5, 0), f(-.1, .3)), GR, l * .22, amb=.38 + v); a.mod(a.L([f(-.4, 0), f(.4, 0)], 1, smooth=False), -.22)
@fx
def fx_foliage():
    o = []; X, Y = grid(88, 88)
    for f, (R, n, l) in enumerate(((8, 6, 15), (16, 9, 17), (25, 11, 17), (32, 12, 15), (37, 12, 11), (40, 10, 7))):
        a = art(88)
        if f < 4: th = np.arctan2(a.Y - 44, a.X - 44); r = np.hypot(a.X - 44, a.Y - 44); q = (th * 3 / (2 * math.pi) - r / 34 + f * .22) % 1; a.add((r < R + 5) & (r > R * .35) & (q < .22), GR, v=.95, noline=True)
        for k in range(n): t = k * 2 * math.pi / n + f * .35; rr = R * (1 if k % 2 else .72); lf(a, 44 + math.cos(t) * rr, 44 + math.sin(t) * rr, l, t + 1.9, .05 * (k % 3))
        if f in (1, 2): a.add(a.E(44, 44, 9 - f * 2), GR, 6, amb=.6)
        o.append(a.render())
    return join(o)
@fx
def fx_gale():
    o = []
    for f, s in enumerate((.35, .75, 1, 1, .92, .6)):
        a = art(88); n = 7
        for k in range(n):
            t = k / (n - 1); y = 80 - t * 68 * s; w = (6 + 31 * t ** .9) * min(1, s + .1); x = 44 + math.sin(k * 1.1 + f * 1.05) * 4 * (.3 + t); e = a.E(x, y, w, 6.4 + 1.6 * t); 
            if f == 5: e &= np.sin(a.X * .5 + k) > 0
            a.add(e, GR, v=.34 + .5 * np.clip(1 - abs(a.X - x + w * .4) / w, 0, 1)); a.add(a.E(x, y - 1.8, w * .74, 2.6 + t) & e, GR, v=.16, sep=False); b = np.sin((a.X - x) / w * 2.2 + f * 1.05 + k * .8); a.mod(e & (abs(a.Y - y - 3) < 1.2) & (b > .2), .3)
        if f in (1, 2, 3, 4): debris(a, 44, 76, 6, 34, 52, 2, f + 4)
        o.append(a.render())
    return join(o)
@fx
def fx_thunder():
    o = []
    for f, (k, s) in enumerate(((1, 5), (1.25, 5), (1, 11), (.6, 11), (0, 0))):
        if k: a, p = boltart(72, 168, s, 13, 11, 24, 3, k)
        else: a = art(72, 168)
        if f: 
            R = (0, 15, 22, 26, 29)[f]
            for q in range(9 if f < 4 else 6): t = math.pi * (1 + (q + .5) / (9 if f < 4 else 6)); a.add(a.L([(36 + math.cos(t) * R * .35, 162 + math.sin(t) * R * .3), (36 + math.cos(t) * R * .7, 162 + math.sin(t) * R * .55 + 2), (36 + math.cos(t) * R * 1.15, 162 + math.sin(t) * R * .9)], 3 * (1 if f < 4 else .7), 1, smooth=False), GR, v=.9)
            a.add(a.E(36, 162, R, R * .2), GR, v=.62 if f < 4 else .4); a.add(a.E(36, 162, R * .6, R * .12), GR, v=.99 if f < 3 else .7, sep=False)
        o.append(a.render())
    return join(o)
FP = ramp_of([0x7a1010, 0xc02814, 0xe8501a, 0xf98420, 0xffb82e, 0xffe468, 0xfffbe6])
@fx
def fx_firejet():
    o = []; X, Y = grid(320, 96)
    for f in range(8):
        t = f / 8; u = X / 320; w = 5 + 42 * u ** .72 * np.clip((1.02 - u) / .2, 0, 1) ** .55; c = 48 + 3 * np.sin(u * 9 - t * 2 * math.pi) * u; y = (Y - c) / np.maximum(w, .5)
        n = nz(4, u * 1.5 - t, Y / 96 * .5); n2 = nz(12, u * 2 - t, Y / 96 * 1.1 + .2 + .1 * np.sin(u * 14)); n3 = nz(8, u * 2 - t + .3, abs(y) * .12 + (y > 0) * .4); k = np.clip(u * 2.4, .06, 1); I = 1.36 - abs(y) * (1.0 - .5 * (n3 - .4) * k) - u ** 1.7 * .7 + (n - .5) * .75 * k + (n2 - .5) * .95 * k; I = np.where((u > .004) & (I > 0.08), I, -1)
        rng = np.random.default_rng(3)
        for _ in range(16): x0, y0, s = rng.random(), rng.uniform(-1, 1), rng.uniform(1.2, 2.6); q = (x0 + t) % 1; px, py = 60 + q * 250, 48 + y0 * (12 + 36 * q); I = np.where(np.hypot(X - px, Y - py) < s * (1 - q * .5), np.maximum(I, .55), I)
        o.append(img(I, 320, 96, (0, .16, .34, .54, .76, .98), FP))
    return join(o, 4)
@fx
def fx_wind():
    o = []; V = 0xb49af0
    for f in range(6):
        t = f / 6 * 2 * math.pi; a = art(44, 36); s = lambda k: 1.6 * math.sin(t + k)
        for p, w in (([(2, 23 + s(0)), (12, 26 + s(1)), (24, 25 + s(2)), (34, 19), (34, 9), (26, 5), (19, 9), (21, 15), (27, 15)], 4.4), ([(6, 32 + s(2)), (17, 32 + s(3)), (27, 30 + s(4)), (36, 26)], 2.8), ([(5, 16 + s(3)), (10, 17 + s(4)), (15, 16 + s(5))], 2.2)): a.add(a.L(p, .8, 1.4, mid=w), V, w * .5, amb=.46)
        for x in (26, 31): a.add(a.E(x, 10.6, 1.3, 2), 0xff4a8e, v=.9, sep=False)
        o.append(a.render())
    return join(o)
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    from multiprocessing import Pool
    def go(n): F[n]().save(f'{out}/{n}.png')
    with Pool(4) as p: p.map(go, sys.argv[2:] or list(F))
