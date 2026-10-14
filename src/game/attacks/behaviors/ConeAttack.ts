import Phaser from 'phaser';
import { playFx } from '../../../gfx/fx';
import { Attack } from '../Attack';

interface Swing {
  at: number;
  dir: number;
  done: boolean;
}

/** cone : souffle continu (particules de flammes) ou coups tranchants alternés devant le joueur. */
export class ConeAttack extends Attack {
  private swings: Swing[] = [];
  private activeUntil = 0;
  private side = 1;
  private breath: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  /** Direction actuelle du souffle (radians), lue à chaque particule émise. */
  private breathDir = 0;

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
    const base = this.aim(this.range * 1.6 + 30);
    for (let i = 0; i < this.stats.count; i++) {
      let dir = base;
      if (this.params.alternate) {
        dir = this.side > 0 ? base : base + Math.PI;
        this.side = -this.side;
      }
      this.swings.push({ at: now + i * 140, dir, done: false });
    }
    return true;
  }

  protected nextDelay(): number {
    return this.params.continuous ? this.stats.duration + this.stats.cooldown : this.stats.cooldown;
  }

  protected tick(): void {
    const now = this.game.clock;
    const p = this.game.player;

    if (this.params.continuous) {
      const on = now < this.activeUntil;
      const dir = this.aim(this.range * 1.4 + 30);
      if (on) {
        this.breathDir = dir;
        this.breathEmitter().setPosition(p.x, p.y).start();
        this.hitCone(p.x, p.y, dir, this.params.tickMs ?? 200);
      } else {
        this.breath?.stop();
      }
    }

    for (const sw of this.swings) {
      if (!sw.done && now >= sw.at) {
        sw.done = true;
        this.hitCone(p.x, p.y, sw.dir, 0);
        if (this.params.claws) {
          this.claw(p.x, p.y, sw.dir, this.params.claws);
          continue;
        }
        // coup tranchant pixel art orienté dans la direction du coup
        const s = playFx(this.game, 'fx_slash', p.x + Math.cos(sw.dir) * this.range * 0.25, p.y + Math.sin(sw.dir) * this.range * 0.25, {
          tint: this.color,
          scale: this.range / 23,
          rotation: sw.dir,
        });
        s.setScale(this.range / 23, (this.range / 23) * (this.half / 0.6));
        for (let k = 0; k <= 6; k++) {
          const a = sw.dir - this.half + (k / 6) * this.half * 2;
          this.game.vfx.trail(p.x + Math.cos(a) * this.range * 0.75, p.y + Math.sin(a) * this.range * 0.75, this.color, 2);
        }
      }
    }
    this.swings = this.swings.filter((sw) => !sw.done);
  }

  /** Griffe : `n` griffures fines et parallèles, en biais, avec des étincelles métalliques au bout. */
  private claw(x: number, y: number, dir: number, n: number): void {
    const R = this.range;
    const nx = -Math.sin(dir);
    const ny = Math.cos(dir);
    const gap = R * 0.2;
    for (let k = 0; k < n; k++) {
      const off = (k - (n - 1) / 2) * gap;
      const cx = x + Math.cos(dir) * R * 0.45 + nx * off;
      const cy = y + Math.sin(dir) * R * 0.45 + ny * off;
      // griffure étroite et longue, légèrement inclinée, décalée dans le temps
      this.game.time.delayedCall(k * 40, () => {
        const s = playFx(this.game, 'fx_slash', cx, cy, { tint: this.color, rotation: dir + 0.5, glow: true });
        s.setScale((R * 0.95) / 23, (R * 0.32) / 23);
        const tip = R * 0.55;
        this.game.vfx.impact(cx + Math.cos(dir + 0.5) * tip, cy + Math.sin(dir + 0.5) * tip, 0xffffff, 0.7);
      });
    }
    this.game.vfx.impact(x + Math.cos(dir) * R * 0.8, y + Math.sin(dir) * R * 0.8, this.color, 1.6);
  }

  private breathEmitter(): Phaser.GameObjects.Particles.ParticleEmitter {
    if (!this.breath) {
      this.breath = this.game.add.particles(0, 0, 'fx_flame', {
        frame: [0, 1, 2, 3],
        lifespan: 420,
        // angle calculé à l'émission : le souffle suit le regard du joueur, dans l'ouverture du cône
        angle: { onEmit: () => Phaser.Math.RadToDeg(this.breathDir + Phaser.Math.FloatBetween(-this.half, this.half) * 0.8) },
        speed: { onEmit: () => this.range * Phaser.Math.FloatBetween(1.5, 2.1) },
        scale: { start: 0.8 * this.stats.area, end: 2.4 * this.stats.area },
        alpha: { start: 0.95, end: 0 },
        rotate: { min: -20, max: 20 },
        tint: this.color,
        frequency: 18,
        quantity: 2,
        emitting: false,
      });
      this.breath.setDepth(1e7 - 20);
    }
    return this.breath;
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

  destroy(): void {
    this.breath?.destroy();
    this.breath = null;
  }
}
