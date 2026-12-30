"""Gemmes, pièce, coffre, aimant au sol, cendres du mode Hardcore."""
from items3 import *
O = sys.argv[1]; os.makedirs(O, exist_ok=True)
def sav(a, n, cel=False): a.render().save(f'{O}/{n}.png')
for i, c in enumerate((0x4fc3f7, 0x66bb6a, 0xef5350, 0xffd54f)):
    a = Art(12, 16); a.add(a.P((6, 1), (11, 5.5), (11, 10.5), (6, 15), (1, 10.5), (1, 5.5)), c, v=.62); a.mod(a.P((6, 1), (1, 5.5), (6, 7), (11, 5.5)), .22); a.mod(a.P((6, 7), (11, 5.5), (11, 10.5), (6, 15)), -.16); a.add(a.R(3, 4, 2, 2), WHITE, v=.98, sep=False); sav(a, f'gem_{i}')
a = Art(16, 16); a.add(a.E(8, 8, 7), 0xf8c020, 3, amb=.44); a.add(a.E(8, 8, 4.8), 0xffe48a, v=.76, sep=False); a.add(a.E(8, 8, 4.8) & (a.Y < 7.4), 0xf8a818, v=.7, sep=False); a.add(a.R(3.2, 7.2, 9.6, 1.6), 0x8a5a08, v=.5, sep=False); a.add(a.E(8, 8, 1.9), 0x8a5a08, v=.5, sep=False); a.add(a.E(8, 8, 1.1), WHITE, v=.98, sep=False); sav(a, 'coin')
r = np.random.default_rng(3)  # cendres : traits fins et courts, quelques braises ; deux couches
for n, nb, L, al in (('cendre_loin', 46, 5, 120), ('cendre_pres', 26, 9, 190)):
    im = Image.new('RGBA', (512, 512)); 
    for k in range(nb):
        x, y = r.integers(0, 512, 2); c = [(150, 140, 146), (110, 100, 110), (255, 150, 60)][0 if k % 5 < 2 else 1 if k % 5 < 4 else 2]; l = int(L * r.uniform(.5, 1.2)) if k % 5 < 4 else 3
        for i in range(l):
            for w in range(1 if n[7] == 'l' else 2): im.putpixel(((x + i) % 512, (y - i // 2 + w) % 512), (*c, int(al * (i + 2) / (l + 1)) if k % 5 < 4 else 235))
    im.save(f'{O}/{n}.png')
