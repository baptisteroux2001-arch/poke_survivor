"""Un bâtiment de Ligue par région (île volante 184×148, ancre 92,84) + toit de la tour assorti."""
import sys, os
src = open(os.path.dirname(os.path.abspath(__file__)) + '/places.py').read(); O = sys.argv[1]; exec(compile(src[:src.index('isles_(); mer(); ligue()')], 'places', 'exec'))
from iles import assombrir
O = sys.argv[1]; WH, OR = 0xeef0fa, 0xf4bc34
def cyl(a, cx, r): return .42 + .5 * np.clip(1 - abs(a.X - cx + r * .4) / (r * 1.5), 0, 1)
def blason(a, x, y, r, c=0xe8343c): a.add(a.E(x, y, r), 0xffffff, 4, amb=.5); a.add(a.E(x, y, r) & (a.Y < y - .8), c, 4, sep=False); a.add(a.R(x - r, y - 1, 2 * r, 1.8), 0x2a2438, v=.3); a.add(a.E(x, y, r * .34), 0xffffff, v=.95)
def fanion(a, x, y, c, s=1): a.add(a.R(x - .9, y, 1.8, 11), 0x8a6a3a, 1); a.add(a.P((x + s, y), (x + 10 * s, y + 3), (x + s, y + 6)), c, v=.72)
def auvent(a, cx, y, w, h, c):  # toit de pagode aux bords relevés
    m = a.P(*spline([(cx - w - 5, y - 3), (cx - w * .72, y - h * .22), (cx - w * .42, y - h), (cx + w * .42, y - h), (cx + w * .72, y - h * .22), (cx + w + 5, y - 3), (cx + w, y + 3), (cx, y + 1), (cx - w, y + 3)])); a.add(m, c, 5, amb=.44); [a.mod(m & (abs(a.X - cx - (a.Y - y + h) * q * .14 - q * w * .1) < .6), -.2) for q in range(-6, 7)]; a.add(a.L([(cx - w - 5, y - 2.4), (cx - w, y + 2.4), (cx, y + 1), (cx + w, y + 2.4), (cx + w + 5, y - 2.4)], 2), OR, 1)
@prop(124, 104)
def johto(a, g, v):
    R_ = 0xd8482e; a.add(a.P((26, 96), (34, 76), (90, 76), (98, 96)), 0x8a8494, v=.6); [a.mod(a.R(24, y, 76, 1), -.2) for y in (82, 88)]; [a.mod(a.R(x, y, 1, 6), -.2) for y, o_ in ((76, 0), (82, 6), (88, 0)) for x in range(30 + o_, 98, 12)]
    for y, w in ((66, 27), (46, 20), (27, 13)):
        a.add(a.R(62 - w, y - 4, 2 * w, 16), WH, v=.82); a.mod(a.R(62 - w, y - 4, 2 * w, 5), -.24); [a.add(a.R(x - 1, y - 4, 2, 16), 0x7a4028, v=.55, sep=False) for x in np.linspace(62 - w + 1, 62 + w - 1, 4 if w < 25 else 6)]
        [a.add(a.R(x - 2.4, y + 3, 4.8, 5), 0xffd884, v=.76) for x in ((62 - w * .55), (62 + w * .55))]
    auvent(a, 62, 62, 34, 11, R_); auvent(a, 62, 42, 27, 11, R_); auvent(a, 62, 24, 20, 13, R_); a.add(a.R(61, 1, 2, 12), OR, 1); a.add(a.E(62, 4, 2.6), OR, 2)
    a.add(a.R(53, 64, 18, 32, 2), 0x7a2c20, 2); a.add(a.R(55.4, 67, 13.2, 29), 0x3a1a20, v=.25); a.add(a.R(57.4, 72, 9.2, 24), 0xffd884, v=.74, sep=False); blason(a, 62, 53, 5)
    for x in (45, 79): a.add(a.R(x - 1.6, 80, 3.2, 20), 0xe8402c, 1.6)
    a.add(a.S((38, 77), (62, 80), (86, 77), (85, 81), (62, 84), (39, 81)), 0x3a2430, 1.6); a.add(a.R(43, 85, 38, 2.6), 0xe8402c, 1.4)
