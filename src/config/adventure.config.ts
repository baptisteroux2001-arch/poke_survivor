import type { EnemyId } from './enemies.config';
import type { MapId } from './maps.config';

/**
 * Mode Aventure : 8 mondes de 10 étapes (1-1 … 8-10), puis la Ligue (5 niveaux).
 * Chaque étape se joue en `rounds` manches de `roundSeconds` secondes :
 * - manche 10 : un micro-boss ;
 * - manche 20 : le boss de l'étape (micro-boss, mini-boss à l'étape 5, boss du monde à l'étape 10).
 *   L'étape est gagnée quand ce boss est vaincu.
 * La difficulté monte d'étape en étape (index global g = 0 pour 1-1 … 79 pour 8-10),
 * et un peu de manche en manche.
 */
export const ADVENTURE = {
  rounds: 20,
  roundSeconds: 15,
  microRound: 10,
  stagesPerWorld: 10,
  miniStage: 5,
  finalStage: 10,

  /** Pokémon sauvages : PV × (1 + hpPerStage × g), dégâts × (1 + damagePerStage × g). */
  hpPerStage: 0.035,
  damagePerStage: 0.025,
  /** Dans une étape, chaque manche ajoute ce pourcentage (manche 1 = rien). */
  hpPerRound: 0.025,
  damagePerRound: 0.012,

  /** PV et dégâts de base des boss de l'Aventure (× le multiplicateur de l'étape). */
  bosses: {
    micro: { hp: 700, damage: 14 },
    mini: { hp: 2500, damage: 22 },
    boss: { hp: 6000, damage: 38 },
    champion: { hp: 16000, damage: 55 },
  },

  /** Pièces pour une étape gagnée (1re fois) : base + perStage × g ; × miniMult / finalMult ; rejouer : × replayMult. */
  rewards: { base: 30, perStage: 8, miniMult: 1.5, finalMult: 2.5, replayMult: 0.4 },
};

export interface WorldDef {
  map: MapId;
  /** Badge gagné en finissant le monde. */
  badge: { name: string; color: number; shape: BadgeShape };
  /** Micro-boss (manche 10, et manche 20 des étapes normales), pris dans l'ordre. */
  micro: EnemyId[];
  /** Mini-boss de l'étape 5 et boss de fin de l'étape 10. */
  mini: EnemyId;
  final: EnemyId;
}

export type BadgeShape = 'feuille' | 'goutte' | 'soleil' | 'eclair' | 'roc' | 'flamme' | 'oeil' | 'croc';

/** Les 8 mondes, dans l'ordre de l'aventure. Les Pokémon sauvages sont ceux de la carte (maps.config.ts). */
export const WORLDS: WorldDef[] = [
  { map: 'prairie', badge: { name: 'Badge Feuille', color: 0x66bb6a, shape: 'feuille' }, micro: ['roucoups', 'machoc'], mini: 'roucarnage', final: 'ronflex' },
  { map: 'ocean', badge: { name: 'Badge Cascade', color: 0x42a5f5, shape: 'goutte' }, micro: ['staross', 'carabaffe'], mini: 'lokhlass', final: 'tortank' },
  { map: 'desert', badge: { name: 'Badge Soleil', color: 0xffa726, shape: 'soleil' }, micro: ['insecateur', 'kadabra'], mini: 'feunard', final: 'mackogneur' },
  { map: 'centrale', badge: { name: 'Badge Foudre', color: 0xffd54f, shape: 'eclair' }, micro: ['electrode', 'voltali'], mini: 'raichu', final: 'elektek' },
  { map: 'roche', badge: { name: 'Badge Roche', color: 0xa1887f, shape: 'roc' }, micro: ['gravalanch', 'machopeur'], mini: 'ptera', final: 'grolem' },
  { map: 'volcan', badge: { name: 'Badge Volcan', color: 0xef5350, shape: 'flamme' }, micro: ['magmar', 'reptincel'], mini: 'arcanin', final: 'dracaufeu' },
  { map: 'tour', badge: { name: 'Badge Spectre', color: 0x9575cd, shape: 'oeil' }, micro: ['spectrum', 'kadabra'], mini: 'ectoplasma', final: 'alakazam' },
  { map: 'antre', badge: { name: 'Badge Dragon', color: 0x26c6da, shape: 'croc' }, micro: ['draco', 'ptera'], mini: 'leviator', final: 'dracolosse' },
];

export interface LeagueLevel {
  /** Titre du combat. */
  title: string;
  /** Carte sur laquelle se joue le niveau. */
  map: MapId;
  /** Boss de la manche 10 (rang mini-boss) et champion de la manche 20. */
  guard: EnemyId;
  champion: EnemyId;
  reward: number;
}

/**
 * La Ligue : débloquée avec les 8 badges. 5 niveaux de 20 manches, chacun terminé par un champion
 * (beaucoup d'attaques de zone et de corps à corps). Les ennemis y sont plus forts que dans le monde 8.
 */
export const LEAGUE = {
  /** Index global de difficulté du 1er niveau (le monde 8 s'arrête à 79), + stepPerLevel par niveau. */
  firstStage: 84,
  stepPerLevel: 4,
  levels: [
    { title: 'Conseil 4 — Glace', map: 'ocean', guard: 'lokhlass', champion: 'artikodin', reward: 400 },
    { title: 'Conseil 4 — Foudre', map: 'centrale', guard: 'elektek', champion: 'electhor', reward: 450 },
    { title: 'Conseil 4 — Feu', map: 'volcan', guard: 'arcanin', champion: 'sulfura', reward: 500 },
    { title: 'Conseil 4 — Psy', map: 'tour', guard: 'alakazam', champion: 'mewtwo', reward: 600 },
    { title: 'Maître de la Ligue', map: 'prairie', guard: 'dracolosse', champion: 'mew', reward: 1200 },
  ] as LeagueLevel[],
};

/** Index global de difficulté d'une étape (monde 1-8, étape 1-10). */
export function stageIndex(world: number, stage: number): number {
  return (world - 1) * ADVENTURE.stagesPerWorld + (stage - 1);
}

/** Multiplicateurs PV / dégâts des ennemis pour un index global (et une manche). */
export function adventureMult(g: number, round = 1): { hp: number; damage: number } {
  const r = Math.max(0, round - 1);
  return {
    hp: (1 + ADVENTURE.hpPerStage * g) * (1 + ADVENTURE.hpPerRound * r),
    damage: (1 + ADVENTURE.damagePerStage * g) * (1 + ADVENTURE.damagePerRound * r),
  };
}

/** Arrondit une récompense à un chiffre rond : à la dizaine sous 200, à 50 près au-dessus. */
export function roundReward(n: number): number {
  const step = n < 200 ? 10 : 50;
  return Math.max(step, Math.round(n / step) * step);
}

/** Pièces gagnées pour une étape (1re victoire ou partie rejouée), toujours un chiffre rond. */
export function stageReward(world: number, stage: number, firstClear: boolean): number {
  const R = ADVENTURE.rewards;
  const g = stageIndex(world, stage);
  let coins = R.base + R.perStage * g;
  if (stage === ADVENTURE.miniStage) coins *= R.miniMult;
  if (stage === ADVENTURE.finalStage) coins *= R.finalMult;
  return roundReward(firstClear ? coins : coins * R.replayMult);
}

export function leagueReward(level: number, firstClear: boolean): number {
  const r = LEAGUE.levels[level - 1]?.reward ?? 0;
  return roundReward(firstClear ? r : r * ADVENTURE.rewards.replayMult);
}
