import {
  ATTACKS,
  BONUSES,
  DRAW,
  EVOLUTIONS,
  PASSIVES,
  attackMaxLevel,
  type AttackId,
  type BonusId,
  type EvolutionDef,
  type PassiveId,
} from '../config/augments.config';
import { GAME } from '../config/game.config';
import { TYPES, type TypeId } from '../config/types.config';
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
  | { kind: 'evolve'; evo: EvolutionDef }
  | { kind: 'bonus'; id: BonusId };

export interface DrawContext {
  /** Types du Pokémon joué (les attaques de ces types sortent plus souvent). */
  playerTypes: readonly TypeId[];
  /** Points de chance (Trèfle). */
  luck: number;
}

/** Évolutions dont les conditions sont remplies (attaque au niveau max + passif possédé). */
export function readyEvolutions(lo: Loadout): EvolutionDef[] {
  return EVOLUTIONS.filter(
    (evo) => (lo.attacks[evo.from] ?? 0) >= attackMaxLevel(evo.from) && (lo.passives[evo.passive] ?? 0) > 0 && !(evo.to in lo.attacks),
  );
}

/**
 * Lien d'un choix avec une évolution :
 * - 'ready' : prendre ce choix rend l'évolution possible ;
 * - 'related' : ce choix fait partie d'une évolution dont on possède déjà l'autre moitié.
 */
export function evolutionHint(o: UpgradeOption, lo: Loadout): { level: 'ready' | 'related'; evo: EvolutionDef } | null {
  for (const evo of EVOLUTIONS) {
    if (evo.to in lo.attacks) continue;
    const hasPassive = (lo.passives[evo.passive] ?? 0) > 0;
    const atkLevel = lo.attacks[evo.from] ?? 0;
    const max = attackMaxLevel(evo.from);
    if (o.kind === 'attack-up' && o.id === evo.from && hasPassive) {
      return { level: o.toLevel >= max ? 'ready' : 'related', evo };
    }
    if (o.kind === 'attack-new' && o.id === evo.from && hasPassive) return { level: 'related', evo };
    if (o.kind === 'passive-new' && o.id === evo.passive && atkLevel > 0) {
      return { level: atkLevel >= max ? 'ready' : 'related', evo };
    }
  }
  return null;
}

/** Toutes les augmentations encore possibles. */
export function availableOptions(lo: Loadout): UpgradeOption[] {
  const out: UpgradeOption[] = [];
  const ownedAttacks = Object.keys(lo.attacks) as AttackId[];
  const ownedPassives = Object.keys(lo.passives) as PassiveId[];
  const evolved = new Set(EVOLUTIONS.filter((e) => e.to in lo.attacks).map((e) => e.from));

  for (const id of ownedAttacks) {
    const lvl = lo.attacks[id] ?? 0;
    if (lvl < attackMaxLevel(id)) out.push({ kind: 'attack-up', id, toLevel: lvl + 1 });
  }
  if (ownedAttacks.length < GAME.maxAttacks) {
    for (const id of Object.keys(ATTACKS) as AttackId[]) {
      if (!(id in lo.attacks) && !evolved.has(id) && ATTACKS[id].learnable) out.push({ kind: 'attack-new', id });
    }
  }
  for (const id of ownedPassives) {
    const lvl = lo.passives[id] ?? 0;
    if (lvl < PASSIVES[id].maxLevel) out.push({ kind: 'passive-up', id, toLevel: lvl + 1 });
  }
  if (ownedPassives.length < GAME.maxPassives) {
    for (const id of Object.keys(PASSIVES) as PassiveId[]) {
      if (!(id in lo.passives)) out.push({ kind: 'passive-new', id });
    }
  }
  return out;
}

function optionWeight(o: UpgradeOption, lo: Loadout, ctx: DrawContext): number {
  const w = DRAW.weights;
  let weight = 1;
  let good = false;
  switch (o.kind) {
    case 'attack-new':
      weight = w.attackNew;
      break;
    case 'attack-up':
      weight = w.attackUp;
      good = true;
      break;
    case 'passive-new':
      weight = w.passiveNew;
      break;
    case 'passive-up':
      weight = w.passiveUp;
      good = true;
      break;
    case 'evolve':
      return 100;
    case 'bonus':
      return BONUSES[o.id].weight;
  }
  if ((o.kind === 'attack-new' || o.kind === 'attack-up') && ctx.playerTypes.includes(ATTACKS[o.id].type)) weight *= DRAW.sameTypeMult;
  if (evolutionHint(o, lo)) {
    weight *= DRAW.evolutionHintMult;
    good = true;
  }
  if (good) weight *= 1 + ctx.luck * DRAW.luckMultPerPoint;
  return weight;
}

