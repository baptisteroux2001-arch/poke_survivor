/**
 * Difficultés du mode Survie : multiplient les PV et les dégâts des ennemis
 * (Pokémon sauvages d'un côté, mini-boss et boss de l'autre). Facile = stats normales,
 * Moyen et Difficile les augmentent. Plus c'est dur, plus les pièces rapportent.
 *
 * En plus, toutes les 30 secondes (`STEP_SECONDS`), un multiplicateur de difficulté monte de `stepBonus`,
 * sans limite (Facile : ×1,1 puis ×1,2… ; Moyen : ×1,2 puis ×1,4… ; Difficile : ×1,3 puis ×1,6…).
 * Il s'applique aux PV et aux dégâts des Pokémon sauvages.
 *
 * Les mini-boss et boss n'y sont pas soumis : à chaque nouvelle apparition, leurs PV et dégâts sont
 * multipliés par `bossGrowth` (×1,5 en Facile, ×2 en Moyen, ×2,5 en Difficile), séparément pour
 * les mini-boss et pour les boss.
 */
export const STEP_SECONDS = 30;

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
  /** Hausse du multiplicateur de difficulté toutes les STEP_SECONDS secondes. */
  stepBonus: number;
  /** Mini-boss / boss : PV et dégâts × ce facteur à chaque nouvelle apparition. */
  bossGrowth: number;
}

export const DIFFICULTIES = {
  facile: { label: 'Facile', color: 0x48d058, hpMult: 1, damageMult: 1, bossHpMult: 1, bossDamageMult: 1, coinMult: 1, stepBonus: 0.1, bossGrowth: 1.5 },
  moyen: { label: 'Moyen', color: 0xf8c828, hpMult: 1.4, damageMult: 1.3, bossHpMult: 1.5, bossDamageMult: 1.3, coinMult: 1.25, stepBonus: 0.2, bossGrowth: 2 },
  difficile: { label: 'Difficile', color: 0xf04030, hpMult: 2, damageMult: 1.7, bossHpMult: 2.3, bossDamageMult: 1.8, coinMult: 1.6, stepBonus: 0.3, bossGrowth: 2.5 },
} as const satisfies Record<string, DifficultyDef>;

export type DifficultyId = keyof typeof DIFFICULTIES;
export const DIFFICULTY_IDS = Object.keys(DIFFICULTIES) as DifficultyId[];

/** Multiplicateur de difficulté après `minutes` minutes de partie (1 au début). */
export function difficultyMultiplier(def: DifficultyDef, minutes: number): number {
  // petite marge : 0,5 min doit bien compter comme 30 s malgré les arrondis
  const steps = Math.floor((Math.max(0, minutes) * 60 + 1e-6) / STEP_SECONDS);
  return Math.round((1 + def.stepBonus * steps) * 100) / 100;
}

export function getDifficulty(id: DifficultyId | string | undefined): DifficultyDef {
  return DIFFICULTIES[(id ?? 'facile') as DifficultyId] ?? DIFFICULTIES.facile;
}
