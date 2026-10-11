/**
 * Difficultés du mode Infini : multiplient les PV et les dégâts des ennemis
 * (Pokémon sauvages d'un côté, mini-boss et boss de l'autre). Facile = stats normales,
 * Moyen et Difficile les augmentent. Plus c'est dur, plus les pièces rapportent.
 */
export interface DifficultyDef {
  label: string;
  color: number;
  /** Pokémon sauvages. */
  hpMult: number;
  damageMult: number;
  /** Mini-boss et boss. */
  bossHpMult: number;
  bossDamageMult: number;
  /** Pièces ramassées pendant la partie. */
  coinMult: number;
}

export const DIFFICULTIES = {
  facile: { label: 'Facile', color: 0x48d058, hpMult: 1, damageMult: 1, bossHpMult: 1, bossDamageMult: 1, coinMult: 1 },
  moyen: { label: 'Moyen', color: 0xf8c828, hpMult: 1.4, damageMult: 1.3, bossHpMult: 1.5, bossDamageMult: 1.3, coinMult: 1.25 },
  difficile: { label: 'Difficile', color: 0xf04030, hpMult: 2, damageMult: 1.7, bossHpMult: 2.3, bossDamageMult: 1.8, coinMult: 1.6 },
} as const satisfies Record<string, DifficultyDef>;

export type DifficultyId = keyof typeof DIFFICULTIES;
export const DIFFICULTY_IDS = Object.keys(DIFFICULTIES) as DifficultyId[];

export function getDifficulty(id: DifficultyId | string | undefined): DifficultyDef {
  return DIFFICULTIES[(id ?? 'facile') as DifficultyId] ?? DIFFICULTIES.facile;
}
