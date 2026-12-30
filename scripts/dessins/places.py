from worlds import *; import props
O = sys.argv[1]; os.makedirs(O, exist_ok=True); K = .5
# ---- îles de la carte de région (192×152, centre 96,92)
def blob(seed, rx=86, ry=50, cy=86):
    def f(x, y): t = np.arctan2((y - cy) / ry, (x - 96) / rx); r = np.hypot((x - 96) / rx, (y - cy) / ry); return 1 - r + (nz(6, np.cos(t) * .17 + seed * .3, np.sin(t) * .17 + seed * .7) - .5) * .3
    return f
def few(L):
    def f(x, y): return np.max([1 - np.hypot((x - a) / rx, (y - b) / ry) + (nz(8, x / 60 + a, y / 60) - .5) * .22 for a, b, rx, ry in L], 0)
    return f
def isle(name, seed, mask, ground, deco, **c):
    w = World(192, 152, seed, mask, ground, k=K, **c); deco(w); im = np.array(w.render(9)); b = (max(2, round(5 * K)) if c.get('bank', 'sable') == 'sable' else max(3, round(9 * K))) + 3
    keep = w.out < 7.5 * K + 2
    for j in range(1, b): keep[j:] |= w.land[:-j]
    ref = World(192, 152, seed, mask, ground, k=K, **c)
    top = np.zeros((152, 192), bool)
    for yb, xb, i, sh, L in w.items:
        a = np.array(i)[..., 3] > 0; x0, y0 = int(xb - i.width / 2), int(yb - i.height - L * max(3, round(9 * K)) + 1)
        yy, xx = np.nonzero(a); yy = yy + y0; xx = xx + x0; ok = (yy >= 0) & (yy < 152) & (xx >= 0) & (xx < 192); top[yy[ok], xx[ok]] = True
    im[~(keep | top), 3] = 0; ring = (w.out > 7.5 * K + 2) & (w.out < 9.5 * K + 3) & ~keep & ~top & (w.n(8, 60, .3) > .4); im[ring] = (*[int(v) for v in w.sea[4]], 255)
    Image.fromarray(im).save(f'{O}/isl_{name}.png')
def mini(w, pts, r=3.2): w.road(pts, r); w.path0 = w.path.copy()
def d_prairie(w):
    mini(w, [(34, 96), (70, 104), (96, 92), (128, 88), (156, 98)]); w.put(maison(.8, 1), 62, 92); w.put(labo(.78), 122, 74); [w.put(arbre(.62, i), x, y) for i, (x, y) in enumerate(((28, 78), (42, 66), (58, 58), (80, 62), (88, 74), (160, 80), (150, 66), (34, 112), (76, 122), (116, 112), (140, 112), (164, 92), (98, 54), (134, 48)))]
    w.scatter([lambda v: fleur(.8, v)], 16, 12); w.scatter([lambda v: buisson(.6, v)], 5, 26)
def d_ocean(w): w.put(phare(.86), 100, 78); w.put(montagne(56, 34, c=0x9ac4e8, seed=3), 152, 76, r=20); [w.put(palmier(.62, i), x, y, block=False) for i, (x, y) in enumerate(((82, 84), (118, 88), (34, 106), (46, 112), (146, 116), (158, 110), (40, 56)))]; w.put(voilier(.7), 130, 44, sh=0); w.put(voilier(.6), 74, 128, sh=0); w.put(rocher(.5, c=0xb0a890), 108, 94)
def d_desert(w):
    mini(w, [(44, 110), (76, 106), (96, 88), (130, 96), (158, 90)]); w.put(cabane(.86), 98, 76); [w.put(cloture(.8), x, 80, sh=0) for x in (64, 132)]; [w.put(cactus(.7, i), x, y) for i, (x, y) in enumerate(((38, 88), (148, 74), (54, 64), (160, 108), (112, 118)))]; w.put(tente(.7), 146, 118)
    w.scatter([lambda v: rocher(.55, v, c=0xb88a5c)], 9, 24); w.scatter([lambda v: buisson(.55, v, c=0xa8a24c)], 5, 24)
def d_centrale(w):
    mini(w, [(38, 104), (80, 110), (100, 94), (150, 104)]); w.put(centrale_b(.86), 100, 80); [w.put(pylone(.7), x, y) for x, y in ((36, 84), (54, 62), (148, 62), (162, 88))]; [w.put(bobine(.62), x, y) for x, y in ((60, 92), (142, 86), (68, 122), (122, 120))]; w.scatter([lambda v: rocher(.4, v, c=0x707a94), lambda v: buisson(.5, v, c=0x6a9a5a)], 8, 22)
