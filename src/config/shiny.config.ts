/**
 * Pokémon shiny (chromatiques) : mêmes Pokémon, couleurs rares (voir shiny.data.ts, généré par scripts/shiny-couleurs.ts).
 * Rares exprès : dans les jeux d'origine, c'est 1 chance sur 4096 par Pokémon sauvage.
 */
export const SHINY = {
  /** Chance qu'une carte de booster soit shiny (≈ 25 shiny sur les ~12 000 cartes d'un Pokédex complet). */
  boosterRate: 1 / 500,
  /** Chance qu'un Pokémon sauvage (pas un boss) soit shiny, comme dans les jeux. */
  enemyRate: 1 / 4096,
  /** Pièces lâchées par un Pokémon sauvage shiny vaincu (nombre de pièces au sol). */
  enemyCoins: 30,
};

/**
 * Succès « Chasseur de shiny ». Une longue partie de Survie compte des dizaines de milliers de Pokémon vaincus, donc
 * plusieurs shiny : les paliers suivent ceux du succès « Chasseur » (200 shiny ≈ 800 000 Pokémon vaincus).
 */
export const SHINY_HUNTER = {
  targets: [5, 25, 75, 200, 500, 1000, 2000],
  rewards: [150, 500, 1200, 3000, 7000, 15000, 30000],
};
