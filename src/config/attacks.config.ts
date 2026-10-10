import type { TypeId } from './types.config';

/** Comportements d'attaque disponibles (d'autres arrivent : zone, laser, orbes, éclair en chaîne…). */
export type AttackBehavior = 'projectile';

export interface AttackStats {
  /** Dégâts de base d'un coup (multipliés par l'Attaque du Pokémon). */
  damage: number;
  /** Temps entre deux salves, en millisecondes. */
  cooldown: number;
  /** Nombre de projectiles par salve. */
  count: number;
  /** Vitesse des projectiles (pixels / seconde). */
  speed: number;
  /** Nombre d'ennemis qu'un projectile peut toucher avant de disparaître. */
  pierce: number;
  /** Taille (1 = normale). */
  area: number;
  /** Durée de vie d'un projectile (ms). */
  duration: number;
  /** Écart entre les projectiles d'une salve (degrés). */
  spread: number;
}

export interface AttackLevel {
  /** Texte affiché sur la carte d'amélioration. */
  desc: string;
  /** Valeurs AJOUTÉES aux stats (cooldown négatif = plus rapide). */
  add: Partial<AttackStats>;
}

export interface AttackDef {
  name: string;
  description: string;
  type: TypeId;
  behavior: AttackBehavior;
  /** Stats au niveau 1. */
  base: AttackStats;
  /** Améliorations successives : levels[0] = passage au niveau 2, etc. Niveau max = levels.length + 1. */
  levels: AttackLevel[];
  /** Peut être proposée comme nouvelle attaque au level-up. */
  learnable: boolean;
}

export const ATTACKS = {
  flammeche: {
    name: 'Flammèche',
    description: "Lance des boules de feu vers l'ennemi le plus proche.",
    type: 'feu',
    behavior: 'projectile',
    base: { damage: 10, cooldown: 850, count: 1, speed: 330, pierce: 1, area: 1, duration: 1400, spread: 14 },
    levels: [
      { desc: '+1 projectile', add: { count: 1 } },
      { desc: '+5 dégâts', add: { damage: 5 } },
      { desc: 'Cadence +15 %', add: { cooldown: -130 } },
      { desc: '+1 projectile', add: { count: 1 } },
      { desc: 'Traverse +1 ennemi, taille +25 %', add: { pierce: 1, area: 0.25 } },
      { desc: '+8 dégâts', add: { damage: 8 } },
      { desc: '+2 projectiles', add: { count: 2 } },
    ],
    learnable: true,
  },
  pistolet_a_o: {
    name: 'Pistolet à O',
    description: 'Jets d\'eau rapides qui traversent les ennemis.',
    type: 'eau',
    behavior: 'projectile',
    base: { damage: 7, cooldown: 600, count: 1, speed: 420, pierce: 2, area: 0.9, duration: 1100, spread: 8 },
    levels: [
      { desc: 'Cadence +15 %', add: { cooldown: -90 } },
      { desc: '+4 dégâts', add: { damage: 4 } },
      { desc: '+1 projectile', add: { count: 1 } },
      { desc: 'Traverse +2 ennemis', add: { pierce: 2 } },
      { desc: 'Cadence +15 %', add: { cooldown: -80 } },
      { desc: '+6 dégâts', add: { damage: 6 } },
      { desc: '+1 projectile, traverse +2', add: { count: 1, pierce: 2 } },
    ],
    learnable: true,
  },
  tranch_herbe: {
    name: "Tranch'Herbe",
    description: 'Une gerbe de feuilles tranchantes en éventail.',
    type: 'plante',
    behavior: 'projectile',
    base: { damage: 6, cooldown: 1100, count: 3, speed: 300, pierce: 1, area: 0.8, duration: 900, spread: 22 },
    levels: [
      { desc: '+1 feuille', add: { count: 1 } },
      { desc: '+4 dégâts', add: { damage: 4 } },
      { desc: 'Cadence +15 %', add: { cooldown: -165 } },
      { desc: '+2 feuilles', add: { count: 2 } },
      { desc: 'Portée +30 %', add: { duration: 300 } },
      { desc: '+5 dégâts', add: { damage: 5 } },
      { desc: '+2 feuilles, traverse +1', add: { count: 2, pierce: 1 } },
    ],
    learnable: true,
  },
} as const satisfies Record<string, AttackDef>;

export type AttackId = keyof typeof ATTACKS;

export function getAttack(id: AttackId): AttackDef {
  return ATTACKS[id];
}

export function attackMaxLevel(id: AttackId): number {
  return ATTACKS[id].levels.length + 1;
}
