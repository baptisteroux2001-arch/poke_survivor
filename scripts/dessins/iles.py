"""Îles HD : un vrai relief (terrasses, falaises, montagnes) calculé puis projeté, avec ombres portées ; les étapes suivent le sol."""
from neo import *; from props import *; from fxs import nz; from modeles import M; import sys, os, json
SEA = ramp_of([0x1c4a8c, 0x2f76c6, 0x347fd0, 0x3f92e0, 0x5cb0f0, 0x8fd4fa, 0xe8faff]); TROP = ramp_of([0x155a9a, 0x258ed2, 0x2b98dc, 0x3cb4ea, 0x5fd2f2, 0xa4eefa, 0xf2ffff])
LAVA = ramp_of([0x7a1a10, 0xb82a14, 0xe84a18, 0xff7a1c, 0xffa62e, 0xffd24a, 0xfff0a0]); ICE = ramp_of([0x3a6a9a, 0x6aa8d8, 0x8cc4ea, 0xa8d8f4, 0xc4e8fa, 0xe0f6ff, 0xffffff])
V = lambda f, k=1., **kw: (lambda v, f=f, k=k, kw=kw: f(k, v, **kw))
def craquelures(w, h, cell, seed, wrap=False):
    """distance au bord des plaques (Voronoï déformé) : des fissures anguleuses, comme une croûte qui casse"""
    from scipy.spatial import cKDTree
    r_ = np.random.default_rng(seed); nx, ny = max(2, round(w / cell)), max(2, round(h / cell)); p = np.array([((i + r_.uniform(.1, .9)) * w / nx, (j + r_.uniform(.1, .9)) * h / ny) for i in range(nx) for j in range(ny)])
    if wrap: p = np.concatenate([p + (a * w, b * h) for a in (-1, 0, 1) for b in (-1, 0, 1)])
    y, x = np.mgrid[0:h, 0:w].astype(float); m = 1 if wrap else 512 / w; px = x + (nz(12, x / w, y / h) - .5) * 13; py = y + (nz(12, x / w + .4, y / h + .3) - .5) * 13
    d, i = cKDTree(p).query(np.dstack([px, py]).reshape(-1, 2), 2); a, b = p[i[:, 0]], p[i[:, 1]]; q = np.dstack([px, py]).reshape(-1, 2); n = b - a; L = np.hypot(*n.T); return np.abs((((a + b) / 2 - q) * n).sum(1) / L).reshape(h, w)
