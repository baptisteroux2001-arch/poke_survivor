import Phaser from 'phaser';
import { loopFx } from '../../../gfx/fx';
import { Attack } from '../Attack';

interface Wave {
  ox: number;
  oy: number;
  dir: number;
  dist: number;
  until: number;
  hits: Set<number>;
  sprite: Phaser.GameObjects.Sprite;
}

/** wave : vague pixel art qui part du joueur et balaie l'écran (`count` directions). */
export class WaveAttack extends Attack {
  private waves: Wave[] = [];

  protected trigger(): boolean {
    const p = this.game.player;
    const n = Math.max(1, this.stats.count);
    for (let i = 0; i < n; i++) {
      const dir = this.facing() + (i / n) * Math.PI * 2;
      const sprite = loopFx(this.game, 'fx_wave', p.x, p.y, { tint: this.color, rotation: dir + Math.PI / 2 });
      this.waves.push({ ox: p.x, oy: p.y, dir, dist: 0, until: this.game.clock + this.stats.duration, hits: new Set(), sprite });
    }
    return true;
  }

  protected tick(dt: number): void {
    const now = this.game.clock;
    const s = this.stats;
    const length = (this.params.range ?? 220) * s.area; // largeur du front de vague
    const thick = 34 * Math.sqrt(s.area);
    this.waves = this.waves.filter((w) => {
      if (w.until > now) return true;
      w.sprite.destroy();
      return false;
    });
    for (const w of this.waves) {
      w.dist += s.speed * dt;
      const ux = Math.cos(w.dir);
      const uy = Math.sin(w.dir);
      const cx = w.ox + ux * w.dist;
      const cy = w.oy + uy * w.dist;
      const px = -uy;
      const py = ux;
      const hl = length / 2;
      const ht = thick / 2;
      w.sprite.setPosition(cx, cy).setScale(length / 64, thick / 18).setAlpha(Math.min(1, (w.until - now) / 250)).setDepth(cy + 30);
      for (let k = 0; k < 2; k++) {
        const o = Phaser.Math.FloatBetween(-hl, hl);
        this.game.vfx.trail(cx + px * o + ux * ht * 0.4, cy + py * o + uy * ht * 0.4, k ? 0xffffff : this.color);
      }

      this.game.forEachEnemyNear(cx, cy, hl + 30, (e) => {
        if (w.hits.has(e.uid)) return;
        const rx = e.x - cx;
        const ry = e.y - cy;
        if (Math.abs(rx * ux + ry * uy) > ht + e.radius) return;
        if (Math.abs(rx * px + ry * py) > hl) return;
        w.hits.add(e.uid);
        this.hit(e, w.dir);
      });
    }
  }

  destroy(): void {
    for (const w of this.waves) w.sprite.destroy();
    this.waves = [];
  }
}