/** Tire `count` choix différents. Évolution prête = un choix garanti ; plus rien à améliorer = bonus. */
export function pickChoices(lo: Loadout, count: number, ctx: DrawContext, rng: Rng = Math.random): UpgradeOption[] {
  const picked: UpgradeOption[] = [];
  if (DRAW.evolutionAlwaysOffered) {
    for (const evo of readyEvolutions(lo)) if (picked.length < count) picked.push({ kind: 'evolve', evo });
  }

  const regular = availableOptions(lo);
  const pool: UpgradeOption[] = [...regular, ...(Object.keys(BONUSES) as BonusId[]).filter((id) => BONUSES[id].weight > 0).map((id) => ({ kind: 'bonus', id }) as UpgradeOption)];
  const weights = pool.map((o) => optionWeight(o, lo, ctx));

  while (picked.length < count && pool.length > 0) {
    let total = 0;
    for (const w of weights) total += w;
    if (total <= 0) break;
    let r = rng() * total;
    let index = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i];
      if (r < 0) {
        index = i;
        break;
      }
    }
    picked.push(pool.splice(index, 1)[0]);
    weights.splice(index, 1);
  }

  // Tout est au maximum : on complète avec les bonus ponctuels restants.
  for (const id of Object.keys(BONUSES) as BonusId[]) {
    if (picked.length >= count) break;
    if (!picked.some((o) => o.kind === 'bonus' && o.id === id)) picked.push({ kind: 'bonus', id });
  }
  return picked;
}

// ============================================================ affichage

/** Symbole des attaques sans sprite de projectile. */
const BEHAVIOR_GLYPHS: Record<string, string> = {
  cone: '◣',
  beam: '═',
  chain: 'ϟ',
  strike: '☄',
  aura: '◎',
  trail: '≋',
  wave: '≈',
  mine: '✹',
  orbital: '⟳',
};

export interface Icon {
  color: number;
  /** Texture (teintée avec `color`) ou symbole. */
  texture?: string;
  glyph?: string;
}

export function attackIcon(id: AttackId): Icon {
  const a = ATTACKS[id];
  const color = TYPES[a.type].color;
  const sprite = (a.params as { sprite?: string }).sprite;
  if (sprite && sprite !== 'meteor' && sprite !== 'bolt') return { color, texture: `spr_${sprite}` };
  return { color, glyph: BEHAVIOR_GLYPHS[a.behavior] ?? '✦' };
}

export interface OptionView {
  title: string;
  /** Ligne d'en-tête : « NOUVELLE ATTAQUE », « NIV. 3 → 4 »… */
  tag: string;
  desc: string;
  icon: Icon;
  /** Type de l'attaque (pour la pastille de couleur). */
  typeLabel?: string;
  typeColor?: number;
  /** Texte d'évolution, si le choix y contribue. */
  hint?: { text: string; strong: boolean };
}

export function describeOption(o: UpgradeOption, lo: Loadout): OptionView {
  const view = baseView(o);
  const h = evolutionHint(o, lo);
  if (h) {
    const name = ATTACKS[h.evo.to].name;
    view.hint = h.level === 'ready' ? { text: `★ Évolution possible : ${name}`, strong: true } : { text: `Mène à l'évolution ${name}`, strong: false };
  }
  return view;
}

function baseView(o: UpgradeOption): OptionView {
  switch (o.kind) {
    case 'attack-new':
    case 'attack-up': {
      const a = ATTACKS[o.id];
      const max = attackMaxLevel(o.id);
      const t = TYPES[a.type];
      const isNew = o.kind === 'attack-new';
      return {
        title: a.name,
        tag: isNew ? 'NOUVELLE ATTAQUE' : `NIV. ${o.toLevel - 1} → ${o.toLevel}${o.toLevel === max ? ' (MAX)' : ''}`,
        desc: isNew ? a.description : a.levels[o.toLevel - 2].desc,
        icon: attackIcon(o.id),
        typeLabel: t.label,
        typeColor: t.color,
      };
    }
    case 'passive-new':
    case 'passive-up': {
      const p = PASSIVES[o.id];
      const lvl = o.kind === 'passive-new' ? 1 : o.toLevel;
      return {
        title: p.name,
        tag: o.kind === 'passive-new' ? 'NOUVEAU PASSIF' : `NIV. ${lvl - 1} → ${lvl}${lvl === p.maxLevel ? ' (MAX)' : ''}`,
        desc: p.desc,
        icon: { color: p.color, glyph: p.icon },
      };
    }
    case 'evolve': {
      const to = ATTACKS[o.evo.to];
      const t = TYPES[to.type];
      return {
        title: to.name,
        tag: `ÉVOLUTION DE ${ATTACKS[o.evo.from].name.toUpperCase()}`,
        desc: to.description,
        icon: attackIcon(o.evo.to),
        typeLabel: t.label,
        typeColor: t.color,
        hint: { text: '★ Remplace l\'attaque d\'origine', strong: true },
      };
    }
    case 'bonus': {
      const b = BONUSES[o.id];
      return { title: b.name, tag: 'BONUS', desc: b.desc, icon: { color: b.color, glyph: b.icon } };
    }
  }
}
