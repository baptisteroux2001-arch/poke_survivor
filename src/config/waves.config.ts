/**
 * Apparition des ennemis : la difficulté monte en continu avec le temps.
 * Les Pokémon de chaque carte sont dans maps.config.ts, les multiplicateurs de difficulté dans difficulty.config.ts.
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
  /** +X PV par minute écoulée (0.2 = +20 % par minute). S'applique aussi aux boss. */
  hpGrowthPerMinute: 0.22,
  /** +X dégâts par minute écoulée. */
  damageGrowthPerMinute: 0.08,
  /** Distance d'apparition autour du joueur (juste hors de l'écran). */
  spawnDistance: 600,
  /** Au-delà, un ennemi est replacé devant le joueur. */
  despawnDistance: 1100,
};

export interface BossRank {
  label: string;
  /** Arrive toutes les N minutes (les minutes du boss l'emportent sur celles du mini-boss). */
  everyMinutes: number;
  /** PV et dégâts de base, multipliés par la croissance du temps et la difficulté. */
  hp: number;
  damage: number;
  /** Taille et vitesse par rapport au Pokémon sauvage normal. */
  sizeMult: number;
  speedMult: number;
  /** Récompenses : grosse gemme d'XP et pièces. Un coffre est toujours lâché. */
  xp: number;
  coins: number;
  /** Charge : s'arrête (visée) puis fonce tout droit. */
  chargeEveryMs: number;
  aimMs: number;
  dashMs: number;
  dashSpeedMult: number;
  /** Onde de projectiles (0 = aucune). */
  novaEveryMs: number;
  novaShots: number;
  novaSpeed: number;
  /** Dégâts d'un projectile = dégâts du boss × ce facteur. */
  novaDamageMult: number;
}

export const BOSSES: Record<'mini' | 'boss', BossRank> = {
  mini: {
    label: 'MINI-BOSS',
    everyMinutes: 5,
    hp: 1400,
    damage: 16,
    sizeMult: 1.7,
    speedMult: 0.95,
    xp: 60,
    coins: 12,
    chargeEveryMs: 4500,
    aimMs: 700,
    dashMs: 550,
    dashSpeedMult: 4,
    novaEveryMs: 0,
    novaShots: 0,
    novaSpeed: 0,
    novaDamageMult: 0,
  },
  boss: {
    label: 'BOSS',
    everyMinutes: 10,
    hp: 4500,
    damage: 26,
    sizeMult: 2.3,
    speedMult: 0.9,
    xp: 200,
    coins: 30,
    chargeEveryMs: 5500,
    aimMs: 800,
    dashMs: 600,
    dashSpeedMult: 4.2,
    novaEveryMs: 6500,
    novaShots: 14,
    novaSpeed: 170,
    novaDamageMult: 0.6,
  },
};