@prop(124, 104)
def hoenn(a, g, v):
    J = 0x2fb48a
    def dome(cx, y, r, h): a.add(a.E(cx, y, r, h) & (a.Y < y), J, r * .8, amb=.4, spec=.3); [a.mod(a.L([(cx + q * r * .25, y - h), (cx + q * r * .62, y)], 1), -.16) for q in (-1, 0, 1)]; a.add(a.R(cx - r - 1.6, y - 1.4, 2 * r + 3.2, 4, 1.4), OR, 1.8); a.add(a.R(cx - .9, y - h - 8, 1.8, 9), OR, 1); a.add(a.E(cx, y - h - 8, 2.2), 0x8af0e0, 2)
    for cx in (22, 102): a.add(a.R(cx - 12, 58, 24, 38), WH, v=cyl(a, cx, 12)); [a.add(a.R(cx + q - 2.2, 68, 4.4, 12, 2.2), 0x4ab8e8, v=.66) for q in (-6, 6)]; dome(cx, 58, 13, 14)
    a.add(a.R(32, 54, 60, 42), WH, v=.82); a.mod(a.R(78, 54, 14, 42), -.14); a.add(a.R(38, 40, 48, 15), WH, v=cyl(a, 62, 24)); [a.add(a.R(x - 2.6, 44, 5.2, 9, 2.6), 0x4ab8e8, v=.66) for x in (44, 53, 71, 80)]; dome(62, 40, 25, 25); a.add(a.R(30, 53, 64, 4, 1.4), OR, 2)
    [(a.add(a.R(x - 2.8, 58, 5.6, 36), WH, v=cyl(a, x, 3)), a.add(a.R(x - 3.8, 56, 7.6, 3, 1), OR, 1.4), a.add(a.R(x - 3.8, 92, 7.6, 3, 1), OR, 1.4)) for x in (36, 46, 78, 88)]; a.add(a.R(52, 60, 20, 36, 10), OR, 2.4); a.add(a.R(54.4, 62.6, 15.2, 34, 7.6), 0x14485a, v=.28); a.add(a.R(57, 68, 10, 28, 5), 0xc8fff0, v=.8, sep=False); blason(a, 62, 30, 5.6)
@prop(124, 104)
def sinnoh(a, g, v):
    B_, N_ = 0x4a6ad0, 0xf4f8ff
    def fleche(cx, y, r, h, y1=96):
        a.add(a.R(cx - r, y, 2 * r, y1 - y), 0xdce4f4, v=cyl(a, cx, r)); a.add(a.P((cx - r - 2, y + 1), (cx, y - h), (cx + r + 2, y + 1)), B_, v=.74); a.mod(a.P((cx + .6, y + 1), (cx, y - h), (cx + r + 2, y + 1)), -.24); a.add(a.S((cx - r - 3, y + 2), (cx - r * .4, y - 4), (cx + r * .3, y - 1), (cx + r + 3, y + 2), (cx + r * .5, y + 3.6), (cx - r * .5, y + 3.4)), N_, 2, amb=.5); a.add(a.P((cx - 1.6, y - h + 7), (cx, y - h - 1), (cx + 1.6, y - h + 7)), N_, v=.9, sep=False)
    fleche(16, 56, 7, 30); fleche(108, 56, 7, 30); fleche(34, 44, 7, 32); fleche(90, 44, 7, 32)
    a.add(a.R(38, 50, 48, 46), 0xdce4f4, v=.8); a.mod(a.R(74, 50, 12, 46), -.12); a.add(a.P((34, 53), (62, 8), (90, 53)), B_, v=.74); a.mod(a.P((62, 53), (62, 8), (90, 53)), -.2); a.add(a.P((44, 54), (62, 24), (80, 54)), 0xdce4f4, v=.76); a.add(a.L([(35, 52), (62, 9)], 3, smooth=False), N_, v=.88); a.add(a.L([(62, 9), (89, 52)], 3, smooth=False), N_, v=.7)
    a.add(a.P((62, 1), (66, 7), (62, 14), (58, 7)), 0x8ae8ff, 3, spec=.4); a.add(a.E(62, 45, 9), OR, 2); a.add(a.E(62, 45, 7), 0x3a8af0, v=.62); [a.add(a.L([(62 - 6.4 * math.cos(t), 45 - 6.4 * math.sin(t)), (62 + 6.4 * math.cos(t), 45 + 6.4 * math.sin(t))], 1.2, smooth=False), 0xc8f0ff, v=.8, sep=False) for t in (0, math.pi / 3, 2 * math.pi / 3)]; a.add(a.E(62, 45, 2.4), 0xffffff, v=.95, sep=False)
    for x in (45, 79): a.add(a.P((x - 4, 92), (x - 4, 68), (x, 61), (x + 4, 68), (x + 4, 92)), 0x4a9af0, v=.62); a.mod(a.R(x - .5, 62, 1, 30), .2)
    a.add(a.P((52, 96), (52, 70), (62, 57), (72, 70), (72, 96)), OR, 2.4); a.add(a.P((54.6, 96), (54.6, 71), (62, 61), (69.4, 71), (69.4, 96)), 0x1c2450, v=.25); a.add(a.P((57.4, 96), (57.4, 74), (62, 67), (66.6, 74), (66.6, 96)), 0xffe0a0, v=.76, sep=False)
