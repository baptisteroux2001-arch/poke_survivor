import {
  ATTACKS,
  BONUSES,
  DRAW,
  ITEMS,
  ITEM_STARS,
  attackMaxLevel,
  evolutionOf,
  itemStepBonus,
  type AttackId,
  type BonusId,
  type ItemId,
} from '../config/augments.config';
import { GAME } from '../config/game.config';
import { TYPES } from '../config/types.config';
import { weightedPick, type Rng } from '../utils/random';
import { addModifiers, emptyModifiers, type Modifiers } from './stats';

/** Ce que le joueur possède pendant la partie. */
export interface Loadout {
  /** Attaque → niveau (1 à 8 ; une évolution max est une attaque à part, de niveau 1). */
  attacks: Partial<Record<AttackId, number>>;
  /** Objet → nombre de fois obtenu (1 à 5 étoiles, 6 = évolution max). Ordre d'insertion = ordre d'obtention. */
  items: Partial<Record<ItemId, number>>;
}

export type UpgradeOption =
  | { kind: 'attack-new'; id: AttackId }
  | { kind: 'attack-up'; id: AttackId; toLevel: number }
  | { kind: 'attack-evolve'; id: AttackId; to: AttackId }
  | { kind: 'item-new'; id: ItemId }
  | { kind: 'item-up'; id: ItemId; toStars: number }
  | { kind: 'item-evolve'; id: ItemId }
  | { kind: 'bonus'; id: BonusId };

export interface DrawContext {
  /** Points de chance (Trèfle). */
  luck: number;
}

/** Attaques d'évolution max (pour ne pas les compter deux fois). */
const EVOLVED = new Set<AttackId>((Object.keys(ATTACKS) as AttackId[]).filter((id) => !ATTACKS[id].learnable));

export function isEvolvedAttack(id: AttackId): boolean {
  return EVOLVED.has(id);
}

/** Toutes les augmentations encore possibles. */
export function availableOptions(lo: Loadout): UpgradeOption[] {
  const out: UpgradeOption[] = [];
  const ownedAttacks = Object.keys(lo.attacks) as AttackId[];
  const ownedItems = Object.keys(lo.items) as ItemId[];
  // une attaque d'origine déjà évoluée ne revient pas
  const replaced = new Set<AttackId>();
  for (const id of Object.keys(ATTACKS) as AttackId[]) {
    const to = evolutionOf(id);
    if (to && to in lo.attacks) replaced.add(id);
  }

  for (const id of ownedAttacks) {
    if (EVOLVED.has(id)) continue;
    const lvl = lo.attacks[id] ?? 0;
    const to = evolutionOf(id);
    if (lvl < attackMaxLevel(id)) out.push({ kind: 'attack-up', id, toLevel: lvl + 1 });
    else if (to) out.push({ kind: 'attack-evolve', id, to });
  }
  if (ownedAttacks.length < GAME.maxAttacks) {
    for (const id of Object.keys(ATTACKS) as AttackId[]) {
      if (!(id in lo.attacks) && !replaced.has(id) && ATTACKS[id].learnable) out.push({ kind: 'attack-new', id });
    }
  }
  for (const id of ownedItems) {
    const n = lo.items[id] ?? 0;
    if (n < ITEM_STARS) out.push({ kind: 'item-up', id, toStars: n + 1 });
    else if (n === ITEM_STARS) out.push({ kind: 'item-evolve', id });
  }
  if (ownedItems.length < GAME.maxItems) {
    for (const id of Object.keys(ITEMS) as ItemId[]) {
      if (!(id in lo.items)) out.push({ kind: 'item-new', id });
    }
  }
  return out;
}

function optionWeight(o: UpgradeOption, ctx: DrawContext, ownedItems: number): number {
  const w = DRAW.weights;
  const luck = 1 + ctx.luck * DRAW.luckMultPerPoint;
  switch (o.kind) {
    case 'attack-new':
      return w.attackNew;
    case 'attack-up':
      return w.attackUp * luck;
    case 'attack-evolve':
      return w.attackUp * DRAW.evolutionWeightMult * luck;
    case 'item-new':
      return w.itemNew * Math.pow(DRAW.itemNewFalloff, Math.max(0, ownedItems - DRAW.itemNewSoftCap));
    case 'item-up':
      return w.itemUp * luck;
    case 'item-evolve':
      return w.itemUp * DRAW.evolutionWeightMult * luck;
    case 'bonus':
      return DRAW.bonusWeight * (BONUSES[o.id].weight ?? 1) * (1 + ctx.luck * DRAW.bonusLuckMult);
  }
}

/**
 * Tire `count` choix différents. Les bonus (pièces, stats passives) sortent rarement tant qu'il reste
 * des choses à améliorer ; quand tout est au max : les pièces + des bonus de stat au hasard.
 */
