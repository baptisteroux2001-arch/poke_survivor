"""Objets, 3e version : moins « réalistes ». Aplats francs (ombre, couleur, lumière), gros contour, formes simples, de face et symétriques."""
from items2 import *
import neo
from collections import Counter
class Cel(Art):
    """Rendu aplat : 3 tons + reflet, taches nettoyées, contour épais (2 px, comme les gros pixels d'aujourd'hui)."""
    gros = True
    def render(s):
        ss, h, w = s.ss, s.h, s.w; blk = lambda a: a.reshape(h, ss, w, ss).mean((1, 3)); n = len(s.ramps); best = np.zeros((h, w)); part = np.zeros((h, w), int); tone = np.zeros((h, w)); cov = blk((s.part > 0).astype(np.float32))
        for k in range(1, n):
            m = s.part == k
            if not m.any(): continue
            c = blk(m.astype(np.float32)); v = blk(np.where(m, s.val, 0)); u = c > best; best[u] = c[u]; part[u] = k; tone[u] = (v / np.maximum(c, 1e-6))[u]
        part[cov < .5] = 0; idx = np.array([1, 2, 3, 4, 6])[np.digitize(tone, [.3, .56, .84, 1.02])]
        for _ in range(2):  # un pixel seul de son ton prend celui de ses voisins : des taches franches
            a = idx.copy(); cnt = {t: sum(((roll0(idx, dy, dx) == t) & (roll0(part, dy, dx) == part)).astype(int) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx) for t in (1, 2, 3, 4, 6)}; own = np.choose(np.searchsorted([1, 2, 3, 4, 6], idx), [cnt[t] for t in (1, 2, 3, 4, 6)]); st = np.array([cnt[t] for t in (1, 2, 3, 4, 6)]); mx = np.array([1, 2, 3, 4, 6])[st.argmax(0)]; q = (own <= 2) & (st.max(0) >= 4) & (part > 0); a[q] = mx[q]; idx = a
        SE = np.array(s.sep)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): q = roll0(part, dy, dx); m = (part > 0) & (q > part) & SE[q]; idx[m] = 1
        out = np.zeros((h, w, 4), np.uint8); R = np.array([np.zeros((7, 3))] + s.ramps[1:]); out[..., :3] = R[part, idx]; out[..., 3] = np.array([0] + s.alpha[1:])[part]
        for x, y, c in s.post:
            if 0 <= x < w and 0 <= y < h and not part[int(y), int(x)]: pass
        op = part > 0; near = part.copy()
        for r in (1, 2):  # contour épais
            q = np.zeros((h, w), int)
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): t = roll0(near, dy, dx); t[NOL(s)[t]] = 0; q = np.where(q == 0, t, q)
            m = (near == 0) & (q > 0); out[m, :3] = R[q, 0][m] * (.8 if r == 2 else 1); out[m, 3] = 255; near[m] = q[m]
        for x, y, c in s.post:
            if 0 <= x < w and 0 <= y < h: out[int(y), int(x)] = (*c, 255)
        return Image.fromarray(out)
def NOL(s): return np.array(s.nol)
def etoiles(a, *p):
    """éclat à 4 branches, gros pixels"""
    for x, y, r in p:
        r += 1
        for dx in range(-r + 1, r + 1):
            for t in (0, 1):
                c = 0xfffbe0 if abs(dx) < r else 0xffdc6a; a.px(c, (x + dx, y + t), (x + t, y + dx)); 
        a.px(0xffffff, (x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1))
import items, items2; items.stars = items2.stars = etoiles; stars = etoiles
sym = lambda *p: list(p) + [(48 - x, y) for x, y in reversed(p)]
# ---- les trois griffes
def griffes(a, c, band, gem, f=(1, 1, 1)):
    for x, h, w in ((10, 27, 8), (36, 27, 8), (23, 34, 9)):
        y0 = 40; a.add(a.P(*spline([(x - w / 2, y0), (x - w * .5, y0 - h * .4), (x - w * .1, y0 - h * .75), (x + w * .62, y0 - h - 1), (x + w * .62, y0 - h * .55), (x + w * .5, y0 - h * .25), (x + w / 2, y0)], False)), c, 5, amb=.42, spec=.2)
    a.add(a.R(3, 35, 42, 10, 4), band, 4, amb=.42)
    a.add(a.P((24, 33.6), (30, 40), (24, 46), (18, 40)), gem, 3, amb=.5, spec=.3)
