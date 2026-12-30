import Phaser from 'phaser';
import { playFx, fxPalette } from '../../../gfx/fx';
import { Attack } from '../Attack';
import type { Enemy } from '../../Enemy';

/** chain : éclair qui saute d'ennemi en ennemi (`bounces` sauts, `count` chaînes). */
export class ChainAttack extends Attack {
  protected trigger(): boolean {
    const p = this.game.player;
    const s = this.stats;
    const range = (this.params.range ?? 150) * s.area;
    const starts = new Set<number>();
    let fired = false;
    for (let c = 0; c < s.count; c++) {
      const first = this.game.nearestEnemy(p.x, p.y, Math.max(380, range * 2.5), starts);
      if (!first) break;
      starts.add(first.uid);
      const hits = new Set<number>();
      let cur: Enemy | null = first;
      let from = { x: p.x, y: p.y };
      for (let j = 0; cur && j <= s.bounces; j++) {
        hits.add(cur.uid);
        this.drawBolt(from.x, from.y, cur.x, cur.y, j * 40);
        const angle = Math.atan2(cur.y - from.y, cur.x - from.x);
        from = { x: cur.x, y: cur.y };
        this.hit(cur, angle);
        cur = this.game.nearestEnemy(from.x, from.y, range, hits);
      }
      fired = true;
    }
    return fired;
  }

  /** Éclair pixel art étiré entre deux points, puis petit éclat à l'arrivée. */
  private drawBolt(x0: number, y0: number, x1: number, y1: number, delay: number): void {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const rot = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2;
    const show = () => {
      const b = this.game.add.image(x0, y0, fxPalette(this.game, 'fx_bolt', this.color), Phaser.Math.Between(0, 2)).setOrigin(0.5, 0).setRotation(rot);
      b.setScale(1.4, len / 64).setDepth(1e7 - 20);
      this.game.tweens.add({ targets: b, alpha: 0, duration: 180, onComplete: () => b.destroy() });
      const core = this.game.add.image(x0, y0, 'fx_bolt', Phaser.Math.Between(0, 2)).setOrigin(0.5, 0).setRotation(rot);
      core.setScale(0.4, len / 64).setAlpha(0.3).setBlendMode(Phaser.BlendModes.ADD).setDepth(1e7 - 19);
      this.game.tweens.add({ targets: core, alpha: 0, duration: 120, onComplete: () => core.destroy() });
      this.game.vfx.impact(x1, y1, this.color, 1.2);
      playFx(this.game, 'fx_explosion', x1, y1, { tint: this.color, scale: 0.7, glow: true, speed: 1.6 });
    };
    if (delay > 0) this.game.time.delayedCall(delay, show);
    else show();
  }
}