export function pickChoices(lo: Loadout, count: number, ctx: DrawContext, rng: Rng = Math.random): UpgradeOption[] {
  const picked: UpgradeOption[] = [];
  const regular = availableOptions(lo);
  const bonusIds = Object.keys(BONUSES) as BonusId[];
  if (regular.length === 0) {
    // tout est au max : chaque choix est un bonus tiré au hasard (stat, potion ou, plus rarement, une Bourse),
    // sans doublon ; les meilleures potions sont plus rares, sauf avec de la Chance
    const stats = bonusIds.filter((id) => BONUSES[id].mods);
    const potions = bonusIds.filter((id) => BONUSES[id].heal);
    const coins = bonusIds.filter((id) => BONUSES[id].coins);
    const potionWeight = (id: BonusId) => (BONUSES[id].weight ?? 1) * (id === 'potion' ? 1 : 1 + ctx.luck * DRAW.bonusLuckMult);
    const out: UpgradeOption[] = [];
    const taken = new Set<BonusId>();
    const W = DRAW.endChoiceWeights;
    while (out.length < count) {
      const left = {
        stat: stats.filter((id) => !taken.has(id)),
        potion: potions.filter((id) => !taken.has(id)),
        coins: coins.filter((id) => !taken.has(id)),
      };
      const kinds = (Object.keys(W) as (keyof typeof W)[]).filter((k) => left[k].length);
      if (!kinds.length) break;
      const kind = weightedPick(kinds, (k) => W[k], rng) ?? kinds[0];
      const id = kind === 'potion' ? (weightedPick(left.potion, potionWeight, rng) ?? left.potion[0]) : left[kind][Math.floor(rng() * left[kind].length)];
      taken.add(id);
      out.push({ kind: 'bonus', id });
    }
    return out;
  }
  const pool: UpgradeOption[] = [...regular, ...bonusIds.map((id) => ({ kind: 'bonus', id }) as UpgradeOption)];
  const ownedItems = Object.keys(lo.items).length;
  const weights = pool.map((o) => optionWeight(o, ctx, ownedItems));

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
  for (const id of bonusIds) {
    if (picked.length >= count) break;
    if (!picked.some((o) => o.kind === 'bonus' && o.id === id)) picked.push({ kind: 'bonus', id });
  }
  return picked;
}

/** Bonus total d'un objet pris `n` fois. */
export function itemTotal(id: ItemId, n: number): Modifiers {
  const m = emptyModifiers();
  for (let step = 1; step <= n; step++) addModifiers(m, itemStepBonus(id, step));
  return m;
}

// ============================================================ affichage

const MOD_LABELS: Record<keyof Modifiers, (v: number) => string> = {
  damagePct: (v) => `+${pct(v)} dégâts`,
  cooldownPct: (v) => `+${pct(v)} vitesse d'attaque`,
  metaCooldownPct: (v) => `+${pct(v)} vitesse d'attaque`,
  critChance: (v) => `+${pct(v)} chance de critique`,
  critDamagePct: (v) => `+${pct(v)} dégâts critiques`,
  areaPct: (v) => `+${pct(v)} zone d'effet`,
  projSpeedPct: (v) => `+${pct(v)} vitesse des projectiles`,
  durationPct: (v) => `+${pct(v)} durée des effets`,
  projectileBonus: (v) => `+${Math.floor(v)} projectile${v >= 2 ? 's' : ''}`,
  bounceBonus: (v) => `+${v} rebond${v > 1 ? 's' : ''}`,
  pierceBonus: (v) => `+${v} perforation${v > 1 ? 's' : ''}`,
  moveSpeedPct: (v) => `+${pct(v)} vitesse de déplacement`,
  maxHpPct: (v) => `+${pct(v)} PV max`,
  regen: (v) => `+${String(Math.round(v * 100) / 100).replace('.', ',')} PV / s`,
  armor: (v) => `+${String(v).replace('.', ',')} armure`,
  lifesteal: (v) => `+${pct(v)} vol de vie`,
  magnetPct: (v) => `+${pct(v)} rayon de ramassage`,
  xpGainPct: (v) => `+${pct(v)} XP`,
  coinGainPct: (v) => `+${pct(v)} pièces`,
  luck: (v) => `+${String(Math.round(v * 100) / 100).replace('.', ',')} chance`,
  dodge: (v) => `+${pct(v)} esquive`,
  projDamagePct: (v) => `+${pct(v)} dégâts des projectiles`,
  doubleCastChance: (v) => `${pct(v)} de double déclenchement`,
  ignoreArmor: () => "ignore l'armure",
  gemVacuumChance: (v) => `${pct(v)} d'aspirer toute l'XP`,
  freeRerolls: (v) => `${v} relance gratuite / level-up`,
  defensePct: (v) => `+${pct(v)} défense`,
};

function pct(v: number): string {
  // une décimale quand il en faut une (0,5 % d'aspiration de l'Aimant Polaire, 12,5 % des prestiges)
  const p = Math.round(v * 1000) / 10;
  return `${p % 1 !== 0 ? String(p).replace('.', ',') : p} %`;
}