def d_roche(w):
    w.put(montagne(116, 76, seed=4), 98, 96, r=50); w.put(montagne(56, 32, seed=9), 46, 104, r=22); [w.put(sapin(.55, i, c=0x4a7a68), x, y) for i, (x, y) in enumerate(((158, 96), (166, 86), (150, 108), (30, 86), (116, 116), (74, 122)))]; [w.put(cristal(.55, i, c=0xb490ea), x, y) for i, (x, y) in enumerate(((138, 114), (62, 118), (160, 74)))]; w.scatter([lambda v: rocher(.5, v)], 9, 20)
def d_volcan(w): w.put(volcan(120, 78), 100, 96, r=52); w.put(maison(.66, 0, toitc=0x8a4a3a), 38, 106); [w.put(arbre_mort(.6, i, c=0x4a3438), x, y) for i, (x, y) in enumerate(((30, 80), (166, 92), (158, 74), (70, 122)))]; w.scatter([lambda v: rocher(.55, v, c=0x5a4048)], 12, 19); w.scatter([lambda v: cristal(.4, v, c=0xf0702c)], 4, 40)
def d_tour(w):
    w.put(tour_l(.8), 96, 100, r=28); [w.put(tombe(.56), x, y) for x, y in ((136, 92), (148, 92), (160, 92), (142, 106), (154, 106), (50, 108), (62, 108))]; [w.put(sapin(.62, i, c=0x4a3f7c), x, y) for i, (x, y) in enumerate(((28, 90), (38, 76), (52, 66), (40, 98), (136, 64), (150, 72), (164, 78), (68, 60), (72, 122)))]; w.put(lampadaire(.6), 78, 108); w.put(lampadaire(.6), 114, 108); w.scatter([lambda v: arbre_mort(.5, v)], 4, 30)
def d_antre(w):
    mini(w, [(70, 118), (96, 108), (98, 90), (100, 80)]); w.put(montagne(120, 70, c=0x9a8a70, neige=False, seed=5), 98, 76, r=44); w.put(porte_v(.86), 98, 88, r=30); [w.put(temple_col(.6, i), x, y) for i, (x, y) in enumerate(((56, 104), (138, 104), (44, 88), (152, 88)))]; [w.put(arbre(.5, i, c=0x7a9a44), x, y) for i, (x, y) in enumerate(((28, 84), (166, 92), (36, 108), (160, 74)))]; w.scatter([lambda v: rocher(.5, v, c=0x8c7c64)], 9, 20)
def isles_():
    isle('prairie', 3, blob(3), 0x62b84a, d_prairie, tex='herbe', mares=[(94, 118, 13, 6, 'eau')] if 0 else []); isle('ocean', 5, few([(100, 84, 32, 20), (40, 112, 24, 14), (152, 116, 24, 14), (152, 72, 28, 14), (40, 58, 18, 11)]), 0x7cc858, d_ocean, tex='herbe', sand=0xf4dc9a)
    isle('desert', 8, blob(8), 0xe8bc68, d_desert, tex='dune', sand=0xf6e0a4, road=0xb98a50, gs=(1, .55), mares=[(66, 116, 13, 6, 'eau')]); isle('centrale', 11, blob(11), 0x8a93a8, d_centrale, tex='roche', bank='falaise', cliff=0x5c647c, road=0xc8ccd8, gs=(1, .55), tiles=16)
    isle('roche', 14, blob(14), 0xa9a3a4, d_roche, tex='roche', bank='falaise', cliff=0x6e6878, gs=(1, .6)); isle('volcan', 17, blob(17), 0x6e4c48, d_volcan, tex='roche', bank='falaise', cliff=0x4a2c30, gs=(1, .62), mares=[(136, 116, 15, 6, 'lave'), (66, 114, 9, 4, 'lave')])
    isle('tour', 20, blob(20), 0x7c6aa6, d_tour, tex='herbe', bank='falaise', cliff=0x4a3a6c, gs=(1, .6)); isle('antre', 23, blob(23), 0xa8946c, d_antre, tex='roche', bank='falaise', cliff=0x6c5a48, road=0xe0d0a4, gs=(1, .6))