@item
def vive_griffe(a): griffes(a, 0xf4ecd4, 0xe0a030, 0x4ab8f8)
@item
def griffe_eclair(a): griffes(a, 0xffe048, 0xd8602a, 0xffffff); a.add(a.P((41, 1), (32, 15), (38, 15), (33, 27), (46, 11), (40, 11), (46, 1)), 0x6ae0ff, v=.8); stars(a, (5, 8, 3))
@item
def griffe_rasoir(a): griffes(a, 0x9aa6d8, 0x5a3f9a, 0xe85ac8); stars(a, (5, 8, 3))
@item
def croc_rasoir(a):
    a.add(a.P(*spline([(13, 14), (14, 26), (20, 38), (31, 46.4), (30, 36), (34, 25), (35, 14)], False)), 0xf4f6fc, 6, amb=.44); a.mod(a.P(*spline([(29, 14), (28, 26), (30, 45), (30, 36), (34, 25), (36, 14)], False)), -.24)
    a.add(a.S(*sym((8, 8), (12, 3), (18, 5), (24, 3))) | a.R(8, 5, 32, 9, 4), 0xe0404a, 4, amb=.42); [a.add(a.P((x - 4, 13), (x + 4, 13), (x, 18)), 0xe0404a, v=.6) for x in (13, 24, 35)]; stars(a, (40, 28, 4))
# ---- lunettes, de face
def verre(a, m, c, x0, y0, w): a.add(m, c, v=.66); a.mod(m & (a.Y > y0 + w * .55), -.2); a.add(m & (abs((a.X - x0) + (a.Y - y0) * .8 - w * .42) < w * .1), WHITE, v=.95, sep=False)
@item
def lunettes_choix(a):
    F, V_ = 0xf4bc24, 0xe8364a
    a.add(a.R(1, 17, 6, 5, 1), F, 2); a.add(a.R(41, 17, 6, 5, 1), F, 2); a.add(a.S((18, 22), (24, 18), (30, 22), (30, 26), (24, 22.4), (18, 26)), F, 2)
    for cx in (13, 35): a.add(a.E(cx, 25, 11.4), F, 4, amb=.42, spec=.2); verre(a, a.E(cx, 25, 7.8), V_, cx - 8, 17, 16)
@item
def lunettes_filtre(a):
    """visière allongée d'une seule pièce, comme aujourd'hui, en plus propre"""
    F, V_ = 0x4a4470, 0xf04ad0
    for x in (0.6, 41.4): a.add(a.R(x, 17, 6, 6, 1.6), F, 2.4)
    a.add(a.P((3, 15), (45, 15), (46, 18), (45, 27), (41, 33), (30, 33), (26.6, 29), (21.4, 29), (18, 33), (7, 33), (3, 27), (2, 18)), F, 3, amb=.46)
    m = a.P((6, 19), (42, 19), (42, 26), (39.4, 30), (31.4, 30), (28, 26), (20, 26), (16.6, 30), (8.6, 30), (6, 26)); a.add(m, V_, v=.7); a.mod(m & (a.Y > 25), -.22); a.add(m & (a.Y < 21), 0xffa8f0, v=.8, sep=False)
    for x in (12, 32): a.add(m & (abs(a.X - x + (a.Y - 24) * .8) < 1.9), WHITE, v=.95, sep=False)
    stars(a, (42, 7, 3))