@prop(124, 104)
def unys(a, g, v):
    D, L_, C_ = 0x3c4058, 0xe8eaf2, 0x4ae0ff
    for cx, c in ((12, 0x2c3048), (112, L_)): a.add(a.P((cx - 8, 96), (cx - 5, 26), (cx, 14), (cx + 5, 26), (cx + 8, 96)), c, v=.7); a.mod(a.P((cx, 96), (cx, 14), (cx + 5, 26), (cx + 8, 96)), -.24); a.add(a.R(cx - 1, 34, 2, 52), C_ if cx < 60 else 0xf8a030, v=.8, sep=False); a.add(a.R(cx - 10, 92, 20, 5, 1), 0x5a607c, 2)
    for i, (y, w, h) in enumerate(((74, 39, 22), (54, 31, 22), (34, 23, 22), (16, 14, 20))):
        a.add(a.P((62 - w, y + h), (62 - w + 4, y), (62 + w - 4, y), (62 + w, y + h)), D if i % 2 == 0 else L_, v=.72); a.mod(a.P((62, y + h), (62, y), (62 + w - 4, y), (62 + w, y + h)), -.2); a.add(a.R(62 - w + 2, y - 2.4, 2 * w - 4, 4, 1), 0x8a92b4, 2)
        [a.add(a.R(62 + s * (w - 10 - k * 7) - 1.4, y + 6, 2.8, h - 10), C_ if i % 2 == 0 else 0x3c4058, v=.74, sep=False) for s in (-1, 1) for k in range(2 if i < 2 else 1 if i < 3 else 0)]
    a.add(a.P((54, 15), (62, 1), (70, 15)), C_, 5, spec=.4, amb=.5); a.add(a.P((50, 96), (52, 60), (72, 60), (74, 96)), 0x8a92b4, 2.4); a.add(a.P((53, 96), (55, 63), (69, 63), (71, 96)), 0x141828, v=.25); a.add(a.P((56.4, 96), (57.6, 69), (66.4, 69), (67.6, 96)), 0xb8f4ff, v=.8, sep=False); blason(a, 62, 44, 7.4, 0x2c3048)
def ile(nom, bat, herbe, roche, cotes, bas, chemin, casc=None):
    global palais, ligue
    s = src[src.index('def ligue():'):src.index('# ---- arènes')]
    s = s.replace("0x8a6a58", hex(roche)).replace("0x62b84a", hex(herbe)).replace("p = palais(.86)", "p = BAT(.86)").replace("i = arbre(.6, q)", "i = COT(q)").replace("i = buisson(.6, q)", "i = BAS(q)").replace("0xe8d8b8", hex(chemin)).replace("isl_ligue.png", f"isl_ligue_{nom}.png")
    if casc: s = s.replace("    p = BAT(.86)", "    CASC(o)\n    p = BAT(.86)")
    exec(s + '\nligue()', {**globals(), 'BAT': bat, 'COT': cotes, 'BAS': bas, 'CASC': casc}); 