# ---- mer de la carte
def mer():
    h, w = 440, 912; y, x = np.mgrid[0:h, 0:w].astype(float); n = nz(4, x / 420, y / 420) * .7 + nz(8, x / 300, y / 300) * .3; o = SEA[np.where(n < .4, 1, 2)].copy(); g = np.random.default_rng(4)
    for px, py in ((126, 342), (346, 342), (566, 342), (786, 342), (786, 192), (566, 192), (346, 192), (126, 192)):
        d = np.hypot((x - px) / 112, (y - py + 6) / 68) + (nz(8, x / 160, y / 160) - .5) * .22; o[(d < 1)] = SEA[3]; o[(d < 1) & (d > .975)] = SEA[4]
    for _ in range(190):
        a, b = int(g.integers(6, w - 12)), int(g.integers(4, h - 4)); L = int(g.integers(3, 7)); o[b, a:a + L] = SEA[4]; o[b + 1, a - 2:a] = SEA[4]; o[b + 1, a + L:a + L + 2] = SEA[4]
    Image.fromarray(o.astype(np.uint8)).save(f'{O}/mer.png')
# ---- île volante de la Ligue (184×148, ancre 92,84)
@prop(124, 104)
def palais(a, g, v):
    W_, R_, G_ = 0xeef0fa, 0x7a52c8, 0xf4bc34
    cyl = lambda cx, r: .42 + .5 * np.clip(1 - abs(a.X - cx + r * .4) / (r * 1.5), 0, 1)
    for cx, y0, r in ((34, 30, 8), (90, 30, 8)): a.add(a.R(cx - r, y0, 2 * r, 60), W_, v=cyl(cx, r)); a.add(a.P((cx - r - 3, y0 + 2), (cx, y0 - 20), (cx + r + 3, y0 + 2)), R_, v=.76); a.mod(a.P((cx + 1, y0 + 2), (cx, y0 - 20), (cx + r + 3, y0 + 2)), -.26); a.add(a.R(cx - 2, y0 + 10, 4, 9, 2), 0x4a3a7a, v=.4)
    a.add(a.R(28, 48, 68, 46), W_, v=.8); a.mod(a.R(28, 48, 68, 4), -.3); a.add(a.P((22, 50), (62, 22), (102, 50)), R_, v=.74); a.mod(a.P((62, 50), (62, 22), (102, 50)), -.2); a.add(a.P((34, 49), (62, 29), (90, 49)), W_, v=.7); a.add(a.R(21, 48, 82, 4, 1), G_, 2)
    a.add(a.E(62, 41, 7), 0xffffff, 4, amb=.5); a.add(a.E(62, 41, 7) & (a.Y < 40.2), 0xe8343c, 4, sep=False); a.add(a.R(55, 40, 14, 1.8), 0x2a2438, v=.3); a.add(a.E(62, 41, 2.4), 0xffffff, v=.95)
    for x in (31, 41, 77, 87): a.add(a.R(x, 54, 6, 38), W_, v=cyl(x + 3, 3.4)); a.add(a.R(x - 1, 52, 8, 3, 1), G_, 1.4); a.add(a.R(x - 1, 90, 8, 3, 1), G_, 1.4)
    a.add(a.R(52, 58, 20, 36, 9), G_, 2.4); a.add(a.R(54.4, 60.6, 15.2, 34, 7), 0x3a2460, v=.28); a.add(a.R(57, 66, 10, 28, 5), 0xffd884, v=.72, sep=False)
    for cx, r in ((12, 10), (112, 10)):
        a.add(a.R(cx - r, 42, 2 * r, 54), W_, v=cyl(cx, r)); a.add(a.R(cx - r - 1.4, 40, 2 * r + 2.8, 5, 1), G_, 2); a.add(a.P((cx - r - 2, 41), (cx, 10), (cx + r + 2, 41)), R_, v=.78); a.mod(a.P((cx + 1, 41), (cx, 10), (cx + r + 2, 41)), -.26); a.add(a.R(cx - .8, 2, 1.8, 10), 0x8a6a3a, 1); a.add(a.P((cx + 1, 2), (cx + 10, 5), (cx + 1, 8)), 0xe8343c, v=.7)
        for y in (54, 72): a.add(a.R(cx - 2.6, y, 5.2, 9, 2.4), 0xffd884, v=.72)
    for i, y in enumerate((94, 97.4, 100.8)): a.add(a.R(46 - 3 * i, y, 32 + 6 * i, 3.2), 0xd8d6e8, v=.8 - .06 * i)
    a.add(a.R(57, 94, 10, 10), 0xd83a42, v=.66)