/** Texte lisible d'un ensemble de bonus. */
export function describeModifiers(m: Modifiers): string[] {
  return (Object.keys(m) as (keyof Modifiers)[]).filter((k) => m[k] !== 0).map((k) => MOD_LABELS[k](m[k]));
}

/** Ce que donne un bonus passif pris `n` fois. La régénération, toute petite, se lit sur 10 secondes (+0,5 PV). */
export function describeBonus(id: BonusId, n = 1): string {
  return Object.entries(BONUSES[id].mods ?? {})
    .map(([k, v]) => (k === 'regen' ? `+${String(Math.round(v * n * 100) / 10).replace('.', ',')} PV toutes les 10 s` : MOD_LABELS[k as keyof Modifiers](v * n)))
    .join(', ');
}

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
  /** Texture teintée avec `color` (attaques), image (objets) ou symbole. */
  texture?: string;
  /** L'image a ses propres couleurs (objets) : pas de teinte. */
  image?: string;
  glyph?: string;
}

/** Icône pixel art de l'attaque (public/sprites/attacks/<id>.png), sinon un symbole. */
export function attackIcon(id: AttackId, hasImage: (key: string) => boolean = () => true): Icon {
  const a = ATTACKS[id];
  const color = TYPES[a.type].color;
  if (hasImage(`atk_${id}`)) return { color, image: `atk_${id}` };
  return { color, glyph: BEHAVIOR_GLYPHS[a.behavior] ?? '✦' };
}

export function itemIcon(id: ItemId, evolved: boolean): Icon {
  const it = ITEMS[id];
  return { color: it.color, image: `item_${evolved ? it.evolution.icon : it.icon}` };
}

export interface OptionView {
  title: string;
  /** Ligne d'en-tête : « NOUVELLE ATTAQUE », « NIV. 3 → 4 »… */
  tag: string;
  desc: string;
  icon: Icon;
  /** Type de l'attaque (pastille de couleur). */
  typeLabel?: string;
  typeColor?: number;
  /** Étoiles de l'objet : avant → après. */
  stars?: { from: number; to: number };
  /** Carte spéciale « évolution max » (bordure dorée). */
  evolution?: boolean;
  /** Ligne de précision sous la description. */
  note?: string;
}

export function describeOption(o: UpgradeOption): OptionView {
  switch (o.kind) {
    case 'attack-new':
    case 'attack-up': {
      const a = ATTACKS[o.id];
      const max = attackMaxLevel(o.id);
      const t = TYPES[a.type];
      const isNew = o.kind === 'attack-new';
      const to = evolutionOf(o.id);
      return {
        title: a.name,
        tag: isNew ? 'NOUVELLE ATTAQUE' : `NIV. ${o.toLevel - 1} → ${o.toLevel}${o.toLevel === max ? ' (MAX)' : ''}`,
        desc: isNew ? a.description : a.levels[o.toLevel - 2].desc,
        icon: attackIcon(o.id),
        typeLabel: t.label,
        typeColor: t.color,
        note: !isNew && o.toLevel === max && to ? `Ensuite : évolution max en ${ATTACKS[to].name}` : undefined,
      };
    }
    case 'attack-evolve': {
      const to = ATTACKS[o.to];
      const t = TYPES[to.type];
      return {
        title: to.name,
        tag: 'ÉVOLUTION MAX',
        desc: to.description,
        icon: attackIcon(o.to),
        typeLabel: t.label,
        typeColor: t.color,
        evolution: true,
        note: `Remplace ${ATTACKS[o.id].name}`,
      };
    }
    case 'item-new':
    case 'item-up': {
      const it = ITEMS[o.id];
      const to = o.kind === 'item-new' ? 1 : o.toStars;
      return {
        title: it.name,
        tag: o.kind === 'item-new' ? 'NOUVEL OBJET' : 'OBJET',
        desc: it.desc,
        icon: itemIcon(o.id, false),
        stars: { from: to - 1, to },
        note: to === ITEM_STARS ? `Ensuite : évolution max en ${it.evolution.name}` : undefined,
      };
    }
    case 'item-evolve': {
      const it = ITEMS[o.id];
      return {
        title: it.evolution.name,
        tag: 'ÉVOLUTION MAX',
        desc: it.evolution.desc,
        icon: itemIcon(o.id, true),
        evolution: true,
        note: `Évolution de ${it.name} (en plus des 5 étoiles)`,
      };
    }
    case 'bonus': {
      const b = BONUSES[o.id];
      const desc = b.coins
        ? `+${b.coins} pièces`
        : b.heal
          ? b.heal >= 1
            ? 'Soigne tous les PV'
            : `Soigne ${Math.round(b.heal * 100)} % des PV`
          : describeBonus(o.id);
      return {
        title: b.name,
        tag: b.coins ? 'PIÈCES' : b.heal ? 'SOIN' : 'BONUS PASSIF',
        desc,
        icon: { color: b.color, image: `item_${b.icon}` },
        note: b.mods ? 'Pour le reste de la partie (cumulable)' : undefined,
      };
    }
  }
}