def cascade(o):
    d = np.array(o); r = ramp(0x5ac8f0)
    for x0 in (34, 142):
        for x in range(x0 - 5, x0 + 6):
            ys = np.nonzero(d[:, x, 3])[0]; y0 = 90 + int(19 * math.sqrt(max(0, 1 - ((x - 92) / 78) ** 2))) - 5; L = 44 - abs(x - x0) * 2
            for y in range(y0, min(147, y0 + L)): d[y, x] = (*[int(v) for v in r[5 if (x * 3 + y // 5) % 5 == 0 else 3 if (x + y // 7) % 3 else 4]], 255 if y < y0 + L - 10 else 170)
    o.paste(Image.fromarray(d), (0, 0))
@prop(604 // 2, 10)
def rien(a, g, v): pass
def toits():
    t = open(os.path.dirname(os.path.abspath(__file__)) + '/salles.py').read(); t = t[t.index("    w, h = T + 52, 168;"):t.index("    y, x = np.mgrid[0:92, 0:604]")]
    import textwrap; t = textwrap.dedent(t)
    for n, c, fl, em, ext in (('kanto', 0x7a52c8, 0xe8343c, 0xf4bc34, ''), ('johto', 0xd8482e, 0xffcb05, 0xf4bc34, 'j'), ('hoenn', 0x2fb48a, 0x4ab8f0, 0x8af0e0, 'h'), ('sinnoh', 0x4a6ad0, 0xd8e0ff, 0x8ae8ff, 's'), ('unys', 0x3c4058, 0x4ac8ff, 0x4ae0ff, 'u')):
        q = t.replace("0x7a52c8", hex(c)).replace("0xe8343c, 4, amb=.45", f"{hex(fl)}, 4, amb=.45").replace("(c - 9, 40)), 0xf4bc34", f"(c - 9, 40)), {hex(em)}").replace("tour_toit.png", f"tour_toit_{n}.png")
        a_, b_ = q.split("    a.add(a.E(c, 106, 30)") if "    a.add(a.E(c, 106, 30)" in q else q.split("a.add(a.E(c, 106, 30)")
        plus = ''
        if ext == 'j': plus = "\na.add(a.S((c - 150, 104), (c - 90, 92), (c, 78), (c + 90, 92), (c + 150, 104), (c + 130, 110), (c, 90), (c - 130, 110)), 0xf4bc34, 3)\n[a.add(a.S((c + s * (w / 2 - 34), 156), (c + s * (w / 2 - 10), 150), (c + s * (w / 2 - 1), 136), (c + s * (w / 2 - 2), 158)), 0xf4bc34, 3) for s in (-1, 1)]\n"
        if ext == 'h': plus = "\na.add(a.E(c, 60, 34, 26) & (a.Y < 62), 0x2fb48a, 14, amb=.4, spec=.3); a.add(a.R(c - 38, 60, 76, 5, 2), 0xf4bc34, 2)\n"
        if ext == 's': plus = "\n[a.add(a.S((x - 34, 157), (x - 20, 146), (x, 143), (x + 20, 147), (x + 34, 157), (x + 10, 160), (x - 14, 159)), 0xf4f8ff, 6, amb=.5) for x in range(20, w, 52)]; a.add(a.S((c - 26, 58), (c, 32), (c + 26, 58), (c + 12, 54), (c, 60), (c - 12, 53)), 0xf4f8ff, 5, amb=.5); a.add(a.P((c, 14), (c + 9, 32), (c, 48), (c - 9, 32)), 0x8ae8ff, 5, spec=.4)\n"
        if ext == 'u': plus = "\n[a.add(a.L([(c, 40), (c + s * k, 154)], 2.4, smooth=False), 0x4ae0ff, v=.76) for s in (-1, 1) for k in (70, 170, 262)]\n"
        exec(a_ + plus + "\na.add(a.E(c, 106, 30)" + b_, {**globals(), 'T': 521})
if __name__ == '__main__':
    A = lambda *cs: (lambda q: arbre(.62, q, c=cs[q % len(cs)]))
    ile('kanto', palais, 0x62b84a, 0x8a6a58, lambda q: arbre(.6, q), lambda q: buisson(.6, q), 0xe8d8b8)
    ile('johto', johto, 0xa8b04a, 0x8a6050, A(0xe8702c, 0xd84a34), lambda q: buisson(.6, q, c=(0xe89a34, 0xd8603a)[q % 2]), 0xd8c8a8)
    ile('hoenn', hoenn, 0x4ac070, 0x8c7660, lambda q: palmier(.72, q), lambda q: buisson(.6, q, c=(0xf07aa8, 0x3fb45a)[q % 2]), 0xf0e4c4, cascade)
    ile('sinnoh', sinnoh, 0xdce8f8, 0x5a6c94, lambda q: sapin(.68, q, neige=True), lambda q: sapin(.4, q, neige=True), 0xb8c4dc)
    ile('unys', unys, 0x6c7890, 0x484c64, lambda q: arbre(.6, q, c=0x3a6a5c), lambda q: rocher(.5, q, c=0x6a7088), 0xc8ccdc)
    for n in ('kanto', 'johto', 'hoenn', 'sinnoh', 'unys'): assombrir({'kanto': 0xff7a24, 'johto': 0xff5a1c, 'hoenn': 0x3cf0a8, 'sinnoh': 0x4cb8ff, 'unys': 0xb84cff}[n])(Image.open(f'{O}/isl_ligue_{n}.png')).save(f'{O}/hisl_ligue_{n}.png')
    toits()
    o = Image.new('RGB', (184 * 5, 148 * 2 + 130), (52, 128, 200))
    for i, n in enumerate(('kanto', 'johto', 'hoenn', 'sinnoh', 'unys')):
        for q, h in enumerate(('', 'h')): t = Image.open(f'{O}/{h}isl_ligue_{n}.png'); (o.paste((30, 16, 28), (184 * i, 148, 184 * i + 184, 296)) if q else None); o.paste(t, (184 * i, 148 * q), t)
        t = Image.open(f'{O}/tour_toit_{n}.png'); t = t.resize((184, 54), 0); o.paste(t, (184 * i, 310), t)
    o.resize((1840, 852), 0).save(f'{O}/_apercu.png')
