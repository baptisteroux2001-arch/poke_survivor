import Phaser from 'phaser';
import { Attack } from '../Attack';

/** orbital : objets qui tournent autour du joueur (actifs `duration` ms, puis recharge, sauf si `continuous`). */
export class OrbitalAttack extends Attack {
  private items: Phaser.GameObjects.Image[] = [];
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

    this.items.forEach((img, i) => {
      let a = this.angle + (i / n) * Math.PI * 2;
      let r = R;
      if (this.params.erratic) {
        r = R * (0.55 + 0.45 * Math.sin(this.time * 1.7 + i * 2.1));
        a += 0.7 * Math.sin(this.time * 2.3 + i * 1.3);
      }
      const x = p.x + Math.cos(a) * r;
      const y = p.y + Math.sin(a) * r;
      img.setPosition(x, y).setRotation(a + Math.PI / 2).setDepth(y + 10).setAlpha(fade).setScale(2 * s.area);
      this.game.forEachEnemyNear(x, y, hitR + 24, (e) => {
        const rr = hitR + e.radius;
        if ((e.x - x) ** 2 + (e.y - y) ** 2 > rr * rr) return;
        if (this.ready(e, tick)) this.hit(e, Math.atan2(e.y - p.y, e.x - p.x));
      });
    });
  }

  private syncItems(n: number): void {
    while (this.items.length < n) {
      this.items.push(this.game.add.image(0, 0, `spr_${this.params.sprite ?? 'blade'}`).setTint(this.color));
    }
    while (this.items.length > n) this.items.pop()!.destroy();
  }

  destroy(): void {
    this.syncItems(0);
  }
}
