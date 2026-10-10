import type { Modifiers } from '../game/stats';

export interface PassiveDef {
  name: string;
  /** Texte affiché sur la carte (effet d'UN niveau). */
  desc: string;
  maxLevel: number;
  /** Bonus ajoutés à chaque niveau. */
  perLevel: Partial<Modifiers>;
  /** Symbole et couleur de l'icône. */
  icon: string;
  color: number;
}

export const PASSIVES = {
  vitesse: { name: 'Agilité', desc: '+10 % vitesse de déplacement', maxLevel: 5, perLevel: { moveSpeedPct: 0.1 }, icon: '»', color: 0x4dd0e1 },
  pv_max: { name: 'Robustesse', desc: '+15 % PV max', maxLevel: 5, perLevel: { maxHpPct: 0.15 }, icon: '♥', color: 0xe53935 },
  regen: { name: 'Régénération', desc: '+0,6 PV / seconde', maxLevel: 5, perLevel: { regen: 0.6 }, icon: '+', color: 0x66bb6a },
  aimant: { name: 'Aimant', desc: '+35 % rayon de ramassage', maxLevel: 5, perLevel: { magnetPct: 0.35 }, icon: 'U', color: 0x90a4ae },
  recharge: { name: 'Concentration', desc: '-8 % temps de recharge', maxLevel: 5, perLevel: { cooldownPct: 0.08 }, icon: '◷', color: 0xffca28 },
  critique: { name: 'Précision', desc: '+5 % chance de critique', maxLevel: 5, perLevel: { critChance: 0.05 }, icon: '✦', color: 0xff7043 },
} as const satisfies Record<string, PassiveDef>;

export type PassiveId = keyof typeof PASSIVES;

export function getPassive(id: PassiveId): PassiveDef {
  return PASSIVES[id];
}
