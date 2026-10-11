/**
 * Difficultés du mode Infini : multiplient les PV et les dégâts des ennemis
 * (Pokémon sauvages d'un côté, mini-boss et boss de l'autre). Plus c'est dur, plus les pièces rapportent.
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
  facile: { label: 'Facile', color: 0x48d058, hpMult: 0.7, damageMult: 0.6, bossHpMult: 0.6, bossDamageMult: 0.6, coinMult: 0.8 },
  moyen: { label: 'Moyen', color: 0xf8c828, hpMult: 1, damageMult: 1, bossHpMult: 1, bossDamageMult: 1, coinMult: 1 },
  difficile: { label: 'Difficile', color: 0xf04030, hpMult: 1.6, damageMult: 1.5, bossHpMult: 1.8, bossDamageMult: 1.5, coinMult: 1.5 },
} as const satisfies Record<string, DifficultyDef>;

export type DifficultyId = keyof typeof DIFFICULTIES;
export const DIFFICULTY_IDS = Object.keys(DIFFICULTIES) as DifficultyId[];

export function getDifficulty(id: DifficultyId | string | undefined): DifficultyDef {
  return DIFFICULTIES[(id ?? 'moyen') as DifficultyId] ?? DIFFICULTIES.moyen;
}
