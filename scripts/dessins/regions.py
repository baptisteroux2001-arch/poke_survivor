"""Les 5 régions : 40 mondes, chacun = un des 20 modèles d'île (parfois en miroir) + un thème + ses propres couleurs. Versions normale et enfer, miniature et grande carte."""
import sys, os, json
from iles import *
import iles
O = sys.argv[1]
def F(*c): return [P_(arbre, 1, c=q) for q in c]
R = {
 'kanto': [(n, n, m, s, 0, {}, None) for n, m, s, _ in KANTO],
 'johto': [
  ('bois_chenes', 'jungle', 'goutte', 51, 0, dict(g=0x4a9a50, veg=[(F(0x3f9a3a, 0x5aa838), 120, 17, 0, .42), ([P_(buisson)], 30, 22, -1, 0), ([P_(fleur)], 30, 12, 1, .5)], monts=[], bat=[B(cabane, 1), B(maison, 1, 0, toitc=0x8a5a3a)]), 0x3f9a4a),
  ('iles_tourbillon', 'ocean', 'spirale', 52, 0, dict(g=0x6ab86a, veg=[([P_(arbre, .8, c=0x4aa860)], 40, 17, -1, 0), (R_(0xa0a8b0), 26, 15, -1, 0)]), 0x3a7ad8),
  ('ruines_alpha', 'antre', 'equerre', 53, 0, dict(g=0xb8a878, cliff=0x7a6848, monts=[(46, 34, 'brun')], bat=[B(porte_v, 1.05), B(temple_col, 1.1), B(temple_col, 1.1), B(temple_col, 1.1)]), 0xc8a050),
  ('ferme', 'prairie', 'jumelles', 54, 0, dict(g=0x8cc850, bat=[B(cabane, 1.1), B(maison, 1, 0, toitc=0xc8443a), B(maison, 1, 1, toitc=0xc8443a), B(cloture, 1.2), B(cloture, 1.2), B(cloture, 1.2)]), 0xd86a5a),
  ('tour_cendree', 'tour', 'vague', 55, 1, dict(g=0x8c7874, cliff=0x54403f, bat=[B(tour_l, 1.05, c=0xb08a78, d=0x6a4438), B(maison, 1, 0, toitc=0x7a4a3a, mur=0xe0d4c4), B(lampadaire, .9), B(lampadaire, .9)], veg=[([P_(arbre_mort, .9, c=0x54403c)], 44, 24, -1, 0), (R_(0x7a6864), 30, 26, -1, 0), (F(0xc86a34), 20, 22, 0, .5)]), 0x9a5a4a),
  ('mont_argente', 'neige', 'pointe', 56, 1, dict(g=0xd0dae8, monts=[(86, 90, 'neige'), (62, 58, 'neige'), (50, 44, 'neige')], lacs=[]), 0xa8b8d8),
  ('tour_carillon', 'automne', 'etoile', 57, 0, dict(bat=[B(tour_l, 1.1, c=0xf0b848, d=0xb8443a), B(maison, 1, 0, toitc=0xb8443a), B(lampadaire, .9), B(lampadaire, .9)]), 0xf0a030),
  ('grotte_glace', 'neige', 'trefle', 58, 0, dict(g=0xb8d8f0, cliff=0x4a7ab0, lacs=[(46, 20, 'glace'), (30, 13, 'glace')], bat=[], veg=[([P_(cristal, .95, c=0x7ac8f8), P_(cristal, .7, c=0xa0e0ff)], 34, 26, -1, 0), ([P_(sapin, .9, neige=True, c=0x3a7a80)], 30, 20, 0, .48)]), 0x4ab0e8)],
 'hoenn': [
  ('foret_tropicale', 'jungle', 'lagune', 61, 0, dict(sea=TROP), 0x2fa050),
  ('fonds_marins', 'ocean', 'atoll', 62, 0, dict(g=0x3a8a9a, sand=0xc8d8b8, sea=ramp_of([0x0c2a5a, 0x123a74, 0x184a8a, 0x1e5a9c, 0x3078b4, 0x58a8d0, 0xa8e8f0]), bat=[B(temple_col, 1.2), B(temple_col, 1.1)], veg=[([P_(cristal, .8, c=0xf07aa0), P_(cristal, .7, c=0xf0a04a), P_(cristal, .7, c=0xb07af0)], 40, 18, -1, 0), (R_(0x6a8a98), 24, 16, -1, 0)]), 0x2a6ac8),
  ('desert_tempete', 'desert', 'diagonale', 63, 0, dict(g=0xe0a858, cliff=0xb0703c, bat=[B(tente), B(tente), B(temple_col, 1.1), B(temple_col, 1.1)]), 0xe0a040),
  ('lavandia', 'centrale', 'haricot', 64, 1, dict(g=0x9aa8b0, bat=[B(centrale_b, 1), B(maison, 1, 0, toitc=0x3a7ac8), B(maison, 1, 1, toitc=0x3a7ac8), B(labo), B(pylone, 1), B(pylone, 1), B(lampadaire, .9), B(lampadaire, .9)]), 0x48b0e0),
  ('mont_chimnee', 'volcan', 'caldeira', 65, 0, dict(g=0x7a5448), 0xe8542a),
  ('chute_meteore', 'roche', 'marches', 66, 0, dict(g=0x9a90b0, cliff=0x5a4c78, monts=[(64, 50, 'brun')], mont=0x8a7ca8, veg=[([P_(cristal, 1, c=0xc87af0), P_(cristal, .8, c=0x6ac8f0)], 34, 26, -1, 0), (R_(0x7a6c94), 40, 24, -1, 0)]), 0xa06ae0),
  ('mont_memoria', 'tour', 'fer', 67, 1, dict(g=0x7a9a78, cliff=0x5a5a6c, road=0xd0d0c0, bat=[B(maison, 1, 0, toitc=0x5a6a8a, mur=0xe0e4e8), B(lampadaire, .9), B(lampadaire, .9)], monts=[(66, 54, 'brun')], mont=0x7a8a80, veg=[([P_(tombe, .95)], 34, 20, 1, .56), ([P_(sapin, c=0x3a6a5a)], 60, 19, 0, .5)]), 0x7a8aa8),
  ('pilier_celeste', 'antre', 'sablier', 68, 0, dict(g=0x9ab070, cliff=0x7a7a5a, monts=[], bat=[B(tour_l, 1.2, c=0xd8c890, d=0x4a9a6a), B(temple_col, 1.1), B(temple_col, 1.1)]), 0x3aa86a)],
 'sinnoh': [
  ('pres_floraville', 'prairie', 'trefle', 71, 1, dict(g=0x7ac858, veg=[([P_(fleur, 1.2)], 190, 8, 1, .4), ([P_(arbre)], 40, 20, 0, .5), ([P_(arbre, .9, c=0xf09ac0)], 26, 24, 0, .5)]), 0xf07aa8),
  ('lac_verite', 'prairie', 'atoll', 72, 1, dict(g=0x5ab078, lacs=[(52, 26, 'eau')], bat=[B(cabane, 1), B(maison, 1, 0, toitc=0x3a6ac8)], veg=[([P_(sapin, c=0x2f7a5a)], 74, 19, 0, .5), ([P_(buisson)], 20, 24, -1, 0)]), 0x4a90e0),
  ('mine_charbourg', 'roche', 'equerre', 73, 1, dict(g=0x8c8480, cliff=0x4c4448, mont=0x6a6064, monts=[(74, 60, 'brun'), (54, 44, 'brun')], bat=[B(cabane, 1), B(maison, 1, 0, toitc=0x6a5a54), B(pylone, .9)], veg=[(R_(0x5a5458), 46, 22, -1, 0), ([P_(cristal, .7, c=0x5ac0e8)], 12, 36, -1, 0), ([P_(sapin, .9, c=0x4a7a5a)], 24, 20, 0, .5)]), 0x8a7a74),
  ('eoliennes', 'automne', 'diagonale', 74, 1, dict(g=0xa8c860, bat=[B(pylone, 1.15), B(pylone, 1.15), B(pylone, 1.15), B(pylone, 1.15), B(maison, 1, 0, toitc=0x4a8ac8)], veg=[(F(0x8ab84a, 0xb8c04a), 60, 20, 0, .46), ([P_(buisson, .9, c=0x9ab84a)], 20, 26, -1, 0), ([P_(fleur)], 40, 14, 1, .5)]), 0x9ac040),
  ('vieux_chateau', 'tour', 'croissant', 75, 1, dict(g=0x6a7a8c, cliff=0x3c4460, bat=[B(tour_l, 1.1, c=0x8a94b0, d=0x3a4468), B(maison, 1.1, 0, toitc=0x3a4468, mur=0xc8ccd8), B(lampadaire, .9), B(lampadaire, .9)]), 0x5a6aa8),
  ('grand_marais', 'jungle', 'riviere', 76, 1, dict(g=0x6a9a58, cliff=0x5a5a3c, monts=[], lacs=[(40, 18, 'eau'), (32, 14, 'eau')], bat=[B(cabane, 1), B(cabane, 1)], veg=[(F(0x4a8a4a, 0x6a9a3a), 60, 20, 0, .42), ([P_(buisson, .9, c=0x7aa84a)], 50, 18, -1, 0)]), 0x5a9a5a),
  ('frimapic', 'neige', 'jumelles', 77, 1, {}, 0x6ac0f0),
  ('mont_couronne', 'roche', 'crabe', 78, 1, dict(g=0xb0b0bc, cliff=0x646880, bat=[B(temple_col, 1.1), B(temple_col, 1.1)]), 0x8a90c0)],
 'unys': [
  ('bois_empoigne', 'jungle', 'etoile', 81, 1, dict(g=0x5aa040, veg=[(F(0x3a8a34, 0x6ab03a), 120, 17, 0, .42), ([P_(fleur)], 40, 12, 1, .5)], monts=[]), 0x5ab03a),
  ('pont_sagiciel', 'ocean', 'archipel', 82, 1, dict(g=0x8ac070, bat=[B(phare), B(maison, 1, 0, toitc=0xd84a6a)], veg=[([P_(arbre, .8)], 44, 16, -1, 0), ([P_(fleur)], 40, 10, -1, 0)]), 0x48c0d8),
  ('desert_delassant', 'desert', 'fer', 83, 0, dict(g=0xf0c878, bat=[B(porte_v, 1.1), B(temple_col, 1.1), B(temple_col, 1.1), B(tente)]), 0xf0b848),
  ('meanville', 'centrale', 'caldeira', 84, 1, dict(g=0xa898c0, cliff=0x5a4a7c, road=0xf0d8e8, bat=[B(centrale_b, 1), B(tente, 1.1), B(tente, 1.1), B(cabane, 1.1), B(lampadaire, 1), B(lampadaire, 1), B(lampadaire, 1), B(lampadaire, 1)], veg=[(F(0xf08ab0, 0x5ab870), 40, 22, 0, .5), ([P_(buisson, .8, c=0x6aa87a)], 24, 24, -1, 0)]), 0xf05a9a),
  ('tour_celeste', 'tour', 'sablier', 85, 1, dict(g=0x88a0b8, cliff=0x4c6088, bat=[B(tour_l, 1.15, c=0xd8e0f0, d=0x4a80c0), B(lampadaire, .9), B(lampadaire, .9)]), 0x6aa0e8),
  ('volucite', 'centrale', 'marches', 86, 1, dict(g=0x7c8494, bat=[B(centrale_b, 1.1), B(labo), B(labo), B(maison, 1.1, 0, toitc=0x5a6478), B(maison, 1.1, 1, toitc=0x5a6478), B(lampadaire, 1), B(lampadaire, 1), B(lampadaire, 1)]), 0xf0c030),
  ('mont_fore', 'roche', 'goutte', 87, 1, dict(g=0xa88c74, cliff=0x6c4c3c, mont=0x94745c, monts=[(80, 72, 'brun'), (56, 48, 'brun')]), 0xb0784a),
  ('tour_dragospire', 'antre', 'spirale', 88, 1, dict(g=0x8a7c98, cliff=0x4a3c5c, road=0xd0c0dc, monts=[], bat=[B(tour_l, 1.2, c=0xa89cc0, d=0x3a4a9a), B(temple_col, 1.1), B(temple_col, 1.1)], veg=[([P_(temple_col, .9)], 14, 40, -1, 0), ([P_(sapin, c=0x4a4a7c)], 40, 20, 0, .52), (R_(0x7a6c8c), 34, 24, -1, 0)]), 0x5a5ae0)]}
