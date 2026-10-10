import type { PokemonStats } from './pokemon.config';
import type { RarityId } from './rarities.config';

/**
 * Niveaux des Pokémon (1 à maxLevel), payés avec les fragments du Pokémon
 * (gagnés dans les tirages, à chaque doublon).
 */
export const POKEMON_LEVELS = {
  maxLevel: 10,
  /**
   * Fragments pour passer du niveau N au N+1 (costs[0] = niveau 1 → 2), selon la rareté.
   * Chaque doublon donne GACHA.duplicateFragments fragments. Les Pokémon rares sortent
   * moins souvent : il leur faut moins de fragments. Le coût augmente petit à petit.
   * Avec 10 fragments par doublon, un Pokémon arrive au niveau 10 en environ :
   * Commune ~300 captures, Peu commune ~350, Rare ~450, Épique ~600, Légendaire ~400, Secret ~1000.
   */
  costs: {
    commune: [5, 5, 10, 10, 10, 10, 15, 15, 20],
    peu_commune: [5, 5, 5, 10, 10, 10, 10, 12, 15],
    rare: [3, 3, 4, 5, 5, 6, 7, 8, 10],
    epique: [2, 2, 2, 3, 3, 4, 4, 5, 7],
    legendaire: [2, 3, 3, 4, 4, 5, 5, 6, 8],
    secret: [1, 2, 2, 2, 3, 3, 3, 4, 5],
  } satisfies Record<RarityId, number[]>,
  /** Pièces à payer en plus à chaque niveau (0 = fragments seulement). */
  coinCosts: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  /** Bonus de stats par niveau au-dessus du 1 (0.06 = +6 % par niveau). */
  perLevel: { hp: 0.06, attack: 0.06, defense: 0.05, speed: 0.015, luck: 0 } satisfies Record<keyof PokemonStats, number>,
};

/** Fragments (et pièces) pour passer au niveau suivant (null au niveau max). */
export function levelUpCost(level: number, rarity: RarityId): { fragments: number; coins: number } | null {
  if (level >= POKEMON_LEVELS.maxLevel) return null;
  return { fragments: POKEMON_LEVELS.costs[rarity][level - 1] ?? 999, coins: POKEMON_LEVELS.coinCosts[level - 1] ?? 0 };
}

/** Stats d'un Pokémon à un niveau donné. */
export function statsAtLevel(stats: PokemonStats, level: number): PokemonStats {
  const k = Math.max(0, level - 1);
  const p = POKEMON_LEVELS.perLevel;
  const r1 = (v: number) => Math.round(v * 10) / 10;
  return {
    hp: Math.round(stats.hp * (1 + p.hp * k)),
    attack: r1(stats.attack * (1 + p.attack * k)),
    defense: r1(stats.defense * (1 + p.defense * k)),
    speed: Math.round(stats.speed * (1 + p.speed * k)),
    luck: Math.round(stats.luck * (1 + p.luck * k)),
  };
}
