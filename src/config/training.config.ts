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

/**
 * Prestiges de l'entraînement : quand les 12 améliorations sont toutes au rang max, on peut passer un prestige.
 * Toutes les améliorations repartent au rang 0, et on gagne pour de bon un bonus passif sur tous les Pokémon.
 * À chaque prestige, le bonus grandit et les prix de l'entraînement montent.
 *
 * Équilibrage : chaque prestige donne 1/10 d'un entraînement complet, dans chaque catégorie. Au prestige 10,
 * le bonus permanent vaut donc un entraînement complet (par exemple +40 % de dégâts) ; avec l'entraînement
 * racheté par-dessus, un Pokémon a ×2 l'effet de l'entraînement, pas plus.
 */
export const TRAINING_PRESTIGE = {
  max: 10,
  /** Prix de l'entraînement × (1 + costStep × prestige) : ×1,25 au prestige 1 … ×3,5 au prestige 10. */
  costStep: 0.25,
  /** Bonus passif gagné à chaque prestige, par amélioration : (bonus du rang max) / max. */
  perPrestige: Object.fromEntries(
    (Object.keys(TRAINING) as TrainingId[]).map((id) => {
      const t: TrainingDef = TRAINING[id];
      return [id, Object.fromEntries(Object.entries(t.perRank).map(([k, v]) => [k, ((v as number) * t.costs.length) / 10]))];
    }),
  ) as Record<TrainingId, Partial<Modifiers>>,
};

/** Relances en plus au prestige `p` : celles de la Relance au max (3) au prestige 10, une tous les 3 ou 4 prestiges. */
export function prestigeRerolls(p: number): number {
  const t: TrainingDef = TRAINING.relance;
  return Math.floor(((t.rerollsPerRank ?? 0) * t.costs.length * Math.max(0, Math.min(p, TRAINING_PRESTIGE.max))) / TRAINING_PRESTIGE.max);
}

/** Multiplicateur des prix de l'entraînement au prestige `p`. */
export function prestigeCostMult(p: number): number {
  return 1 + TRAINING_PRESTIGE.costStep * Math.max(0, p);
}

/** Arrondit un prix à un chiffre rond (5 sous 100, 10 sous 1 000, 50 au-dessus). */
export function roundPrice(n: number): number {
  const step = n < 100 ? 5 : n < 1000 ? 10 : 50;
  return Math.round(n / step) * step;
}

/** Prix du prochain rang au prestige `p` (null au rang max). */
export function trainingCostAt(id: TrainingId, rank: number, p: number): number | null {
  const c = trainingCost(id, rank);
  return c === null ? null : roundPrice(c * prestigeCostMult(p));
}
