import { ATTACKS, DEFAULT_STATS, type AttackId, type AttackStats } from '../../config/augments.config';
import type { PlayerStats } from '../stats';

/** Stats d'une attaque à un niveau donné (valeurs par défaut + base + améliorations successives). */
export function computeAttackStats(id: AttackId, level: number): AttackStats {
  const def = ATTACKS[id];
  const stats: AttackStats = { ...DEFAULT_STATS, ...(def.base as Partial<AttackStats>) };
  const steps = Math.min(level - 1, def.levels.length);
  for (let i = 0; i < steps; i++) {
    const add = def.levels[i].add as Partial<AttackStats>;
    for (const key of Object.keys(add) as (keyof AttackStats)[]) {
      stats[key] += add[key] ?? 0;
    }
  }
  stats.cooldown = Math.max(50, stats.cooldown);
  return stats;
}

/** Stats d'une attaque après les bonus du joueur (passifs). */
export function effectiveStats(s: AttackStats, p: PlayerStats): AttackStats {
  return {
    damage: s.damage,
    cooldown: s.cooldown * p.cooldownMult,
    area: s.area * p.areaMult,
    speed: s.speed * p.projSpeedMult,
    duration: s.duration * p.durationMult,
    count: Math.max(1, Math.round(s.count) + p.projectileBonus),
    pierce: s.pierce + p.pierceBonus,
    bounces: s.bounces + p.bounceBonus,
    knockback: s.knockback,
    statusChance: s.statusChance,
    drain: s.drain,
  };
}