class Ile:
    def __init__(s, model, th, seed, flip=False, w=604, h=454, q=1., k=1., mini=False):
        s.w, s.h, s.k, s.th, s.mini = w, h, k, th, mini; s.rng = np.random.default_rng(seed); s.sd = seed * .417 + 1; m = M[model]; s.sea = th.get('sea', SEA); s.lave = th.get('lave', LAVA); s.gr = {}
        ox, oy = (w - 604 * q) / 2, (h - 454 * q) / 2 + (6 if mini else 0); fx = (lambda x: 604 - x) if flip else (lambda x: x); T = lambda x, y: (fx(x) * q + ox, y * q + oy)
        s.y, s.x = np.mgrid[0:h, 0:w].astype(float); n = lambda c, sc, o=0: nz(c, s.x / sc / q + s.sd + o, s.y / sc / q + s.sd * 1.7 + o); s.n = n
        E = lambda x, y, rx, ry: (1 - np.hypot((s.x - x) / (rx * q), (s.y - y) / (ry * q))) * min(rx, ry) * q
        def smax(a, b, r=22 * q): e = np.clip(.5 + .5 * (a - b) / r, 0, 1); return b * (1 - e) + a * e + r * e * (1 - e)
        d = np.full((h, w), -400.)
        for x, y, rx, ry in m['t']: d = smax(d, E(*T(x, y), rx, ry))
        for x, y, rx, ry in m['b']: d = -smax(-d, E(*T(x, y), rx, ry))
        s.P = [T(x + s.rng.uniform(-9, 9), y + s.rng.uniform(-7, 7)) for x, y in m['p']]
        s.pts0 = pts = [tuple(p) for p in s.P[:9]]; (gx, gy), (lx, ly) = s.P[9], s.P[8]; sg = -1 if lx < gx else 1
        if ly < gy + 6: pts += [(gx + sg * 60 * q, gy - 8 * q)] if ly < gy - 26 * q else []; pts += [(gx + sg * 50 * q, gy + 20 * q)]
        pts += [(gx, gy + 25 * q)]
        s.curve = c = spline(pts, False, 24); D = lambda pts: s.dist(pts)
        if 'hop' in m and m.get('solid'): d = np.maximum(d, m['hop'] * q - D(c))
        d += ((n(6, 420) - .5) * 40 + (n(8, 260, .3) - .5) * 26 + (n(12, 170, .6) - .5) * 9) * q
        if 'r' in m: d = np.minimum(d, D(spline([T(*p) for p in m['r']], False, 24)) - 15 * q - (n(8, 200) - .5) * 12 * q)
        for i, p in enumerate(s.P): r = (m.get('hop', 27) + s.rng.uniform(-3, 6)) if i < 9 else 50; d = smax(d, E(*p, r * 1.12, r * .82) + (n(8, 200, .2) - .5) * 9 * q, 12 * q)
        if model not in ('archipel', 'jumelles', 'marches', 'riviere', 'lagune'): d = smax(d, 17 * q - D(c), 10 * q)
        s.d = d; s.land = nd.binary_opening(d > 0, iterations=5 if not mini else 1); lb, nl = nd.label(s.land); sz = nd.sum(s.land, lb, range(1, nl + 1)); s.land = np.isin(lb, 1 + np.nonzero(np.asarray(sz) > 420 * q * q)[0]); s.inn = nd.distance_transform_edt(s.land); s.out = nd.distance_transform_edt(~s.land); s.path = D(c) if not mini else np.full((h, w), 1e3); s.pr = (6.5 if not mini else 1.7); s.items = []; s.rects = []; s.lakes = np.zeros((h, w), bool); s.q = q; s.relief()
    def dist(s, pts):
        im = Image.new('L', (s.w * 2, s.h * 2), 255); ImageDraw.Draw(im).line([(float(x) * 2, float(y) * 2) for x, y in pts], fill=0, width=2); return nd.distance_transform_edt(np.array(im) > 0)[::2, ::2] / 2
    def relief(s):
        """le terrain monte toujours vers le fond : chaque falaise nous fait face et ne peut jamais cacher le chemin.
        Les bords de terrasse sont choisis au hasard parmi ceux que le chemin franchit bien de face ; un escalier à chaque passage."""
        th, q, k = s.th, s.q, s.k; H = max(5, round(15 * k)); s.H = H; xs = np.arange(s.w); s.stairs = []; c = spline(s.pts0, False, 60) if not s.mini else np.zeros((0, 2)); ys_ = np.nonzero(s.land.any(1))[0]; y0, y1 = ys_[0], ys_[-1]; B = []
        for l in range(th.get('nb', 2)):
            best = None
            for t in range(500 if not s.mini else 30):
                a = s.rng.uniform(.2, .8); b = y0 + (y1 - y0) * a + (nz(6, xs / 1500 / q + s.rng.uniform(0, 9), .3) - .5) * s.rng.uniform(60, 190) * q + (nz(12, xs / 900 / q + s.rng.uniform(0, 9), .6) - .5) * 26 * q
                if any(np.min(np.abs(b - o)[s.land.any(0)]) < 36 * q for o in B): continue
                n = 0; pen = 0; cr = []
                if len(c):
                    f = c[:, 1] - np.interp(c[:, 0], xs, b); e = np.nonzero(np.diff(np.sign(f)))[0]
                    for m in e:
                        d = c[min(m + 6, len(c) - 1)] - c[max(m - 6, 0)]; v = abs(d[1]) / (np.hypot(*d) + 1e-6); cr.append((c[m, 0], c[m, 1], -1 if d[1] < 0 else 1, m)); pen += 3 * max(0, .75 - v)
                        for i_, (px, py) in enumerate(s.P): g = np.hypot(c[m, 0] - px, c[m, 1] - py); lim = (30 if i_ < 9 else 78) * q; pen += max(0, lim - g) * .5
                    for A in range(len(cr)):
                        for A2 in range(A): pen += 9 if abs(cr[A][3] - cr[A2][3]) < 40 else 0
                    for o in s.stairs: pen += sum(8 for u in cr if abs(u[3] - o[3]) < 45)
                    gx, gy = s.P[9]; pen += max(0, 34 * q - np.min(np.abs(b[int(max(0, gx - 44 * q)):int(gx + 44 * q)] - gy - 4 * q))) * .3; near = np.abs(f)[np.concatenate([np.abs(c[:, 0] - u[0]) > 30 * q for u in [(1e9,)]])] if 0 else 0
                    pen += .5 * abs(len(cr) - 2) + sum(np.abs(f[::6]) < 9 * q) * .12
                area = (s.y < b)[s.land].mean(); pen += 6 * max(0, .18 - area) + 6 * max(0, area - .82)
                if best is None or pen < best[0]: best = (pen, b, cr)
            if best and best[0] < 9: B.append(best[1].copy()); s.stairs += best[2]; [B[-1].__setitem__(slice(int(max(0, u[0] - 15)), int(u[0] + 16)), u[1]) for u in best[2]]
        L = sum(((s.y < b) & s.land).astype(int) for b in B) if B else np.zeros((s.h, s.w), int)
        if s.stairs:  # le chemin aborde chaque escalier bien droit
            c2 = list(map(tuple, c[::12])); idx = [i * 12 for i in range(len(c2))]; keep = []
            for i_, p_ in zip(idx, c2):
                if all(abs(i_ - u[3]) > 13 or np.hypot(p_[0] - u[0], p_[1] - u[1]) > 24 for u in s.stairs): keep.append((i_, p_))
            for u in s.stairs: keep += [(u[3] - .5, (u[0], u[1] - u[2] * 17)), (u[3], (u[0], u[1])), (u[3] + .5, (u[0], u[1] + u[2] * 17))]
            s.curve = spline([p_ for _, p_ in sorted(keep)] + [tuple(c[-1])], False, 12)
        s.path = s.dist(s.curve) if not s.mini else np.full((s.h, s.w), 1e3)
        # buttes isolées, seulement là où elles ne cachent rien
        n = s.n(6, 420, .5); ban = s.path < 12 * k; o = ban.copy()
        for j in range(1, H + 12): o[j:] |= ban[:-j]
        for b in B: o |= np.abs(s.y - b - 2) < H + 12 * k
        for i_, (px, py) in enumerate(s.P if not s.mini else []): R_ = (30, 34) if i_ < 9 else (60, 66); o |= (abs(s.x - px) < R_[0]) & (abs(s.y - py) < R_[1])
        bt = nd.binary_opening((n > th.get('butte', .56)) & ~o & (s.inn > 13 * q), iterations=max(4, int(16 * k))); s.L = L = L + bt; s.B = B
        s.flat = L * float(H); s.Z = np.where(s.land, s.flat, 0); s.rock = np.zeros((s.h, s.w), bool); s.mat = np.zeros((s.h, s.w), int); s.project()
    def project(s):
        s.psc = np.zeros((s.h, s.w), bool); ys, xs = np.nonzero((s.path < s.pr) & s.land); s.psc[np.clip((ys - s.Z[ys, xs]).astype(int), 0, s.h - 1), xs] = True; s.I = np.pad(s.psc.astype(int).cumsum(0).cumsum(1), ((1, 0), (1, 0)))
        s.stage = [(float(x), float(y - s.Z[int(np.clip(y, 0, s.h - 1)), int(np.clip(x, 0, s.w - 1))])) for x, y in s.P] if not s.mini else [(-999., -999.)] * 10
    def hits(s, x0, y0, x1, y1):
        a, b, c, d = [int(np.clip(v, 0, m)) for v, m in ((x0, s.w), (y0, s.h), (x1, s.w), (y1, s.h))]; return s.I[d, c] - s.I[b, c] - s.I[d, a] + s.I[b, a] > 0
    def spot(s, rx, ry, up, edge=6, tries=900, flat=True, keep=1):
        """meilleure place libre : ni sur le chemin ni devant lui, loin de la côte"""
        best = None; ys, xs = np.nonzero(s.inn > edge * s.k)
        if not len(ys): return None
        for i in s.rng.integers(0, len(ys), tries):
            x, y = int(xs[i]), int(ys[i]); z = s.Z[y, x]; sy = y - z; R = (x - rx, sy - up, x + rx, sy + ry)
            if R[0] < 3 or R[2] > s.w - 3 or R[1] < 3 or R[3] > s.h - 3 or (R[0] < 226 * s.k and R[1] < 50 and not s.mini): continue
            if s.hits(R[0] - 3, R[1] - 2, R[2] + 3, R[3] + 5) or any(R[0] < b[2] and R[2] > b[0] and R[1] < b[3] and R[3] > b[1] for b in s.rects): continue
            if any(R[0] - 14 * s.k < px < R[2] + 14 * s.k and R[1] - 8 * s.k < py < R[3] + 16 * s.k for px, py in s.stage): continue
            gx, gy = s.stage[9]
            if R[0] < gx + 48 * s.k and R[2] > gx - 48 * s.k and R[1] < gy + 26 * s.k and R[3] > gy - 60 * s.k: continue
            w = s.land[max(0, y - int(ry)):y + int(ry) + 1, max(0, int(x - rx)):int(x + rx) + 1].mean(); l = s.flat[max(0, y - int(ry * .6)):y + int(ry * .6) + 1, max(0, int(x - rx * .8)):int(x + rx * .8) + 1]
            if w < .97 or (flat and np.ptp(l) > 1): continue
            sc = min(s.inn[y, x], 60 * s.k) + s.rng.uniform(0, 26 * s.k)
            if best is None or sc > best[0]: best = (sc, x, y, R)
        if best and keep: s.rects.append(best[3])
        return best and (best[1], best[2])
    def mont(s, R, H, kind='roche', seed=0):
        """montagne taillée dans le relief : arêtes, éboulis au pied, neige ou cratère"""
        k = s.k
        for f in (1, .86, .74, .62, .5):
            p = s.spot(R * f, R * f * .5, H * f * 1.02 + R * f * .1, edge=R * f * .42, flat=False)
            if p: R *= f; H *= f; break
        else: return None
        x, y = p; t = np.arctan2((s.y - y) / .58, s.x - x); r = np.hypot(s.x - x, (s.y - y) / .58) / R; w = nz(8, t / 6.2832 + seed * .3, .2 + r * .18) ; r2 = r * (1 + .5 * (w - .5)); base = np.minimum(s.Z[y, x], s.Z)
        if kind == 'volcan': z = H * 1.5 * np.clip(1 - r2, 0, 1) ** 1.3; rim = H; crat = z > rim; z = np.where(crat, rim - (z - rim) * .75, z)
        else: z = H * np.clip(1 - r2, 0, 1) ** 1.05; ar = abs(nz(12, t / 6.2832 * 1. + seed, .5) - .5) * 2; z *= .8 + .32 * ar; crat = z < -1
        z += (nz(12, s.x / 80, s.y / 60 + seed) - .5) * np.minimum(z, 9 * k); m = (z > 1) & s.land; s.Z = np.where(m, np.maximum(s.Z, base + z), s.Z); s.rock |= m; mat = {'roche': 1, 'neige': 1, 'volcan': 4, 'brun': 1, 'glace': 5}[kind]; s.mat[m] = mat
        if kind in ('neige', 'glace'): s.mat[m & (z > H * (.5 + .22 * (nz(12, s.x / 70, .3) - .5)))] = 2
        if kind == 'volcan':
            s.mat[m & crat & (r < .3)] = 3
            for a0, wd, ln in ((1.35 + seed * .2, .1, .95), (2.5, .07, .66), (.55, .075, .74)):
                a = np.abs((t - a0 - .2 * np.sin(r * 9 + a0 * 3) + np.pi) % (2 * np.pi) - np.pi); s.mat[m & ~crat & (a < wd * (1.7 - r)) & (r < ln)] = 3
        return p
    def lake(s, rx, ry, kind='eau'):
        for f in (1, .8, .62):
            p = s.spot(rx * f * 1.2, ry * f * 1.3, ry * f * 1.3, edge=ry * f)
            if p:
                x, y = p; r = np.hypot((s.x - x) / rx / f, (s.y - y) / ry / f) + (s.n(8, 120, .9) - .5) * .7; s.Z[r < 1.05] = s.flat[y, x]; m = r < 1; s.mat[(r < 1.16) & (s.mat == 0) & s.land] = 9; s.mat[m & s.land] = {'eau': 6, 'lave': 7, 'glace': 8}[kind]; s.lakes |= r < 1.2; s.lr = r if not hasattr(s, 'lr') else np.minimum(s.lr, r); return p
    def put(s, im, x, y, sh=.42):
        if 'grade' in s.th: im = s.gr.setdefault(id(im), (im, s.th['grade'](im)))[1]
        s.items.append((float(y), float(x), im, sh, float(s.Z[int(np.clip(y, 0, s.h - 1)), int(np.clip(x, 0, s.w - 1))])))
    def build(s, im, sh=.42):
        p = s.spot(im.width / 2, 7 * s.k, im.height)
        if p: s.put(im, p[0], p[1] + 3 * s.k, sh)
        return p
    def scatter(s, fns, n, gap, dens=None, lo=.5, edge=7, tries=30, sea=False):
        got = 0; pts = getattr(s, 'pts', []); s.pts = pts; ims = [fns[i % len(fns)](i) for i in range(len(fns) * 4)]; dz = np.abs(nd.maximum_filter(s.Z, 5) - nd.minimum_filter(s.Z, 5)) if not hasattr(s, 'dz') else s.dz; s.dz = dz
        for _ in range(n * tries):
            if got >= n: break
            x, y = s.rng.uniform(4, s.w - 4), s.rng.uniform(8, s.h - 4); xi, yi = int(x), int(y)
            if (s.out[yi, xi] < 14 * s.k or s.out[yi, xi] > 44 * s.k) if sea else (s.inn[yi, xi] < edge * s.k or s.rock[yi, xi] or s.lakes[yi, xi] or dz[yi, xi] > 2): continue
            if dens is not None and dens[yi, xi] < lo + s.rng.uniform(-.05, .05): continue
            im = ims[s.rng.integers(len(ims))]; z = s.Z[yi, xi]; sy = y - z; hw = im.width * .42
            if sy - im.height < 1 or s.hits(x - hw - 1, sy - im.height * .92, x + hw + 1, sy + 3): continue
            if any((x - a) ** 2 + ((sy - b) * 1.45) ** 2 < gap * gap for a, b in pts) or any(b[0] - hw < x < b[2] + hw and b[1] < sy < b[3] + im.height * .75 for b in s.rects): continue
            if any(abs(x - px) < hw + 15 * s.k and py - 26 * s.k < sy < py + im.height + 10 * s.k for px, py in s.stage): continue
            gx, gy = s.stage[9]
            if abs(x - gx) < hw + 46 * s.k and gy - 56 * s.k < sy < gy + 22 * s.k + im.height * .8: continue
            s.put(im, x, y, .4 if not sea else 0); pts.append((x, sy)); got += 1
        return s
    # ---- peinture
    def paint(s):
        th, k, x, y, S_ = s.th, s.k, s.x, s.y, s.sea; h, w = s.h, s.w; out = np.zeros((h, w, 3)); base = max(2, round(th.get('coast', 4) * k)); H = s.H
        wob = (s.n(6, 300) - .5) * 16 * k; dd = s.out + wob; idx = np.where(dd < 9 * k, 4, np.where(dd < 22 * k, 3, 2)); idx = np.where((dd >= 22 * k) & (s.n(4, 700, .2) < .36), 1, idx); out[:] = S_[idx]; f2 = (abs(dd - 14 * k) < .8) & (s.n(12, 260, .3) > .44); out[f2] = S_[5]; out[(s.out > 0) & (s.out <= max(1.5, 2.6 * k))] = S_[6]
        for _ in range(int(w * h / 2300)):
            a, b = int(s.rng.integers(6, w - 8)), int(s.rng.integers(4, h - 4))
            if s.out[b, a] > 26 * k: l = int(s.rng.integers(3, 6)); out[b, a:a + l] = S_[4]; out[b + 1, a - 2:a] = S_[4]; out[b + 1, a + l:a + l + 2] = S_[4]
        g = th['g'] if isinstance(th['g'], np.ndarray) else ramp(th['g'], *th.get('gs', (1, .8))); big = s.n(4, 420, .1) * .6 + s.n(8, 330, .6) * .4; lv = np.round(s.flat / H).astype(int); gi = np.where(big > .6, 4, np.where(big < .4, 2, 3)); gi = np.clip(gi + (lv >= 2), 1, 5); col = g[gi].copy(); tex = th.get('tex', 'herbe')
        if tex == 'herbe':
            for _ in range(int(w * h / 120)): a, b = int(s.rng.integers(3, w - 4)), int(s.rng.integers(3, h - 3)); q = min(gi[b, a] + (1 if s.rng.random() < .55 else -1), 5); col[b, a] = g[q]; col[b, a + 2] = g[q]; col[b + 1, a + 1] = g[q]
        elif tex == 'dune': q = np.sin((y + 9 * k * np.sin(x / 34 / k + s.n(4, 600) * 7) + s.n(4, 480) * 50 * k) / (4.4 * k)); col[(q > .93)] = g[5]; col[(q < -.95)] = g[2]
        elif tex == 'neige':
            for _ in range(int(w * h / 260)): a, b = int(s.rng.integers(3, w - 6)), int(s.rng.integers(3, h - 3)); col[b, a:a + int(s.rng.integers(2, 5))] = g[5 if s.rng.random() < .6 else 2]
        else:
            for _ in range(int(w * h / 210)): a, b = int(s.rng.integers(3, w - 5)), int(s.rng.integers(3, h - 3)); l = int(s.rng.integers(1, 4)); u = s.rng.random() < .5; col[b, a:a + l] = g[4 if u else 2]; col[b + 1, a:a + l] = g[2 if u else 1]
        if th.get('tiles'): t = max(8, int(th['tiles'] * k)); col[((x + (y // t % 2) * t / 2) % t < 1) | (y % t < 1)] = g[2]; col[(y % t >= 1) & (y % t < 2)] = g[4]
        sand = ramp(th.get('sand', 0xecd08a), 1, .7); plage = (s.flat < 1) & (s.n(4, 640, .8) > th.get('plage', .36)); bw = (8 + 12 * s.n(6, 330, .8)) * k; m = plage & (s.inn < bw); col[m] = sand[4]; col[m & (s.inn < 3.4 * k)] = sand[3]; col[plage & (s.inn >= bw) & (s.inn < bw + 1.4)] = g[1]; col[~plage & (s.inn < 2 * k + .8) & s.land] = g[5]
        if (s.mat > 5).any():
            r = s.lr; e = s.mat == 9; col[e] = sand[3] if tex != 'roche' else g[1]
            for mt, R_ in ((6, S_), (7, s.lave), (8, s.lave if 'glace' in th else ICE)):
                m = s.mat == mt; col[m] = R_[3]; col[m & (r > .8)] = R_[2 if mt == 6 else 5]; col[m & (r < .6) & (s.n(8, 170, .5) > .5)] = R_[4]
        rr = ramp(th.get('road', 0xe2bf82), 1, .75); e = s.path + (s.n(12, 150, .15) - .5) * 2.6 * min(1, k * 1.4); m = (e < s.pr) & s.land; col[m] = rr[3]; col[m & (e > s.pr - 2 * min(1, k * 1.4))] = rr[2]; col[(e >= s.pr) & (e < s.pr + 1.1) & s.land] = g[1]; col[m & (e < s.pr - 3) & (s.n(12, 120, .4) > .63)] = rr[4]
        # éclairage du relief et ombres portées (lumière en haut à gauche)
        if 'fiss' in th:  # Hardcore : le sol se fend, la lueur remonte
            c_ = craquelures(w, h, 46 * k if not s.mini else 34, int(s.sd * 100)); on = (s.mat == 0) & s.land & (s.path > s.pr + 1.5) & (s.inn > 5 * k); q = s.n(6, 330, .37); w_ = np.clip((q - th['fiss']) * 9, 0, 2.6) * (1 if not s.mini else .7)
            col[on & (c_ < w_ + 1.1) & (w_ > .3)] = g[1] * .62; col[on & (c_ < w_) & (w_ > .5)] = s.lave[2]; col[on & (c_ < w_ - .9)] = s.lave[4]
        gy2, gx2 = np.gradient(nd.gaussian_filter(s.Z, 1.1)); nn = 1 / np.sqrt(gx2 ** 2 + gy2 ** 2 + 1); s.fz = 0; lum = .5 + (gx2 * .74 - gy2 * .16) * nn * .62 + (nn - .5) * .12
        shd = np.zeros((h, w), bool)
        for j in range(1, int(46 * k) + 2): ox, oy = j, max(1, int(j * .42)); q = np.zeros((h, w)); q[oy:, ox:] = s.Z[:-oy, :-ox]; shd |= q - s.Z > j * .95 + 1
        rk = ramp(th.get('mont', 0x8c86a0)); sn = ramp(th.get('neige', 0xe6eefc)); vo = ramp(th.get('volc', 0x6a4238)); ic = ramp(th['glace']) if 'glace' in th else ICE; ti = 1 + np.digitize(lum - .14 * shd, [.22, .38, .56, .73, .88])
        for mt, R_ in ((1, rk), (2, sn), (4, vo), (5, ic)): q = s.mat == mt; col[q] = R_[ti][q]
        q = s.mat == 3; col[q] = s.lave[np.clip(ti, 2, 5)][q]
        col = np.where((shd & (s.mat != 3) & ~((s.mat > 0) & (s.mat < 6)))[..., None], col * np.array([.66, .68, .8]), col)
        # projection : chaque point monte de sa hauteur, du fond vers l'avant
        Z = np.where(s.land, s.Z + base, 0); zi = np.round(Z).astype(int); cr = ramp(th.get('cliff', 0x9a7450), 1, .9); xs = np.arange(w); strat = nz(12, xs / 200 / s.q / 1. + s.sd, .3); yb = np.tile(np.arange(h)[:, None], (1, w)); src = np.where(s.land, 0, -1) * 0 - 1; smooth = s.rock | (s.path < s.pr + 2)
        for yy in range(h):
            on = xs[s.land[yy]]
            if not len(on): continue
            ty = yy - zi[yy, on] + base; low = np.full(len(on), yy + base) if yy + 1 >= h else np.where(s.land[min(yy + 1, h - 1), on], yy + 1 - zi[min(yy + 1, h - 1), on] + base, yy + base + 1); face = np.maximum(low - ty, 1); sm = smooth[yy, on]
            for j in range(face.max()):
                a = (face > j); c = on[a]; t = ty[a] + j; ok = (t >= 0) & (t < h); c = c[ok]; t = t[ok]; fl = face[a][ok]; so = sm[a][ok]; C = col[yy, c].copy()
                if j: u = j / fl; qi = np.where(j == 1, 4, np.where(u < .38, 3, np.where(u < .78, 2, 1))); qi = np.clip(qi + np.where(strat[c] > .62, 1, np.where(strat[c] < .36, -1, 0)), 0, 5); beach = plage[yy, c] & ~s.land[min(yy + 1, h - 1), c]; F = np.where(beach[:, None], sand[np.clip(qi - 1, 1, 4)], cr[qi]); C = np.where((so & (fl < 14))[:, None], C, F)
                out[t, c] = C; src[t, c] = yy
        for j in (1, 2): q = np.zeros((h, w), bool); q[base + j:] = s.land[:-(base + j)]; q &= (src < 0); out[q] = S_[6 if j == 1 else 5]
        # arêtes : liseré clair devant, trait sombre derrière
        up = np.vstack([src[:1], src[:-1]]); jump = (src >= 0) & (up >= 0) & (src - up > max(4, H * .5)); ys, xx = np.nonzero(jump); isr = s.rock[src[ys, xx], xx]; out[ys, xx] = np.where(isr[:, None], out[ys, xx], out[ys, xx] * .45 + g[5] * .55); ys2 = np.maximum(ys - 1, 0); out[ys2, xx] = out[ys2, xx] * .5
        for dx in (-1, 1):
            q = np.roll(src, -dx, 1); ed = (src >= 0) & (q >= 0) & (q - src > max(4, H * .5)); out[ed] = out[ed] * .58
        # ponts là où le chemin passe sur l'eau
        wd = ramp(0xb8834c); c = spline(s.pts0, False, 70 if not s.mini else 24); pr = max(1.6, 5 * k)
        for i in range(len(c) - 1 if not s.mini or s.th.get('ponts') else 0):
            (ax, ay), (bx, by) = c[i], c[i + 1]; l = math.hypot(bx - ax, by - ay) or 1; nx, ny = -(by - ay) / l, (bx - ax) / l
            for t in np.linspace(-pr, pr, 25):
                X, Y = int(ax + nx * t), int(ay + ny * t)
                if 0 <= X < w and 0 <= Y < h - 4 and s.out[Y, X] > 0: out[Y, X] = wd[1 if abs(t) > pr * .84 else 4 if i % 5 else 2]; (out.__setitem__((slice(Y + 1, Y + 3), X), wd[1] * .8) if t > pr * .9 and not s.mini else 0)
        so = ramp(th.get('marche', th.get('road', 0xe2bf82)), .8, 1); W2 = int(s.pr + 1.5)
        for sx, sy, dr, _ in (s.stairs if not s.mini else []):
            cx, cy = int(round(sx)), int(sy); zt = s.Z[int(np.clip(cy - 3, 0, h - 1)), int(np.clip(cx, 0, w - 1))]; bot = int(cy - zt + H + 7); top_ = int(cy - zt - 2)
            for v in range(top_, bot + 1):
                if not 0 <= v < h: continue
                u = (v - top_) % 4; t_ = 5 if u == 0 else 4 if u == 1 else 3 if u == 2 else 1
                for X in range(cx - W2 - 3, cx + W2 + 4):
                    if not 0 <= X < w: continue
                    e = abs(X - cx) - W2; c_ = so[t_] if e <= 0 else so[1] if e == 1 or e == 3 else so[5 if X < cx else 3]
                    if v == bot: c_ = so[0] if e > 0 else so[2]
                    if v == top_ and e > 0: c_ = so[1]
                    out[v, X] = c_; src[v, X] = max(src[v, X], cy)
        s.src = src; arr = np.clip(out, 0, 255)
        for yb_, xb, im, sh, z in s.items:
            if sh: rx, ry = im.width * sh, max(1.5, im.width * sh * .36); m = (((x - xb - rx * .24) / rx) ** 2 + ((y - (yb_ - z - 1)) / ry) ** 2 < 1); arr[m] = arr[m] * np.array([.68, .7, .8])
        o = np.dstack([arr.astype(np.uint8), np.full((h, w), 255, np.uint8)]); top = np.zeros((h, w), bool)
        for yb_, xb, im, sh, z in sorted(s.items, key=lambda q: q[0]):
            a = np.array(im); X0, Y0 = int(xb - im.width / 2), int(yb_ - im.height - z + 1); yy, xx = np.nonzero(a[..., 3]); X, Y = xx + X0, yy + Y0; ok = (X >= 0) & (X < w) & (Y >= 0) & (Y < h); X, Y, yy, xx = X[ok], Y[ok], yy[ok], xx[ok]; vis = src[Y, X] <= yb_ + 6; o[Y[vis], X[vis]] = a[yy[vis], xx[vis]]; top[Y[vis], X[vis]] = True
        if 0: pass
        s.keep = (src >= 0) | top | (s.out < 7.5 * k + 1.5); s.foam = (dd < 11 * k) & (s.n(8, 200, .3) > .42)
        return Image.fromarray(o)
A = lambda k=1, **c: V(arbre, k, **c)
# thèmes : couleurs, relief, bâtiments (du plus grand au plus petit), végétation
def deco(w, th, k):
    for R, H, kind in th.get('monts', []): w.mont(R * k, H * k, kind, w.rng.integers(9))
    for r in th.get('lacs', []): w.lake(r[0] * k, r[1] * k, r[2])
    for f in th.get('bat', []): w.build(f(k))
    dens = [w.n(6, 420, .35), w.n(6, 380, .7)]
    for i, (fns, n, gap, d, lo) in enumerate(th.get('veg', [])): w.scatter([(lambda v, f=f: f(v, k)) for f in fns], int(n * (1 if not w.mini else .3)), gap * k * (1 if not w.mini else 1.15), dens[d] if d >= 0 else None, lo)
    if th.get('mer') and not w.mini: w.scatter([(lambda v, f=f: f(v, k)) for f in th['mer']], 7, 60, sea=True)
MORT = {}
P_ = lambda f, k0=1., **kw: (lambda v, k: MORT[f](k0 * k, v) if f in MORT else f(k0 * k, v, **kw)); B = lambda f, k0=1., v=0, **kw: (lambda k: f(k0 * k, v, **kw))
R_ = lambda c, a=1.: [P_(rocher, 1.05 * a, c=c), P_(rocher, .7 * a, c=c)]
TH = {
 'prairie': dict(g=0x62b84a, lacs=[(44, 22, 'eau')], bat=[B(labo), B(maison, 1, 0), B(maison, 1, 1), B(maison, 1, 2)], veg=[([P_(arbre)], 74, 20, 0, .5), ([P_(arbre), P_(buisson)], 20, 30, -1, 0), ([P_(fleur)], 80, 9, 1, .5)], mer=[P_(rocher, .6, c=0x9a948c)]),
 'ocean': dict(g=0x7cc858, sand=0xf4dc9a, sea=TROP, plage=0, nb=0, butte=.7, bat=[B(phare), B(maison, 1, 1)], veg=[([P_(palmier, .9)], 54, 17, -1, 0), ([P_(buisson, .7), P_(rocher, .6, c=0xb0a890)], 26, 14, -1, 0)], mer=[P_(voilier), P_(voilier), P_(rocher, .7, c=0x9a9488)]),
 'desert': dict(g=0xe8bc68, gs=(1, .55), tex='dune', sand=0xf6e0a4, cliff=0xc08a4c, road=0xb98a50, mont=0xc08858, monts=[(62, 40, 'brun')], lacs=[(40, 18, 'eau')], bat=[B(cabane, 1.1), B(tente), B(tente)], veg=[([P_(palmier, .95)], 9, 18, 1, .62), ([P_(cactus)], 40, 32, -1, 0), (R_(0xb88a5c), 30, 28, -1, 0), ([P_(buisson, .8, c=0xa8a24c)], 20, 24, -1, 0)]),
 'centrale': dict(g=0x8a93a8, gs=(1, .55), tex='roche', tiles=24, coast=11, plage=2, cliff=0x5c647c, road=0xc8ccd8, bat=[B(centrale_b, 1.15), B(centrale_b, .85), B(pylone, 1.05), B(pylone, 1.05), B(pylone, 1.05), B(pylone, 1.05), B(pylone, 1.05), B(pylone, 1.05)], veg=[([P_(bobine)], 26, 34, -1, 0), ([P_(buisson, .8, c=0x6a9a5a), P_(rocher, .7, c=0x707a94)], 34, 24, -1, 0)]),
 'roche': dict(g=0xa9a3a4, gs=(1, .6), tex='roche', coast=11, plage=.8, cliff=0x6e6878, road=0xd8cdb8, et=(.36, .64), monts=[(84, 84, 'neige'), (62, 58, 'neige'), (52, 46, 'neige')], veg=[([P_(sapin, .95, c=0x3f7a60)], 50, 19, 0, .5), ([P_(cristal, .8, c=0xb490ea), P_(cristal, .6, c=0x8ab4f0)], 18, 34, -1, 0), (R_(0x8a8496), 36, 25, -1, 0)]),
 'volcan': dict(g=0x6e4c48, gs=(1, .62), tex='roche', coast=11, plage=2, cliff=0x4a2c30, road=0xb89484, monts=[(92, 84, 'volcan'), (54, 42, 'volcan')], lacs=[(42, 19, 'lave'), (28, 13, 'lave')], bat=[B(maison, 1, 0, toitc=0x8a4a3a), B(maison, 1, 1, toitc=0x8a4a3a)], veg=[([P_(arbre_mort, .8, c=0x4a3438)], 26, 28, -1, 0), (R_(0x5a4048), 46, 26, -1, 0), ([P_(cristal, .6, c=0xf0702c)], 10, 50, -1, 0)]),
 'tour': dict(g=0x7c6aa6, gs=(1, .6), coast=11, plage=2, cliff=0x4a3a6c, road=0xb8aad0, bat=[B(tour_l, 1.05), B(maison, 1, 0, toitc=0x5a4490, mur=0xd8d0e4), B(maison, 1, 1, toitc=0x5a4490, mur=0xd8d0e4), B(lampadaire, .9), B(lampadaire, .9), B(lampadaire, .9), B(lampadaire, .9)], veg=[([P_(tombe, .95)], 22, 22, 1, .56), ([P_(sapin, c=0x4a3f7c)], 60, 19, 0, .5), ([P_(arbre_mort, .9)], 16, 32, -1, 0), ([P_(buisson, .8, c=0x6a58a0)], 20, 24, -1, 0)]),
 'antre': dict(g=0xa8946c, gs=(1, .6), tex='roche', coast=11, plage=.75, cliff=0x6c5a48, road=0xe0d0a4, mont=0x9a8a70, et=(.34, .62), monts=[(78, 70, 'brun'), (54, 44, 'brun')], bat=[B(porte_v, 1.2)], veg=[([P_(temple_col, .9)], 12, 44, -1, 0), ([P_(arbre, .9, c=0x7a9a44)], 40, 20, 0, .52), (R_(0x8c7c64), 34, 25, -1, 0), ([P_(buisson, .8, c=0x8aa04c)], 20, 24, -1, 0)]),
 'neige': dict(g=0xdce8f6, gs=(1, .6), tex='neige', coast=9, plage=2, cliff=0x6a8ab0, road=0xb8b4c8, monts=[(76, 74, 'glace'), (52, 44, 'glace')], lacs=[(44, 20, 'glace')], bat=[B(maison, 1, 0, toitc=0x4a7ac8), B(maison, 1, 1, toitc=0xc84a5a)], veg=[([P_(sapin, 1, neige=True, c=0x2f7a6a)], 74, 19, 0, .48), ([P_(cristal, .7, c=0x8ad0f4)], 14, 36, -1, 0), (R_(0xa8b8d0), 20, 26, -1, 0)]),
 'jungle': dict(g=0x3f9a4a, cliff=0x7a5a3c, road=0xc8a068, et=(.4, .68), monts=[(56, 40, 'brun')], mont=0x7a8a5c, lacs=[(38, 18, 'eau')], bat=[B(cabane, 1), B(temple_col, 1), B(temple_col, 1, 1)], veg=[([P_(arbre, 1.05, c=0x2f8a40), P_(palmier)], 110, 17, 0, .42), ([P_(buisson, 1, c=0x4ab84a)], 30, 20, -1, 0), ([P_(fleur)], 30, 12, 1, .5)]),
 'automne': dict(g=0xb8b04a, cliff=0x8a5a3c, road=0xe6cc90, lacs=[(40, 19, 'eau')], bat=[B(maison, 1, 0, toitc=0x7a4a8a), B(labo), B(maison, 1, 2, toitc=0x7a4a8a)], veg=[([P_(arbre, 1, c=0xe07a2c), P_(arbre, 1, c=0xd84a34), P_(arbre, 1, c=0xe8b038)], 90, 19, 0, .46), ([P_(buisson, .9, c=0xc88a34)], 20, 26, -1, 0), ([P_(fleur)], 26, 14, 1, .5)]),
}
# ---- mode Hardcore : l'enfer de chaque monde (une couleur de braise par monde)
def braise(c, hot=0xfff4c8): return ramp_of([mixc(c, 0x100408, .66), mixc(c, 0x180610, .4), mixc(c, 0x000000, .12), c, mixc(c, hot, .34), mixc(c, hot, .62), mixc(c, hot, .86)])
def mersombre(c, fond=0x120a18): return ramp_of([mixc(fond, 0, .3), mixc(fond, c, .06), mixc(fond, c, .11), mixc(fond, c, .19), mixc(fond, c, .36), mixc(fond, c, .62), mixc(c, 0xffffff, .3)])
def assombrir(c):
    t = np.array(rgb(mixc(c, 0x301020, .55)), float)
    def f(im):
        a = np.array(im).astype(float); L = a[..., :3].mean(-1, keepdims=True); hot = (L > 176) & (a[..., :1] > a[..., 2:3] * 1.12); q = L / 255 * .62; n = t * q * 1.5 + a[..., :3] * .2; b = np.array(rgb(c), float); a[..., :3] = np.where(hot, b * .8 + 50, np.clip(n, 0, 255)); return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    return f
ENFER = {  # braise, sol, falaise, mer, monts
 'prairie': dict(c=0xff7a24, g=0x4a3a34, cliff=0x3a2224), 'ocean': dict(c=0xe8283c, g=0x4a3038, cliff=0x3a1c28, sand=0x6a4a4c), 'desert': dict(c=0xffb020, g=0x6a4c34, cliff=0x4a2c20, sand=0x7a5a3c, mont=0x5a3a2c), 'centrale': dict(c=0xb84cff, g=0x3c3850, cliff=0x2a2440),
 'roche': dict(c=0xff3c5c, g=0x463e4a, cliff=0x2e2430, mont=0x4a3c4c, neige=0x8a3444), 'volcan': dict(c=0xff5a14, g=0x3c2624, cliff=0x2c1418, volc=0x40262a), 'tour': dict(c=0x5cf0a0, g=0x343048, cliff=0x221c38), 'antre': dict(c=0xf0305c, g=0x4a3a36, cliff=0x301e24, mont=0x4a3632),
 'neige': dict(c=0x4cc8ff, g=0x4a5468, cliff=0x2a3048, glace=0x4a6488, neige=0x6a7c9c), 'jungle': dict(c=0x9cf02c, g=0x34402c, cliff=0x2a2420, mont=0x3a4030), 'automne': dict(c=0xff6a1c, g=0x54382a, cliff=0x3a201c) }
VEG_MORTE = {arbre: lambda k, v: arbre_mort(k * .9, v, c=0x4a3438), palmier: lambda k, v: arbre_mort(k * .85, v, c=0x4a3438), sapin: lambda k, v: arbre_mort(k * .85, v, c=0x443048), cactus: lambda k, v: arbre_mort(k * .75, v, c=0x4a3830), buisson: lambda k, v: rocher(k * .7, v, c=0x5a4448), fleur: lambda k, v: rocher(k * .34, v, c=0x7a5450)}
def enfer(t):
    e = ENFER[t]; th = dict(TH[t]); c = e['c']; th.update({q: v for q, v in e.items() if q != 'c'}); th.update(gs=(1, .6), sea=mersombre(c), lave=braise(c), grade=assombrir(c), fiss=.44, road=mixc(e['g'], 0xe0c8b8, .5), tex='roche', coast=max(8, th.get('coast', 4)), plage=2 if t != 'ocean' else 0)
    th['lacs'] = [(a, b, 'lave') for a, b, _ in th.get('lacs', [])] + [(26, 12, 'lave')]; th['veg'] = [(f, int(n * (.55 if n > 40 else .8)), g_ * 1.1, d, lo) for f, n, g_, d, lo in th['veg']]; th['cx'] = c; th['mer'] = [P_(rocher, .8, c=0x5a4448)]; return th
def monter(w, th, k):
    if 'cx' not in th: return deco(w, th, k)
    MORT.update(VEG_MORTE); deco(w, th, k); MORT.clear(); g_ = th.pop('grade'); w.th = th; w.scatter([(lambda v: cristal(.62 * k, v, c=th['cx']))], 12 if not w.mini else 4, 46 * k, None); th['grade'] = g_
def world(model, theme, seed, flip=False, hc=False): th = enfer(theme) if hc else TH[theme]; w = Ile(model, th, seed, flip); monter(w, th, 1.); return w.paint(), w
KANTO = [('prairie', 'haricot', 3, 0), ('ocean', 'archipel', 5, 0), ('desert', 'croissant', 8, 0), ('centrale', 'riviere', 11, 0), ('roche', 'pointe', 14, 0), ('volcan', 'fer', 17, 0), ('tour', 'vague', 20, 0), ('antre', 'crabe', 23, 0)]
AUTRES = [('prairie', 'jumelles', 31, 0), ('neige', 'trefle', 32, 0), ('jungle', 'lagune', 33, 0), ('automne', 'etoile', 34, 0), ('ocean', 'atoll', 35, 0), ('desert', 'diagonale', 36, 0), ('neige', 'sablier', 37, 0), ('jungle', 'goutte', 38, 0), ('volcan', 'caldeira', 39, 0), ('automne', 'equerre', 40, 0), ('roche', 'marches', 41, 0), ('ocean', 'spirale', 42, 0)]
def job(a):
    d, i, (t, m, s, f) = a; im, w = world(m, t, s, bool(f), i[0] == 'h'); im.save(f'{d}/{i}.png'); ys, xs = np.nonzero((w.path < 3) & w.land); sy = np.clip((ys - w.Z[ys, xs]).astype(int), 0, w.h - 1); st = [abs(xs - a) < 13 for a, *_ in w.stairs]; ok = np.abs(w.src[sy, xs] - ys) < 3; near = np.zeros(len(xs), bool)
    for a, b, *_ in w.stairs: near |= (abs(xs - a) < 14) & (abs(ys - b) < 26)
    print(m, 'chemin visible %.1f %%' % (100 * (ok | near).mean()), flush=True); return i, w.stage, s
if __name__ == '__main__':
    from multiprocessing import Pool
    d = sys.argv[1]; os.makedirs(d, exist_ok=True); only = sys.argv[2:]; hc = 'enfer' in only; only = [o for o in only if o != 'enfer']; J = [(d, f'monde_{q[0]}', q) for q in KANTO] + [(d, f'modele_{q[1]}', q) for q in AUTRES]; J = [j for j in J if not only or j[1].split('_')[1] in only]
    if hc: J = [(a, 'h' + b, c) for a, b, c in J]
    with Pool(4) as p: r = p.map(job, J, 1)
    json.dump({i: st for i, st, _ in r}, open(f'{d}/etapes{"_h" if hc else ""}.json', 'w'))
