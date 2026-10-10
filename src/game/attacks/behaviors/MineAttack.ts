import Phaser from 'phaser';
import { playFx } from '../../../gfx/fx';
import { Attack } from '../Attack';

interface Mine {
  img: Phaser.GameObjects.Image;
  armAt: number;
  until: number;
}

/** mine : pièges posés autour du joueur, qui explosent quand un ennemi les touche. */
export class MineAttack extends Attack {
  private mines: Mine[] = [];

  protected trigger(): boolean {
    const p = this.game.player;
    const s = this.stats;
    const scatter = this.params.scatter ?? 70;
    const now = this.game.clock;
    for (let i = 0; i < s.count; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 20 + Math.random() * scatter;
      const img = this.game.add
        .image(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, `spr_${this.params.sprite ?? 'rock'}`)
        .setTint(this.color)
        .setScale(0.5);
      img.setDepth(img.y - 500);
      this.game.tweens.add({ targets: img, scale: 2.2, duration: 200, ease: 'Back.easeOut' });
      this.mines.push({ img, armAt: now + 350, until: now + s.duration });
    }
    const max = this.params.maxActive ?? 12;
    while (this.mines.length > max) this.mines.shift()!.img.destroy();
    return true;
  }

  protected tick(): void {
    const now = this.game.clock;
    const R = (this.params.radius ?? 55) * this.stats.area;
    const keep: Mine[] = [];
    for (const m of this.mines) {
      if (now >= m.until) {
        m.img.destroy();
        continue;
      }
      if (now < m.armAt) {
        keep.push(m);
        continue;
      }
      let triggered = false;
      const { x, y } = m.img;
      this.game.forEachEnemyNear(x, y, 40, (e) => {
        if ((e.x - x) ** 2 + (e.y - y) ** 2 <= (12 + e.radius) ** 2) {
          triggered = true;
          return true;
        }
      });
      if (!triggered) {
        keep.push(m);
        continue;
      }
      this.game.forEachEnemyNear(x, y, R + 24, (e) => {
        if ((e.x - x) ** 2 + (e.y - y) ** 2 <= (R + e.radius) ** 2) this.hit(e, Math.atan2(e.y - y, e.x - x));
      });
      playFx(this.game, 'fx_explosion', x, y, { tint: this.color, scale: R / 14, glow: true });
      this.game.effects.burst(x, y, this.color, 8);
      this.game.effects.shake(0.003, 80);
      m.img.destroy();
    }
    this.mines = keep;
  }

  destroy(): void {
    for (const m of this.mines) m.img.destroy();
    this.mines = [];
  }
}
