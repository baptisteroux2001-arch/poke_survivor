/**
 * Économie (version de départ : pièces ramassées en partie).
 * Les récompenses de fin de partie, prix du gacha et de la boutique viendront ici.
 */
export const ECONOMY = {
  /** Prix des tirages du gacha (pièces). Une partie de 10-15 min doit payer 2 à 4 tirages x1. */
  pullPrice: { x1: 40, x10: 360 },
  /** Chance qu'un ennemi lâche une pièce. */
  coinDropChance: 0.08,
  /** Valeur d'une pièce lâchée. */
  coinValue: 1,
  /** Chaque point de Trèfle ajoute ce bonus à la chance de pièce. */
  coinDropChancePerLuck: 0.015,
};
