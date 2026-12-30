# Dessins du jeu

Tous les dessins « pixel HD » du jeu sont faits par ces scripts Python (numpy, Pillow, scipy). Chacun prend en
premier argument le dossier où écrire ses images : utiliser un dossier vide, regarder le résultat (`_apercu.png`
pour certains), puis copier les PNG au bon endroit et lancer `python3 compresser.py` (ou `python3 compresser.py badge_ room_` pour quelques fichiers seulement).

| Script | Images | Dossier du jeu |
|---|---|---|
| `items.py`, `items2.py`, `items3.py` | objets (48×48) : lancer `items3.py` | `sprites/items/` |
| `attacks.py` | icônes des attaques (48×48) | `sprites/attacks/` |
| `fxs.py` | planches d'effets, en 7 gris recolorés par `src/gfx/palette.ts` | `sprites/fx/` |
| `iles.py`, `carte.py`, `places.py`, `regions.py` | cartes des mondes, îles, mers, arènes, pastilles (`h…` : Hardcore) | `sprites/neo/` |
| `ligues.py`, `salles.py` | bâtiments et salles de la Ligue, tour | `sprites/neo/` |
| `terrains.py` | sols et décors de combat | `sprites/neo/` |
| `props2.py`, `terrains2.py` | décors, sols et arènes de Johto, Hoenn, Sinnoh et Unys (normal et Hardcore), aperçus du menu Survie | `sprites/neo/` |
| `salles2.py` | salles de Ligue 6 à 25 et version Hardcore des 25 salles | `sprites/neo/` |
| `badges.py` | les 40 badges et les 40 badges Hardcore | `sprites/neo/` |
| `coupes.py` | les 25 coupes de Ligue et les 25 coupes Hardcore | `sprites/neo/` |
| `petits.py`, `menu.py`, `prestige.py`, `accueil.py` | gemmes, icônes du menu, logos de prestige, fond d'accueil (`menu.py` et `accueil.py` prennent aussi le nom d'un aperçu) | `sprites/neo/` |

`neo.py` et `props.py` contiennent le moteur (volumes, ombres, contours) et les éléments communs (arbres, rochers…).
`iles.py` et `regions.py` écrivent aussi la position des étapes sur les chemins (`src/config/etapes.json`).
`apercu_<carte>.png` : morceau de 392×92 du sol et du décor réunis (écran Survie).
