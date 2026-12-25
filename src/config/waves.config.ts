/**
 * Apparition des ennemis : ils arrivent de plus en plus vite et en groupes de plus en plus gros.
 * Leur force (PV, dégâts) monte toutes les 30 secondes : voir difficulty.config.ts.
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
   * à chaque nouvelle apparition. Pas concernés par le multiplicateur qui monte toutes les 30 secondes.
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
  /** Nombre d'ondes successives (1 par défaut). */
  novaWaves?: number;

  /** Charges enchaînées pour l'attaque au corps à corps (1 par défaut). */
  meleeCombo?: number;
  /** Attaque de zone n°3 (champions) : ligne d'explosions qui avance vers le joueur (0 = aucune). */
  lineEveryMs?: number;
  lineCount?: number;
  /**
   * Attaque signature (boss de l'Aventure, voir bossKits.config.ts) : intervalle et puissance
   * (0 boss d'étape, 1 boss du milieu de monde, 2 boss de fin de monde, 3 champion de la Ligue). Absente = aucune.
   */
  signatureEveryMs?: number;
  signatureLevel?: number;
  /** Boss de fin de monde : à mi-vie, il passe en phase 2 (attaque plus vite, signature aussitôt). */
  enrage?: boolean;
  /** Attaques de zone plus fournies (plus de cercles, d'anneaux, d'explosions) : 0 = normal. */
  zoneBonus: number;
  /** Renforts appelés par l'attaque `summon`. */
  summonCount: number;
}

export type BossRankId = 'micro' | 'mini' | 'boss' | 'champion';

export const BOSSES: Record<BossRankId, BossRank> = {
  // Boss des étapes de l'Aventure (manches 10 et 20) : une attaque de contact et une de zone, propres
  // à chaque Pokémon (bossKits.config.ts)
  micro: {
    label: 'BOSS',
    everyMinutes: 0,
    hp: 700,
    damage: 14,
    sizeMult: 1.35,
    speedMult: 1,
    xp: 25,
    coins: 5,
    meleeEveryMs: 4200,
    aimMs: 700,
    dashMs: 500,
    dashSpeedMult: 3.6,
    slamRadiusMult: 2.2,
    slamDamageMult: 1.1,
    zoneEveryMs: 7000,
    zoneCount: 3,
    zoneRadius: 40,
    zoneDelayMs: 1200,
    zoneDamageMult: 0.7,
    novaEveryMs: 0,
    novaShots: 10,
    novaSpeed: 150,
    novaDamageMult: 0.5,
    lineCount: 6,
    signatureEveryMs: 11000,
    signatureLevel: 0,
    zoneBonus: 0,
    summonCount: 3,
  },
  mini: {
    label: 'BOSS',
    everyMinutes: 2.5,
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
    novaShots: 10,
    novaSpeed: 160,
    novaDamageMult: 0.5,
    lineCount: 6,
    signatureEveryMs: 10000,
    signatureLevel: 1,
    zoneBonus: 0,
    summonCount: 4,
  },
  boss: {
    label: 'BOSS',
    everyMinutes: 5,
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
    lineCount: 7,
    signatureEveryMs: 9500,
    signatureLevel: 2,
    enrage: true,
    zoneBonus: 1,
    summonCount: 5,
  },
  // Champion de la Ligue : charges enchaînées, beaucoup de zones, double onde, ligne d'explosions ; son attaque
  // signature (leagueBoss.config.ts) lui sert d'attaque ultime. Les Maîtres ont en plus une phase 2.
  champion: {
    label: 'CHAMPION',
    everyMinutes: 0,
    hp: 16000,
    damage: 55,
    sizeMult: 2.6,
    speedMult: 1,
    xp: 400,
    coins: 60,
    meleeEveryMs: 4200,
    aimMs: 650,
    dashMs: 550,
    dashSpeedMult: 4.6,
    slamRadiusMult: 2.8,
    slamDamageMult: 1.3,
    meleeCombo: 2,
    zoneEveryMs: 5800,
    zoneCount: 7,
    zoneRadius: 62,
    zoneDelayMs: 1000,
    zoneDamageMult: 0.8,
    novaEveryMs: 6400,
    novaShots: 20,
    novaSpeed: 190,
    novaDamageMult: 0.6,
    novaWaves: 2,
    lineEveryMs: 8000,
    lineCount: 9,
    signatureEveryMs: 11000,
    signatureLevel: 3,
    zoneBonus: 2,
    summonCount: 6,
  },
};
