"""Moteur « pixel HD » : des formes lisses, éclairées par UNE lumière (haut gauche), puis ramenées en pixels nets
avec une palette de 7 tons par matière. Tout le nouveau design (objets, attaques, décors, mondes) passe par ici."""
import math, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
SS = 8
LIGHT = np.array([-0.52, -0.62, 0.59])

def _lin(c): c = np.asarray(c, float) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def _srgb(l): l = np.clip(l, 0, 1); return np.where(l <= .0031308, l * 12.92, 1.055 * l ** (1 / 2.4) - .055) * 255
M1 = np.array([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]])
M2 = np.array([[.2104542553, .7936177850, -.0040720468], [1.9779984951, -2.4285922050, .4505937099], [.0259040371, .7827717662, -.8086757660]])
def lab(c): return M2 @ np.cbrt(M1 @ _lin(c))
def unlab(L): return _srgb(np.linalg.inv(M1) @ (np.linalg.inv(M2) @ L) ** 3)
def rgb(h): return ((h >> 16) & 255, (h >> 8) & 255, h & 255)
def hexc(c): r, g, b = [int(round(float(v))) for v in c]; return r << 16 | g << 8 | b
def mixc(a, b, t): return hexc(unlab(lab(rgb(a)) * (1 - t) + lab(rgb(b)) * t))

_ramps = {}
def ramp(base, sat=1.0, con=1.0):
    """7 tons : contour, 5 tons d'ombre à lumière, reflet. Les ombres tirent vers le bleu-violet, les lumières vers le jaune."""
    k = (base, sat, con)
    if k in _ramps: return _ramps[k]
    L, a, b = lab(rgb(base)); C = math.hypot(a, b); H = math.atan2(b, a); out = []
    def tw(h, to, amt):
        d = (to - h + math.pi) % (2 * math.pi) - math.pi; return h + max(-amt, min(amt, d))
    for i, (dl, cs, hs) in enumerate([(-.40, .75, .55), (-.235, .95, .38), (-.12, 1.03, .2), (0, 1, 0), (.09, .93, .16), (.17, .72, .28), (.27, .3, .3)]):
        l = L + dl * con * (0.75 + 0.35 * L if dl < 0 else 1.15 - 0.25 * L)
        l = max(.13, min(.985, l)) if i else max(.12, min(.34, l))
        h = tw(H, math.radians(285), hs) if dl < 0 else tw(H, math.radians(100), hs)
        out.append(unlab(np.array([l, C * cs * sat * math.cos(h), C * cs * sat * math.sin(h)])))
    _ramps[k] = np.clip(np.array(out), 0, 255); return _ramps[k]
def ramp_of(cols): return np.array([rgb(c) for c in cols], float)

def spline(pts, closed=True, n=10):
    p = np.asarray(pts, float); out = []; m = len(p)
    for i in range(m if closed else m - 1):
        g = (lambda j: p[j % m]) if closed else (lambda j: p[min(max(j, 0), m - 1)])
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(p[-1])
    return np.array(out)

def roll0(a, dy, dx):
    r = np.roll(a, (dy, dx), (0, 1))
    if dy: r[0 if dy > 0 else -1] = 0
    if dx: r[:, 0 if dx > 0 else -1] = 0
    return r

