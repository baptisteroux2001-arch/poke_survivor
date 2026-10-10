import { GAME } from '../config/game.config';
import type { CreatureStats } from '../config/creatures.config';

/** Bonus cumulés pendant la partie (passifs ; plus tard boutique et niveau du Pokémon). */
export interface Modifiers {
  moveSpeedPct: number;
  maxHpPct: number;
  /** PV / seconde. */
  regen: number;
  magnetPct: number;
  cooldownPct: number;
  /** Chance de critique ajoutée (0.05 = +5 %). */
  critChance: number;
  damagePct: number;
  areaPct: number;
  projectileBonus: number;
  xpGainPct: number;
}

export function emptyModifiers(): Modifiers {
  return {
    moveSpeedPct: 0,
    maxHpPct: 0,
    regen: 0,
    magnetPct: 0,
    cooldownPct: 0,
    critChance: 0,
    damagePct: 0,
    areaPct: 0,
    projectileBonus: 0,
    xpGainPct: 0,
  };
}

export function addModifiers(target: Modifiers, add: Partial<Modifiers>, times = 1): Modifiers {
  for (const key of Object.keys(add) as (keyof Modifiers)[]) {
    target[key] += (add[key] ?? 0) * times;
  }
  return target;
}

/** Stats finales du joueur, utilisées par le jeu. */
export interface PlayerStats {
  maxHp: number;
  /** Multiplicateur de dégâts (Attaque et bonus). */
  damageMult: number;
  defense: number;
  /** Pixels / seconde. */
  moveSpeed: number;
  critChance: number;
  critMult: number;
  regen: number;
  magnetRadius: number;
  /** Multiplicateur des temps de recharge (0.8 = 20 % plus rapide). */
  cooldownMult: number;
  areaMult: number;
  projectileBonus: number;
  xpMult: number;
}

export function computePlayerStats(base: CreatureStats, mods: Modifiers): PlayerStats {
  const f = GAME.formulas;
  return {
    maxHp: Math.round(base.hp * (1 + mods.maxHpPct)),
    damageMult: (base.attack / f.attackDivisor) * (1 + mods.damagePct),
    defense: base.defense,
    moveSpeed: base.speed * f.speedScale * (1 + mods.moveSpeedPct),
    critChance: Math.min(1, base.luck * f.luckToCrit + mods.critChance),
    critMult: f.critMultiplier,
    regen: mods.regen,
    magnetRadius: GAME.player.baseMagnet * (1 + mods.magnetPct),
    cooldownMult: Math.max(0.25, 1 - mods.cooldownPct),
    areaMult: 1 + mods.areaPct,
    projectileBonus: Math.floor(mods.projectileBonus),
    xpMult: 1 + mods.xpGainPct,
  };
}

/** XP nécessaire pour passer du niveau `level` au suivant. */
export function xpToNext(level: number): number {
  return Math.max(1, Math.round(GAME.xp.base * Math.pow(level, GAME.xp.exponent)));
}

/** Dégâts réellement subis après Défense. */
export function damageTaken(raw: number, defense: number): number {
  const k = GAME.formulas.defenseConstant;
  return Math.max(1, Math.round((raw * k) / (k + Math.max(0, defense))));
}
