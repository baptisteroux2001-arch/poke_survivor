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
