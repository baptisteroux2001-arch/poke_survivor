import Phaser from 'phaser';
import { Attack } from '../Attack';
import { SHOT_DEPTH, projectileTexture } from '../../../gfx/attackFx';
import { loopFx } from '../../../gfx/fx';

/** orbital : objets qui tournent autour du joueur (actifs `duration` ms, puis recharge, sauf si `continuous`). */
export class OrbitalAttack extends Attack {
  private items: (Phaser.GameObjects.Image | Phaser.GameObjects.Sprite)[] = [];
  private halos: Phaser.GameObjects.Image[] = [];
  private trailT = 0;
  /** Une bourrasque sur deux laisse sa traînée, à tour de rôle. */
  private puff = 0;
  private angle = 0;
  private activeUntil = 0;
  private time = 0;

  private get alwaysOn(): boolean {
    return this.params.continuous === true;
  }

  protected trigger(): boolean {
    this.activeUntil = this.game.clock + this.stats.duration;
    return true;
  }

  protected nextDelay(): number {
    return this.alwaysOn ? 1e9 : this.stats.duration + this.stats.cooldown;
  }

  protected tick(dt: number): void {
    const s = this.stats;
    const p = this.game.player;
    const active = this.alwaysOn || this.game.clock < this.activeUntil;
    this.syncItems(active ? s.count : 0);
    if (!active) return;
    this.time += dt;
    this.angle += Phaser.Math.DegToRad(s.speed) * dt;
    const R = (this.params.radius ?? 70) * s.area;
    const n = this.items.length;
    const hitR = 11 * s.area;
    const tick = this.params.tickMs ?? 450;
    const fade = this.alwaysOn ? 1 : Phaser.Math.Clamp((this.activeUntil - this.game.clock) / 200, 0, 1);
    this.trailT -= dt;
    const emit = this.trailT <= 0;
    if (emit) {
      this.trailT = 0.04;
      this.puff = 1 - this.puff;
    }

    this.items.forEach((img, i) => {
      let a = this.angle + (i / n) * Math.PI * 2;
      let r = R;
      if (this.params.erratic) {
        r = R * (0.55 + 0.45 * Math.sin(this.time * 1.7 + i * 2.1));
        a += 0.7 * Math.sin(this.time * 2.3 + i * 1.3);
      }
      const x = p.x + Math.cos(a) * r;
      const y = p.y + Math.sin(a) * r;
      if (this.params.fx) {
        // bourrasque : regarde là où elle va, à peine penchée (jamais la tête en bas)
        const vx = x - img.x;
        const vy = y - img.y;
        if (Math.abs(vx) > 0.4) img.setFlipX(vx < 0);
        const tilt = Phaser.Math.Clamp(vy * 0.12, -0.45, 0.45) * (img.flipX ? -1 : 1);
        img.setPosition(x, y).setRotation(img.rotation + (tilt - img.rotation) * Math.min(1, dt * 8)).setAlpha(0.85 * fade).setScale(1.25 * s.area);
        this.halos[i].setPosition(x, y).setAlpha(0.16 * fade).setScale(0.6 * s.area);
        if (emit && i % 2 === this.puff) this.game.vfx.trail(x - vx * 3, y - vy * 3, this.color);
      } else {
        img.setPosition(x, y).setRotation(a + Math.PI / 2).setAlpha(fade).setScale(1.5 * s.area);
        this.halos[i].setPosition(x, y).setAlpha(0.45 * fade).setScale(0.8 * s.area);
        if (emit) this.game.vfx.trail(x, y, this.color);
      }
      this.game.forEachEnemyNear(x, y, hitR + 24, (e) => {
        const rr = hitR + e.radius;
        if ((e.x - x) ** 2 + (e.y - y) ** 2 > rr * rr) return;
        if (this.ready(e, tick)) {
          this.hit(e, Math.atan2(e.y - p.y, e.x - p.x));
          this.game.vfx.impact((x + e.x) / 2, (y + e.y) / 2, this.color, 0.7);
        }
      });
    });
  }

  private syncItems(n: number): void {
    while (this.items.length < n) {
      this.halos.push(this.game.vfx.halo(this.color).setDepth(SHOT_DEPTH.halo));
      if (this.params.fx) this.items.push(loopFx(this.game, this.params.fx, 0, 0, { depth: SHOT_DEPTH.shot }));
      else this.items.push(this.game.add.image(0, 0, projectileTexture(this.game, this.params.sprite ?? 'blade', this.color)).setDepth(SHOT_DEPTH.shot));
    }
    while (this.items.length > n) {
      this.items.pop()!.destroy();
      this.halos.pop()!.destroy();
    }
  }

  destroy(): void {
    this.syncItems(0);
  }
}
