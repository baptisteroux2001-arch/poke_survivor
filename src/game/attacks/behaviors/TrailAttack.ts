import { Attack } from '../Attack';

interface Patch {
  x: number;
  y: number;
  r: number;
  born: number;
  until: number;
}

/** trail : zones laissées au sol derrière le joueur pendant qu'il se déplace. */
export class TrailAttack extends Attack {
  private patches: Patch[] = [];
  private lastX = Number.NaN;
  private lastY = Number.NaN;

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
      this.patches.push({ x: p.x + Math.cos(a) * off, y: p.y + Math.sin(a) * off, r, born: this.game.clock, until: this.game.clock + s.duration });
    }
    const max = this.params.maxActive ?? 60;
    if (this.patches.length > max) this.patches.splice(0, this.patches.length - max);
    return true;
  }

  protected tick(): void {
    const now = this.game.clock;
    const g = this.game.fxBelow;
    const tick = this.params.tickMs ?? 500;
    this.patches = this.patches.filter((pa) => pa.until > now);
    for (const pa of this.patches) {
      const life = (pa.until - now) / (pa.until - pa.born);
      const grow = Math.min(1, (now - pa.born) / 150);
      const flicker = 0.85 + 0.15 * Math.sin(now / 60 + pa.x);
      g.fillStyle(this.color, 0.4 * Math.min(1, life * 2) * flicker).fillCircle(pa.x, pa.y, pa.r * grow);
      g.fillStyle(0xffffff, 0.15 * life).fillCircle(pa.x, pa.y, pa.r * 0.45 * grow);
      this.game.forEachEnemyNear(pa.x, pa.y, pa.r + 24, (e) => {
        if ((e.x - pa.x) ** 2 + (e.y - pa.y) ** 2 > (pa.r + e.radius) ** 2) return;
        if (this.ready(e, tick)) this.hit(e, null, { knockMult: 0.2 });
      });
    }
  }
}
