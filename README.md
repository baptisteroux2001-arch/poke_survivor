# Poké Survivor

Jeu perso de type survivor / roguelite (façon Vampire Survivors) inspiré de Pokémon.
Phaser 3 + TypeScript + Vite, tourne en local dans le navigateur.

## Lancer le jeu

```bash
npm install      # la première fois seulement
npm run dev      # ouvre http://localhost:5173
```

Version jouable directement dans Claude : `npm run artifact` construit
`dist-artifact/poke-survivor.html` (une seule page, Phaser chargé depuis jsDelivr),
publiée comme Artifact sur claude.ai. Les sprites personnalisés n'y sont pas inclus.

Autres commandes : `npm test` (tests), `npm run typecheck`, `npm run build` (version
statique dans `dist/`), `npm run verifier` (tout à la fois).

## Appli téléphone

Chaque push sur `claude/gifted-euler-m1g8pj` met l'appli en ligne via GitHub Pages
(`.github/workflows/appli.yml`, construite dans `dist-pages/`) :
https://baptisteroux2001-arch.github.io/poke_survivor/

Sur iPhone : ouvrir le lien dans Safari, Partager → Sur l'écran d'accueil.
Sur Android : Chrome → menu ⋮ → Installer l'application. Le jeu se lance en plein
écran, marche hors connexion et se met à jour tout seul.

## Commandes en jeu

ZQSD ou flèches pour se déplacer, les attaques sont automatiques. Échap : pause.
Au level-up : clic ou touches 1, 2, 3.

## Équilibrer le jeu

Tout est dans `src/config/`, sans toucher au code :

| Fichier | Contenu |
|---|---|
| `game.config.ts` | Réglages généraux : courbe d'XP, formules de stats, aimant, effets |
| `creatures.config.ts` | Pokémon jouables (stats, type, rareté, attaque de départ) |
| `enemies.config.ts` | Créatures sauvages |
| `augments.config.ts` | Attaques (13 comportements génériques) et leurs évolutions max, objets à étoiles, statuts, bonus, règles du tirage au level-up |
| `pokemon.config.ts` | Les 58 Pokémon : types, rareté, stats, attaque signature, sprite |
| `economy.config.ts` | Pièces, prix des tirages |
| `gacha.config.ts` | Centre de Capture : taux, pitié, garantie du x10, fragments des doublons |
| `progression.config.ts` | Niveaux des Pokémon (1 à 10) : coûts en fragments, bonus de stats |
| `training.config.ts` | Entraînement : améliorations permanentes achetées avec les pièces |
| `types.config.ts` | Types, couleurs et table des efficacités |
| `rarities.config.ts` | Raretés et couleurs |
| `waves.config.ts` | Apparition des ennemis et montée de la difficulté |

## Sprites

Les Pokémon sont dans `public/sprites/pokemon/<id>.png`. Les icônes des objets (`public/sprites/items/`)
et des attaques (`public/sprites/attacks/`), les effets (`public/sprites/fx/`) et tout le décor
(`public/sprites/neo/` : cartes, îles, terrains, accueil, menus, logos de prestige) sont dessinés par les
scripts Python de `scripts/dessins/` (voir `scripts/dessins/LISEZMOI.md`). Les grandes images de `neo/` ne sont
chargées que quand un écran en a besoin (`src/gfx/neo.ts`).


Dépose `public/sprites/<id>.png` (ex. `braisillon.png`) pour remplacer le placeholder
généré d'une créature. Voir `public/sprites/LISEZMOI.md`.

## Arborescence

```
src/
  main.ts          configuration Phaser
  config/          toutes les données d'équilibrage
  scenes/          Boot, Menu, Game, Hud, LevelUp, Pause, GameOver
  game/            joueur, ennemis, projectiles, gemmes, attaques, stats, augmentations
  gfx/             sprites placeholder, particules, nombres de dégâts
  ui/              boutons, textes
  utils/           aléatoire
tests/             tests de la logique (types, stats, augmentations)
```

## Avancement

1. ✅ Boucle de base : déplacement, ennemis, attaque auto, XP, level-up avec 3 choix
2. Vagues, boss, mode Infini, écran de fin
3. Collection, sauvegarde, sélection du Pokémon
4. ✅ Gacha avec raretés, doublons/fragments, pitié
5. ✅ Niveaux des Pokémon + boutique d'améliorations globales (Entraînement)
6. Mode Carrière
7. Polish : effets, sons, équilibrage
