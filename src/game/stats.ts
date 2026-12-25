import { GAME } from '../config/game.config';
import type { PokemonStats } from '../config/pokemon.config';

/** Bonus cumulés pendant la partie (passifs ; plus tard boutique et niveau du Pokémon). */
export interface Modifiers {
  damagePct: number;
  cooldownPct: number;
  /**
   * Vitesse d'attaque de l'entraînement et de ses prestiges : elle se multiplie avec celle de la partie
   * (objets, bonus) au lieu de s'y ajouter, pour que les objets de cadence gardent leur intérêt.
   */
  metaCooldownPct: number;
  /** Chance de critique ajoutée (0.05 = +5 %). */
  critChance: number;
  critDamagePct: number;
  areaPct: number;
  projSpeedPct: number;
  durationPct: number;
  projectileBonus: number;
  bounceBonus: number;
  pierceBonus: number;
  moveSpeedPct: number;
  maxHpPct: number;
  /** PV / seconde. */
  regen: number;
  /** Réduction fixe des dégâts reçus. */
  armor: number;
  /** Fraction des dégâts infligés rendue en PV. */
  lifesteal: number;
  magnetPct: number;
  xpGainPct: number;
  coinGainPct: number;
  /** Points de chance (Trèfle). */
  luck: number;
  /** Chance d'esquiver un coup (0 à 1). */
  dodge: number;
  /** Dégâts des projectiles en plus. */
  projDamagePct: number;
  /** Chance qu'une attaque se déclenche deux fois. */
  doubleCastChance: number;
  /** > 0 : ignore l'armure des ennemis. */
  ignoreArmor: number;
  /** Chance qu'une gemme ramassée aspire toutes les gemmes de l'écran. */
  gemVacuumChance: number;
  /** Relances gratuites à chaque level-up. */
  freeRerolls: number;
  /** Défense en plus (0.1 = +10 %). */
  defensePct: number;
}

export function emptyModifiers(): Modifiers {
  return {
    damagePct: 0,
    cooldownPct: 0,
    metaCooldownPct: 0,
    critChance: 0,
    critDamagePct: 0,
    areaPct: 0,
    projSpeedPct: 0,
    durationPct: 0,
    projectileBonus: 0,
    bounceBonus: 0,
    pierceBonus: 0,
    moveSpeedPct: 0,
    maxHpPct: 0,
    regen: 0,
    armor: 0,
    lifesteal: 0,
    magnetPct: 0,
    xpGainPct: 0,
    coinGainPct: 0,
    luck: 0,
    dodge: 0,
    projDamagePct: 0,
    doubleCastChance: 0,
    ignoreArmor: 0,
    gemVacuumChance: 0,
    freeRerolls: 0,
    defensePct: 0,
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
  armor: number;
  /** Pixels / seconde. */
  moveSpeed: number;
  critChance: number;
  critMult: number;
  regen: number;
  lifesteal: number;
  dodge: number;
  magnetRadius: number;
  /** Multiplicateur des temps de recharge (0.8 = 20 % plus rapide). */
  cooldownMult: number;
  areaMult: number;
  projSpeedMult: number;
  durationMult: number;
  projectileBonus: number;
  bounceBonus: number;
  pierceBonus: number;
  xpMult: number;
  coinMult: number;
  luck: number;
  projDamageMult: number;
  doubleCastChance: number;
  ignoreArmor: boolean;
  gemVacuumChance: number;
  freeRerolls: number;
}

export function computePlayerStats(base: PokemonStats, mods: Modifiers): PlayerStats {
  const f = GAME.formulas;
  return {
    maxHp: Math.round(base.hp * (1 + mods.maxHpPct)),
    damageMult: (base.attack / f.attackDivisor) * (1 + mods.damagePct),
    defense: base.defense * (1 + mods.defensePct),
    armor: mods.armor,
    moveSpeed: (f.speedBase + base.speed * f.speedScale) * (1 + mods.moveSpeedPct),
    critChance: Math.min(1, base.luck * f.luckToCrit + mods.critChance),
    critMult: f.critMultiplier + mods.critDamagePct,
    regen: mods.regen,
    lifesteal: mods.lifesteal,
    dodge: Math.min(f.maxDodge, mods.dodge),
    magnetRadius: GAME.player.baseMagnet * (1 + mods.magnetPct),
    // entraînement × partie, cadence au plus ×maxAttackSpeed (recharge ×1/3), quels que soient les objets, l’entraînement et ses prestiges
    cooldownMult: Math.max(1 / f.maxAttackSpeed, (1 - Math.min(0.9, mods.metaCooldownPct)) * (1 - Math.min(0.9, mods.cooldownPct))),
    areaMult: 1 + mods.areaPct,
    projSpeedMult: 1 + mods.projSpeedPct,
    durationMult: 1 + mods.durationPct,
    projectileBonus: Math.floor(mods.projectileBonus),
    bounceBonus: Math.floor(mods.bounceBonus),
    pierceBonus: Math.floor(mods.pierceBonus),
    xpMult: 1 + mods.xpGainPct,
    coinMult: 1 + mods.coinGainPct,
    luck: mods.luck,
    projDamageMult: 1 + mods.projDamagePct,
    doubleCastChance: Math.min(1, mods.doubleCastChance),
    ignoreArmor: mods.ignoreArmor > 0,
    gemVacuumChance: mods.gemVacuumChance,
    freeRerolls: Math.floor(mods.freeRerolls),
  };
}

/** XP nécessaire pour passer du niveau `level` au suivant. */
export function xpToNext(level: number): number {
  const X = GAME.xp;
  const steep = level > X.steepFrom ? Math.pow(level / X.steepFrom, X.steepExponent) : 1;
  return Math.max(1, Math.round(X.base * Math.pow(level, X.exponent) * steep));
}

/** Dégâts réellement subis après Défense puis armure. */
export function damageTaken(raw: number, defense: number, armor = 0): number {
  const k = GAME.formulas.defenseConstant;
  return Math.max(1, Math.round((raw * k) / (k + Math.max(0, defense)) - armor));
}
