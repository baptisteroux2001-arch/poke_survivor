import Phaser from 'phaser';
import type { BulletMode } from '../../Bullet';
import { Attack } from '../Attack';
import { projectileTexture } from '../../../gfx/attackFx';

const MODES: Record<string, BulletMode> = { projectile: 'straight', homing: 'homing', boomerang: 'boomerang', bounce: 'bounce' };
const SPINNING = new Set(['leaf', 'blade', 'bone', 'star', 'gust']);

/** projectile, homing, boomerang, bounce : salves de projectiles. */
export class ShotAttack extends Attack {
  protected trigger(): boolean {
    const p = this.game.player;
    const s = this.stats;
    const pr = this.params;
    const mode = MODES[this.def.behavior] ?? 'straight';
    const targeting = pr.target ?? (mode === 'bounce' ? 'random' : 'nearest');

    let base = this.facing();
    if (targeting === 'nearest') {
      const t = this.game.nearestEnemy(p.x, p.y, 520);
      if (!t && mode !== 'homing') return false;
      if (t) base = Math.atan2(t.y - p.y, t.x - p.x);
    }
    // « spread » : une cible différente par projectile (les plus proches d'abord), puis on reboucle
    const aims: number[] = [];
    if (targeting === 'spread') {
      const taken = new Set<number>();
      for (let i = 0; i < s.count; i++) {
        const t = this.game.nearestEnemy(p.x, p.y, 560, taken);
        if (!t) break;
        taken.add(t.uid);
        aims.push(Math.atan2(t.y - p.y, t.x - p.x));
      }
      if (!aims.length) return false;
    }
    const spread = Phaser.Math.DegToRad(pr.spread ?? (mode === 'homing' ? 30 : 12));
    const sprite = pr.sprite ?? 'orb';
    for (let i = 0; i < s.count; i++) {
      const angle =
        targeting === 'spread'
          ? aims[i % aims.length] + (i >= aims.length ? Phaser.Math.FloatBetween(-0.35, 0.35) : 0)
          : targeting === 'random'
            ? Math.random() * Math.PI * 2
            : base + (i - (s.count - 1) / 2) * spread;
      this.game.spawnBullet(this, {
        mode,
        x: p.x,
        y: p.y,
        angle,
        speed: s.speed,
        lifeMs: s.duration,
        area: s.area,
        pierce: s.pierce,
        bounces: s.bounces,
        texture: projectileTexture(this.game, sprite, this.color),
        tint: this.color,
        turnRate: Phaser.Math.DegToRad(pr.turnRate ?? 260),
        enemyBounce: pr.enemyBounce,
        attach: pr.attach,
        attachTickMs: pr.tickMs,
        split: pr.split,
        spin: SPINNING.has(sprite) ? 14 : undefined,
        pull: pr.pull,
      });
    }
    return true;
  }
}
