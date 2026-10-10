import type { PokemonStats } from './pokemon.config';

/**
 * Niveaux des Pokémon (1 à maxLevel), payés avec les fragments du Pokémon
 * (gagnés dans les tirages, à chaque doublon).
 */
export const POKEMON_LEVELS = {
  maxLevel: 10,
  /** Fragments pour passer du niveau N au N+1 (costs[0] = niveau 1 → 2). */
  costs: [10, 10, 15, 20, 25, 30, 35, 40, 50],
  /** Pièces à payer en plus à chaque niveau (0 = fragments seulement). */
  coinCosts: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  /** Bonus de stats par niveau au-dessus du 1 (0.06 = +6 % par niveau). */
  perLevel: { hp: 0.06, attack: 0.06, defense: 0.05, speed: 0.015, luck: 0 } satisfies Record<keyof PokemonStats, number>,
};

/** Fragments nécessaires pour passer au niveau suivant (null au niveau max). */
export function levelUpCost(level: number): { fragments: number; coins: number } | null {
  if (level >= POKEMON_LEVELS.maxLevel) return null;
  return { fragments: POKEMON_LEVELS.costs[level - 1] ?? 999, coins: POKEMON_LEVELS.coinCosts[level - 1] ?? 0 };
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