@prop(34, 18)
def nuage(a, g, v): foliage(a, [(8, 11, 6), (26, 11, 6), (17, 8, 7.6)], 0xe4eefc)
def ligue():
    W_, H_ = 184, 148; y, x = np.mgrid[0:H_, 0:W_].astype(float); o = Image.new('RGBA', (W_, H_)); a = np.zeros((H_, W_, 4), np.uint8); cy = 90; rx = 78; ry = 19 + (nz(8, x / 90, .3) - .5) * 3
    top = np.hypot((x - 92) / rx, (y - cy) / ry) < 1; prof = lambda dx: 46 * np.clip(1 - np.abs(dx) ** 1.5, 0, 1) + (nz(12, x / 70, .7) - .5) * 14
    u = (x - 92) / rx; edge = cy + ry * np.sqrt(np.clip(1 - u ** 2, 0, 1)); d = y - edge; rock = (np.abs(u) < 1) & (d >= 0) & (d < np.maximum(prof(u), 3)); R_ = ramp(0x8a6a58); t = .5 - u * .34 + (nz(12, x / 60, y / 260) - .5) * .8 - d / 170
    a[rock, :3] = R_[1 + np.digitize(t[rock], [.2, .38, .56, .74])]; a[rock, 3] = 255; g = ramp(0x62b84a, 1, .8); gi = np.where(nz(8, x / 90, y / 60) > .56, 4, 3); a[top, :3] = g[gi][top]; a[top, 3] = 255; e = (np.abs(u) < 1) & (d >= -1) & (d < 3 + 2 * (nz(12, x / 60, .1) > .5)); a[e, :3] = g[2]; a[e, 3] = 255; e = (np.abs(u) < 1) & (d >= -2) & (d < -.6); a[e, :3] = g[5]; a[e, 3] = 255
    op = a[..., 3] > 0; q = nd.binary_dilation(op) & ~op; a[q] = (34, 24, 44, 255); o = Image.fromarray(a)
    def P_(i, px, py): o.paste(i, (int(px - i.width / 2), int(py - i.height)), i)
    p = palais(.86); arr = np.array(o); m = np.hypot((x - 96) / 56, (y - 92) / 9) < 1; arr[m & top, :3] = (arr[m & top, :3] * np.array([.7, .74, .84])).astype(np.uint8); o = Image.fromarray(arr); o = o.convert('RGBA')
    for q, (px, py) in enumerate(((24, 86), (160, 86))): i = arbre(.6, q); o.paste(i, (int(px - i.width / 2), py - i.height), i)
    o.paste(p, (92 - p.width // 2, 96 - p.height), p)
    for q, (px, py) in enumerate(((32, 96), (44, 101), (140, 101), (152, 96))): i = buisson(.6, q); o.paste(i, (int(px - i.width / 2), py - i.height), i)
    r = ramp(0xe8d8b8); 
    for yy in range(96, 109): o.paste(tuple(int(v) for v in r[4 if yy % 4 else 2]) + (255,), (87 - (yy - 96) // 4, yy, 98 + (yy - 96) // 4, yy + 1))
    for k, px, py in ((1, 26, 122), (.8, 48, 134), (1.1, 158, 124), (.8, 138, 138), (.7, 8, 112), (.7, 176, 110)): i = nuage(k); o.paste(i, (max(0, min(W_ - i.width, int(px - i.width / 2))), py - i.height // 2), i)
    o.save(f'{O}/isl_ligue.png')
# ---- arènes (88×76, pied 44,70) et bornes d'étape
@prop(88, 76)
def arene(a, g, v, c=0x4aa83e, m=0xf0e8d4, orn='feuille'):
    cyl = lambda cx, r: .42 + .5 * np.clip(1 - abs(a.X - cx + r * .4) / (r * 1.5), 0, 1)
    a.add(a.R(10, 34, 68, 38), m, v=.76); a.mod((a.X > 62) & a.on(-1), -.13); a.mod(a.R(10, 34, 68, 5), -.28)
    a.add(a.S((4, 38), (10, 24), (26, 14), (44, 11), (62, 14), (78, 24), (84, 38), (44, 40)), c, 13, amb=.32); a.add(a.R(3, 35, 82, 5, 2), 0xf4bc34, 2.4)
    for x in (12, 24, 58, 70): a.add(a.R(x, 41, 6.4, 28), 0xffffff, v=cyl(x + 3.2, 3.6)); a.add(a.R(x - 1, 67, 8.4, 4, 1), 0xc8c4d4, 1.6)
    a.add(a.R(33, 42, 22, 29, 3), 0x4a4460, 3); a.add(a.R(35.6, 45, 16.8, 26, 2), 0x9ae0ff, v=.62); a.mod(a.R(43.6, 45, .9, 26), -.4); a.mod(a.P((37, 60), (47, 45), (51, 45), (37, 66)), .24)
    a.add(a.E(44, 24, 11), 0xf4bc34, 3); a.add(a.E(44, 24, 8.8), 0xffffff, 5, amb=.5); a.add(a.E(44, 24, 8.8) & (a.Y < 23), c, 5, sep=False); a.add(a.R(35.2, 22.8, 17.6, 2.4), 0x2a2438, v=.3); a.add(a.E(44, 24, 3.4), 0x2a2438, v=.3); a.add(a.E(44, 24, 2.2), 0xffffff, v=.96, sep=False)
    for x in (9, 79): a.add(a.R(x - .9, 4, 2, 24), 0x8a6a3a, 1); s = 1 if x < 40 else -1; a.add(a.P((x + s, 4), (x + s * 13, 8), (x + s, 13)), c, v=.72)
    a.add(a.R(6, 70, 76, 5, 1.5), 0x9a94a8, 2)
@prop(30, 30)
def borne(a, g, v, c=0xe53935, r=8, special=False):
    """case d'étape : carré net, liseré clair, petit reflet ; pas de numéro"""
    q = r + 1; a.add(a.R(15 - q - 2, 15 - q - 1, 2 * q + 4, 2 * q + 5, 2), 0x3a3448, v=.4); a.add(a.R(15 - q - 1, 15 - q - 2, 2 * q + 2, 2 * q + 2, 2), 0xf4ecdc, v=.85); a.mod(a.R(15 - q - 1, 15 + q - 2, 2 * q + 2, 2), -.3)
    a.add(a.R(15 - r + 1, 15 - r, 2 * r - 2, 2 * r - 2, 1), c, v=.72); a.mod(a.R(15 - r + 1, 15 - r, 2 * r - 2, 3), .2); a.mod(a.R(15 - r + 1, 15 + r - 5, 2 * r - 2, 3), -.2)
    if special: a.add(a.R(13.6, 15 - r + 3, 2.8, 6.4, 1), 0xffffff, v=.95); a.add(a.R(13.6, 15 + r - 6, 2.8, 2.8, 1), 0xffffff, v=.95)
def reste():
    for n, c, m in (('prairie', 0x4aa83e, 0xf0e8d4), ('ocean', 0x2f8ad8, 0xf0f4fa), ('desert', 0xd8903a, 0xf4e4bc), ('centrale', 0xf0c030, 0xd4d8e4), ('roche', 0x8a7f96, 0xdcd4cc), ('volcan', 0xe0482a, 0xe4ccbc), ('tour', 0x8a52c0, 0xdcd4ec), ('antre', 0x5a78a8, 0xe4dcc4)): arene(1., c=c, m=m).save(f'{O}/gym_{n}.png')
    for r in (8, 10, 11):
        for s, c in (('cleared', 0xe53935), ('open', 0xffffff), ('locked', 0x7a7e90), ('special', 0xff8a1a)): borne(1., c=c, r=r, special=s == 'special').save(f'{O}/borne_{r}_{s}.png')
isles_(); mer(); ligue(); reste()
b = Image.open(f'{O}/mer.png').convert('RGBA'); P_ = ((126, 342), (346, 342), (566, 342), (786, 342), (786, 192), (566, 192), (346, 192), (126, 192))
for n, (x, y) in zip(('prairie', 'ocean', 'desert', 'centrale', 'roche', 'volcan', 'tour', 'antre'), P_): i = Image.open(f'{O}/isl_{n}.png'); b.alpha_composite(i, (x - 96, y - 92))
i = Image.open(f'{O}/isl_ligue.png'); b.alpha_composite(i, (456 - 92, 78 - 84 + 6)); 
for q, n in enumerate(('prairie', 'volcan', 'tour')): b.alpha_composite(Image.open(f'{O}/gym_{n}.png'), (20 + q * 92, 6))
for q, n in enumerate(('cleared', 'open', 'locked', 'special')): b.alpha_composite(Image.open(f'{O}/borne_10_{n}.png'), (600 + q * 32, 20))
b.convert('RGB').resize((1824, 880), 0).save(f'{O}/_apercu.png')
