"""
Compresse sans perte les PNG de public/sprites/{neo,items,attacks,fx} : une image de 256 couleurs au plus est
enregistrée en palette (2 à 3 fois plus légère), les autres sont seulement recompressées. Aucun pixel ne change.

Lancer après avoir refait des dessins :  python3 scripts/dessins/compresser.py      (nécessite Pillow et numpy)
"""
import glob
import io
import os
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image

RACINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'sprites')


def une(f):
    im = Image.open(f).convert('RGBA')
    a = np.array(im)
    a[a[..., 3] == 0] = 0
    avant = os.path.getsize(f)
    coul, ind = np.unique(a.reshape(-1, 4), axis=0, return_inverse=True)
    essais = []
    if len(coul) <= 256:
        o = Image.fromarray(ind.reshape(a.shape[:2]).astype(np.uint8), 'P')
        o.putpalette(coul[:, :3].astype(np.uint8).tobytes(), 'RGB')
        opt = {} if (coul[:, 3] == 255).all() else {'transparency': coul[:, 3].astype(np.uint8).tobytes()}
        essais.append((o, opt))
    essais.append((Image.fromarray(a), {}) if (a[..., 3] < 255).any() else (Image.fromarray(a[..., :3]), {}))
    mieux = None
    for o, opt in essais:
        b = io.BytesIO()
        o.save(b, 'PNG', optimize=True, **opt)
        if mieux is None or len(b.getvalue()) < len(mieux):
            mieux = b.getvalue()
    verif = np.array(Image.open(io.BytesIO(mieux)).convert('RGBA'))
    assert (verif == a).all(), f
    if len(mieux) < avant:
        open(f, 'wb').write(mieux)
    return avant, min(avant, len(mieux))


if __name__ == '__main__':
    fichiers = [f for d in ('neo', 'items', 'attacks', 'fx') for f in glob.glob(os.path.join(RACINE, d, '*.png'))]
    if len(sys.argv) > 1:  # seulement les noms qui commencent par… (plus rapide)
        fichiers = [f for f in fichiers if os.path.basename(f).startswith(tuple(sys.argv[1:]))]
    with Pool() as p:
        r = p.map(une, fichiers)
    print(len(fichiers), 'images :', sum(x for x, _ in r) // 1024, 'Ko ->', sum(y for _, y in r) // 1024, 'Ko')
