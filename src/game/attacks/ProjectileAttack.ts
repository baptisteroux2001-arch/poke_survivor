import Phaser from 'phaser';
import { Attack } from './Attack';

/** Salve de projectiles en éventail vers l'ennemi le plus proche. */
export class ProjectileAttack extends Attack {
  protected trigger(): boolean {
    const p = this.game.player;
    const target = this.game.nearestEnemy(p.x, p.y, 520);
    if (!target) return false;
    const s = this.stats;
    const ps = p.stats;
    const count = s.count + ps.projectileBonus;
    const base = Math.atan2(target.y - p.y, target.x - p.x);
    const spread = Phaser.Math.DegToRad(s.spread);
    for (let i = 0; i < count; i++) {
      const angle = base + (i - (count - 1) / 2) * spread;
      this.game.spawnProjectile(p.x, p.y, angle, s.speed, s.damage, this.def.type, s.pierce, s.area * ps.areaMult, s.duration);
    }
    return true;
  }
}
