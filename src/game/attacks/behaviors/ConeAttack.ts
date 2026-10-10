import Phaser from 'phaser';
import { Attack } from '../Attack';

interface Swing {
  at: number;
  dir: number;
  done: boolean;
  until: number;
}

/** cone : souffle ou coup devant le joueur ; alterné gauche/droite ou continu. */
export class ConeAttack extends Attack {
  private swings: Swing[] = [];
  private activeUntil = 0;
  private side = 1;

  private get range(): number {
    return (this.params.range ?? 90) * this.stats.area;
  }

  private get half(): number {
    return Phaser.Math.DegToRad(this.params.angle ?? 70) / 2;
  }

  protected trigger(): boolean {
    if (this.params.continuous) {
      this.activeUntil = this.game.clock + this.stats.duration;
      return true;
    }
    const now = this.game.clock;
    const base = this.facing();
    for (let i = 0; i < this.stats.count; i++) {
      let dir = base;
      if (this.params.alternate) {
        dir = this.side > 0 ? base : base + Math.PI;
        this.side = -this.side;
      }
      this.swings.push({ at: now + i * 140, dir, done: false, until: now + i * 140 + 160 });
    }
    return true;
  }

  protected nextDelay(): number {
    return this.params.continuous ? this.stats.duration + this.stats.cooldown : this.stats.cooldown;
  }

  protected tick(): void {
    const now = this.game.clock;
    const g = this.game.fxAbove;
    const p = this.game.player;

    if (this.params.continuous && now < this.activeUntil) {
      const dir = this.facing();
      const flicker = 0.75 + 0.25 * Math.sin(now / 40);
      this.drawCone(g, p.x, p.y, dir, this.range * flicker, 0.35);
      this.drawCone(g, p.x, p.y, dir, this.range * 0.55 * flicker, 0.35, 0xffffff);
      if (Math.random() < 0.5) {
        const a = dir + (Math.random() * 2 - 1) * this.half;
        const d = Math.random() * this.range;
        this.game.effects.spark(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, this.color, 1);
      }
      this.hitCone(p.x, p.y, dir, this.params.tickMs ?? 200);
    }

    for (const sw of this.swings) {
      if (!sw.done && now >= sw.at) {
        sw.done = true;
        this.hitCone(p.x, p.y, sw.dir, 0);
      }
      if (sw.done) this.drawCone(g, p.x, p.y, sw.dir, this.range, 0.55 * ((sw.until - now) / 160));
    }
    this.swings = this.swings.filter((sw) => !sw.done || sw.until > now);
  }

  private hitCone(x: number, y: number, dir: number, interval: number): void {
    const R = this.range;
    this.game.forEachEnemyNear(x, y, R + 24, (e) => {
      const dx = e.x - x;
      const dy = e.y - y;
      const d = Math.hypot(dx, dy);
      if (d > R + e.radius) return;
      const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - dir));
      if (d > e.radius && diff > this.half + Math.atan2(e.radius, d)) return;
      if (interval > 0 && !this.ready(e, interval)) return;
      this.hit(e, dir);
    });
  }

  private drawCone(g: Phaser.GameObjects.Graphics, x: number, y: number, dir: number, r: number, alpha: number, color = this.color): void {
    if (alpha <= 0) return;
    g.fillStyle(color, alpha);
    g.slice(x, y, r, dir - this.half, dir + this.half, false);
    g.fillPath();
  }
}
