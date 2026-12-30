"""Terrains de combat de Johto, Hoenn, Sinnoh, Unys (32 mondes) et des 25 arènes de Ligue : sol 512×512 sans couture + décor 1024×1024,
en version normale et Hardcore (même motif, brûlé : braises de la couleur du monde). Mêmes règles que terrains.py : calmes et peu contrastés."""
from terrains import *; from props2 import *; import regions, terrains
N2 = 2 * np.pi / N
def pav(L, H, dec=.5):
    """pavage : rangées de hauteur H, pièces de longueur L décalées ; renvoie (u, v, numéro de pièce, rangée)"""
    j = (y // H).astype(int); X = (x + (j % 2) * L * dec) % N; i = (X // L).astype(int); return X % L, y % H, i + j * 97, j
def tons(g, k, r, lo=.2, hi=.8): q = r.random(20000)[k % 20000]; return g[np.where(q < lo, 2, np.where(q > hi, 4, 3))].copy()
def joints(col, g, u, v, L, H, b=1, hi=4, lo=2): col[(u < b) | (v < b)] = g[1]; m = (u >= b) & (v >= b); col[m & ((u < b + 1) | (v < b + 1))] = g[hi]; col[m & ((u >= L - 1) | (v >= H - 1))] = g[lo]; return col
def planches(g, r, H=24, L=128, dec=.37):
    u, v, k, j = pav(L, H, dec); col = tons(g, k, r); w = np.sin(v * 1.1 + f(12, .3) * 6 + (k % 7)); col[(w > .93) & (v > 3)] = g[2]; return joints(col, g, u, v, L, H)
def briques(g, r, L=64, H=32): u, v, k, j = pav(L, H); return joints(tons(g, k, r, .25, .78), g, u, v, L, H)
def damier(g, r, t=64, a=2, b=4): i, j = (x // t).astype(int), (y // t).astype(int); col = g[np.where((i + j) % 2, a, b)].copy(); u, v = x % t, y % t; col[(u < 1) | (v < 1)] = g[1]; return col
def veines(g, cell, seed, w=1.3, t=(4, 5), base=None): c = craquelures(N, N, cell, seed, True); col = base.copy(); q = w * (.5 + f(6, .7)); col[c < q + 1.4] = g[t[0]]; col[c < q * .6] = g[t[1]]; return col
def mele(col, m, c, k=1.): col[m] = col[m] * (1 - k) + np.asarray(c, float) * k
def taches(col, cs, r, n, R0, dens): 
    """massifs : nuages de petits points de couleur"""
    for _ in range(n):
        a, b, c = r.uniform(0, N), r.uniform(0, N), cs[r.integers(len(cs))]
        for _ in range(dens): t, q = r.uniform(0, 6.28), abs(r.normal(0, .5)); X, Y = int(a + R0 * q * math.cos(t)), int(b + R0 * .62 * q * math.sin(t)); col[Y % N, X % N] = c; col[Y % N, (X + 1) % N] = c
def flaque(col, r, n, lv, R0=(18, 34), k=1.):
    for _ in range(n):
        a, b, R_ = r.uniform(0, N), r.uniform(0, N), r.uniform(*R0); dx, dy = (x - a + N / 2) % N - N / 2, (y - b + N / 2) % N - N / 2; d = np.hypot(dx / R_, dy / R_ / .52) + (f(8, a / N) - .5) * .7
        mele(col, d < 1, lv[0], k); mele(col, d < .88, lv[1], k); mele(col, (d < .5) & (dy < -R_ * .08), lv[2], k)
def traits(col, c, r, n, L=(8, 22), k=1., pas=1):
    for _ in range(n): a, b, l = int(r.integers(0, N)), int(r.integers(0, N)), int(r.integers(*L)); q = (np.arange(l) + a) % N; col[b, q] = col[b, q] * (1 - k) + np.asarray(c) * k; q = q[: l // 2] ; col[(b + 1) % N, q] = col[(b + 1) % N, q] * (1 - k) + np.asarray(c) * k
FE = [[(0, 0), (1, 0), (1, 1)], [(0, 0), (1, 0), (0, 1), (2, 1)], [(0, 0), (1, 1)]]
def semer(col, cs, r, n, S=FE):
    for _ in range(n):
        a, b, c = int(r.integers(0, N)), int(r.integers(0, N)), cs[r.integers(len(cs))]
        for dx, dy in S[r.integers(len(S))]: col[(b + dy) % N, (a + dx) % N] = c
C_ = lambda *c: [np.array(rgb(q), float) for q in c]
SOMBRE = [False]
def T_(*c):
    """couleurs d'accent : assombries et rougies en Hardcore"""
    return [q * .3 + np.array([26, 10, 14]) if SOMBRE[0] else q for q in C_(*c)]
def s_bois_chenes(g, r): col, z = zones(g, .42, .6); tufts(col, g, r, 900, [2, 4, 4], GR); semer(col, T_(0x9c6a34, 0xb88a3c, 0x7c5230), r, 170); fissures(col, r, 7, [(0, 0, g[1]), (0, 1, g[2])], (16, 44)); return col
def s_iles_tourbillon(g, r): col, z = zones(g, .38, .64, .1, 4); tufts(col, g, r, 260, [4, 5], VG); return vagues(col, g, 11)
def vagues(col, g, n, seuil=.955): q = np.sin(y * N2 * n + np.sin(x * N2 * 3) * 1.4 + f(4, .4) * 7); m = (q > seuil) & (f(12, .2) > .5); col[m] = g[5]; col[np.roll(m, 1, 0) & ~m] = g[2]; return col
def s_ruines_alpha(g, r): 
    col = dalles(g, 64, r, .6); s = ramp(0xd8b070 if not SOMBRE[0] else 0x4a3426, .8, .36); m = f(6, .5) * .65 + f(12, .1) * .35 > .56; q = np.sin(y * N2 * 30 + f(4) * 9); col[m] = s[3]; col[m & (q > .9)] = s[4]; e = m & ~np.roll(m, -2, 0); col[e] = s[2]
    for a, b, k in ((96, 160, 0), (352, 32, 1), (224, 416, 2), (416, 288, 3)): u, v = x - a, y - b; d = np.hypot(u, v); w = [abs(d - 15) < 1.6, (abs(abs(u) + abs(v) - 17) < 1.8), (abs(u) < 14) & (abs(v) < 14) & ((abs(abs(u) - abs(v)) < 2)), (abs(d - 15) < 1.6) | ((abs(u) < 1.5) & (d < 15))][k]; col[(w | (d < 4)) & ~m] = g[1]
    return col
def s_ferme(g, r): col, z = zones(g); q = ((x + y) % 64) < 32; mele(col, q, g[4], .4); tufts(col, g, r, 620, [2, 4, 5], GR); semer(col, T_(0xfff4b0, 0xffffff), r, 90, [[(0, 0)], [(0, 0), (1, 0)]]); return col
def s_tour_cendree(g, r):
    col = planches(g, r); b = f(6, .35); m = b > .62; col[m] = col[m] * .62; e = nd.binary_dilation(m, iterations=2) & ~m; mele(col, e, T_(0xb0562c)[0] if not SOMBRE[0] else [150, 60, 24], .8); semer(col, C_(0x8c8088, 0xa89aa0), r, 240, [[(0, 0)], [(0, 0), (1, 0)]]); return col
def s_mont_argente(g, r): col, z = zones(g, .4, .62, .3); traits(col, g[5], r, 130, (10, 34)); traits(col, g[2], r, 90, (8, 22)); m = f(6, .15) > .66; col[m] = g[5]; col[m & ~np.roll(m, -2, 0)] = g[2]; tufts(col, g, r, 220, [2, 4], GV); return col
def s_tour_carillon(g, r):
    t = 64; i, j = (x // t).astype(int), (y // t).astype(int); h = (i + j) % 2 == 0; u, v = x % t, y % t; w = np.where(h, v, u); k = (w // 16).astype(int) + i * 13 + j * 57; col = tons(g, k, r); col[(w % 16) < 1] = g[2]; col[(w % 16 >= 1) & (w % 16 < 2)] = g[4]; col[(u < 1) | (v < 1)] = g[1]; semer(col, T_(0xd8482c, 0xe87a24, 0xc83a34), r, 150); return col
def s_grotte_glace(g, r): col, z = zones(g, .4, .6, .2); q = ((x + y * .5 * 2) % 128 < 6) & (f(6, .2) > .55); mele(col, q, g[5], .5); fissures(col, r, 12, [(0, 0, g[5]), (0, 1, g[2])], (20, 60)); tufts(col, g, r, 160, [5], [[(0, 0)], [(0, 0), (1, 1)]]); return col
def s_foret_tropicale(g, r):
    col, z = zones(g, .42, .6); tufts(col, g, r, 760, [2, 4, 4], GR); FR = [[(q, -abs(q) // 2 - (abs(q) > 2)) for q in range(-6, 7)] + [(q, 1 + abs(q) // 3) for q in range(-4, 5)]]; tufts(col, g, r, 60, [1, 2, 5], FR); flaque(col, r, 7, T_(0x3a7a68, 0x4a9ab0, 0x7ac4d0), (12, 20), .85); return col
def s_fonds_marins(g, r): col, z = zones(g, .4, .62, .1, 4); col = veines(g, 76, 5, 1.1, (4, 5), col); tufts(col, g, r, 220, [2, 4], GV); return col
def s_desert_tempete(g, r): col, z = zones(g, .38, .62, .2, 4); traits(col, g[4], r, 210, (14, 46)); traits(col, g[2], r, 120, (10, 34)); traits(col, g[5], r, 50, (8, 20)); fissures(col, r, 7, [(0, 0, g[1])], (14, 40)); return col
def s_lavandia(g, r):
    col = dalles(g, 64, r, .4); cs = T_(0x3ac0d0, 0xc05ad0) if not SOMBRE[0] else [g[4], g[5]]
    for k in range(9):
        a, b, c = int(r.integers(0, 8)) * 64 + 32, int(r.integers(0, 8)) * 64 + 32, cs[k % 2]; L = int(r.integers(2, 4)) * 64; q = (np.arange(L) + a) % N; e = (np.arange(64) + b) % N; col[b:b + 2, q] = col[b:b + 2, q] * .45 + c * .55
        for X in ((a + L) % N, (a + L + 1) % N): col[e, X] = col[e, X] * .45 + c * .55
        for X, Y in ((a, b), (a + L, b + 64)): disque(col, [c] * 7, X % N, Y % N, 3, 2, 3, .8)
    return col
def s_mont_chimnee(g, r): col, z = zones(g, .42, .6, .6); traits(col, g[4], r, 90, (10, 26)); tufts(col, g, r, 480, [2, 2, 4], GV); semer(col, T_(0xd8b83c), r, 60, [[(0, 0), (1, 0), (1, 1)]]); fissures(col, r, 10, [(0, 0, g[1]), (0, 1, g[4])], (14, 44)); return col
def s_chute_meteore(g, r):
    col, z = zones(g, .42, .6, .3)
    for _ in range(8): a, b, R_ = r.uniform(0, N), r.uniform(0, N), r.uniform(10, 26); disque(col, g, a, b, R_, 2, 4); disque(col, g, a, b, R_ * .5, R_ * .42, 2, .7); disque(col, g, a + 1, b + 2, R_ - 3, 1.4, 1, .8)
    semer(col, T_(0xc8a0ff, 0x9ad0ff), r, 80, [[(0, 0)], [(0, 0), (0, 1), (1, 0)]]); tufts(col, g, r, 300, [2, 4], GV); return col
def s_mont_memoria(g, r): col, z = zones(g, .42, .58, .8); t = ramp(0x6a9464 if not SOMBRE[0] else 0x3a3a3c, .7, .4); m = f(6, .5) > .56; col[m] = t[3]; tufts(col, t, r, 420, [2, 4], GR); traits(col, g[4], r, 60, (6, 16)); semer(col, T_(0xe8e0ff), r, 60, [[(0, 0)], [(0, 0), (1, 0)]]); return col
def s_pilier_celeste(g, r):
    col = briques(g, r, 128, 64); m = f(6, .5) * .6 + f(12, .1) * .4 > .63; t = ramp(0x7aa468 if not SOMBRE[0] else 0x40383a, .7, .4); col[m] = t[3]; fissures(col, r, 8, [(0, 0, g[1])], (14, 40)); q = (f(4, .7) > .62) & (np.sin(y * N2 * 40) > -.2); mele(col, q, g[6], .35); return col
def s_pres_floraville(g, r): col, z = zones(g); tufts(col, g, r, 700, [2, 4, 4], GR); [taches(col, T_(*c), r, 9, 34, 46) for c in ((0xf09ac4, 0xf8c0dc), (0xf4e27a, 0xf8f0b0), (0xf8f8f8, 0xe8e8f4))]; return col
def s_lac_verite(g, r): col, z = zones(g, .38, .64, .1, 4); tufts(col, g, r, 170, [4, 5], VG); [disque(col, g, r.uniform(0, N), r.uniform(0, N), R_, 1, 5, .6) for R_ in (14, 22, 18, 26, 12)]; semer(col, [g[2], g[1]], r, 150, [[(0, 0), (1, 0), (2, 0), (0, 1), (1, 1)], [(0, 0), (1, 0)]]); return col
def s_mine_charbourg(g, r):
    col, z = zones(g, .42, .6, .3); tufts(col, g, r, 460, [2, 4], GV); bo, fe = ramp(0x7a5638 if not SOMBRE[0] else 0x2a1c1c, .8, .5), ramp(0x8a90a0 if not SOMBRE[0] else 0x5a4048, .5, .6)
    for Y in (120, 376): m = (abs(y - Y) < 17) & (x % 24 < 9); col[m] = bo[3]; col[m & (x % 24 < 1)] = bo[1]; col[(abs(y - Y) < 17) & (abs(x % 24 - 8.5) < .6)] = bo[1]; [col.__setitem__((slice(Y + q, Y + q + 3), slice(None)), fe[3]) or col.__setitem__((slice(Y + q, Y + q + 1), slice(None)), fe[5]) or col.__setitem__((slice(Y + q + 3, Y + q + 4), slice(None)), g[1]) for q in (-11, 8)]
    semer(col, [g[1]], r, 90, [[(0, 0), (1, 0), (0, 1), (1, 1), (2, 1)]]); fissures(col, r, 6, [(0, 0, g[1]), (0, 1, g[4])], (18, 50)); return col
def s_eoliennes(g, r): col, z = zones(g); q = np.sin(y * N2 * 9 + np.sin(x * N2 * 2) * 2.2 + f(4, .4) * 5); mele(col, q > .55, g[4], .7); mele(col, q < -.7, g[2], .6); D_ = [[(0, 0), (1, -1), (2, -2)], [(0, 0), (1, -1), (3, 0), (4, -1)]]; tufts(col, g, r, 620, [2, 4, 5], D_); return col
def s_vieux_chateau(g, r):
    col = damier(g, r, 64, 2, 4); u, v = x % 64, y % 64; col[((u == 1) | (v == 1)) & (u > 0) & (v > 0)] = g[4]; ta = ramp(0x7c3444 if not SOMBRE[0] else 0x3a1420, .8, .5); w = abs((x - 256)); m = w < 44; col[m] = ta[3]; col[m & (w > 36) & (w < 40)] = ramp(0xc89c48 if not SOMBRE[0] else 0x6a4030, .7, .5)[3]; col[(w >= 43) & m] = ta[1]; q = m & (w < 34) & (abs((y % 64) - 32) + w < 15); col[q] = ta[4]; fissures(col, r, 6, [(0, 0, g[1])], (14, 36)); return col
def s_grand_marais(g, r): col, z = zones(g, .42, .6, .5); tufts(col, g, r, 520, [2, 4], GR); flaque(col, r, 11, T_(0x4a5a3a, 0x5c7c54, 0x86a470), (18, 40), .9); traits(col, g[1], r, 60, (6, 16)); return col
def s_frimapic(g, r): 
    col, z = zones(g, .4, .62, .3); q = np.sin(y * N2 * 6 + np.sin(x * N2 * 2) * 1.6 + f(4) * 6); col[q > .93] = g[2]; semer(col, [g[6]], r, 120, [[(0, 0)], [(0, 0), (1, 0)]])
    for a, b, d in ((40, 90, .3), (300, 330, -.25)): [col.__setitem__((slice(int(b + d * i + 5 * (i // 14 % 2)) % N, int(b + d * i + 5 * (i // 14 % 2)) % N + 4), slice((a + i) % N, (a + i) % N + 3)), g[1]) for i in range(0, 190, 14)]
    return col
def s_mont_couronne(g, r): col, z = zones(g, .42, .6, .3); D_ = dalles(ramp(0x9a94ac if not SOMBRE[0] else 0x4a3c48, .6, .4), 64, r, .4); k = r.random((8, 8)) < .3; m = k[(y // 64).astype(int), (x // 64).astype(int)] & (f(12, .2) > .34); col[m] = D_[m]; tufts(col, g, r, 380, [2, 4], GV); semer(col, T_(0xf0b0f0, 0xa0c8ff), r, 60, [[(0, 0)], [(0, 0), (0, 1)]]); fissures(col, r, 7, [(0, 0, g[1])], (18, 50)); return col
def s_bois_empoigne(g, r): col, z = zones(g, .42, .6); tufts(col, g, r, 780, [2, 4, 4], GR); fissures(col, r, 9, [(0, 0, T_(0x6a4a30)[0]), (0, 1, T_(0x4c3424)[0]), (1, 0, T_(0x6a4a30)[0])], (30, 80)); semer(col, T_(0xe08a34, 0xe8b040, 0xd05a34), r, 130); return col
def s_pont_sagiciel(g, r):
    col = zones(g, .36, .66, .2)[0]; tufts(col, g, r, 340, [2, 4], [[(0, 0)]]); [col.__setitem__((slice(k, k + 2), slice(None)), g[1]) or col.__setitem__((slice(k + 2, k + 3), slice(None)), g[5]) for k in range(0, N, 128)]; w = T_(0xf4f6fa)[0]
    for k in (64, 320): m = (abs(y - k) < 3) & (x % 64 < 36); mele(col, m, w, .8)
    b = ramp(0x4a9ac8 if not SOMBRE[0] else 0x6a2028, .8, .5); m = abs(y - 192) < 5; col[m] = b[3]; flaque(col, r, 5, [g[2], b[4] * .5 + g[4] * .5, g[5]], (12, 22), .8); return col
def s_desert_delassant(g, r):
    col, z = zones(g, .36, .64, .2, 4); q = np.sin(y * N2 * 18 + np.sin(x * N2 * 2 + f(4) * 5) * 2.4 + f(4, .5) * 8); mele(col, q > .95, g[5], .45); mele(col, (q > .82) & (q <= .95), g[4], .6); mele(col, q < -.96, g[2], .6)
    for a, b in ((90, 120), (340, 60), (210, 350), (430, 410)): u, v = x - a, y - b; m = (abs(u) < 20) & (abs(v) < 14); col[m] = g[2]; col[(abs(u) < 19) & (abs(v) < 13)] = g[4]; col[(abs(abs(u) + abs(v) - 8) < 1.6)] = g[1]; col[abs(u) + abs(v) < 3] = g[1]
    return col
def s_meanville(g, r):
    u, v, k, j = pav(64, 32); q = r.random(20000)[k]; col = tons(g, k, r); cs = [ramp(c, .8, .4) for c in ((0xc89a9c, 0x9cacc8, 0xccb890, 0xa0b8a4) if not SOMBRE[0] else (0x5a2430, 0x4a2a54, 0x5a3a20, 0x2e3a34))]
    for i, c in enumerate(cs): col[(q > i * .055) & (q < (i + 1) * .055)] = c[3]
    joints(col, g, u, v, 64, 32); semer(col, T_(0xf06a8a, 0x6ab0f0, 0xf8d860, 0x80d098), r, 90, [[(0, 0), (1, 0)], [(0, 0), (1, 1)]]); return col
def s_tour_celeste(g, r): 
    col = dalles(g, 64, r, .4)
    for a, b in ((128, 128), (384, 384)): [disque(col, g, a, b, R_, 1.6, t, .8) for R_, t in ((44, 5), (38, 1), (12, 5))]; d = np.hypot(x - a, y - b); t = np.arctan2(y - b, x - a); col[(d > 14) & (d < 36) & (np.cos(t * 8) > .93)] = g[5]
    semer(col, T_(0xffffff, 0xf4d0f0), r, 70, [[(0, 0)], [(0, 0), (1, 0)]]); return col
def s_volucite(g, r):
    col = zones(g, .4, .6, .2)[0]; tufts(col, g, r, 520, [2, 4], [[(0, 0)], [(0, 0), (1, 0)]]); w, j = T_(0xd8dce4, 0xe0b040); m = (abs(y - 128) < 24) & (x % 256 < 150) & (x % 22 < 12) & (x % 256 > 8); mele(col, m, w, .62); mele(col, (abs(y - 382) < 2) | (abs(y - 388) < 2), j, .72); mele(col, (abs(y - 256) < 2) & (x % 64 < 36), w, .5)
    for a, b in ((330, 190), (90, 320)): [disque(col, g, a, b, R_, 1.4, t) for R_, t in ((14, 1), (12, 4), (8, 1), (4, 1))]
    flaque(col, r, 4, [g[2], g[4], g[5]], (14, 26), .8); fissures(col, r, 7, [(0, 0, g[1])], (16, 44)); return col
def s_mont_fore(g, r): col, z = zones(g, .4, .6, .2); m = f(6, .55) > .6; b = ramp(0x8c8078 if not SOMBRE[0] else 0x40363a, .6, .4); col[m] = b[3]; col[m & (f(12, .3) > .56)] = b[4]; e = m & ~np.roll(m, 3, 0); col[e] = g[5]; q = ((x - y) % 128 < 5) & (f(6, .2) > .55) & ~m; mele(col, q, g[5], .5); fissures(col, r, 7, [(0, 0, g[5]), (0, 1, g[2])], (18, 50)); return col
def s_tour_dragospire(g, r):
    col = briques(g, r, 64, 32)
    for a, b in ((112, 80), (368, 208), (112, 336), (368, 464)): dx, dy = (x - a + N / 2) % N - N / 2, (y - b + N / 2) % N - N / 2; d = np.hypot(dx, dy); t = np.arctan2(dy, dx); col[(d < 15) & (np.sin(t - d * .75) > .55)] = g[1]
    t = ramp(0x6a9a5c if not SOMBRE[0] else 0x3c3436, .7, .4); m = f(6, .5) * .6 + f(12, .1) * .4 > .64; col[m] = t[3]; fissures(col, r, 6, [(0, 0, g[1])], (14, 36)); return col
FL = lambda c, n=1: [(fleur, 1, {})] * n
MONDES = {
 'bois_chenes': (0x3c6e44, [(chene, 1.2, {}), (champi, 1, {}), (souche, 1, {}), (buisson, 1, dict(c=0x4a8a4a)), (tronc, 1, {}), (champi, .8, {}), (touffe, 1, dict(c=0x4c8a50)), (touffe, 1, dict(c=0x4c8a50))]),
 'iles_tourbillon': (0x3a72c0, [(tourbillon, 1.15, {}), (recif, 1, {}), (tourbillon, .8, {}), (recif, .8, {}), (rocher, .7, dict(c=0x7c8ca0))]),
 'ruines_alpha': (0xa69c88, [(stele, 1, {}), (temple_col, 1, {}), (colcouche, 1, {}), (ruinemur, .9, dict(c=0xc4b08c)), (stele, .9, {}), (rocher, .7, dict(c=0x9c9078))]),
 'ferme': (0x74b44c, [(barriere, 1, {}), (foin, 1, {}), (bidon, .9, {}), (tournesol, 1, {}), (barriere, 1, {}), (tournesol, 1, {}), (touffe, 1, dict(c=0x74b44c)), (fleur, 1, {}), (foin, .8, {})]),
 'tour_cendree': (0x6c5248, [(poutre, 1, {}), (braisier, 1, {}), (poutre, .8, {}), (rocher, .6, dict(c=0x5c4c4a)), (tombe, .9, {}), (braisier, .8, {})]),
 'mont_argente': (0x98a2b4, [(congere, 1, {}), (bloc, .9, {}), (arbre_mort, .8, dict(c=0x5c5660)), (congere, .8, {}), (sapin, .95, dict(neige=True, c=0x3a6a6a)), (rocher, .8, dict(c=0x8a94a6))]),
 'tour_carillon': (0xc8984e, [(cloche, 1, {}), (arbre, 1, dict(c=0xe06a2c)), (lanterne, .9, dict(c=0xa8785c)), (buisson, .8, dict(c=0xd8542c)), (arbre, .9, dict(c=0xe8a030)), (lanterne, .9, dict(c=0xa8785c))]),
 'grotte_glace': (0x84b8e0, [(pics, .8, {}), (trouglace, 1, {}), (cristal, .8, dict(c=0x5a9af0)), (congere, .7, {}), (stalag, .9, dict(c=0x7aa4d0)), (cube, .8, {})]),
 'foret_tropicale': (0x44984e, [(palmier, 1.1, {}), (fleur, 1.6, {}), (buisson, 1.1, dict(c=0x3a9a4a)), (nenuphars, .8, {}), (tronc, .9, {}), (palmier, .9, {}), (fleur, 1.4, {}), (touffe, 1, dict(c=0x4aa850))]),
 'fonds_marins': (0x2f5a94, [(algues, 1, {}), (corail, 1, {}), (coquillage, .8, {}), (epave, .9, {}), (corail, .8, {}), (algues, .8, dict(c=0x4a9a9a)), (rocher, .8, dict(c=0x5a7494)), (temple_col, .8, dict())]),
 'desert_tempete': (0xc87c4c, [(boule, 1, {}), (arbre_mort, .85, dict(c=0x7a5038)), (bloc, .8, dict(c=0xb0644a)), (oss, .8, {}), (dunette, .9, dict(c=0xdc9460)), (boule, .8, {}), (rocher, .8, dict(c=0xa86448))]),
 'lavandia': (0x465268, [(serveur, 1, {}), (cable, .9, {}), (bobine, 1, {}), (serveur, .9, {}), (reverbere, .9, dict(l=0x9af4ff)), (cable, .8, {})]),
 'mont_chimnee': (0x8c8486, [(soufre, .8, {}), (fumerolle, 1, {}), (rocher, 1, dict(c=0x7a7076)), (arbre_mort, .8, dict(c=0x5a4c50)), (soufre, .65, {}), (rocher, .7, dict(c=0x6a6066))]),
 'chute_meteore': (0x5c5878, [(meteorite, 1, {}), (cristal, .9, dict(c=0xb07af0)), (stalag, 1, {}), (meteorite, .75, {}), (cristal, .7, dict(c=0x7ab4f8)), (rocher, .8, dict(c=0x6c6688))]),
 'mont_memoria': (0x808c86, [(tombe, 1.1, {}), (stele, .9, dict(c=0x9ca4a4)), (sapin, .9, dict(c=0x46705c)), (tombe, 1, {}), (bougies, .7, {}), (arbre_mort, .8, dict(c=0x5a5a60)), (touffe, 1, dict(c=0x6a9464))]),
 'pilier_celeste': (0x94ac9c, [(pilier, .8, dict(c=0xb4c8b8)), (nuage, .9, {}), (colcouche, 1, dict(c=0xb4c8b8)), (plume, .8, {}), (draco, .8, dict(c=0x7ab08c)), (nuage, .7, {})]),
 'pres_floraville': (0x6cb454, [(arbre, 1.15, {}), (ruche, .8, {}), (fleur, 1.5, {}), (arbre, 1.05, dict(c=0xf09cc0)), (fleur, 1.4, {}), (buisson, .9, {}), (fleur, 1.4, {}), (touffe, 1, dict(c=0x6cb454))]),
 'lac_verite': (0x4e9cc4, [(nenuphars, 1, {}), (roseau, 1, {}), (rocher, .9, dict(c=0x8898a8)), (nenuphars, .8, {}), (bloc, .6, dict(c=0x8a9cac)), (roseau, .9, {})]),
 'mine_charbourg': (0x6e5c54, [(wagon, 1, {}), (charbon, 1, {}), (etai, .9, {}), (rocher, .9, dict(c=0x64565a)), (charbon, .8, {}), (cristal, .55, dict(c=0x5ac0e8))]),
 'eoliennes': (0x7cb254, [(eolienne, 1.1, {}), (rocher, .8, {}), (buisson, .9, dict(c=0x8ab84a)), (fleur, 1.2, {}), (eolienne, .95, {}), (touffe, 1, dict(c=0x7cb254)), (barriere, .9, {})]),
 'vieux_chateau': (0x5c5470, [(tele, .9, {}), (toile, 1, {}), (bougies, .9, {}), (tombe, .9, {}), (toile, .8, {}), (lanterne, .9, dict(c=0x6a6484))]),
 'grand_marais': (0x6e6e4a, [(ponton, .95, {}), (roseau, 1.05, {}), (nenuphars, .8, {}), (tronc, .9, {}), (roseau, .9, {}), (arbre_mort, .8, dict(c=0x5c4c3a)), (champi, .8, dict(c=0x9a6ac0))]),
 'frimapic': (0xdce6f4, [(sapin, 1.15, dict(neige=True)), (neigeux, .9, {}), (trouglace, .9, dict(c=0x5aa4d8)), (sapin, 1, dict(neige=True)), (congere, .9, {}), (rocher, .7, dict(c=0x9aa8c0))]),
 'mont_couronne': (0x6c6680, [(pilier, .85, {}), (cristal, .8, dict(c=0xf08ad8)), (colcouche, .9, dict(c=0xd0ccdc)), (cristal, .7, dict(c=0x7ab0f8)), (stalag, .9, dict(c=0x5c5672)), (pilier, .75, {})]),
 'bois_empoigne': (0x4e8c44, [(chene, 1.1, dict(c=0x4a9a3c)), (tronc, 1, {}), (champi, 1, {}), (buisson, 1, dict(c=0x5aa848)), (chene, 1, dict(c=0x74a838)), (souche, .9, {}), (fleur, 1.2, {})]),
 'pont_sagiciel': (0xa4aebc, [(gardecorps, 1, {}), (reverbere, 1, {}), (bouee, .8, {}), (gardecorps, .9, {}), (reverbere, 1, {}), (travaux, .8, {})]),
 'desert_delassant': (0xe0b468, [(ruinemur, 1, {}), (cactus, 1, {}), (pilier, .75, dict(c=0xe0c08a)), (dunette, 1, {}), (stele, .9, dict(c=0xd8b478)), (boule, .8, {}), (oss, .7, {})]),
 'meanville': (0xbcaca4, [(ballons, .9, {}), (stand, 1, {}), (lampadaire, 1.05, {}), (ballons, .8, {}), (buisson, .8, dict(c=0x6ab070)), (stand, .9, {}), (lampadaire, 1, {})]),
 'tour_celeste': (0xa8a4c0, [(lanterne, 1, {}), (bougies, .8, {}), (tombe, 1, {}), (lanterne, .9, {}), (nuage, .6, {}), (pilier, .7, {})]),
 'volucite': (0x5e6474, [(reverbere, 1.05, {}), (travaux, .95, {}), (poubelle, .9, {}), (reverbere, 1, {}), (travaux, .85, {}), (bobine, .8, {})]),
 'mont_fore': (0x9cc4e0, [(bloc, .9, dict(c=0x8c8890)), (pics, .75, {}), (sapin, 1, dict(neige=True)), (rocher, .9, dict(c=0x807c88)), (stalag, .9, dict(c=0x9ac0e4)), (congere, .8, {})]),
 'tour_dragospire': (0x5e8078, [(torche, 1, {}), (draco, .95, {}), (stele, .95, dict(c=0x82a094)), (ruinemur, .8, dict(c=0x82a094)), (torche, .9, {}), (buisson, .8, dict(c=0x5c9458))]),
}
# ---- arènes : nom -> (couleur, sol, décor, braise du Hardcore)
def a_glace(g, r): col = dalles(g, 64, r, .3); ball(col, g, 256, 256, 104, .55, 5); q = ((x + y) % 128 < 7) & (f(6, .2) > .55); mele(col, q, g[5], .45); fissures(col, r, 6, [(0, 0, g[5]), (0, 1, g[2])], (20, 60)); return col
def or_(c=0xd8b03c): return ramp(c, .8, .5) if not SOMBRE[0] else ramp(mixc(c, 0x301018, .62), .8, .5)
def a_foudre(g, r): j = or_(); col = dalles(g, 64, r, .3); ball(col, j, 256, 256, 104, .5, 3); [mele(col, abs(y - k) < 1.1, j[2], .6) for k in (32, 480)]; return col
def a_feu(g, r): j = or_(0xe88430); col = dalles(g, 64, r, .4); ball(col, j, 256, 256, 104, .45, 3); fissures(col, r, 6, [(0, 1, j[1]), (0, 0, j[3])], (20, 50)); return col
def a_psy(g, r): j = or_(0xc884f0); col = dalles(g, 64, r, .3); [disque(col, j, 256, 256, k, 1.5, 3, .45) for k in (60, 96, 132)]; [disque(col, j, 0, 0, k, 1.5, 3, .3) for k in (36, 64)]; return col
def a_maitre(g, r): j = or_(0xd8a838); col = dalles(g, 64, r, .4); ball(col, j, 256, 256, 104, .6, 3); disque(col, j, 256, 256, 118, 1.2, 3, .5); disque(col, j, 0, 0, 20, 1.5, 3, .4); return col
def eclair(col, j, a, b, k, op=.6): im = Image.new('1', (N, N)); ImageDraw.Draw(im).polygon([(a + k * X, b + k * Y) for X, Y in ((3, -10), (-6, 2), (-1, 2), (-4, 10), (6, -2), (1, -2), (5, -10))], fill=1); m = np.array(im); mele(col, m, j[3], op); mele(col, m & ~np.roll(m, (2, 2), (0, 1)), j[5], op)
def a_orage(g, r): j = or_(); col = planches(g, r, 32, 128, .5); disque(col, j, 256, 256, 110, 2, 3, .55); disque(col, j, 256, 256, 98, 1, 3, .5); eclair(col, j, 256, 256, 7); eclair(col, j, 40, 40, 2.6, .5); eclair(col, j, 470, 470, 2.6, .5); return col
def a_brasier(g, r):
    j = or_(0xe88430); col = briques(g, r, 64, 32); d = np.hypot(x - 256, y - 256); t = np.arctan2(y - 256, x - 256); R_ = 84 + 24 * abs(np.sin(t * 4)); mele(col, abs(d - R_) < 2.4, j[3], .55); disque(col, j, 256, 256, 60, 2, 3, .5); fissures(col, r, 6, [(0, 1, j[1]), (0, 0, j[3])], (20, 50)); return col
def a_aurore(g, r):
    col = zones(g, .38, .62, .1, 4)[0]; cs = T_(0x7ae0d0, 0xb0a0f0, 0x8ac8ff) if not SOMBRE[0] else [g[5]] * 3
    for i, c in enumerate(cs): q = np.sin(y * N2 * 2 + np.sin(x * N2 * (1 + i)) * 1.8 + i * 2.1); mele(col, q > .9, c, .3)
    for R_ in (50, 80, 110): disque(col, g, 256, 256, R_, 1.6, 5, .6)
    p = [(256 + R_ * math.cos(t), 256 + R_ * math.sin(t)) for i in range(6) for t, R_ in ((i * math.pi / 3, 44),)]; [mele(col, np.array(ImageDraw_L(256, 256, X, Y)), g[6], .6) for X, Y in p]; fissures(col, r, 5, [(0, 0, g[5])], (20, 50)); return col
def ImageDraw_L(a, b, c, d, w=3): im = Image.new('1', (N, N)); ImageDraw.Draw(im).line([(a, b), (c, d)], fill=1, width=w); return im
def a_abysses(g, r): col = zones(g, .4, .62, .1, 4)[0]; col = veines(g, 128, 4, .8, (4, 4), col); [disque(col, g, 256, 256, R_, 1.6, 5, .5) for R_ in (56, 84, 112)]; tufts(col, g, r, 200, [4, 5], VG); return col
def a_sanctuaire(g, r): col = dalles(g, 64, r, .5); t = ramp(0x5c9a4c if not SOMBRE[0] else 0x3a3430, .75, .4); m = f(6, .5) * .6 + f(12, .1) * .4 > .57; col[m] = t[3]; tufts(col, t, r, 260, [2, 4], GR); semer(col, T_(0xf0a040, 0xf0e070), r, 60); disque(col, g, 256, 256, 90, 2, 5, .6); disque(col, g, 256, 256, 78, 1.2, 1, .5); return col
def points(col, g, a, b, L, k=9, R_=3): [disque(col, g, a + X * k, b + Y * k, R_ * .55, R_ * .6, 1) for X, Y in L]
def a_golems(g, r):
    col = dalles(g, 64, r, .5); P7 = [(0, 0), (-1, 0), (1, 0), (0, -1), (0, 1), (-2, 0), (2, 0)]; H7 = [(-1, -1), (0, -1), (1, -1), (0, 0), (-1, 1), (0, 1), (1, 1)]; X6 = [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1), (0, -2), (0, 2)]
    [points(col, g, a, b, L) for a, b, L in ((96, 96, P7), (352, 96, H7), (224, 224, X6), (96, 352, H7), (416, 288, P7), (352, 416, X6))]; fissures(col, r, 9, [(0, 0, g[1]), (0, 1, g[4])], (16, 46)); return col
def a_eon(g, r): col, z = zones(g, .36, .64, .2, 4); q = np.sin(y * N2 * 22 + np.sin(x * N2 * 3 + f(4) * 5) * 1.9 + f(4, .5) * 9); mele(col, q > .94, g[5], .5); mele(col, q < -.96, g[2], .6); t = ramp(0x8abc5c if not SOMBRE[0] else 0x4a3c30, .75, .4); m = f(6, .5) > .68; col[m] = t[3]; tufts(col, t, r, 90, [2, 4], GR); semer(col, T_(0xf0a0b8, 0xfff4e0), r, 80); return col
def a_terre(g, r): col, z = zones(g, .4, .6, .4); c = craquelures(N, N, 92, 21, True); col[c < 1.5] = g[1]; col[(c >= 1.5) & (c < 2.6)] = g[4]; j = or_(0xe87a34); disque(col, j, 256, 256, 100, 2.4, 3, .5); [mele(col, np.array(ImageDraw_L(256 + 100 * math.cos(t), 256 + 100 * math.sin(t), 256 + 66 * math.cos(t + .3), 256 + 66 * math.sin(t + .3), 5)), j[3], .5) for t in np.linspace(0, 6.28, 7)[:-1]]; tufts(col, g, r, 260, [2, 4], GV); return col
def a_ciel(g, r): col = briques(g, r, 128, 64); j = or_(0x5cc890); [disque(col, j, 256, 256, R_, 1.8, 3, .55) for R_ in (108, 96)]; d = np.hypot(x - 256, y - 256); t = np.arctan2(y - 256, x - 256); mele(col, (d < 90) & (d > 20) & (np.sin(t * 1 - d * .11) > .93), j[3], .5); q = (f(4, .7) > .6) & (np.sin(y * N2 * 40) > -.2); mele(col, q, g[6], .35); fissures(col, r, 6, [(0, 0, g[1])], (14, 40)); return col
def a_cosmos(g, r): col = zones(g, .4, .6, .1, 4)[0]; m = f(4, .3); n = f(8, .6); cs = T_(0x8a4ac0, 0x3a7ab0, 0xc86a5a) if not SOMBRE[0] else [g[4], g[5], g[4]]; mele(col, (m > .56) & (n > .42), cs[0], .22); mele(col, (m < .4) & (n > .5), cs[1], .22); semer(col, T_(0xf4ecff, 0xffd8b0, 0xb0d8ff), r, 230, [[(0, 0)], [(0, 0)], [(0, 0), (1, 0)], [(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)]]); [disque(col, g, 256, 256, R_, 1.4, 5, .5) for R_ in (70, 112)]; return col
def a_lacs(g, r): 
    col = zones(g, .42, .6, .3)[0]; tufts(col, g, r, 300, [2, 4], GV); flaque(col, r, 7, T_(0x2f6a94, 0x4aa4d0, 0x8ad4f0), (24, 44), .85)
    for a, b, c in ((256, 200, 0xf0d860), (200, 300, 0xf090d0), (312, 300, 0x70b0f8)): disque(col, [T_(c)[0]] * 7, a, b, 22, 2, 3, .6); disque(col, [T_(c)[0]] * 7, a, b, 7, 5, 3, .6)
    return col
def a_nuit(g, r): 
    col = zones(g, .42, .6, .8)[0]; tufts(col, g, r, 420, [2, 4], GR); d1, d2 = np.hypot(x - 256, y - 256), np.hypot(x - 296, y - 236); mele(col, (d1 < 96) & (d2 > 84), or_(0xc8b478)[3], .32); q = np.sin(y * N2 * 5 + np.sin(x * N2 * 3) * 1.6 + f(4) * 6); mele(col, (q > .97), g[5], .6); semer(col, T_(0xf0e0ff), r, 80, [[(0, 0)]]); return col
def a_magma(g, r): 
    col = dalles(g, 64, r, .4); j = or_(0xe8702c); u, v = x % 128, y % 128; m = ((abs(u - 64) < 3) | (abs(v - 64) < 3)) & (f(12, .4) > .42) & (((x // 128) + (y // 128)) % 2 == 0); col[m] = j[2]; col[m & ((abs(u - 64) < 1.4) | (abs(v - 64) < 1.4))] = j[4]; [points(col, g, a, b, [(-1, -1), (1, -1), (-1, 1), (1, 1)], 8) for a, b in ((224, 96), (416, 224), (96, 288), (288, 416))]; return col
def a_colonnes(g, r): col = dalles(g, 64, r, .4); b, p = or_(0x7a90e8), or_(0xe08ad0); d = np.hypot(x - 256, y - 256); mele(col, (abs(d - 104) < 2) & (x < 256), b[3], .6); mele(col, (abs(d - 104) < 2) & (x >= 256), p[3], .6); mele(col, (abs(d - 90) < 1.2) & (x < 256), p[3], .5); mele(col, (abs(d - 90) < 1.2) & (x >= 256), b[3], .5); fissures(col, r, 9, [(0, 0, g[1])], (16, 46)); return col
def a_origine(g, r): 
    j = or_(0xd8a838); col = dalles(g, 64, r, .35); disque(col, j, 256, 256, 104, 3, 3, .6); disque(col, j, 256, 256, 88, 1.4, 3, .5); d = np.hypot(x - 256, y - 256); t = np.arctan2(y - 256, x - 256); mele(col, (d > 30) & (d < 88) & (abs(np.sin(t * 2 + math.pi / 4)) < .05 * 60 / np.maximum(d, 1)), j[3], .55); disque(col, j, 256, 256, 30, 1.6, 3, .55)
    [disque(col, ramp(0x5cc07a if not SOMBRE[0] else 0x502028, .8, .5), 256 + 96 * math.cos(q), 256 + 96 * math.sin(q), 5, 5, 3, .7) for q in (0, math.pi / 2, math.pi, -math.pi / 2)]; disque(col, j, 0, 0, 26, 1.6, 3, .4); return col
def a_justice(g, r): col, z = zones(g); tufts(col, g, r, 640, [2, 4, 4], GR); s = ramp(0xa8b0a8 if not SOMBRE[0] else 0x4c3c40, .5, .4); d = np.hypot(x - 256, y - 256); t = np.arctan2(y - 256, x - 256); m = (d > 92) & (d < 112); col[m] = s[3]; col[m & ((np.floor((t + math.pi) * 14 / math.pi) != np.floor((t + math.pi + .03) * 14 / math.pi)) | (d < 93.4) | (d > 110.6))] = s[1]; semer(col, T_(0xffffff, 0xf8f0a0), r, 80); return col
def a_tempete(g, r): col, z = zones(g, .4, .6, .2, 4); q = np.sin(y * N2 * 10 + np.sin(x * N2 * 2) * 2 + f(4, .3) * 9); mele(col, q > .8, g[5], .5); mele(col, q < -.9, g[1], .5); d = np.hypot(x - 256, y - 256); t = np.arctan2(y - 256, x - 256); mele(col, (d < 110) & (d > 12) & (np.sin(t * 3 + d * .09) > .93), g[5], .6); j = or_(); [eclair(col, j, a, b, 2.2, .5) for a, b in ((60, 90), (440, 130), (90, 430), (430, 420))]; return col
def a_liberte(g, r): col = damier(g, r, 64, 2, 4); u, v = x % 64, y % 64; col[((u == 1) | (v == 1)) & (u > 0) & (v > 0)] = g[5]; j = or_(0xe0603c); im = Image.new('1', (N, N)); d = ImageDraw.Draw(im); [d.polygon(q, fill=1) for q in ([(256, 330), (150, 190), (196, 184)], [(256, 330), (362, 190), (316, 184)])]; mele(col, np.array(im), j[3], .5); disque(col, j, 256, 256, 118, 2.4, 3, .5); return col
def a_ideaux(g, r): b = ramp(0x747a92 if not SOMBRE[0] else 0x2c2430, .7, .4); col = damier(g, r, 64, 3, 3); i, j = (x // 64).astype(int), (y // 64).astype(int); u, v = x % 64, y % 64; m = (i + j) % 2 == 1; col[m] = b[3]; col[((u == 1) | (v == 1)) & (u > 0) & (v > 0) & m] = b[4]; col[((u == 1) | (v == 1)) & (u > 0) & (v > 0) & ~m] = g[5]; q = or_(0x7ac0f8); disque(col, q, 256, 256, 104, 2, 3, .6); d = np.hypot(x - 256, y - 256); yy = (d < 100); k = yy & ((x > 256) ^ (np.hypot(x - 256, y - 206) < 50)) | yy & (np.hypot(x - 256, y - 306) < 50) & (x > 0); mele(col, k & ~(np.hypot(x - 256, y - 206) < 50), b[2], .45); return col
def a_gouffre(g, r): col = zones(g, .4, .6, .2)[0]; c = craquelures(N, N, 120, 8, True); m = c < 1.6; mele(col, m, g[5], .8); m = f(6, .15) > .64; col[m] = g[6] * .6 + g[5] * .4; col[m & ~np.roll(m, -2, 0)] = g[2]; tufts(col, g, r, 240, [4, 5], [[(0, 0)], [(0, 0), (1, 1)]]); disque(col, g, 256, 256, 106, 2, 6, .4); return col
ARENES = {
 'glace': (0x86b8dc, a_glace, [(cube, 1, {}), (congere, .8, {}), (pics, .7, {}), (cristal, .7, dict(c=0x7ac0f8))], 0x4cc8ff), 'foudre': (0x5c5f7c, a_foudre, [(bobine, 1.2, {}), (cable, .9, {}), (pylone, 1, {}), (serveur, .8, dict(l=0xffd84a))], 0xffc83c),
 'feu': (0x7c4438, a_feu, [(torche, 1, dict(c=0x6a4448)), (plaquelave, .8, {}), (rocher, .8, dict(c=0x5c3c3c)), (braisier, .9, {})], 0xff6a1c), 'psy': (0x5c4490, a_psy, [(socle, .9, dict(l=0xe08af8)), (bougies, .8, {}), (cristal, .8, dict(c=0xb87af0)), (socle, .8, dict(l=0x8aa8ff))], 0xd04cff),
 'maitre': (0xc8b894, a_maitre, [(pilier, .9, dict(c=0xf0e0b8, casse=False)), (coupe, 1, {}), (anneau, .8, {})], 0xffa42c),
 'orage': (0x6c6480, a_orage, [(bobine, 1.2, {}), (lanterne, .9, dict(c=0x8a84a4, l=0xffe04a)), (nuage, .7, dict(c=0xb0b4cc)), (rocher, .8, dict(c=0x6a6480))], 0xffc83c), 'brasier': (0x80503c, a_brasier, [(torche, 1, dict(c=0x7a5048)), (cloche, .85, {}), (braisier, 1, {}), (rocher, .8, dict(c=0x6a4840))], 0xff6a1c),
 'aurore': (0x70b0c8, a_aurore, [(pics, .8, dict(c=0x9ae8f0)), (bassin, .8, {}), (cristal, .8, dict(c=0x9a9cf8)), (roseau, .9, dict(c=0x5aa898))], 0x4cd8ff), 'abysses': (0x34587c, a_abysses, [(plume, .9, {}), (bassin, .8, dict(c=0x3a88b8, b=0x48607c)), (corail, .9, {}), (stalag, .9, dict(c=0x48607c))], 0x3ca0ff),
 'sanctuaire': (0x8c9a7c, a_sanctuaire, [(lanterne, 1, dict(c=0x9aa08c)), (chene, .95, {}), (champi, .9, {}), (stele, .85, dict(c=0xa8ac94)), (tronc, .8, {})], 0x9cf02c), 'golems': (0xa4967e, a_golems, [(stele, 1, dict(c=0xb8a68a)), (colcouche, .9, dict(c=0xc4b494)), (cristal, .6, dict(c=0x8ad0f4)), (rocher, .9, dict(c=0x948672))], 0xff8a3c),
 'eon': (0xe0cc94, a_eon, [(palmier, 1, {}), (coquillage, .9, {}), (fleur, 1.5, {}), (buisson, .9, {}), (rocher, .7, dict(c=0xb8a888))], 0xff4c8c), 'terre': (0x9a6444, a_terre, [(plaquelave, .8, {}), (bloc, .8, dict(c=0x8a5c48)), (stalag, .9, dict(c=0x7a4c40)), (oss, .7, {})], 0xff4c1c),
 'ciel': (0x8aa8a0, a_ciel, [(pilier, .8, dict(c=0xb0c8bc)), (nuage, .9, {}), (draco, .9, dict(c=0x5cb080)), (nuage, .7, {})], 0x5cf0a0), 'cosmos': (0x443a68, a_cosmos, [(meteorite, 1, dict(l=0xff8a4a)), (cristal, .8, dict(c=0x4ad0c8)), (meteorite, .8, {}), (cristal, .7, dict(c=0xf08a5a))], 0xb84cff),
 'lacs': (0x5a6884, a_lacs, [(socle, .8, dict(l=0xf4dc60)), (stalag, .9, dict(c=0x56607c)), (socle, .8, dict(l=0xf08ad0)), (cristal, .7, dict(c=0x8ac8f8)), (socle, .8, dict(l=0x6ab0ff))], 0x4cb8ff), 'nuit': (0x443c60, a_nuit, [(lune, .9, {}), (arbre_mort, .95, dict(c=0x5a4a70)), (tombe, .8, {}), (arbre_mort, .8, dict(c=0x5a4a70))], 0xc03cff),
 'magma': (0x5c5662, a_magma, [(plaquelave, .85, {}), (fumerolle, .9, {}), (stele, .9, dict(c=0x7c7480)), (rocher, .9, dict(c=0x58505c))], 0xff5a14), 'colonnes': (0xbcb8d0, a_colonnes, [(pilier, 1, {}), (colcouche, 1, dict(c=0xe4e2ee)), (pilier, .85, {}), (cristal, .6, dict(c=0x8aa0f8)), (cristal, .6, dict(c=0xf09ad8))], 0xff4cb0),
 'origine': (0xdccfae, a_origine, [(pilier, .9, dict(c=0xf4ecd4, casse=False)), (anneau, 1, {}), (socle, .8, dict(c=0xd8c496, l=0xffe08a)), (pilier, .9, dict(c=0xf4ecd4))], 0xffb02c), 'justice': (0x62a058, a_justice, [(epee, 1, {}), (temple_col, 1, {}), (bloc, .7, dict(c=0x98a49c)), (epee, .85, {}), (fleur, 1.2, {})], 0x4cf0c0),
 'tempete': (0x626c94, a_tempete, [(nuage, .9, dict(c=0xc0c8e4)), (bloc, .7, dict(c=0x70789c)), (bobine, 1, {}), (nuage, .7, dict(c=0xc0c8e4))], 0x8a6cff), 'liberte': (0xe4b88a, a_liberte, [(fanion, .95, {}), (phare, .9, {}), (fanion, .8, dict(c=0xe85040)), (palmier, .9, {})], 0xff8a1c),
 'ideaux': (0xa2aabf, a_ideaux, [(pilier, .85, dict(c=0xe0e6f4, casse=False)), (socle, 1, {}), (pilier, .85, dict(c=0x565e7c)), (cristal, .7, dict(c=0x6ab8f8))], 0x4c9cff), 'gouffre': (0x5480a4, a_gouffre, [(pics, .9, {}), (trouglace, .9, {}), (stalag, 1, dict(c=0x7ab4dc)), (congere, .8, {})], 0x4ce0ff),
}
PLATS = (tourbillon, nenuphars, trouglace, bassin, toile, plaquelave, coquillage, congere, dunette, charbon, plume, nuage, fleur, touffe, braisier)
def decor2(n, base, L, nom, nb):
    r = np.random.default_rng(sum(map(ord, n)) * 7 + 3); D = 1024; o = Image.new('RGBA', (D, D)); pts = []
    for i in range(nb):
        f_, k, kw = L[i % len(L)]; im = f_(k, int(r.integers(4)), **kw)
        for _ in range(500):
            px, py = r.uniform(50, D - 50), r.uniform(90, D - 20)
            if all(math.hypot(px - q, py - t) > 122 for q, t in pts): break
        else: continue
        pts.append((px, py)); im = adouci(im, rgb(base), .34 if nom[0] == 'h' and f_.__name__ == '<lambda>' else .2); w = im.width * .44
        if f_ not in PLATS: e = Image.new('RGBA', (int(2 * w) + 2, int(w * .7) + 2)); ImageDraw.Draw(e).ellipse([0, 0, 2 * w, w * .7], fill=(20, 20, 40, 66)); o.alpha_composite(e, (max(0, int(px - w + 2)), int(py - w * .38)))
        o.alpha_composite(im, (int(px - im.width / 2), int(py - im.height)))
    o.save(f'{O}/{nom}.png')
def enfer_sol(col, g, lv, seed, fort=1.):
    c = craquelures(N, N, 102, seed, True); w = np.clip((f(6, .37) - .56 + .02 * fort) * 8, 0, 1.7); m = (w > .35) & (c < w + 1.2); col[m] = g[1] * .7; m = (w > .5) & (c < w); col[m] = lv[1] * .5 + lv[2] * .5; col[c < w - .8] = lv[3]; return col
MORT2 = {chene: lambda k, v: arbre_mort(k, v, c=0x4a3438), tournesol: lambda k, v: arbre_mort(k * .5, v, c=0x4a3438), roseau: lambda k, v: arbre_mort(k * .55, v, c=0x4a3438), algues: lambda k, v: arbre_mort(k * .7, v, c=0x4a3448), champi: lambda k, v: rocher(k * .6, v, c=0x5a4448), boule: lambda k, v: rocher(k * .7, v, c=0x5a4438), ruche: lambda k, v: rocher(k * .6, v, c=0x5a4438), foin: lambda k, v: bloc(k * .6, v, c=0x5a4438)}
def enfer_decor(L, c):
    R_ = []; lac = lambda k_, v: plaquelave(k_ * .9, v, c=c)
    for f_, k, kw in L:
        if f_ in VEG_MORTE and f_ is not fleur: R_.append((lambda k_, v, f_=f_: VEG_MORTE[f_](k_, v), k, {}))
        elif f_ in MORT2: R_.append((lambda k_, v, f_=f_: MORT2[f_](k_, v), k, {}))
        elif f_ in (fleur, touffe, coquillage): R_.append((lambda k_, v: cristal(.55 * min(k_, 1.1), v, c=c), k, {}))
        elif f_ in (bassin, trouglace, nenuphars, tourbillon, plaquelave): R_.append((lac, k, {}))
        elif f_ in (congere, nuage): R_.append((lambda k_, v: bloc(.75 * k_, v, c=0x54444c), k, {}))
        else: R_.append((lambda k_, v, f_=f_, kw=kw: assombrir(c)(f_(k_, v, **kw)), k, {}))
    return R_
def go(a):
    n, hc = a; ar = n in ARENES; r = np.random.default_rng(sum(map(ord, n))); SOMBRE[0] = hc; nom = f'arene_{n}' if ar else n; h = 'h' if hc else ''
    if ar: base, fn, L, c = ARENES[n]
    else: (base, L), fn, c = MONDES[n], globals()['s_' + n], ENFER[n]['c']
    if hc: g0 = ENFER[n]['g'] if not ar else mixc(mixc(base, 0x140810, .62), c, .06); q = np.array(rgb(g0)) * .86 + np.array(rgb(base)) * .1; g = ramp(int(q[0]) << 16 | int(q[1]) << 8 | int(q[2]), .9, .42)
    else: g = ramp(base, .8, .4)
    if n in ('iles_tourbillon', 'lac_verite') and not hc: d = np.array(rgb(base), float); g = np.clip(np.array([d * .62, d * .82, d * .93, d, d * .9 + 24, d * .72 + 66, d * .4 + 150]), 0, 255)
    col = fn(g, r)
    if hc: col = enfer_sol(col, g, braise(c), 3 + len(n))
    if not ar or n not in KANTO_A or hc: Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(f'{O}/{h}ground_{nom}.png')
    decor2(n, hexc(g[3]), enfer_decor(L, c) if hc else L, f'{h}decor_{nom}', 28 if not ar else 20); return nom, h
KANTO_A = ('glace', 'foudre', 'feu', 'psy', 'maitre')  # sols normaux déjà faits par terrains.py
def vue(nom, w=480, h=270, ox=200, oy=200):
    g = Image.open(f'{O}/{"ground_".join(nom)}.png').convert('RGB'); t = Image.new('RGB', (1024, 1024)); [t.paste(g, (u, v)) for u in (0, 512) for v in (0, 512)]; d = Image.open(f'{O}/{"decor_".join(nom)}.png'); t.paste(d, (0, 0), d); return t.crop((ox, oy, ox + w, oy + h))
def cadre(n):
    """cadrage de l'aperçu : le plus d'éléments entiers dans la moitié haute (le nom de la carte cache le bas)"""
    a = np.array(Image.open(f'{O}/decor_{n}.png'))[..., 3] > 200; I = np.pad(a.astype(np.int64).cumsum(0).cumsum(1), ((1, 0), (1, 0))); q = lambda u, v, w, h: I[v + h, u + w] - I[v, u + w] - I[v + h, u] + I[v, u]
    return max(((u, v) for u in range(0, 1024 - 392, 8) for v in range(0, 1024 - 92, 4)), key=lambda p: min(q(p[0] + 4, p[1] + 2, 200, 54), 1500) + min(q(p[0] + 204, p[1] + 2, 184, 54), 1500) - 9 * (q(p[0], p[1], 392, 2) + q(p[0], p[1], 2, 60) + q(p[0] + 390, p[1], 2, 60)) - 5 * q(p[0], p[1] + 58, 392, 6))
if __name__ == '__main__':
    from multiprocessing import Pool
    V = [v for v in sys.argv[2:] if v != 'apercus'] or list(MONDES) + list(ARENES)
    if 'apercus' not in sys.argv:
      with Pool(4) as p: p.map(go, [(n, h) for n in V for h in (False, True)], 2)
    for n in V:
        if n in MONDES: vue(('', n), 392, 92, *cadre(n)).save(f'{O}/apercu_{n}.png')
