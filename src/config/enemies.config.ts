import type { PokemonId } from './pokemon.config';
import type { TypeId } from './types.config';

export interface EnemyDef {
  hp: number;
  /** Pixels / seconde. */
  speed: number;
  /** Dégâts au contact. */
  damage: number;
  /** XP de la gemme lâchée. */
  xp: number;
  /** Taille (multiplie GAME.sprites.enemyScale). */
  size: number;
  /** Recul subi quand on le touche (1 = normal, 0 = aucun). */
  knockback: number;
  /** Types (par défaut : ceux du Pokémon dans pokemon.config.ts). */
  types?: readonly TypeId[];
}

/**
 * Pokémon sauvages. La clé est l'id du Pokémon (son sprite et ses types viennent de
 * pokemon.config.ts). Les vagues piocheront dans les communs / peu communs de chaque zone.
 */
export const ENEMIES = {
  roucool: { hp: 10, speed: 80, damage: 5, xp: 1, size: 0.9, knockback: 1.2 },
  magicarpe: { hp: 8, speed: 52, damage: 4, xp: 1, size: 0.85, knockback: 1.3 },
  tentacool: { hp: 18, speed: 55, damage: 7, xp: 2, size: 0.9, knockback: 1 },
  fantominus: { hp: 20, speed: 68, damage: 8, xp: 2, size: 0.9, knockback: 0.8 },
  voltorbe: { hp: 14, speed: 95, damage: 9, xp: 2, size: 1, knockback: 1 },
  machoc: { hp: 30, speed: 45, damage: 10, xp: 3, size: 0.9, knockback: 0.6 },
  racaillou: { hp: 42, speed: 34, damage: 11, xp: 4, size: 1, knockback: 0.4 },
} as const satisfies Partial<Record<PokemonId, EnemyDef>>;

export type EnemyId = keyof typeof ENEMIES;

export function getEnemy(id: EnemyId): EnemyDef {
  return ENEMIES[id];
}
