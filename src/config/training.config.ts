import type { Modifiers } from '../game/stats';

/**
 * Entraînement : améliorations permanentes achetées avec les pièces.
 * Elles s'appliquent à tous les Pokémon, au début de chaque partie.
 * Coût du rang r → r+1 = round(baseCost × costGrowth^r).
 */
export interface TrainingDef {
  name: string;
  /** Effet d'un rang (texte). */
  desc: string;
  ranks: number;
  /** Bonus de chaque rang (mêmes clés que les objets). */
  perRank: Partial<Modifiers>;
  /** Relances supplémentaires au début de la partie, par rang. */
  rerollsPerRank?: number;
  baseCost: number;
  costGrowth: number;
  /** Icône (public/sprites/items/<icon>.png) ou symbole. */
  icon?: string;
  glyph?: string;
  color: number;
}

export const TRAINING = {
  attaque: { name: 'Attaque', desc: '+4 % dégâts', ranks: 10, perRank: { damagePct: 0.04 }, baseCost: 30, costGrowth: 1.35, icon: 'bandeau_choix', color: 0xe53935 },
  defense: { name: 'Défense', desc: '+5 % défense', ranks: 10, perRank: { defensePct: 0.05 }, baseCost: 30, costGrowth: 1.35, icon: 'evoluroc', color: 0xab47bc },
  pv: { name: 'PV max', desc: '+5 % PV max', ranks: 10, perRank: { maxHpPct: 0.05 }, baseCost: 30, costGrowth: 1.35, icon: 'baie_sitrus', color: 0xffb300 },
  vitesse_attaque: { name: "Vitesse d'attaque", desc: '+3 % vitesse d\'attaque', ranks: 10, perRank: { cooldownPct: 0.03 }, baseCost: 40, costGrowth: 1.4, icon: 'vive_griffe', color: 0xffca28 },
  vitesse: { name: 'Vitesse', desc: '+3 % vitesse de déplacement', ranks: 10, perRank: { moveSpeedPct: 0.03 }, baseCost: 30, costGrowth: 1.35, icon: 'mouchoir_choix', color: 0x4dd0e1 },
  critique: { name: 'Chance de critique', desc: '+2 % chance de critique', ranks: 10, perRank: { critChance: 0.02 }, baseCost: 40, costGrowth: 1.4, icon: 'lentilscope', color: 0xff7043 },
  degats_critiques: { name: 'Dégâts critiques', desc: '+10 % dégâts critiques', ranks: 10, perRank: { critDamagePct: 0.1 }, baseCost: 40, costGrowth: 1.4, icon: 'ceinture_pro', color: 0x8d6e63 },
  regeneration: { name: 'Régénération', desc: '+0,1 PV / seconde', ranks: 5, perRank: { regen: 0.1 }, baseCost: 50, costGrowth: 1.5, icon: 'restes', color: 0x66bb6a },
  aimant: { name: 'Aimant', desc: '+10 % rayon de ramassage', ranks: 5, perRank: { magnetPct: 0.1 }, baseCost: 25, costGrowth: 1.4, icon: 'aimant', color: 0x90a4ae },
  experience: { name: 'Expérience', desc: '+5 % XP', ranks: 5, perRank: { xpGainPct: 0.05 }, baseCost: 50, costGrowth: 1.5, icon: 'oeuf_chance', color: 0xfff9c4 },
  fortune: { name: 'Fortune', desc: '+5 % pièces', ranks: 5, perRank: { coinGainPct: 0.05 }, baseCost: 50, costGrowth: 1.5, icon: 'piece_rune', color: 0xffd54f },
  relance: { name: 'Relance', desc: '+1 relance des choix par partie', ranks: 3, perRank: {}, rerollsPerRank: 1, baseCost: 80, costGrowth: 2, glyph: '↻', color: 0x4fc3f7 },
} as const satisfies Record<string, TrainingDef>;

export type TrainingId = keyof typeof TRAINING;

/** Prix du prochain rang (null au rang max). */
export function trainingCost(id: TrainingId, rank: number): number | null {
  const t: TrainingDef = TRAINING[id];
  if (rank >= t.ranks) return null;
  return Math.round(t.baseCost * Math.pow(t.costGrowth, rank));
}
