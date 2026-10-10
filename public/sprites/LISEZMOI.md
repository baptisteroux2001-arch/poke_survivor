# Sprites personnalisés

Dépose ici une image `<id>.png` pour remplacer le placeholder d'une créature
(joueur ou ennemi). L'`id` est la clé utilisée dans `src/config/creatures.config.ts`
ou `src/config/enemies.config.ts` (ex. `braisillon.png`, `ratounet.png`).

- N'importe quelle taille (carrée de préférence : 16x16, 32x32, 64x64…) :
  l'image est mise à l'échelle automatiquement, en filtrage « nearest ».
- La créature doit regarder vers la **droite** (elle est retournée quand elle va à gauche).
- Recharge la page pour voir le changement.
