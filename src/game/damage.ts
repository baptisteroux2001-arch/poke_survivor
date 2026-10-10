import { STAB, typeMultiplier, type TypeId } from '../config/types.config';
import type { Rng } from '../utils/random';
import type { PlayerStats } from './stats';

export type Effectiveness = 'fort' | 'normal' | 'faible';

export interface HitResult {
  amount: number;
  crit: boolean;
  effectiveness: Effectiveness;
}

/**
 * Dégâts d'un coup du joueur : base × Attaque × STAB × types × critique.
 * STAB : +25 % si l'attaque partage un type avec le Pokémon joué (double type géré).
 */
export function computeHit(
  baseDamage: number,
  stats: Pick<PlayerStats, 'damageMult' | 'critChance' | 'critMult'>,
  attackType: TypeId,
  playerTypes: readonly TypeId[],
  enemyTypes: readonly TypeId[],
  opts: { alwaysCrit?: boolean; rng?: Rng } = {},
): HitResult {
  const rng = opts.rng ?? Math.random;
  const typeMult = typeMultiplier(attackType, enemyTypes);
  const stab = playerTypes.includes(attackType) ? STAB : 1;
  const crit = opts.alwaysCrit === true || rng() < stats.critChance;
  const amount = Math.max(1, Math.round(baseDamage * stats.damageMult * stab * typeMult * (crit ? stats.critMult : 1)));
  const effectiveness: Effectiveness = typeMult > 1 ? 'fort' : typeMult < 1 ? 'faible' : 'normal';
  return { amount, crit, effectiveness };
}