class Art:
    def __init__(s, w, h=None, ss=SS, k=1.):
        h = h or w; w, h = math.ceil(w * k), math.ceil(h * k); s.w, s.h, s.ss, s.k = w, h, ss, k; s.u = ss * k; H, W = s.h * ss, s.w * ss
        s.part = np.zeros((H, W), np.int16); s.val = np.zeros((H, W), np.float32); s.ramps = [None]; s.sep = [False]; s.alpha = [255]; s.nol = [False]
        s.Y, s.X = np.mgrid[0:H, 0:W].astype(np.float32); s.X = (s.X + .5) / s.u; s.Y = (s.Y + .5) / s.u; s.post = []
    # ---- formes (masques)
    def _m(s, f): im = Image.new('1', (s.w * s.ss, s.h * s.ss)); f(ImageDraw.Draw(im)); return np.array(im)
    def P(s, *pts): return s._m(lambda d: d.polygon([(x * s.u, y * s.u) for x, y in pts], fill=1))
    def S(s, *pts): return s.P(*spline(pts))
    def E(s, cx, cy, rx, ry=None, rot=0):
        ry = ry or rx; a = math.radians(rot); dx, dy = s.X - cx, s.Y - cy
        return ((dx * math.cos(a) + dy * math.sin(a)) / rx) ** 2 + ((-dx * math.sin(a) + dy * math.cos(a)) / ry) ** 2 <= 1
    def R(s, x, y, w, h, r=0): return s._m(lambda d: d.rounded_rectangle([x * s.u, y * s.u, max((x + w) * s.u - 1, x * s.u), max((y + h) * s.u - 1, y * s.u)], r * s.u, fill=1))
    def L(s, pts, w0, w1=None, smooth=True, mid=None):
        p = spline(pts, False) if smooth and len(pts) > 2 else np.array([(np.array(a) * (1 - t) + np.array(b) * t) for a, b in zip(pts, pts[1:]) for t in np.linspace(0, 1, 24)])
        w1 = w0 if w1 is None else w1; n = len(p); im = Image.new('1', (s.w * s.ss, s.h * s.ss)); d = ImageDraw.Draw(im); prev = None
        for i, (x, y) in enumerate(p):
            t = i / max(1, n - 1); r = (w0 + (w1 - w0) * t) / 2 if mid is None else (np.interp(t, [0, .5, 1], [w0, mid, w1])) / 2
            x *= s.u; y *= s.u; r = max(r * s.u, .5); d.ellipse([x - r, y - r, x + r, y + r], fill=1)
            if prev is not None: d.line([prev, (x, y)], fill=1, width=int(max(1, 2 * r)))
            prev = (x, y)
        return np.array(im)
    # ---- matière
    def add(s, mask, col, bevel=6, amb=.36, dif=.62, spec=0, kind='dome', grad=0, sep=True, sat=1, con=1, v=None, alpha=255, noline=False, tilt=(0, 0)):
        """bevel : largeur de l'arrondi (px) ; kind dome|flat|v ; grad : dégradé haut→bas ajouté ; spec : reflet."""
        r = col if isinstance(col, np.ndarray) else ramp(col, sat, con)
        s.ramps.append(r); s.sep.append(sep); s.alpha.append(alpha); s.nol.append(noline); k = len(s.ramps) - 1
        ys, xs = np.nonzero(mask)
        if not len(ys): return s
        y0, y1, x0, x1 = max(ys.min() - 2, 0), ys.max() + 3, max(xs.min() - 2, 0), xs.max() + 3; m = mask[y0:y1, x0:x1]
        if v is not None: val = (v if np.ndim(v) else np.full(mask.shape, v, np.float32))[y0:y1, x0:x1].astype(np.float32)
        elif kind == 'flat': val = np.full(m.shape, amb + dif * .55, np.float32)
        else:
            d = nd.distance_transform_edt(np.pad(m, 1))[1:-1, 1:-1] / s.u; t = np.clip(d / bevel, 0, 1); h = np.sqrt(1 - (1 - t) ** 2) * bevel
            h = nd.gaussian_filter(h, s.u * min(.9, bevel * .16)); gy, gx = np.gradient(h, 1 / s.u); gx += tilt[0]; gy += tilt[1]
            nz = 1 / np.sqrt(gx * gx + gy * gy + 1); dot = (-gx * LIGHT[0] - gy * LIGHT[1] + LIGHT[2]) * nz
            val = amb + dif * np.clip(dot, 0, 1); 
            if spec: val = val + spec * np.clip(dot, 0, 1) ** 14
        if grad: yy = np.linspace(.5, -.5, m.shape[0])[:, None]; val = val + grad * yy
        s.part[y0:y1, x0:x1][m] = k; s.val[y0:y1, x0:x1][m] = val[m]; return s
    def mod(s, mask, dv): s.val[mask & (s.part > 0)] += dv; return s
    def on(s, k=None): return s.part > 0 if k is None else s.part == (k if k > 0 else len(s.ramps) + k)
    def px(s, col, *pts): s.post += [(x, y, rgb(col)) for x, y in pts]; return s
    def spark(s, x, y, r=3, c=0xfffbe0, c2=0xffe27a):
        for i in range(-r, r + 1): s.px(c if abs(i) < r else c2, (x + i, y), (x, y + i))
        if r > 2: s.px(c2, (x - 1, y - 1), (x + 1, y - 1), (x - 1, y + 1), (x + 1, y + 1))
        s.px(0xffffff, (x, y)); return s
    # ---- rendu
    def render(s, outline=True, line=True, bg=0):
        ss, h, w = s.ss, s.h, s.w; blk = lambda a: a.reshape(h, ss, w, ss).mean((1, 3)); n = len(s.ramps)
        best = np.zeros((h, w)); part = np.zeros((h, w), int); tone = np.zeros((h, w)); cov = blk((s.part > 0).astype(np.float32))
        for k in range(1, n):
            m = (s.part == k)
            if not m.any(): continue
            c = blk(m.astype(np.float32)); v = blk(np.where(m, s.val, 0)); u = c > best; best[u] = c[u]; part[u] = k; tone[u] = (v / np.maximum(c, 1e-6))[u]
        op = cov >= .5; part[~op] = 0
        idx = 1 + np.digitize(tone, [.33, .47, .66, .82, .94])
        if line:
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                q = roll0(part, dy, dx); m = (part > 0) & (q > part) & (np.array(s.sep)[q] | ((part == bg) & ~np.array(s.nol)[q])); idx[m] = np.minimum(idx[m], np.maximum(idx[m] - 2, 0) if False else 1)
        out = np.zeros((h, w, 4), np.uint8); R = np.array([np.zeros((7, 3))] + s.ramps[1:]); out[..., :3] = R[part, idx]; out[..., 3] = np.array([0] + s.alpha[1:])[part]
        if outline:
            q = np.zeros((h, w), int)
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                r = roll0(part, dy, dx); r[np.array(s.nol)[r]] = 0; q = np.where(q == 0, r, q)
            m = (part == 0) & (q > 0); out[m, :3] = R[q, 0][m]; out[m, 3] = 255
        for x, y, c in s.post:
            if 0 <= x < w and 0 <= y < h: out[int(y), int(x)] = (*c, 255)
        return Image.fromarray(out)