# ---- coquilles : éventail de face, anneau en haut, grelot en bas
def eventail(a, c, c2, ring, bell):
    a.add(a.E(24, 6.4, 5.4) & ~a.E(24, 6.4, 2.2), ring, 2, amb=.5); a.add(a.E(24, 41, 5.6), bell, 4, amb=.44, spec=.4); a.add(a.R(22.8, 41.6, 2.4, 4.4), 0x4a3018, v=.2, sep=False)
    n = 5; W_ = 1.02; pt = lambda q, r: (24 + math.sin(q) * r * .9, 9 + math.cos(q) * r); bord = [pt(-W_ + 2 * W_ * k / 50, 27.4 + 2.6 * abs(math.sin(math.pi * k / 10))) for k in range(51)]; m = a.P((24, 7), *bord); a.add(m, c, v=.76)
    for i in range(n):
        q0, q1 = -W_ + 2 * W_ * i / n, -W_ + 2 * W_ * (i + 1) / n; w = m & a.P((24, 7), pt(q0, 34), pt(q1, 34))
        if i % 2: a.add(w, c2, v=.76, sep=False)
        a.mod(w & a.P((24, 7), pt(q0 + (q1 - q0) * .7, 34), pt(q1, 34)), -.22); a.mod(w & (np.hypot(a.X - 24, a.Y - 9) < 15), -.0)
        if i < 2: a.mod(w & a.P((24, 7), pt(q0 + .06, 34), pt(q0 + .2, 34)), .3)
        if i: a.add(a.L([pt(q0, 6), pt(q0, 28)], 1.3, smooth=False), c2, v=.3, sep=False)
    a.add(a.R(18, 9, 12, 6, 2.6), ring, 2.4, amb=.46)
@item
def grelot_coque(a): eventail(a, 0xfcd8c8, 0xf4a08c, 0xf0b428, 0xf8c838)
@item
def coque_cristal(a): eventail(a, 0xc8f4ff, 0x6accf4, 0x4a7af0, 0xf8c838); stars(a, (6, 9, 3), (42, 9, 3))
# ---- dés : tous les points ronds
def de(a, c, dot, un, L_, R_, r=2.5):
    T, A_, B_, C_ = (24, 3.4), (43, 13.4), (24, 23.4), (5, 13.4); d = 21.4; dn = lambda p: (p[0], p[1] + d)
    a.add(a.P(T, A_, B_, C_), c, v=.9); a.add(a.P(C_, B_, dn(B_), dn(C_)), c, v=.7); a.add(a.P(B_, A_, dn(A_), dn(B_)), c, v=.45)
    f = lambda O, U, V, u, v: (O[0] + (U[0] - O[0]) * u + (V[0] - O[0]) * v, O[1] + (U[1] - O[1]) * u + (V[1] - O[1]) * v)
    def pip(x, y, k=r, col=dot):  # rond posé au pixel près : même dessin sur toutes les faces
        n = 5 if k > 2.3 else 4; n = 7 if k > 3 else n; x, y = round(x - n / 2), round(y - n / 2); co = ramp(col)
        for i in range(n):
            for j in range(n):
                q, w = min(i, n - 1 - i), min(j, n - 1 - j)
                if q + w >= (2 if n == 7 else 1): a.px(hexc(co[2 if i + j > n else 3]), (x + i, y + j))
    for u, v in un: pip(*f(T, A_, C_, u, v), 3.5 if len(un) == 1 else r, 0xe8303c if len(un) == 1 else dot)
    for u, v in L_: pip(*f(C_, B_, dn(C_), u, v))
    for u, v in R_: pip(*f(B_, A_, dn(B_), u, v))
