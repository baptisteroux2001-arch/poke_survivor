import type { EnemyId } from './enemies.config';

/**
 * Apparition des ennemis (version simple de l'étape 1 : la difficulté monte
 * en continu avec le temps). Les vraies vagues, mini-boss et boss arrivent à l'étape 2.
 */
export const SPAWN = {
  /** Temps entre deux apparitions au début (ms). */
  startInterval: 800,
  /** Temps minimal entre deux apparitions (ms). */
  minInterval: 70,
  /** L'intervalle est multiplié par ce facteur à chaque minute. */
  intervalFactorPerMinute: 0.75,
  /** Taille des groupes qui apparaissent ensemble : start + perMinute × minutes. */
  groupStart: 1.5,
  groupPerMinute: 0.7,
  /** Nombre maximal d'ennemis vivants à l'écran. */
  maxEnemies: 450,
  /** +X PV par minute écoulée (0.2 = +20 % par minute). */
  hpGrowthPerMinute: 0.22,
  /** +X dégâts par minute écoulée. */
  damageGrowthPerMinute: 0.08,
  /** Distance d'apparition autour du joueur (juste hors de l'écran). */
  spawnDistance: 600,
  /** Au-delà, un ennemi est replacé devant le joueur. */
  despawnDistance: 1100,
  /** Ennemis possibles : poids relatif et minute d'apparition. */
  pool: [
    { enemy: 'roucool', weight: 6, fromMinute: 0 },
    { enemy: 'magicarpe', weight: 4, fromMinute: 0 },
    { enemy: 'tentacool', weight: 4, fromMinute: 1 },
    { enemy: 'voltorbe', weight: 3, fromMinute: 2 },
    { enemy: 'fantominus', weight: 3, fromMinute: 3 },
    { enemy: 'machoc', weight: 3, fromMinute: 4 },
    { enemy: 'racaillou', weight: 2, fromMinute: 5 },
  ] satisfies { enemy: EnemyId; weight: number; fromMinute: number }[],
};