SEAS = {'kanto': None, 'johto': 0x2f7fb8, 'hoenn': 0x28a8c8, 'sinnoh': 0x3a64b0, 'unys': 0x2a6a98}
BASE = {}
for reg, L in R.items():
    for n, t, *_, o, c in L:
        BASE[n] = t
        if n == t: continue
        TH[n] = {**TH[t], **o}; e = dict(ENFER[t])
        if 'monts' in o and 'mont' not in e: e['mont'] = 0x4a3a40
        q = np.array(rgb(e['g'])) * .7 + np.array(rgb(TH[n]['g'])) * .16; e['g'] = int(q[0]) << 16 | int(q[1]) << 8 | int(q[2]); ENFER[n] = e
        if SEAS[reg] and 'sea' not in TH[n]: TH[n]['sea'] = SEA + (np.array(rgb(SEAS[reg]), float) - SEA[2]) * np.array([.9, .9, .9, .8, .6, .4, .1])[:, None]
if __name__ == '__main__':
    from multiprocessing import Pool
    os.makedirs(O, exist_ok=True); iles.O = O
    src = open(os.path.dirname(os.path.abspath(__file__)) + '/carte.py').read(); src = src[:src.index("W_ = [mini(")]; exec(compile(src, 'carte', 'exec'))
    MIN.update(neige=dict(monts=[(84, 92, 'glace')], lacs=[(28, 12, 'glace')], bat=[B(maison, 1.15, 0, toitc=0x4a7ac8)], nb=1), jungle=dict(monts=[(50, 40, 'brun')], lacs=[(26, 12, 'eau')], bat=[B(cabane, 1.2)], nb=1), automne=dict(monts=[], lacs=[(26, 12, 'eau')], bat=[B(maison, 1.2, 0, toitc=0x7a4a8a), B(labo, 1.2)], nb=1))
    for reg, L in R.items():
        for n, t, *_, o, c in L:
            if n == t: continue
            m = {k: v for k, v in MIN[t].items()}
            if 'bat' in o: m['bat'] = [q for q in o['bat'][:3]]
            if 'monts' in o: m['monts'] = [(int(a * .95), int(b * .95), k) for a, b, k in o['monts'][:2]]
            if 'lacs' in o: m['lacs'] = [(26, 12, k) for _, _, k in o['lacs'][:1]]
            MIN[n] = m
    PS = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else list(R)
    def grand(a): (reg, i), hc = a; n, t, m, s, f, *_ = R[reg][i]; im, w = world(m, n, s, bool(f), hc); im.save(f'{O}/{"h" if hc else ""}monde_{n}.png'); return n, w.stage
    def region(a):
        reg, hc = a; W_ = [mini(n, m, s, f, hc) for n, t, m, s, f, *_ in R[reg]]; h = 'h' if hc else ''; sea = mersombre(0xe8482c) if hc else (SEA if not SEAS[reg] else SEA + (np.array(rgb(SEAS[reg]), float) - SEA[2]) * np.array([.9, .9, .9, .8, .6, .4, .1])[:, None]); mer(W_, np.clip(sea, 0, 255), f'{h}mer_{reg}')
    with Pool(4) as p:
        a = p.map_async(region, [(r, h) for r in (PS if not os.environ.get('SAUTE') else []) for h in (False, True)], 1); b = p.map_async(grand, [((r, i), h) for r in PS for i in range(8) for h in (False, True)], 1); a.get(); json.dump(dict(b.get()), open(f'{O}/etapes.json', 'w'))
    ligue(); reste()
    for h in ('', 'h'):
        if h: assombrir(0xff7a24)(Image.open(f'{O}/isl_ligue.png')).save(f'{O}/hisl_ligue.png')
    for L in R.values():
        for n, *_, c in L:
            if c: arene(1., c=c, m=0xe8e4e0).save(f'{O}/gym_{n}.png')
    for L in R.values():
        for n, *_ in L: assombrir(ENFER[n]['c'])(Image.open(f'{O}/gym_{n}.png')).save(f'{O}/hgym_{n}.png')