@item
def de_pipe(a): de(a, 0xf0f2fa, 0x30324a, [(.5, .5)], [(.27, .28), (.73, .72)], [(.24, .26), (.5, .5), (.76, .74)])
@item
def de_truque(a): de(a, 0xf8c430, 0x7a2418, [(.5, .5)], [(.27, .25), (.27, .75), (.73, .25), (.73, .75)], [(.27, .22), (.27, .5), (.27, .78), (.73, .22), (.73, .5), (.73, .78)], 2.2); stars(a, (43, 5, 3), (4, 40, 3))
# ---- potions : même flacon qu'avant, d'aplomb et symétrique
def flacon(a, c, n=0):
    G = 0xc4ccdc
    a.add(a.P((15, 8.6), (17.4, 2), (30.6, 2), (33, 8.6)), G, 3, amb=.44); a.add(a.R(22, 4, 4, 3, 1), 0x4a5068, v=.4, sep=False); a.add(a.R(19.4, 8.6, 9.2, 5), 0x8a94ac, 2.4)
    a.add(a.S(*sym((17, 14), (9, 19), (7, 27), (8, 38), (13, 45), (24, 45.6))), c, 9, amb=.42); a.add(a.R(16, 12.4, 16, 5, 2), G, 2.4, amb=.42)
    a.add(a.R(7.4, 26, 33.2, 11) & a.on(-2), WHITE, v=.9); a.mod(a.R(34, 26, 8, 11), -.2)
    a.add(a.R(22, 27.4, 4, 8.2), c, v=.7, sep=False); a.add(a.R(19.9, 29.5, 8.2, 4), c, v=.7, sep=False)
    a.add(a.R(11.6, 20, 3.2, 4.6, 1.4), WHITE, v=.95, sep=False)
@item
def potion(a): flacon(a, 0x9a5af0)
@item
def super_potion(a): flacon(a, 0xf88a28); stars(a, (42, 7, 3))
@item
def hyper_potion(a): flacon(a, 0xf0408c); stars(a, (42, 7, 3), (5, 20, 2))
# ---- trognon de pomme, simple et rond
@item
def restes(a):
    r_ = 0xe83c3c
    a.add(a.P(*spline(sym((17, 14), (18.6, 24), (17, 36)) )), 0xfff0c4, 5, amb=.5)
    a.add(a.P(*spline(sym((8, 13), (11, 7.4), (18, 7), (24, 10)) + [(39, 19), (33, 19.6), (30, 17), (24, 19), (18, 17), (15, 19.6), (9, 19)])), r_, 6, amb=.42); a.add(a.R(12, 10, 5, 3, 1.4), WHITE, v=.95, sep=False)
    a.add(a.P(*spline(sym((10, 38), (12, 33), (18, 34), (24, 32.6)) + [(37, 43), (30, 46), (24, 44.6), (18, 46), (11, 43)])), r_, 6, amb=.38)
    a.add(a.S((24, 21), (26.4, 26), (24, 28.6), (21.6, 26)), 0x5a3018, v=.4, sep=False)
    a.add(a.L([(24, 10), (24.4, 3)], 2.6, smooth=False), 0x7a4a24, 1.4); leaf(a, 25, 6.4, 11, -14, 0x4ab848, .36)
@item
def lentilscope(a):
    a.add(a.L([(33, 33), (43, 43)], 7, smooth=False), 0x8a5230, 3, amb=.44); a.add(a.L([(32, 32), (35.4, 35.4)], 7.4, smooth=False), 0xf0b428, 2)
    a.add(a.E(20, 20, 17.4), 0xe04048, 4, amb=.44, spec=.2); a.add(a.E(20, 20, 13), 0x7ad0ff, v=.74); a.mod(a.E(20, 20, 13) & ~a.E(17.6, 17.6, 12.4), -.22)
    for q in (a.R(19, 7.4, 2, 7), a.R(19, 25.6, 2, 7), a.R(7.4, 19, 7, 2), a.R(25.6, 19, 7, 2)): a.add(q, 0x2a4a9a, v=.6, sep=False)
    a.add(a.E(20, 20, 6.2) & ~a.E(20, 20, 4.2), 0x2a4a9a, v=.6, sep=False); a.add(a.E(20, 20, 1.7), 0xe8303c, v=.7, sep=False); a.add(a.E(14, 13, 3, 1.7, -42), WHITE, v=.99, sep=False)
