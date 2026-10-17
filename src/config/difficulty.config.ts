/**
 * Difficultés du mode Survie : multiplient les PV et les dégâts des ennemis
 * (Pokémon sauvages d'un côté, mini-boss et boss de l'autre). Facile = stats normales,
 * Moyen, Difficile et Impossible les augmentent. Plus c'est dur, plus les pièces rapportent.
 *
 * En plus, toutes les 30 secondes (`STEP_SECONDS`), un multiplicateur de difficulté monte de `stepBonus`,
 * sans limite (Facile : ×1,1 puis ×1,2… ; Moyen : ×1,15 puis ×1,3… ; Difficile : ×1,22 puis ×1,44… ; Impossible : ×1,3 puis ×1,6…).
 * Objectif : un Pokémon au maximum (Secret niveau 100, entraînement et prestiges au max) tient environ 20 à 25 min
 * en Impossible ; la difficulté monte surtout par l'esquive (boss plus rapides, zones plus fournies), pas par
 * des coups qui mettent K.O. d'un coup.
 * Il s'applique aux PV et aux dégâts des Pokémon sauvages. Leur vitesse monte aussi un peu à chaque palier
 * (`speedPerStep`), jusqu'à +35 % (`MAX_SPEED_BONUS`).
 *
 * Les mini-boss et boss n'y sont pas soumis : à chaque nouvelle apparition, leurs PV sont multipliés par
 * `bossGrowth` (×1,5 en Facile, ×1,7 en Moyen, ×1,95 en Difficile, ×2,2 en Impossible) et leurs dégâts par
 * `bossDamageGrowth` (×1,25 → ×1,55), séparément pour les mini-boss et pour les boss. Ils vont aussi un peu plus vite
 * et attaquent plus souvent à chaque retour (BOSS_TEMPO), et la difficulté accélère encore leurs attaques
 * (`bossTempo`) et ajoute des zones (`bossZoneBonus`).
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
  /** Mini-boss / boss : PV × ce facteur à chaque nouvelle apparition. */
  bossGrowth: number;
  /** Mini-boss / boss : dégâts × ce facteur à chaque nouvelle apparition. */
  bossDamageGrowth: number;
  /** Cadence d'attaque des boss (× le BOSS_TEMPO des retours). */
  bossTempo: number;
  /** Attaques de zone des boss plus fournies (0 = normal). */
  bossZoneBonus: number;
  /** Vitesse de déplacement des Pokémon sauvages en plus à chaque palier (0.02 = +2 %). */
  speedPerStep: number;
  /** XP de joueur gagnée par minute survécue (× PLAYER.xp.survivalPerMinute). */
  xpMult: number;
}

/** Vitesse des Pokémon sauvages : au plus +35 %, pour qu'on puisse toujours s'échapper avec un Pokémon rapide. */
export const MAX_SPEED_BONUS = 0.35;

/** Mini-boss et boss de la Survie, à chaque retour : un peu plus rapides, et ils attaquent plus souvent (plafonnés). */
export const BOSS_TEMPO = { speedPerReturn: 0.06, maxSpeed: 0.3, attackPerReturn: 0.1, maxAttack: 0.5 };

export const DIFFICULTIES = {
  facile: { label: 'Facile', color: 0x48d058, hpMult: 1, damageMult: 1, bossHpMult: 1, bossDamageMult: 1, coinMult: 1, stepBonus: 0.1, bossGrowth: 1.5, bossDamageGrowth: 1.25, bossTempo: 1, bossZoneBonus: 0, speedPerStep: 0.015, xpMult: 1 },
  moyen: { label: 'Moyen', color: 0xf8c828, hpMult: 1.4, damageMult: 1.3, bossHpMult: 1.5, bossDamageMult: 1.3, coinMult: 2, stepBonus: 0.15, bossGrowth: 1.7, bossDamageGrowth: 1.35, bossTempo: 1.1, bossZoneBonus: 0, speedPerStep: 0.02, xpMult: 1.4 },
  difficile: { label: 'Difficile', color: 0xf04030, hpMult: 2, damageMult: 1.7, bossHpMult: 2.3, bossDamageMult: 1.8, coinMult: 3, stepBonus: 0.22, bossGrowth: 1.95, bossDamageGrowth: 1.45, bossTempo: 1.2, bossZoneBonus: 1, speedPerStep: 0.025, xpMult: 1.8 },
  // Impossible : pour les Pokémon très entraînés (prestiges de l'entraînement) ; les pièces rapportent ×4
  impossible: { label: 'Impossible', color: 0xa040e0, hpMult: 3, damageMult: 2.3, bossHpMult: 3.5, bossDamageMult: 2.5, coinMult: 4, stepBonus: 0.3, bossGrowth: 2.2, bossDamageGrowth: 1.55, bossTempo: 1.35, bossZoneBonus: 2, speedPerStep: 0.03, xpMult: 2.5 },
} as const satisfies Record<string, DifficultyDef>;

export type DifficultyId = keyof typeof DIFFICULTIES;
export const DIFFICULTY_IDS = Object.keys(DIFFICULTIES) as DifficultyId[];

/** Multiplicateur de difficulté après `minutes` minutes de partie (1 au début). */
export function difficultyMultiplier(def: DifficultyDef, minutes: number): number {
  // petite marge : 0,5 min doit bien compter comme 30 s malgré les arrondis
  const steps = Math.floor((Math.max(0, minutes) * 60 + 1e-6) / STEP_SECONDS);
  return Math.round((1 + def.stepBonus * steps) * 100) / 100;
}

/** Multiplicateur de vitesse des Pokémon sauvages après `minutes` minutes (1 au début, plafonné). */
export function difficultySpeed(def: DifficultyDef, minutes: number): number {
  const steps = Math.floor((Math.max(0, minutes) * 60 + 1e-6) / STEP_SECONDS);
  return 1 + Math.min(MAX_SPEED_BONUS, def.speedPerStep * steps);
}

/** Boss de la Survie à sa n-ième apparition (0 = la première) : vitesse et cadence d'attaque. */
export function bossTempo(n: number): { speed: number; attack: number } {
  const T = BOSS_TEMPO;
  return { speed: 1 + Math.min(T.maxSpeed, T.speedPerReturn * n), attack: 1 + Math.min(T.maxAttack, T.attackPerReturn * n) };
}

export function getDifficulty(id: DifficultyId | string | undefined): DifficultyDef {
  return DIFFICULTIES[(id ?? 'facile') as DifficultyId] ?? DIFFICULTIES.facile;
}
