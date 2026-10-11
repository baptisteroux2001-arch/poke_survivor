/**
 * Apparition des ennemis : ils arrivent de plus en plus vite et en groupes de plus en plus gros.
 * Leur force (PV, dégâts) monte par paliers de 3 minutes : voir difficulty.config.ts.
 * Les Pokémon de chaque carte sont dans maps.config.ts.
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
  /** Distance d'apparition autour du joueur (juste hors de l'écran). */
  spawnDistance: 600,
  /** Au-delà, un ennemi est replacé devant le joueur. */
  despawnDistance: 1100,
};

export interface BossRank {
  label: string;
  /** Arrive toutes les N minutes (les minutes du boss l'emportent sur celles du mini-boss). */
  everyMinutes: number;
  /**
   * PV et dégâts de la 1re apparition (× la difficulté). Ensuite × `bossGrowth` de la difficulté
   * à chaque nouvelle apparition. Pas concernés par le multiplicateur qui monte toutes les 3 min.
   */
  hp: number;
  damage: number;
  /** Taille et vitesse par rapport au Pokémon sauvage normal. */
  sizeMult: number;
  speedMult: number;
  /** Récompenses : grosse gemme d'XP et pièces. Un coffre est toujours lâché. */
  xp: number;
  coins: number;

  /**
   * Attaque au corps à corps : s'il est loin, il vise (ligne rouge) puis charge ;
   * s'il est près, il prend son élan (cercle rouge). Puis il frappe le sol autour de lui.
   */
  meleeEveryMs: number;
  aimMs: number;
  dashMs: number;
  dashSpeedMult: number;
  /** Rayon de la frappe = rayon du boss × ce facteur ; dégâts = dégâts du boss × slamDamageMult. */
  slamRadiusMult: number;
  slamDamageMult: number;

  /** Attaque de zone n°1 : cercles rouges au sol autour du joueur, qui explosent après un délai. */
  zoneEveryMs: number;
  zoneCount: number;
  zoneRadius: number;
  zoneDelayMs: number;
  zoneDamageMult: number;

  /** Attaque de zone n°2 (boss seulement, 0 = aucune) : onde de projectiles tout autour. */
  novaEveryMs: number;
  novaShots: number;
  novaSpeed: number;
  novaDamageMult: number;
}

export const BOSSES: Record<'mini' | 'boss', BossRank> = {
  mini: {
    label: 'MINI-BOSS',
    everyMinutes: 5,
    hp: 3000,
    damage: 22,
    sizeMult: 1.7,
    speedMult: 0.95,
    xp: 60,
    coins: 12,
    meleeEveryMs: 4500,
    aimMs: 700,
    dashMs: 550,
    dashSpeedMult: 4,
    slamRadiusMult: 2.4,
    slamDamageMult: 1.2,
    zoneEveryMs: 6500,
    zoneCount: 3,
    zoneRadius: 46,
    zoneDelayMs: 1100,
    zoneDamageMult: 0.8,
    novaEveryMs: 0,
    novaShots: 0,
    novaSpeed: 0,
    novaDamageMult: 0,
  },
  boss: {
    label: 'BOSS',
    everyMinutes: 10,
    hp: 15000,
    damage: 50,
    sizeMult: 2.3,
    speedMult: 0.9,
    xp: 200,
    coins: 30,
    meleeEveryMs: 5000,
    aimMs: 800,
    dashMs: 600,
    dashSpeedMult: 4.2,
    slamRadiusMult: 2.6,
    slamDamageMult: 1.3,
    zoneEveryMs: 7500,
    zoneCount: 5,
    zoneRadius: 58,
    zoneDelayMs: 1100,
    zoneDamageMult: 0.8,
    novaEveryMs: 6500,
    novaShots: 14,
    novaSpeed: 170,
    novaDamageMult: 0.6,
  },
};
