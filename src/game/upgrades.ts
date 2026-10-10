import { ATTACKS, attackMaxLevel, type AttackId } from '../config/attacks.config';
import { GAME } from '../config/game.config';
import { PASSIVES, type PassiveId } from '../config/passives.config';
import type { Rng } from '../utils/random';

/** Ce que le joueur possède pendant la partie : id → niveau. */
export interface Loadout {
  attacks: Partial<Record<AttackId, number>>;
  passives: Partial<Record<PassiveId, number>>;
}

export type UpgradeOption =
  | { kind: 'attack-new'; id: AttackId }
  | { kind: 'attack-up'; id: AttackId; toLevel: number }
  | { kind: 'passive-new'; id: PassiveId }
  | { kind: 'passive-up'; id: PassiveId; toLevel: number }
  | { kind: 'heal' };

/** Poids relatifs : améliorer ce qu'on a est un peu plus fréquent que découvrir. */
const WEIGHTS: Record<UpgradeOption['kind'], number> = {
  'attack-new': 1,
  'attack-up': 1.3,
  'passive-new': 0.9,
  'passive-up': 1,
  heal: 1,
};

export function availableOptions(loadout: Loadout): UpgradeOption[] {
  const out: UpgradeOption[] = [];
  const ownedAttacks = Object.keys(loadout.attacks) as AttackId[];
  const ownedPassives = Object.keys(loadout.passives) as PassiveId[];

  for (const id of ownedAttacks) {
    const lvl = loadout.attacks[id] ?? 0;
    if (lvl < attackMaxLevel(id)) out.push({ kind: 'attack-up', id, toLevel: lvl + 1 });
  }
  if (ownedAttacks.length < GAME.maxAttacks) {
    for (const id of Object.keys(ATTACKS) as AttackId[]) {
      if (!(id in loadout.attacks) && ATTACKS[id].learnable) out.push({ kind: 'attack-new', id });
    }
  }
  for (const id of ownedPassives) {
    const lvl = loadout.passives[id] ?? 0;
    if (lvl < PASSIVES[id].maxLevel) out.push({ kind: 'passive-up', id, toLevel: lvl + 1 });
  }
  if (ownedPassives.length < GAME.maxPassives) {
    for (const id of Object.keys(PASSIVES) as PassiveId[]) {
      if (!(id in loadout.passives)) out.push({ kind: 'passive-new', id });
    }
  }
  return out;
}

/** Tire `count` choix différents. S'il ne reste rien à améliorer, propose un soin. */
export function pickChoices(loadout: Loadout, count: number, rng: Rng = Math.random): UpgradeOption[] {
  const pool = availableOptions(loadout);
  const picked: UpgradeOption[] = [];
  while (picked.length < count && pool.length > 0) {
    let total = 0;
    for (const o of pool) total += WEIGHTS[o.kind];
    let r = rng() * total;
    let index = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      r -= WEIGHTS[pool[i].kind];
      if (r < 0) {
        index = i;
        break;
      }
    }
    picked.push(pool.splice(index, 1)[0]);
  }
  if (picked.length < count) picked.push({ kind: 'heal' });
  return picked;
}

export interface OptionView {
  title: string;
  tag: string;
  desc: string;
  /** Couleur de l'icône. */
  color: number;
  /** Texture (attaques) ou symbole (passifs, soin). */
  texture?: string;
  glyph?: string;
}

/** Texte et icône d'un choix, pour l'écran de level-up. */
export function describeOption(o: UpgradeOption, typeColor: (type: string) => number): OptionView {
  switch (o.kind) {
    case 'attack-new': {
      const a = ATTACKS[o.id];
      return { title: a.name, tag: 'NOUVELLE ATTAQUE', desc: a.description, color: typeColor(a.type), texture: `proj_${a.type}` };
    }
    case 'attack-up': {
      const a = ATTACKS[o.id];
      const max = o.toLevel === attackMaxLevel(o.id);
      return {
        title: a.name,
        tag: max ? `NIV. ${o.toLevel} (MAX)` : `NIV. ${o.toLevel}`,
        desc: a.levels[o.toLevel - 2].desc,
        color: typeColor(a.type),
        texture: `proj_${a.type}`,
      };
    }
    case 'passive-new':
    case 'passive-up': {
      const p = PASSIVES[o.id];
      const lvl = o.kind === 'passive-new' ? 1 : o.toLevel;
      return {
        title: p.name,
        tag: o.kind === 'passive-new' ? 'NOUVEAU PASSIF' : lvl === p.maxLevel ? `NIV. ${lvl} (MAX)` : `NIV. ${lvl}`,
        desc: p.desc,
        color: p.color,
        glyph: p.icon,
      };
    }
    case 'heal':
      return { title: 'Baie Oran', tag: 'SOIN', desc: `Récupère ${Math.round(GAME.fallbackHealPct * 100)} % des PV max`, color: 0x4a7dff, glyph: '●' };
  }
}
