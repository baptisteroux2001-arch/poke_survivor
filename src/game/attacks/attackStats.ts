import { ATTACKS, type AttackId, type AttackStats } from '../../config/attacks.config';

/** Stats d'une attaque à un niveau donné (base + améliorations successives). */
export function computeAttackStats(id: AttackId, level: number): AttackStats {
  const def = ATTACKS[id];
  const stats: AttackStats = { ...def.base };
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
