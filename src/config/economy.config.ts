/**
 * Économie (version de départ : pièces ramassées en partie).
 * Les récompenses de fin de partie, prix du gacha et de la boutique viendront ici.
 */
export const ECONOMY = {
  /** Prix des tirages du gacha (pièces). Une partie de 10-15 min doit payer 2 à 4 tirages x1. */
  pullPrice: { x1: 60, x10: 540 },
  /** Chance qu'un ennemi lâche une pièce. */
  coinDropChance: 0.08,
  /** Valeur d'une pièce lâchée. */
  coinValue: 1,
  /** Chaque point de Trèfle ajoute ce bonus à la chance de pièce. */
  coinDropChancePerLuck: 0.015,

  /**
   * Survie : les Pokémon vaincus deviennent très nombreux (des dizaines de milliers en 15 min), donc les
   * pièces lâchées suivent un débit par minute au lieu du nombre d'ennemis : perMinute + perMinuteGrowth × minute
   * (au plus `stock` pièces en réserve), puis × le multiplicateur de pièces de la difficulté.
   * Facile, 15 min : environ 400 pièces + celles des boss.
   */
  survivalCoins: { perMinute: 12, perMinuteGrowth: 2, stock: 20 },

  /** Coffres lâchés de temps en temps par les Pokémon sauvages (toujours par les mini-boss et boss). */
  chest: {
    dropChance: 0.0035,
    /** Bonus de chance par point de Chance. */
    dropChancePerLuck: 0.0004,
    /** Coffres au sol en même temps (au-delà, plus de nouveaux coffres). */
    maxOnMap: 4,
    /** Contenu : poids relatifs. */
    rewards: { coins: 40, xp: 35, magnet: 25 },
    /** Pièces : entre min et max (avant les multiplicateurs de pièces). */
    coins: { min: 8, max: 20 },
    /** XP : une gemme valant cette fraction de l'XP du niveau en cours. */
    xpFraction: 0.6,
  },
};
