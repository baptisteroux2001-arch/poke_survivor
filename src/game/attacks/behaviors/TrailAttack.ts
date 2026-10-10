import Phaser from 'phaser';
import { loopFx } from '../../../gfx/fx';
import { Attack } from '../Attack';

interface Patch {
  x: number;
  y: number;
  r: number;
  born: number;
  until: number;
  sprite: Phaser.GameObjects.Sprite;
}

/** trail : zones laissées au sol derrière le joueur pendant qu'il se déplace (flammes ou flaques). */
export class TrailAttack extends Attack {
  private patches: Patch[] = [];
  private lastX = Number.NaN;
  private lastY = Number.NaN;

  private get fiery(): boolean {
    return this.def.type === 'feu';
  }

  protected trigger(): boolean {
    const p = this.game.player;
    if (Math.hypot(p.x - this.lastX, p.y - this.lastY) < 10) return false; // immobile
    this.lastX = p.x;
    this.lastY = p.y;
    const s = this.stats;
    const r = (this.params.radius ?? 22) * s.area;
    // `count` zones côte à côte, perpendiculaires au déplacement
    const a = this.facing() + Math.PI / 2;
    for (let i = 0; i < s.count; i++) {
      const off = (i - (s.count - 1) / 2) * r * 1.4;
      const x = p.x + Math.cos(a) * off;
      const y = p.y + Math.sin(a) * off;
      const sprite = this.fiery
        ? loopFx(this.game, 'fx_flame', x, y, { tint: this.color, scale: r / 8, originY: 0.85, depth: y - 1 })
        : loopFx(this.game, 'fx_puddle', x, y, { tint: this.color, scale: r / 13, depth: -5e5, alpha: 0.85 });
      sprite.setScale(0.1);
      this.patches.push({ x, y, r, born: this.game.clock, until: this.game.clock + s.duration, sprite });
    }
    const max = this.params.maxActive ?? 60;
    while (this.patches.length > max) this.patches.shift()!.sprite.destroy();
    return true;
  }

  protected tick(): void {
    const now = this.game.clock;
    const tick = this.params.tickMs ?? 500;
    this.patches = this.patches.filter((pa) => {
      if (pa.until > now) return true;
      pa.sprite.destroy();
      return false;
    });
    for (const pa of this.patches) {
      const life = (pa.until - now) / (pa.until - pa.born);
      const grow = Math.min(1, (now - pa.born) / 150);
      const base = this.fiery ? pa.r / 8 : pa.r / 13;
      pa.sprite.setScale(base * grow * (this.fiery ? 0.6 + 0.4 * life : 1)).setAlpha(Math.min(1, life * 3) * (this.fiery ? 1 : 0.85));
      this.game.forEachEnemyNear(pa.x, pa.y, pa.r + 24, (e) => {
        if ((e.x - pa.x) ** 2 + (e.y - pa.y) ** 2 > (pa.r + e.radius) ** 2) return;
        if (this.ready(e, tick)) this.hit(e, null, { knockMult: 0.2 });
      });
    }
  }

  destroy(): void {
    for (const pa of this.patches) pa.sprite.destroy();
    this.patches = [];
  }
}
