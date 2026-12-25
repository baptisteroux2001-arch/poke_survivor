import type { PokemonId } from './pokemon.config';

/** Réglages généraux de la partie. */
export const GAME = {
  /** Résolution interne (mise à l'échelle pour remplir la fenêtre). */
  width: 960,
  height: 540,
  /** Taille d'affichage d'une créature placeholder de taille 1 (pixels). */
  creatureSize: 32,

  /** Sprites des Pokémon (public/sprites/pokemon/). */
  sprites: {
    /**
     * Échelle d'affichage commune à tous les sprites (1 = un pixel du dessin par pixel du jeu).
     * La même pour tous : un Ronflex reste plus gros qu'un Voltorbe.
     */
    pokemonScale: 0.9,
    /** Échelle des Pokémon sauvages (un peu plus petits pour les grosses hordes). */
    enemyScale: 0.7,
    /** Sens du regard des images (elles sont retournées quand le Pokémon va dans l'autre sens). */
    defaultFacing: 'left' as 'left' | 'right',
    /** Format « capture d'éditeur » des images fournies (voir gfx/pixelGrid.ts). */
    editorGrid: { block: 8, gridColors: [0xffffff, 0xf2f3f5, 0xebedf0, 0xe1e4e8, 0xdee1e5] },
  },

  /** Pokémon joué si la sauvegarde n'en désigne aucun. */
  starterId: 'salameche' as PokemonId,

  /** Attaques différentes par partie (signature comprise). */
  maxAttacks: 4,
  /** Objets différents par partie : il faut choisir, on ne peut plus tout cumuler. */
  maxItems: 6,

  /**
   * XP pour passer du niveau N au niveau N+1 = round(base × N^exponent). Au-delà du niveau `steepFrom`, la montée devient de
   * plus en plus longue : × (N / steepFrom)^steepExponent. Repères : le début ne change pas ; en Survie, sans bonus d'XP,
   * environ niveau 48 à 10 min et 77 à 20 min (au lieu de 64 et 130), tout au maximum (niveau 72) vers 18 min au lieu de 11 ;
   * une Ligue se finit vers le niveau 25 à 37.
   */
  xp: { base: 5, exponent: 1.35, steepFrom: 20, steepExponent: 1.2 },

  player: {
    /** Invulnérabilité après un coup (ms). */
    invulnMs: 450,
    /** Rayon de l'aimant à XP de base (pixels). */
    baseMagnet: 70,
    /** Distance à laquelle une gemme est ramassée. */
    pickupRadius: 16,
  },

  formulas: {
    /** Multiplicateur de dégâts = Attaque / attackDivisor. */
    attackDivisor: 10,
    /** Dégâts reçus × defenseConstant / (defenseConstant + Défense). */
    defenseConstant: 50,
    /** Pixels / seconde = speedBase + Vitesse × speedScale. */
    speedBase: 70,
    speedScale: 0.7,
    /** Chance de critique par point de Chance. */
    luckToCrit: 0.005,
    /** Dégâts d'un coup critique. */
    critMultiplier: 2,
    /** Esquive maximale. */
    maxDodge: 0.6,
    /**
     * Cadence d'attaque maximale (×3 : recharges × 1/3 au plus). L'entraînement et ses prestiges (jusqu'à −60 %, ×2,5)
     * se multiplient avec les objets et bonus de la partie : au prestige 10, une Griffe Éclair (−40 %) mène au plafond.
     */
    maxAttackSpeed: 3,
    /** Vol de vie : soin maximal par seconde (fraction des PV max). */
    lifestealCapPerSecond: 0.04,
  },

  gems: {
    /** Au-delà, les nouvelles gemmes fusionnent avec une existante. */
    max: 500,
    /** Couleur selon la valeur d'XP (du plus petit au plus grand). */
    tiers: [
      { minValue: 1, color: 0x4fc3f7 },
      { minValue: 4, color: 0x66bb6a },
      { minValue: 12, color: 0xef5350 },
      { minValue: 40, color: 0xffd54f },
    ],
  },

  /** Recul des ennemis autour du joueur au level-up (pixels / seconde). */
  levelUpKnockback: 420,
  levelUpKnockbackRadius: 180,

  ground: { base: 0x3f7d3a, light: 0x4c8f45, dark: 0x356b31, flowers: [0xf2e46b, 0xf28bb0, 0xffffff] },

  /**
   * Teinte appliquée aux ennemis sauvages (0xffffff = aucune : vraies couleurs).
   * Ils se distinguent du joueur par leur contour (voir enemyOutline dans maps.config.ts).
   */
  enemyTint: 0xffffff,

  effects: { damageNumbers: true, screenShake: true },
};
