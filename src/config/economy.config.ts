/**
 * Économie (version de départ : pièces ramassées en partie).
 * Les récompenses de fin de partie, prix du gacha et de la boutique viendront ici.
 */
export const ECONOMY = {
  /**
   * Prix des tirages du gacha (pièces), x10 = 10 % de remise. Compléter le Pokédex demande ~12 000 cartes
   * (les Secrets à 0,5 % font traîner) : ~1,1 M pièces, face à ~2,8 M gagnées hors Survie (Aventure Normal et
   * Hardcore, succès, niveaux) et ~3 M pour tout l'entraînement. Une étape de Kanto paie environ 3 cartes.
   */
  pullPrice: { x1: 100, x10: 900 },
  /** Chance qu'un ennemi lâche une pièce. */
  coinDropChance: 0.08,
  /** Valeur d'une pièce lâchée. */
  coinValue: 1,
  /** Chaque point de Trèfle ajoute ce bonus à la chance de pièce. */
  coinDropChancePerLuck: 0.015,

  /**
   * Survie : les Pokémon vaincus deviennent très nombreux (des dizaines de milliers en 15 min), donc les
   * pièces lâchées suivent surtout un débit par minute : perMinute + perMinuteGrowth × minute (au plus
   * `stock` pièces en réserve). Réserve vide : la chance de pièce est multipliée par `emptyChanceMult`.
   * Le tout × le multiplicateur de pièces de la difficulté. Les coffres n'en dépendent pas.
   * Facile, 15 min : environ 1 000 pièces avec les boss et les coffres.
   */
  survivalCoins: { perMinute: 20, perMinuteGrowth: 2, stock: 30, emptyChanceMult: 0.05 },

  /** Coffres lâchés de temps en temps par les Pokémon sauvages (toujours par les mini-boss et boss). */
  chest: {
    dropChance: 0.0035,
    /** Bonus de chance par point de Chance. */
    dropChancePerLuck: 0.0004,
    /** Coffres au sol en même temps (au-delà, plus de nouveaux coffres). */
    maxOnMap: 4,
    /** Contenu : poids relatifs. */
    rewards: { xp: 35, magnet: 25, heart: 25, coins: 15 },
    /** Cœur : soigne cette part des PV max (une Potion soigne 30 %). */
    heartHeal: 0.1,
    /** Pièces : entre min et max (avant les multiplicateurs de pièces). */
    coins: { min: 8, max: 20 },
    /** XP : une gemme valant cette fraction de l'XP du niveau en cours. */
    xpFraction: 0.6,
  },
};
