import type { Modifiers } from '../game/stats';

/**
 * Entraînement : améliorations permanentes achetées avec les pièces.
 * Elles s'appliquent à tous les Pokémon, au début de chaque partie.
 * Les prix sont des chiffres ronds qui montent vite : on ne maximise pas tout en quelques parties.
 */
export interface TrainingDef {
  name: string;
  /** Effet d'un rang (texte). */
  desc: string;
  /** Bonus de chaque rang (mêmes clés que les objets). */
  perRank: Partial<Modifiers>;
  /** Relances supplémentaires au début de la partie, par rang. */
  rerollsPerRank?: number;
  /** Prix de chaque rang (costs[0] = rang 1). Sa longueur donne le nombre de rangs. */
  costs: readonly number[];
  /** Icône (public/sprites/items/<icon>.png) ou symbole. */
  icon?: string;
  glyph?: string;
  color: number;
}

/**
 * Barèmes de prix (pièces). Les premiers rangs restent bon marché ; les derniers coûtent jusqu'à 50 % de plus
 * qu'avant, pour que l'entraînement complet (~120 000 pièces) dure jusqu'à Hoenn et Sinnoh.
 */
const PRIX_10 = [40, 80, 180, 350, 600, 950, 1300, 2100, 2900, 4500] as const;
const PRIX_10_CHER = [60, 130, 300, 450, 750, 1200, 1700, 2500, 3600, 5200] as const;
const PRIX_5 = [80, 200, 500, 1100, 2200] as const;
const PRIX_3 = [300, 1000, 3000] as const;

export const TRAINING = {
  attaque: { name: 'Attaque', desc: '+4 % dégâts', perRank: { damagePct: 0.04 }, costs: PRIX_10, icon: 'bandeau_choix', color: 0xe53935 },
  defense: { name: 'Défense', desc: '+5 % défense', perRank: { defensePct: 0.05 }, costs: PRIX_10, icon: 'evoluroc', color: 0xab47bc },
  pv: { name: 'PV max', desc: '+5 % PV max', perRank: { maxHpPct: 0.05 }, costs: PRIX_10, icon: 'baie_sitrus', color: 0xffb300 },
  vitesse_attaque: { name: "Vitesse d'attaque", desc: '+3 % vitesse d\'attaque', perRank: { cooldownPct: 0.03 }, costs: PRIX_10_CHER, icon: 'vive_griffe', color: 0xffca28 },
  vitesse: { name: 'Vitesse', desc: '+3 % vitesse de déplacement', perRank: { moveSpeedPct: 0.03 }, costs: PRIX_10, icon: 'mouchoir_choix', color: 0x4dd0e1 },
  critique: { name: 'Chance de critique', desc: '+2 % chance de critique', perRank: { critChance: 0.02 }, costs: PRIX_10_CHER, icon: 'lentilscope', color: 0xff7043 },
  degats_critiques: { name: 'Dégâts critiques', desc: '+6 % dégâts critiques', perRank: { critDamagePct: 0.06 }, costs: PRIX_10_CHER, icon: 'ceinture_pro', color: 0x8d6e63 },
  regeneration: { name: 'Régénération', desc: '+0,1 PV / seconde', perRank: { regen: 0.1 }, costs: PRIX_5, icon: 'restes', color: 0x66bb6a },
  chance: { name: 'Chance', desc: '+1 chance : meilleurs choix et plus de butin', perRank: { luck: 1 }, costs: PRIX_5, icon: 'trefle', color: 0x43a047 },
  experience: { name: 'Expérience', desc: '+5 % XP', perRank: { xpGainPct: 0.05 }, costs: PRIX_5, icon: 'oeuf_chance', color: 0xfff9c4 },
  fortune: { name: 'Fortune', desc: '+5 % pièces', perRank: { coinGainPct: 0.05 }, costs: PRIX_5, icon: 'piece_rune', color: 0xffd54f },
  relance: { name: 'Relance', desc: '+1 relance des choix par partie', perRank: {}, rerollsPerRank: 1, costs: PRIX_3, glyph: '↻', color: 0x4fc3f7 },
} as const satisfies Record<string, TrainingDef>;

export type TrainingId = keyof typeof TRAINING;

export function trainingRanks(id: TrainingId): number {
  return TRAINING[id].costs.length;
}

/** Prix du prochain rang (null au rang max). */
export function trainingCost(id: TrainingId, rank: number): number | null {
  const t: TrainingDef = TRAINING[id];
  return rank < t.costs.length ? t.costs[rank] : null;
}
