import { TYPE_CHART, type TypeId } from '../config/types.config';
import type { Rng } from '../utils/random';
import type { PlayerStats } from './stats';

export function typeMultiplier(attacker: TypeId, defender: TypeId): number {
  return TYPE_CHART[attacker]?.[defender] ?? 1;
}

export type Effectiveness = 'fort' | 'normal' | 'faible';

export interface HitResult {
  amount: number;
  crit: boolean;
  effectiveness: Effectiveness;
}

/** Calcule les dégâts d'un coup du joueur sur un ennemi. */
export function computeHit(
  baseDamage: number,
  stats: Pick<PlayerStats, 'damageMult' | 'critChance' | 'critMult'>,
  attackType: TypeId,
  enemyType: TypeId,
  rng: Rng = Math.random,
): HitResult {
  const typeMult = typeMultiplier(attackType, enemyType);
  const crit = rng() < stats.critChance;
  const amount = Math.max(1, Math.round(baseDamage * stats.damageMult * typeMult * (crit ? stats.critMult : 1)));
  const effectiveness: Effectiveness = typeMult > 1 ? 'fort' : typeMult < 1 ? 'faible' : 'normal';
  return { amount, crit, effectiveness };
}