@item
def prisme_lumiere(a):
    a.add(a.P((1, 30), (15, 25), (15, 28), (1, 33.6)), WHITE, v=.95)
    for i, c in enumerate((0xf0404a, 0xf89a2c, 0xf8e04a, 0x4ac85a, 0x4a9af0, 0x9a5ae8)): a.add(a.P((27, 22 + i * 1.3), (47, 20.4 + i * 3.8), (47, 24.2 + i * 3.8), (27, 23.3 + i * 1.3)), c, v=.7, sep=False)
    a.add(a.P((24, 4), (41, 38), (7, 38)), 0x9ae4fc, v=.7); a.add(a.P((24, 4), (24, 27), (7, 38)), 0x9ae4fc, v=.96, sep=False); a.add(a.P((24, 27), (41, 38), (7, 38)), 0x9ae4fc, v=.4, sep=False); [a.add(a.L([(24, 27), p], 1.3, smooth=False), WHITE, v=.95, sep=False) for p in ((24, 6), (9, 37), (39, 37))]; stars(a, (8, 10, 3))
@item
def poudre_claire(a):
    P_ = 0xfff2a8
    a.add(a.P(*spline(sym((9, 20), (14, 11), (20, 9), (24, 4)))), P_, 7, amb=.5); [a.add(a.R(x, y, 2, 2), 0xf0b838, v=.7, sep=False) for x, y in ((20, 12), (27, 10), (31, 15), (15, 16), (24, 16))]
    a.add(a.S(*sym((11, 21), (6, 30), (6, 39), (12, 45), (24, 46))), 0x5a8ae8, 9, amb=.4); a.add(a.R(8, 17.6, 32, 6.4, 3), 0x86b4fc, 3, amb=.42); a.add(a.R(11, 24, 26, 2.6, 1), 0xf0b428, v=.7)
    a.add(a.P(*[(24 + (6.6 if k % 2 == 0 else 2.8) * math.sin(k * math.pi / 5), 35.6 - (6.6 if k % 2 == 0 else 2.8) * math.cos(k * math.pi / 5)) for k in range(10)]), P_, v=.9)
    stars(a, (7, 6, 3), (41, 9, 3))
# ---- mêmes règles pour ceux qui étaient de travers
@item
def bandeau_choix(a):
    a.add(a.S((33, 19), (41, 26), (44, 38), (38, 37), (35, 41), (31, 28)), 0xd83844, 3); a.add(a.S((35, 17), (43, 17), (47, 24), (42, 25), (40, 28), (33, 22)), 0xd83844, 3)
    a.add(a.S((2, 15), (12, 10), (26, 9.6), (37, 13), (38, 22), (27, 26), (12, 27), (2, 24)), 0xf0484c, 5, amb=.42); a.mod(a.L([(3, 22), (13, 24.4), (26, 23.6), (36, 20)], 1.8), -.2)
    a.add(a.R(33, 11.6, 6.6, 12, 2.6), 0xf0484c, 3, amb=.5); a.add(a.E(17, 18, 6.2), WHITE, v=.92); a.add(a.E(17, 18, 3.6), 0x3a6ae8, v=.7); 
@item
def mouchoir_choix(a):
    c = 0x4a9cf4; a.add(a.S((17, 11), (9, 3), (4, 9), (12, 16)), c, 3); a.add(a.S((31, 11), (39, 3), (44, 9), (36, 16)), c, 3)
    a.add(a.P(*spline(sym((3, 15), (12, 11), (24, 12)) , False), *spline([(45, 15), (38, 30), (24, 46), (10, 30), (3, 15)], False)), c, 7, amb=.42); [a.mod(a.L([(24 + s * 14, 18), (24 + s * 8, 28), (24 + s * 1.4, 41)], 1.8, 1), -.24) for s in (-1, 1)]
    a.add(a.R(18.6, 8, 10.8, 9, 3), 0x86c8ff, 3, amb=.44); a.add(a.E(24, 26, 5), WHITE, v=.92); a.add(a.E(24, 26, 2.6), 0x3a6ae8, v=.6)
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); from multiprocessing import Pool
    def go(n): a = Cel(48); I[n](a); a.render().save(f'{out}/{n}.png')
    with Pool(4) as p: p.map(go, list(I))
