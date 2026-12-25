import type { RarityId } from './rarities.config';

/**
 * Niveau de joueur (par compte) : on gagne de l'XP à la fin de chaque partie (Survie ou étape d'Aventure),
 * même perdue. 100 niveaux par prestige, 10 prestiges : 1 000 niveaux en tout.
 * Le niveau ne donne aucun bonus en partie : seulement des récompenses (pièces à chaque niveau,
 * un booster tous les 5 niveaux : Rare, Épique au niveau 25 ; à partir du niveau 50, Légendaire aux niveaux
 * finissant par 0 et Épique à ceux finissant par 5 ; Secret au niveau 100).
 */
export const PLAYER = {
  levels: 100,
  prestiges: 10,
  /** XP pour passer du niveau n au niveau n + 1 : xpBase + xpPerLevel × (n − 1) (40 au niveau 1, 634 au niveau 100). */
  xpBase: 40,
  xpPerLevel: 6,
  /** Pièces gagnées en atteignant le niveau n : (base + perLevel × n) × (1 + perPrestige × prestige). */
  gold: { base: 100, perLevel: 5, perPrestige: 0.25 },
  /** Passer un prestige : pièces × prestige atteint. */
  prestigeGold: 2500,
  /** Un booster tous les `boosterEvery` niveaux. */
  boosterEvery: 5,
  /** XP gagnée en fin de partie. */
  xp: {
    /** Survie : par minute survécue (× xpMult de la difficulté). */
    survivalPerMinute: 30,
    /** Par Pokémon sauvage vaincu (au plus `killsCap` comptés) et par boss vaincu. */
    perKill: 0.1,
    killsCap: 3000,
    perBoss: 15,
    /** Aventure : étape gagnée = base + perWorld × (monde − 1) + perStage × (étape − 1), × la région ; boss du milieu ×1,5, boss final ×2. */
    stageBase: 150,
    perWorld: 20,
    perStage: 5,
    /** Ligue : base + perLevel × (niveau − 1), × la région. */
    leagueBase: 500,
    leaguePerLevel: 100,
    /** Région : × (1 + perRegion × rang de la région) (Kanto ×1 … Unys ×2 ; en Hardcore, 5 rangs de plus : Kanto ×2,25 … Unys ×3,25). */
    perRegion: 0.25,
    /** Étape perdue : cette part de l'XP de victoire, au prorata des manches jouées. */
    lossShare: 0.5,
  },
};

/**
 * Boosters gagnés avec les niveaux : 5 cartes (10 pour celui de Noël), de la génération choisie dans le Booster Shop.
 * La rareté du booster est à la fois garantie (au moins une carte de cette rareté) et le maximum :
 * pas d'Épique dans un Booster Rare, pas de Légendaire dans un Booster Épique… La pitié du Booster Shop n'y compte pas.
 */
export type RewardBoosterId = 'classique' | 'epique' | 'legendaire' | 'secret' | 'noel';
export const REWARD_BOOSTERS: Record<RewardBoosterId, { name: string; /** Au moins une carte de cette rareté, et aucune au-dessus. */ rarity: RarityId; cards: number; color: number }> = {
  classique: { name: 'Booster Rare', rarity: 'rare', cards: 5, color: 0x42a5f5 },
  epique: { name: 'Booster Épique', rarity: 'epique', cards: 5, color: 0xb44dff },
  legendaire: { name: 'Booster Légendaire', rarity: 'legendaire', cards: 5, color: 0xffb300 },
  secret: { name: 'Booster Secret', rarity: 'secret', cards: 5, color: 0xff3a6a },
  // événement de Noël : toutes les générations, Épique ou mieux, sans maximum (voir XMAS_BOOSTER, event.config.ts)
  noel: { name: 'Booster de Noël', rarity: 'epique', cards: 10, color: 0x4fd080 },
};
/** Les boosters habituels (sans celui de Noël, réservé à son événement). */
export const REWARD_BOOSTER_IDS: RewardBoosterId[] = ['classique', 'epique', 'legendaire', 'secret'];

/** XP pour passer du niveau `level` au suivant. */
export function xpToNext(level: number): number {
  return PLAYER.xpBase + PLAYER.xpPerLevel * (level - 1);
}

/** XP d'un prestige complet (niveaux 1 à 100). */
export function xpPerPrestige(): number {
  let s = 0;
  for (let l = 1; l < PLAYER.levels; l++) s += xpToNext(l);
  return s + xpToNext(PLAYER.levels);
}

function round(n: number): number {
  const step = n < 500 ? 10 : 50;
  return Math.round(n / step) * step;
}

/** Récompense pour avoir atteint le niveau `level` dans le prestige `prestige`. */
export function levelReward(level: number, prestige: number): { gold: number; booster: RewardBoosterId | null } {
  const G = PLAYER.gold;
  const gold = round((G.base + G.perLevel * level) * (1 + G.perPrestige * prestige));
  let booster: RewardBoosterId | null = null;
  if (level % PLAYER.boosterEvery === 0) {
    if (level === PLAYER.levels) booster = 'secret';
    // à partir du niveau 50 : Légendaire aux niveaux finissant par 0, Épique à ceux finissant par 5
    else if (level >= 50) booster = level % 10 === 0 ? 'legendaire' : 'epique';
    else booster = level === 25 ? 'epique' : 'classique';
  }
  return { gold, booster };
}
