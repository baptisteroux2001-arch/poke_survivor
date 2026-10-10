import type { TypeId } from './types.config';

export interface EnemyDef {
  name: string;
  /** Un ou deux types. */
  types: readonly TypeId[];
  hp: number;
  /** Pixels / seconde. */
  speed: number;
  /** Dégâts au contact. */
  damage: number;
  /** XP de la gemme lâchée. */
  xp: number;
  /** Taille (1 = 32 px à l'écran). */
  size: number;
  /** Recul subi quand on le touche (1 = normal, 0 = aucun). */
  knockback: number;
}

/**
 * Créatures sauvages. La clé sert d'identifiant :
 * public/sprites/ratounet.png remplace le placeholder.
 */
export const ENEMIES = {
  ratounet: { name: 'Ratounet', types: ['normal'], hp: 12, speed: 58, damage: 6, xp: 1, size: 0.9, knockback: 1 },
  piafou: { name: 'Piafou', types: ['vol'], hp: 8, speed: 82, damage: 5, xp: 1, size: 0.85, knockback: 1.2 },
  chenillo: { name: 'Chenillo', types: ['plante'], hp: 20, speed: 42, damage: 7, xp: 2, size: 0.95, knockback: 0.9 },
  fantomiou: { name: 'Fantômiou', types: ['spectre'], hp: 22, speed: 68, damage: 8, xp: 2, size: 1, knockback: 0.8 },
  cailloux: { name: 'Cailloux', types: ['roche'], hp: 45, speed: 34, damage: 11, xp: 4, size: 1.15, knockback: 0.4 },
} as const satisfies Record<string, EnemyDef>;

export type EnemyId = keyof typeof ENEMIES;

export function getEnemy(id: EnemyId): EnemyDef {
  return ENEMIES[id];
}
