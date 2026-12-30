import sys; src = open(sys.path[0] + '/places.py').read(); i = src.index('# ---- île volante'); j = src.index('isles_(); mer()')
from iles import *; import iles; from worlds import World
O = sys.argv[1]; os.makedirs(O, exist_ok=True); exec(src[i:j].replace('o.paste(p, (92 - p.width // 2, 96 - p.height), p)', 'o.paste(p, (92 - p.width // 2, 96 - p.height), p)').replace('46 * np.clip(1 - np.abs(dx) ** 1.5, 0, 1)', '34 * np.clip(1 - np.abs(dx) ** 1.35, 0, 1)').replace('* 14', '* 9'))
MIN = {  # monuments de chaque miniature (monts : rayon, hauteur), végétation (densité ×)
 'prairie': dict(monts=[], bat=[B(labo, 1.25), B(maison, 1.2, 1), B(maison, 1.2, 0)], lacs=[(26, 12, 'eau')], nb=1), 'ocean': dict(bat=[B(phare, 1.3), B(maison, 1.15, 1)], ponts=1), 'desert': dict(bat=[B(cabane, 1.35), B(tente, 1.1)], monts=[(50, 40, 'brun')], lacs=[(28, 12, 'eau')], nb=1),
 'centrale': dict(bat=[B(centrale_b, 1.35), B(pylone, 1.1), B(pylone, 1.1), B(pylone, 1.1)], nb=1), 'roche': dict(monts=[(96, 118, 'neige'), (62, 66, 'neige')], nb=1), 'volcan': dict(monts=[(104, 104, 'volcan')], bat=[B(maison, 1.1, 0, toitc=0x8a4a3a)], lacs=[(30, 13, 'lave')], nb=1),
 'tour': dict(bat=[B(tour_l, 1.22), B(maison, 1.1, 0, toitc=0x5a4490, mur=0xd8d0e4)], nb=1), 'antre': dict(bat=[B(porte_v, 1.35)], monts=[(80, 74, 'brun'), (60, 50, 'brun')], nb=1) }
def mini(t, m, s, f, hc=False):
    k = .52; best = None
    for z in range(24):
        T_ = enfer(t) if hc else TH[t]; Mi = {q: (v if q != 'lacs' or not hc else [(a, b, 'lave') for a, b, _ in v]) for q, v in MIN[t].items()}; th = {**T_, **Mi, 'coast': 7 if TH[t].get('coast', 4) > 5 else 4}; w = Ile(m, th, s + 100 * z, bool(f), 192, 152, .31, k, True); nl = 0
        if t in ('tour', 'antre', 'desert', 'centrale', 'prairie'): [w.build(q(k)) for q in th['bat'][:1]]; th = {**th, 'bat': th['bat'][1:]}
        monter(w, th, k); n = sum((b[2] - b[0]) * (b[3] - b[1]) for b in w.rects) + 900 * len(w.rects)
        if best is None or n > best[0]: best = (n, w)
    w = best[1]; a = np.array(w.paint()); a[~(w.keep | w.foam), 3] = 0; Image.fromarray(a).save(f'{O}/{"h" if hc else ""}isl_{t}.png'); return w
def mer(shapes, S_=SEA, nom='mer'):
    h, w = 440, 912; y, x = np.mgrid[0:h, 0:w].astype(float); n = nz(4, x / 900, y / 900) * .7 + nz(8, x / 900, y / 900) * .3; o = S_[np.where(n < .4, 1, 2)].copy(); g = np.random.default_rng(4); d = np.full((h, w), 1e3)
    for (px, py), W_ in zip(PP, shapes): X, Y = px - 96, py - 92; a = np.full((h, w), 1e3); x0, y0 = max(X, 0), max(Y, 0); q = W_.out[y0 - Y:min(152, h - Y), x0 - X:min(192, w - X)]; a[y0:y0 + q.shape[0], x0:x0 + q.shape[1]] = q; d = np.minimum(d, a)
    land = d <= 0; d = nd.distance_transform_edt(~land) + (nz(8, x / 500, y / 500) - .5) * 14; o[d < 17] = S_[3]; o[(d >= 17) & (d < 17.8)] = S_[4]
    for _ in range(190):
        a, b = int(g.integers(6, w - 12)), int(g.integers(4, h - 4))
        if d[b, a] > 22: L = int(g.integers(3, 7)); o[b, a:a + L] = S_[4]; o[b + 1, a - 2:a] = S_[4]; o[b + 1, a + L:a + L + 2] = S_[4]
    Image.fromarray(o.astype(np.uint8)).save(f'{O}/{nom}.png')
PP = ((126, 342), (346, 342), (566, 342), (786, 342), (786, 192), (566, 192), (346, 192), (126, 192))
W_ = [mini(*q) for q in KANTO]; mer(W_); ligue(); reste(); Wh = [mini(*q, hc=True) for q in KANTO]; mer(Wh, mersombre(0xe8482c), 'hmer')
l = Image.open(f'{O}/isl_ligue.png'); assombrir(0xff7a24)(l).save(f'{O}/hisl_ligue.png')
o = Image.new('RGB', (912, 880))
for q, h in enumerate(('', 'h')):
    b = Image.open(f'{O}/{h}mer.png').convert('RGBA')
    for (n, *_), (x, y) in zip(KANTO, PP): b.alpha_composite(Image.open(f'{O}/{h}isl_{n}.png'), (x - 96, y - 92))
    b.alpha_composite(Image.open(f'{O}/{h}isl_ligue.png'), (456 - 92, 0)); o.paste(b.convert('RGB'), (0, 440 * q))
o.resize((1824, 1760), 0).save(f'{O}/_apercu.png')
